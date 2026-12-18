import { AudioEngine, type SfxName } from './audio';
import { PLAYER_Z } from './constants';
import { GameCore } from './core';
import { getLevel } from './levels';
import { Renderer, type FxParticle, type FxFloater, type GameFx } from './renderer';
import type {
  AttractVariant,
  EngineMode,
  GameEvent,
  HudStats,
  Lane,
  LevelConfig,
  LevelTheme,
  ResultSummary,
} from './types';

interface EngineOptions {
  onHud?: (stats: HudStats | null) => void;
  onFinished?: (levelId: number, summary: ResultSummary) => void;
}

const MAX_PARTICLES = 420;
const MAX_FLOATERS = 18;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function freshFx(): GameFx {
  return {
    time: 0,
    playerLane: 1,
    playerTilt: 0,
    invulnerable: 0,
    pulseAge: null,
    shakeX: 0,
    shakeY: 0,
    flash: 0,
    flashColor: '#ff6b9d',
    particles: [],
    floaters: [],
    scrollZ: 0,
    paused: false,
    started: false,
    reducedMotion: false,
  };
}

/**
 * Owns the animation loop, canvas renderer, music and visual effects.
 * Gameplay rules live in GameCore; this class turns events into juice.
 */
export class GameEngine {
  onHud: ((stats: HudStats | null) => void) | null = null;
  onFinished: ((levelId: number, summary: ResultSummary) => void) | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: Renderer;
  private readonly audio = new AudioEngine();
  private readonly reducedMotionQuery: MediaQueryList | null;

  private raf = 0;
  private lastFrame = 0;
  private mode: EngineMode = 'attract';
  private core: GameCore | null = null;
  private level: LevelConfig | null = null;
  private theme: LevelTheme = getLevel(1).theme;
  private attractVariant: AttractVariant = 'menu';
  private fx: GameFx = freshFx();
  private fxClock = 0;
  private paused = false;
  private notified = false;
  private pendingFinish: { levelId: number; summary: ResultSummary; delay: number } | null = null;
  private hudAccumulator = 0;
  private burstScale = 1;
  private reducedMotion = false;
  private soundOn = true;
  private observer: ResizeObserver | null = null;

