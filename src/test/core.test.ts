import { describe, expect, it } from 'vitest';
import {
  DESPAWN_Z,
  FLOW_STEP,
  MAX_CHARGE,
  PLAYER_Z,
  PULSE_REACH_Z,
  SCORE_MOTE,
  SCORE_PRISM,
  SCORE_SHADE,
} from '../game/constants';
import { drifterOffset, GameCore } from '../game/core';
import { ALL_ROW_KINDS, LEVELS, getLevel } from '../game/levels';
import type { Entity, EntityType, LevelConfig, Lane, ResultSummary } from '../game/types';

const STEP = 1 / 120;
/** Just before Pip's plane, so one update tick crosses the collision line. */
const CROSS_Z = PLAYER_Z - 0.0002;
const BASE_LEVEL = LEVELS[0];

function makeLevel(overrides: Partial<LevelConfig>): LevelConfig {
  return { ...BASE_LEVEL, ...overrides };
}

function inject(
  core: GameCore,
  type: EntityType,
  lane: Lane,
  z: number,
  extra: Partial<Entity> = {},
): Entity {
  const entity: Entity = {
    id: 9000 + core.entities.length,
    type,
    lane,
    z,
    prevZ: z,
    age: 0,
    resolved: false,
    resolvedAt: 0,
    swayPhase: 0,
    ...extra,
  };
  core.entities.push(entity);
  return entity;
}

function advance(core: GameCore, seconds: number): void {
  const ticks = Math.ceil(seconds / STEP);
  for (let i = 0; i < ticks; i += 1) core.update(STEP);
}

/** Inject a hazard in Pip's lane just before the collision plane, then advance one step. */
function takeHit(core: GameCore, type: EntityType = 'gate'): void {
  (core as unknown as { invulnerable: number }).invulnerable = 0;
  inject(core, type, core.playerLane, CROSS_Z);
  core.update(STEP);
}

/**
 * A careful autopilot that follows the rule "always pick a hazard-free lane,
 * preferring one with a prism". It proves every route is fair and completable.
 */
function autopilot(level: LevelConfig): { core: GameCore; summary: ResultSummary } {
  const core = new GameCore(level);
  core.start();
  const ticksLimit = Math.ceil((level.duration + 5) / STEP);

  for (let tick = 0; tick < ticksLimit && !core.summary; tick += 1) {
    const lo = PLAYER_Z - 0.03;
    const hi = PLAYER_Z + 0.2;
    const upcoming = core.entities.filter(
      (entity) => !entity.resolved && entity.z >= lo && entity.z <= hi,
    );

    const blocked = new Set<Lane>();
    const prismLanes = new Set<Lane>();
    for (const entity of upcoming) {
      if (entity.type === 'shade' || entity.type === 'drifter' || entity.type === 'gate' || entity.type === 'falseStar') {
        blocked.add(entity.lane);
      }
      if (entity.type === 'prism') prismLanes.add(entity.lane);
    }

    const open: Lane[] = ([0, 1, 2] as Lane[]).filter((lane) => !blocked.has(lane));
    if (open.length > 0) {
      const withPrism = open.filter((lane) => prismLanes.has(lane));
      const options = withPrism.length > 0 ? withPrism : open;
      const target = options.reduce((best, lane) =>
        Math.abs(lane - core.playerLane) < Math.abs(best - core.playerLane) ? lane : best,
      );
      while (target > core.playerLane) core.shift(1);
      while (target < core.playerLane) core.shift(-1);
    }

    // KINDLE only when Shades or Drifters are in reach and no False Star can reflect it.
    const inReach = core.entities.filter(
      (entity) =>
        !entity.resolved &&
        entity.z >= PLAYER_Z - PULSE_REACH_Z &&
        entity.z <= PLAYER_Z + 0.035,
    );
    const hasShade = inReach.some((entity) => entity.type === 'shade' || entity.type === 'drifter');
    const hasFalseStar = inReach.some((entity) => entity.type === 'falseStar');
    if (hasShade && !hasFalseStar && core.hud().charge > 0) core.pulse();

    core.update(STEP);
  }

  if (!core.summary) throw new Error(`Autopilot did not finish level ${level.id}`);
  return { core, summary: core.summary };
}

