import { useCallback, useEffect, useRef, useState } from 'react';
import { ApkModeModal } from './components/ApkModeModal';
import {
  DrivingHud,
  formatTimer,
  type HudLiveRefs,
  type HudSnapshot,
  type TouchInputHandlers,
} from './components/DrivingHud';
import { GarageModal } from './components/GarageModal';
import { IndiaMapModal } from './components/IndiaMapModal';
import {
  AwarenessModal,
  PauseModal,
  ReportCardModal,
  SeatbeltModal,
  SteeringSettingsModal,
} from './components/Overlays';
import { TitleScreen } from './components/TitleScreen';
import { ProceduralAudioEngine } from './game/audio';
import { MISSIONS, getCarById, getMissionById } from './game/catalog';
import { RoadCanvasRenderer } from './game/renderer';
import {
  OVERSPEED_GRACE_SEC,
  buildReportCard,
  computeProjectedStars,
  createSimulationState,
  stepSimulation,
} from './game/simulation';
import type {
  AwarenessTip,
  CarId,
  GameScreenState,
  InputState,
  MissionId,
  ReportCardSummary,
  SimulationState,
  SteeringMode,
} from './game/types';
import { useTiltSteering } from './hooks/useTiltSteering';

const BADGE_STORAGE_KEY = 'safe_drive_india_5star_count';
const MISSION_UNLOCK_KEY = 'safe_drive_india_unlocked_mission';
const STEERING_MODE_KEY = 'safe_drive_india_steering_mode';

