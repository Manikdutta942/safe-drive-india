export type GameScreenState =
  | 'title'
  | 'seatbelt'
  | 'playing'
  | 'paused'
  | 'awareness'
  | 'gameover';

export type CarId =
  | 'desi-hatch'
  | 'desi-suv'
  | 'kolkata-taxi'
  | 'desi-offroader'
  | 'luxury-sedan'
  | 'hyper-supercar';

export type MissionId = 'mission-1' | 'mission-2' | 'mission-3' | 'mission-4';

export type SteeringMode = 'buttons' | 'tilt';

export interface CarSpec {
  id: CarId;
  name: string;
  tagline: string;
  category: string;
  color: string;
  accentColor: string;
  roofColor: string;
  stats: {
    speed: number;
    braking: number;
    handling: number;
    suspension: number;
  };
  physics: {
    maxSpeedKmh: number;
    acceleration: number;
    brakingDecel: number;
    steerSpeed: number;
    potholeDamageFactor: number;
    width: number;
    height: number;
  };
}

export interface MissionSpec {
  id: MissionId;
  number: number;
  name: string;
  highwayLabel: string;
  region: string;
  description: string;
  playerLanes: number;
  oncomingLanes: number;
  targetDistanceKm: number;
  timeLimitSec: number;
  minSafetyScoreToUnlock: number;
  weather: 'clear' | 'monsoon' | 'fog';
  requiresHeadlights: boolean;
  brakingMultiplier: number;
  defaultSpeedLimitKmh: number;
  mapCoords: { x: number; y: number };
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
    cityZone: number;
    highwayZone: number;
    ambulance: number;
  };
}

export type HazardKind =
  | 'traffic_car'
  | 'traffic_taxi'
  | 'traffic_truck'
  | 'traffic_auto'
  | 'traffic_bike'
  | 'ambulance'
  | 'wrong_side_bike'
  | 'drunk_pedestrian'
  | 'stray_cow'
  | 'stray_dog'
  | 'pothole'
  | 'speed_breaker';

export interface WorldEntity {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  width: number;
  height: number;
  lane: number; // global lane index (0 .. playerLanes-1 = player side, playerLanes .. total-1 = oncoming side)
  isOncomingSide: boolean;
  speedKmh: number;
  baseSpeedKmh: number;
  vx: number;
  wobblePhase: number;
  alertedByHorn: boolean;
  passedAwarded: boolean;
  hitTriggered: boolean;
  giveWayAwarded: boolean;
  indicatorSide: 'left' | 'right' | null;
  color: string;
}

export type RoadZoneKind =
  | 'school'
  | 'hospital'
  | 'city'
  | 'rain_fog'
  | 'highway'
  | 'signal';

export interface RoadZone {
  id: number;
  kind: RoadZoneKind;
  y: number;
  height: number;
  speedLimitKmh: number;
  signalState: 'green' | 'yellow' | 'red';
  signalTimer: number;
  triggeredViolation: boolean;
  clearedAwarded: boolean;
  limitApplied: boolean;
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
  tiltSteer: number; // -1 to +1 continuous analog tilt input
  hornJustPressed: boolean;
  headlightsJustToggled: boolean;
  leftIndicatorToggled: boolean;
  rightIndicatorToggled: boolean;
}

export type SoundEvent =
  | { type: 'horn' }
  | { type: 'thud' }
  | { type: 'crash' }
  | { type: 'brake_screech' }
  | { type: 'chime' }
  | { type: 'alert_ack' }
  | { type: 'speed_warn' }
  | { type: 'seatbelt' };

export interface SimulationState {
  car: CarSpec;
  mission: MissionSpec;
  roadWidth: number;
  dividerWidth: number;
  laneWidth: number;
  totalLanes: number;
  playerX: number;
  playerY: number;
  playerLaneIndex: number;
  playerSteerAngle: number;
  speedKmh: number;
  activeSpeedLimitKmh: number;
  overspeedGraceTimer: number; // counts up 0 -> 3.0s while overspeeding
  overspeedBeepCooldown: number;
  isOverspeeding: boolean;
  distanceKm: number;
  timeRemainingSec: number;
  safetyScore: number;
  headlightsOn: boolean;
  indicatorSide: 'left' | 'right' | null;
  indicatorTimer: number;
  indicatorBlinkPhase: number;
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
  oncomingSpawnCooldown: number;
  zoneCooldown: number;
  hornAlertsCount: number;
  ruleViolationsCount: number;
  safePassesCount: number;
  indicatorBonusesCount: number;
  ambulanceBonusesCount: number;
  violations: ViolationRecord[];
  pendingAwareness: AwarenessTip | null;
  tasks: SafetyTask[];
  finished: boolean;
  finishReason: 'completed' | 'failed_score' | 'failed_timeout' | null;
  activeZone: RoadZoneKind | null;
  activeSignalState: 'green' | 'yellow' | 'red' | null;
  soundEvents: SoundEvent[];
}

export interface ReportCardSummary {
  stars: number;
  finalScore: number;
  distanceKm: number;
  targetDistanceKm: number;
  timeRemainingSec: number;
  tasksCompleted: number;
  totalTasks: number;
  fiveStarBadge: boolean;
  missionPassed: boolean;
  nextMissionUnlocked: boolean;
  unlockedMissionNumber: number | null;
  violations: ViolationRecord[];
  safePasses: number;
  hornAlerts: number;
  indicatorBonuses: number;
  ambulanceBonuses: number;
  carName: string;
  missionName: string;
  finishReason: 'completed' | 'failed_score' | 'failed_timeout';
}
