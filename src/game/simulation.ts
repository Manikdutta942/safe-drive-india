import type {
  CarSpec,
  HazardKind,
  InputState,
  MissionSpec,
  ReportCardSummary,
  RoadZone,
  SafetyTask,
  SimulationState,
  WorldEntity,
} from './types';

export const CANVAS_LOGICAL_HEIGHT = 760;
export const PLAYER_SCREEN_Y = 435; // ~57% from top — centered cleanly clear of top & bottom HUD
export const PX_PER_METER = 18;
export const METERS_PER_GAME_KM = 550;
export const DIVIDER_WIDTH = 14;
export const OVERSPEED_GRACE_SEC = 3.0;

export function getLaneWidth(totalLanes: number): number {
  if (totalLanes >= 4) return 80;
  return 92;
}

export function getRoadWidth(playerLanes: number, oncomingLanes: number): number {
  const totalLanes = playerLanes + oncomingLanes;
  return totalLanes * getLaneWidth(totalLanes) + DIVIDER_WIDTH;
}

/**
 * Global lane index:
 * 0 .. playerLanes - 1 => left side of central divider (player carriageway)
 * playerLanes .. totalLanes - 1 => right side of central divider (oncoming carriageway)
 */
export function getLaneCenterOffset(
  laneIndex: number,
  playerLanes: number,
  oncomingLanes: number,
  laneWidth: number
): number {
  const totalWidth = (playerLanes + oncomingLanes) * laneWidth + DIVIDER_WIDTH;
  const leftEdge = -totalWidth / 2;
  if (laneIndex < playerLanes) {
    return leftEdge + laneWidth * (laneIndex + 0.5);
  }
  return leftEdge + playerLanes * laneWidth + DIVIDER_WIDTH + laneWidth * (laneIndex - playerLanes + 0.5);
}

export function getPlayerBounds(
  playerLanes: number,
  oncomingLanes: number,
  laneWidth: number,
  carWidth: number
): { minX: number; maxX: number } {
  const totalWidth = (playerLanes + oncomingLanes) * laneWidth + DIVIDER_WIDTH;
  const leftEdge = -totalWidth / 2;
  const dividerLeftEdge = leftEdge + playerLanes * laneWidth;
  return {
    minX: leftEdge + carWidth / 2 + 6,
    maxX: dividerLeftEdge - carWidth / 2 - 4,
  };
}

export function getLaneIndexFromX(
  x: number,
  playerLanes: number,
  oncomingLanes: number,
  laneWidth: number
): number {
  const totalWidth = (playerLanes + oncomingLanes) * laneWidth + DIVIDER_WIDTH;
  const leftEdge = -totalWidth / 2;
  const rel = x - leftEdge;
  const idx = Math.floor(rel / laneWidth);
  return Math.max(0, Math.min(playerLanes - 1, idx));
}

export function createInitialTasks(mission: MissionSpec): SafetyTask[] {
  return [
    {
      id: 'distance',
      title: `Reach destination (${mission.targetDistanceKm.toFixed(1)} km) in time`,
      current: 0,
      target: mission.targetDistanceKm,
      completed: false,
      failed: false,
    },
    {
      id: 'horn_alerts',
      title: 'Keep Safety Score ≥ 80% & alert hazards',
      current: 0,
      target: 1,
      completed: false,
      failed: false,
    },
    {
      id: 'rule_compliance',
      title: 'Obey Speed Limits, Signals & Zones',
      current: 0,
      target: 1,
      completed: false,
      failed: false,
    },
  ];
}

export function createSimulationState(car: CarSpec, mission: MissionSpec): SimulationState {
  const totalLanes = mission.playerLanes + mission.oncomingLanes;
  const laneWidth = getLaneWidth(totalLanes);
  const roadWidth = getRoadWidth(mission.playerLanes, mission.oncomingLanes);
  const startLane = mission.playerLanes > 1 ? 1 : 0;
  const startX = getLaneCenterOffset(startLane, mission.playerLanes, mission.oncomingLanes, laneWidth);

  return {
    car,
    mission,
    roadWidth,
    dividerWidth: DIVIDER_WIDTH,
    laneWidth,
    totalLanes,
    playerX: startX,
    playerY: PLAYER_SCREEN_Y,
    playerLaneIndex: startLane,
    playerSteerAngle: 0,
    speedKmh: 38,
    activeSpeedLimitKmh: mission.defaultSpeedLimitKmh,
    overspeedGraceTimer: 0,
    overspeedBeepCooldown: 0,
    isOverspeeding: false,
    distanceKm: 0,
    timeRemainingSec: mission.timeLimitSec,
    safetyScore: 100,
    headlightsOn: false,
    indicatorSide: null,
    indicatorTimer: 0,
    indicatorBlinkPhase: 0,
    hornActiveTimer: 0,
    hornCooldown: 0,
    headlightWarningTimer: 0,
    screenShake: 0,
    hitFlashTimer: 0,
    worldScrollPx: 0,
    curveOffsetPhase: 0,
    elapsedSec: 0,
    entities: [],
    zones: [],
    callouts: [],
    skidMarks: [],
    nextId: 1,
    spawnCooldown: 0.55,
    oncomingSpawnCooldown: 0.45,
    zoneCooldown: 4.5,
    hornAlertsCount: 0,
    ruleViolationsCount: 0,
    safePassesCount: 0,
    indicatorBonusesCount: 0,
    ambulanceBonusesCount: 0,
    violations: [],
    pendingAwareness: null,
    tasks: createInitialTasks(mission),
    finished: false,
    finishReason: null,
    activeZone: null,
    activeSignalState: null,
    soundEvents: [],
  };
}

