import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Lightbulb,
  Megaphone,
  Pause,
  Settings,
  Siren,
  Star,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { RoadZoneKind, SafetyTask, SteeringMode } from '../game/types';

export interface HudSnapshot {
  speedKmh: number;
  activeSpeedLimitKmh: number;
  isOverspeeding: boolean;
  overspeedGraceRemainingSec: number;
  safetyScore: number;
  projectedStars: number;
  distanceKm: number;
  targetDistanceKm: number;
  timeRemainingSec: number;
  headlightsOn: boolean;
  requiresHeadlights: boolean;
  indicatorSide: 'left' | 'right' | null;
  ambulanceApproaching: boolean;
  missionNumber: number;
  missionName: string;
  carName: string;
  activeZone: RoadZoneKind | null;
  activeSignalState: 'green' | 'yellow' | 'red' | null;
  tasks: SafetyTask[];
}

export interface TouchInputHandlers {
  onSteerLeft: (pressed: boolean) => void;
  onSteerRight: (pressed: boolean) => void;
  onGas: (pressed: boolean) => void;
  onBrake: (pressed: boolean) => void;
  onHorn: () => void;
  onToggleHeadlights: () => void;
  onIndicatorLeft: () => void;
  onIndicatorRight: () => void;
}

export interface HudLiveRefs {
  speedEl: React.RefObject<HTMLSpanElement | null>;
  distanceTextEl: React.RefObject<HTMLSpanElement | null>;
  distanceBarEl: React.RefObject<HTMLDivElement | null>;
  timerEl: React.RefObject<HTMLSpanElement | null>;
  graceEl: React.RefObject<HTMLSpanElement | null>;
}

interface DrivingHudProps {
  hud: HudSnapshot;
  liveRefs: HudLiveRefs;
  steeringMode: SteeringMode;
  tiltSupported: boolean;
  tiltPermissionRequired: boolean;
  tiltCalibrated: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onEnableTilt: () => void;
  onPause: () => void;
  touch: TouchInputHandlers;
}

