import test from 'node:test';
import assert from 'node:assert/strict';
import { getCarById, getLocationById, CARS, LOCATIONS } from './catalog';
import {
  buildReportCard,
  createSimulationState,
  stepSimulation,
  PLAYER_SCREEN_Y,
} from './simulation';
import type { InputState } from './types';

const idleInput: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  hornJustPressed: false,
  headlightsJustToggled: false,
};

test('catalog ships all 6 unlocked cars and 4 Indian locations', () => {
  assert.equal(CARS.length, 6);
  assert.equal(LOCATIONS.length, 4);
  assert.equal(getLocationById('expressway').lanes, 4);
  assert.equal(getLocationById('darjeeling').lanes, 2);
  assert.equal(getLocationById('mumbai').requiresHeadlights, true);
});

test('game survives initial seconds without any player input', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getLocationById('kolkata'));
  for (let i = 0; i < 90; i++) {
    stepSimulation(state, idleInput, 1 / 60, () => 0.9);
  }
  assert.equal(state.finished, false);
  assert.equal(state.safetyScore, 100);
  assert.ok(state.distanceKm > 0);
});

test('monsoon braking distance is longer than dry city braking', () => {
  const dry = createSimulationState(getCarById('desi-hatch'), getLocationById('kolkata'));
  const wet = createSimulationState(getCarById('desi-hatch'), getLocationById('mumbai'));
  dry.speedKmh = 90;
  wet.speedKmh = 90;

  const brakeInput: InputState = { ...idleInput, down: true };
  stepSimulation(dry, brakeInput, 0.05, () => 0.9);
  stepSimulation(wet, brakeInput, 0.05, () => 0.9);

  assert.ok(wet.speedKmh > dry.speedKmh, 'Wet road should retain more speed while braking');
});

test('honking alerts stray animals and penalizes inside Hospital Zones', () => {
  const state = createSimulationState(getCarById('kolkata-taxi'), getLocationById('kolkata'));
  state.entities.push({
    id: 99,
    kind: 'stray_cow',
    x: state.playerX,
    y: PLAYER_SCREEN_Y - 140,
    width: 34,
    height: 24,
    lane: 1,
    speedKmh: 0,
    vx: 20,
    wobblePhase: 0,
    alertedByHorn: false,
    passedAwarded: false,
    hitTriggered: false,
    color: '#fff',
  });

  stepSimulation(state, { ...idleInput, hornJustPressed: true }, 0.016, () => 0.9);
  assert.equal(state.hornAlertsCount, 1);
  assert.equal(state.entities[0].alertedByHorn, true);

  // Now test honking inside a Hospital Zone
  state.hornCooldown = 0;
  state.zones.push({
    id: 100,
    kind: 'hospital',
    y: PLAYER_SCREEN_Y - 80,
    height: 260,
    signalState: 'green',
    signalTimer: 4,
    triggeredViolation: false,
    clearedAwarded: false,
  });

  const scoreBefore = state.safetyScore;
  stepSimulation(state, { ...idleInput, hornJustPressed: true }, 0.016, () => 0.9);
  assert.ok(state.safetyScore < scoreBefore);
  assert.ok(state.violations.some((v) => v.title.includes('Hospital Zone')));
});

test('SUV suspension mitigates pothole penalty compared to supercar', () => {
  const suvState = createSimulationState(getCarById('desi-suv'), getLocationById('mumbai'));
  const superState = createSimulationState(getCarById('hyper-supercar'), getLocationById('mumbai'));

  for (const s of [suvState, superState]) {
    s.speedKmh = 65;
    s.entities.push({
      id: 50,
      kind: 'pothole',
      x: s.playerX,
      y: PLAYER_SCREEN_Y,
      width: 44,
      height: 34,
      lane: 1,
      speedKmh: 0,
      vx: 0,
      wobblePhase: 0,
      alertedByHorn: false,
      passedAwarded: false,
      hitTriggered: false,
      color: '#000',
    });
    stepSimulation(s, idleInput, 0.016, () => 0.9);
  }

  assert.ok(
    suvState.safetyScore > superState.safetyScore,
    `SUV (${suvState.safetyScore}) should lose fewer points than Supercar (${superState.safetyScore})`
  );
});

test('crossing red signal triggers awareness tip and penalty', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getLocationById('kolkata'));
  state.speedKmh = 50;
  const height = 140;
  // Position signal so stop line (y + height * 0.65) aligns with PLAYER_SCREEN_Y
  state.zones.push({
    id: 77,
    kind: 'signal',
    y: PLAYER_SCREEN_Y - height * 0.65,
    height,
    signalState: 'red',
    signalTimer: 3,
    triggeredViolation: false,
    clearedAwarded: false,
  });

  stepSimulation(state, idleInput, 0.016, () => 0.9);
  assert.ok(state.pendingAwareness !== null);
  assert.equal(state.pendingAwareness?.category, 'signal');
  assert.equal(state.safetyScore, 85);
});

test('report card awards 5-star badge when all tasks complete with high score', () => {
  const state = createSimulationState(getCarById('desi-hatch'), getLocationById('kolkata'));
  state.distanceKm = state.location.targetDistanceKm;
  state.hornAlertsCount = 3;
  stepSimulation(state, idleInput, 0.016, () => 0.9);

  assert.equal(state.finished, true);
  assert.equal(state.finishReason, 'completed');

  const report = buildReportCard(state);
  assert.equal(report.stars, 5);
  assert.equal(report.fiveStarBadge, true);
  assert.equal(report.tasksCompleted, 3);
});