function addCallout(
  state: SimulationState,
  text: string,
  x: number,
  y: number,
  color: string,
  duration = 1.25
): void {
  state.callouts.push({
    id: state.nextId++,
    text,
    x,
    y,
    color,
    life: duration,
    maxLife: duration,
  });
}

function applyViolation(
  state: SimulationState,
  title: string,
  penalty: number,
  tip: string,
  category: 'collision' | 'signal' | 'zone' | 'visibility',
  showPopup: boolean
): void {
  state.safetyScore = Math.max(0, state.safetyScore - penalty);
  state.ruleViolationsCount += 1;
  state.violations.push({
    id: state.nextId++,
    title,
    penalty,
    distanceKm: Number(state.distanceKm.toFixed(2)),
    tip,
  });

  if (showPopup && !state.pendingAwareness) {
    state.pendingAwareness = {
      title,
      message: tip,
      penalty,
      category,
    };
  }
}

export function isLaneTrafficKind(kind: HazardKind): boolean {
  return (
    kind === 'traffic_car' ||
    kind === 'traffic_taxi' ||
    kind === 'traffic_truck' ||
    kind === 'traffic_auto' ||
    kind === 'traffic_bike'
  );
}

function hasClearSpawnGap(
  state: SimulationState,
  lane: number,
  spawnY: number,
  height: number,
  minGapPx = 72
): boolean {
  return !state.entities.some((e) => {
    if (e.lane !== lane) return false;
    if (e.kind === 'pothole' || e.kind === 'speed_breaker') return false;
    return Math.abs(e.y - spawnY) < (e.height + height) * 0.5 + minGapPx;
  });
}

export function spawnOncomingVehicle(
  state: SimulationState,
  rng: () => number = Math.random
): void {
  const { playerLanes, oncomingLanes } = state.mission;
  if (oncomingLanes <= 0) return;

  const oncomingLane = playerLanes + Math.floor(rng() * oncomingLanes);
  const x = getLaneCenterOffset(oncomingLane, playerLanes, oncomingLanes, state.laneWidth);

  const r = rng();
  const kind: HazardKind =
    r < 0.24
      ? 'traffic_truck'
      : r < 0.48
        ? 'traffic_taxi'
        : r < 0.64
          ? 'traffic_bike'
          : r < 0.78
            ? 'traffic_auto'
            : 'traffic_car';

  const palette = ['#94A3B8', '#3B82F6', '#E2E8F0', '#0D9488', '#6366F1'];
  const color =
    kind === 'traffic_truck'
      ? '#EA580C'
      : kind === 'traffic_taxi'
        ? '#FACC15'
        : kind === 'traffic_auto'
          ? '#16A34A'
          : kind === 'traffic_bike'
            ? '#0284C7'
            : palette[Math.floor(rng() * palette.length)];

  const width =
    kind === 'traffic_truck'
      ? 42
      : kind === 'traffic_auto'
        ? 28
        : kind === 'traffic_bike'
          ? 18
          : 34;
  const height =
    kind === 'traffic_truck'
      ? 96
      : kind === 'traffic_auto'
        ? 46
        : kind === 'traffic_bike'
          ? 38
          : 64;
  const speed =
    kind === 'traffic_truck'
      ? -(26 + rng() * 14)
      : kind === 'traffic_auto'
        ? -(28 + rng() * 14)
        : -(34 + rng() * 22);

  const spawnY = -85;
  if (!hasClearSpawnGap(state, oncomingLane, spawnY, height, 76)) return;

  state.entities.push({
    id: state.nextId++,
    kind,
    x,
    y: spawnY,
    width,
    height,
    lane: oncomingLane,
    isOncomingSide: true,
    speedKmh: speed,
    baseSpeedKmh: speed,
    vx: 0,
    wobblePhase: 0,
    alertedByHorn: false,
    passedAwarded: true, // opposite carriageway vehicles don't count as player overtakes
    hitTriggered: false,
    giveWayAwarded: false,
    indicatorSide: null,
    color,
  });
}

