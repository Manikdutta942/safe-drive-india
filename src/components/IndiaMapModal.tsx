import {
  CheckCircle2,
  Clock,
  CloudFog,
  CloudRain,
  Lock,
  MapPin,
  Play,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { MISSIONS } from '../game/catalog';
import type { MissionId } from '../game/types';

interface IndiaMapModalProps {
  selectedMissionId: MissionId;
  unlockedMissionNumber: number;
  onSelectMission: (id: MissionId) => void;
  onStartDrive: () => void;
  onClose: () => void;
}

export function IndiaMapModal({
  selectedMissionId,
  unlockedMissionNumber,
  onSelectMission,
  onStartDrive,
  onClose,
}: IndiaMapModalProps) {
  const activeMission =
    MISSIONS.find((m) => m.id === selectedMissionId) ?? MISSIONS[0];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/88"
      role="dialog"
      aria-modal="true"
      aria-labelledby="map-title"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#111827] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 id="map-title" className="font-display text-xl sm:text-2xl font-bold text-white">
              India Highway Missions &amp; Route Map
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Reach the destination before time runs out with ≥80% Safety Score to unlock the next mission ({unlockedMissionNumber}/4 unlocked)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close route map"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two-column Map + Progressive Mission Cards */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Stylized India SVG Map */}
          <div className="lg:col-span-5 relative rounded-xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-center min-h-[320px]">
            <svg
              viewBox="0 0 100 110"
              className="w-full max-w-[340px] h-auto"
              aria-label="Stylized map of India showing 4 progressive highway missions"
            >
              <g stroke="rgba(148,163,184,0.08)" strokeWidth="0.3">
                <line x1="10" y1="25" x2="90" y2="25" />
                <line x1="10" y1="50" x2="90" y2="50" />
                <line x1="10" y1="75" x2="90" y2="75" />
                <line x1="25" y1="10" x2="25" y2="100" />
                <line x1="50" y1="10" x2="50" y2="100" />
                <line x1="75" y1="10" x2="75" y2="100" />
              </g>

              <path
                d="M41 8 L49 10 L52 17 L48 22 L53 26 L62 30 L70 32 L78 29 L85 33 L82 41 L74 43 L73 50 L64 55 L56 64 L49 77 L44 91 L39 98 L34 86 L31 73 L27 61 L23 51 L15 47 L16 39 L24 35 L29 25 L35 16 Z"
                fill="#1E293B"
                stroke="#475569"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />

              {/* Highway route corridors */}
              <g stroke="#F59E0B" strokeWidth="0.7" strokeDasharray="1.5 1.5" opacity="0.55" fill="none">
                <path d="M67 49 Q69 52 71 54" />
                <path d="M67 49 Q47 54 27 58" />
                <path d="M67 49 Q69 41 70 34" />
              </g>

              {/* Mission Markers */}
              {MISSIONS.map((m) => {
                const unlocked = m.number <= unlockedMissionNumber;
                const active = m.id === selectedMissionId;
                return (
                  <g
                    key={m.id}
                    className={unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}
                    onClick={() => {
                      if (unlocked) onSelectMission(m.id);
                    }}
                  >
                    {active && (
                      <circle
                        cx={m.mapCoords.x}
                        cy={m.mapCoords.y}
                        r="5.6"
                        fill="rgba(245, 158, 11, 0.25)"
                        stroke="#F59E0B"
                        strokeWidth="0.7"
                      />
                    )}
                    <circle
                      cx={m.mapCoords.x}
                      cy={m.mapCoords.y}
                      r={active ? '3.1' : '2.3'}
                      fill={!unlocked ? '#475569' : active ? '#F59E0B' : '#10B981'}
                      stroke="#0B0F17"
                      strokeWidth="0.8"
                    />
                    <text
                      x={m.mapCoords.x}
                      y={m.mapCoords.y - 5.2}
                      textAnchor="middle"
                      fill={!unlocked ? '#64748B' : active ? '#FACC15' : '#CBD5E1'}
                      fontSize="3.3"
                      fontFamily="Outfit, sans-serif"
                      fontWeight={active ? '700' : '500'}
                    >
                      M{m.number}: {m.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Progressive Mission Cards & Active Detail */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MISSIONS.map((m) => {
                const unlocked = m.number <= unlockedMissionNumber;
                const cleared = m.number < unlockedMissionNumber;
                const active = m.id === selectedMissionId;

                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!unlocked}
                    data-testid={`mission-card-${m.number}`}
                    onClick={() => {
                      if (unlocked) onSelectMission(m.id);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      !unlocked
                        ? 'bg-slate-900/40 border-slate-800/80 opacity-65 cursor-not-allowed'
                        : active
                          ? 'bg-slate-900 border-amber-400 cursor-pointer'
                          : 'bg-slate-900/70 border-slate-800 hover:border-slate-600 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-400">
                        Mission {m.number} · {m.region}
                      </span>
                      {!unlocked ? (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Locked</span>
                        </span>
                      ) : cleared ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Cleared</span>
                        </span>
                      ) : (
                        <WeatherBadge weather={m.weather} />
                      )}
                    </div>

                    <div className="font-display text-sm sm:text-base font-bold text-white mt-1">
                      {m.name}
                    </div>

                    {unlocked ? (
                      <div className="text-xs text-slate-400 mt-1 font-mono-tabular flex items-center gap-2">
                        <span>{m.targetDistanceKm.toFixed(1)} km</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-sky-400" />
                          {m.timeLimitSec}s
                        </span>
                        <span>·</span>
                        <span>2-Way</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 mt-1">
                        Pass Mission {m.number - 1} with ≥80% Score to unlock
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Mission Brief */}
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-amber-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Mission {activeMission.number} · {activeMission.highwayLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Unlock Req: ≥{activeMission.minSafetyScoreToUnlock}% Score</span>
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-white mt-1">
                {activeMission.name}
              </h3>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                {activeMission.description}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                {activeMission.features.map((feat, idx) => (
                  <span key={feat} className="inline-flex items-center gap-2">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="text-slate-200">{feat}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                Save Mission
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartDrive();
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-display font-bold transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Start Mission {activeMission.number}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function WeatherBadge({ weather }: { weather: 'clear' | 'monsoon' | 'fog' }) {
  if (weather === 'monsoon') {
    return (
      <span className="inline-flex items-center gap-1 text-sky-400 shrink-0">
        <CloudRain className="w-3.5 h-3.5" />
        <span>Monsoon</span>
      </span>
    );
  }
  if (weather === 'fog') {
    return (
      <span className="inline-flex items-center gap-1 text-slate-300 shrink-0">
        <CloudFog className="w-3.5 h-3.5" />
        <span>Fog</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-amber-400 shrink-0">
      <Sun className="w-3.5 h-3.5" />
      <span>Clear</span>
    </span>
  );
}
