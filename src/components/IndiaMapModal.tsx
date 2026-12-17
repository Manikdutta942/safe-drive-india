import { CloudRain, CloudFog, MapPin, Sun, X, Play } from 'lucide-react';
import { LOCATIONS } from '../game/catalog';
import type { LocationId } from '../game/types';

interface IndiaMapModalProps {
  selectedLocationId: LocationId;
  onSelectLocation: (id: LocationId) => void;
  onStartDrive: () => void;
  onClose: () => void;
}

export function IndiaMapModal({
  selectedLocationId,
  onSelectLocation,
  onStartDrive,
  onClose,
}: IndiaMapModalProps) {
  const activeLocation = LOCATIONS.find((l) => l.id === selectedLocationId) ?? LOCATIONS[0];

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
              Interactive India Route Map
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Choose 1 of 4 real-feel Indian driving environments with unique physics and road hazards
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

        {/* Two-column Map + Details */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Stylized India SVG Map */}
          <div className="lg:col-span-6 relative rounded-xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-center min-h-[340px]">
            <svg
              viewBox="0 0 100 110"
              className="w-full max-w-[360px] h-auto"
              aria-label="Stylized map of India with 4 selectable driving routes"
            >
              {/* Subtle grid lines */}
              <g stroke="rgba(148,163,184,0.08)" strokeWidth="0.3">
                <line x1="10" y1="25" x2="90" y2="25" />
                <line x1="10" y1="50" x2="90" y2="50" />
                <line x1="10" y1="75" x2="90" y2="75" />
                <line x1="25" y1="10" x2="25" y2="100" />
                <line x1="50" y1="10" x2="50" y2="100" />
                <line x1="75" y1="10" x2="75" y2="100" />
              </g>

              {/* Stylized India silhouette polygon */}
              <path
                d="M41 8 L49 10 L52 17 L48 22 L53 26 L62 30 L70 32 L78 29 L85 33 L82 41 L74 43 L73 50 L64 55 L56 64 L49 77 L44 91 L39 98 L34 86 L31 73 L27 61 L23 51 L15 47 L16 39 L24 35 L29 25 L35 16 Z"
                fill="#1E293B"
                stroke="#475569"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />

              {/* Highway route lines connecting hubs */}
              <g stroke="#F59E0B" strokeWidth="0.7" strokeDasharray="1.5 1.5" opacity="0.55" fill="none">
                <path d="M40 31 Q55 38 69 47" />
                <path d="M40 31 Q32 45 27 58" />
                <path d="M69 47 Q70 40 70 34" />
              </g>

              {/* Interactive Location Markers */}
              {LOCATIONS.map((loc) => {
                const active = loc.id === selectedLocationId;
                return (
                  <g
                    key={loc.id}
                    className="cursor-pointer"
                    onClick={() => onSelectLocation(loc.id)}
                  >
                    {active && (
                      <circle
                        cx={loc.mapCoords.x}
                        cy={loc.mapCoords.y}
                        r="5.5"
                        fill="rgba(245, 158, 11, 0.25)"
                        stroke="#F59E0B"
                        strokeWidth="0.7"
                      />
                    )}
                    <circle
                      cx={loc.mapCoords.x}
                      cy={loc.mapCoords.y}
                      r={active ? '3.0' : '2.2'}
                      fill={active ? '#F59E0B' : '#10B981'}
                      stroke="#0B0F17"
                      strokeWidth="0.8"
                    />
                    <text
                      x={loc.mapCoords.x}
                      y={loc.mapCoords.y - 5.2}
                      textAnchor="middle"
                      fill={active ? '#FACC15' : '#CBD5E1'}
                      fontSize="3.4"
                      fontFamily="Outfit, sans-serif"
                      fontWeight={active ? '700' : '500'}
                    >
                      {loc.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Route Selector Cards & Active Detail */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LOCATIONS.map((loc) => {
                const active = loc.id === selectedLocationId;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => onSelectLocation(loc.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 border-amber-400'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="truncate">{loc.region}</span>
                      <WeatherBadge weather={loc.weather} />
                    </div>
                    <div className="font-display text-base font-bold text-white mt-1">
                      {loc.name}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
                      {loc.lanes} Lanes · {loc.targetDistanceKm.toFixed(1)} km
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Route Brief */}
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>Selected Route · {activeLocation.region}</span>
              </div>
              <h3 className="font-display text-lg font-bold text-white mt-1">
                {activeLocation.name}
              </h3>
              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                {activeLocation.description}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                {activeLocation.features.map((feat, idx) => (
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
                Save Route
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
                <span>Drive {activeLocation.name.split(' ')[0]}</span>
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