export function spawnPlayerSideEntity(
  state: SimulationState,
  rng: () => number = Math.random
): void {
  const { playerLanes, oncomingLanes, hazardWeights } = state.mission;

  const lane = Math.floor(rng() * playerLanes);
  const roll = rng();

  // Rare hazards (stray cows/dogs/drunk pedestrians reduced by 75%; wrong-side bikes kept at ~5%; occasional ambulance)
  let kind: HazardKind = 'traffic_car';
  if (roll < hazardWeights.wrongSide) {
    kind = 'wrong_side_bike'; // ~5%
  } else if (roll < hazardWeights.wrongSide + hazardWeights.drunkPedestrian) {
    kind = 'drunk_pedestrian'; // ~1.5-2%
  } else if (roll < hazardWeights.wrongSide + hazardWeights.drunkPedestrian + hazardWeights.strayAnimal) {
    kind = rng() < 0.55 ? 'stray_cow' : 'stray_dog'; // ~2%
  } else if (
    roll <
    hazardWeights.wrongSide +
      hazardWeights.drunkPedestrian +
      hazardWeights.strayAnimal +
      hazardWeights.ambulance
  ) {
    kind = 'ambulance';
  } else if (
    roll <
    hazardWeights.wrongSide +
      hazardWeights.drunkPedestrian +
      hazardWeights.strayAnimal +
      hazardWeights.ambulance +
      hazardWeights.pothole
  ) {
    kind = 'pothole';
  } else if (
    roll <
    hazardWeights.wrongSide +
      hazardWeights.drunkPedestrian +
      hazardWeights.strayAnimal +
      hazardWeights.ambulance +
      hazardWeights.pothole +
      hazardWeights.speedBreaker
  ) {
    kind = 'speed_breaker';
  } else {
    const tRoll = rng();
    if (state.mission.id === 'mission-1' || state.mission.id === 'mission-2') {
      kind =
        tRoll < 0.28
          ? 'traffic_taxi'
          : tRoll < 0.46
            ? 'traffic_bike'
            : tRoll < 0.64
              ? 'traffic_auto'
              : tRoll < 0.8
                ? 'traffic_truck'
                : 'traffic_car';
    } else {
      kind =
        tRoll < 0.28
          ? 'traffic_truck'
          : tRoll < 0.48
            ? 'traffic_taxi'
            : tRoll < 0.64
              ? 'traffic_bike'
              : 'traffic_car';
    }
  }

  // Only one active ambulance at a time
  if (kind === 'ambulance' && state.entities.some((e) => e.kind === 'ambulance')) {
    kind = 'traffic_car';
  }

  const playerLeftEdge = -state.roadWidth / 2;
  const playerRightEdge = playerLeftEdge + playerLanes * state.laneWidth;

  let x = getLaneCenterOffset(lane, playerLanes, oncomingLanes, state.laneWidth);
  let y = -80;
  let width = 34;
  let height = 64;
  let speedKmh = 22 + rng() * 12;
  let vx = 0;
  let color = '#64748B';

  switch (kind) {
    case 'traffic_taxi':
      color = '#FACC15';
      width = 35;
      height = 66;
      speedKmh = 20 + rng() * 9;
      break;
    case 'traffic_truck':
      color = '#EA580C';
      width = 42;
      height = 96;
      speedKmh = 14 + rng() * 8;
      break;
    case 'traffic_auto':
      color = '#16A34A';
      width = 28;
      height = 46;
      speedKmh = 17 + rng() * 8;
      break;
    case 'traffic_bike':
      color = '#0284C7';
      width = 18;
      height = 38;
      speedKmh = 23 + rng() * 10;
      break;
    case 'traffic_car': {
      const palette = ['#94A3B8', '#3B82F6', '#E2E8F0', '#0D9488', '#6366F1'];
      color = palette[Math.floor(rng() * palette.length)];
      width = 34;
      height = 64;
      speedKmh = 22 + rng() * 11;
      break;
    }
    case 'ambulance':
      x = getLaneCenterOffset(state.playerLaneIndex, playerLanes, oncomingLanes, state.laneWidth);
      y = CANVAS_LOGICAL_HEIGHT + 75;
      width = 38;
      height = 76;
      speedKmh = Math.max(66, state.speedKmh + 22);
      color = '#F8FAFC';
      break;
    case 'wrong_side_bike':
      color = '#EF4444';
      width = 18;
      height = 38;
      speedKmh = -(26 + rng() * 14);
      break;
    case 'drunk_pedestrian':
      x = playerLeftEdge - 12;
      vx = 44;
      width = 18;
      height = 18;
      speedKmh = 0;
      color = '#F97316';
      break;
    case 'stray_cow':
      x = playerLeftEdge - 16;
      vx = 32;
      width = 32;
      height = 22;
      speedKmh = 0;
      color = '#F5F5F4';
      break;
    case 'stray_dog':
      x = playerLeftEdge - 10;
      vx = 52;
      width = 20;
      height = 14;
      speedKmh = 0;
      color = '#D97706';
      break;
    case 'pothole':
      width = 42;
      height = 32;
      speedKmh = 0;
      color = '#0F172A';
      break;
    case 'speed_breaker':
      x = (playerLeftEdge + playerRightEdge) / 2;
      width = playerLanes * state.laneWidth - 12;
      height = 16;
      speedKmh = 0;
      color = '#FBBF24';
      break;
  }

  if (isLaneTrafficKind(kind) || kind === 'wrong_side_bike') {
    if (!hasClearSpawnGap(state, lane, y, height, 72)) return;
  } else if (kind !== 'ambulance') {
    const tooClose = state.entities.some(
      (e) => !e.isOncomingSide && e.y < 110 && Math.abs(e.x - x) < (e.width + width) * 0.85
    );
    if (tooClose) return;
  }

  state.entities.push({
    id: state.nextId++,
    kind,
    x,
    y,
    width,
    height,
    lane: kind === 'ambulance' ? state.playerLaneIndex : lane,
    isOncomingSide: false,
    speedKmh,
    baseSpeedKmh: speedKmh,
    vx,
    wobblePhase: rng() * Math.PI * 2,
    alertedByHorn: false,
    passedAwarded: kind === 'ambulance',
    hitTriggered: false,
    giveWayAwarded: false,
    indicatorSide: null,
    color,
  });
}

export function spawnEntity(state: SimulationState, rng: () => number = Math.random): void {
  if (rng() < 0.42) {
    spawnOncomingVehicle(state, rng);
  } else {
    spawnPlayerSideEntity(state, rng);
  }
}

export function spawnZone(state: SimulationState, rng: () => number = Math.random): void {
  const w = state.mission.hazardWeights;
  const total = w.trafficSignal + w.schoolZone + w.hospitalZone + w.cityZone + w.highwayZone;
  const r = rng() * total;

  let kind: RoadZone['kind'] = 'city';
  let speedLimitKmh = 40;

  if (r < w.trafficSignal) {
    kind = 'signal';
    speedLimitKmh = state.activeSpeedLimitKmh;
  } else if (r < w.trafficSignal + w.schoolZone) {
    kind = 'school';
    speedLimitKmh = 30;
  } else if (r < w.trafficSignal + w.schoolZone + w.hospitalZone) {
    kind = 'hospital';
    speedLimitKmh = 30;
  } else if (r < w.trafficSignal + w.schoolZone + w.hospitalZone + w.cityZone) {
    kind = state.mission.weather === 'clear' ? 'city' : 'rain_fog';
    speedLimitKmh = state.mission.weather === 'clear' ? 40 : 50;
  } else {
    kind = state.mission.weather === 'clear' ? 'highway' : 'rain_fog';
    speedLimitKmh = state.mission.weather === 'clear' ? 80 : 50;
  }

  const height = kind === 'signal' ? 140 : 320;
  const initialSignal: RoadZone['signalState'] =
    kind === 'signal' ? (rng() < 0.55 ? 'red' : 'green') : 'green';

  state.zones.push({
    id: state.nextId++,
    kind,
    y: -height - 40,
    height,
    speedLimitKmh,
    signalState: initialSignal,
    signalTimer: initialSignal === 'red' ? 3.8 : 4.2,
    triggeredViolation: false,
    clearedAwarded: false,
    limitApplied: false,
  });
}

