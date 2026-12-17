import { Check, X } from 'lucide-react';
import { CARS } from '../game/catalog';
import type { CarId } from '../game/types';
import { CarPreviewSvg } from './CarPreviewSvg';

interface GarageModalProps {
  selectedCarId: CarId;
  onSelectCar: (id: CarId) => void;
  onClose: () => void;
}

export function GarageModal({ selectedCarId, onSelectCar, onClose }: GarageModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/88"
      role="dialog"
      aria-modal="true"
      aria-labelledby="garage-title"
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#111827] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 id="garage-title" className="font-display text-xl sm:text-2xl font-bold text-white">
              Vehicle Garage
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              All 6 Indian &amp; luxury vehicles are 100% free and unlocked from the start
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garage"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cars Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CARS.map((car) => {
            const isSelected = car.id === selectedCarId;
            return (
              <div
                key={car.id}
                className={`flex flex-col justify-between p-4 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-slate-900 border-amber-400'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-start gap-4">
                    <div className="shrink-0 w-16 h-24 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center">
                      <CarPreviewSvg car={car} className="w-12 h-20" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-emerald-400">
                        {car.category} · Free Unlocked
                      </div>
                      <h3 className="font-display text-lg font-bold text-white leading-snug mt-0.5">
                        {car.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {car.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="mt-4 space-y-2">
                    <StatRow label="Speed" value={car.stats.speed} barColor="bg-amber-400" />
                    <StatRow label="Braking" value={car.stats.braking} barColor="bg-sky-400" />
                    <StatRow label="Handling" value={car.stats.handling} barColor="bg-emerald-400" />
                    <StatRow label="Suspension" value={car.stats.suspension} barColor="bg-orange-400" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectCar(car.id);
                    onClose();
                  }}
                  className={`mt-4 w-full py-2.5 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                  }`}
                >
                  {isSelected && <Check className="w-4 h-4" />}
                  <span>{isSelected ? 'Selected Vehicle' : `Select ${car.name}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value, barColor }: { label: string; value: number; barColor: string }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-20 text-slate-400 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full ${barColor} rounded-full`} style={{ width: `${value}%` }} />
      </div>
      <span className="w-8 text-right font-mono-tabular text-slate-200">{value}</span>
    </div>
  );
}
