import {
  BASE_ROW_GAP_Z,
  BASE_Z_SPEED,
  BONUS_NO_HIT,
  BONUS_PER_HEART,
  DESPAWN_Z,
  DRIFTER_SWAY_AMOUNT,
  DRIFTER_SWAY_SPEED,
  FIRST_SPAWN_IN,
  FIZZLE_COOLDOWN,
  FLOW_STEP,
  HIT_INVULNERABILITY,
  LANE_COUNT,
  MAX_CHARGE,
  MAX_HEARTS,
  MAX_MULTIPLIER,
  MULTIPLIER_CAP_CHAIN,
  PLAYER_Z,
  PULSE_BEHIND_Z,
  PULSE_COOLDOWN,
  PULSE_REACH_Z,
  SCORE_FALSE_STAR_DODGE,
  SCORE_GATE_DODGE,
  SCORE_MOTE,
  SCORE_PRISM,
  SCORE_SHADE,
  SPAWN_STOP_PROGRESS,
} from './constants';
import { ALL_ROW_KINDS } from './levels';
import { mulberry32, shuffled, weightedPick } from './rng';
import type {
  Entity,
  EntityType,
  GameEvent,
  HazardType,
  HudStats,
  Lane,
  LevelConfig,
  PickupType,
  Rank,
  ResultSummary,
  RowKind,
} from './types';

const HAZARD_TYPES: readonly HazardType[] = ['shade', 'drifter', 'gate', 'falseStar'];

export function isHazard(type: EntityType): type is HazardType {
  return (HAZARD_TYPES as readonly string[]).includes(type);
}

export function isPickup(type: EntityType): type is PickupType {
  return type === 'prism' || type === 'mote';
}

export function drifterOffset(age: number, phase: number): number {
  return Math.sin(age * DRIFTER_SWAY_SPEED + phase) * DRIFTER_SWAY_AMOUNT;
}

/** Lane position used for drawing and effects (Drifters sway, other rows stay fixed). */
export function entityDisplayLane(entity: Entity): number {
  if (entity.type === 'drifter') return entity.lane + drifterOffset(entity.age, entity.swayPhase);
  return entity.lane;
}

export class GameCore {
  readonly level: LevelConfig;

  playerLane: Lane = 1;
  entities: Entity[] = [];

  started = false;
  running = false;
  outcome: 'playing' | 'won' | 'lost' = 'playing';
  summary: ResultSummary | null = null;

  private readonly rng: () => number;
  private nextId = 1;
  private events: GameEvent[] = [];
  private spawnIn = FIRST_SPAWN_IN;
  private cooldown = 0;
  private invulnerable = 0;
  private elapsed = 0;
  private rowsSpawned = 0;
  private ended = false;

  private readonly stats = {
    score: 0,
    baseScore: 0,
    hearts: MAX_HEARTS,
    charge: 0,
    chain: 0,
    hits: 0,
    dispelled: 0,
    prisms: 0,
    motes: 0,
    dodges: 0,
    reflected: 0,
    maxMultiplier: 1,
  };

  constructor(level: LevelConfig, seed: number = level.seed) {
    this.level = level;
    this.rng = mulberry32(seed);
    this.stats.charge = Math.max(0, Math.min(MAX_CHARGE, level.startCharge));
  }

  get elapsedSeconds(): number {
    return this.elapsed;
  }

  get finished(): boolean {
    return this.ended;
  }

  get progress(): number {
    return Math.min(1, this.elapsed / this.level.duration);
  }

  get zSpeed(): number {
    return BASE_Z_SPEED * this.level.pace;
  }