export function checkAABB(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) * 0.44 &&
    Math.abs(ay - by) < (ah + bh) * 0.44
  );
}

export function stepSimulation(
  state: SimulationState,
  input: InputState,
  rawDt: number,
  rng: () => number = Math.random
): void {
  if (state.finished || state.pendingAwareness) {
    return;
  }

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.elapsedSec += dt;
  state.timeRemainingSec = Math.max(0, state.timeRemainingSec - dt);
  state.soundEvents = [];

  if (input.headlightsJustToggled) {
    state.headlightsOn = !state.headlightsOn;
  }

  // Blinking L/R Indicators
  if (input.leftIndicatorToggled) {
    state.indicatorSide = state.indicatorSide === 'left' ? null : 'left';
    state.indicatorTimer = state.indicatorSide ? 6.0 : 0;
  }
  if (input.rightIndicatorToggled) {
    state.indicatorSide = state.indicatorSide === 'right' ? null : 'right';
    state.indicatorTimer = state.indicatorSide ? 6.0 : 0;
  }
  if (state.indicatorTimer > 0) {
    state.indicatorTimer = Math.max(0, state.indicatorTimer - dt);
    state.indicatorBlinkPhase += dt * 7;
    if (state.indicatorTimer <= 0) {
      state.indicatorSide = null;
    }
  }

  // Decay timers
  state.hornActiveTimer = Math.max(0, state.hornActiveTimer - dt);
  state.hornCooldown = Math.max(0, state.hornCooldown - dt);
  state.screenShake = Math.max(0, state.screenShake - dt * 2.8);
  state.hitFlashTimer = Math.max(0, state.hitFlashTimer - dt);

  // Speed & braking physics
  const { physics } = state.car;
  const effectiveBraking = physics.brakingDecel * state.mission.brakingMultiplier;

  if (input.up) {
    state.speedKmh = Math.min(physics.maxSpeedKmh, state.speedKmh + physics.acceleration * dt);
  } else if (input.down) {
    const prevSpeed = state.speedKmh;
    state.speedKmh = Math.max(0, state.speedKmh - effectiveBraking * dt);
    if (prevSpeed > 45 && state.speedKmh > 12) {
      if (Math.floor(state.elapsedSec * 12) % 3 === 0) {
        state.skidMarks.push(
          {
            x1: state.playerX - physics.width * 0.34,
            y1: state.playerY + physics.height * 0.38,
            x2: state.playerX - physics.width * 0.34,
            y2: state.playerY + physics.height * 0.56,
            alpha: 0.45,
          },
          {
            x1: state.playerX + physics.width * 0.34,
            y1: state.playerY + physics.height * 0.38,
            x2: state.playerX + physics.width * 0.34,
            y2: state.playerY + physics.height * 0.56,
            alpha: 0.45,
          }
        );
      }
      if (state.car.physics.brakingDecel > 60 && rng() < 0.14) {
        state.soundEvents.push({ type: 'brake_screech' });
      }
    }
  } else {
    // Gentle cruise floor toward 36 km/h so driving feels fluid
    if (state.speedKmh > 38) {
      state.speedKmh = Math.max(38, state.speedKmh - 9 * dt);
    } else if (state.speedKmh < 34) {
      state.speedKmh = Math.min(34, state.speedKmh + 12 * dt);
    }
  }

  // Combined Steering: Desktop/Touch Buttons + Analog Tilt Steering
  let steerInput = 0;
  if (input.left) steerInput -= 1;
  if (input.right) steerInput += 1;
  if (Math.abs(input.tiltSteer) > 0.01) {
    steerInput = Math.max(-1, Math.min(1, steerInput + input.tiltSteer));
  }

  const steerFactor = 0.45 + 0.55 * Math.min(1, state.speedKmh / 50);
  state.playerX += steerInput * physics.steerSpeed * steerFactor * dt;

  // Clamp within player's side of the 2-way highway (never cross central divider)
  const bounds = getPlayerBounds(
    state.mission.playerLanes,
    state.mission.oncomingLanes,
    state.laneWidth,
    physics.width
  );
  state.playerX = Math.max(bounds.minX, Math.min(bounds.maxX, state.playerX));

  // Turn Indicator Lane-Change Bonus check
  const newLane = getLaneIndexFromX(
    state.playerX,
    state.mission.playerLanes,
    state.mission.oncomingLanes,
    state.laneWidth
  );
  if (newLane !== state.playerLaneIndex) {
    const movedLeft = newLane < state.playerLaneIndex;
    const movedRight = newLane > state.playerLaneIndex;
    if (
      (movedLeft && state.indicatorSide === 'left') ||
      (movedRight && state.indicatorSide === 'right')
    ) {
      state.indicatorBonusesCount += 1;
      state.safetyScore = Math.min(100, state.safetyScore + 2);
      addCallout(state, '+5 Safe Indicator!', state.playerX, state.playerY - 46, '#38BDF8', 1.15);
      state.soundEvents.push({ type: 'alert_ack' });
    }
    state.playerLaneIndex = newLane;
  }

  const targetAngle = steerInput * 0.14 * steerFactor;
  state.playerSteerAngle += (targetAngle - state.playerSteerAngle) * Math.min(1, dt * 12);

  // World scroll & distance
  const speedMs = state.speedKmh / 3.6;
  const scrollPx = speedMs * PX_PER_METER * dt;
  state.worldScrollPx += scrollPx;
  state.distanceKm += (speedMs * dt) / METERS_PER_GAME_KM;

  if (state.mission.weather === 'fog') {
    state.curveOffsetPhase += speedMs * dt * 0.03;
  }

  // Scroll skid marks
  for (let i = state.skidMarks.length - 1; i >= 0; i--) {
    state.skidMarks[i].y1 += scrollPx;
    state.skidMarks[i].y2 += scrollPx;
    state.skidMarks[i].alpha -= dt * 0.25;
    if (state.skidMarks[i].y1 > CANVAS_LOGICAL_HEIGHT + 60 || state.skidMarks[i].alpha <= 0) {
      state.skidMarks.splice(i, 1);
    }
  }

  // Update Zones & Speed Limit Signboards
  state.activeZone = null;
  state.activeSignalState = null;

  for (let i = state.zones.length - 1; i >= 0; i--) {
    const z = state.zones[i];
    z.y += scrollPx;

    if (z.kind === 'signal') {
      z.signalTimer -= dt;
      if (z.signalTimer <= 0) {
        if (z.signalState === 'green') {
          z.signalState = 'yellow';
          z.signalTimer = 1.6;
        } else if (z.signalState === 'yellow') {
          z.signalState = 'red';
          z.signalTimer = 3.6;
        } else {
          z.signalState = 'green';
          z.signalTimer = 4.2;
        }
      }
    } else if (!z.limitApplied && z.y + 40 >= state.playerY - 150) {
      // Roadside Speed Limit Signboard updates HUD limit as player passes the pole
      z.limitApplied = true;
      state.activeSpeedLimitKmh = z.speedLimitKmh;
    }

    const playerInsideZone = state.playerY >= z.y && state.playerY <= z.y + z.height;

    if (playerInsideZone) {
      state.activeZone = z.kind;
      if (z.kind === 'signal') {
        state.activeSignalState = z.signalState;
        const stopLineY = z.y + z.height * 0.65;
        if (
          z.signalState === 'red' &&
          !z.triggeredViolation &&
          state.playerY < stopLineY + 12 &&
          state.playerY > stopLineY - 26 &&
          state.speedKmh > 12
        ) {
          z.triggeredViolation = true;
          applyViolation(
            state,
            'Red Light Violation',
            15,
            'Tip: Always stop behind the zebra crossing when the signal turns Red!',
            'signal',
            true
          );
          addCallout(state, '-15 Red Light!', state.playerX, state.playerY - 48, '#EF4444');
          state.soundEvents.push({ type: 'thud' });
        }
      }
    }

    if (z.y > state.playerY + 40 && !z.clearedAwarded && !z.triggeredViolation) {
      z.clearedAwarded = true;
      if (z.kind === 'signal' || z.kind === 'school' || z.kind === 'hospital') {
        addCallout(state, '+5 Safe Zone', state.playerX, state.playerY - 40, '#10B981', 1.0);
      }
    }

    if (z.y > CANVAS_LOGICAL_HEIGHT + 160) {
      state.zones.splice(i, 1);
    }
  }

  // Overspeeding check with 3-second grace period + gentle warning beep
  state.overspeedBeepCooldown = Math.max(0, state.overspeedBeepCooldown - dt);
  if (state.speedKmh > state.activeSpeedLimitKmh + 1) {
    state.isOverspeeding = true;
    state.overspeedGraceTimer += dt;
    if (state.overspeedBeepCooldown <= 0) {
      state.soundEvents.push({ type: 'speed_warn' });
      state.overspeedBeepCooldown = 0.95;
    }
    if (state.overspeedGraceTimer >= OVERSPEED_GRACE_SEC) {
      state.overspeedGraceTimer = 0;
      applyViolation(
        state,
        `Overspeeding (${Math.round(state.speedKmh)} in ${state.activeSpeedLimitKmh} km/h zone)`,
        10,
        `Tip: Watch the circular roadside speed limit sign (${state.activeSpeedLimitKmh} km/h) and ease off the accelerator!`,
        'zone',
        false
      );
      addCallout(state, `-10 Over ${state.activeSpeedLimitKmh}!`, state.playerX, state.playerY - 52, '#EF4444');
      state.soundEvents.push({ type: 'thud' });
    }
  } else {
    state.isOverspeeding = false;
    state.overspeedGraceTimer = 0;
  }

  // Horn Mechanic
  if (input.hornJustPressed && state.hornCooldown <= 0) {
    state.hornActiveTimer = 0.45;
    state.hornCooldown = 0.35;
    state.soundEvents.push({ type: 'horn' });

    if (state.activeZone === 'hospital') {
      applyViolation(
        state,
        'Honked in Hospital Zone',
        10,
        'Tip: Hospitals are Silent Zones — never honk near hospitals!',
        'zone',
        false
      );
      addCallout(state, '-10 No-Honk Zone!', state.playerX, state.playerY - 52, '#EF4444');
    } else {
      let alertedSomeone = false;
      for (const e of state.entities) {
        if (
          !e.alertedByHorn &&
          (e.kind === 'stray_cow' ||
            e.kind === 'stray_dog' ||
            e.kind === 'drunk_pedestrian') &&
          e.y < state.playerY + 20 &&
          e.y > state.playerY - 260
        ) {
          e.alertedByHorn = true;
          e.vx = -75; // step back cleanly to left sidewalk
          alertedSomeone = true;
          state.hornAlertsCount += 1;
          addCallout(state, '+10 Safe Alert!', e.x, e.y - 24, '#38BDF8');
        }
      }
      if (alertedSomeone) {
        state.soundEvents.push({ type: 'alert_ack' });
      }
    }
  }

  // Headlights requirement check in monsoon / fog
  if (state.mission.requiresHeadlights && !state.headlightsOn && state.elapsedSec > 4) {
    state.headlightWarningTimer += dt;
    if (state.headlightWarningTimer >= 6.0) {
      state.headlightWarningTimer = 0;
      applyViolation(
        state,
        'Driving Without Headlights',
        8,
        'Tip: Turn on Headlights during heavy monsoon rain or mountain fog!',
        'visibility',
        true
      );
      addCallout(state, '-8 Lights Off!', state.playerX, state.playerY - 48, '#F59E0B');
    }
  } else {
    state.headlightWarningTimer = 0;
  }

  // Independent Spawning: left-side traffic/hazards + steady right-side oncoming stream
  state.spawnCooldown -= dt;
  if (state.spawnCooldown <= 0) {
    spawnPlayerSideEntity(state, rng);
    const speedFactor = Math.max(0.58, 1.28 - state.speedKmh / 190);
    state.spawnCooldown = (0.8 + rng() * 0.55) * speedFactor;
  }

  state.oncomingSpawnCooldown -= dt;
  if (state.oncomingSpawnCooldown <= 0) {
    spawnOncomingVehicle(state, rng);
    state.oncomingSpawnCooldown = 0.55 + rng() * 0.45;
  }

  state.zoneCooldown -= dt;
  if (state.zoneCooldown <= 0) {
    spawnZone(state, rng);
    state.zoneCooldown = 6.5 + rng() * 4.0;
  }

  // Strict Rule-Following AI:
  // 1. Strictly centered in lane, never cross divider
  // 2. Smoothly slow down for vehicles ahead & keep safe spacing
  // 3. Stop cleanly at Red (and late Yellow) Traffic Lights in both directions
  const { playerLanes, oncomingLanes } = state.mission;
  const activeSignalZones = state.zones.filter(
    (z) => z.kind === 'signal' && (z.signalState === 'red' || z.signalState === 'yellow')
  );

  for (const e of state.entities) {
    if (isLaneTrafficKind(e.kind) || e.kind === 'ambulance' || e.kind === 'wrong_side_bike') {
      if (e.isOncomingSide) {
        e.lane = Math.max(playerLanes, Math.min(playerLanes + oncomingLanes - 1, e.lane));
      } else {
        e.lane = Math.max(0, Math.min(playerLanes - 1, e.lane));
      }
      e.x = getLaneCenterOffset(e.lane, playerLanes, oncomingLanes, state.laneWidth);
    }

    if (!isLaneTrafficKind(e.kind)) continue;

    let targetSpeed = e.baseSpeedKmh;

    if (!e.isOncomingSide) {
      // Player-side NPC moving upward (-y): front bumper is (e.y - e.height / 2)
      const frontY = e.y - e.height / 2;

      for (const z of activeSignalZones) {
        const stopY = z.y + z.height * 0.65;
        const distToStop = frontY - stopY;
        if (distToStop >= -4 && distToStop < 145) {
          if (z.signalState === 'red' || distToStop > 18) {
            targetSpeed = distToStop <= 28 ? 0 : Math.min(targetSpeed, (distToStop / 145) * e.baseSpeedKmh);
            break;
          }
        }
      }

      // Same-lane vehicle directly ahead (smaller y)
      for (const other of state.entities) {
        if (other.id === e.id || other.isOncomingSide || other.lane !== e.lane) continue;
        if (!isLaneTrafficKind(other.kind)) continue;
        const gap = frontY - (other.y + other.height / 2);
        if (gap >= -12 && gap < 130) {
          const cap = gap < 56 ? Math.max(0, other.speedKmh - 10) : Math.max(0, other.speedKmh);
          targetSpeed = Math.min(targetSpeed, cap);
        }
      }

      const rate = targetSpeed < e.speedKmh ? 7.5 : 4.2;
      e.speedKmh += (targetSpeed - e.speedKmh) * Math.min(1, dt * rate);
      if (targetSpeed === 0 && e.speedKmh < 0.8) e.speedKmh = 0;
    } else {
      // Oncoming NPC moving downward (+y, speedKmh <= 0): front bumper is (e.y + e.height / 2)
      const frontY = e.y + e.height / 2;

      for (const z of activeSignalZones) {
        const oncomingStopY = z.y + z.height * 0.22;
        const distToStop = oncomingStopY - frontY;
        if (distToStop >= -4 && distToStop < 145) {
          if (z.signalState === 'red' || distToStop > 18) {
            targetSpeed = distToStop <= 28 ? 0 : Math.max(targetSpeed, (distToStop / 145) * e.baseSpeedKmh);
            break;
          }
        }
      }

      // Same-lane oncoming vehicle directly ahead (larger y)
      for (const other of state.entities) {
        if (other.id === e.id || !other.isOncomingSide || other.lane !== e.lane) continue;
        if (!isLaneTrafficKind(other.kind)) continue;
        const gap = (other.y - other.height / 2) - frontY;
        if (gap >= -12 && gap < 130) {
          // Oncoming speeds are negative; slower downward speed = closer to 0 (larger value)
          const cap = gap < 56 ? Math.min(0, other.speedKmh + 10) : Math.min(0, other.speedKmh);
          targetSpeed = Math.max(targetSpeed, cap);
        }
      }

      const rate = Math.abs(targetSpeed) < Math.abs(e.speedKmh) ? 7.5 : 4.2;
      e.speedKmh += (targetSpeed - e.speedKmh) * Math.min(1, dt * rate);
      if (targetSpeed === 0 && Math.abs(e.speedKmh) < 0.8) e.speedKmh = 0;
    }
  }

  // Update entities & enforce strict Red-Line clamping
  for (let i = state.entities.length - 1; i >= 0; i--) {
    const e = state.entities[i];
    const prevY = e.y;
    const entitySpeedMs = e.speedKmh / 3.6;
    const relScrollPx = (speedMs - entitySpeedMs) * PX_PER_METER * dt;
    e.y += relScrollPx;

    if (isLaneTrafficKind(e.kind)) {
      for (const z of activeSignalZones) {
        if (z.signalState !== 'red') continue;
        if (!e.isOncomingSide) {
          const stopY = z.y + z.height * 0.65;
          const prevFront = prevY - e.height / 2;
          const nextFront = e.y - e.height / 2;
          if (prevFront >= stopY - 2 && nextFront < stopY + 6) {
            e.y = stopY + 6 + e.height / 2;
            e.speedKmh = 0;
          }
        } else {
          const oncomingStopY = z.y + z.height * 0.22;
          const prevFront = prevY + e.height / 2;
          const nextFront = e.y + e.height / 2;
          if (prevFront <= oncomingStopY + 2 && nextFront > oncomingStopY - 6) {
            e.y = oncomingStopY - 6 - e.height / 2;
            e.speedKmh = 0;
          }
        }
      }
    }

    if (e.kind === 'drunk_pedestrian') {
      e.wobblePhase += dt * 7;
      const wobble = Math.sin(e.wobblePhase) * 24;
      if (e.alertedByHorn) {
        e.x += e.vx * dt;
      } else if (e.y > -20 && e.y < CANVAS_LOGICAL_HEIGHT) {
        e.x += (e.vx * 0.65 + wobble) * dt;
      }
    } else if (e.kind === 'stray_cow' || e.kind === 'stray_dog') {
      if (e.alertedByHorn) {
        e.x += e.vx * 0.85 * dt;
      } else if (e.y > -20 && e.y < CANVAS_LOGICAL_HEIGHT) {
        e.x += e.vx * dt;
      }
    }

    // Ambulance Give-Way Bonus check
    if (
      e.kind === 'ambulance' &&
      !e.giveWayAwarded &&
      !e.hitTriggered &&
      e.y < state.playerY - 12 &&
      Math.abs(e.x - state.playerX) > state.laneWidth * 0.65
    ) {
      e.giveWayAwarded = true;
      state.ambulanceBonusesCount += 1;
      state.safetyScore = Math.min(100, state.safetyScore + 5);
      addCallout(state, '+15 Ambulance Give-Way!', state.playerX, state.playerY - 52, '#38BDF8', 1.4);
      state.soundEvents.push({ type: 'chime' });
    }

    // Collision check
    if (
      !e.hitTriggered &&
      checkAABB(
        state.playerX,
        state.playerY,
        physics.width,
        physics.height,
        e.x,
        e.y,
        e.width,
        e.height
      )
    ) {
      e.hitTriggered = true;

      if (e.kind === 'pothole' || e.kind === 'speed_breaker') {
        if (state.speedKmh > 40) {
          const basePenalty = e.kind === 'pothole' ? 10 : 8;
          const penalty = Math.max(3, Math.round(basePenalty * physics.potholeDamageFactor));
          state.screenShake = 0.45 * physics.potholeDamageFactor;
          state.soundEvents.push({ type: 'thud' });
          state.speedKmh = Math.max(20, state.speedKmh - 14);
          applyViolation(
            state,
            e.kind === 'pothole' ? 'Fast Pothole Impact' : 'Unmarked Speed Breaker Impact',
            penalty,
            `Tip: Slow down below 40 km/h over ${
              e.kind === 'pothole' ? 'potholes' : 'speed breakers'
            } to protect suspension and control!`,
            'zone',
            false
          );
          addCallout(
            state,
            `-${penalty} ${e.kind === 'pothole' ? 'Pothole!' : 'Speed Bump!'}`,
            state.playerX,
            state.playerY - 46,
            '#F59E0B'
          );
        } else {
          addCallout(state, 'Smooth Crossing', state.playerX, state.playerY - 36, '#10B981', 0.9);
        }
      } else {
        state.screenShake = 0.7;
        state.hitFlashTimer = 0.25;
        state.speedKmh = Math.max(12, state.speedKmh * 0.35);
        state.soundEvents.push({ type: 'crash' });

        let title = 'Vehicle Collision';
        let tip = 'Tip: Maintain a safe 2-second gap and use L/R indicators before changing lanes!';
        let penalty = 18;

        if (e.kind === 'ambulance') {
          title = 'Blocked Emergency Ambulance';
          tip = 'Tip: Always yield and clear the lane immediately when an Ambulance approaches!';
          penalty = 20;
        } else if (e.kind === 'wrong_side_bike') {
          title = 'Wrong-Side Rider Collision';
          tip = 'Tip: Stay alert for occasional wrong-side riders and brake early!';
          penalty = 20;
        } else if (e.kind === 'drunk_pedestrian') {
          title = 'Pedestrian Hazard Impact';
          tip = 'Tip: Watch the roadside for erratic pedestrians — slow down and honk early!';
          penalty = 22;
        } else if (e.kind === 'stray_cow' || e.kind === 'stray_dog') {
          title = 'Stray Animal Impact';
          tip = 'Tip: Stray animals can enter lanes unpredictably — brake gently and honk!';
          penalty = 20;
        }

        applyViolation(state, title, penalty, tip, 'collision', true);
        addCallout(state, `-${penalty} Crash!`, state.playerX, state.playerY - 52, '#EF4444');
      }
    }

    // Safe Pass bonus
    if (
      !e.passedAwarded &&
      !e.hitTriggered &&
      e.y > state.playerY + physics.height * 0.7 &&
      e.kind !== 'pothole' &&
      e.kind !== 'speed_breaker'
    ) {
      e.passedAwarded = true;
      state.safePassesCount += 1;
      addCallout(state, '+10 Safe Pass', state.playerX, state.playerY - 40, '#10B981', 1.0);
    }

    if (e.y > CANVAS_LOGICAL_HEIGHT + 180 || e.y < -420) {
      state.entities.splice(i, 1);
    }
  }

  // Strict per-lane non-overlap safety pass so NPC vehicles never overlap each other
  const minClearGap = 26;
  for (let lane = 0; lane < playerLanes; lane++) {
    const laneCars = state.entities
      .filter((e) => !e.isOncomingSide && e.lane === lane && isLaneTrafficKind(e.kind))
      .sort((a, b) => a.y - b.y);
    for (let k = 1; k < laneCars.length; k++) {
      const ahead = laneCars[k - 1];
      const behind = laneCars[k];
      const minCenterDist = (ahead.height + behind.height) / 2 + minClearGap;
      if (behind.y - ahead.y < minCenterDist) {
        behind.y = ahead.y + minCenterDist;
        behind.speedKmh = Math.min(behind.speedKmh, ahead.speedKmh);
      }
    }
  }
  for (let lane = playerLanes; lane < playerLanes + oncomingLanes; lane++) {
    const laneCars = state.entities
      .filter((e) => e.isOncomingSide && e.lane === lane && isLaneTrafficKind(e.kind))
      .sort((a, b) => b.y - a.y); // farthest downward is ahead
    for (let k = 1; k < laneCars.length; k++) {
      const ahead = laneCars[k - 1];
      const behind = laneCars[k];
      const minCenterDist = (ahead.height + behind.height) / 2 + minClearGap;
      if (ahead.y - behind.y < minCenterDist) {
        behind.y = ahead.y - minCenterDist;
        behind.speedKmh = Math.max(behind.speedKmh, ahead.speedKmh);
      }
    }
  }

  // Update floating callouts
  for (let i = state.callouts.length - 1; i >= 0; i--) {
    const c = state.callouts[i];
    c.life -= dt;
    c.y -= 26 * dt;
    if (c.life <= 0) {
      state.callouts.splice(i, 1);
    }
  }

  // Update tasks
  const distTask = state.tasks[0];
  distTask.current = Math.min(state.mission.targetDistanceKm, Number(state.distanceKm.toFixed(2)));
  if (state.distanceKm >= state.mission.targetDistanceKm && state.timeRemainingSec > 0) {
    distTask.completed = true;
  }

  const scoreTask = state.tasks[1];
  scoreTask.current = Math.round(state.safetyScore);
  scoreTask.completed =
    state.distanceKm >= state.mission.targetDistanceKm &&
    state.safetyScore >= state.mission.minSafetyScoreToUnlock;
  scoreTask.failed = state.safetyScore < state.mission.minSafetyScoreToUnlock;

  const ruleTask = state.tasks[2];
  const majorRuleViolations = state.violations.filter(
    (v) => v.title.includes('Red Light') || v.title.includes('Overspeeding')
  ).length;
  if (majorRuleViolations > 0) {
    ruleTask.failed = true;
    ruleTask.completed = false;
  } else if (state.distanceKm >= state.mission.targetDistanceKm) {
    ruleTask.current = 1;
    ruleTask.completed = true;
  }

  // End conditions
  if (state.safetyScore <= 0) {
    state.safetyScore = 0;
    state.finished = true;
    state.finishReason = 'failed_score';
  } else if (state.timeRemainingSec <= 0 && state.distanceKm < state.mission.targetDistanceKm) {
    state.finished = true;
    state.finishReason = 'failed_timeout';
  } else if (state.distanceKm >= state.mission.targetDistanceKm) {
    state.distanceKm = state.mission.targetDistanceKm;
    state.finished = true;
    state.finishReason = 'completed';
    state.soundEvents.push({ type: 'chime' });
  }
}