describe('level catalogue', () => {
  it('contains five unique, well-formed routes', () => {
    expect(LEVELS).toHaveLength(5);
    expect(new Set(LEVELS.map((level) => level.id)).size).toBe(5);
    expect(new Set(LEVELS.map((level) => level.name)).size).toBe(5);

    for (const [index, level] of LEVELS.entries()) {
      expect(level.id).toBe(index + 1);
      expect(level.duration).toBeGreaterThanOrEqual(40);
      expect(level.pace).toBeGreaterThanOrEqual(1);
      expect(level.gapFactor).toBeGreaterThan(0.8);
      expect(level.startCharge).toBeGreaterThan(0);
      expect(level.startCharge).toBeLessThanOrEqual(MAX_CHARGE);
      expect(level.tips.length).toBeGreaterThanOrEqual(3);
      expect(level.story.length).toBeGreaterThan(40);
      expect(level.debrief.length).toBeGreaterThan(20);

      for (const kind of level.tutorial) {
        expect(ALL_ROW_KINDS).toContain(kind);
      }
      for (const kind of Object.keys(level.weights)) {
        expect(ALL_ROW_KINDS).toContain(kind);
      }
      if (level.surge) {
        expect(level.surge.from).toBeGreaterThan(0.5);
        expect(level.surge.from).toBeLessThan(0.95);
        expect(level.surge.gapFactor).toBeLessThan(1);
      }
    }
  });

  it('introduces gates and False Stars only after the tutorial route', () => {
    const first = LEVELS[0];
    expect(first.tutorial).not.toContain('gateWeave');
    expect(first.tutorial).not.toContain('gatePair');
    expect(first.tutorial).not.toContain('trap');
    expect(first.tutorial).not.toContain('slalom');
    expect(LEVELS[1].tutorial).toContain('gateWeave');
    expect(LEVELS[1].tutorial).toContain('trap');
    expect(LEVELS[3].tutorial).toContain('drifterPair');
    expect(LEVELS[4].tutorial).toContain('drifterPair');
  });

  it('getLevel returns routes and rejects unknown ids', () => {
    expect(getLevel(3).name).toBe('Mothwing Market');
    expect(() => getLevel(99)).toThrow();
  });
});