  get multiplier(): number {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.stats.chain / FLOW_STEP));
  }

  get flowStep(): number {
    return this.stats.chain >= MULTIPLIER_CAP_CHAIN ? FLOW_STEP : this.stats.chain % FLOW_STEP;
  }

  get surgeActive(): boolean {
    return Boolean(this.level.surge && this.progress >= this.level.surge.from);
  }

  get invulnerableLeft(): number {
    return this.invulnerable;
  }

  start(): void {
    if (this.started || this.ended) return;
    this.started = true;
    this.running = true;
  }

  /** Stop updates without finishing the run (used when the engine pauses itself). */
  halt(): void {
    this.running = false;
  }

  resume(): void {
    if (this.started && !this.ended) this.running = true;
  }

  shift(direction: -1 | 1): void {
    if (!this.running) return;
    const target = Math.max(0, Math.min(LANE_COUNT - 1, this.playerLane + direction)) as Lane;
    if (target === this.playerLane) return;
    this.playerLane = target;
    this.events.push({ type: 'move', lane: target });
  }

  pulse(): void {
    if (!this.running || this.cooldown > 0) return;

    if (this.stats.charge <= 0) {
      this.cooldown = FIZZLE_COOLDOWN;
      this.events.push({ type: 'fizzle' });
      return;
    }

    const lo = PLAYER_Z - PULSE_REACH_Z;
    const hi = PLAYER_Z + PULSE_BEHIND_Z;
    const inRange = this.entities.filter((entity) => {
      if (entity.resolved) return false;
      if (entity.z < lo || entity.z > hi) return false;
      return (
        entity.type === 'falseStar' ||
        entity.type === 'shade' ||
        entity.type === 'drifter'
      );
    });

    const falseStars = inRange.filter((entity) => entity.type === 'falseStar');
    const shades = inRange.filter(
      (entity) => entity.type === 'shade' || entity.type === 'drifter',
    );

    // A False Star reflects KINDLE. Flow breaks, but no ember is lost.
    for (const entity of falseStars) {
      entity.resolved = true;
      entity.result = 'reflected';
      entity.resolvedAt = this.elapsed;
      this.stats.reflected += 1;
    }
    if (falseStars.length > 0) this.stats.chain = 0;

    this.stats.charge -= 1;
    this.cooldown = PULSE_COOLDOWN;

    this.events.push({
      type: 'pulse',
      fused: shades.length > 0,
      reflected: falseStars.length > 0,
    });

    for (const entity of falseStars) {
      this.events.push({
        type: 'reflect',
        id: entity.id,
        xLane: entityDisplayLane(entity),
        z: entity.z,
      });
    }

    for (const entity of shades) {
      const multiplier = this.multiplier;
      const points = SCORE_SHADE * multiplier;
      entity.resolved = true;
      entity.result = 'dispelled';
      entity.resolvedAt = this.elapsed;
      this.stats.dispelled += 1;
      this.stats.score += points;
      this.stats.baseScore += points;
      this.events.push({
        type: 'dispel',
        id: entity.id,
        kind: entity.type as 'shade' | 'drifter',
        xLane: entityDisplayLane(entity),
        z: entity.z,
        points,
        multiplier,
      });
      this.bumpChain();
    }
  }

  drainEvents(): GameEvent[] {
    if (this.events.length === 0) return [];
    const drained = this.events;
    this.events = [];
    return drained;
  }

  hud(): HudStats {
    return {
      levelId: this.level.id,
      score: this.stats.score,
      hearts: this.stats.hearts,
      maxHearts: MAX_HEARTS,
      charge: this.stats.charge,
      maxCharge: MAX_CHARGE,
      chain: this.stats.chain,
      flowStep: this.flowStep,
      flowLength: FLOW_STEP,
      multiplier: this.multiplier,
      progress: this.progress,
      elapsed: this.elapsed,
      duration: this.level.duration,
      hits: this.stats.hits,
      dispelled: this.stats.dispelled,
      prisms: this.stats.prisms,
      motes: this.stats.motes,
      dodges: this.stats.dodges,
      reflected: this.stats.reflected,
      maxMultiplier: this.stats.maxMultiplier,
      running: this.running,
      started: this.started,
      finished: this.ended,
      invulnerable: this.invulnerable > 0,
      cooldown: this.cooldown,
    };
  }

  update(dt: number): void {
    if (!this.running || this.ended) return;
    const step = Math.min(Math.max(dt, 0), 0.05);
    if (step <= 0) return;

    this.elapsed = Math.min(this.level.duration, this.elapsed + step);
    this.cooldown = Math.max(0, this.cooldown - step);
    this.invulnerable = Math.max(0, this.invulnerable - step);

    const dz = this.zSpeed * step;

    // 1. Advance every entity.
    for (const entity of this.entities) {
      entity.z += dz;
      entity.age += step;
    }

    // 2. Resolve rows that crossed Pip's plane during this step.
    const crossed: Entity[] = [];
    for (const entity of this.entities) {
      if (!entity.resolved && entity.prevZ < PLAYER_Z && entity.z >= PLAYER_Z) {
        crossed.push(entity);
      }
      entity.prevZ = entity.z;
    }

    let hitThisFrame = false;
    const dodged: Entity[] = [];

    for (const entity of crossed) {
      if (entity.resolved) continue;
      const sameLane = entity.lane === this.playerLane;

      if (isPickup(entity.type)) {
        entity.resolved = true;
        entity.resolvedAt = this.elapsed;
        if (!sameLane) {
          entity.result = 'missed';
          continue;
        }
        entity.result = 'collected';
        const multiplier = this.multiplier;
        if (entity.type === 'prism') {
          const points = SCORE_PRISM * multiplier;
          this.stats.score += points;
          this.stats.baseScore += points;
          this.stats.prisms += 1;
          this.stats.charge = Math.min(MAX_CHARGE, this.stats.charge + 1);
          this.events.push({
            type: 'collect',
            id: entity.id,
            kind: 'prism',
            xLane: entityDisplayLane(entity),
            z: entity.z,
            points,
            multiplier,
          });
        } else {
          const points = SCORE_MOTE * multiplier;
          this.stats.score += points;
          this.stats.baseScore += points;
          this.stats.motes += 1;
          this.events.push({
            type: 'collect',
            id: entity.id,
            kind: 'mote',
            xLane: entityDisplayLane(entity),
            z: entity.z,
            points,
            multiplier,
          });
        }
        this.bumpChain();
        continue;
      }

      // Hazards
      if (sameLane && this.invulnerable <= 0) {
        entity.resolved = true;
        entity.result = 'hit';
        entity.resolvedAt = this.elapsed;
        hitThisFrame = true;
        this.takeHit(entity);
        if (this.stats.hearts <= 0) break;
        continue;
      }

      if (entity.type === 'gate' || entity.type === 'falseStar') {
        entity.resolved = true;
        entity.result = 'dodged';
        entity.resolvedAt = this.elapsed;
        // A hit while briefly invulnerable is a harmless pass, not a scoring slip.
        if (!(sameLane && this.invulnerable > 0)) dodged.push(entity);
      } else {
        // Shades and Drifters that pass in another lane are simply avoided.
        entity.resolved = true;
        entity.result = 'dodged';
        entity.resolvedAt = this.elapsed;
      }
    }

    if (this.stats.hearts <= 0) {
      this.finish(false);
      return;
    }

    // 3. Clean slips are rewarded only when no hit happened in the same frame.
    if (!hitThisFrame) {
      for (const entity of dodged) {
        const multiplier = this.multiplier;
        const base = entity.type === 'gate' ? SCORE_GATE_DODGE : SCORE_FALSE_STAR_DODGE;
        const points = base * multiplier;
        this.stats.score += points;
        this.stats.baseScore += points;
        this.stats.dodges += 1;
        this.events.push({
          type: 'dodge',
          id: entity.id,
          kind: entity.type === 'gate' ? 'gate' : 'falseStar',
          xLane: entityDisplayLane(entity),
          z: entity.z,
          points,
          multiplier,
        });
        this.bumpChain();
      }
    }

    // 4. Despawn old entities and collected pickups.
    this.entities = this.entities.filter((entity) => {
      if (entity.z > DESPAWN_Z) return false;
      if (isPickup(entity.type) && entity.resolved) return false;
      return true;
    });

    // 5. Spawn new rows until the victory coast.
    this.spawnIn -= dz;
    let guard = 0;
    while (this.spawnIn <= 0 && this.progress < SPAWN_STOP_PROGRESS && guard < 6) {
      this.spawnRow();
      this.spawnIn += this.currentGapZ();
      guard += 1;
    }

    // 6. Reached the Skyheart.
    if (this.progress >= 1) {
      this.finish(true);
    }
  }

  private takeHit(entity: Entity): void {
    this.stats.hearts -= 1;
    this.stats.hits += 1;
    this.stats.chain = 0;
    this.invulnerable = HIT_INVULNERABILITY;
    this.events.push({
      type: 'hit',
      id: entity.id,
      kind: entity.type as HazardType,
      xLane: entityDisplayLane(entity),
      z: entity.z,
      hearts: this.stats.hearts,
    });
  }

  private bumpChain(): void {
    const previous = this.multiplier;
    this.stats.chain += 1;
    const next = this.multiplier;
    if (next > this.stats.maxMultiplier) this.stats.maxMultiplier = next;
    if (next > previous) this.events.push({ type: 'flowUp', multiplier: next });
  }

  private currentGapZ(): number {
    const surge = this.surgeActive ? this.level.surge : undefined;
    return BASE_ROW_GAP_Z * this.level.gapFactor * (surge?.gapFactor ?? 1);
  }

  private currentWeights(): Partial<Record<RowKind, number>> {
    const surge = this.surgeActive ? this.level.surge : undefined;
    const weights: Partial<Record<RowKind, number>> = {};
    for (const kind of ALL_ROW_KINDS) {
      const weight =
        (this.level.weights[kind] ?? 0) + (surge?.weightBoost[kind] ?? 0);
      if (weight > 0) weights[kind] = weight;
    }
    return weights;
  }

  private nextRowKind(): RowKind {
    if (this.rowsSpawned < this.level.tutorial.length) {
      return this.level.tutorial[this.rowsSpawned];
    }
    const weights = this.currentWeights();
    if (Object.keys(weights).length === 0) return 'breathe';
    return weightedPick<RowKind>(weights, this.rng);
  }

  private addEntity(type: EntityType, lane: Lane, swayPhase = 0): Entity {
    const entity: Entity = {
      id: this.nextId,
      type,
      lane,
      z: 0,
      prevZ: 0,
      age: 0,
      resolved: false,
      resolvedAt: 0,
      swayPhase,
    };
    this.nextId += 1;
    this.entities.push(entity);
    return entity;
  }

  /** Each row has three lanes shuffled by the seeded RNG and at least one hazard-free lane. */
  private spawnRow(): void {
    const kind = this.nextRowKind();
    this.rowsSpawned += 1;
    const [a, b, c] = shuffled<Lane>([0, 1, 2], this.rng);

    switch (kind) {
      case 'breathe':
        this.addEntity('prism', a);
        if (this.level.id >= 2 || this.rng() < 0.5) this.addEntity('mote', b);
        break;
      case 'oneShade':
        this.addEntity('shade', a);
        this.addEntity('prism', b);
        if (this.rng() < 0.5) this.addEntity('mote', c);
        break;
      case 'twinShades':
        this.addEntity('shade', a);
        this.addEntity('shade', b);
        this.addEntity('prism', c);
        break;
      case 'prismRun':
        this.addEntity('prism', a);
        this.addEntity('prism', b);
        this.addEntity('mote', c);
        break;
      case 'moteTrail':
        this.addEntity('mote', a);
        this.addEntity('mote', b);
        this.addEntity('mote', c);
        break;
      case 'gateWeave':
        this.addEntity('gate', a);
        this.addEntity('shade', b);
        this.addEntity('prism', c);
        break;
      case 'gatePair':
        this.addEntity('gate', a);
        this.addEntity('gate', b);
        this.addEntity('prism', c);
        break;
      case 'trap':
        this.addEntity('falseStar', a);
        this.addEntity('shade', b);
        this.addEntity('prism', c);
        break;
      case 'slalom':
        this.addEntity('gate', a);
        this.addEntity('falseStar', b);
        this.addEntity('prism', c);
        break;
      case 'drifterPair':
        this.addEntity('shade', a);
        this.addEntity('drifter', b, this.rng() * Math.PI * 2);
        this.addEntity('prism', c);
        break;
      default: {
        const exhaustive: never = kind;
        return exhaustive;
      }
    }
  }

  private finish(won: boolean): void {
    if (this.ended) return;
    this.ended = true;
    this.running = false;

    const baseScore = this.stats.score;
    let bonus = 0;
    let rank: Rank | null = null;

    if (won) {
      const noHit = this.stats.hits === 0;
      bonus = this.stats.hearts * BONUS_PER_HEART + (noHit ? BONUS_NO_HIT : 0);
      this.stats.score += bonus;
      if (noHit && this.stats.reflected === 0 && this.stats.maxMultiplier >= 3) {
        rank = 'S';
      } else if (this.stats.hits <= 1) {
        rank = 'A';
      } else {
        rank = 'B';
      }
    }

    this.outcome = won ? 'won' : 'lost';
    this.summary = {
      levelId: this.level.id,
      won,
      score: this.stats.score,
      baseScore,
      bonus,
      hearts: this.stats.hearts,
      maxHearts: MAX_HEARTS,
      hits: this.stats.hits,
      dispelled: this.stats.dispelled,
      prisms: this.stats.prisms,
      motes: this.stats.motes,
      dodges: this.stats.dodges,
      reflected: this.stats.reflected,
      maxMultiplier: this.stats.maxMultiplier,
      elapsed: Number(this.elapsed.toFixed(2)),
      rank,
      perfect: won && this.stats.hits === 0 && this.stats.reflected === 0,
    };

    this.events.push(
      won
        ? { type: 'complete', summary: this.summary }
        : { type: 'gameover', summary: this.summary },
    );
  }
}