export function computeProjectedStars(safetyScore: number): number {
  const s = Math.round(safetyScore);
  if (s >= 92) return 5;
  if (s >= 80) return 4;
  if (s >= 65) return 3;
  if (s >= 45) return 2;
  return 1;
}

export function buildReportCard(
  state: SimulationState,
  previouslyUnlockedMission: number
): ReportCardSummary {
  const tasksCompleted = state.tasks.filter((t) => t.completed).length;
  const score = Math.round(state.safetyScore);

  const missionPassed =
    state.finishReason === 'completed' &&
    score >= state.mission.minSafetyScoreToUnlock;

  let stars = 1;
  if (state.finishReason === 'completed') {
    stars = computeProjectedStars(score);
  }

  const nextMissionNumber = state.mission.number + 1;
  const nextMissionUnlocked =
    missionPassed && nextMissionNumber <= 4 && previouslyUnlockedMission < nextMissionNumber;

  return {
    stars,
    finalScore: score,
    distanceKm: Number(state.distanceKm.toFixed(2)),
    targetDistanceKm: state.mission.targetDistanceKm,
    timeRemainingSec: Math.ceil(state.timeRemainingSec),
    tasksCompleted,
    totalTasks: state.tasks.length,
    fiveStarBadge: missionPassed && stars === 5 && tasksCompleted >= 2,
    missionPassed,
    nextMissionUnlocked,
    unlockedMissionNumber: nextMissionUnlocked ? nextMissionNumber : null,
    violations: [...state.violations],
    safePasses: state.safePassesCount,
    hornAlerts: state.hornAlertsCount,
    indicatorBonuses: state.indicatorBonusesCount,
    ambulanceBonuses: state.ambulanceBonusesCount,
    carName: state.car.name,
    missionName: state.mission.name,
    finishReason: state.finishReason ?? 'completed',
  };
}
