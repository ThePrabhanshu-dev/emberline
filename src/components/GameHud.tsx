import {
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { GameEngine } from '../game/engine';
import type { HudStats, LevelConfig } from '../game/types';
import { formatPercent, formatScore, padLevel } from '../lib/format';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FlameIcon,
  HeartIcon,
  PauseIcon,
  SoundOffIcon,
  SoundOnIcon,
  StarFourIcon,
} from './Icons';

interface GameHudProps {
  engine: GameEngine;
  level: LevelConfig;
  briefing: boolean;
  countdown: boolean;
  paused: boolean;
  soundOn: boolean;
  onPause: () => void;
  onToggleSound: () => void;
}

export function GameHud({
  engine,
  level,
  briefing,
  countdown,
  paused,
  soundOn,
  onPause,
  onToggleSound,
}: GameHudProps) {
  const scoreRef = useRef<HTMLElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressEmberRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const progressPctRef = useRef<HTMLSpanElement | null>(null);
  const heartsRef = useRef<HTMLDivElement | null>(null);
  const chargeRef = useRef<HTMLDivElement | null>(null);
  const flowChipRef = useRef<HTMLDivElement | null>(null);
  const flowMultRef = useRef<HTMLElement | null>(null);
  const flowCountRef = useRef<HTMLSpanElement | null>(null);
  const flowPipsRef = useRef<HTMLDivElement | null>(null);
  const pulseBtnRef = useRef<HTMLButtonElement | null>(null);
  const gestureRef = useRef<{ id: number; x: number; y: number; fired: boolean } | null>(null);

  const canPlay = !briefing && !countdown && !paused;

  useEffect(() => {
    const handler = (stats: HudStats | null): void => {
      if (!stats) return;

      if (scoreRef.current) scoreRef.current.textContent = formatScore(stats.score);

      const progress = Math.max(0, Math.min(1, stats.progress));
      if (progressFillRef.current) progressFillRef.current.style.transform = `scaleX(${progress})`;
      if (progressEmberRef.current) progressEmberRef.current.style.left = `${progress * 100}%`;
      if (progressPctRef.current) progressPctRef.current.textContent = formatPercent(progress);
      if (progressBarRef.current) {
        progressBarRef.current.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
      }

      if (heartsRef.current) {
        const hearts = heartsRef.current.children;
        for (let i = 0; i < hearts.length; i += 1) {
          hearts[i].classList.toggle('is-lost', i >= stats.hearts);
        }
        heartsRef.current.classList.toggle('is-danger', stats.hearts === 1);
        heartsRef.current.setAttribute('aria-label', `${stats.hearts} of ${stats.maxHearts} embers left`);
      }

      if (chargeRef.current) {
        const pips = chargeRef.current.children;
        for (let i = 0; i < pips.length; i += 1) {
          pips[i].classList.toggle('is-full', i < stats.charge);
        }
        chargeRef.current.setAttribute('aria-label', `${stats.charge} of ${stats.maxCharge} sparks ready`);
      }

      if (pulseBtnRef.current) {
        pulseBtnRef.current.classList.toggle('is-empty', stats.charge <= 0);
        pulseBtnRef.current.setAttribute('aria-disabled', stats.charge <= 0 ? 'true' : 'false');
      }

      if (flowChipRef.current) {
        flowChipRef.current.classList.toggle('is-visible', stats.chain > 0);
        flowChipRef.current.classList.toggle('is-hot', stats.multiplier >= 3);
        flowChipRef.current.setAttribute('aria-label', `Flow ×${stats.multiplier}`);
      }
      if (flowMultRef.current) flowMultRef.current.textContent = `×${stats.multiplier}`;
      if (flowCountRef.current) {
        flowCountRef.current.textContent =
          stats.multiplier >= 5 ? 'MAX' : `${stats.flowStep}/${stats.flowLength}`;
      }
      if (flowPipsRef.current) {
        const pips = flowPipsRef.current.children;
        for (let i = 0; i < pips.length; i += 1) {
          pips[i].classList.toggle('is-on', i < stats.flowStep);
        }
      }
    };

    engine.onHud = handler;
    engine.refreshHud();
    return () => {
      if (engine.onHud === handler) engine.onHud = null;
    };
  }, [engine]);

  const handlePress = (action: () => void) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canPlay) return;
    action();
  };

  const handleActivate = (action: () => void) => (event: ReactMouseEvent<HTMLButtonElement>) => {
    // Keyboard-generated clicks have detail === 0; pointer presses are handled on pointerdown.
    if (event.detail === 0 && canPlay) action();
  };

  const onGestureDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!canPlay || gestureRef.current) return;
    gestureRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, fired: false };
  };

  const onGestureMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.id !== event.pointerId || gesture.fired || !canPlay) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.abs(dx) >= 26 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      engine.shift(dx > 0 ? 1 : -1);
      gesture.fired = true;
    } else if (dy <= -30 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      engine.pulse();
      gesture.fired = true;
    }
  };

  const onGestureEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (gestureRef.current?.id === event.pointerId) gestureRef.current = null;
  };

  return (
    <div className={`hud${!canPlay ? ' hud--quiet' : ''}`} aria-hidden={!canPlay ? true : undefined}>
      <div
        className={`gesture-layer${canPlay ? ' is-live' : ''}`}
        onPointerDown={onGestureDown}
        onPointerMove={onGestureMove}
        onPointerUp={onGestureEnd}
        onPointerCancel={onGestureEnd}
      />

      <div className="hud-top">
        <div className="hud-cluster hud-left">
          <button
            type="button"
            className="hud-icon-btn"
            onClick={onPause}
            disabled={!canPlay}
            aria-label="Pause run"
          >
            <PauseIcon />
          </button>
          <div className="hud-route">
            <span>Route {padLevel(level.id)}</span>
            <strong>{level.name}</strong>
          </div>
        </div>

        <div className="hud-progress">
          <div className="hud-progress-head">
            <span className="hud-progress-label">
              <StarFourIcon />
              Skyheart
            </span>
            <span ref={progressPctRef}>0%</span>
          </div>
          <div
            className="progress-track"
            ref={progressBarRef}
            role="progressbar"
            aria-label="Distance to the Skyheart"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
          >
            <div className="progress-fill" ref={progressFillRef} />
            <div className="progress-ember" ref={progressEmberRef}>
              <FlameIcon />
            </div>
          </div>
        </div>

        <div className="hud-cluster hud-right">
          <div className="hearts" ref={heartsRef} role="img" aria-label="3 embers left">
            <span className="heart">
              <HeartIcon />
            </span>
            <span className="heart">
              <HeartIcon />
            </span>
            <span className="heart">
              <HeartIcon />
            </span>
          </div>
          <div className="score-box">
            <span>Score</span>
            <strong ref={scoreRef}>0</strong>
          </div>
          <button
            type="button"
            className="hud-icon-btn hud-sound"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}
            aria-pressed={!soundOn}
          >
            {soundOn ? <SoundOnIcon /> : <SoundOffIcon />}
          </button>
        </div>
      </div>

      <div className="flow-chip" ref={flowChipRef} aria-hidden="true">
        <span className="flow-kicker">Flow</span>
        <strong ref={flowMultRef}>×1</strong>
        <div className="flow-meta">
          <div className="flow-pips" ref={flowPipsRef}>
            <i />
            <i />
            <i />
            <i />
          </div>
          <span ref={flowCountRef}>0/4</span>
        </div>
      </div>

      <div className="hud-bottom">
        <div className="steer-pad" role="group" aria-label="Steer">
          <button
            type="button"
            className="ctl ctl-steer"
            onPointerDown={handlePress(() => engine.shift(-1))}
            onClick={handleActivate(() => engine.shift(-1))}
            aria-label="Steer left"
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className="ctl ctl-steer"
            onPointerDown={handlePress(() => engine.shift(1))}
            onClick={handleActivate(() => engine.shift(1))}
            aria-label="Steer right"
          >
            <ChevronRightIcon />
          </button>
          <span className="key-hint key-hint-steer">
            <kbd>A</kbd>
            <kbd>D</kbd>
            <em>steer</em>
          </span>
        </div>

        <div className="pulse-pad">
          <div className="charge-row" ref={chargeRef} role="img" aria-label="2 of 3 sparks ready">
            <i />
            <i />
            <i />
          </div>
          <button
            type="button"
            className="ctl ctl-pulse"
            ref={pulseBtnRef}
            onPointerDown={handlePress(() => engine.pulse())}
            onClick={handleActivate(() => engine.pulse())}
            aria-label="Kindle pulse"
          >
            <FlameIcon />
            <span>Kindle</span>
          </button>
          <span className="key-hint key-hint-pulse">
            <kbd>Space</kbd>
            <em>kindle</em>
          </span>
        </div>
      </div>
    </div>
  );
}
