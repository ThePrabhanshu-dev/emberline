import type { LevelConfig, SaveData } from '../game/types';
import { TOTAL_LEVELS } from '../game/levels';
import { clearedCount, totalBestScore } from '../lib/save';
import { formatScore } from '../lib/format';
import {
  ArrowRightIcon,
  FlameIcon,
  HelpIcon,
  PlayIcon,
  SparkIcon,
  StarFourIcon,
} from './Icons';

interface MenuScreenProps {
  save: SaveData;
  nextLevel: LevelConfig;
  onStart: () => void;
  onHowTo: () => void;
}

export function MenuScreen({ save, nextLevel, onStart, onHowTo }: MenuScreenProps) {
  const lit = clearedCount(save, TOTAL_LEVELS);
  const bestTotal = totalBestScore(save);
  const hasProgress = lit > 0 || save.unlocked > 1;

  return (
    <main className="screen menu-screen" aria-labelledby="menu-title">
      <div className="menu-shade" aria-hidden="true" />
      <div className="menu-copy">
        <p className="eyebrow">
          <span className="eyebrow-mark">
            <SparkIcon />
          </span>
          A sky-rail courier saga
        </p>

        <h1 className="wordmark" id="menu-title" aria-label="Emberline">
          <span>Ember</span>
          <em>line</em>
        </h1>

        <p className="tagline">
          Outrun the dark.
          <span>Relight the sky.</span>
        </p>

        <p className="lede">
          The sky-lanterns of Auriga have gone dark. One live ember is left — and it fits in your
          paws. Ride the broken rail, wake the five Skyhearts, and bring the dawn home.
        </p>

        <div className="menu-actions">
          <button type="button" className="btn btn-primary btn-xl" onClick={onStart}>
            <span className="btn-glyph">
              <PlayIcon />
            </span>
            <span className="btn-text">
              <strong>{hasProgress ? 'Continue journey' : 'Begin journey'}</strong>
              <small>
                {hasProgress
                  ? `Next stop · ${nextLevel.name}`
                  : 'Five routes. One last ember.'}
              </small>
            </span>
            <ArrowRightIcon className="btn-arrow" />
          </button>
          <button type="button" className="btn btn-ghost btn-lg" onClick={onHowTo}>
            <HelpIcon />
            How to play
          </button>
        </div>

        <dl className="menu-stats">
          <div>
            <dt>Skyhearts lit</dt>
            <dd>
              {lit}
              <span> / {TOTAL_LEVELS}</span>
            </dd>
          </div>
          <div>
            <dt>Best total</dt>
            <dd>{formatScore(bestTotal)}</dd>
          </div>
          <div>
            <dt>Next stop</dt>
            <dd className="menu-stats-name">{nextLevel.name}</dd>
          </div>
        </dl>
      </div>

      <p className="menu-footnote">
        <StarFourIcon />
        Sound on for the sky-radio soundtrack
        <span className="menu-footnote-dot" aria-hidden="true">
          ·
        </span>
        Progress saves on this device
      </p>

      <div className="menu-ember-ribbon" aria-hidden="true">
        <FlameIcon />
        <span>Carry the last ember</span>
      </div>
    </main>
  );
}