  private readonly handleResize = (): void => this.resize();
  private readonly handleReducedMotion = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
  };
  private readonly frame = (now: number): void => this.tick(now);

  constructor(canvas: HTMLCanvasElement, options: EngineOptions = {}) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.onHud = options.onHud ?? null;
    this.onFinished = options.onFinished ?? null;

    this.reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this.reducedMotion = this.reducedMotionQuery?.matches ?? false;
    this.reducedMotionQuery?.addEventListener?.('change', this.handleReducedMotion);

    this.resize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.handleResize);
      this.observer.observe(canvas);
    }

    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // --------------------------------------------------------------- controls

  showAttract(theme: LevelTheme, variant: AttractVariant): void {
    this.mode = 'attract';
    this.core = null;
    this.level = null;
    this.theme = theme;
    this.attractVariant = variant;
    this.paused = false;
    this.notified = false;
    this.pendingFinish = null;
    this.audio.stopMusic();
    this.audio.duck(false);
    this.onHud?.(null);
  }

  startLevel(level: LevelConfig): void {
    this.level = level;
    this.theme = level.theme;
    this.core = new GameCore(level);
    this.fx = freshFx();
    this.fx.reducedMotion = this.reducedMotion;
    this.fxClock = 0;
    this.paused = false;
    this.notified = false;
    this.pendingFinish = null;
    this.hudAccumulator = 0;
    this.mode = 'game';
    this.audio.stopMusic();
    this.audio.duck(false);
    this.pushHud(true);
  }

  beginFlight(): void {
    const core = this.core;
    const level = this.level;
    if (!core || !level || core.started) return;
    core.start();
    this.fx.started = true;
    this.fxClock = 0;
    this.audio.duck(false);
    this.audio.startMusic(level.rootMidi, clamp((level.id - 1) / 4, 0.12, 1));
    this.pushHud(true);
  }

  pause(): boolean {
    const core = this.core;
    if (this.mode !== 'game' || !core || !core.started || core.finished || this.paused) return false;
    this.paused = true;
    this.fx.paused = true;
    this.audio.duck(true);
    return true;
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.fx.paused = false;
    this.audio.duck(false);
  }

  isPaused(): boolean {
    return this.paused;
  }

  isFlightStarted(): boolean {
    return Boolean(this.core?.started);
  }

  /** Push the latest HUD values immediately (used when the HUD first mounts). */
  refreshHud(): void {
    this.pushHud(true);
  }

  setSoundOn(value: boolean): void {
    this.soundOn = value;
    this.audio.setEnabled(value);
  }

  playUiSound(name: SfxName = 'ui'): void {
    if (this.soundOn) this.audio.sfx(name);
  }

  shift(direction: -1 | 1): void {
    if (this.mode !== 'game' || this.paused) return;
    this.core?.shift(direction);
  }

  pulse(): void {
    if (this.mode !== 'game' || this.paused) return;
    this.core?.pulse();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.observer?.disconnect();
    this.reducedMotionQuery?.removeEventListener?.('change', this.handleReducedMotion);
    this.audio.dispose();
    this.onHud = null;
    this.onFinished = null;
  }

  // ------------------------------------------------------------------ loop

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || window.innerWidth || 1;
    const height = rect.height || window.innerHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.resize(width, height, dpr);
    this.burstScale = clamp(Math.min(width, height) / 800, 0.72, 1.25);
  }

  private tick(now: number): void {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0, 0, 0.05);

    if (this.mode === 'attract' || !this.core || !this.level) {
      this.renderer.renderAttract(this.theme, now / 1000, this.attractVariant, this.reducedMotion);
    } else {
      this.stepGame(dt);
      this.renderer.renderGame(this.level, this.core, this.fx);
    }

    this.raf = requestAnimationFrame(this.frame);
  }

  private stepGame(dt: number): void {
    const core = this.core;
    const level = this.level;
    if (!core || !level) return;
    const fx = this.fx;
    fx.reducedMotion = this.reducedMotion;

    if (!this.paused) {
      this.fxClock += dt;
      fx.time = this.fxClock;

      if (core.running) {
        core.update(dt);
        fx.scrollZ += core.zSpeed * dt;
        this.handleEvents(core.drainEvents());
      } else if (core.started && core.finished) {
        // Drain any remaining events once, then let effects settle under the result card.
        this.handleEvents(core.drainEvents());
      }

      if (!core.started) fx.scrollZ += 0.09 * dt;

      // Smooth visual lane transition toward the logical lane.
      if (core.started) {
        const target = core.playerLane;
        const blend = 1 - Math.exp(-24 * dt);
        fx.playerLane += (target - fx.playerLane) * blend;
        fx.playerTilt = clamp((target - fx.playerLane) * 0.34, -0.24, 0.24);
      } else {
        fx.playerLane += (1 - fx.playerLane) * (1 - Math.exp(-8 * dt));
        fx.playerTilt *= Math.exp(-8 * dt);
      }

      fx.invulnerable = core.invulnerableLeft;
      this.updateEffects(dt);

      if (this.pendingFinish) {
        this.pendingFinish.delay -= dt;
        if (this.pendingFinish.delay <= 0) {
          const { levelId, summary } = this.pendingFinish;
          this.pendingFinish = null;
          this.onFinished?.(levelId, summary);
        }
      }
    }

    this.pushHud(false, dt);
  }

  private updateEffects(dt: number): void {
    const fx = this.fx;

    if (fx.pulseAge != null) {
      fx.pulseAge += dt;
      if (fx.pulseAge > 0.46) fx.pulseAge = null;
    }

    const shakeDecay = Math.exp(-8.5 * dt);
    fx.shakeX *= shakeDecay;
    fx.shakeY *= shakeDecay;
    if (Math.abs(fx.shakeX) < 0.05) fx.shakeX = 0;
    if (Math.abs(fx.shakeY) < 0.05) fx.shakeY = 0;
    fx.flash = Math.max(0, fx.flash - dt * 3.4);

    const particles = fx.particles;
    let write = 0;
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      particles[write] = p;
      write += 1;
    }
    particles.length = write;

    const floaters = fx.floaters;
    let fWrite = 0;
    for (let i = 0; i < floaters.length; i += 1) {
      const f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) continue;
      f.y += f.vy * dt;
      f.vy *= Math.exp(-1.5 * dt);
      floaters[fWrite] = f;
      fWrite += 1;
    }
    floaters.length = fWrite;
  }

  private pushHud(force: boolean, dt = 0): void {
    const core = this.core;
    if (!core || !this.onHud) return;
    this.hudAccumulator += dt;
    if (!force && this.hudAccumulator < 1 / 30) return;
    this.hudAccumulator = 0;
    this.onHud(core.hud());
  }

  // --------------------------------------------------------------- effects

  private handleEvents(events: GameEvent[]): void {
    for (const event of events) this.handleEvent(event);

    const core = this.core;
    const level = this.level;
    if (core?.summary && !this.notified && !this.paused) {
      this.notified = true;
      // A short beat of breathing room lets the final particles and fanfare read.
      this.pendingFinish = {
        levelId: level?.id ?? core.summary.levelId,
        summary: { ...core.summary },
        delay: core.summary.won ? 0.72 : 0.95,
      };
    }
  }

  private handleEvent(event: GameEvent): void {
    const core = this.core;
    const level = this.level;
    if (!core || !level) return;
    const fx = this.fx;

    switch (event.type) {
      case 'move':
        this.audio.sfx('move');
        break;
      case 'pulse': {
        fx.pulseAge = 0;
        this.audio.sfx('kindle');
        const pt = this.renderer.playerPoint(level, core, fx.playerLane);
        this.burst(pt.x, pt.y - 24 * pt.unit, ['#ffd36e', '#fff2c4', '#8fefff'], 10, 70, 240, {
          direction: 'up',
          gravity: 40,
          sparkChance: 0.5,
          scale: 1,
        });
        break;
      }
      case 'fizzle': {
        this.audio.sfx('fizzle');
        const pt = this.renderer.playerPoint(level, core, fx.playerLane);
        this.addFloater(pt.x, pt.y - 106 * pt.unit, 'NO SPARK', '#ffd8cc', 21);
        this.addShake(3);
        break;
      }
      case 'dispel': {
        const pt = this.renderer.effectPoint(level, core, event.xLane, event.z);
        this.audio.sfx('dispel');
        this.burst(pt.x, pt.y - 6 * pt.unit, ['#ffd36e', '#ff9b6b', '#a78bff', '#fff2cf'], 22, 80, 300, {
          gravity: 150,
          sparkChance: 0.36,
        });
        this.addFloater(pt.x, pt.y - 54 * pt.unit, `+${event.points}`, '#ffe08a', 26);
        break;
      }
      case 'collect': {
        const pt = this.renderer.effectPoint(level, core, event.xLane, event.z);
        if (event.kind === 'prism') {
          this.audio.sfx('prism');
          this.burst(pt.x, pt.y - 8 * pt.unit, ['#8fefff', '#ffffff', '#ff9bd4', '#b8a6ff'], 20, 80, 310, {
            gravity: 90,
            sparkChance: 0.45,
          });
          this.addFloater(pt.x, pt.y - 52 * pt.unit, `+${event.points}`, '#bff6ff', 25);
        } else {
          this.audio.sfx('mote');
          this.burst(pt.x, pt.y - 4 * pt.unit, ['#ffe08a', '#fff4df'], 8, 50, 190, {
            gravity: 60,
            sparkChance: 0.3,
          });
          this.addFloater(pt.x, pt.y - 42 * pt.unit, `+${event.points}`, '#ffe8b0', 18);
        }
        break;
      }
      case 'reflect': {
        const pt = this.renderer.effectPoint(level, core, event.xLane, event.z);
        this.audio.sfx('reflect');
        this.burst(pt.x, pt.y, ['#ff7fae', '#ffffff', '#c9b8ff', '#ff5d8f'], 28, 100, 340, {
          gravity: 130,
          sparkChance: 0.55,
        });
        this.addFloater(pt.x, pt.y - 58 * pt.unit, 'REFLECTED!', '#ff9bc0', 26);
        this.flash('#ff6b9d', 0.85);
        this.addShake(11);
        break;
      }
      case 'hit': {
        this.audio.sfx('hit');
        const pt = this.renderer.playerPoint(level, core, fx.playerLane);
        this.burst(pt.x, pt.y - 22 * pt.unit, ['#ff6884', '#ffb36b', '#fff1d6', '#7a3f78'], 30, 110, 370, {
          gravity: 260,
          sparkChance: 0.25,
        });
        if (event.xLane != null && event.z != null) {
          const hitPt = this.renderer.effectPoint(level, core, event.xLane, event.z);
          this.burst(hitPt.x, hitPt.y - 8 * hitPt.unit, ['#ff6884', '#ffd4df'], 12, 90, 260, {
            gravity: 180,
          });
        }
        this.addFloater(
          pt.x,
          pt.y - 104 * pt.unit,
          event.hearts > 0 ? 'EMBER LOST' : 'OUT OF LIGHT',
          '#ffb8b8',
          24,
        );
        this.flash('#ff5777', 1);
        this.addShake(18);
        break;
      }
      case 'dodge': {
        const pt = this.renderer.effectPoint(level, core, event.xLane, event.z);
        this.audio.sfx('slip');
        this.burst(pt.x, pt.y - 6 * pt.unit, ['#ffe08a', '#bff6ff', '#ffffff'], 7, 45, 160, {
          gravity: 40,
          sparkChance: 0.4,
        });
        this.addFloater(pt.x, pt.y - 40 * pt.unit, `+${event.points}`, '#dff5ff', 18);
        break;
      }
      case 'flowUp': {
        const pt = this.renderer.playerPoint(level, core, fx.playerLane);
        this.audio.sfx('flow');
        this.addFloater(pt.x, pt.y - 128 * pt.unit, `FLOW ×${event.multiplier}`, '#ffd36e', 30, 1.05);
        this.burst(pt.x, pt.y - 34 * pt.unit, ['#ffd36e', '#fff2c4', '#8fefff'], 16, 90, 260, {
          gravity: 20,
          sparkChance: 0.7,
          direction: 'up',
        });
        break;
      }
      case 'complete': {
        this.audio.stopMusic();
        this.audio.sfx('complete');
        const pt = this.renderer.playerPoint(level, core, fx.playerLane);
        this.addFloater(pt.x, pt.y - 130 * pt.unit, 'SKYHEART LIT', '#ffe39a', 32, 1.15);
        this.burst(pt.x, pt.y - 34 * pt.unit, ['#ffd36e', '#8fefff', '#ff9bd4', '#ffffff'], 44, 120, 430, {
          gravity: -30,
          sparkChance: 0.65,
          direction: 'up',
        });
        this.flash('#ffe39a', 0.7);
        break;
      }
      case 'gameover': {
        this.audio.stopMusic();
        this.audio.sfx('fail');
        this.flash('#6f5aa8', 0.9);
        this.addShake(8);
        break;
      }
      default:
        break;
    }
  }

  private flash(color: string, strength: number): void {
    this.fx.flashColor = color;
    this.fx.flash = Math.max(this.fx.flash, strength);
  }

  private addShake(magnitude: number): void {
    const factor = (this.reducedMotion ? 0.25 : 1) * this.burstScale;
    const angle = Math.random() * Math.PI * 2;
    this.fx.shakeX = Math.cos(angle) * magnitude * factor;
    this.fx.shakeY = Math.sin(angle) * magnitude * factor;
  }

  private addFloater(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    life = 0.95,
  ): void {
    const width = this.canvas.getBoundingClientRect().width || window.innerWidth || 1000;
    const height = this.canvas.getBoundingClientRect().height || window.innerHeight || 800;
    const floater: FxFloater = {
      x: clamp(x, 78, Math.max(78, width - 78)),
      y: clamp(y, 108, Math.max(108, height - 150)),
      text,
      color,
      life,
      maxLife: life,
      size: size * Math.max(0.82, this.burstScale),
      vy: -74 * this.burstScale,
    };
    this.fx.floaters.push(floater);
    if (this.fx.floaters.length > MAX_FLOATERS) {
      this.fx.floaters.splice(0, this.fx.floaters.length - MAX_FLOATERS);
    }
  }

  private burst(
    x: number,
    y: number,
    colors: string[],
    count: number,
    speedMin: number,
    speedMax: number,
    options: {
      gravity?: number;
      sparkChance?: number;
      direction?: 'radial' | 'up';
      scale?: number;
    } = {},
  ): void {
    const reduce = this.reducedMotion ? 0.5 : 1;
    const total = Math.max(3, Math.round(count * reduce));
    const scale = this.burstScale * (options.scale ?? 1);
    const gravity = options.gravity ?? 200;
    const sparkChance = options.sparkChance ?? 0.25;

    for (let i = 0; i < total; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (speedMin + Math.random() * (speedMax - speedMin)) * scale;
      const lift = options.direction === 'up' ? speed * 0.55 : 0;
      const particle: FxParticle = {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - lift,
        life: 0.42 + Math.random() * 0.52,
        maxLife: 0,
        size: (2 + Math.random() * 3.8) * scale,
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: gravity * scale,
        drag: 1.9,
        kind: Math.random() < sparkChance ? 'spark' : 'dot',
      };
      particle.maxLife = particle.life;
      this.fx.particles.push(particle);
    }

    if (this.fx.particles.length > MAX_PARTICLES) {
      this.fx.particles.splice(0, this.fx.particles.length - MAX_PARTICLES);
    }
  }

  // ------------------------------------------------------------- lane helper

  /** Exposed for pointer gestures: true when the press started inside the rail. */
  laneFromX(x: number): Lane {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || window.innerWidth || 1;
    const spacing = Math.min(width * 0.25, 190);
    const lane = Math.round((x - width / 2) / spacing) + 1;
    return clamp(lane, 0, 2) as Lane;
  }
}

export { PLAYER_Z };
