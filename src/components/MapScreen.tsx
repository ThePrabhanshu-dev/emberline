import { TOTAL_LEVELS, LEVELS, getLevel } from '../game/levels';
import type { SaveData } from '../game/types';
import { clearedCount, totalBestScore } from '../lib/save';
import { formatScore, formatTime, padLevel } from '../lib/format';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
  EntityIcon,
  ENTITY_META,
  LockIcon,
  SparkIcon,
  StarFourIcon,
} from './Icons';

interface MapScreenProps {
  save: SaveData;
  selectedId: number;
  onSelect: (levelId: number) => void;
  onBack: () => void;
  onLaunch: (levelId: number) => void;
}

const NODE_POS = [
  { x: 28, y: 14 },
  { x: 64, y: 31 },
  { x: 33, y: 50 },
  { x: 68, y: 68 },
  { x: 38, y: 86 },
];

const SEGMENTS = [
  'M28 14 C 43 15 54 21 64 31',
  'M64 31 C 60 40 44 43 33 50',
  'M33 50 C 46 57 57 61 68 68',
  'M68 68 C 61 77 51 81 38 86',
];

const PACE_LABELS = ['Gentle', 'Breezy', 'Steady', 'Brisk', 'Blazing'];

export function MapScreen({ save, selectedId, onSelect, onBack, onLaunch }: MapScreenProps) {
  const selected = getLevel(selectedId);
  const selectedIndex = selectedId - 1;
  const locked = selectedId > save.unlocked;
  const best = save.best[selectedId];
  const cleared = clearedCount(save, TOTAL_LEVELS);
  const previous = selectedId > 1 ? getLevel(selectedId - 1) : null;

  return (
    <main className="screen map-screen" aria-labelledby="map-title">
      <div className="map-shade" aria-hidden="true" />

      <header className="map-head">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeftIcon />
          Back
        </button>
        <div className="map-title">
          <p className="eyebrow">
            <span className="eyebrow-mark">
              <StarFourIcon />
            </span>
            The Skylost Lanterns
          </p>
          <h1 id="map-title">Choose your route</h1>
          <p>Five districts of Auriga wait in the dark. Each Skyheart you wake lights the way.</p>
        </div>
        <div className="map-head-stats">
          <div className="map-head-pill">
            <span>
              {cleared}
              <small> / {TOTAL_LEVELS}</small>
            </span>
            <em>Skyhearts lit</em>
          </div>
          <div className="map-head-pill map-head-pill-score">
            <span>{formatScore(totalBestScore(save))}</span>
            <em>Best total</em>
          </div>
        </div>
      </header>

      <div className="map-layout">
        <section className="route-map-panel" aria-label="Sky routes">
          <div className="route-map">
            <svg
              className="route-lines"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {SEGMENTS.map((segment, index) => {
                const done = Boolean(save.best[LEVELS[index].id]);
                return (
                  <path
                    key={segment}
                    d={segment}
                    className={`route-seg${done ? ' is-done' : ''}`}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>

            {LEVELS.map((level, index) => {
              const position = NODE_POS[index];
              const isSelected = level.id === selectedId;
              const isLocked = level.id > save.unlocked;
              const levelBest = save.best[level.id];
              return (
                <button
                  key={level.id}
                  type="button"
                  className={[
                    'route-node',
                    isSelected ? 'is-selected' : '',
                    isLocked ? 'is-locked' : '',
                    levelBest ? 'is-done' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                  onClick={() => onSelect(level.id)}
                  aria-pressed={isSelected}
                  aria-label={`Route ${level.id}: ${level.name}${isLocked ? ', locked' : levelBest ? ', completed' : ', ready'}`}
                >
                  <span className="route-node-halo" aria-hidden="true" />
                  <span className="route-node-orb">
                    {levelBest ? <CheckIcon /> : isLocked ? <LockIcon /> : padLevel(level.id)}
                  </span>
                  {levelBest && (
                    <span className={`route-node-rank rank-${levelBest.rank.toLowerCase()}`}>
                      {levelBest.rank}
                    </span>
                  )}
                  <span className="route-node-label">
                    <strong>{level.name}</strong>
                    <span>
                      {isLocked
                        ? 'Locked'
                        : levelBest
                          ? `Best ${formatScore(levelBest.score)}`
                          : level.tagline}
                    </span>
                  </span>
                </button>
              );
            })}

            <span className="map-star map-star-a" aria-hidden="true">
              <SparkIcon />
            </span>
            <span className="map-star map-star-b" aria-hidden="true">
              <StarFourIcon />
            </span>
            <span className="map-star map-star-c" aria-hidden="true">
              <SparkIcon />
            </span>
          </div>
          <p className="route-map-caption">
            <SparkIcon />
            Select a lantern to preview its route
          </p>
        </section>

        <aside className={`route-card${locked ? ' is-locked' : ''}`} key={selected.id} aria-live="polite">
          <div className="route-card-head">
            <span className="chip chip-gold">{selected.chapter}</span>
            <span className="chip">Route {padLevel(selected.id)}</span>
          </div>

          <h2>{selected.name}</h2>
          <p className="route-card-tagline">{selected.tagline}</p>
          <p className="route-card-story">
            {locked
              ? `This Skyheart sleeps behind the dark. Wake ${previous?.name ?? 'the last Skyheart'} first, then come back for ${selected.name}.`
              : selected.story}
          </p>

          {best ? (
            <div className="route-best">
              <div>
                <span>Your best</span>
                <strong>{formatScore(best.score)}</strong>
              </div>
              <span className={`rank-badge rank-${best.rank.toLowerCase()}`}>{best.rank}</span>
            </div>
          ) : locked ? (
            <div className="route-locked-note">
              <LockIcon />
              <span>Clear Route {padLevel(previous?.id ?? 1)} to unlock this route</span>
            </div>
          ) : (
            <div className="route-fresh-note">
              <SparkIcon />
              <span>No flight log yet. The Skyheart is waiting.</span>
            </div>
          )}

          <dl className="route-facts">
            <div>
              <dt>
                <ClockIcon />
                Flight time
              </dt>
              <dd>{formatTime(selected.duration)}</dd>
            </div>
            <div>
              <dt>Pace</dt>
              <dd>{PACE_LABELS[selectedIndex] ?? 'Steady'}</dd>
            </div>
            <div>
              <dt>Embers</dt>
              <dd>3</dd>
            </div>
          </dl>

          <div className="route-hazards">
            <span>On this rail</span>
            <div className="route-glyphs">
              {selected.showcase.map((type) => (
                <div className="route-glyph" key={type} title={ENTITY_META[type].detail}>
                  <span className="route-glyph-icon">
                    <EntityIcon type={type} />
                  </span>
                  <span>{ENTITY_META[type].name}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => onLaunch(selected.id)}
            disabled={locked}
          >
            <span>{best ? 'Fly again' : 'Fly this route'}</span>
            {locked ? <LockIcon /> : <ArrowRightIcon />}
          </button>

          {!locked && (
            <p className="route-card-hint">
              <SparkIcon />
              {selected.tips[0]}
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}
