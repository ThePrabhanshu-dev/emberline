import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  ArrowRightIcon,
  HelpIcon,
  LogoMark,
  SoundOffIcon,
  SoundOnIcon,
} from './components/Icons';
import { MapScreen } from './components/MapScreen';
import { MenuScreen } from './components/MenuScreen';
import {
  BriefingOverlay,
  Countdown,
  HowToModal,
  PauseModal,
  ResultModal,
} from './components/Modals';
import { GameEngine } from './game/engine';
import { LEVELS, TOTAL_LEVELS, getLevel, getNextLevel } from './game/levels';
import type { ResultSummary, SaveData } from './game/types';
import {
  getBrowserStorage,
  loadSave,
  nextUnlockedLevel,
  recordResult,
  writeSave,
} from './lib/save';

type Screen = 'menu' | 'map' | 'playing' | 'result';

interface ResultState {
  levelId: number;
  summary: ResultSummary;
  newBest: boolean;
  firstClear: boolean;
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() =>
    loadSave(getBrowserStorage(), TOTAL_LEVELS),
  );
  const [soundOn, setSoundOn] = useState<boolean>(() => save.soundOn);
  const [screen, setScreen] = useState<Screen>('menu');
  const [selectedId, setSelectedId] = useState<number>(
    () => nextUnlockedLevel(save, LEVELS).id,
  );
  const [currentLevelId, setCurrentLevelId] = useState<number>(1);
  const [briefing, setBriefing] = useState(false);
  const [countdown, setCountdown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [howto, setHowto] = useState(false);
  const [result, setResult] = useState<ResultState | null>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;
  const currentLevelRef = useRef(currentLevelId);
  currentLevelRef.current = currentLevelId;

  const currentLevel = getLevel(currentLevelId);
  const selectedLevel = getLevel(selectedId);
  const nextLevel = nextUnlockedLevel(save, LEVELS);

  // ------------------------------------------------------------- persistence

  const commitSave = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSave(next);
    writeSave(next, getBrowserStorage());
  }, []);

  const toggleSound = useCallback(() => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    setSoundOn(next);
    const updated = { ...saveRef.current, soundOn: next };
    saveRef.current = updated;
    setSave(updated);
    writeSave(updated, getBrowserStorage());
    const game = engineRef.current;
    if (game) {
      game.setSoundOn(next);
      if (next) game.playUiSound('ui');
    }
  }, []);

  // ------------------------------------------------------------------ engine

  const handleFinished = useCallback(
    (levelId: number, summary: ResultSummary) => {
      let newBest = false;
      let firstClear = false;
      if (summary.won) {
        const record = recordResult(saveRef.current, levelId, summary, TOTAL_LEVELS);
        newBest = record.newBest;
        firstClear = record.firstClear;
        commitSave(record.save);
      }
      setPaused(false);
      setBriefing(false);
      setCountdown(false);
      setSelectedId(levelId);
      setResult({ levelId, summary, newBest, firstClear });
      setScreen('result');
    },
    [commitSave],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let game: GameEngine;
    try {
      game = new GameEngine(canvas);
    } catch (error) {
      console.error('EMBERLINE could not start the canvas renderer.', error);
      setFatal('This browser could not start the game canvas. Try a newer version of Chrome, Edge, Firefox or Safari.');
      return;
    }
    engineRef.current = game;
    game.setSoundOn(soundOnRef.current);
    game.showAttract(LEVELS[0].theme, 'menu');
    setEngine(game);
    // Dev-only inspection seam used by the browser smoke test; stripped from builds.
    if (import.meta.env.DEV) {
      (window as unknown as { __emberline?: GameEngine }).__emberline = game;
    }

    const onVisibility = (): void => {
      if (!document.hidden) return;
      const active = engineRef.current;
      if (active && active.isFlightStarted() && active.pause()) {
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      game.onHud = null;
      game.onFinished = null;
      if (import.meta.env.DEV) {
        const devWindow = window as unknown as { __emberline?: GameEngine };
        if (devWindow.__emberline === game) delete devWindow.__emberline;
      }
      if (engineRef.current === game) engineRef.current = null;
      game.destroy();
      setEngine(null);
    };
  }, []);

  useEffect(() => {
    if (!engine) return;
    engine.onFinished = handleFinished;
    return () => {
      if (engine.onFinished === handleFinished) engine.onFinished = null;
    };
  }, [engine, handleFinished]);

  // The persistent canvas shows the attract scene behind menu and map screens.
  useEffect(() => {
    if (!engine) return;
    if (screen === 'menu') engine.showAttract(LEVELS[0].theme, 'menu');
    else if (screen === 'map') engine.showAttract(selectedLevel.theme, 'map');
  }, [engine, screen, selectedLevel]);

  // ----------------------------------------------------------------- actions

  const openHowTo = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    setHowto(true);
  }, []);

  const closeHowTo = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    setHowto(false);
  }, []);

  const goMenu = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    setHowto(false);
    setScreen('menu');
  }, []);

  const openMap = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    const next = nextUnlockedLevel(saveRef.current, LEVELS);
    setSelectedId(next.id);
    setScreen('map');
  }, []);

  const selectLevel = useCallback((levelId: number) => {
    engineRef.current?.playUiSound('ui');
    setSelectedId(levelId);
  }, []);

  const launchLevel = useCallback((levelId: number, showBriefing: boolean) => {
    const game = engineRef.current;
    if (!game) return;
    const level = getLevel(levelId);
    game.playUiSound('ui');
    currentLevelRef.current = levelId;
    setCurrentLevelId(levelId);
    setResult(null);
    setPaused(false);
    setBriefing(showBriefing);
    setCountdown(!showBriefing);
    setScreen('playing');
    game.startLevel(level);
  }, []);

  const ignite = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    setBriefing(false);
    setCountdown(true);
  }, []);

  const handleCountdownGo = useCallback(() => {
    engineRef.current?.beginFlight();
  }, []);

  const handleCountdownDone = useCallback(() => {
    setCountdown(false);
  }, []);

  const pauseGame = useCallback(() => {
    const game = engineRef.current;
    if (!game || !game.isFlightStarted()) return;
    if (game.pause()) {
      game.playUiSound('ui');
      setPaused(true);
    }
  }, []);

  const resumeGame = useCallback(() => {
    const game = engineRef.current;
    if (!game) return;
    game.resume();
    game.playUiSound('ui');
    setPaused(false);
  }, []);

  const leaveToMap = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    setPaused(false);
    setBriefing(false);
    setCountdown(false);
    setSelectedId(currentLevelRef.current);
    setScreen('map');
  }, []);

  const restartRoute = useCallback(() => {
    setPaused(false);
    launchLevel(currentLevelRef.current, false);
  }, [launchLevel]);

  const handleNextRoute = useCallback(() => {
    if (!result) return;
    const next = getNextLevel(result.levelId);
    if (next && saveRef.current.unlocked >= next.id) {
      launchLevel(next.id, true);
    } else {
      setSelectedId(Math.min(TOTAL_LEVELS, result.levelId + 1));
      setScreen('map');
    }
  }, [launchLevel, result]);

  const handleReplay = useCallback(() => {
    if (!result) return;
    launchLevel(result.levelId, false);
  }, [launchLevel, result]);

  const handleResultMap = useCallback(() => {
    engineRef.current?.playUiSound('ui');
    if (!result) return;
    const next = result.summary.won ? getNextLevel(result.levelId) : null;
    const target = next ? next.id : result.levelId;
    setResult(null);
    setSelectedId(target);
    setScreen('map');
  }, [result]);

  // ------------------------------------------------------------- keyboard

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const key = event.key;

      if (howto) {
        if (key === 'Escape') {
          event.preventDefault();
          closeHowTo();
        }
        return;
      }

      if (screen === 'map' && key === 'Escape') {
        event.preventDefault();
        goMenu();
        return;
      }

      if (screen !== 'playing') return;
      const game = engineRef.current;
      if (!game) return;

      if (briefing) {
        if (key === 'Escape') {
          event.preventDefault();
          leaveToMap();
        }
        return;
      }

      if (paused) {
        if (key === 'Escape' || key === 'p' || key === 'P') {
          event.preventDefault();
          if (!event.repeat) resumeGame();
        }
        return;
      }

      if (countdown) return;

      switch (key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          event.preventDefault();
          if (!event.repeat) game.shift(-1);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          event.preventDefault();
          if (!event.repeat) game.shift(1);
          break;
        case ' ':
        case 'Spacebar':
          event.preventDefault();
          if (!event.repeat) game.pulse();
          break;
        case 'Escape':
        case 'p':
        case 'P':
          event.preventDefault();
          if (!event.repeat) pauseGame();
          break;
        case 'm':
        case 'M':
          event.preventDefault();
          if (!event.repeat) toggleSound();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    briefing,
    closeHowTo,
    countdown,
    goMenu,
    howto,
    leaveToMap,
    pauseGame,
    paused,
    resumeGame,
    screen,
    toggleSound,
  ]);

  // ---------------------------------------------------------------- render

  const showTopbar = screen === 'menu' || screen === 'map';
  const resultLevel = result ? getLevel(result.levelId) : null;
  const resultNext = result ? getNextLevel(result.levelId) : null;
  const resultBest = result ? (save.best[result.levelId]?.score ?? null) : null;

  return (
    <div className="app" data-screen={screen}>
      <canvas ref={canvasRef} className="stage-canvas" aria-hidden="true" />
      <div className="app-grain" aria-hidden="true" />

      {showTopbar && (
        <header className="topbar">
          <button type="button" className="brand" onClick={goMenu} aria-label="Emberline home">
            <LogoMark className="brand-mark" />
            <span className="brand-name">Emberline</span>
          </button>
          <div className="topbar-actions">
            {screen === 'map' && (
              <button type="button" className="topbar-link" onClick={openHowTo}>
                <HelpIcon />
                <span>How to play</span>
              </button>
            )}
            <button
              type="button"
              className="icon-btn topbar-sound"
              onClick={toggleSound}
              aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}
              aria-pressed={!soundOn}
            >
              {soundOn ? <SoundOnIcon /> : <SoundOffIcon />}
            </button>
          </div>
        </header>
      )}

      {screen === 'menu' && (
        <div className="screen-wrap" key="menu">
          <MenuScreen save={save} nextLevel={nextLevel} onStart={openMap} onHowTo={openHowTo} />
        </div>
      )}

      {screen === 'map' && (
        <div className="screen-wrap" key="map">
          <MapScreen
            save={save}
            selectedId={selectedId}
            onSelect={selectLevel}
            onBack={goMenu}
            onLaunch={(levelId) => launchLevel(levelId, true)}
          />
        </div>
      )}

      {screen === 'playing' && engine && (
        <>
          <GameHud
            engine={engine}
            level={currentLevel}
            briefing={briefing}
            countdown={countdown}
            paused={paused}
            soundOn={soundOn}
            onPause={pauseGame}
            onToggleSound={toggleSound}
          />
          {briefing && (
            <BriefingOverlay
              level={currentLevel}
              soundOn={soundOn}
              onIgnite={ignite}
              onBack={leaveToMap}
              onToggleSound={toggleSound}
            />
          )}
          {countdown && !briefing && (
            <Countdown onGo={handleCountdownGo} onDone={handleCountdownDone} />
          )}
          {paused && !briefing && !countdown && (
            <PauseModal
              level={currentLevel}
              soundOn={soundOn}
              onResume={resumeGame}
              onRestart={restartRoute}
              onLeave={leaveToMap}
              onToggleSound={toggleSound}
            />
          )}
        </>
      )}

      {screen === 'result' && result && resultLevel && (
        <ResultModal
          level={resultLevel}
          summary={result.summary}
          nextLevel={resultNext}
          bestScore={resultBest}
          newBest={result.newBest}
          firstClear={result.firstClear}
          onNext={handleNextRoute}
          onReplay={handleReplay}
          onMap={handleResultMap}
        />
      )}

      {howto && <HowToModal onClose={closeHowTo} />}

      {fatal && (
        <div className="fatal-screen" role="alert">
          <LogoMark className="fatal-mark" />
          <h1>The ember could not ignite.</h1>
          <p>{fatal}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Try again
            <ArrowRightIcon />
          </button>
        </div>
      )}
    </div>
  );
}
