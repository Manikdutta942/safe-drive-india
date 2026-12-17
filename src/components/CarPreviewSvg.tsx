import type { CarSpec } from '../game/types';

interface CarPreviewSvgProps {
  car: CarSpec;
  className?: string;
}

export function CarPreviewSvg({ car, className = 'w-14 h-24' }: CarPreviewSvgProps) {
  return (
    <svg
      viewBox="0 0 64 108"
      className={className}
      aria-hidden="true"
    >
      {/* Drop shadow */}
      <rect x="13" y="12" width="42" height="90" rx="12" fill="rgba(0,0,0,0.45)" />

      {/* Main Body */}
      <rect
        x="11"
        y="9"
        width="42"
        height="88"
        rx="12"
        fill={car.color}
        stroke="#0F172A"
        strokeWidth="2"
      />

      {/* Hood accent */}
      <rect x="17" y="14" width="30" height="14" rx="4" fill="rgba(0,0,0,0.08)" />

      {/* Front Windshield */}
      <rect x="16" y="28" width="32" height="16" rx="4" fill="#0F172A" />

      {/* Rear Window */}
      <rect x="18" y="74" width="28" height="11" rx="3" fill="#0F172A" />

      {/* Roof */}
      <rect x="17" y="42" width="30" height="33" rx="5" fill={car.roofColor} />

      {/* Car-specific iconic motifs */}
      {car.id === 'kolkata-taxi' && (
        <>
          <rect x="16" y="52" width="32" height="12" fill="#111827" />
          <rect x="24" y="45" width="16" height="6" rx="2" fill="#FEF08A" />
        </>
      )}

      {car.id === 'desi-offroader' && (
        <>
          <rect x="22" y="93" width="20" height="7" rx="2" fill="#09090B" />
          <rect x="18" y="41" width="28" height="4" rx="1" fill="#F59E0B" />
        </>
      )}

      {car.id === 'hyper-supercar' && (
        <>
          <rect x="28" y="11" width="3" height="82" fill="#FEF2F2" />
          <rect x="33" y="11" width="3" height="82" fill="#FEF2F2" />
          <rect x="10" y="90" width="44" height="6" rx="2" fill="#18181B" />
        </>
      )}

      {car.id === 'desi-suv' && (
        <>
          <rect x="18" y="44" width="2.5" height="30" fill="#93C5FD" />
          <rect x="43.5" y="44" width="2.5" height="30" fill="#93C5FD" />
        </>
      )}

      {car.id === 'luxury-sedan' && (
        <rect x="21" y="46" width="22" height="14" rx="3" fill="#1E293B" />
      )}

      {/* Headlights */}
      <rect x="15" y="10" width="9" height="4" rx="1" fill="#FEF08A" />
      <rect x="40" y="10" width="9" height="4" rx="1" fill="#FEF08A" />

      {/* Brake lights */}
      <rect x="15" y="92" width="9" height="4" rx="1" fill="#EF4444" />
      <rect x="40" y="92" width="9" height="4" rx="1" fill="#EF4444" />
    </svg>
  );
}
