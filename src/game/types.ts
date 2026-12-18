export type Lane = 0 | 1 | 2;

export type HazardType = 'shade' | 'drifter' | 'gate' | 'falseStar';
export type PickupType = 'prism' | 'mote';
export type EntityType = HazardType | PickupType;

export type EntityResult =
  | 'dispelled'
  | 'reflected'
  | 'hit'
  | 'dodged'
  | 'collected'
  | 'missed';

export interface Entity {
  id: number;
  type: EntityType;
  lane: Lane;
  z: number;
  prevZ: number;
  age: number;
  resolved: boolean;
  result?: EntityResult;
  resolvedAt: number;
  swayPhase: number;
}

export type RowKind =
  | 'breathe'
  | 'oneShade'
  | 'twinShades'
  | 'prismRun'
  | 'moteTrail'
  | 'gateWeave'
  | 'gatePair'
  | 'trap'
  | 'slalom'
  | 'drifterPair';

export type Rank = 'S' | 'A' | 'B';

export interface LevelTheme {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  auroraA: string;
  auroraB: string;
  moon: string;
  moonShade: string;
  ring: string;
  island: string;
  islandEdge: string;
  cloud: string;
  ribbon: string;
  ribbonEdge: string;
  glint: string;
  accent: string;
  portal: string;
}

export interface LevelSurge {
  from: number;
  gapFactor: number;
  weightBoost: Partial<Record<RowKind, number>>;
}

export interface LevelConfig {
  id: number;
  chapter: string;
  name: string;
  tagline: string;
  blurb: string;
  story: string;
  debrief: string;
  duration: number;
  pace: number;
  gapFactor: number;
  startCharge: number;
  weights: Partial<Record<RowKind, number>>;
  tutorial: RowKind[];
  surge?: LevelSurge;
  showcase: EntityType[];
  tips: string[];
  theme: LevelTheme;
  rootMidi: number;
  curvePhase: number;
  seed: number;
}

export interface HudStats {
  levelId: number;
  score: number;
  hearts: number;
  maxHearts: number;
  charge: number;
  maxCharge: number;
  chain: number;
  flowStep: number;
  flowLength: number;
  multiplier: number;
  progress: number;
  elapsed: number;
  duration: number;
  hits: number;
  dispelled: number;
  prisms: number;
  motes: number;
  dodges: number;
  reflected: number;
  maxMultiplier: number;
  running: boolean;
  started: boolean;
  finished: boolean;
  invulnerable: boolean;
  cooldown: number;
}

export interface ResultSummary {
  levelId: number;
  won: boolean;
  score: number;
  baseScore: number;
  bonus: number;
  hearts: number;
  maxHearts: number;
  hits: number;
  dispelled: number;
  prisms: number;
  motes: number;
  dodges: number;
  reflected: number;
  maxMultiplier: number;
  elapsed: number;
  rank: Rank | null;
  perfect: boolean;
}

interface EventBase {
  id?: number;
  xLane?: number;
  z?: number;
}

export type GameEvent =
  | ({ type: 'move'; lane: Lane } & EventBase)
  | ({ type: 'pulse'; fused: boolean; reflected: boolean } & EventBase)
  | ({ type: 'fizzle' } & EventBase)
  | ({
      type: 'dispel';
      id: number;
      kind: 'shade' | 'drifter';
      xLane: number;
      z: number;
      points: number;
      multiplier: number;
    } & EventBase)
  | ({
      type: 'collect';
      id: number;
      kind: PickupType;
      xLane: number;
      z: number;
      points: number;
      multiplier: number;
    } & EventBase)
  | ({ type: 'reflect'; id: number; xLane: number; z: number } & EventBase)
  | ({
      type: 'hit';
      id: number;
      kind: HazardType;
      xLane: number;
      z: number;
      hearts: number;
    } & EventBase)
  | ({
      type: 'dodge';
      id: number;
      kind: 'gate' | 'falseStar';
      xLane: number;
      z: number;
      points: number;
      multiplier: number;
    } & EventBase)
  | ({ type: 'flowUp'; multiplier: number } & EventBase)
  | ({ type: 'complete'; summary: ResultSummary } & EventBase)
  | ({ type: 'gameover'; summary: ResultSummary } & EventBase);

export interface SaveBest {
  score: number;
  rank: Rank;
  maxMultiplier: number;
  elapsed: number;
}

export interface SaveData {
  version: 1;
  unlocked: number;
  soundOn: boolean;
  best: Record<number, SaveBest>;
}

export type EngineMode = 'attract' | 'game';
export type AttractVariant = 'menu' | 'map';
