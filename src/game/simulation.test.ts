import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, MISSIONS, getCarById, getMissionById } from './catalog';
import {
  CANVAS_LOGICAL_HEIGHT,
  OVERSPEED_GRACE_SEC,
  PLAYER_SCREEN_Y,
  buildReportCard,
  createSimulationState,
  getLaneCenterOffset,
  stepSimulation,
} from './simulation';
import type { InputState } from './types';

const idleInput: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  tiltSteer: 0,
  hornJustPressed: false,
  headlightsJustToggled: false,
  leftIndicatorToggled: false,
  rightIndicatorToggled: false,
};

test('catalog ships all 6 free cars and 4 progressive missions', () => {
  assert.equal(CARS.length, 6);
  assert.equal(MISSIONS.length, 4);
  assert.equal(getMissionById('mission-1').name, 'Kharagpur to Kolkata (NH-16)');
  assert.equal(getMissionById('mission-3').requiresHeadlights, true);
  assert.equal(getMissionById('mission-4').weather, 'fog');
});

test('player car is positioned in center-friendly 55%-60% vertical band', () => {
  const ratio = PLAYER_SCREEN_Y / CANVAS_LOGICAL_HEIGHT;
  assert.ok(ratio >= 0.55 && ratio <= 0.6, `Expected 0.55 <= ${ratio.toFixed(3)} <= 0.60`);
});

test('game survives initial seconds without any player input', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  for (let i = 0; i < 90; i++) {
    stepSimulation(state, idleInput, 1 / 60, () => 0.9);
  }
  assert.equal(state.finished, false);
  assert.equal(state.safetyScore, 100);
  assert.ok(state.distanceKm > 0);
});

test('overspeeding triggers 3-second grace warning before deducting Safety Score', () => {
  const state = createSimulationState(getCarById('hyper-supercar'), getMissionById('mission-2'));
  state.spawnCooldown = 10;
  state.oncomingSpawnCooldown = 10;
  state.zoneCooldown = 10;
  state.activeSpeedLimitKmh = 30;
  state.speedKmh = 58;

  // Under 3s: flashes overspeeding + beep event, no penalty yet
  for (let i = 0; i < 40; i++) {
    stepSimulation(state, { ...idleInput, up: true }, 0.05, () => 0.9);
  }
  assert.equal(state.isOverspeeding, true);
  assert.equal(state.safetyScore, 100);

  // Cross 3.0s grace threshold
  for (let i = 0; i < 25; i++) {
    stepSimulation(state, { ...idleInput, up: true }, 0.05, () => 0.9);
  }
  assert.ok(OVERSPEED_GRACE_SEC === 3.0);
  assert.ok(state.safetyScore < 100);
  assert.ok(state.violations.some((v) => v.title.includes('Overspeeding')));
});

test('two-way NPC traffic stops cleanly behind Red Lights in both directions', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  state.spawnCooldown = 10;
  state.oncomingSpawnCooldown = 10;
  state.zoneCooldown = 10;
  state.speedKmh = 0;

  const m = state.mission;
  const playerLaneX = getLaneCenterOffset(0, m.playerLanes, m.oncomingLanes, state.laneWidth);
  const oncomingLaneX = getLaneCenterOffset(
    m.playerLanes,
    m.playerLanes,
    m.oncomingLanes,
    state.laneWidth
  );

  // Signal stop lines: player stopLineY = 200 + 91 = 291; oncomingStopLineY = 200 + 30.8 = 230.8
  state.zones.push({
    id: 50,
    kind: 'signal',
    y: 200,
    height: 140,
    speedLimitKmh: 40,
    signalState: 'red',
    signalTimer: 5,
    triggeredViolation: false,
    clearedAwarded: false,
    limitApplied: true,
  });

  state.entities.push(
    {
      id: 51,
      kind: 'traffic_taxi',
      x: playerLaneX,
      y: 370, // front bumper at 370 - 33 = 337, approaching stopLineY 291 upward
      width: 35,
      height: 66,
      lane: 0,
      isOncomingSide: false,
      speedKmh: 28,
      baseSpeedKmh: 28,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: false,
      hitTriggered: false,
      giveWayAwarded: false,
      indicatorSide: null,
      color: '#FACC15',
    },
    {
      id: 52,
      kind: 'traffic_car',
      x: oncomingLaneX,
      y: 135, // front bumper at 135 + 32 = 167, approaching oncomingStopLineY 230.8 downward
      width: 34,
      height: 64,
      lane: m.playerLanes,
      isOncomingSide: true,
      speedKmh: -42,
      baseSpeedKmh: -42,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: true,
      hitTriggered: false,
      giveWayAwarded: false,
      indicatorSide: null,
      color: '#94A3B8',
    }
  );

  for (let i = 0; i < 35; i++) {
    stepSimulation(state, { ...idleInput, down: true }, 0.05, () => 0.9);
  }

  const taxi = state.entities.find((e) => e.id === 51)!;
  const oncoming = state.entities.find((e) => e.id === 52)!;
  assert.ok(taxi.speedKmh < 5, `Expected left-side taxi to stop at red light, got ${taxi.speedKmh}`);
  assert.ok(
    Math.abs(oncoming.speedKmh) < 5,
    `Expected oncoming car to stop at red light, got ${oncoming.speedKmh}`
  );
});

