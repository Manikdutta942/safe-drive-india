import type {
  CarSpec,
  HazardKind,
  InputState,
  LocationSpec,
  ReportCardSummary,
  RoadZone,
  SafetyTask,
  SimulationState,
  WorldEntity,
} from './types';

export const CANVAS_LOGICAL_HEIGHT = 760;
export const PLAYER_SCREEN_Y = 580;
export const PX_PER_METER = 18;
// 1 km = 1000m, scaled smoothly for engaging ~45-65s route completion per trip
export const METERS_PER_GAME_KM = 550;

export function getLaneWidth(lanes: number): number {
  if (lanes >= 4) return 84;
  if (lanes === 3) return 96;
  return 112;
}

export function getRoadWidth(lanes: number): number {
  return lanes * getLaneWidth(lanes);
}

export function getLaneCenterOffset(laneIndex: number, lanes: number, laneWidth: number): number {
  const roadWidth = lanes * laneWidth;
  return -roadWidth / 2 + laneWidth * (laneIndex + 0.5);
}

export function createInitialTasks(targetDistanceKm: number): SafetyTask[] {
  return [
    {
      id: 'distance',
      title: `Complete ${targetDistanceKm.toFixed(1)} km safely`,
      current: 0,
      target: targetDistanceKm,
      completed: false,
      failed: false,
    },
    {
      id: 'horn_alerts',
      title: 'Alert 3 pedestrians or stray animals with Horn',
      current: 0,
      target: 3,
      completed: false,
      failed: false,
    },
    {
      id: 'rule_compliance',
      title: 'Obey all Red Lights & Speed/Hospital Zones',
      current: 0,
      target: 1,
      completed: false,
      failed: false,
    },
  ];
}

