import { PLAYER_Z } from './constants';
import { entityDisplayLane, isHazard, type GameCore } from './core';
import { mulberry32 } from './rng';
import type { AttractVariant, Entity, LevelConfig, LevelTheme } from './types';

export interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  kind: 'dot' | 'spark';
}

export interface FxFloater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
  vy: number;
}

export interface GameFx {
  time: number;
  playerLane: number;
  playerTilt: number;
  invulnerable: number;
  pulseAge: number | null;
  shakeX: number;
  shakeY: number;
  flash: number;
  flashColor: string;
  particles: FxParticle[];
  floaters: FxFloater[];
  scrollZ: number;
  paused: boolean;
  started: boolean;
  reducedMotion: boolean;
}

interface Metrics {
  w: number;
  h: number;
  cx: number;
  spacing: number;
  horizonY: number;
  D: number;
  playerY: number;
  unit: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

interface Dust {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  drift: number;
  hue: 'gold' | 'cyan' | 'rose';
}

interface Pt {
  x: number;
  y: number;
}

const TAU = Math.PI * 2;
const PERSP_PLAYER = 0.16 + 0.84 * Math.pow(PLAYER_Z, 1.18);
const STAR_TINTS = ['#fff6e8', '#ffe1bd', '#c5ebff', '#ffd4e6', '#ffffff'];

const ISLANDS = [
  { x: 0.085, y: -0.004, size: 0.95, beacon: true },
  { x: 0.255, y: -0.048, size: 0.64, beacon: false },
  { x: 0.535, y: 0.006, size: 0.48, beacon: true },
  { x: 0.915, y: -0.038, size: 0.82, beacon: false },
  { x: 0.685, y: -0.075, size: 0.42, beacon: true },
];

const CLOUD_BLOBS = [0.04, 0.22, 0.41, 0.6, 0.78, 0.93, 0.14];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((char) => char + char)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const toHex = (value: number) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0');
  return `#${toHex(lerp(ar, br, t))}${toHex(lerp(ag, bg, t))}${toHex(lerp(ab, bb, t))}`;
}

function persp(z: number): number {
  return (0.16 + 0.84 * Math.pow(Math.max(z, 0), 1.18)) / PERSP_PLAYER;
}

function curveAt(z: number, progress: number, phase: number, w: number): number {
  return Math.sin(progress * 3.0 + z * 2.6 + phase) * w * 0.032 * z * z;
}

function laneXAt(z: number, laneFloat: number, progress: number, phase: number, m: Metrics): number {
  return m.cx + curveAt(z, progress, phase, m.w) + (laneFloat - 1) * m.spacing * persp(z);
}