describe('GameCore steering and pulse', () => {
  it('starts ready and ignores input before start', () => {
    const core = new GameCore(BASE_LEVEL);
    expect(core.started).toBe(false);
    core.shift(1);
    core.pulse();
    core.update(STEP);
    expect(core.playerLane).toBe(1);
    expect(core.elapsedSeconds).toBe(0);
    expect(core.hud().score).toBe(0);
  });

  it('clamps lane changes to lanes 0 and 2 and emits move events', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    core.drainEvents();
    core.shift(-1);
    core.shift(-1);
    expect(core.playerLane).toBe(0);
    expect(core.entities).toHaveLength(0);
    expect(core.drainEvents().filter((event) => event.type === 'move')).toHaveLength(1);
    core.shift(1);
    core.shift(1);
    core.shift(1);
    expect(core.playerLane).toBe(2);
  });

  it('does nothing in the opposite direction at the edge', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    core.playerLane = 0;
    core.drainEvents();
    core.shift(-1);
    expect(core.playerLane).toBe(0);
    expect(core.drainEvents()).toHaveLength(0);
  });

  it('KINDLE dispels Shades in reach for one spark and raises Flow', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    core.drainEvents();
    const near = inject(core, 'shade', 0, PLAYER_Z - 0.1);
    const far = inject(core, 'shade', 2, PLAYER_Z - PULSE_REACH_Z - 0.1);

    core.pulse();
    const events = core.drainEvents();

    expect(near.resolved).toBe(true);
    expect(near.result).toBe('dispelled');
    expect(far.resolved).toBe(false);
    expect(core.hud().charge).toBe(BASE_LEVEL.startCharge - 1);
    expect(core.hud().dispelled).toBe(1);
    expect(core.hud().score).toBe(SCORE_SHADE);
    expect(core.hud().chain).toBe(1);

    const pulseEvent = events.find((event) => event.type === 'pulse');
    const dispelEvent = events.find((event) => event.type === 'dispel');
    expect(pulseEvent).toMatchObject({ fused: true, reflected: false });
    expect(dispelEvent).toMatchObject({ kind: 'shade', points: SCORE_SHADE, multiplier: 1 });
  });

  it('clears multiple Shades and Drifters with one pulse', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    inject(core, 'shade', 0, PLAYER_Z - 0.12);
    inject(core, 'drifter', 1, PLAYER_Z - 0.06, { swayPhase: 0.4 });
    core.pulse();
    expect(core.hud().dispelled).toBe(2);
    expect(core.hud().score).toBe(SCORE_SHADE * 2);
    expect(core.hud().charge).toBe(BASE_LEVEL.startCharge - 1);
  });

  it('a False Star reflects KINDLE, breaks Flow and still dispels Shades at base value', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    for (let i = 0; i < 4; i += 1) {
      inject(core, 'prism', 1, CROSS_Z);
      core.update(STEP);
      core.drainEvents();
    }
    expect(core.multiplier).toBe(2);

    inject(core, 'falseStar', 0, PLAYER_Z - 0.1);
    inject(core, 'shade', 2, PLAYER_Z - 0.1);
    core.drainEvents();
    core.pulse();
    const events = core.drainEvents();

    expect(core.hud().reflected).toBe(1);
    expect(core.hud().dispelled).toBe(1);
    expect(core.hud().chain).toBe(1);
    expect(core.multiplier).toBe(1);
    expect(events.find((event) => event.type === 'pulse')).toMatchObject({
      fused: true,
      reflected: true,
    });
    expect(events.find((event) => event.type === 'reflect')).toBeTruthy();
    const dispel = events.find((event) => event.type === 'dispel');
    expect(dispel).toMatchObject({ points: SCORE_SHADE, multiplier: 1 });
  });

  it('fizzles without charge and never takes a spark below zero', () => {
    const core = new GameCore(makeLevel({ startCharge: 0 }));
    core.start();
    inject(core, 'shade', 1, PLAYER_Z - 0.1);
    core.drainEvents();
    core.pulse();
    expect(core.hud().charge).toBe(0);
    expect(core.hud().dispelled).toBe(0);
    expect(core.entities[0].resolved).toBe(false);
    expect(core.drainEvents().map((event) => event.type)).toEqual(['fizzle']);
  });

  it('enforces a short cooldown between pulses', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    inject(core, 'shade', 0, PLAYER_Z - 0.1);
    // This shade starts just outside reach and drifts in during the cooldown.
    inject(core, 'shade', 2, PLAYER_Z - PULSE_REACH_Z - 0.006);
    core.pulse();
    expect(core.hud().dispelled).toBe(1);
    advance(core, 0.03);
    core.pulse();
    expect(core.hud().dispelled).toBe(1);
    expect(core.hud().charge).toBe(BASE_LEVEL.startCharge - 1);
    advance(core, 0.35);
    core.pulse();
    expect(core.hud().dispelled).toBe(2);
    expect(core.hud().charge).toBe(BASE_LEVEL.startCharge - 2);
  });

  it('ignores False Stars, Gates and pickups inside a pulse', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    const gate = inject(core, 'gate', 1, PLAYER_Z - 0.1);
    const prism = inject(core, 'prism', 0, PLAYER_Z - 0.1);
    const star = inject(core, 'falseStar', 2, PLAYER_Z - 0.1);
    core.pulse();
    expect(gate.resolved).toBe(false);
    expect(prism.resolved).toBe(false);
    expect(star.resolved).toBe(true);
    expect(core.hud().dispelled).toBe(0);
    expect(core.hud().chain).toBe(0);
  });
});