function readBadgeCount(): number {
  try {
    const raw = window.localStorage.getItem(BADGE_STORAGE_KEY);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function readUnlockedMissionNumber(): number {
  try {
    const raw = window.localStorage.getItem(MISSION_UNLOCK_KEY);
    const val = raw ? parseInt(raw, 10) : 1;
    if (val >= 1 && val <= 4) return val;
    return 1;
  } catch {
    return 1;
  }
}

function readSteeringMode(): SteeringMode {
  try {
    const raw = window.localStorage.getItem(STEERING_MODE_KEY);
    return raw === 'tilt' ? 'tilt' : 'buttons';
  } catch {
    return 'buttons';
  }
}

function makeHudSnapshot(sim: SimulationState): HudSnapshot {
  const ambulanceApproaching = sim.entities.some(
    (e) => e.kind === 'ambulance' && !e.giveWayAwarded && e.y > -80 && e.y < 860
  );
  return {
    speedKmh: sim.speedKmh,
    activeSpeedLimitKmh: sim.activeSpeedLimitKmh,
    isOverspeeding: sim.isOverspeeding,
    overspeedGraceRemainingSec: Math.max(0, OVERSPEED_GRACE_SEC - sim.overspeedGraceTimer),
    safetyScore: sim.safetyScore,
    projectedStars: computeProjectedStars(sim.safetyScore),
    distanceKm: sim.distanceKm,
    targetDistanceKm: sim.mission.targetDistanceKm,
    timeRemainingSec: sim.timeRemainingSec,
    headlightsOn: sim.headlightsOn,
    requiresHeadlights: sim.mission.requiresHeadlights,
    indicatorSide: sim.indicatorSide,
    ambulanceApproaching,
    missionNumber: sim.mission.number,
    missionName: sim.mission.name,
    carName: sim.car.name,
    activeZone: sim.activeZone,
    activeSignalState: sim.activeSignalState,
    tasks: sim.tasks.map((t) => ({ ...t })),
  };
}

export default function App() {
  const [selectedCarId, setSelectedCarId] = useState<CarId>('desi-hatch');
  const [selectedMissionId, setSelectedMissionId] = useState<MissionId>('mission-1');
  const [unlockedMissionNumber, setUnlockedMissionNumber] = useState<number>(() =>
    readUnlockedMissionNumber()
  );
  const [steeringMode, setSteeringMode] = useState<SteeringMode>(() => readSteeringMode());

  const [screenState, setScreenState] = useState<GameScreenState>('title');
  const [showGarage, setShowGarage] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showApkMode, setShowApkMode] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [bestFiveStarCount, setBestFiveStarCount] = useState<number>(() => readBadgeCount());
  const [awarenessTip, setAwarenessTip] = useState<AwarenessTip | null>(null);
  const [reportCard, setReportCard] = useState<ReportCardSummary | null>(null);

  const selectedCar = getCarById(selectedCarId);
  const selectedMission = getMissionById(selectedMissionId);

  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeHudSnapshot(createSimulationState(selectedCar, selectedMission))
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimulationState>(createSimulationState(selectedCar, selectedMission));
  const rendererRef = useRef<RoadCanvasRenderer>(new RoadCanvasRenderer());
  const audioRef = useRef<ProceduralAudioEngine>(new ProceduralAudioEngine());
  const screenStateRef = useRef<GameScreenState>(screenState);
  const modalOpenRef = useRef<boolean>(false);
  const unlockedMissionRef = useRef<number>(unlockedMissionNumber);

  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchHoldRef = useRef({ left: false, right: false, up: false, down: false });
  const hornQueuedRef = useRef(false);
  const headlightsQueuedRef = useRef(false);
  const leftIndicatorQueuedRef = useRef(false);
  const rightIndicatorQueuedRef = useRef(false);

  const speedElRef = useRef<HTMLSpanElement | null>(null);
  const distanceTextElRef = useRef<HTMLSpanElement | null>(null);
  const distanceBarElRef = useRef<HTMLDivElement | null>(null);
  const timerElRef = useRef<HTMLSpanElement | null>(null);
  const graceElRef = useRef<HTMLSpanElement | null>(null);
  const lastDiscreteHudKeyRef = useRef<string>('');

  const {
    tiltSupported,
    permissionRequired: tiltPermissionRequired,
    calibrated: tiltCalibrated,
    analogSteerRef,
    calibrateAndEnableTilt,
  } = useTiltSteering({
    active: screenState === 'playing',
    steeringMode,
  });

  const liveHudRefs: HudLiveRefs = {
    speedEl: speedElRef,
    distanceTextEl: distanceTextElRef,
    distanceBarEl: distanceBarElRef,
    timerEl: timerElRef,
    graceEl: graceElRef,
  };

  screenStateRef.current = screenState;
  unlockedMissionRef.current = unlockedMissionNumber;
  modalOpenRef.current = showGarage || showMap || showSettings || showApkMode;

  // Sync body[data-state] for clean state observability
  useEffect(() => {
    const bodyState =
      screenState === 'awareness' || screenState === 'seatbelt' ? 'paused' : screenState;
    document.body.dataset.state = bodyState;
  }, [screenState]);

  const clearInputs = useCallback(() => {
    heldKeysRef.current.clear();
    touchHoldRef.current = { left: false, right: false, up: false, down: false };
    hornQueuedRef.current = false;
    headlightsQueuedRef.current = false;
    leftIndicatorQueuedRef.current = false;
    rightIndicatorQueuedRef.current = false;
  }, []);

  const handleSelectSteeringMode = useCallback((mode: SteeringMode) => {
    setSteeringMode(mode);
    try {
      window.localStorage.setItem(STEERING_MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const startDrive = useCallback(
    (opts?: {
      carId?: CarId;
      missionId?: MissionId;
      skipSeatbelt?: boolean;
      fromUserGesture?: boolean;
    }) => {
      const car = getCarById(opts?.carId ?? selectedCarId);
      const mission = getMissionById(opts?.missionId ?? selectedMissionId);
      const skipSeatbelt = opts?.skipSeatbelt ?? false;
      const fromUserGesture = opts?.fromUserGesture ?? true;

      if (fromUserGesture) {
        audioRef.current.unlock();
      }
      clearInputs();

      const freshSim = createSimulationState(car, mission);
      simRef.current = freshSim;
      const nextScreen: GameScreenState = skipSeatbelt ? 'playing' : 'seatbelt';
      screenStateRef.current = nextScreen;
      setAwarenessTip(null);
      setReportCard(null);
      setShowGarage(false);
      setShowMap(false);
      setShowSettings(false);
      setHud(makeHudSnapshot(freshSim));
      setScreenState(nextScreen);
      document.body.dataset.state = nextScreen === 'seatbelt' ? 'paused' : 'playing';

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [clearInputs, selectedCarId, selectedMissionId]
  );

  const handleFastenSeatbelt = useCallback(() => {
    audioRef.current.unlock();
    audioRef.current.playEvents([{ type: 'seatbelt' }]);
    clearInputs();
    screenStateRef.current = 'playing';
    setScreenState('playing');
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [clearInputs]);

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
      getMissionById(selectedMissionId)
    );
    previewSim.headlightsOn = true;
    simRef.current = previewSim;
    setAwarenessTip(null);
    setReportCard(null);
    setScreenState('title');
  }, [clearInputs, selectedCarId, selectedMissionId]);

  const updateTitlePreview = useCallback((carId: CarId, missionId: MissionId) => {
    if (screenStateRef.current === 'title') {
      const previewSim = createSimulationState(getCarById(carId), getMissionById(missionId));
      previewSim.headlightsOn = true;
      simRef.current = previewSim;
    }
  }, []);

  // ?autostart=1 support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startDrive({ skipSeatbelt: true, fromUserGesture: false });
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

      if (screenStateRef.current === 'seatbelt') {
        if ((code === 'Enter' || code === 'Space') && !e.repeat) {
          handleFastenSeatbelt();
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
      if (code === 'KeyQ' && !e.repeat) {
        leftIndicatorQueuedRef.current = true;
      }
      if (code === 'KeyE' && !e.repeat) {
        rightIndicatorQueuedRef.current = true;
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
  }, [
    clearInputs,
    handleDismissAwareness,
    handleFastenSeatbelt,
    handlePause,
    handleToggleMute,
    startDrive,
  ]);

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
          tiltSteer: analogSteerRef.current,
          hornJustPressed: hornQueuedRef.current,
          headlightsJustToggled: headlightsQueuedRef.current,
          leftIndicatorToggled: leftIndicatorQueuedRef.current,
          rightIndicatorToggled: rightIndicatorQueuedRef.current,
        };
        hornQueuedRef.current = false;
        headlightsQueuedRef.current = false;
        leftIndicatorQueuedRef.current = false;
        rightIndicatorQueuedRef.current = false;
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
          const summary = buildReportCard(sim, unlockedMissionRef.current);
          if (summary.unlockedMissionNumber) {
            const nextNum = summary.unlockedMissionNumber;
            setUnlockedMissionNumber((prev) => {
              const updated = nextNum > prev ? nextNum : prev;
              try {
                window.localStorage.setItem(MISSION_UNLOCK_KEY, String(updated));
              } catch {
                // ignore
              }
              return updated;
            });
          }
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
          // Mutate high-frequency DOM elements directly (0 React re-renders)
          if (speedElRef.current) {
            speedElRef.current.textContent = String(Math.round(sim.speedKmh));
          }
          if (distanceTextElRef.current) {
            distanceTextElRef.current.textContent = `${sim.distanceKm.toFixed(2)} / ${sim.mission.targetDistanceKm.toFixed(1)} km`;
          }
          if (distanceBarElRef.current) {
            const pct = Math.max(
              0,
              Math.min(100, (sim.distanceKm / Math.max(0.1, sim.mission.targetDistanceKm)) * 100)
            );
            distanceBarElRef.current.style.width = `${pct.toFixed(1)}%`;
          }
          if (timerElRef.current) {
            timerElRef.current.textContent = formatTimer(sim.timeRemainingSec);
          }
          if (graceElRef.current && sim.isOverspeeding) {
            const rem = Math.max(0, OVERSPEED_GRACE_SEC - sim.overspeedGraceTimer);
            graceElRef.current.textContent = `${rem.toFixed(1)}s`;
          }

          const ambulanceNow = sim.entities.some(
            (e) => e.kind === 'ambulance' && !e.giveWayAwarded && e.y > -80 && e.y < 860
          );
          const discreteKey = `${Math.round(sim.safetyScore)}|${sim.headlightsOn}|${sim.isOverspeeding}|${sim.activeSpeedLimitKmh}|${sim.indicatorSide}|${ambulanceNow}|${sim.activeZone}|${sim.activeSignalState}|${sim.tasks
            .map((t) => `${t.completed}:${t.failed}`)
            .join(',')}`;

          hudSyncAccum += rawDt;
          if (discreteKey !== lastDiscreteHudKeyRef.current && hudSyncAccum >= 0.08) {
            hudSyncAccum = 0;
            lastDiscreteHudKeyRef.current = discreteKey;
            setHud(makeHudSnapshot(sim));
          }
        }
      } else {
        audio.updateEngine(0, false);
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
  }, [analogSteerRef, clearInputs]);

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
    onIndicatorLeft: () => {
      leftIndicatorQueuedRef.current = true;
    },
    onIndicatorRight: () => {
      rightIndicatorQueuedRef.current = true;
    },
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0B0F17]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full"
        aria-label="Safe Drive India 2D road simulation canvas"
      />

      {screenState === 'title' && (
        <TitleScreen
          selectedCar={selectedCar}
          selectedMission={selectedMission}
          unlockedMissionNumber={unlockedMissionNumber}
          steeringMode={steeringMode}
          bestFiveStarCount={bestFiveStarCount}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setShowSettings(true)}
          onStartDrive={() => startDrive()}
          onOpenGarage={() => setShowGarage(true)}
          onOpenMap={() => setShowMap(true)}
          onOpenApkMode={() => setShowApkMode(true)}
        />
      )}

      {(screenState === 'playing' || screenState === 'paused' || screenState === 'awareness') && (
        <DrivingHud
          hud={hud}
          liveRefs={liveHudRefs}
          steeringMode={steeringMode}
          tiltSupported={tiltSupported}
          tiltPermissionRequired={tiltPermissionRequired}
          tiltCalibrated={tiltCalibrated}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setShowSettings(true)}
          onEnableTilt={() => {
            void calibrateAndEnableTilt();
          }}
          onPause={handlePause}
          touch={touchHandlers}
        />
      )}

      {showGarage && (
        <GarageModal
          selectedCarId={selectedCarId}
          onSelectCar={(id) => {
            setSelectedCarId(id);
            updateTitlePreview(id, selectedMissionId);
          }}
          onClose={() => setShowGarage(false)}
        />
      )}

      {showMap && (
        <IndiaMapModal
          selectedMissionId={selectedMissionId}
          unlockedMissionNumber={unlockedMissionNumber}
          onSelectMission={(id) => {
            setSelectedMissionId(id);
            updateTitlePreview(selectedCarId, id);
          }}
          onStartDrive={() => startDrive()}
          onClose={() => setShowMap(false)}
        />
      )}

      {showSettings && (
        <SteeringSettingsModal
          steeringMode={steeringMode}
          tiltSupported={tiltSupported}
          tiltPermissionRequired={tiltPermissionRequired}
          tiltCalibrated={tiltCalibrated}
          onSelectMode={handleSelectSteeringMode}
          onEnableTilt={() => {
            void calibrateAndEnableTilt();
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showApkMode && <ApkModeModal onClose={() => setShowApkMode(false)} />}

      {screenState === 'seatbelt' && (
        <SeatbeltModal
          carName={selectedCar.name}
          mission={selectedMission}
          onFastenSeatbelt={handleFastenSeatbelt}
          onCancel={handleBackToMenu}
        />
      )}

      {screenState === 'awareness' && awarenessTip && (
        <AwarenessModal tip={awarenessTip} onDismiss={handleDismissAwareness} />
      )}

      {screenState === 'paused' && (
        <PauseModal
          missionName={selectedMission.name}
          carName={selectedCar.name}
          steeringMode={steeringMode}
          onOpenSettings={() => setShowSettings(true)}
          onResume={handlePause}
          onRestart={() => startDrive()}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {screenState === 'gameover' && reportCard && (
        <ReportCardModal
          report={reportCard}
          currentMissionNumber={selectedMission.number}
          onDriveAgain={() => startDrive()}
          onStartNextMission={() => {
            const nextMission = MISSIONS.find((m) => m.number === selectedMission.number + 1);
            if (nextMission) {
              setSelectedMissionId(nextMission.id);
              startDrive({ missionId: nextMission.id });
            }
          }}
          onChangeCar={() => {
            handleBackToMenu();
            setShowGarage(true);
          }}
          onChangeMission={() => {
            handleBackToMenu();
            setShowMap(true);
          }}
        />
      )}
    </main>
  );
}
