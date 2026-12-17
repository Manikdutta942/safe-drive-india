import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Lightbulb,
  Megaphone,
  Pause,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { RoadZoneKind, SafetyTask } from '../game/types';

export interface HudSnapshot {
  speedKmh: number;
  safetyScore: number;
  distanceKm: number;
  targetDistanceKm: number;
  headlightsOn: boolean;
  requiresHeadlights: boolean;
  locationName: string;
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
}

export interface HudLiveRefs {
  speedEl: React.RefObject<HTMLSpanElement | null>;
  distanceTextEl: React.RefObject<HTMLSpanElement | null>;
  distanceBarEl: React.RefObject<HTMLDivElement | null>;
}

interface DrivingHudProps {
  hud: HudSnapshot;
  liveRefs: HudLiveRefs;
  isMuted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  touch: TouchInputHandlers;
}

export function DrivingHud({
  hud,
  liveRefs,
  isMuted,
  onToggleMute,
  onPause,
  touch,
}: DrivingHudProps) {
  const scorePct = Math.max(0, Math.min(100, Math.round(hud.safetyScore)));
  const distPct = Math.max(
    0,
    Math.min(100, (hud.distanceKm / Math.max(0.1, hud.targetDistanceKm)) * 100)
  );

  const scoreColor =
    scorePct >= 75 ? 'bg-emerald-500' : scorePct >= 45 ? 'bg-amber-400' : 'bg-rose-500';
  const scoreTextColor =
    scorePct >= 75 ? 'text-emerald-400' : scorePct >= 45 ? 'text-amber-400' : 'text-rose-400';

  const zoneAlert = getZoneAlert(hud);

  const [showMobileTasks, setShowMobileTasks] = useState(false);
  const completedTasksCount = hud.tasks.filter((t) => t.completed).length;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Safety Score, Distance & Active Tasks */}
        <div className="pointer-events-auto w-44 sm:w-72 bg-[#0B0F17]/90 border border-slate-700/80 rounded-xl p-2.5 sm:p-3 shadow-lg">
          {/* Safety Score */}
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Safety
            </span>
            <span
              data-testid="hud-safety-score"
              className={`font-mono-tabular text-base sm:text-lg font-bold ${scoreTextColor}`}
            >
              {scorePct}%
            </span>
          </div>
          <div className="mt-1 h-1.5 sm:h-2 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full ${scoreColor}`}
              style={{ width: `${scorePct}%` }}
            />
          </div>

          {/* Distance Progress */}
          <div className="mt-2 sm:mt-2.5 flex items-baseline justify-between gap-2">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Dist
            </span>
            <span
              ref={liveRefs.distanceTextEl}
              className="font-mono-tabular text-[11px] sm:text-xs font-semibold text-slate-200"
            >
              {hud.distanceKm.toFixed(2)} / {hud.targetDistanceKm.toFixed(1)} km
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              ref={liveRefs.distanceBarEl}
              className="h-full bg-sky-400"
              style={{ width: `${distPct}%` }}
            />
          </div>

          {/* Mobile compact Tasks toggle */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowMobileTasks((v) => !v);
            }}
            className="sm:hidden mt-2 pt-1.5 border-t border-slate-800 w-full flex items-center justify-between text-[11px] font-semibold text-slate-300 cursor-pointer"
          >
            <span>Tasks ({completedTasksCount}/{hud.tasks.length})</span>
            <span className="text-amber-400">{showMobileTasks ? 'Hide' : 'Show'}</span>
          </button>

          {/* Compact 3-Task Checklist */}
          <div
            className={`${
              showMobileTasks ? 'block' : 'hidden'
            } sm:block mt-2 sm:mt-3 pt-2 sm:pt-2.5 border-t border-slate-800 space-y-1.5`}
          >
            {hud.tasks.map((task) => (
              <div key={task.id} className="flex items-start gap-2 text-[11px] leading-tight">
                {task.completed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                ) : task.failed ? (
                  <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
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
                  {task.id === 'horn_alerts'
                    ? `Alert pedestrians/animals (${task.current}/${task.target})`
                    : task.title}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              touch.onToggleHeadlights();
            }}
            aria-label={hud.headlightsOn ? 'Turn headlights off (H)' : 'Turn headlights on (H)'}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              hud.headlightsOn
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#0B0F17]/90 text-slate-200 border-slate-700/80 hover:bg-slate-800'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            <span className="hidden sm:inline whitespace-nowrap">
              Lights {hud.headlightsOn ? 'ON' : 'OFF'} [H]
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
            className="p-2 rounded-lg bg-[#0B0F17]/90 border border-slate-700/80 text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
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
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B0F17]/90 border border-slate-700/80 text-slate-100 hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause [P]</span>
          </button>
        </div>
      </div>

      {/* Top-Center Zone / Signal Warning Banner */}
      {zoneAlert && (
        <div
          className={`fixed top-3 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-xl border shadow-lg flex items-center gap-2 text-xs sm:text-sm font-display font-bold whitespace-nowrap ${zoneAlert.style}`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{zoneAlert.text}</span>
        </div>
      )}

      {/* Bottom Row: Speedometer + Desktop Hints / Mobile Touch Controls */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-end justify-between gap-3">
          {/* Speedometer */}
          <div className="pointer-events-auto bg-[#0B0F17]/90 border border-slate-700/80 rounded-xl px-4 py-2.5 shadow-lg">
            <div className="flex items-baseline gap-1.5">
              <span
                ref={liveRefs.speedEl}
                data-testid="hud-speed"
                className="font-mono-tabular text-3xl sm:text-4xl font-bold text-white leading-none"
              >
                {Math.round(hud.speedKmh)}
              </span>
              <span className="text-xs font-semibold text-amber-400">km/h</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate max-w-[165px]">
              {hud.locationName}
            </div>
          </div>

          {/* Desktop Quick Control Legend */}
          <div className="hidden lg:flex items-center gap-3 px-4 py-2 rounded-xl bg-[#0B0F17]/88 border border-slate-800 text-xs text-slate-300">
            <span>WASD / Arrows Steer &amp; Speed</span>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                touch.onHorn();
              }}
              className="pointer-events-auto inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Space Horn</span>
            </button>
          </div>
        </div>

        {/* Mobile / Touch On-Screen Controls (< lg) */}
        <div className="flex lg:hidden items-center justify-between gap-2 pointer-events-auto pb-1">
          {/* Steering Left / Right */}
          <div className="flex items-center gap-2">
            <TouchHoldButton
              label="Steer Left"
              onHoldChange={touch.onSteerLeft}
              className="w-14 h-14 rounded-xl bg-[#0B0F17]/92 border border-slate-600 text-white active:bg-amber-500 active:text-slate-950"
            >
              <ArrowLeft className="w-6 h-6" />
            </TouchHoldButton>
            <TouchHoldButton
              label="Steer Right"
              onHoldChange={touch.onSteerRight}
              className="w-14 h-14 rounded-xl bg-[#0B0F17]/92 border border-slate-600 text-white active:bg-amber-500 active:text-slate-950"
            >
              <ArrowRight className="w-6 h-6" />
            </TouchHoldButton>
          </div>

          {/* Horn + Brake + Gas */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={touch.onHorn}
              aria-label="Honk horn"
              className="w-12 h-14 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-bold text-xs flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <Megaphone className="w-5 h-5" />
              <span>HORN</span>
            </button>
            <TouchHoldButton
              label="Brake pedal"
              onHoldChange={touch.onBrake}
              className="w-14 h-14 rounded-xl bg-rose-600/90 active:bg-rose-500 border border-rose-400/60 text-white font-bold text-xs"
            >
              <span>BRAKE</span>
            </TouchHoldButton>
            <TouchHoldButton
              label="Gas pedal"
              onHoldChange={touch.onGas}
              className="w-14 h-14 rounded-xl bg-emerald-600/90 active:bg-emerald-500 border border-emerald-400/60 text-white font-bold text-xs"
            >
              <span>GAS</span>
            </TouchHoldButton>
          </div>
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
        text: 'RED SIGNAL · STOP BEFORE LINE',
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
      text: 'GREEN SIGNAL · PROCEED WITH CAUTION',
      style: 'bg-emerald-950/95 border-emerald-500 text-emerald-100',
    };
  }
  if (hud.activeZone === 'school') {
    return {
      text: 'SCHOOL ZONE · KEEP SPEED UNDER 40 KM/H',
      style: 'bg-amber-950/95 border-amber-400 text-amber-100',
    };
  }
  if (hud.activeZone === 'hospital') {
    return {
      text: 'HOSPITAL ZONE · NO HONKING · MAX 40 KM/H',
      style: 'bg-sky-950/95 border-sky-400 text-sky-100',
    };
  }
  if (hud.activeZone === 'curve_warning') {
    return {
      text: 'BLIND MOUNTAIN CURVE · STAY IN YOUR LANE',
      style: 'bg-amber-950/95 border-amber-400 text-amber-100',
    };
  }
  if (hud.requiresHeadlights && !hud.headlightsOn) {
    return {
      text: 'LOW VISIBILITY · PRESS H TO TURN ON HEADLIGHTS',
      style: 'bg-amber-950/95 border-amber-400 text-amber-100',
    };
  }
  return null;
}