export function createSimulationState(car: CarSpec, location: LocationSpec): SimulationState {
  const laneWidth = getLaneWidth(location.lanes);
  const roadWidth = getRoadWidth(location.lanes);
  // Spawn safely in a clear center/right lane at gentle cruise speed
  const startLane = Math.floor(location.lanes / 2);
  const startX = getLaneCenterOffset(startLane, location.lanes, laneWidth);

  return {
    car,
    location,
    roadWidth,
    laneWidth,
    playerX: startX,
    playerY: PLAYER_SCREEN_Y,
    playerSteerAngle: 0,
    speedKmh: 36,
    distanceKm: 0,
    safetyScore: 100,
    headlightsOn: false,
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
    spawnCooldown: 0.55, // safe opening grace before first hazard spawns ahead
    zoneCooldown: 5.0,
    hornAlertsCount: 0,
    ruleViolationsCount: 0,
    safePassesCount: 0,
    violations: [],
    pendingAwareness: null,
    tasks: createInitialTasks(location.targetDistanceKm),
    finished: false,
    finishReason: null,
    activeZone: null,
    activeSignalState: null,
    zoneSpeedGraceTimer: 0,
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

export function spawnEntity(state: SimulationState, rng: () => number = Math.random): void {
  const lanes = state.location.lanes;
  const lane = Math.floor(rng() * lanes);
  const w = state.location.hazardWeights;
  const roll = rng();

  let kind: HazardKind = 'traffic_car';
  if (roll < w.drunkPedestrian * 0.65) {
    kind = 'drunk_pedestrian';
  } else if (roll < w.drunkPedestrian * 0.65 + w.wrongSide * 0.6) {
    kind = rng() < 0.5 ? 'wrong_side_bike' : 'wrong_side_auto';
  } else if (roll < w.drunkPedestrian * 0.65 + w.wrongSide * 0.6 + w.strayAnimal * 0.6) {
    kind = rng() < 0.55 ? 'stray_cow' : 'stray_dog';
  } else if (
    roll <
    w.drunkPedestrian * 0.65 + w.wrongSide * 0.6 + w.strayAnimal * 0.6 + w.pothole * 0.65
  ) {
    kind = 'pothole';
  } else if (
    roll <
    w.drunkPedestrian * 0.65 +
      w.wrongSide * 0.6 +
      w.strayAnimal * 0.6 +
      w.pothole * 0.65 +
      w.speedBreaker * 0.6
  ) {
    kind = 'speed_breaker';
  } else {
    const trafficRoll = rng();
    if (state.location.id === 'kolkata' && trafficRoll < 0.5) {
      kind = 'traffic_taxi';
    } else if (state.location.id === 'expressway' && trafficRoll < 0.4) {
      kind = 'traffic_truck';
    } else if (trafficRoll < 0.32) {
      kind = 'traffic_auto';
    } else {
      kind = 'traffic_car';
    }
  }

  let x = getLaneCenterOffset(lane, lanes, state.laneWidth);
  let width = 34;
  let height = 64;
  let speedKmh = 28 + rng() * 24;
  let vx = 0;
  let color = '#64748B';

  switch (kind) {
    case 'traffic_taxi':
      color = '#FACC15';
      width = 35;
      height = 66;
      speedKmh = 16 + rng() * 12;
      break;
    case 'traffic_truck':
      color = '#EA580C';
      width = 46;
      height = 104;
      speedKmh = 14 + rng() * 10;
      break;
    case 'traffic_auto':
      color = '#16A34A';
      width = 28;
      height = 46;
      speedKmh = 14 + rng() * 10;
      break;
    case 'traffic_car': {
      const palette = ['#94A3B8', '#3B82F6', '#E2E8F0', '#0D9488', '#6366F1'];
      color = palette[Math.floor(rng() * palette.length)];
      width = 34;
      height = 64;
      speedKmh = 18 + rng() * 12;
      break;
    }
    case 'wrong_side_bike':
      color = '#EF4444';
      width = 18;
      height = 38;
      speedKmh = -(32 + rng() * 20);
      break;
    case 'wrong_side_auto':
      color = '#22C55E';
      width = 28;
      height = 46;
      speedKmh = -(24 + rng() * 16);
      break;
    case 'drunk_pedestrian': {
      const fromLeft = rng() < 0.5;
      x = fromLeft ? -state.roadWidth / 2 - 14 : state.roadWidth / 2 + 14;
      vx = fromLeft ? 48 : -48;
      width = 18;
      height = 18;
      speedKmh = 0;
      color = '#F97316';
      break;
    }
    case 'stray_cow': {
      const fromLeft = rng() < 0.5;
      x = fromLeft ? -state.roadWidth / 2 - 18 : state.roadWidth / 2 + 18;
      vx = fromLeft ? 34 : -34;
      width = 34;
      height = 24;
      speedKmh = 0;
      color = '#F5F5F4';
      break;
    }
    case 'stray_dog': {
      const fromLeft = rng() < 0.5;
      x = fromLeft ? -state.roadWidth / 2 - 10 : state.roadWidth / 2 + 10;
      vx = fromLeft ? 58 : -58;
      width = 20;
      height = 14;
      speedKmh = 0;
      color = '#D97706';
      break;
    }
    case 'pothole':
      width = 44;
      height = 34;
      speedKmh = 0;
      color = '#0F172A';
      break;
    case 'speed_breaker':
      x = 0;
      width = state.roadWidth - 10;
      height = 16;
      speedKmh = 0;
      color = '#FBBF24';
      break;
  }

  // Avoid spawning vehicles directly overlapping an existing entity near the top
  const tooClose = state.entities.some(
    (e) => e.y < 110 && Math.abs(e.x - x) < (e.width + width) * 0.75
  );
  if (tooClose) return;

  state.entities.push({
    id: state.nextId++,
    kind,
    x,
    y: -65,
    width,
    height,
    lane,
    speedKmh,
    vx,
    wobblePhase: rng() * Math.PI * 2,
    alertedByHorn: false,
    passedAwarded: false,
    hitTriggered: false,
    color,
  });
}

export function spawnZone(state: SimulationState, rng: () => number = Math.random): void {
  const w = state.location.hazardWeights;
  const r = rng();
  let kind: RoadZone['kind'] = 'school';

  if (r < w.trafficSignal) {
    kind = 'signal';
  } else if (r < w.trafficSignal + w.schoolZone) {
    kind = 'school';
  } else if (r < w.trafficSignal + w.schoolZone + w.hospitalZone) {
    kind = 'hospital';
  } else if (state.location.id === 'darjeeling') {
    kind = 'curve_warning';
  } else {
    kind = 'school';
  }

  const height = kind === 'signal' ? 140 : 320;
  const initialSignal: RoadZone['signalState'] =
    kind === 'signal' ? (rng() < 0.55 ? 'red' : 'green') : 'green';

  state.zones.push({
    id: state.nextId++,
    kind,
    y: -height - 40,
    height,
    signalState: initialSignal,
    signalTimer: initialSignal === 'red' ? 3.8 : 4.2,
    triggeredViolation: false,
    clearedAwarded: false,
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
    Math.abs(ax - bx) < (aw + bw) * 0.45 &&
    Math.abs(ay - by) < (ah + bh) * 0.45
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
  state.soundEvents = [];

  // Handle headlight toggle
  if (input.headlightsJustToggled) {
    state.headlightsOn = !state.headlightsOn;
  }

  // Decay timers
  state.hornActiveTimer = Math.max(0, state.hornActiveTimer - dt);
  state.hornCooldown = Math.max(0, state.hornCooldown - dt);
  state.screenShake = Math.max(0, state.screenShake - dt * 2.8);
  state.hitFlashTimer = Math.max(0, state.hitFlashTimer - dt);

  // Speed & braking physics
  const { physics } = state.car;
  const effectiveMaxSpeed = physics.maxSpeedKmh;
  const effectiveBraking = physics.brakingDecel * state.location.brakingMultiplier;

  if (input.up) {
    state.speedKmh = Math.min(effectiveMaxSpeed, state.speedKmh + physics.acceleration * dt);
  } else if (input.down) {
    const prevSpeed = state.speedKmh;
    state.speedKmh = Math.max(0, state.speedKmh - effectiveBraking * dt);
    // Emit skid marks & brake screech when braking hard above 45 km/h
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
    // Gentle engine coasting drag toward 28 km/h minimum idle or 0 if stopped
    if (state.speedKmh > 32) {
      state.speedKmh = Math.max(32, state.speedKmh - 10 * dt);
    }
  }

  // Lateral steering
  let steerInput = 0;
  if (input.left) steerInput -= 1;
  if (input.right) steerInput += 1;

  // Steering responsiveness scales nicely with speed (still responsive at low speed)
  const steerFactor = 0.45 + 0.55 * Math.min(1, state.speedKmh / 50);
  state.playerX += steerInput * physics.steerSpeed * steerFactor * dt;

  // Clamp inside road boundaries with slight shoulder margin
  const maxOffset = state.roadWidth / 2 - physics.width / 2 - 4;
  state.playerX = Math.max(-maxOffset, Math.min(maxOffset, state.playerX));

  // Smooth visual tilt
  const targetAngle = steerInput * 0.14 * steerFactor;
  state.playerSteerAngle += (targetAngle - state.playerSteerAngle) * Math.min(1, dt * 12);

  // Forward world scroll
  const speedMs = state.speedKmh / 3.6;
  const scrollPx = speedMs * PX_PER_METER * dt;
  state.worldScrollPx += scrollPx;
  state.distanceKm += (speedMs * dt) / METERS_PER_GAME_KM;

  if (state.location.id === 'darjeeling') {
    state.curveOffsetPhase += speedMs * dt * 0.035;
  }

  // Update skid marks scrolling down
  for (let i = state.skidMarks.length - 1; i >= 0; i--) {
    state.skidMarks[i].y1 += scrollPx;
    state.skidMarks[i].y2 += scrollPx;
    state.skidMarks[i].alpha -= dt * 0.25;
    if (state.skidMarks[i].y1 > CANVAS_LOGICAL_HEIGHT + 60 || state.skidMarks[i].alpha <= 0) {
      state.skidMarks.splice(i, 1);
    }
  }

  // Update zones & evaluate active zone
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
    }

    const playerInsideZone =
      state.playerY >= z.y && state.playerY <= z.y + z.height;

    if (playerInsideZone) {
      state.activeZone = z.kind;
      if (z.kind === 'signal') {
        state.activeSignalState = z.signalState;
        // Stop line is near z.y + z.height * 0.65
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
      } else if (z.kind === 'school' || z.kind === 'hospital') {
        if (state.speedKmh > 44 && !z.triggeredViolation) {
          state.zoneSpeedGraceTimer += dt;
          if (state.zoneSpeedGraceTimer > 0.65) {
            z.triggeredViolation = true;
            const zoneLabel = z.kind === 'school' ? 'School Zone' : 'Hospital Zone';
            applyViolation(
              state,
              `Overspeeding in ${zoneLabel}`,
              12,
              `Tip: Always slow down below 40 km/h in ${zoneLabel}s to keep braking distance short!`,
              'zone',
              true
            );
            addCallout(state, '-12 Over 40 km/h!', state.playerX, state.playerY - 48, '#EF4444');
          }
        } else {
          state.zoneSpeedGraceTimer = 0;
        }
      }
    }

    // Reward clean zone clearance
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

  // Handle Horn Mechanic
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
      // Alert nearby stray animals or drunk pedestrians ahead within 240px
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
          // Make them pause or step away toward nearest sidewalk
          e.vx = e.x >= 0 ? 75 : -75;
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
  if (state.location.requiresHeadlights && !state.headlightsOn && state.elapsedSec > 4) {
    state.headlightWarningTimer += dt;
    if (state.headlightWarningTimer >= 6.0) {
      state.headlightWarningTimer = 0;
      applyViolation(
        state,
        'Driving Without Headlights',
        8,
        'Tip: Press H (or tap Lights) to turn on Headlights during heavy rain or mountain fog!',
        'visibility',
        true
      );
      addCallout(state, '-8 Lights Off!', state.playerX, state.playerY - 48, '#F59E0B');
    }
  } else {
    state.headlightWarningTimer = 0;
  }

  // Spawning logic
  state.spawnCooldown -= dt;
  if (state.spawnCooldown <= 0) {
    spawnEntity(state, rng);
    const speedFactor = Math.max(0.55, 1.35 - state.speedKmh / 180);
    state.spawnCooldown = (0.75 + rng() * 0.65) * speedFactor;
  }

  state.zoneCooldown -= dt;
  if (state.zoneCooldown <= 0) {
    spawnZone(state, rng);
    state.zoneCooldown = 7.5 + rng() * 4.5;
  }

  // Update entities & check collisions
  for (let i = state.entities.length - 1; i >= 0; i--) {
    const e = state.entities[i];
    // Relative vertical motion
    const entitySpeedMs = e.speedKmh / 3.6;
    const relScrollPx = (speedMs - entitySpeedMs) * PX_PER_METER * dt;
    e.y += relScrollPx;

    // Lateral movement for pedestrians & stray animals
    if (e.kind === 'drunk_pedestrian') {
      e.wobblePhase += dt * 7;
      const wobble = Math.sin(e.wobblePhase) * 28;
      if (e.alertedByHorn) {
        e.x += e.vx * dt;
      } else if (e.y > -20 && e.y < CANVAS_LOGICAL_HEIGHT) {
        e.x += (e.vx * 0.7 + wobble) * dt;
      }
    } else if (e.kind === 'stray_cow' || e.kind === 'stray_dog') {
      if (e.alertedByHorn) {
        // Pause briefly or step back to curb
        e.x += e.vx * 0.85 * dt;
      } else if (e.y > -20 && e.y < CANVAS_LOGICAL_HEIGHT) {
        e.x += e.vx * dt;
      }
    }

    // Check collision with player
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
              e.kind === 'pothole' ? 'waterlogged potholes' : 'speed breakers'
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
          // Smoothly traversed under 40 km/h!
          addCallout(state, 'Smooth Crossing', state.playerX, state.playerY - 36, '#10B981', 0.9);
        }
      } else {
        // Vehicle, wrong-side driver, pedestrian, or stray animal crash
        state.screenShake = 0.7;
        state.hitFlashTimer = 0.25;
        state.speedKmh = Math.max(12, state.speedKmh * 0.35);
        state.soundEvents.push({ type: 'crash' });

        let title = 'Vehicle Collision';
        let tip = 'Tip: Maintain a safe 2-second following gap and check adjacent lanes before overtaking!';
        let penalty = 18;

        if (e.kind === 'wrong_side_auto' || e.kind === 'wrong_side_bike') {
          title = 'Wrong-Side Driver Collision';
          tip = 'Tip: Watch for oncoming wrong-side riders near dividers and anticipate sudden lane changes!';
          penalty = 20;
        } else if (e.kind === 'drunk_pedestrian') {
          title = 'Pedestrian Hazard Impact';
          tip = 'Tip: Watch the roadside for erratic pedestrians — slow down and tap Spacebar to honk early!';
          penalty = 22;
        } else if (e.kind === 'stray_cow' || e.kind === 'stray_dog') {
          title = 'Stray Animal Impact';
          tip = 'Tip: Stray cattle and dogs can enter lanes unpredictably — brake gently and honk to alert them!';
          penalty = 20;
        }

        applyViolation(state, title, penalty, tip, 'collision', true);
        addCallout(state, `-${penalty} Crash!`, state.playerX, state.playerY - 52, '#EF4444');
      }
    }

    // Safe Pass bonus when overtaking traffic or passing a non-roadblock hazard cleanly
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

    // Cull entities off screen
    if (e.y > CANVAS_LOGICAL_HEIGHT + 160 || e.y < -420) {
      state.entities.splice(i, 1);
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
  distTask.current = Math.min(state.location.targetDistanceKm, Number(state.distanceKm.toFixed(2)));
  if (state.distanceKm >= state.location.targetDistanceKm && state.safetyScore > 0) {
    distTask.completed = true;
  }

  const hornTask = state.tasks[1];
  hornTask.current = Math.min(hornTask.target, state.hornAlertsCount);
  if (hornTask.current >= hornTask.target) {
    hornTask.completed = true;
  }

  const ruleTask = state.tasks[2];
  const majorRuleViolations = state.violations.filter(
    (v) =>
      v.title.includes('Red Light') ||
      v.title.includes('School Zone') ||
      v.title.includes('Hospital Zone')
  ).length;
  if (majorRuleViolations > 0) {
    ruleTask.failed = true;
    ruleTask.completed = false;
  } else if (state.distanceKm >= state.location.targetDistanceKm) {
    ruleTask.current = 1;
    ruleTask.completed = true;
  }

  // End conditions
  if (state.safetyScore <= 0) {
    state.safetyScore = 0;
    state.finished = true;
    state.finishReason = 'failed';
  } else if (state.distanceKm >= state.location.targetDistanceKm) {
    state.distanceKm = state.location.targetDistanceKm;
    state.finished = true;
    state.finishReason = 'completed';
    state.soundEvents.push({ type: 'chime' });
  }
}

export function buildReportCard(state: SimulationState): ReportCardSummary {
  const tasksCompleted = state.tasks.filter((t) => t.completed).length;
  const score = Math.round(state.safetyScore);

  let stars = 1;
  if (state.finishReason === 'completed') {
    if (score >= 92 && tasksCompleted === 3) {
      stars = 5;
    } else if (score >= 80 && tasksCompleted >= 2) {
      stars = 4;
    } else if (score >= 60) {
      stars = 3;
    } else if (score >= 35) {
      stars = 2;
    } else {
      stars = 1;
    }
  }

  return {
    stars,
    finalScore: score,
    distanceKm: Number(state.distanceKm.toFixed(2)),
    targetDistanceKm: state.location.targetDistanceKm,
    tasksCompleted,
    totalTasks: state.tasks.length,
    fiveStarBadge: stars === 5 && tasksCompleted === state.tasks.length,
    violations: [...state.violations],
    safePasses: state.safePassesCount,
    hornAlerts: state.hornAlertsCount,
    carName: state.car.name,
    locationName: state.location.name,
    finishedReason: state.finishReason ?? 'completed',
  };
}
