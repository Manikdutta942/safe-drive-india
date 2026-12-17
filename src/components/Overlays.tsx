import {
  Award,
  Car,
  CheckCircle2,
  MapPin,
  Play,
  RotateCcw,
  ShieldAlert,
  Star,
} from 'lucide-react';
import type { AwarenessTip, ReportCardSummary } from '../game/types';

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
  locationName,
  carName,
  onResume,
  onRestart,
  onBackToMenu,
}: {
  locationName: string;
  carName: string;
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
          {carName} · {locationName}
        </div>
        <h2 id="pause-title" className="font-display text-2xl font-bold text-white mt-1">
          Drive Paused
        </h2>

        <div className="mt-6 flex flex-col gap-2.5">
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
            onClick={onRestart}
            className="w-full py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Route</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full py-3 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-sm border border-slate-800 transition-colors cursor-pointer"
          >
            Garage &amp; Route Map
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReportCardModal({
  report,
  onDriveAgain,
  onChangeCar,
  onChangeCity,
}: {
  report: ReportCardSummary;
  onDriveAgain: () => void;
  onChangeCar: () => void;
  onChangeCity: () => void;
}) {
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
            {report.carName} · {report.locationName}
          </div>
          <h2 id="report-title" className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            {report.finishedReason === 'completed' ? 'Driver Report Card' : 'Trip Ended Early'}
          </h2>

          {/* Star Rating */}
          <div className="mt-4 flex items-center justify-center gap-2" aria-label={`${report.stars} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((idx) => (
              <Star
                key={idx}
                className={`w-8 h-8 ${
                  idx <= report.stars
                    ? 'text-amber-400 fill-amber-400'
                    : 'text-slate-700'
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
              <div className="font-mono-tabular text-2xl font-bold text-white mt-1">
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

          <div className="text-xs text-slate-400 flex items-center justify-center gap-3">
            <span>Safe Passes: <strong className="text-slate-200 font-mono-tabular">{report.safePasses}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Horn Alerts: <strong className="text-slate-200 font-mono-tabular">{report.hornAlerts}</strong></span>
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
        <div className="p-5 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onDriveAgain}
            className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Drive Again</span>
          </button>
          <button
            type="button"
            onClick={onChangeCar}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Car className="w-4 h-4" />
            <span>Change Car</span>
          </button>
          <button
            type="button"
            onClick={onChangeCity}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>Change City</span>
          </button>
        </div>
      </div>
    </div>
  );
}