function yAt(z: number, m: Metrics): number {
  return m.horizonY + m.D * z;
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  if (radius <= 0 || alpha <= 0) return;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, rgba(color, alpha));
  gradient.addColorStop(0.45, rgba(color, alpha * 0.4));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number,
  rotation = 0,
): void {
  if (size <= 0 || alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU;
    const radius = i % 2 === 0 ? size : size * 0.2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function starPath(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private readonly stars: Star[] = [];
  private readonly dust: Dust[] = [];
  private readonly islandSeeds: Array<{ phase: number; speck: number }> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D is not supported in this browser.');
    this.ctx = context;

    const starRng = mulberry32(9271);
    for (let i = 0; i < 150; i += 1) {
      this.stars.push({
        x: starRng(),
        y: Math.pow(starRng(), 1.25) * 0.82,
        r: 0.45 + Math.pow(starRng(), 2.4) * 2.0,
        phase: starRng() * TAU,
        speed: 0.5 + starRng() * 2.2,
        tint: STAR_TINTS[Math.floor(starRng() * STAR_TINTS.length)],
      });
    }

    const dustRng = mulberry32(5115);
    for (let i = 0; i < 34; i += 1) {
      const pick = dustRng();
      this.dust.push({
        x: dustRng(),
        y: 0.12 + dustRng() * 0.72,
        size: 1.2 + dustRng() * 3.4,
        phase: dustRng() * TAU,
        speed: 0.35 + dustRng() * 0.9,
        drift: (dustRng() - 0.5) * 0.03,
        hue: pick < 0.45 ? 'gold' : pick < 0.8 ? 'cyan' : 'rose',
      });
    }

    const islandRng = mulberry32(8802);
    for (let i = 0; i < ISLANDS.length; i += 1) {
      this.islandSeeds.push({ phase: islandRng() * TAU, speck: islandRng() });
    }
  }

  resize(width: number, height: number, dpr: number): void {
    this.w = Math.max(1, width);
    this.h = Math.max(1, height);
    this.dpr = clamp(dpr, 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  // ---------------------------------------------------------------- metrics

  private metrics(): Metrics {
    const { w, h } = this;
    const spacing = Math.min(w * 0.25, 190);
    const cx = w / 2;
    const horizonY = h * 0.18;
    const D = h - horizonY;
    const playerY = horizonY + D * PLAYER_Z;
    return { w, h, cx, spacing, horizonY, D, playerY, unit: spacing / 100 };
  }

  private resetTransform(): CanvasRenderingContext2D {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    return ctx;
  }

  // -------------------------------------------------------------- attract

  renderAttract(
    theme: LevelTheme,
    time: number,
    variant: AttractVariant,
    reducedMotion: boolean,
  ): void {
    const ctx = this.resetTransform();
    const m = this.metrics();
    const anim = reducedMotion ? time * 0.25 : time;

    this.drawBackdrop(theme, anim, m, m);

    if (variant === 'map') {
      this.drawMapMotes(theme, anim, m, reducedMotion);
      this.drawVignette(theme, m);
      return;
    }

    const landscape = m.w > m.h * 1.05;
    const heroX = landscape ? m.w * 0.725 : m.w * 0.76;
    const heroY = landscape ? m.h * 0.605 : m.h * 0.195;
    const heroU = landscape
      ? clamp(Math.min(m.w / 430, m.h / 290), 1.2, 3.25)
      : clamp(m.w / 380, 0.9, 1.5);

    this.drawAttractRibbon(theme, anim, m, heroX, heroY, landscape);

    // A pair of drifting prisms for Pip to chase.
    const gemTime = anim * 1.8;
    this.drawPrism(
      ctx,
      heroX - (landscape ? 150 : 92) * (heroU / 2),
      heroY - (landscape ? 120 : 72) * (heroU / 2) + Math.sin(gemTime) * 9,
      heroU * 0.82,
      anim,
      3,
      1,
    );
    this.drawPrism(
      ctx,
      heroX + (landscape ? 150 : 86) * (heroU / 2),
      heroY - (landscape ? 15 : 112) * (heroU / 2) + Math.sin(gemTime + 1.3) * 7,
      heroU * 0.56,
      anim,
      8,
      0.95,
    );
    this.drawMote(
      ctx,
      heroX - (landscape ? 60 : 30),
      heroY - (landscape ? 185 : 128) * (heroU / 2) + Math.sin(gemTime * 0.8) * 6,
      heroU * 0.72,
      anim,
      4,
      0.9,
    );

    // Soft halo behind the hero so it reads over any sky.
    glow(ctx, heroX, heroY - 28 * heroU, 96 * heroU, theme.accent, 0.12);

    this.drawPipRider(
      ctx,
      heroX + Math.sin(anim * 0.9) * 10,
      heroY + Math.cos(anim * 1.25) * 8,
      heroU,
      -0.1 + Math.sin(anim * 0.8) * 0.05,
      anim,
      1,
      null,
    );

    // Foreground dust.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const speck of this.dust) {
      const t = anim * speck.speed + speck.phase;
      const x = ((speck.x + Math.sin(t * 0.5) * 0.01 + anim * speck.drift * 0.04 + 1) % 1) * m.w;
      const y = m.h - (((speck.y * m.h - anim * 9 * speck.speed) % m.h) + m.h) % m.h;
      const color = speck.hue === 'gold' ? '#ffd36e' : speck.hue === 'cyan' ? '#7fe7ff' : '#ff9bc5';
      const alpha = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.7));
      glow(ctx, x, y, speck.size * 5, color, alpha * 0.55);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, speck.size * 0.65, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    this.drawVignette(theme, m);
  }

  private drawAttractRibbon(
    theme: LevelTheme,
    time: number,
    m: Metrics,
    heroX: number,
    heroY: number,
    landscape: boolean,
  ): void {
    const ctx = this.ctx;
    const pts = landscape
      ? {
          sx: -40,
          sy: m.h * 0.88,
          c1x: m.w * 0.24,
          c1y: m.h * 0.72,
          c2x: m.w * 0.5,
          c2y: m.h * 0.78,
          ex: m.w * 1.04,
          ey: m.h * 0.3,
        }
      : {
          sx: -50,
          sy: m.h * 0.48,
          c1x: m.w * 0.22,
          c1y: m.h * 0.42,
          c2x: m.w * 0.4,
          c2y: m.h * 0.1,
          ex: m.w * 1.05,
          ey: m.h * 0.26,
        };

    ctx.save();
    ctx.lineCap = 'round';
    const strokeCurve = () => {
      ctx.beginPath();
      ctx.moveTo(pts.sx, pts.sy);
      ctx.bezierCurveTo(pts.c1x, pts.c1y, heroX - m.w * 0.15, heroY + m.h * 0.12, heroX, heroY + 10);
      ctx.bezierCurveTo(heroX + m.w * 0.1, heroY - m.h * 0.04, pts.ex - m.w * 0.1, pts.ey + m.h * 0.05, pts.ex, pts.ey);
    };

    const grad = ctx.createLinearGradient(0, m.h * 0.5, m.w, m.h * 0.3);
    grad.addColorStop(0, rgba(theme.ribbon, 0));
    grad.addColorStop(0.28, rgba(theme.ribbon, 0.55));
    grad.addColorStop(0.62, rgba(theme.ribbonEdge, 0.85));
    grad.addColorStop(1, rgba(theme.accent, 0));

    ctx.globalCompositeOperation = 'lighter';
    strokeCurve();
    ctx.strokeStyle = rgba(theme.ribbon, 0.12);
    ctx.lineWidth = 28;
    ctx.stroke();
    strokeCurve();
    ctx.strokeStyle = rgba(theme.ribbon, 0.22);
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    strokeCurve();
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    strokeCurve();
    ctx.setLineDash([3, 15]);
    ctx.lineDashOffset = -time * 46;
    ctx.strokeStyle = rgba(theme.glint, 0.72);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawMapMotes(
    theme: LevelTheme,
    time: number,
    m: Metrics,
    reducedMotion: boolean,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    for (const speck of this.dust) {
      const t = time * (reducedMotion ? 0.2 : 0.45) * speck.speed + speck.phase;
      const x = ((speck.x + Math.sin(t * 0.4) * 0.02 + 1) % 1) * m.w;
      const y = ((speck.y + t * 0.012) % 1) * m.h;
      const color = speck.hue === 'gold' ? theme.accent : speck.hue === 'cyan' ? theme.ribbon : '#ff9bc5';
      ctx.globalAlpha = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(t * 1.4));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, speck.size * 0.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // --------------------------------------------------------------- backdrop

  private drawBackdrop(theme: LevelTheme, time: number, m: Metrics, _scope: Metrics): void {
    const ctx = this.ctx;
    const { w, h } = m;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(0.11, theme.skyMid);
    sky.addColorStop(0.18, theme.skyHorizon);
    sky.addColorStop(0.31, mixHex(theme.skyHorizon, theme.skyMid, 0.66));
    sky.addColorStop(0.56, mixHex(theme.skyMid, theme.skyTop, 0.38));
    sky.addColorStop(1, mixHex(theme.skyTop, '#02030f', 0.68));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Aurora veils.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i += 1) {
      const baseY = h * (0.055 + i * 0.03);
      const thickness = h * (0.052 + i * 0.014);
      ctx.beginPath();
      for (let x = -50; x <= w + 50; x += 42) {
        const y =
          baseY +
          Math.sin(x * 0.0042 + time * 0.1 + i * 1.9) * h * 0.03 +
          Math.sin(x * 0.0021 - time * 0.07 + i) * h * 0.018;
        if (x === -50) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = w + 50; x >= -50; x -= 42) {
        const y =
          baseY +
          thickness +
          Math.sin(x * 0.0034 + time * 0.12 + i * 1.3) * h * 0.032;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, rgba(theme.auroraA, 0));
      g.addColorStop(0.28, rgba(theme.auroraA, 0.15));
      g.addColorStop(0.62, rgba(theme.auroraB, 0.12));
      g.addColorStop(1, rgba(theme.auroraB, 0));
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();

    // Stars.
    for (const star of this.stars) {
      const twinkle = 0.45 + 0.4 * Math.sin(time * star.speed + star.phase);
      const alpha = Math.max(0.08, 0.25 + twinkle);
      const x = star.x * w;
      const y = star.y * h;
      ctx.fillStyle = rgba(star.tint, alpha);
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, TAU);
      ctx.fill();
      if (star.r > 1.75) {
        ctx.strokeStyle = rgba(star.tint, alpha * 0.55);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - star.r * 3.2, y);
        ctx.lineTo(x + star.r * 3.2, y);
        ctx.moveTo(x, y - star.r * 3.2);
        ctx.lineTo(x, y + star.r * 3.2);
        ctx.stroke();
      }
    }

    // Ringed moon.
    const moonR = Math.min(w * 0.2, h * 0.115, 150);
    const moonX = w * 0.78;
    const moonY = m.horizonY - h * 0.028;
    ctx.save();
    glow(ctx, moonX, moonY, moonR * 2.7, theme.moon, 0.17);
    ctx.translate(moonX, moonY);
    ctx.rotate(-0.34);
    ctx.strokeStyle = rgba(theme.ring, 0.5);
    ctx.lineWidth = Math.max(2, moonR * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, 0, moonR * 1.62, moonR * 0.38, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(theme.ring, 0.24);
    ctx.lineWidth = Math.max(1, moonR * 0.03);
    ctx.beginPath();
    ctx.ellipse(0, 0, moonR * 1.9, moonR * 0.48, 0, 0, TAU);
    ctx.stroke();
    ctx.rotate(0.34);
    const moonGradient = ctx.createRadialGradient(
      -moonR * 0.34,
      -moonR * 0.36,
      moonR * 0.1,
      0,
      0,
      moonR,
    );
    moonGradient.addColorStop(0, theme.moon);
    moonGradient.addColorStop(0.58, mixHex(theme.moon, theme.moonShade, 0.42));
    moonGradient.addColorStop(1, theme.moonShade);
    ctx.fillStyle = moonGradient;
    ctx.beginPath();
    ctx.arc(0, 0, moonR, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(theme.moonShade, 0.28);
    ctx.beginPath();
    ctx.arc(moonR * 0.28, moonR * 0.22, moonR * 0.19, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-moonR * 0.32, moonR * 0.36, moonR * 0.12, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonR * 0.12, -moonR * 0.42, moonR * 0.09, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Floating islands.
    for (let i = 0; i < ISLANDS.length; i += 1) {
      const island = ISLANDS[i];
      const seed = this.islandSeeds[i];
      const width = clamp(w * 0.085, 46, 150) * island.size;
      const bx = island.x * w;
      const by = m.horizonY + island.y * h + Math.sin(time * 0.45 + seed.phase) * h * 0.004;
      this.drawIsland(theme, bx, by, width, seed.speck, island.beacon);
    }

    // Cloud sea at the horizon.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let k = 0; k < CLOUD_BLOBS.length; k += 1) {
      const speed = k % 2 === 0 ? 1 : -0.7;
      const x = (((CLOUD_BLOBS[k] + time * 0.0025 * speed) % 1.24) + 1.24) % 1.24 - 0.12;
      const px = x * w;
      const py = m.horizonY + h * (0.008 + (k % 3) * 0.019);
      const rx = w * (0.17 + 0.045 * (k % 3));
      const ry = h * (0.016 + 0.005 * (k % 2));
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      const cloudGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      cloudGradient.addColorStop(0, rgba(theme.cloud, 0.17));
      cloudGradient.addColorStop(0.55, rgba(theme.cloud, 0.06));
      cloudGradient.addColorStop(1, rgba(theme.cloud, 0));
      ctx.fillStyle = cloudGradient;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Horizon glow line.
    const horizonGlow = ctx.createLinearGradient(0, 0, w, 0);
    horizonGlow.addColorStop(0, rgba(theme.accent, 0));
    horizonGlow.addColorStop(0.5, rgba(theme.accent, 0.42));
    horizonGlow.addColorStop(1, rgba(theme.accent, 0));
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, m.horizonY - 1, w, 2.2);
    const horizonHaze = ctx.createLinearGradient(0, m.horizonY - h * 0.04, 0, m.horizonY + h * 0.03);
    horizonHaze.addColorStop(0, rgba(theme.accent, 0));
    horizonHaze.addColorStop(0.55, rgba(theme.accent, 0.08));
    horizonHaze.addColorStop(1, rgba(theme.accent, 0));
    ctx.fillStyle = horizonHaze;
    ctx.fillRect(0, m.horizonY - h * 0.04, w, h * 0.07);
  }

  private drawIsland(
    theme: LevelTheme,
    x: number,
    y: number,
    width: number,
    speck: number,
    beacon: boolean,
  ): void {
    const ctx = this.ctx;
    const w = width;
    ctx.save();
    ctx.translate(x, y);

    // Hanging light thread under the island.
    ctx.strokeStyle = rgba(theme.ribbonEdge, 0.26);
    ctx.lineWidth = 1.2;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(w * 0.2, w * 0.2);
    ctx.quadraticCurveTo(w * 0.25, w * 0.42, w * 0.18, w * 0.62);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = rgba(theme.island, 0.95);
    ctx.beginPath();
    ctx.moveTo(-w * 0.56, 0);
    ctx.quadraticCurveTo(-w * 0.28, -w * 0.08, 0, -w * 0.065);
    ctx.quadraticCurveTo(w * 0.3, -w * 0.08, w * 0.56, 0);
    ctx.lineTo(w * 0.37, w * 0.15);
    ctx.lineTo(w * 0.24, w * 0.3);
    ctx.lineTo(w * 0.1, w * 0.22);
    ctx.lineTo(-w * 0.03, w * 0.48);
    ctx.lineTo(-w * 0.18, w * 0.25);
    ctx.lineTo(-w * 0.36, w * 0.17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(theme.islandEdge, 0.68);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.56, 0);
    ctx.quadraticCurveTo(-w * 0.28, -w * 0.08, 0, -w * 0.065);
    ctx.quadraticCurveTo(w * 0.3, -w * 0.08, w * 0.56, 0);
    ctx.stroke();

    // Tiny lit windows or a beacon crystal.
    ctx.fillStyle = rgba(theme.glint, 0.85);
    const dots = 3;
    for (let i = 0; i < dots; i += 1) {
      const dx = (speck * 0.5 + i * 0.22 - 0.22) * w;
      const dy = w * (0.05 + 0.03 * ((i + speck * 3) % 2));
      ctx.beginPath();
      ctx.arc(dx, dy, Math.max(1.1, w * 0.012), 0, TAU);
      ctx.fill();
    }
    if (beacon) {
      const bx = -w * 0.12;
      const by = -w * 0.07;
      glow(ctx, bx, by, w * 0.14, theme.glint, 0.45);
      starPath(ctx, [
        [bx, by - w * 0.07],
        [bx + w * 0.035, by],
        [bx, by + w * 0.07],
        [bx - w * 0.035, by],
      ]);
      ctx.fillStyle = rgba(theme.glint, 0.95);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawVignette(theme: LevelTheme, m: Metrics): void {
    const ctx = this.ctx;
    const vignette = ctx.createRadialGradient(
      m.w * 0.5,
      m.h * 0.52,
      Math.min(m.w, m.h) * 0.28,
      m.w * 0.5,
      m.h * 0.52,
      Math.max(m.w, m.h) * 0.76,
    );
    vignette.addColorStop(0, rgba(theme.skyTop, 0));
    vignette.addColorStop(0.62, rgba(theme.skyTop, 0.1));
    vignette.addColorStop(1, rgba('#02030f', 0.62));
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, m.w, m.h);

    const bottomFade = ctx.createLinearGradient(0, m.h * 0.82, 0, m.h);
    bottomFade.addColorStop(0, rgba('#030414', 0));
    bottomFade.addColorStop(1, rgba('#030414', 0.46));
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, m.h * 0.82, m.w, m.h * 0.18);
  }

  // ------------------------------------------------------------- game render

  renderGame(level: LevelConfig, core: GameCore, fx: GameFx): void {
    const ctx = this.resetTransform();
    const m = this.metrics();
    const theme = level.theme;
    const progress = core.progress;
    const anim = fx.reducedMotion ? fx.time * 0.3 : fx.time;

    ctx.save();
    ctx.translate(fx.shakeX, fx.shakeY);

    this.drawBackdrop(theme, anim, m, m);
    this.drawPortal(theme, m, progress, core, anim);
    this.drawTrack(theme, m, progress, level.curvePhase, fx.scrollZ, anim);

    ctx.save();
    ctx.translate(-fx.shakeX, -fx.shakeY);
    this.drawVignette(theme, m);
    ctx.restore();

    // Draw shadows and entities. Entities ahead of Pip draw behind Pip;
    // entities that already crossed the plane draw in front.
    const ahead = core.entities
      .filter((entity) => entity.z <= PLAYER_Z)
      .sort((a, b) => a.z - b.z);
    const behind = core.entities
      .filter((entity) => entity.z > PLAYER_Z)
      .sort((a, b) => a.z - b.z);

    for (const entity of ahead) this.drawEntity(theme, level, core, entity, anim, m);
    this.drawPulseFx(level, core, fx, anim, m);
    this.drawPlayer(level, core, fx, anim, m);
    for (const entity of behind) this.drawEntity(theme, level, core, entity, anim, m);

    this.drawParticles(fx, m);
    this.drawFloaters(fx, m);

    // Full-screen hit / reflect tint.
    if (fx.flash > 0.001) {
      ctx.fillStyle = rgba(fx.flashColor, fx.flash * 0.32);
      ctx.fillRect(-20, -20, m.w + 40, m.h + 40);
    }

    ctx.restore();
  }

  private drawPortal(
    theme: LevelTheme,
    m: Metrics,
    progress: number,
    core: GameCore,
    time: number,
  ): void {
    const ctx = this.ctx;
    const x = m.cx + curveAt(0, progress, 0, m.w);
    const y = m.horizonY;
    const R = clamp(m.spacing * 0.44, 38, 86);
    const boost = 0.72 + progress * 0.28;
    const pulse = 1 + Math.sin(time * 2.2) * 0.035;

    ctx.save();
    glow(ctx, x, y, R * 3.1, theme.portal, 0.26 * boost);
    glow(ctx, x, y, R * 1.6, theme.ribbon, 0.22 * boost);

    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    const ringGradient = ctx.createLinearGradient(-R, -R, R, R);
    ringGradient.addColorStop(0, theme.portal);
    ringGradient.addColorStop(0.55, theme.ribbonEdge);
    ringGradient.addColorStop(1, theme.ribbon);
    ctx.strokeStyle = ringGradient;
    ctx.lineWidth = Math.max(2.4, R * 0.065);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.stroke();

    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = rgba(theme.ribbonEdge, 0.85);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.68, 0, TAU);
    ctx.stroke();

    // Orbiting star ticks.
    ctx.fillStyle = theme.accent;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * TAU + time * 0.18;
      const rr = R * (i % 2 === 0 ? 1.13 : 0.92);
      drawSparkle(ctx, Math.cos(angle) * rr, Math.sin(angle) * rr, i % 2 === 0 ? 5 : 3, theme.accent, 0.85, angle);
    }

    // Glowing core.
    const coreGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.62);
    coreGradient.addColorStop(0, rgba('#fff7e8', 0.55 * boost));
    coreGradient.addColorStop(0.55, rgba(theme.portal, 0.26 * boost));
    coreGradient.addColorStop(1, rgba(theme.portal, 0));
    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.66, 0, TAU);
    ctx.fill();
    ctx.restore();

    // The Skyheart brightens as the route nears its end.
    if (core.started) {
      const seal = clamp(progress / 0.94, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(theme.portal, 0.42 * seal);
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const phase = (time * 0.35 + i / 3) % 1;
        ctx.globalAlpha = (1 - phase) * 0.7;
        ctx.beginPath();
        ctx.arc(x, y, R * (0.25 + phase * 1.15), 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private trackPoint(
    z: number,
    offset: number,
    progress: number,
    phase: number,
    m: Metrics,
  ): Pt {
    const spacing = m.spacing * persp(z);
    return {
      x: m.cx + curveAt(z, progress, phase, m.w) + offset * spacing,
      y: m.horizonY + m.D * z,
    };
  }

  private drawTrack(
    theme: LevelTheme,
    m: Metrics,
    progress: number,
    phase: number,
    scrollZ: number,
    time: number,
  ): void {
    const ctx = this.ctx;
    const zMax = 1.24;
    const segments = 28;
    const edgeOffset = 1.82;

    // Ribbon surface.
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= segments; i += 1) {
      const z = (i / segments) * zMax;
      left.push(this.trackPoint(z, -edgeOffset, progress, phase, m));
      right.push(this.trackPoint(z, edgeOffset, progress, phase, m));
    }

    ctx.save();
    ctx.beginPath();
    left.forEach((pt, index) => (index === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    for (let i = right.length - 1; i >= 0; i -= 1) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();

    const surface = ctx.createLinearGradient(0, m.horizonY, 0, m.h);
    surface.addColorStop(0, rgba(theme.ribbon, 0.05));
    surface.addColorStop(0.3, rgba(theme.ribbon, 0.1));
    surface.addColorStop(0.68, rgba(theme.ribbon, 0.16));
    surface.addColorStop(1, rgba(theme.ribbon, 0.26));
    ctx.fillStyle = surface;
    ctx.fill();

    // Soft inner shadow under the edges.
    ctx.strokeStyle = rgba(theme.skyTop, 0.36);
    ctx.lineWidth = 7;
    ctx.stroke();

    // Clip rungs and lane lines to the ribbon.
    ctx.save();
    ctx.clip();

    // Moving rungs show speed.
    const rungCount = 14;
    const rungPhase = (scrollZ / 0.105) % 1;
    for (let i = 0; i < rungCount; i += 1) {
      const z = (((i + rungPhase) / rungCount) % 1) * 1.2 + 0.006;
      if (z > 1.22) continue;
      const a = this.trackPoint(z, -edgeOffset + 0.06, progress, phase, m);
      const b = this.trackPoint(z, edgeOffset - 0.06, progress, phase, m);
      const fade = clamp(z / 0.14, 0, 1);
      ctx.strokeStyle = rgba(theme.ribbonEdge, 0.05 + 0.24 * fade * (0.65 + z * 0.4));
      ctx.lineWidth = 0.7 + 2.0 * persp(z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Dashed lane dividers.
    for (const offset of [-0.5, 0.5]) {
      for (let k = 0; k < 18; k += 1) {
        const z0 = 0.012 + (k / 18) * 1.16;
        const z1 = Math.min(1.22, z0 + 0.07);
        const a = this.trackPoint(z0, offset, progress, phase, m);
        const b = this.trackPoint(z1, offset, progress, phase, m);
        const fade = clamp(z0 / 0.2, 0, 1);
        ctx.strokeStyle = rgba(theme.ribbonEdge, 0.16 + 0.38 * fade);
        ctx.lineWidth = 0.8 + 1.6 * persp(z0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Edge lane lines with a double glow pass.
    for (const offset of [-1.5, 1.5]) {
      ctx.beginPath();
      for (let i = 0; i <= segments; i += 1) {
        const z = (i / segments) * zMax;
        const pt = this.trackPoint(z, offset, progress, phase, m);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = rgba(theme.ribbon, 0.3);
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = rgba(theme.ribbonEdge, 0.9);
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Pylon lights running along both edges.
    const pylonCount = 6;
    for (let k = 0; k < pylonCount; k += 1) {
      const z = (((k / pylonCount + (scrollZ / 1.12)) % 1) * 1.05) + 0.02;
      if (z > 1.12) continue;
      const fade = clamp(z * 2.2, 0, 1);
      const scale = m.unit * persp(z);
      for (const offset of [-1.9, 1.9]) {
        const pt = this.trackPoint(z, offset, progress, phase, m);
        const sway = Math.sin(time * 1.8 + k) * 1.5 * scale;
        ctx.strokeStyle = rgba(theme.ribbonEdge, 0.34 * fade);
        ctx.lineWidth = Math.max(1, scale * 1.2);
        ctx.beginPath();
        ctx.moveTo(pt.x + sway, pt.y + 6 * scale);
        ctx.lineTo(pt.x + sway, pt.y - 12 * scale);
        ctx.stroke();
        glow(ctx, pt.x + sway, pt.y - 14 * scale, 16 * scale, theme.glint, 0.5 * fade);
        starPath(ctx, [
          [pt.x + sway, pt.y - 22 * scale],
          [pt.x + sway + 5 * scale, pt.y - 14 * scale],
          [pt.x + sway, pt.y - 6 * scale],
          [pt.x + sway - 5 * scale, pt.y - 14 * scale],
        ]);
        ctx.fillStyle = rgba(theme.glint, 0.95 * fade);
        ctx.fill();
      }
    }

    ctx.restore();

    // Bright outer edge highlight.
    for (const side of [left, right]) {
      ctx.beginPath();
      side.forEach((pt, index) => (index === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.strokeStyle = rgba(theme.ribbon, 0.2);
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawEntity(
    theme: LevelTheme,
    level: LevelConfig,
    core: GameCore,
    entity: Entity,
    time: number,
    m: Metrics,
  ): void {
    if (entity.resolved && (entity.result === 'dispelled' || entity.result === 'reflected')) return;
    if (entity.z < 0.004) return;

    const ctx = this.ctx;
    const displayLane = entityDisplayLane(entity);
    const x = laneXAt(entity.z, displayLane, core.progress, level.curvePhase, m);
    const y = yAt(entity.z, m);
    const scale = persp(entity.z) * m.unit;

    let alpha = clamp(entity.z / 0.05, 0, 1);
    if (entity.resolved && entity.result === 'hit') alpha *= 0.55;
    if (entity.z > 0.95) alpha *= clamp((1.2 - entity.z) / 0.16, 0, 1);

    // Ground contact shadow/glow on the ribbon.
    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = rgba(theme.skyTop, 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y + 10 * scale, 24 * scale, 7 * scale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Drifter sway is already included in displayLane.
    if (entity.type === 'prism') {
      this.drawPrism(ctx, x, y, scale, time, entity.id, alpha);
    } else if (entity.type === 'mote') {
      this.drawMote(ctx, x, y, scale, time, entity.id, alpha);
    } else if (entity.type === 'shade') {
      this.drawShade(ctx, x, y, scale, time, entity.id, alpha, false);
    } else if (entity.type === 'drifter') {
      this.drawShade(ctx, x, y, scale, time, entity.id, alpha, true);
    } else if (entity.type === 'falseStar') {
      this.drawFalseStar(ctx, x, y, scale, time, entity.id, alpha);
    } else if (entity.type === 'gate') {
      this.drawGate(ctx, x, y, scale, time, entity.id, alpha);
    }

    // Resolved hazards get a quick ghost fade while particles take over.
    if (entity.resolved && isHazard(entity.type)) {
      const faded = clamp((core.elapsedSeconds - entity.resolvedAt) / 0.28, 0, 1);
      if (faded < 1 && entity.result !== 'hit') {
        ctx.save();
        ctx.globalAlpha = (1 - faded) * 0.4 * alpha;
        ctx.strokeStyle = theme.ribbonEdge;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, (20 + faded * 40) * scale, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

  }

  /** Screen-space point for an effect attached to a lane at depth z. */
  effectPoint(
    level: LevelConfig,
    core: GameCore,
    xLane: number,
    z: number,
  ): { x: number; y: number; unit: number } {
    const m = this.metrics();
    return {
      x: laneXAt(z, xLane, core.progress, level.curvePhase, m),
      y: yAt(z, m),
      unit: m.unit * persp(z),
    };
  }

  /** Screen-space point at Pip's plane. */
  playerPoint(
    level: LevelConfig,
    core: GameCore,
    laneFloat: number,
  ): { x: number; y: number; unit: number } {
    const m = this.metrics();
    return {
      x: laneXAt(PLAYER_Z, laneFloat, core.progress, level.curvePhase, m),
      y: m.playerY,
      unit: m.unit,
    };
  }

  private drawPlayer(
    level: LevelConfig,
    core: GameCore,
    fx: GameFx,
    time: number,
    m: Metrics,
  ): void {
    const ctx = this.ctx;
    const x = laneXAt(PLAYER_Z, fx.playerLane, core.progress, level.curvePhase, m);
    const y = m.playerY;
    let alpha = 1;
    if (fx.invulnerable > 0) alpha = 0.5 + 0.45 * Math.abs(Math.sin(time * 26));
    if (core.finished && core.outcome === 'lost') alpha *= 0.75;

    // Soft contact glow on the rail under Pip.
    ctx.save();
    glow(ctx, x, y + 14 * m.unit, 62 * m.unit, level.theme.ribbon, 0.26);
    ctx.restore();

    this.drawPipRider(ctx, x, y, m.unit, fx.playerTilt, time, alpha, fx.pulseAge);
  }

  private drawPulseFx(
    level: LevelConfig,
    core: GameCore,
    fx: GameFx,
    time: number,
    m: Metrics,
  ): void {
    if (fx.pulseAge == null) return;
    const ctx = this.ctx;
    const p = clamp(fx.pulseAge / 0.46, 0, 1);
    const x = laneXAt(PLAYER_Z, fx.playerLane, core.progress, level.curvePhase, m);
    const y = m.playerY - 18 * m.unit;
    const radiusX = m.spacing * (0.45 + p * 2.45);
    const radiusY = radiusX * 0.36;
    const alpha = (1 - p) * 0.85;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(level.theme.glint, alpha);
    ctx.lineWidth = Math.max(1.5, 7 * (1 - p) * m.unit);
    ctx.beginPath();
    ctx.ellipse(x, y, radiusX, radiusY, 0, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = rgba(level.theme.ribbonEdge, alpha * 0.75);
    ctx.lineWidth = Math.max(1, 3 * (1 - p) * m.unit);
    ctx.beginPath();
    ctx.ellipse(x, y, radiusX * 0.66, radiusY * 0.66, 0, 0, TAU);
    ctx.stroke();

    // Forward cone streaks.
    ctx.strokeStyle = rgba(level.theme.accent, alpha * 0.55);
    ctx.lineWidth = Math.max(1, 2 * (1 - p) * m.unit);
    for (let i = -2; i <= 2; i += 1) {
      if (i === 0) continue;
      const spread = i * 0.5 * m.spacing * (0.3 + p);
      ctx.beginPath();
      ctx.moveTo(x + spread * 0.45, y + radiusY * 0.2);
      ctx.lineTo(x + spread * 1.25, y - m.D * (0.03 + p * 0.16));
      ctx.stroke();
    }
    ctx.restore();

    // A tiny floating ring label at the start of the pulse.
    if (p < 0.5) {
      ctx.save();
      ctx.globalAlpha = (1 - p * 2) * 0.7;
      glow(ctx, x, y, 150 * m.unit, level.theme.accent, 0.35);
      ctx.restore();
    }

    // time is intentionally unused here; the ring is driven by pulseAge.
    void time;
  }

  // -------------------------------------------------------------- entities

  private drawPrism(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    u: number,
    time: number,
    id: number,
    alpha: number,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.globalAlpha *= alpha;
    glow(ctx, 0, 0, 50, '#7fe7ff', 0.34);
    ctx.translate(0, Math.sin(time * 2.7 + id * 1.3) * 2.4 - 2);
    ctx.rotate(Math.sin(time * 1.2 + id * 0.7) * 0.12);

    const g = ctx.createLinearGradient(-18, -27, 18, 25);
    g.addColorStop(0, '#f6feff');
    g.addColorStop(0.34, '#8cefff');
    g.addColorStop(0.68, '#b7a4ff');
    g.addColorStop(1, '#ff8fd0');
    starPath(ctx, [
      [0, -27],
      [18, -6],
      [0, 25],
      [-18, -6],
    ]);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.85);
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Facets.
    ctx.fillStyle = rgba('#ffffff', 0.3);
    starPath(ctx, [
      [0, -27],
      [-18, -6],
      [0, -2],
    ]);
    ctx.fill();
    ctx.strokeStyle = rgba('#184266', 0.32);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(0, -2);
    ctx.lineTo(18, -6);
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 25);
    ctx.stroke();

    drawSparkle(ctx, 14, -25, 6 + Math.sin(time * 4 + id) * 2, '#ffffff', 0.9, time * 0.6);
    ctx.restore();
  }

  private drawMote(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    u: number,
    time: number,
    id: number,
    alpha: number,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.globalAlpha *= alpha;
    glow(ctx, 0, 0, 27, '#ffd36e', 0.42);
    ctx.translate(0, Math.sin(time * 3.1 + id * 1.7) * 2.2);
    drawSparkle(ctx, 0, 0, 13 + Math.sin(time * 4.2 + id) * 1.8, '#ffe6a8', 0.95, time * 0.5 + id);
    ctx.fillStyle = '#fff6df';
    ctx.beginPath();
    ctx.arc(0, 0, 5.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffbf5a';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawShade(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    u: number,
    time: number,
    id: number,
    alpha: number,
    isDrifter: boolean,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.globalAlpha *= alpha;
    ctx.translate(0, Math.sin(time * 2.9 + id * 0.8) * 2.2);

    if (isDrifter) {
      ctx.save();
      ctx.fillStyle = rgba('#c08cff', 0.28);
      ctx.strokeStyle = rgba('#f0dcff', 0.42);
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.beginPath();
        ctx.moveTo(10, -9);
        ctx.bezierCurveTo(36, -47, 62, -32, 47, -2);
        ctx.bezierCurveTo(36, 7, 21, 5, 10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, 3);
        ctx.bezierCurveTo(34, 6, 52, 22, 35, 34);
        ctx.bezierCurveTo(24, 37, 14, 22, 10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    glow(ctx, 0, 0, 52, '#7a5cff', 0.34);
    glow(ctx, 0, 5, 28, '#ff6fb5', isDrifter ? 0.22 : 0.12);

    const body = ctx.createLinearGradient(0, -28, 0, 28);
    body.addColorStop(0, '#4a2d86');
    body.addColorStop(0.55, '#2a1953');
    body.addColorStop(1, '#150c2e');

    // Flame-like top wisps.
    ctx.fillStyle = '#3c2472';
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(side * 8, -24);
      ctx.quadraticCurveTo(side * 19, -38, side * 21, -25);
      ctx.quadraticCurveTo(side * 16, -25, side * 12, -20);
      ctx.closePath();
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(-23, -2);
    ctx.bezierCurveTo(-25, -18, -13, -28, 0, -27);
    ctx.bezierCurveTo(13, -28, 25, -18, 23, -2);
    ctx.bezierCurveTo(25, 10, 18, 19, 10, 19);
    ctx.bezierCurveTo(7, 27, 2, 29, 0, 22);
    ctx.bezierCurveTo(-2, 29, -8, 27, -10, 19);
    ctx.bezierCurveTo(-19, 18, -25, 11, -23, -2);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = rgba('#a58aff', 0.58);
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Glowing slanted eyes.
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 9.2, -5);
      ctx.rotate(side * 0.24);
      ctx.fillStyle = '#f4e8ff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.3, 6.2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1a0f38';
      ctx.beginPath();
      ctx.ellipse(side * 0.8, 0.4, 1.8, 3.4, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Little fangs.
    ctx.fillStyle = rgba('#f1e5ff', 0.82);
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(side * 3.2, 9);
      ctx.lineTo(side * 6.4, 9);
      ctx.lineTo(side * 4.8, 13.4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFalseStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    u: number,
    time: number,
    id: number,
    alpha: number,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.globalAlpha *= alpha;
    glow(ctx, 0, 0, 52, '#ff6b9d', 0.36);
    glow(ctx, 0, 0, 30, '#cdbcff', 0.22);
    ctx.translate(0, Math.sin(time * 2.4 + id) * 2.2);
    ctx.rotate(time * 0.55 + id * 0.4);

    const gradient = ctx.createLinearGradient(-24, -28, 24, 28);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.42, '#ffd4e6');
    gradient.addColorStop(1, '#ff7eae');
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * TAU - Math.PI / 2;
      const radius = i % 4 === 0 ? 30 : i % 4 === 2 ? 20.5 : 9.6;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.9);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Dark mirror heart.
    starPath(ctx, [
      [0, -10],
      [9, 0],
      [0, 10],
      [-9, 0],
    ]);
    ctx.fillStyle = rgba('#2a123f', 0.88);
    ctx.fill();
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TAU);
    ctx.fill();

    // Glitch slash: the mark that says "do not pulse me".
    ctx.save();
    ctx.rotate(-0.5 + Math.sin(time * 2.2 + id) * 0.06);
    ctx.fillStyle = rgba('#ff4f82', 0.92);
    ctx.fillRect(-25, -2.4, 50, 4.8);
    ctx.fillStyle = rgba('#ffffff', 0.72);
    ctx.fillRect(-15, -1, 22, 1.6);
    ctx.restore();

    ctx.restore();
  }

  private drawGate(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    u: number,
    time: number,
    id: number,
    alpha: number,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.globalAlpha *= alpha;
    glow(ctx, 0, 0, 66, '#ff5d7e', 0.3);
    glow(ctx, 0, -10, 34, '#9f7cff', 0.16);

    const slab = ctx.createLinearGradient(0, -48, 0, 25);
    slab.addColorStop(0, '#45215f');
    slab.addColorStop(0.55, '#1d123c');
    slab.addColorStop(1, '#0c0820');

    ctx.strokeStyle = rgba('#ff6c91', 0.82);
    ctx.lineWidth = 1.6;

    // Left shard.
    starPath(ctx, [
      [-38, 21],
      [-31, -13],
      [-23, -31],
      [-9, -48],
      [-2, -18],
      [-7, 21],
    ]);
    ctx.fillStyle = slab;
    ctx.fill();
    ctx.stroke();

    // Right shard.
    starPath(ctx, [
      [39, 21],
      [31, -9],
      [21, -37],
      [8, -48],
      [3, -16],
      [9, 21],
    ]);
    ctx.fill();
    ctx.stroke();

    // Rune grooves.
    ctx.strokeStyle = rgba('#ffc3d2', 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-22, 12);
    ctx.lineTo(-16, -24);
    ctx.moveTo(20, 12);
    ctx.lineTo(15, -25);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffd9e2', 0.8);
    for (const [cx, cy] of [
      [-16.5, -27],
      [14.5, -28],
    ] as const) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, TAU);
      ctx.fill();
    }

    // Thorn bar.
    ctx.fillStyle = '#150c2e';
    ctx.strokeStyle = rgba('#ff6c91', 0.78);
    ctx.lineWidth = 1.3;
    starPath(ctx, [
      [-34, -4],
      [34, -4],
      [34, 7],
      [-34, 7],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff5d7e', 0.95);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-21, 1.5);
    ctx.lineTo(21, 1.5);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffb3c6', 0.6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, 1.5);
    ctx.lineTo(11, 1.5);
    ctx.stroke();

    // Slow warning pulse.
    const beat = 0.5 + 0.5 * Math.sin(time * 3.2 + id);
    glow(ctx, 0, -36, 15, '#ff6c91', 0.25 + beat * 0.25);
    drawSparkle(ctx, 0, -38, 4.5, '#ffd4df', 0.8, time * 0.4);
    ctx.restore();
  }

  private drawPipRider(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    unit: number,
    tilt: number,
    time: number,
    alpha: number,
    pulseAge: number | null,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(unit, unit);
    ctx.globalAlpha *= alpha;

    const pulseP = pulseAge == null ? 0 : clamp(pulseAge / 0.4, 0, 1);
    const bounce = Math.sin(time * 3.2) * 2.1;
    const scale = 1 + Math.sin(pulseP * Math.PI) * 0.1;
    ctx.translate(0, bounce);
    ctx.scale(scale, scale);

    // Warm aura + pulse flash.
    glow(ctx, 0, -26, 88, '#ffc86b', 0.24);
    if (pulseP > 0 && pulseP < 1) {
      glow(ctx, 0, -26, 150, '#ffe39a', 0.35 * (1 - pulseP));
    }

    // Comet tail behind the board.
    const tailTime = time * 9;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tailGradient = ctx.createLinearGradient(0, 16, 0, 86);
    tailGradient.addColorStop(0, rgba('#ffb765', 0.46));
    tailGradient.addColorStop(0.5, rgba('#ff8c66', 0.2));
    tailGradient.addColorStop(1, rgba('#ff8c66', 0));
    ctx.fillStyle = tailGradient;
    ctx.beginPath();
    ctx.moveTo(-12, 17);
    ctx.quadraticCurveTo(-23, 44, -5 + Math.sin(tailTime) * 7, 86);
    ctx.quadraticCurveTo(11, 48, 12, 17);
    ctx.closePath();
    ctx.fill();
    const cyanTail = ctx.createLinearGradient(0, 20, 0, 72);
    cyanTail.addColorStop(0, rgba('#7fe7ff', 0.36));
    cyanTail.addColorStop(1, rgba('#7fe7ff', 0));
    ctx.fillStyle = cyanTail;
    ctx.beginPath();
    ctx.moveTo(-5, 20);
    ctx.quadraticCurveTo(4 + Math.sin(tailTime + 1.4) * 6, 46, 12, 72);
    ctx.quadraticCurveTo(-11, 46, -5, 20);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      const p = (time * 1.7 + i * 0.25) % 1;
      const sx = Math.sin(tailTime * 0.5 + i * 2.1) * 11;
      const sy = 28 + p * 46;
      ctx.globalAlpha = alpha * 0.55 * (1 - p);
      ctx.fillStyle = i % 2 === 0 ? '#ffd36e' : '#8fefff';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.1 - p * 1.1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Scarf tails streaming behind.
    ctx.save();
    ctx.lineCap = 'round';
    const wave = Math.sin(time * 6.8);
    ctx.strokeStyle = '#4fc9e8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-12, -23);
    ctx.bezierCurveTo(-29, -24 + wave * 3, -43, -8 + wave * 5, -62, -17 + wave * 9);
    ctx.stroke();
    ctx.strokeStyle = '#9af5ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, -24);
    ctx.bezierCurveTo(-29, -25 + wave * 3, -43, -9 + wave * 5, -62, -18 + wave * 9);
    ctx.stroke();
    ctx.strokeStyle = '#54d4ee';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.bezierCurveTo(-24, -17 + wave * 2, -34, -4 - wave * 4, -50, -4 - wave * 8);
    ctx.stroke();
    ctx.restore();

    // Hover-skiff board.
    const board = ctx.createLinearGradient(0, 6, 0, 29);
    board.addColorStop(0, '#34367d');
    board.addColorStop(0.5, '#14143d');
    board.addColorStop(1, '#07081d');
    ctx.beginPath();
    ctx.moveTo(-37, 13);
    ctx.quadraticCurveTo(-30, 4, 0, 4);
    ctx.quadraticCurveTo(30, 4, 37, 13);
    ctx.quadraticCurveTo(28, 29, 0, 29);
    ctx.quadraticCurveTo(-28, 29, -37, 13);
    ctx.closePath();
    ctx.fillStyle = board;
    ctx.fill();
    ctx.strokeStyle = rgba('#86eaff', 0.92);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Side fins.
    ctx.fillStyle = rgba('#7fe7ff', 0.82);
    for (const side of [-1, 1] as const) {
      starPath(ctx, [
        [side * 35, 13],
        [side * 49, 8],
        [side * 36, 21],
      ]);
      ctx.fill();
    }

    // Board core gem.
    glow(ctx, 0, 18, 17, '#ffd36e', 0.7);
    ctx.fillStyle = '#ffd36e';
    ctx.beginPath();
    ctx.ellipse(0, 18, 11, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff7df', 0.9);
    ctx.beginPath();
    ctx.ellipse(-2, 17.2, 4.2, 1.3, 0, 0, TAU);
    ctx.fill();

    // Cloak / body.
    const cloak = ctx.createLinearGradient(0, -54, 0, 10);
    cloak.addColorStop(0, '#ffe08d');
    cloak.addColorStop(0.5, '#ff9c58');
    cloak.addColorStop(1, '#e75f57');
    ctx.beginPath();
    ctx.moveTo(-15, -13);
    ctx.bezierCurveTo(-25, -29, -15, -48, 0, -55);
    ctx.bezierCurveTo(15, -48, 25, -29, 15, -13);
    ctx.bezierCurveTo(15, 4, 9, 10, 0, 10);
    ctx.bezierCurveTo(-9, 10, -15, 4, -15, -13);
    ctx.closePath();
    ctx.fillStyle = cloak;
    ctx.fill();
    ctx.strokeStyle = rgba('#fff1cc', 0.55);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cream belly.
    ctx.fillStyle = rgba('#fff4df', 0.84);
    ctx.beginPath();
    ctx.ellipse(0, -11, 8.6, 12.5, 0, 0, TAU);
    ctx.fill();

    // Scarf band.
    ctx.strokeStyle = '#69e1f4';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-15, -25);
    ctx.quadraticCurveTo(0, -19, 15, -25);
    ctx.stroke();
    ctx.strokeStyle = rgba('#c5fcff', 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -27);
    ctx.quadraticCurveTo(0, -22.5, 12, -27);
    ctx.stroke();

    // Ears.
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(side * 5, -54);
      ctx.lineTo(side * 14, -79);
      ctx.lineTo(side * 23, -52);
      ctx.closePath();
      ctx.fillStyle = '#ffb25f';
      ctx.fill();
      ctx.strokeStyle = rgba('#ffe5b6', 0.65);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 11, -57);
      ctx.lineTo(side * 14.5, -71);
      ctx.lineTo(side * 18.5, -55);
      ctx.closePath();
      ctx.fillStyle = rgba('#ff7d80', 0.72);
      ctx.fill();
    }

    // Head.
    const head = ctx.createRadialGradient(-6, -49, 2, 0, -41, 23);
    head.addColorStop(0, '#fff4da');
    head.addColorStop(0.55, '#ffd587');
    head.addColorStop(1, '#ffb062');
    ctx.beginPath();
    ctx.arc(0, -41, 18, 0, TAU);
    ctx.fillStyle = head;
    ctx.fill();
    ctx.strokeStyle = rgba('#fff4df', 0.62);
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Cheeks.
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = rgba('#ff7f86', 0.42);
      ctx.beginPath();
      ctx.ellipse(side * 12.5, -35.5, 4, 2.5, 0, 0, TAU);
      ctx.fill();
    }

    // Eyes.
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = '#2b1742';
      ctx.beginPath();
      ctx.ellipse(side * 7.2, -42, 3.1, 4.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(side * 7.2 - 0.9, -43.7, 1.15, 0, TAU);
      ctx.fill();
    }

    // Nose.
    starPath(ctx, [
      [-2.3, -36.5],
      [2.3, -36.5],
      [0, -33.4],
    ]);
    ctx.fillStyle = '#3c1c42';
    ctx.fill();

    // Forehead ember mark.
    glow(ctx, 0, -53, 9, '#fff3b0', 0.55);
    starPath(ctx, [
      [0, -57.5],
      [3, -53],
      [0, -48.5],
      [-3, -53],
    ]);
    ctx.fillStyle = rgba('#fff7d6', 0.95);
    ctx.fill();

    ctx.restore();
  }

  // --------------------------------------------------------- particles, text

  private drawParticles(fx: GameFx, m: Metrics): void {
    if (fx.particles.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of fx.particles) {
      const p = clamp(particle.life / particle.maxLife, 0, 1);
      const alpha = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      if (alpha <= 0.01) continue;
      if (particle.kind === 'spark') {
        drawSparkle(
          ctx,
          particle.x,
          particle.y,
          particle.size * (0.4 + p * 0.9),
          particle.color,
          alpha,
          (1 - p) * 4,
        );
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, Math.max(0.3, particle.size * (0.35 + p * 0.75)), 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    void m;
  }

  private drawFloaters(fx: GameFx, m: Metrics): void {
    if (fx.floaters.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const floater of fx.floaters) {
      const life = clamp(floater.life / floater.maxLife, 0, 1);
      const appear = clamp((1 - life) * 7, 0, 1);
      const fade = clamp(life * 3.2, 0, 1);
      const y = floater.y - (1 - life) * 44;
      const size = floater.size * (0.72 + appear * 0.28);
      ctx.globalAlpha = fade;
      ctx.font = `800 ${size}px "Manrope Variable", "Manrope", system-ui, sans-serif`;
      ctx.lineWidth = Math.max(3, size * 0.22);
      ctx.strokeStyle = rgba('#07061a', 0.72);
      ctx.strokeText(floater.text, floater.x, y);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, floater.x, y);
    }
    ctx.restore();
    void m;
  }
}

/** Exported for tests and future tooling. */
export { laneXAt, yAt, persp };
export type { Metrics, Pt };