describe('GameCore pickups, flow and hazards', () => {
  it('collects a prism in Pip’s lane, refills charge and adds Flow', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    inject(core, 'prism', 1, CROSS_Z);
    core.drainEvents();
    core.update(STEP);
    const events = core.drainEvents();
    expect(core.hud().prisms).toBe(1);
    expect(core.hud().charge).toBe(BASE_LEVEL.startCharge + 1);
    expect(core.hud().score).toBe(SCORE_PRISM);
    expect(core.hud().chain).toBe(1);
    expect(events.find((event) => event.type === 'collect')).toMatchObject({
      kind: 'prism',
      points: SCORE_PRISM,
      multiplier: 1,
    });
  });

  it('does not collect a prism in another lane', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    inject(core, 'prism', 0, CROSS_Z);
    core.update(STEP);
    expect(core.hud().prisms).toBe(0);
    expect(core.hud().charge).toBe(BASE_LEVEL.startCharge);
    expect(core.hud().chain).toBe(0);
  });

  it('caps charge at the maximum', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'], startCharge: MAX_CHARGE }));
    core.start();
    inject(core, 'prism', 1, CROSS_Z);
    core.update(STEP);
    expect(core.hud().charge).toBe(MAX_CHARGE);
  });

  it('collects motes for a smaller reward', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    inject(core, 'mote', 1, CROSS_Z);
    core.update(STEP);
    expect(core.hud().motes).toBe(1);
    expect(core.hud().score).toBe(SCORE_MOTE);
  });

  it('raises Flow every four clean actions and scores at the new multiplier', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    const values: number[] = [];
    let flowUps = 0;
    for (let i = 0; i < FLOW_STEP + 1; i += 1) {
      inject(core, 'prism', 1, CROSS_Z);
      core.update(STEP);
      for (const event of core.drainEvents()) {
        if (event.type === 'collect') values.push(event.points);
        if (event.type === 'flowUp') flowUps += 1;
      }
    }
    expect(values.slice(0, 4)).toEqual([50, 50, 50, 50]);
    expect(values[4]).toBe(100);
    expect(core.multiplier).toBe(2);
    expect(core.hud().maxMultiplier).toBe(2);
    expect(flowUps).toBe(1);
  });

  it('caps Flow at ×5', () => {
    const core = new GameCore(makeLevel({ tutorial: ['moteTrail'] }));
    core.start();
    for (let i = 0; i < 40; i += 1) {
      inject(core, 'prism', 1, CROSS_Z);
      core.update(STEP);
    }
    expect(core.multiplier).toBe(5);
    expect(core.hud().maxMultiplier).toBe(5);
  });

  it('a hit costs one ember, resets Flow and grants a short invulnerability window', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    inject(core, 'prism', 1, CROSS_Z);
    core.update(STEP);
    expect(core.hud().chain).toBe(1);

    inject(core, 'gate', 1, CROSS_Z);
    core.drainEvents();
    core.update(STEP);
    const events = core.drainEvents();
    expect(core.hud().hearts).toBe(2);
    expect(core.hud().hits).toBe(1);
    expect(core.hud().chain).toBe(0);
    expect(core.hud().invulnerable).toBe(true);
    expect(events.find((event) => event.type === 'hit')).toMatchObject({ kind: 'gate', hearts: 2 });

    // A second hazard crossing during invulnerability is harmless.
    inject(core, 'shade', 1, CROSS_Z);
    core.update(STEP);
    expect(core.hud().hearts).toBe(2);
    expect(core.hud().hits).toBe(1);
  });

  it('awards a clean slip past a gate or False Star', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    inject(core, 'gate', 0, CROSS_Z);
    inject(core, 'falseStar', 2, CROSS_Z);
    core.update(STEP);
    const events = core.drainEvents();
    expect(core.hud().hearts).toBe(3);
    expect(core.hud().dodges).toBe(2);
    expect(core.hud().score).toBe(15 + 25);
    expect(events.filter((event) => event.type === 'dodge')).toHaveLength(2);
  });

  it('passing a Shade in another lane is safe and scores nothing', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    inject(core, 'shade', 0, CROSS_Z);
    core.update(STEP);
    expect(core.hud().hearts).toBe(3);
    expect(core.hud().dodges).toBe(0);
    expect(core.hud().dispelled).toBe(0);
    expect(core.hud().score).toBe(0);
  });

  it('ends the run after three hits', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'], duration: 30 }));
    core.start();
    takeHit(core, 'gate');
    expect(core.hud().hearts).toBe(2);
    takeHit(core, 'shade');
    expect(core.hud().hearts).toBe(1);
    takeHit(core, 'falseStar');
    expect(core.hud().hearts).toBe(0);
    expect(core.outcome).toBe('lost');
    expect(core.running).toBe(false);
    expect(core.summary).toMatchObject({ won: false, rank: null, score: 0, bonus: 0 });
    const finalEvent = core.drainEvents().at(-1);
    expect(finalEvent?.type).toBe('gameover');
  });

  it('finishes at 100% progress with a completion bonus and events', () => {
    const level = makeLevel({ tutorial: ['breathe'], duration: 0.05 });
    const core = new GameCore(level);
    core.start();
    core.drainEvents();
    core.update(0.05);
    expect(core.progress).toBe(1);
    expect(core.outcome).toBe('won');
    expect(core.running).toBe(false);
    expect(core.summary).toMatchObject({
      won: true,
      bonus: 3 * 150 + 300,
      score: 750,
      rank: 'A',
      hearts: 3,
      hits: 0,
    });
    const events = core.drainEvents();
    expect(events.some((event) => event.type === 'complete')).toBe(true);
  });

  it('awards S rank for a no-hit, no-reflection run with at least ×3 Flow', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'], duration: 0.05 }));
    core.start();
    for (let i = 0; i < 8; i += 1) {
      inject(core, 'prism', 1, PLAYER_Z - 0.0002);
      core.update(0.001);
    }
    expect(core.multiplier).toBe(3);
    const elapsed = core.elapsedSeconds;
    core.update(0.05 - elapsed);
    expect(core.summary).toMatchObject({ won: true, rank: 'S', perfect: true, reflected: 0 });
  });

  it('clamps huge update steps so a background tab cannot skip collisions', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'] }));
    core.start();
    core.update(10);
    expect(core.elapsedSeconds).toBeLessThanOrEqual(0.05);
  });

  it('run summary is immutable after later calls', () => {
    const core = new GameCore(makeLevel({ tutorial: ['breathe'], duration: 0.05 }));
    core.start();
    core.update(0.05);
    const score = core.summary?.score;
    core.update(0.05);
    core.pulse();
    expect(core.summary?.score).toBe(score);
  });
});

