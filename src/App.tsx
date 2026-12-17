import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DrivingHud,
  type HudLiveRefs,
  type HudSnapshot,
  type TouchInputHandlers,
} from './components/DrivingHud';
import { ApkModeModal } from './components/ApkModeModal';
import { GarageModal } from './components/GarageModal';
import { IndiaMapModal } from './components/IndiaMapModal';
import { AwarenessModal, PauseModal, ReportCardModal } from './components/Overlays';
import { TitleScreen } from './components/TitleScreen';
import { ProceduralAudioEngine } from './game/audio';
import { getCarById, getLocationById } from './game/catalog';
import { RoadCanvasRenderer } from './game/renderer';
import {
  buildReportCard,
  createSimulationState,
  stepSimulation,
} from './game/simulation';
import type {
  AwarenessTip,
  CarId,
  GameScreenState,
  InputState,
  LocationId,
  ReportCardSummary,
  SimulationState,
} from './game/types';

const BADGE_STORAGE_KEY = 'safe_drive_india_5star_count';

function readBadgeCount(): number {
  try {
    const raw = window.localStorage.getItem(BADGE_STORAGE_KEY);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function makeHudSnapshot(sim: SimulationState): HudSnapshot {
  return {
    speedKmh: sim.speedKmh,
    safetyScore: sim.safetyScore,
    distanceKm: sim.distanceKm,
    targetDistanceKm: sim.location.targetDistanceKm,
    headlightsOn: sim.headlightsOn,
    requiresHeadlights: sim.location.requiresHeadlights,
    locationName: sim.location.name,
    carName: sim.car.name,
    activeZone: sim.activeZone,
    activeSignalState: sim.activeSignalState,
    tasks: sim.tasks.map((t) => ({ ...t })),
  };
}

export default function App() {
  const [selectedCarId, setSelectedCarId] = useState<CarId>('desi-hatch');
  const [selectedLocationId, setSelectedLocationId] = useState<LocationId>('kolkata');
  const [screenState, setScreenState] = useState<GameScreenState>('title');
  const [showGarage, setShowGarage] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showApkMode, setShowApkMode] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [bestFiveStarCount, setBestFiveStarCount] = useState<number>(() => readBadgeCount());
  const [awarenessTip, setAwarenessTip] = useState<AwarenessTip | null>(null);
  const [reportCard, setReportCard] = useState<ReportCardSummary | null>(null);

  const selectedCar = getCarById(selectedCarId);
  const selectedLocation = getLocationById(selectedLocationId);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeHudSnapshot(createSimulationState(selectedCar, selectedLocation))
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimulationState>(createSimulationState(selectedCar, selectedLocation));
  const rendererRef = useRef<RoadCanvasRenderer>(new RoadCanvasRenderer());
  const audioRef = useRef<ProceduralAudioEngine>(new ProceduralAudioEngine());
  const screenStateRef = useRef<GameScreenState>(screenState);
  const modalOpenRef = useRef<boolean>(false);

  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchHoldRef = useRef({ left: false, right: false, up: false, down: false });
  const hornQueuedRef = useRef(false);
  const headlightsQueuedRef = useRef(false);
  const speedElRef = useRef<HTMLSpanElement | null>(null);
  const distanceTextElRef = useRef<HTMLSpanElement | null>(null);
  const distanceBarElRef = useRef<HTMLDivElement | null>(null);
  const lastDiscreteHudKeyRef = useRef<string>('');

  const liveHudRefs: HudLiveRefs = {
    speedEl: speedElRef,
    distanceTextEl: distanceTextElRef,
    distanceBarEl: distanceBarElRef,
  };

  screenStateRef.current = screenState;
  modalOpenRef.current = showGarage || showMap || showApkMode;

  // Sync body[data-state] for observability & state hygiene
  useEffect(() => {
    const bodyState =
      screenState === 'awareness' ? 'paused' : screenState;
    document.body.dataset.state = bodyState;
  }, [screenState]);

  const clearInputs = useCallback(() => {
    heldKeysRef.current.clear();
    touchHoldRef.current = { left: false, right: false, up: false, down: false };
    hornQueuedRef.current = false;
    headlightsQueuedRef.current = false;
  }, []);

  const startDrive = useCallback(
    (carIdOverride?: CarId, locIdOverride?: LocationId, fromUserGesture = true) => {
      const car = getCarById(carIdOverride ?? selectedCarId);
      const loc = getLocationById(locIdOverride ?? selectedLocationId);

      if (fromUserGesture) {
        audioRef.current.unlock();
      }
      clearInputs();

      const freshSim = createSimulationState(car, loc);
      simRef.current = freshSim;
      screenStateRef.current = 'playing';
      setAwarenessTip(null);
      setReportCard(null);
      setShowGarage(false);
      setShowMap(false);
      setHud(makeHudSnapshot(freshSim));
      setScreenState('playing');
      document.body.dataset.state = 'playing';

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [clearInputs, selectedCarId, selectedLocationId]
  );

  const handleToggleMute = useCallback(() => {
    audioRef.current.unlock();
    setIsMuted((prev) => {
      const next = !prev;
      audioRef.current.setMuted(next);
      return next;
    });
  }, []);

  const handlePause = useCallback(() => {
    if (screenStateRef.current === 'playing') {
      audioRef.current.silenceEngine();
      clearInputs();
      setScreenState('paused');
    } else if (screenStateRef.current === 'paused') {
      audioRef.current.unlock();
      clearInputs();
      setScreenState('playing');
    }
  }, [clearInputs]);

  const handleDismissAwareness = useCallback(() => {
    if (!simRef.current) return;
    simRef.current.pendingAwareness = null;
    clearInputs();
    setAwarenessTip(null);
    setScreenState('playing');
  }, [clearInputs]);

  const handleBackToMenu = useCallback(() => {
    audioRef.current.silenceEngine();
    clearInputs();
    const previewSim = createSimulationState(
      getCarById(selectedCarId),
      getLocationById(selectedLocationId)
    );
    previewSim.headlightsOn = true;
    simRef.current = previewSim;
    setAwarenessTip(null);
    setReportCard(null);
    setScreenState('title');
  }, [clearInputs, selectedCarId, selectedLocationId]);

  // Keep title background road preview synced when switching car or city
  const updateTitlePreview = useCallback((carId: CarId, locId: LocationId) => {
    if (screenStateRef.current === 'title') {
      const previewSim = createSimulationState(getCarById(carId), getLocationById(locId));
      previewSim.headlightsOn = true;
      simRef.current = previewSim;
    }
  }, []);

  // ?autostart=1 support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startDrive(undefined, undefined, false);
    } else {
      simRef.current.headlightsOn = true;
    }
  }, [startDrive]);

  // Keyboard Listeners + Blur/Visibility key release
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (screenStateRef.current === 'title') {
        if (!modalOpenRef.current && (code === 'Enter' || code === 'Space') && !e.repeat) {
          startDrive();
        }
        return;
      }

      if (screenStateRef.current === 'awareness') {
        if ((code === 'Enter' || code === 'Space') && !e.repeat) {
          handleDismissAwareness();
        }
        return;
      }

      if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
        if (screenStateRef.current === 'playing' || screenStateRef.current === 'paused') {
          handlePause();
        }
        return;
      }

      if (code === 'KeyM' && !e.repeat) {
        handleToggleMute();
        return;
      }

      if (screenStateRef.current !== 'playing') return;

      heldKeysRef.current.add(code);

      if (code === 'Space' && !e.repeat) {
        audioRef.current.unlock();
        hornQueuedRef.current = true;
      }
      if (code === 'KeyH' && !e.repeat) {
        headlightsQueuedRef.current = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onFocusLoss = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onFocusLoss);
    document.addEventListener('visibilitychange', onFocusLoss);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onFocusLoss);
      document.removeEventListener('visibilitychange', onFocusLoss);
    };
  }, [clearInputs, handleDismissAwareness, handlePause, handleToggleMute, startDrive]);

  // Mount Canvas + 60 FPS requestAnimationFrame Loop once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const audio = audioRef.current;
    const renderer = rendererRef.current;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let lastRenderedScreen: GameScreenState | null = null;
    let lastCanvasW = canvas.width;
    let lastCanvasH = canvas.height;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current;
      const currentScreen = screenStateRef.current;
      let isBraking = false;
      let shouldRender = true;

      if (currentScreen === 'title') {
        // Gentle ambient world scroll on Title screen
        sim.worldScrollPx += 140 * rawDt;
        sim.curveOffsetPhase += 0.6 * rawDt;
        audio.updateEngine(0, false);
      } else if (currentScreen === 'playing') {
        const held = heldKeysRef.current;
        const touch = touchHoldRef.current;
        const input: InputState = {
          up: held.has('ArrowUp') || held.has('KeyW') || touch.up,
          down: held.has('ArrowDown') || held.has('KeyS') || touch.down,
          left: held.has('ArrowLeft') || held.has('KeyA') || touch.left,
          right: held.has('ArrowRight') || held.has('KeyD') || touch.right,
          hornJustPressed: hornQueuedRef.current,
          headlightsJustToggled: headlightsQueuedRef.current,
        };
        hornQueuedRef.current = false;
        headlightsQueuedRef.current = false;
        isBraking = input.down;

        stepSimulation(sim, input, rawDt);

        if (sim.soundEvents.length > 0) {
          audio.playEvents(sim.soundEvents);
        }
        audio.updateEngine(sim.speedKmh, !sim.pendingAwareness && !sim.finished);

        if (sim.pendingAwareness) {
          clearInputs();
          setAwarenessTip({ ...sim.pendingAwareness });
          setHud(makeHudSnapshot(sim));
          setScreenState('awareness');
        } else if (sim.finished) {
          audio.silenceEngine();
          clearInputs();
          const summary = buildReportCard(sim);
          if (summary.fiveStarBadge) {
            setBestFiveStarCount((prev) => {
              const next = prev + 1;
              try {
                window.localStorage.setItem(BADGE_STORAGE_KEY, String(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
          setHud(makeHudSnapshot(sim));
          setReportCard(summary);
          setScreenState('gameover');
        } else {
          // Mutate high-frequency speed & distance DOM elements directly (0 React re-renders)
          if (speedElRef.current) {
            speedElRef.current.textContent = String(Math.round(sim.speedKmh));
          }
          if (distanceTextElRef.current) {
            distanceTextElRef.current.textContent = `${sim.distanceKm.toFixed(2)} / ${sim.location.targetDistanceKm.toFixed(1)} km`;
          }
          if (distanceBarElRef.current) {
            const pct = Math.max(
              0,
              Math.min(100, (sim.distanceKm / Math.max(0.1, sim.location.targetDistanceKm)) * 100)
            );
            distanceBarElRef.current.style.width = `${pct.toFixed(1)}%`;
          }

          // Only trigger React HUD state update when discrete state changes
          const discreteKey = `${Math.round(sim.safetyScore)}|${sim.headlightsOn}|${sim.activeZone}|${sim.activeSignalState}|${sim.tasks
            .map((t) => `${t.current}:${t.completed}:${t.failed}`)
            .join(',')}`;
          hudSyncAccum += rawDt;
          if (discreteKey !== lastDiscreteHudKeyRef.current && hudSyncAccum >= 0.1) {
            hudSyncAccum = 0;
            lastDiscreteHudKeyRef.current = discreteKey;
            setHud(makeHudSnapshot(sim));
          }
        }
      } else {
        audio.updateEngine(0, false);
        // Frozen state (paused / awareness / gameover): only render once on transition or resize
        shouldRender =
          lastRenderedScreen !== currentScreen ||
          lastCanvasW !== canvas.width ||
          lastCanvasH !== canvas.height;
      }

      if (shouldRender) {
        lastRenderedScreen = currentScreen;
        lastCanvasW = canvas.width;
        lastCanvasH = canvas.height;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewW = canvas.width / dpr;
        const viewH = canvas.height / dpr;

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderer.render(ctx, sim, viewW, viewH, isBraking, rawDt);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      audio.dispose();
    };
  }, [clearInputs]);

  const touchHandlers: TouchInputHandlers = {
    onSteerLeft: (pressed) => {
      touchHoldRef.current.left = pressed;
    },
    onSteerRight: (pressed) => {
      touchHoldRef.current.right = pressed;
    },
    onGas: (pressed) => {
      touchHoldRef.current.up = pressed;
    },
    onBrake: (pressed) => {
      touchHoldRef.current.down = pressed;
    },
    onHorn: () => {
      audioRef.current.unlock();
      hornQueuedRef.current = true;
    },
    onToggleHeadlights: () => {
      headlightsQueuedRef.current = true;
    },
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0B0F17]">
      {/* Dedicated Full-Viewport Game Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full"
        aria-label="Safe Drive India 2D road simulation canvas"
      />

      {/* Title Screen */}
      {screenState === 'title' && (
        <TitleScreen
          selectedCar={selectedCar}
          selectedLocation={selectedLocation}
          bestFiveStarCount={bestFiveStarCount}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onStartDrive={() => startDrive()}
          onOpenGarage={() => setShowGarage(true)}
          onOpenMap={() => setShowMap(true)}
          onOpenApkMode={() => setShowApkMode(true)}
        />
      )}

      {/* Live Driving HUD */}
      {(screenState === 'playing' || screenState === 'paused' || screenState === 'awareness') && (
        <DrivingHud
          hud={hud}
          liveRefs={liveHudRefs}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          touch={touchHandlers}
        />
      )}

      {/* Garage Modal */}
      {showGarage && (
        <GarageModal
          selectedCarId={selectedCarId}
          onSelectCar={(id) => {
            setSelectedCarId(id);
            updateTitlePreview(id, selectedLocationId);
          }}
          onClose={() => setShowGarage(false)}
        />
      )}

      {/* Interactive India Route Map Modal */}
      {showMap && (
        <IndiaMapModal
          selectedLocationId={selectedLocationId}
          onSelectLocation={(id) => {
            setSelectedLocationId(id);
            updateTitlePreview(selectedCarId, id);
          }}
          onStartDrive={() => startDrive()}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* Android App & APK Mode Modal */}
      {showApkMode && <ApkModeModal onClose={() => setShowApkMode(false)} />}

      {/* Instant Road Safety Awareness Pop-up */}
      {screenState === 'awareness' && awarenessTip && (
        <AwarenessModal tip={awarenessTip} onDismiss={handleDismissAwareness} />
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && (
        <PauseModal
          locationName={selectedLocation.name}
          carName={selectedCar.name}
          onResume={handlePause}
          onRestart={() => startDrive()}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* End-of-Trip Driver Report Card */}
      {screenState === 'gameover' && reportCard && (
        <ReportCardModal
          report={reportCard}
          onDriveAgain={() => startDrive()}
          onChangeCar={() => {
            handleBackToMenu();
            setShowGarage(true);
          }}
          onChangeCity={() => {
            handleBackToMenu();
            setShowMap(true);
          }}
        />
      )}
    </main>
  );
}
