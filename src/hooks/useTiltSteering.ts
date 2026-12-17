import { useCallback, useEffect, useRef, useState } from 'react';
import type { SteeringMode } from '../game/types';

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

interface UseTiltSteeringOptions {
  active: boolean;
  steeringMode: SteeringMode;
}

export function useTiltSteering({ active, steeringMode }: UseTiltSteeringOptions) {
  const [tiltSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
  );
  const [permissionRequired, setPermissionRequired] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    return typeof ctor?.requestPermission === 'function';
  });
  const [permissionGranted, setPermissionGranted] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    return typeof ctor?.requestPermission !== 'function';
  });
  const [calibrated, setCalibrated] = useState<boolean>(false);

  const analogSteerRef = useRef<number>(0);
  const rawGammaRef = useRef<number>(0);
  const calibrationOffsetRef = useRef<number>(0);

  useEffect(() => {
    if (!active || steeringMode !== 'tilt' || !tiltSupported || !permissionGranted) {
      analogSteerRef.current = 0;
      return;
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma !== 'number') return;
      rawGammaRef.current = e.gamma;
      const delta = e.gamma - calibrationOffsetRef.current;
      const deadzoneDeg = 3;
      const maxDeg = 25;

      if (Math.abs(delta) <= deadzoneDeg) {
        analogSteerRef.current = 0;
      } else {
        const sign = delta > 0 ? 1 : -1;
        const mag = Math.min(1, (Math.abs(delta) - deadzoneDeg) / (maxDeg - deadzoneDeg));
        analogSteerRef.current = sign * mag;
      }
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      analogSteerRef.current = 0;
    };
  }, [active, steeringMode, tiltSupported, permissionGranted]);

  const calibrateAndEnableTilt = useCallback(async () => {
    if (!tiltSupported) return false;

    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof ctor?.requestPermission === 'function') {
      try {
        const result = await ctor.requestPermission();
        const granted = result === 'granted';
        setPermissionGranted(granted);
        setPermissionRequired(!granted);
        if (!granted) return false;
      } catch {
        return false;
      }
    } else {
      setPermissionGranted(true);
      setPermissionRequired(false);
    }

    calibrationOffsetRef.current = rawGammaRef.current;
    analogSteerRef.current = 0;
    setCalibrated(true);
    return true;
  }, [tiltSupported]);

  return {
    tiltSupported,
    permissionRequired,
    permissionGranted,
    calibrated,
    analogSteerRef,
    calibrateAndEnableTilt,
  };
}
