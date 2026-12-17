import {
  AlertTriangle,
  Award,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  Gamepad2,
  Lightbulb,
  MapPin,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type {
  AwarenessTip,
  MissionSpec,
  ReportCardSummary,
  SteeringMode,
} from '../game/types';

export function SeatbeltModal({
  carName,
  mission,
  onFastenSeatbelt,
  onCancel,
}: {
  carName: string;
  mission: MissionSpec;
  onFastenSeatbelt: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/84"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seatbelt-title"
    >
      <div className="w-full max-w-md bg-[#111827] border border-emerald-500/70 rounded-2xl p-6 shadow-2xl text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
          <ShieldCheck className="w-8 h-8" />
        </div>

        <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
          Mission {mission.number} · Pre-Drive Safety Check
        </div>
        <h2 id="seatbelt-title" className="font-display text-2xl font-bold text-white mt-1">
          Fasten Your Seatbelt
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-300">
          {carName} · {mission.name}
        </p>

        <div className="mt-4 p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 leading-relaxed text-left space-y-2">
          <div className="flex items-center justify-between text-slate-200 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Time Limit: {mission.timeLimitSec}s
            </span>
            <span className="text-emerald-400">Goal: ≥{mission.minSafetyScoreToUnlock}% Score</span>
          </div>
          <p>
            Watch circular roadside speed limit signboards (30 / 40 / 50 / 80 km/h), use Q/E indicators before lane changes, and yield to ambulances.
          </p>
          {mission.requiresHeadlights && (
            <div className="flex items-center gap-1.5 text-amber-300 font-medium">
              <Lightbulb className="w-3.5 h-3.5 shrink-0" />
              <span>Low visibility route — turn on Headlights [H]!</span>
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="fasten-seatbelt-btn"
          autoFocus
          onClick={onFastenSeatbelt}
          className="mt-5 w-full py-3.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer"
        >
          Fasten Seatbelt
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="mt-2.5 w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs border border-slate-800 transition-colors cursor-pointer"
        >
          Back to Menu
        </button>
      </div>
    </div>
  );
}

export function SteeringSettingsModal({
  steeringMode,
  tiltSupported,
  tiltPermissionRequired,
  tiltCalibrated,
  onSelectMode,
  onEnableTilt,
  onClose,
}: {
  steeringMode: SteeringMode;
  tiltSupported: boolean;
  tiltPermissionRequired: boolean;
  tiltCalibrated: boolean;
  onSelectMode: (mode: SteeringMode) => void;
  onEnableTilt: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0B0F17]/86"
      role="dialog"
      aria-modal="true"
      aria-labelledby="steering-settings-title"
    >
      <div className="w-full max-w-md bg-[#111827] border border-slate-700 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="steering-settings-title"
              className="font-display text-xl font-bold text-white"
            >
              Steering Controls
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose mobile steering input (WASD / Arrow keys always work on desktop)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close steering settings"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3">
          <button
            type="button"
            data-testid="select-tilt-mode"
            onClick={() => onSelectMode('tilt')}
            className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
              steeringMode === 'tilt'
                ? 'bg-sky-950/50 border-sky-400'
                : 'bg-slate-900 border-slate-800 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display font-bold text-white text-sm">
                <Compass className="w-4 h-4 text-sky-400" />
                Mobile Tilt Steering
              </span>
              {steeringMode === 'tilt' && (
                <span className="text-xs font-bold text-sky-300">Active</span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Tilt phone left or right smoothly using device gyroscope.
            </p>
          </button>

          <button
            type="button"
            data-testid="select-buttons-mode"
            onClick={() => onSelectMode('buttons')}
            className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
              steeringMode === 'buttons'
                ? 'bg-amber-950/40 border-amber-400'
                : 'bg-slate-900 border-slate-800 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display font-bold text-white text-sm">
                <Gamepad2 className="w-4 h-4 text-amber-400" />
                Touch Buttons
              </span>
              {steeringMode === 'buttons' && (
                <span className="text-xs font-bold text-amber-300">Active</span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              On-screen Left / Right steering touch buttons + Brake &amp; Gas pedals.
            </p>
          </button>
        </div>

        {steeringMode === 'tilt' && (
          <div className="mt-4 p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              {!tiltSupported
                ? 'Gyroscope not detected on this browser (keyboard active).'
                : tiltPermissionRequired
                  ? 'Tap Enable Tilt to grant motion sensor access.'
                  : tiltCalibrated
                    ? 'Tilt steering calibrated to current angle.'
                    : 'Tap Calibrate to zero center tilt.'}
            </div>
            <button
              type="button"
              data-testid="settings-enable-tilt-btn"
              onClick={onEnableTilt}
              className="shrink-0 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {tiltPermissionRequired ? 'Enable Tilt' : 'Calibrate'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}

export function AwarenessModal({
  tip,
  onDismiss,
}: {
  tip: AwarenessTip;
  onDismiss: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/82"
      role="dialog"
      aria-modal="true"
      aria-labelledby="awareness-title"
    >
      <div className="w-full max-w-md bg-[#111827] border border-amber-500/70 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 text-amber-400">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-rose-400">
              Road Safety Alert · -{tip.penalty} Safety Score
            </div>
            <h2 id="awareness-title" className="font-display text-lg font-bold text-white">
              {tip.title}
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-200 leading-relaxed bg-slate-900/90 border border-slate-800 rounded-xl p-4">
          {tip.message}
        </p>

        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className="mt-5 w-full py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
        >
          Continue Driving
        </button>
      </div>
    </div>
  );
}

export function PauseModal({
  missionName,
  carName,
  steeringMode,
  onOpenSettings,
  onResume,
  onRestart,
  onBackToMenu,
}: {
  missionName: string;
  carName: string;
  steeringMode: SteeringMode;
  onOpenSettings: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/82"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm bg-[#111827] border border-slate-700 rounded-2xl p-6 shadow-2xl text-center">
        <div className="text-xs font-medium text-slate-400">
          {carName} · {missionName}
        </div>
        <h2 id="pause-title" className="font-display text-2xl font-bold text-white mt-1">
          Drive Paused
        </h2>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume Drive</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            data-testid="pause-steering-settings"
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-200 font-semibold text-xs border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 text-sky-400" />
            <span>
              Steering Mode: {steeringMode === 'tilt' ? 'Mobile Tilt' : 'Touch Buttons'}
            </span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Mission</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full py-3 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-sm border border-slate-800 transition-colors cursor-pointer"
          >
            Garage &amp; Mission Map
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReportCardModal({
  report,
  currentMissionNumber,
  onDriveAgain,
  onStartNextMission,
  onChangeCar,
  onChangeMission,
}: {
  report: ReportCardSummary;
  currentMissionNumber: number;
  onDriveAgain: () => void;
  onStartNextMission?: () => void;
  onChangeCar: () => void;
  onChangeMission: () => void;
}) {
  const heading = report.nextMissionUnlocked
    ? 'Mission Complete! Next Mission Unlocked'
    : report.missionPassed
      ? 'Mission Complete!'
      : 'Mission Failed';

  let failReasonText: string | null = null;
  if (!report.missionPassed) {
    if (report.finishReason === 'failed_timeout') {
      failReasonText = 'Countdown timer ended before reaching the destination.';
    } else if (report.finishReason === 'failed_score') {
      failReasonText = 'Safety Score dropped to 0%.';
    } else {
      failReasonText = `Safety Score (${report.finalScore}%) was below the 80% minimum needed to pass.`;
    }
  }

  const canAdvance = report.missionPassed && currentMissionNumber < 4 && Boolean(onStartNextMission);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/88"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
    >
      <div className="w-full max-w-xl max-h-[92vh] flex flex-col bg-[#111827] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 text-center">
          <div className="text-xs font-medium text-slate-400">
            {report.carName} · Mission {currentMissionNumber}: {report.missionName}
          </div>
          <h2 id="report-title" className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            {heading}
          </h2>

          {failReasonText && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-950/70 border border-rose-500/60 text-xs text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{failReasonText}</span>
            </div>
          )}

          {/* Star Rating */}
          <div
            className="mt-4 flex items-center justify-center gap-2"
            aria-label={`${report.stars} out of 5 stars`}
          >
            {[1, 2, 3, 4, 5].map((idx) => (
              <Star
                key={idx}
                className={`w-8 h-8 ${
                  idx <= report.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                }`}
              />
            ))}
          </div>

          {report.fiveStarBadge && (
            <div className="mt-3 inline-flex items-center gap-2 text-sm font-display font-bold text-emerald-400">
              <Award className="w-5 h-5" />
              <span>5-Star Safe Driver Badge Earned!</span>
            </div>
          )}
        </div>

        {/* Metrics & Violations */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Safety Score
              </div>
              <div
                className={`font-mono-tabular text-2xl font-bold mt-1 ${
                  report.finalScore >= 80 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {report.finalScore}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Tasks Done
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-emerald-400 mt-1">
                {report.tasksCompleted}/{report.totalTasks}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Distance
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-sky-400 mt-1">
                {report.distanceKm.toFixed(1)} km
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400 flex flex-wrap items-center justify-center gap-3">
            <span>
              Safe Passes:{' '}
              <strong className="text-slate-200 font-mono-tabular">{report.safePasses}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Indicators:{' '}
              <strong className="text-sky-300 font-mono-tabular">
                {report.indicatorBonuses}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Ambulance Give-Way:{' '}
              <strong className="text-emerald-300 font-mono-tabular">
                {report.ambulanceBonuses}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Horn Alerts:{' '}
              <strong className="text-slate-200 font-mono-tabular">{report.hornAlerts}</strong>
            </span>
          </div>

          {/* Violations List */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Traffic Violations &amp; Incidents ({report.violations.length})
            </h3>
            {report.violations.length === 0 ? (
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/60 flex items-center gap-3 text-sm text-emerald-200">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Zero violations recorded — exemplary defensive driving!</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {report.violations.map((v) => (
                  <div
                    key={v.id}
                    className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-rose-300">{v.title}</div>
                      <div className="text-slate-400 mt-0.5">{v.tip}</div>
                    </div>
                    <div className="text-right shrink-0 font-mono-tabular">
                      <div className="font-bold text-rose-400">-{v.penalty}</div>
                      <div className="text-slate-500">{v.distanceKm.toFixed(2)} km</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-slate-800 flex flex-col sm:flex-row gap-2.5">
          {canAdvance && onStartNextMission && (
            <button
              type="button"
              onClick={onStartNextMission}
              className="flex-1 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              <span>Mission {currentMissionNumber + 1}</span>
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={onDriveAgain}
            className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{report.missionPassed ? 'Drive Again' : 'Retry Mission'}</span>
          </button>
          <button
            type="button"
            onClick={onChangeCar}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Car className="w-4 h-4" />
            <span>Car</span>
          </button>
          <button
            type="button"
            onClick={onChangeMission}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>Missions</span>
          </button>
        </div>
      </div>
    </div>
  );
}
