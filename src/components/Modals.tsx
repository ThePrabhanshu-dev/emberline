import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import type { EntityType, LevelConfig, ResultSummary } from '../game/types';
import { TOTAL_LEVELS } from '../game/levels';
import { formatScore, formatTime, padLevel } from '../lib/format';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EntityIcon,
  ENTITY_META,
  FlameIcon,
  HeartIcon,
  SoundOffIcon,
  SoundOnIcon,
  SparkIcon,
  StarFourIcon,
} from './Icons';

// ------------------------------------------------------------------ how to

interface HowToModalProps {
  onClose: () => void;
}

const GUIDE_ORDER: EntityType[] = [
  'prism',
  'mote',
  'shade',
  'drifter',
  'gate',
  'falseStar',
];

/** Focus a freshly opened dialog without letting the browser scroll its overlay. */
function useDialogFocus<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const overlay = node.closest('.overlay');
    if (overlay) overlay.scrollTop = 0;
    node.focus({ preventScroll: true });
  }, []);
  return ref;
}

export function HowToModal({ onClose }: HowToModalProps) {
  const dialogRef = useDialogFocus<HTMLElement>();

  const onBackdrop = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div className="overlay overlay-top" role="presentation" onClick={onBackdrop}>
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="modal howto-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="howto-title"
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close how to play">
          <CloseIcon />
        </button>

        <header className="modal-head">
          <p className="eyebrow">
            <span className="eyebrow-mark">
              <SparkIcon />
            </span>
            Flight school
          </p>
          <h2 id="howto-title">How to fly the Emberline</h2>
          <p className="modal-lede">
            You are Pip, the last ember courier. Three lanes, one spark, and a Skyheart at the end
            of every route. Keep moving — the dark does not wait.
          </p>
        </header>

        <div className="howto-controls">
          <article className="howto-control">
            <div className="howto-control-icon">
              <ChevronLeftIcon />
              <ChevronRightIcon />
            </div>
            <h3>Steer</h3>
            <p>
              Switch lanes with <kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd>. On touch,
              tap the arrows or swipe left and right on the rail.
            </p>
          </article>
          <article className="howto-control">
            <div className="howto-control-icon howto-control-icon-flame">
              <FlameIcon />
            </div>
            <h3>Kindle</h3>
            <p>
              Press <kbd>Space</kbd> or tap <strong>KINDLE</strong> to send a pulse ahead of Pip.
              It clears Shades and Drifters, and costs one spark.
            </p>
          </article>
          <article className="howto-control">
            <div className="howto-control-icon">
              <StarFourIcon />
            </div>
            <h3>Build Flow</h3>
            <p>
              Every prism, kindle and clean slip adds a Flow link. Four links raise your multiplier,
              up to <strong>×5</strong>. A hit or a reflected pulse resets Flow.
            </p>
          </article>
        </div>

        <div className="guide-section">
          <div className="guide-heading">
            <h3>Know the light</h3>
            <span>Six things ride the rail with you</span>
          </div>
          <div className="guide-grid">
            {GUIDE_ORDER.map((type) => {
              const meta = ENTITY_META[type];
              return (
                <article className={`guide-item guide-item-${meta.tone}`} key={type}>
                  <div className="guide-icon">
                    <EntityIcon type={type} />
                  </div>
                  <div className="guide-copy">
                    <div className="guide-title">
                      <h4>{meta.name}</h4>
                      <span className="guide-tag">{meta.tag}</span>
                    </div>
                    <strong>{meta.short}</strong>
                    <p>{meta.detail}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="howto-ranks">
          <div className="rank-line rank-line-s">
            <span>S</span>
            <p>
              <strong>Flawless.</strong> No hits, no reflections, Flow ×3 or higher.
            </p>
          </div>
          <div className="rank-line rank-line-a">
            <span>A</span>
            <p>
              <strong>Bright.</strong> Finish with one hit or less.
            </p>
          </div>
          <div className="rank-line rank-line-b">
            <span>B</span>
            <p>
              <strong>Home safe.</strong> The Skyheart is lit, whatever it took.
            </p>
          </div>
        </div>

        <div className="howto-footer">
          <p>
            <kbd>Esc</kbd> or <kbd>P</kbd> pauses a run. Each route takes under a minute.
          </p>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it
            <ArrowRightIcon />
          </button>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- briefing

interface SoundButtonProps {
  soundOn: boolean;
  onToggleSound: () => void;
  className?: string;
}

function SoundButton({ soundOn, onToggleSound, className = '' }: SoundButtonProps) {
  return (
    <button
      type="button"
      className={`hud-icon-btn ${className}`}
      onClick={onToggleSound}
      aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}
      aria-pressed={!soundOn}
    >
      {soundOn ? <SoundOnIcon /> : <SoundOffIcon />}
    </button>
  );
}

interface BriefingOverlayProps {
  level: LevelConfig;
  soundOn: boolean;
  onIgnite: () => void;
  onBack: () => void;
  onToggleSound: () => void;
}

export function BriefingOverlay({
  level,
  soundOn,
  onIgnite,
  onBack,
  onToggleSound,
}: BriefingOverlayProps) {
  const dialogRef = useDialogFocus<HTMLElement>();
  return (
    <div className="overlay">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="modal briefing-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="briefing-title"
      >
        <div className="briefing-top">
          <div className="briefing-chips">
            <span className="chip chip-gold">{level.chapter}</span>
            <span className="chip">Route {padLevel(level.id)}</span>
          </div>
          <SoundButton soundOn={soundOn} onToggleSound={onToggleSound} />
        </div>

        <h2 id="briefing-title">{level.name}</h2>
        <p className="briefing-tagline">{level.tagline}</p>
        <p className="briefing-story">{level.story}</p>

        <div className="briefing-notes">
          <h3>Flight notes</h3>
          <ul>
            {level.tips.map((tip, index) => (
              <li key={tip}>
                <span>{index + 1}</span>
                <p>{tip}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="briefing-rail">
          <span>On this rail</span>
          <div className="route-glyphs route-glyphs-compact">
            {level.showcase.map((type) => (
              <div className="route-glyph" key={type} title={ENTITY_META[type].detail}>
                <span className="route-glyph-icon">
                  <EntityIcon type={type} />
                </span>
                <span>{ENTITY_META[type].name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="briefing-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onIgnite}>
            <FlameIcon />
            Ignite the ember
          </button>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            <ArrowLeftIcon />
            Sky map
          </button>
        </div>

        <p className="briefing-controls">
          <span>
            <kbd>A</kbd>
            <kbd>D</kbd> or <kbd>←</kbd>
            <kbd>→</kbd> steer
          </span>
          <span>
            <kbd>Space</kbd> kindle
          </span>
          <span className="briefing-controls-touch">Swipe to steer · swipe up to kindle</span>
        </p>
      </section>
    </div>
  );
}

// --------------------------------------------------------------- countdown

interface CountdownProps {
  onGo: () => void;
  onDone: () => void;
}

const COUNTDOWN_LABELS = ['3', '2', '1', 'FLY!'];

export function Countdown({ onGo, onDone }: CountdownProps) {
  const [step, setStep] = useState(0);
  const onGoRef = useRef(onGo);
  const onDoneRef = useRef(onDone);
  onGoRef.current = onGo;
  onDoneRef.current = onDone;

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStep(1), 640),
      window.setTimeout(() => setStep(2), 1280),
      window.setTimeout(() => {
        setStep(3);
        onGoRef.current();
      }, 1920),
      window.setTimeout(() => onDoneRef.current(), 2520),
    ];
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return (
    <div className={`countdown${step === 3 ? ' is-go' : ''}`} role="status" aria-live="assertive">
      <div className="countdown-orb" key={step}>
        <span>{COUNTDOWN_LABELS[step]}</span>
      </div>
      <p>{step === 3 ? 'Catch the light!' : 'Read the rail…'}</p>
    </div>
  );
}

// ------------------------------------------------------------------- pause

interface PauseModalProps {
  level: LevelConfig;
  soundOn: boolean;
  onResume: () => void;
  onRestart: () => void;
  onLeave: () => void;
  onToggleSound: () => void;
}

export function PauseModal({
  level,
  soundOn,
  onResume,
  onRestart,
  onLeave,
  onToggleSound,
}: PauseModalProps) {
  const dialogRef = useDialogFocus<HTMLElement>();
  return (
    <div className="overlay">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="modal pause-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <div className="pause-orb" aria-hidden="true">
          <FlameIcon />
        </div>
        <p className="eyebrow eyebrow-center">Ember held</p>
        <h2 id="pause-title">Take a breath.</h2>
        <p className="pause-copy">
          The dark can wait. You are on <strong>{level.name}</strong>, Route {padLevel(level.id)}.
        </p>

        <div className="pause-actions">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onResume}>
            Keep flying
            <ArrowRightIcon />
          </button>
          <div className="pause-actions-row">
            <button type="button" className="btn btn-ghost" onClick={onRestart}>
              Restart route
            </button>
            <button type="button" className="btn btn-ghost" onClick={onLeave}>
              <ArrowLeftIcon />
              Sky map
            </button>
          </div>
        </div>

        <div className="pause-tools">
          <div className="pause-legend">
            <span>
              <kbd>A</kbd>
              <kbd>D</kbd> steer
            </span>
            <span>
              <kbd>Space</kbd> kindle
            </span>
          </div>
          <SoundButton soundOn={soundOn} onToggleSound={onToggleSound} className="pause-sound" />
        </div>
        <p className="pause-hint">
          <kbd>Esc</kbd> resumes · <kbd>P</kbd> pauses
        </p>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ result

interface ResultModalProps {
  level: LevelConfig;
  summary: ResultSummary;
  nextLevel: LevelConfig | null;
  bestScore: number | null;
  newBest: boolean;
  firstClear: boolean;
  onNext: () => void;
  onReplay: () => void;
  onMap: () => void;
}

export function ResultModal({
  level,
  summary,
  nextLevel,
  bestScore,
  newBest,
  firstClear,
  onNext,
  onReplay,
  onMap,
}: ResultModalProps) {
  const dialogRef = useDialogFocus<HTMLElement>();
  const won = summary.won;
  const isFinal = level.id === TOTAL_LEVELS;
  const rank = summary.rank ?? 'B';
  const rankClass = rank.toLowerCase();

  const kicker = won ? (isFinal ? 'The Skylost Lanterns are lit' : `${level.chapter} complete`) : 'Run ended';
  const title = !won
    ? 'The ember dimmed.'
    : isFinal
      ? 'The dawn returns.'
      : rank === 'S'
        ? 'A flawless flight.'
        : 'The Skyheart wakes.';

  const narrative = won
    ? level.debrief
    : 'The dark caught up on this run. Read the next row earlier, keep a spark for Shades, and try again. The Skyheart is still waiting.';

  const rankCaption = won
    ? rank === 'S'
      ? 'No hits · no reflections · Flow ×3 or higher'
      : rank === 'A'
        ? 'Finished with one hit or less'
        : 'Home safe — the Skyheart is lit'
    : 'Three embers spent. The rail will wait.';

  const stats: Array<{ label: string; value: string }> = [
    { label: 'Prisms', value: String(summary.prisms) },
    { label: 'Shades kindled', value: String(summary.dispelled) },
    { label: 'Clean slips', value: String(summary.dodges) },
    { label: 'Best Flow', value: `×${summary.maxMultiplier}` },
    { label: 'Embers left', value: `${summary.hearts}/${summary.maxHearts}` },
    { label: 'Flight time', value: formatTime(summary.elapsed) },
  ];

  return (
    <div className="overlay overlay-result">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className={`modal result-card${won ? '' : ' is-lost'}${isFinal && won ? ' is-final' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
      >
        <div className="result-sparkles" aria-hidden="true">
          <SparkIcon className="result-spark s1" />
          <StarFourIcon className="result-spark s2" />
          <SparkIcon className="result-spark s3" />
          <StarFourIcon className="result-spark s4" />
        </div>

        <p className="eyebrow eyebrow-center">{kicker}</p>
        <h2 id="result-title">{title}</h2>

        <div className="result-hero">
          <div className={`rank-medallion rank-${won ? rankClass : 'lost'}`} aria-label={won ? `Rank ${rank}` : 'No rank'}>
            <span className="rank-orbit" aria-hidden="true" />
            {won ? (
              <>
                <strong>{rank}</strong>
                <em>Rank</em>
              </>
            ) : (
              <>
                <FlameIcon />
                <em>Ember out</em>
              </>
            )}
          </div>

          <div className="result-score">
            <span>Final score</span>
            <strong>{formatScore(summary.score)}</strong>
            <em>
              {won
                ? `Includes +${formatScore(summary.bonus)} completion bonus`
                : 'No bonus on this run'}
            </em>
            {won && (newBest || bestScore != null) && (
              <span className={`result-best${newBest ? ' is-new' : ''}`}>
                {newBest ? (firstClear ? 'First clear' : 'New best') : `Best ${formatScore(bestScore ?? 0)}`}
              </span>
            )}
          </div>
        </div>

        <p className="rank-caption">{rankCaption}</p>
        <p className="result-narrative">{narrative}</p>

        <dl className="result-stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>

        {won && isFinal && (
          <div className="result-final-seal">
            <StarFourIcon />
            <span>Every Skyheart is lit. Thank you for carrying the ember, Pip.</span>
            <HeartIcon />
          </div>
        )}

        <div className="result-actions">
          {won && nextLevel ? (
            <>
              <button type="button" className="btn btn-primary btn-lg" onClick={onNext}>
                <span>Next route · {nextLevel.name}</span>
                <ArrowRightIcon />
              </button>
              <div className="result-actions-row">
                <button type="button" className="btn btn-ghost" onClick={onReplay}>
                  Fly again
                </button>
                <button type="button" className="btn btn-ghost" onClick={onMap}>
                  Sky map
                </button>
              </div>
            </>
          ) : won ? (
            <>
              <button type="button" className="btn btn-primary btn-lg" onClick={onMap}>
                Return to sky map
                <ArrowRightIcon />
              </button>
              <div className="result-actions-row">
                <button type="button" className="btn btn-ghost" onClick={onReplay}>
                  Fly the final route again
                </button>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-primary btn-lg" onClick={onReplay}>
                <span>Try again</span>
                <ArrowRightIcon />
              </button>
              <div className="result-actions-row">
                <button type="button" className="btn btn-ghost" onClick={onMap}>
                  Sky map
                </button>
              </div>
            </>
          )}
        </div>

        {won && !nextLevel && (
          <p className="result-footnote">
            <CheckIcon />
            Journey complete — every route cleared. Replay any route from the sky map to chase a
            higher score.
          </p>
        )}
      </section>
    </div>
  );
}