test('strict lane centering & non-overlap spacing keep NPC vehicles separated in both carriageways', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  state.spawnCooldown = 10;
  state.oncomingSpawnCooldown = 10;
  state.zoneCooldown = 10;

  const m = state.mission;
  const lane0X = getLaneCenterOffset(0, m.playerLanes, m.oncomingLanes, state.laneWidth);
  const oncomingLane = m.playerLanes;
  const oncomingX = getLaneCenterOffset(oncomingLane, m.playerLanes, m.oncomingLanes, state.laneWidth);

  state.entities.push(
    {
      id: 61,
      kind: 'traffic_truck',
      x: lane0X + 25, // intentionally off-center: AI should snap back to lane center
      y: 180,
      width: 42,
      height: 96,
      lane: 0,
      isOncomingSide: false,
      speedKmh: 15,
      baseSpeedKmh: 15,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: false,
      hitTriggered: false,
      giveWayAwarded: false,
      indicatorSide: null,
      color: '#EA580C',
    },
    {
      id: 62,
      kind: 'traffic_bike',
      x: lane0X,
      y: 260, // fast bike behind slow truck
      width: 18,
      height: 38,
      lane: 0,
      isOncomingSide: false,
      speedKmh: 34,
      baseSpeedKmh: 34,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: false,
      hitTriggered: false,
      giveWayAwarded: false,
      indicatorSide: null,
      color: '#0284C7',
    },
    {
      id: 63,
      kind: 'traffic_truck',
      x: oncomingX,
      y: 320,
      width: 42,
      height: 96,
      lane: oncomingLane,
      isOncomingSide: true,
      speedKmh: -26,
      baseSpeedKmh: -26,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: true,
      hitTriggered: false,
      giveWayAwarded: false,
      indicatorSide: null,
      color: '#EA580C',
    },
    {
      id: 64,
      kind: 'traffic_car',
      x: oncomingX,
      y: 210, // faster oncoming car behind slow truck
      width: 34,
      height: 64,
      lane: oncomingLane,
      isOncomingSide: true,
      speedKmh: -55,
      baseSpeedKmh: -55,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: true,
      hitTriggered: false,
      giveWayAwarded: false,
      indicatorSide: null,
      color: '#3B82F6',
    }
  );

  for (let i = 0; i < 30; i++) {
    stepSimulation(state, idleInput, 0.05, () => 0.9);
  }

  const truck = state.entities.find((e) => e.id === 61)!;
  const bike = state.entities.find((e) => e.id === 62)!;
  const onTruck = state.entities.find((e) => e.id === 63)!;
  const onCar = state.entities.find((e) => e.id === 64)!;

  assert.equal(truck.x, lane0X);
  assert.ok(bike.y - truck.y >= (bike.height + truck.height) / 2 + 24);
  assert.ok(onTruck.y - onCar.y >= (onTruck.height + onCar.height) / 2 + 24);
});

test('turn indicator awards bonus when changing lanes in signaled direction', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  assert.equal(state.playerLaneIndex, 1);

  stepSimulation(state, { ...idleInput, leftIndicatorToggled: true }, 0.016, () => 0.9);
  assert.equal(state.indicatorSide, 'left');

  // Steer left across lane boundary into lane 0
  for (let i = 0; i < 25; i++) {
    stepSimulation(state, { ...idleInput, left: true }, 0.05, () => 0.9);
  }
  assert.equal(state.playerLaneIndex, 0);
  assert.equal(state.indicatorBonusesCount, 1);
});

test('ambulance give-way awards bonus when player clears its lane', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  const m = state.mission;
  const lane1X = getLaneCenterOffset(1, m.playerLanes, m.oncomingLanes, state.laneWidth);
  const lane0X = getLaneCenterOffset(0, m.playerLanes, m.oncomingLanes, state.laneWidth);

  state.playerX = lane0X;
  state.playerLaneIndex = 0;
  state.entities.push({
    id: 88,
    kind: 'ambulance',
    x: lane1X,
    y: PLAYER_SCREEN_Y - 30,
    width: 38,
    height: 76,
    lane: 1,
    isOncomingSide: false,
    speedKmh: 75,
    baseSpeedKmh: 75,
    vx: 0,
    wobblePhase: 0,
    alertedByHorn: false,
    passedAwarded: true,
    hitTriggered: false,
    giveWayAwarded: false,
    indicatorSide: null,
    color: '#F8FAFC',
  });

  stepSimulation(state, idleInput, 0.016, () => 0.9);
  assert.equal(state.ambulanceBonusesCount, 1);
});

test('mission unlock requires finishing before timer ends with >= 80% Safety Score', () => {
  const passState = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  passState.distanceKm = passState.mission.targetDistanceKm;
  passState.safetyScore = 84;
  stepSimulation(passState, idleInput, 0.016, () => 0.9);
  const passReport = buildReportCard(passState, 1);
  assert.equal(passReport.missionPassed, true);
  assert.equal(passReport.nextMissionUnlocked, true);
  assert.equal(passReport.unlockedMissionNumber, 2);

  const lowScoreState = createSimulationState(getCarById('desi-hatch'), getMissionById('mission-1'));
  lowScoreState.distanceKm = lowScoreState.mission.targetDistanceKm;
  lowScoreState.safetyScore = 72;
  stepSimulation(lowScoreState, idleInput, 0.016, () => 0.9);
  const lowReport = buildReportCard(lowScoreState, 1);
  assert.equal(lowReport.missionPassed, false);
  assert.equal(lowReport.nextMissionUnlocked, false);
});
