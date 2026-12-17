export type GameScreenState = 'title' | 'playing' | 'paused' | 'awareness' | 'gameover';

export type CarId =
  | 'desi-hatch'
  | 'desi-suv'
  | 'kolkata-taxi'
  | 'desi-offroader'
  | 'luxury-sedan'
  | 'hyper-supercar';

export type LocationId = 'kolkata' | 'expressway' | 'mumbai' | 'darjeeling';

export interface CarSpec {
  id: CarId;
  name: string;
  tagline: string;
  category: string;
  color: string;
  accentColor: string;
  roofColor: string;
  stats: {
    speed: number; // 0-100
    braking: number; // 0-100
    handling: number; // 0-100
    suspension: number; // 0-100
  };
  physics: {
    maxSpeedKmh: number;
    acceleration: number; // km/h per sec
    brakingDecel: number; // km/h per sec
    steerSpeed: number; // px per sec lateral
    potholeDamageFactor: number; // lower = better suspension
    width: number;
    height: number;
  };
}

export interface LocationSpec {
  id: LocationId;
  name: string;
  region: string;
  description: string;
  lanes: number;
  targetDistanceKm: number;
  weather: 'clear' | 'monsoon' | 'fog';
  requiresHeadlights: boolean;
  brakingMultiplier: number;
  speedLimitKmh: number;
  mapCoords: { x: number; y: number }; // normalized 0-100 on India SVG map
  roadTint: string;
  shoulderTint: string;
  features: string[];
  hazardWeights: {
    drunkPedestrian: number;
    wrongSide: number;
    strayAnimal: number;
    pothole: number;
    speedBreaker: number;
    trafficSignal: number;
    schoolZone: number;
    hospitalZone: number;
  };
}

export type HazardKind =
  | 'traffic_car'
  | 'traffic_taxi'
  | 'traffic_truck'
  | 'traffic_auto'
  | 'wrong_side_bike'
  | 'wrong_side_auto'
  | 'drunk_pedestrian'
  | 'stray_cow'
  | 'stray_dog'
  | 'pothole'
  | 'speed_breaker';

export interface WorldEntity {
  id: number;
  kind: HazardKind;
  x: number; // offset from road center in px
  y: number; // screen y or relative distance along road (px from top of canvas)
  width: number;
  height: number;
  lane: number;
  speedKmh: number; // forward speed (positive = same direction, negative = oncoming)
  vx: number; // lateral velocity px/s
  wobblePhase: number;
  alertedByHorn: boolean;
  passedAwarded: boolean;
  hitTriggered: boolean;
  color: string;
  label?: string;
}

export type RoadZoneKind = 'school' | 'hospital' | 'signal' | 'curve_warning';

export interface RoadZone {
  id: number;
  kind: RoadZoneKind;
  y: number; // top edge on screen
  height: number;
  signalState: 'green' | 'yellow' | 'red';
  signalTimer: number;
  triggeredViolation: boolean;
  clearedAwarded: boolean;
}

export interface FloatingCallout {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface SafetyTask {
  id: 'distance' | 'horn_alerts' | 'rule_compliance';
  title: string;
  current: number;
  target: number;
  completed: boolean;
  failed: boolean;
}

export interface ViolationRecord {
  id: number;
  title: string;
  penalty: number;
  distanceKm: number;
  tip: string;
}

export interface AwarenessTip {
  title: string;
  message: string;
  penalty: number;
  category: 'collision' | 'signal' | 'zone' | 'visibility';
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  hornJustPressed: boolean;
  headlightsJustToggled: boolean;
}

export interface SimulationState {
  car: CarSpec;
  location: LocationSpec;
  roadWidth: number;
  laneWidth: number;
  playerX: number; // offset from road center (px)
  playerY: number; // fixed screen Y (fraction or px)
  playerSteerAngle: number; // visual angle in radians
  speedKmh: number;
  distanceKm: number;
  safetyScore: number; // 0-100
  headlightsOn: boolean;
  hornActiveTimer: number;
  hornCooldown: number;
  headlightWarningTimer: number;
  screenShake: number;
  hitFlashTimer: number;
  worldScrollPx: number;
  curveOffsetPhase: number;
  elapsedSec: number;
  entities: WorldEntity[];
  zones: RoadZone[];
  callouts: FloatingCallout[];
  skidMarks: SkidMark[];
  nextId: number;
  spawnCooldown: number;
  zoneCooldown: number;
  hornAlertsCount: number;
  ruleViolationsCount: number;
  safePassesCount: number;
  violations: ViolationRecord[];
  pendingAwareness: AwarenessTip | null;
  tasks: SafetyTask[];
  finished: boolean;
  finishReason: 'completed' | 'failed' | null;
  activeZone: RoadZoneKind | null;
  activeSignalState: 'green' | 'yellow' | 'red' | null;
  zoneSpeedGraceTimer: number;
  soundEvents: SoundEvent[];
}

export type SoundEvent =
  | { type: 'horn' }
  | { type: 'thud' }
  | { type: 'crash' }
  | { type: 'brake_screech' }
  | { type: 'chime' }
  | { type: 'alert_ack' };

export interface ReportCardSummary {
  stars: number;
  finalScore: number;
  distanceKm: number;
  targetDistanceKm: number;
  tasksCompleted: number;
  totalTasks: number;
  fiveStarBadge: boolean;
  violations: ViolationRecord[];
  safePasses: number;
  hornAlerts: number;
  carName: string;
  locationName: string;
  finishedReason: 'completed' | 'failed';
}
