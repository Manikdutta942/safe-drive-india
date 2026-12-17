import { Car, Compass, Flag, Play, Settings, Smartphone, Volume2, VolumeX } from 'lucide-react';
import type { CarSpec, MissionSpec, SteeringMode } from '../game/types';
import { CarPreviewSvg } from './CarPreviewSvg';

interface TitleScreenProps {
  selectedCar: CarSpec;
  selectedMission: MissionSpec;
  unlockedMissionNumber: number;
  steeringMode: SteeringMode;
  bestFiveStarCount: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onStartDrive: () => void;
  onOpenGarage: () => void;
  onOpenMap: () => void;
  onOpenApkMode: () => void;
}

export function TitleScreen({
  selectedCar,
  selectedMission,
  unlockedMissionNumber,
  steeringMode,
  bestFiveStarCount,
  isMuted,
  onToggleMute,
  onOpenSettings,
  onStartDrive,
  onOpenGarage,
  onOpenMap,
  onOpenApkMode,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Top Utility Row */}
      <div className="flex items-center justify-between gap-2 pointer-events-auto">
        <div className="text-xs font-medium text-slate-300 hud-text-shadow truncate">
          Indian Road Safety Simulator
          {bestFiveStarCount > 0 && (
            <>
              <span className="mx-2 text-slate-500">·</span>
              <span className="text-amber-400 font-semibold">
                {bestFiveStarCount}× 5-Star Safe Driver
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            data-testid="title-settings-btn"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-200 bg-[#0B0F17]/90 border border-slate-700/80 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {steeringMode === 'tilt' ? (
              <Compass className="w-4 h-4 text-sky-400" />
            ) : (
              <Settings className="w-4 h-4 text-sky-400" />
            )}
            <span className="hidden sm:inline">
              {steeringMode === 'tilt' ? 'Tilt Steer' : 'Touch Buttons'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenApkMode}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-300 bg-[#0B0F17]/90 border border-emerald-700/70 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">APK Mode</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-100 bg-[#0B0F17]/90 border border-slate-700/80 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-400" />
            )}
            <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>
      </div>

      {/* Center Stage Lockup */}
      <div className="mx-auto w-full max-w-2xl bg-[#0B0F17]/92 border border-slate-700/80 rounded-2xl p-5 sm:p-8 shadow-2xl pointer-events-auto">
        <div className="flex flex-col items-center text-center">
          <svg
            viewBox="0 0 360 72"
            className="w-full max-w-[330px] h-auto mb-2"
            aria-label="Safe Drive India"
          >
            <rect
              x="6"
              y="6"
              width="348"
              height="60"
              rx="10"
              fill="#065F46"
              stroke="#F8FAFC"
              strokeWidth="3"
            />
            <rect
              x="12"
              y="12"
              width="336"
              height="48"
              rx="6"
              fill="none"
              stroke="#A7F3D0"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.45"
            />
            <path
              d="M26 24 L38 36 L26 48"
              fill="none"
              stroke="#FACC15"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M334 24 L322 36 L334 48"
              fill="none"
              stroke="#FACC15"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="180"
              y="43"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="Outfit, sans-serif"
              fontWeight="800"
              fontSize="26"
              letterSpacing="1.5"
            >
              SAFE DRIVE INDIA
            </text>
          </svg>
          <p className="text-xs sm:text-base text-slate-300 max-w-lg text-balance">
            Obey roadside speed signboards, signal lane changes, yield to ambulances, and finish Indian highway missions with ≥80% Safety Score.
          </p>
        </div>

        {/* Active Car & Progressive Mission Summary */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-amber-400/70 transition-colors text-left cursor-pointer group"
          >
            <div className="shrink-0 w-11 h-14 flex items-center justify-center rounded-lg bg-slate-950/90 border border-slate-800">
              <CarPreviewSvg car={selectedCar} className="w-8 h-12" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-amber-400 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>Vehicle · All 6 Free</span>
              </div>
              <div className="font-display text-sm sm:text-base font-bold text-white truncate mt-0.5">
                {selectedCar.name}
              </div>
              <div className="text-xs text-slate-400 mt-0.5 group-hover:text-amber-300 transition-colors">
                Open Garage to switch
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenMap}
            className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-emerald-400/70 transition-colors text-left cursor-pointer group"
          >
            <div className="shrink-0 w-11 h-14 flex items-center justify-center rounded-lg bg-slate-950/90 border border-slate-800 text-emerald-400">
              <Flag className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-emerald-400">
                Mission {selectedMission.number} · {selectedMission.targetDistanceKm.toFixed(1)} km · {selectedMission.timeLimitSec}s
              </div>
              <div className="font-display text-sm sm:text-base font-bold text-white truncate mt-0.5">
                {selectedMission.name}
              </div>
              <div className="text-xs text-slate-400 mt-0.5 group-hover:text-emerald-300 transition-colors">
                {unlockedMissionNumber}/4 Unlocked · Switch Mission
              </div>
            </div>
          </button>
        </div>

        {/* Primary Action Row */}
        <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onStartDrive}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>Start Mission {selectedMission.number}</span>
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Garage (6 Free)
          </button>
          <button
            type="button"
            onClick={onOpenMap}
            className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Missions &amp; Map ({unlockedMissionNumber}/4)
          </button>
        </div>
      </div>

      {/* Bottom Control Hints */}
      <div className="text-center text-xs sm:text-sm text-slate-300 hud-text-shadow">
        <span>WASD / Arrows Drive</span>
        <span className="mx-2 text-slate-500">·</span>
        <span>Q/E Indicators</span>
        <span className="mx-2 text-slate-500">·</span>
        <span>Space Horn</span>
        <span className="mx-2 text-slate-500">·</span>
        <span>H Lights</span>
        <span className="mx-2 text-slate-500">·</span>
        <span>P Pause</span>
      </div>
    </div>
  );
}