export function formatTimer(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DrivingHud({
  hud,
  liveRefs,
  steeringMode,
  tiltSupported,
  tiltPermissionRequired,
  tiltCalibrated,
  isMuted,
  onToggleMute,
  onOpenSettings,
  onEnableTilt,
  onPause,
  touch,
}: DrivingHudProps) {
  const scorePct = Math.max(0, Math.min(100, Math.round(hud.safetyScore)));
  const distPct = Math.max(
    0,
    Math.min(100, (hud.distanceKm / Math.max(0.1, hud.targetDistanceKm)) * 100)
  );

  const scoreTextColor =
    scorePct >= 80 ? 'text-emerald-400' : scorePct >= 50 ? 'text-amber-400' : 'text-rose-400';

  const zoneAlert = getZoneAlert(hud);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Section: Clean Top Bar (Mission, Distance, Timer, Safety Score, Stars + Utility) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          {/* Clean Unified Mission & Telemetry Bar */}
          <div className="pointer-events-auto flex-1 max-w-3xl bg-[#0B0F17]/92 border border-slate-700/80 rounded-xl px-3 py-2 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              {/* Mission Title */}
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  Mission {hud.missionNumber}
                </div>
                <div className="font-display text-xs sm:text-sm font-bold text-white truncate max-w-[170px] sm:max-w-[230px]">
                  {hud.missionName}
                </div>
              </div>

              {/* Distance */}
              <div className="min-w-[96px]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Distance
                </div>
                <span
                  ref={liveRefs.distanceTextEl}
                  className="block font-mono-tabular text-xs sm:text-sm font-bold text-sky-300"
                >
                  {hud.distanceKm.toFixed(2)} / {hud.targetDistanceKm.toFixed(1)} km
                </span>
                <div className="mt-1 h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    ref={liveRefs.distanceBarEl}
                    className="h-full bg-sky-400"
                    style={{ width: `${distPct}%` }}
                  />
                </div>
              </div>

              {/* Countdown Timer */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Timer
                </div>
                <div className="flex items-center gap-1 font-mono-tabular text-xs sm:text-sm font-bold text-white">
                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span ref={liveRefs.timerEl} data-testid="hud-mission-timer">
                    {formatTimer(hud.timeRemainingSec)}
                  </span>
                </div>
              </div>

              {/* Safety Score */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Safety
                </div>
                <div
                  data-testid="hud-safety-score"
                  className={`font-mono-tabular text-xs sm:text-sm font-bold ${scoreTextColor}`}
                >
                  {scorePct}%
                </div>
              </div>

              {/* Live Stars */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Stars
                </div>
                <div
                  className="flex items-center gap-0.5 mt-0.5"
                  aria-label={`${hud.projectedStars} of 5 stars`}
                >
                  {[1, 2, 3, 4, 5].map((idx) => (
                    <Star
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx <= hud.projectedStars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Desktop Task Pills */}
            <div className="hidden md:flex items-center gap-4 mt-1.5 pt-1.5 border-t border-slate-800/80 text-[11px]">
              {hud.tasks.map((task) => (
                <div key={task.id} className="flex items-center gap-1.5 truncate">
                  {task.completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : task.failed ? (
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                  <span
                    className={
                      task.completed
                        ? 'text-emerald-300 font-medium'
                        : task.failed
                          ? 'text-rose-300 line-through'
                          : 'text-slate-300'
                    }
                  >
                    {task.title}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Top-Right Utility Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Steering settings"
              className="p-2 sm:px-2.5 sm:py-2 rounded-lg bg-[#0B0F17]/92 border border-slate-700/80 text-sky-300 hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden lg:inline">
                {steeringMode === 'tilt' ? 'Tilt' : 'Buttons'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={isMuted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              className="p-2 rounded-lg bg-[#0B0F17]/92 border border-slate-700/80 text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause game (P)"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-[#0B0F17]/92 border border-slate-700/80 text-slate-100 hover:bg-slate-800 text-xs font-semibold cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>
        </div>

        {/* Center Priority Alert Banner */}
        <div className="flex justify-center">
          {hud.ambulanceApproaching ? (
            <div
              data-testid="ambulance-banner"
              className="px-4 py-1.5 rounded-xl border border-rose-400 bg-rose-950/95 text-white shadow-lg flex items-center gap-2 text-xs sm:text-sm font-display font-bold whitespace-nowrap"
            >
              <Siren className="w-4 h-4 text-sky-300 shrink-0" />
              <span>AMBULANCE APPROACHING · MOVE LANE TO GIVE WAY!</span>
            </div>
          ) : (
            zoneAlert && (
              <div
                className={`px-4 py-1.5 rounded-xl border shadow-lg flex items-center gap-2 text-xs sm:text-sm font-display font-bold whitespace-nowrap ${zoneAlert.style}`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{zoneAlert.text}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Bottom Section: Speedometer + Speed Limit Sign + HORN / L-R Indicators / HEADLIGHTS / BRAKE + Steering */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end justify-between gap-2.5">
          {/* Speedometer next to Circular Indian Speed Limit Sign */}
          <div
            data-testid="speedometer-card"
            className={`pointer-events-auto rounded-xl px-3.5 py-2 shadow-lg border ${
              hud.isOverspeeding
                ? 'bg-rose-950/95 border-rose-500 animate-pulse'
                : 'bg-[#0B0F17]/92 border-slate-700/80'
            }`}
          >
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-baseline gap-1">
                  <span
                    ref={liveRefs.speedEl}
                    data-testid="hud-speed"
                    className={`font-mono-tabular text-2xl sm:text-3xl font-bold leading-none ${
                      hud.isOverspeeding ? 'text-rose-200' : 'text-white'
                    }`}
                  >
                    {Math.round(hud.speedKmh)}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      hud.isOverspeeding ? 'text-rose-200' : 'text-amber-400'
                    }`}
                  >
                    km/h
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[115px]">
                  {hud.carName}
                </div>
              </div>

              {/* Indian Circular Red & White Speed Limit Sign */}
              <div
                data-testid="hud-speed-limit-sign"
                aria-label={`Speed limit ${hud.activeSpeedLimitKmh} km/h`}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white border-[4px] border-red-600 flex flex-col items-center justify-center shadow-md shrink-0"
              >
                <span className="font-mono-tabular text-sm sm:text-base font-extrabold text-slate-950 leading-none">
                  {hud.activeSpeedLimitKmh}
                </span>
                <span className="text-[7px] font-bold uppercase text-slate-700 leading-none mt-0.5">
                  MAX
                </span>
              </div>
            </div>

            {hud.isOverspeeding && (
              <div
                data-testid="overspeed-warning"
                className="mt-1 pt-1 border-t border-rose-500/60 flex items-center justify-between gap-2 text-[10px] font-bold text-rose-100"
              >
                <span>SLOW DOWN!</span>
                <span ref={liveRefs.graceEl} className="font-mono-tabular text-white">
                  {hud.overspeedGraceRemainingSec.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {/* Steering Area: Tilt Mode Panel OR Touch Steering Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {steeringMode === 'tilt' ? (
              <div
                data-testid="tilt-control-panel"
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0B0F17]/92 border border-slate-700/80"
              >
                <Compass className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="text-[11px] leading-tight">
                  <div className="font-bold text-white">
                    {tiltSupported ? 'Tilt Steer' : 'Tilt (Keys Active)'}
                  </div>
                  <div className="text-slate-400">
                    {tiltPermissionRequired
                      ? 'Tap Enable Tilt'
                      : tiltCalibrated
                        ? 'Gyro Calibrated'
                        : 'Tilt L / R'}
                  </div>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="enable-tilt-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEnableTilt();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-200 text-[11px] font-bold cursor-pointer"
                >
                  {tiltPermissionRequired ? 'Enable Tilt' : 'Calibrate'}
                </button>
              </div>
            ) : (
              <div data-testid="touch-buttons-panel" className="flex items-center gap-1.5 sm:hidden">
                <TouchHoldButton
                  label="Steer Left"
                  onHoldChange={touch.onSteerLeft}
                  className="w-12 h-12 rounded-xl bg-[#0B0F17]/92 border border-slate-600 text-white active:bg-amber-500 active:text-slate-950"
                >
                  <ArrowLeft className="w-5 h-5" />
                </TouchHoldButton>
                <TouchHoldButton
                  label="Steer Right"
                  onHoldChange={touch.onSteerRight}
                  className="w-12 h-12 rounded-xl bg-[#0B0F17]/92 border border-slate-600 text-white active:bg-amber-500 active:text-slate-950"
                >
                  <ArrowRight className="w-5 h-5" />
                </TouchHoldButton>
              </div>
            )}
          </div>

          {/* Primary Bottom Action Bar: HORN, L/R Indicators, HEADLIGHTS, Red BRAKE (+ GAS) */}
          <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0B0F17]/92 border border-slate-700/80 rounded-xl p-1.5 shadow-lg">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-horn-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                touch.onHorn();
              }}
              aria-label="Honk horn (Space)"
              className="px-2.5 sm:px-3 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <Megaphone className="w-4 h-4" />
              <span>HORN</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="indicator-left-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                touch.onIndicatorLeft();
              }}
              aria-label="Left indicator (Q)"
              className={`px-2.5 py-2.5 rounded-lg border font-bold text-xs flex items-center gap-1 cursor-pointer ${
                hud.indicatorSide === 'left'
                  ? 'bg-amber-400 text-slate-950 border-amber-300 animate-pulse'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>L</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="indicator-right-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                touch.onIndicatorRight();
              }}
              aria-label="Right indicator (E)"
              className={`px-2.5 py-2.5 rounded-lg border font-bold text-xs flex items-center gap-1 cursor-pointer ${
                hud.indicatorSide === 'right'
                  ? 'bg-amber-400 text-slate-950 border-amber-300 animate-pulse'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
            >
              <span>R</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-headlights-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                touch.onToggleHeadlights();
              }}
              aria-label="Toggle headlights (H)"
              className={`px-2.5 sm:px-3 py-2.5 rounded-lg border font-bold text-xs flex items-center gap-1 cursor-pointer ${
                hud.headlightsOn
                  ? 'bg-yellow-300 text-slate-950 border-yellow-200'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
            >
              <Lightbulb className="w-4 h-4" />
              <span className="hidden sm:inline">HEADLIGHTS</span>
            </button>

            <TouchHoldButton
              label="Brake"
              onHoldChange={touch.onBrake}
              className="px-3 sm:px-3.5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 active:bg-red-400 border border-red-400/70 text-white font-bold text-xs"
            >
              <span>BRAKE</span>
            </TouchHoldButton>

            <TouchHoldButton
              label="Accelerate"
              onHoldChange={touch.onGas}
              className="sm:hidden px-3 py-2.5 rounded-lg bg-emerald-600 active:bg-emerald-500 border border-emerald-400/70 text-white font-bold text-xs"
            >
              <span>GAS</span>
            </TouchHoldButton>
          </div>
        </div>

        {/* Subtle Desktop Hint Strip */}
        <div className="hidden lg:block text-center text-[11px] text-slate-400 hud-text-shadow">
          WASD / Arrows Steer &amp; Speed · Q/E Indicators · Space Horn · H Headlights · P Pause
        </div>
      </div>
    </div>
  );
}

function TouchHoldButton({
  label,
  onHoldChange,
  className,
  children,
}: {
  label: string;
  onHoldChange: (pressed: boolean) => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        onHoldChange(true);
      }}
      onPointerUp={() => onHoldChange(false)}
      onPointerCancel={() => onHoldChange(false)}
      onPointerLeave={() => onHoldChange(false)}
      className={`flex items-center justify-center select-none touch-none cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

function getZoneAlert(hud: HudSnapshot): { text: string; style: string } | null {
  if (hud.activeZone === 'signal') {
    if (hud.activeSignalState === 'red') {
      return {
        text: 'RED SIGNAL · STOP BEHIND ZEBRA LINE',
        style: 'bg-rose-950/95 border-rose-500 text-rose-100',
      };
    }
    if (hud.activeSignalState === 'yellow') {
      return {
        text: 'YELLOW SIGNAL · PREPARE TO STOP',
        style: 'bg-amber-950/95 border-amber-400 text-amber-100',
      };
    }
    return {
      text: 'GREEN SIGNAL · PROCEED SAFELY',
      style: 'bg-emerald-950/95 border-emerald-500 text-emerald-100',
    };
  }
  if (hud.activeZone === 'school') {
    return {
      text: 'SCHOOL ZONE · MAX 30 KM/H',
      style: 'bg-amber-950/95 border-amber-400 text-amber-100',
    };
  }
  if (hud.activeZone === 'hospital') {
    return {
      text: 'HOSPITAL ZONE · NO HONK · MAX 30 KM/H',
      style: 'bg-sky-950/95 border-sky-400 text-sky-100',
    };
  }
  if (hud.activeZone === 'city') {
    return {
      text: 'CITY / MARKET STRETCH · MAX 40 KM/H',
      style: 'bg-amber-950/95 border-amber-400 text-amber-100',
    };
  }
  if (hud.activeZone === 'rain_fog') {
    return {
      text: 'RAIN / FOG STRETCH · MAX 50 KM/H',
      style: 'bg-sky-950/95 border-sky-400 text-sky-100',
    };
  }
  if (hud.activeZone === 'highway') {
    return {
      text: 'OPEN HIGHWAY · MAX 80 KM/H',
      style: 'bg-emerald-950/95 border-emerald-500 text-emerald-100',
    };
  }
  if (hud.requiresHeadlights && !hud.headlightsOn) {
    return {
      text: 'LOW VISIBILITY · TURN ON HEADLIGHTS [H]',
      style: 'bg-amber-950/95 border-amber-400 text-amber-100',
    };
  }
  return null;
}