describe('spawning and fairness', () => {
  it('only spawns valid entity types and keeps every row solvable', () => {
    const core = new GameCore(makeLevel({ tutorial: ['gatePair', 'slalom', 'trap', 'breathe'], duration: 60 }));
    core.start();
    advance(core, 1.5);
    // Check the early tutorial rows while they are still in flight.
    const rows = new Map<number, Entity[]>();
    for (const entity of core.entities) {
      if (entity.z >= PLAYER_Z || entity.z < 0.01) continue;
      const key = Math.round(entity.z * 100);
      const group = rows.get(key) ?? [];
      group.push(entity);
      rows.set(key, group);
    }
    for (const row of rows.values()) {
      const hazards = row.filter((entity) => entity.type !== 'prism' && entity.type !== 'mote');
      const hazardLanes = new Set(hazards.map((entity) => entity.lane));
      expect(hazardLanes.size).toBeLessThanOrEqual(2);
      const pickups = row.filter((entity) => entity.type === 'prism' || entity.type === 'mote');
      if (hazards.length > 0 && hazards[0].type !== 'gate' && hazards.every((h) => h.type === 'shade')) {
        expect(hazards.length).toBeLessThanOrEqual(2);
      }
      expect(pickups.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('spawns only on the rail and despawns old entities', () => {
    const core = new GameCore(BASE_LEVEL);
    core.start();
    advance(core, 4);
    expect(core.entities.length).toBeGreaterThan(0);
    for (const entity of core.entities) {
      expect(entity.z).toBeGreaterThanOrEqual(0);
      expect(entity.z).toBeLessThanOrEqual(DESPAWN_Z);
    }
  });

  it('Drifters sway but stay within their own lane corridor', () => {
    for (let age = 0; age < 20; age += 0.25) {
      for (const phase of [0, 1, 2, 3, 4, 5]) {
        expect(Math.abs(drifterOffset(age, phase))).toBeLessThanOrEqual(0.27);
      }
    }
  });

  it('every route is beatable by a careful lane-reading autopilot with zero hits', () => {
    for (const level of LEVELS) {
      const { core, summary } = autopilot(level);
      expect(summary.won, `level ${level.id} should be won`).toBe(true);
      expect(summary.hits, `level ${level.id} should be hitless`).toBe(0);
      expect(summary.hearts).toBe(3);
      expect(summary.rank).toBe('S');
      expect(summary.score).toBeGreaterThan(1000);
      expect(core.entities.length).toBeLessThanOrEqual(40);
    }
  });

  it('is deterministic for the same seed', () => {
    const a = new GameCore(LEVELS[2]);
    const b = new GameCore(LEVELS[2]);
    a.start();
    b.start();
    advance(a, 9);
    advance(b, 9);
    const signature = (core: GameCore) =>
      core.entities.map((entity) => `${entity.type}:${entity.lane}:${entity.z.toFixed(4)}`);
    expect(signature(a)).toEqual(signature(b));
    expect(a.hud().score).toBe(b.hud().score);
  });
});
