import { canvasFont, theme } from '../carnival';
import bannerUrl from './aidevcon-banner.png';
import { palette } from './palette';
import {
  CART_KINDS,
  seededRandom,
  toScreen,
  type BoothSlot,
  type MidwayMap,
  type Point,
  type Prop,
  type Rect,
  type Walker,
} from './world';

/**
 * Flat, isometric vector drawing for the midway, in world pixels. The caller
 * sets up the canvas transform for the camera and zoom.
 */

type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];

/** A tile position, `z` pixels above the ground, in world pixels. */
function at(x: number, y: number, z = 0): Pt {
  const s = toScreen(x, y);
  return [s.x, s.y - z];
}

/** Screen size of a one-tile radius circle lying on the ground. */
const ISO_RX = 16 * Math.SQRT2;
const ISO_RY = 8 * Math.SQRT2;

function poly(ctx: Ctx, points: readonly Pt[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx: Ctx, points: readonly Pt[], color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

const lerp = (a: number, b: number, s: number) => a + (b - a) * s;

/** A tile-aligned box, `z` pixels off the ground and `h` pixels tall. */
function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  h: number,
  top: string,
  left: string,
  right: string,
) {
  if (h > 0) {
    poly(
      ctx,
      [at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)],
      left,
    );
    poly(
      ctx,
      [at(x + w, y + d, z), at(x + w, y, z), at(x + w, y, z + h), at(x + w, y + d, z + h)],
      right,
    );
  }
  poly(
    ctx,
    [at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h)],
    top,
  );
}

/** A vertical wall from one ground point to another, in alternating colour strips. */
function stripedWall(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  h: number,
  strips: number,
  colors: readonly string[],
) {
  for (let i = 0; i < strips; i++) {
    const s0 = i / strips;
    const s1 = (i + 1) / strips;
    const x0 = lerp(a.x, b.x, s0);
    const y0 = lerp(a.y, b.y, s0);
    const x1 = lerp(a.x, b.x, s1);
    const y1 = lerp(a.y, b.y, s1);
    poly(
      ctx,
      [at(x0, y0, z), at(x1, y1, z), at(x1, y1, z + h), at(x0, y0, z + h)],
      colors[i % colors.length],
    );
  }
}

/** A scalloped trim hanging from an edge. */
function scallops(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  count: number,
  depth: number,
  colors: readonly string[],
) {
  for (let i = 0; i < count; i++) {
    const p0 = at(lerp(a.x, b.x, i / count), lerp(a.y, b.y, i / count), z);
    const p1 = at(lerp(a.x, b.x, (i + 1) / count), lerp(a.y, b.y, (i + 1) / count), z);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + depth * 2, p1[0], p1[1]);
    ctx.closePath();
    ctx.fill();
  }
}

/** Little triangular flags hanging along a line of screen points. */
function flags(ctx: Ctx, points: readonly Pt[], t: number, size = 5, phase = 0) {
  let n = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const flutter = Math.sin(t * 4 + i * 0.9 + phase) * 1.2;
    ctx.fillStyle = palette.bunting[n++ % palette.bunting.length];
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo((x0 + x1) / 2 + flutter, (y0 + y1) / 2 + size * 1.4);
    ctx.closePath();
    ctx.fill();
  }
}

function flag(ctx: Ctx, x: number, y: number, t: number, color: string, size = 1) {
  stroke(
    ctx,
    [
      [x, y],
      [x, y - 14 * size],
    ],
    palette.metalShade,
    1.2,
  );
  const wave = Math.sin(t * 5 + x * 0.1) * 1.5 * size;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 14 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 16 * size + wave, x + 12 * size, y - 14 * size);
  ctx.lineTo(x + 9 * size, y - 11 * size + wave * 0.5);
  ctx.lineTo(x + 12 * size, y - 8 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 10 * size + wave, x, y - 8 * size);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws on a vertical plane facing down-left (parallel to the x axis), so
 * signs and wheels sit in the scene. Local x runs along the plane, local y down.
 */
function onPlane(ctx: Ctx, origin: Pt, paint: () => void) {
  ctx.save();
  ctx.transform(0.894, 0.447, 0, 1, origin[0], origin[1]);
  paint();
  ctx.restore();
}

/** A wooden sign with text, in plane-local coordinates centred on (0, 0). */
function signBoard(
  ctx: Ctx,
  text: string,
  width: number,
  height: number,
  colors: { board: string; edge: string; text: string },
  glow = false,
) {
  ctx.fillStyle = colors.edge;
  ctx.beginPath();
  ctx.roundRect(-width / 2 - 2, -height / 2 - 2, width + 4, height + 4, 4);
  ctx.fill();
  ctx.fillStyle = colors.board;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 3);
  ctx.fill();
  if (glow) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = canvasFont('small', 'bold');
  const fit = Math.min(
    (height * 0.62) / theme.font.small,
    (width - 8) / ctx.measureText(text).width,
  );
  ctx.save();
  ctx.scale(fit, fit);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// ── Ground ────────────────────────────────────────────────────────────────

/** The world-pixel height of the horizon; the field runs off to it. */
export const HORIZON = -24;

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rectPoints(r: Rect, lift = 0): Pt[] {
  return [
    at(r.x, r.y, lift),
    at(r.x + r.w, r.y, lift),
    at(r.x + r.w, r.y + r.h, lift),
    at(r.x, r.y + r.h, lift),
  ];
}

/** The world-pixel box the pre-drawn ground layer covers. */
export function groundBounds(map: MidwayMap): Box {
  return {
    left: -map.height * 16 - 64,
    right: map.width * 16 + 64,
    top: -64,
    bottom: (map.width + map.height) * 8 + 4,
  };
}

/** The open field round the midway, filling the view from the horizon down. */
export function drawField(ctx: Ctx, view: Box) {
  ctx.fillStyle = palette.haze;
  ctx.fillRect(view.left, HORIZON, view.right - view.left, 6);
  ctx.fillStyle = palette.grass;
  ctx.fillRect(view.left, HORIZON + 6, view.right - view.left, Math.max(0, view.bottom - HORIZON));
}

/** Where the Tyrell-style pyramid stands on the skyline, in world pixels. */
const PYRAMID_X = 150;

/**
 * The city on the horizon: rows of tall towers fading into the smog, and a
 * stepped pyramid glowing behind them. Drawn behind the field.
 */
export function drawSkyline(ctx: Ctx, view: Box, t: number) {
  const base = HORIZON + 6;
  const lights: Record<string, number[]> = {};
  const light = (color: string, x: number, y: number) => (lights[color] ??= []).push(x, y);

  // The pyramid: stacked tiers, each a little narrower, with lit bands.
  if (PYRAMID_X + 130 > view.left && PYRAMID_X - 130 < view.right) {
    const tiers = 9;
    for (let i = 0; i < tiers; i++) {
      const half = 130 - i * 13;
      const y = base - (i + 1) * 15;
      ctx.fillStyle = i % 2 ? palette.skylineFar : palette.skylineNear;
      ctx.fillRect(PYRAMID_X - half, y, half * 2, 15);
      for (let x = PYRAMID_X - half + 4; x < PYRAMID_X + half - 4; x += 5) {
        if (hash(Math.round(x), i, 11) > 0.6) light(palette.goldShade, x, y + 6);
      }
    }
  }

  // Two rows of towers: a far one in the smog, and a darker near one.
  const rows = [
    { step: 34, tall: 150, color: palette.skylineFar, salt: 1 },
    { step: 26, tall: 100, color: palette.skylineNear, salt: 2 },
  ];
  for (const { step, tall, color, salt } of rows) {
    for (let k = Math.floor(view.left / step) - 1; k * step < view.right + step; k++) {
      const width = step * (0.55 + hash(k, salt) * 0.4);
      const height = tall * (0.3 + hash(k, salt, 1) * 0.7);
      const x = k * step + hash(k, salt, 2) * (step - width);
      ctx.fillStyle = color;
      ctx.fillRect(x, base - height, width, height);
      for (let wy = base - height + 5; wy < base - 4; wy += 6) {
        for (let wx = x + 3; wx < x + width - 3; wx += 5) {
          const r = hash(Math.round(wx), Math.round(wy), salt);
          if (r > 0.9) light(palette.gold, wx, wy);
          else if (r > 0.86) light(palette.sky2, wx, wy);
        }
      }
      // Warning lights on the tallest.
      if (height > tall * 0.8 && Math.sin(t * 2 + k) > 0)
        light(palette.red, x + width / 2, base - height - 2);
    }
  }

  for (const [color, points] of Object.entries(lights)) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.rect(points[i], points[i + 1], 1.5, 2);
    ctx.fill();
  }
}

/**
 * The most pixels the ground layer may use. Safari refuses canvases over
 * 16,777,216 pixels, and a long midway on a sharp screen would pass that.
 */
const MAX_GROUND_PIXELS = 16_000_000;

export interface GroundLayer {
  canvas: HTMLCanvasElement;
  /** Device pixels per world pixel the layer was drawn at. */
  scale: number;
}

/**
 * Draws the parts of the ground that never change (the grass, paths, city blocks
 * and the hedge's back two sides) once, onto an off-screen canvas covering
 * groundBounds(map). It uses `scale` device pixels per world pixel, or less
 * when that would make the canvas too big, so its size stays bounded however
 * long the midway grows.
 */
export function drawGroundLayer(map: MidwayMap, wanted: number): GroundLayer {
  const bounds = groundBounds(map);
  const area = (bounds.right - bounds.left) * (bounds.bottom - bounds.top);
  const scale = Math.min(wanted, Math.sqrt(MAX_GROUND_PIXELS / area));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((bounds.right - bounds.left) * scale);
  canvas.height = Math.ceil((bounds.bottom - bounds.top) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -bounds.left * scale, -bounds.top * scale);

  // Lighter plots of grass inside the hedge, raised a little above the paths.
  poly(ctx, rectPoints({ x: 0, y: 0, w: map.width, h: map.height }), palette.grassLight);
  for (const path of map.paths) poly(ctx, rectPoints(path, 3), palette.grassEdge);
  for (const path of map.paths) poly(ctx, rectPoints(path), palette.path);

  // Tufts of grass.
  ctx.strokeStyle = palette.grassDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.ground[y * map.width + x] !== 'grass' || hash(x, y) > 0.5) continue;
      const [px, py] = at(x + hash(x, y, 1), y + hash(x, y, 2));
      ctx.moveTo(px - 2, py - 2);
      ctx.lineTo(px, py);
      ctx.lineTo(px + 2, py - 3);
    }
  }
  ctx.stroke();

  drawLitter(ctx, map);

  // Concrete blocks crowding in behind the midway.
  for (let i = 0; i < map.width; i += 2) cityBlock(ctx, i + 0.3 + hash(i, 1) * 0.4, -2.2, i);
  for (let i = 2; i < map.height; i += 2) cityBlock(ctx, -2.2, i + 0.3 + hash(2, i) * 0.4, -i);

  hedge(ctx, { x: 0, y: 0, w: map.width, h: 1 });
  hedge(ctx, { x: 0, y: 0, w: 1, h: map.height });
  return { canvas, scale };
}

/**
 * Clutter on the pavements: rubbish piled against the edges, with scraps of
 * paper, crushed cans and rain puddles reflecting the neon in between.
 */
function drawLitter(ctx: Ctx, map: MidwayMap) {
  const isPath = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < map.width && y < map.height && map.ground[y * map.width + x] === 'path';
  const sides = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (!isPath(x, y)) continue;
      if (hash(x, y, 7) > 0.7) {
        const [px, py] = at(x + 0.2 + hash(x, y, 8) * 0.6, y + 0.2 + hash(x, y, 9) * 0.6);
        oval(ctx, px, py, 9 + hash(x, y, 10) * 6, 4, palette.puddle);
        stroke(
          ctx,
          [
            [px - 4, py - 1],
            [px + 3, py + 1],
          ],
          hash(x, y, 11) > 0.5 ? palette.sky2 : palette.pinkShade,
          0.8,
        );
      }
      for (let i = 0; i < 3; i++) {
        if (hash(x, y, 20 + i) > 0.6) continue;
        const [px, py] = at(x + hash(x, y, 30 + i), y + hash(x, y, 40 + i));
        if (hash(x, y, 50 + i) > 0.4) {
          poly(
            ctx,
            [
              [px - 2, py - 1],
              [px + 1.5, py - 1.8],
              [px + 2.5, py + 0.5],
              [px - 1, py + 1.2],
            ],
            palette.paper,
          );
        } else {
          oval(ctx, px, py, 1.6, 1, palette.rust);
        }
      }
      // Rubbish piled where the pavement meets the plots beside it.
      for (const [dx, dy] of sides) {
        if (isPath(x + dx, y + dy) || hash(x, y, 60 + dx * 2 + dy) > 0.45) continue;
        const bx = x + 0.5 + dx * 0.32;
        const by = y + 0.5 + dy * 0.32;
        const n = 2 + Math.floor(hash(x, y, 70 + dx + dy * 3) * 3);
        for (let i = 0; i < n; i++) {
          const s = (i / Math.max(1, n - 1) - 0.5) * 0.6;
          const p = at(bx + dy * s, by + dx * s, i === 1 ? 3 : 0);
          if (hash(x + i, y, 80) > 0.75) {
            box(
              ctx,
              bx + dy * s - 0.1,
              by + dx * s - 0.1,
              0.2,
              0.2,
              0,
              4,
              palette.cardboardLight,
              palette.cardboard,
              palette.cardboardShade,
            );
          } else {
            binBag(
              ctx,
              p,
              2.8 + hash(x, y + i, 81),
              palette.bags[(x + y + i) % palette.bags.length],
            );
          }
        }
      }
    }
  }
}

function cityBlock(ctx: Ctx, x: number, y: number, seed: number) {
  const h = 26 + Math.floor(hash(seed, 3) * 3) * 8;
  const [px, py] = at(x + 0.7, y + 0.7);
  oval(ctx, px + 6, py + 1, 16, 6, palette.shadow);
  building(ctx, x, y, 1.4, 1.4, 0, h, seed * 5);
}

function hedge(ctx: Ctx, area: Rect) {
  box(
    ctx,
    area.x + 0.15,
    area.y + 0.15,
    area.w - 0.3,
    area.h - 0.3,
    0,
    9,
    palette.hedgeLight,
    palette.hedge,
    palette.hedgeDark,
  );
}

/** The hedge's front two sides, which can stand in front of anything. */
export function drawFrontHedge(ctx: Ctx, map: MidwayMap) {
  const h = map.height - 1;
  hedge(ctx, { x: map.width - 1, y: 1, w: 1, h: map.height - 1 });
  hedge(ctx, { x: 1, y: h, w: map.avenueX - 1, h: 1 });
  hedge(ctx, { x: map.avenueX + 2, y: h, w: map.width - map.avenueX - 3, h: 1 });
}

// ── Striped canopies ──────────────────────────────────────────────────────

interface Stripes {
  a: string;
  aShade: string;
  b: string;
  bShade: string;
}

const BLUE: Stripes = {
  a: palette.blue,
  aShade: palette.blueShade,
  b: palette.cream,
  bShade: palette.creamShade,
};

function rimPoint(c: Pt, r: number, angle: number, z: number): Pt {
  return [c[0] + Math.cos(angle) * r * ISO_RX, c[1] + Math.sin(angle) * r * ISO_RY - z];
}

/** A striped, slightly domed cone roof. `turn` spins the stripes. */
function dome(
  ctx: Ctx,
  c: Pt,
  r: number,
  z: number,
  h: number,
  colors: Stripes,
  turn = 0,
  count = 16,
) {
  const apex: Pt = [c[0], c[1] - z - h];
  const wedges = Array.from({ length: count }, (_, k) => {
    const a0 = turn + (k / count) * Math.PI * 2;
    const a1 = turn + ((k + 1) / count) * Math.PI * 2;
    return { k, a0, a1, mid: (a0 + a1) / 2 };
  }).sort((p, q) => Math.sin(p.mid) - Math.sin(q.mid));
  for (const { k, a0, a1, mid } of wedges) {
    const control = (angle: number) => rimPoint(c, r * 0.92, angle, z + h * 0.6);
    const start = rimPoint(c, r, a0, z);
    const end = rimPoint(c, r, a1, z);
    const c0 = control(a0);
    const c1 = control(a1);
    ctx.beginPath();
    ctx.moveTo(apex[0], apex[1]);
    ctx.quadraticCurveTo(c0[0], c0[1], start[0], start[1]);
    for (let i = 1; i <= 3; i++) {
      const p = rimPoint(c, r, lerp(a0, a1, i / 3), z);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.lineTo(end[0], end[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], apex[0], apex[1]);
    const shade = Math.cos(mid) > 0.45;
    ctx.fillStyle =
      k % 2 === 0 ? (shade ? colors.aShade : colors.a) : shade ? colors.bShade : colors.b;
    ctx.fill();
  }
}

function knob(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 3, 3, palette.gold);
  oval(ctx, x - 1, y - 1, 1.2, 1.2, palette.cream);
}

// ── Junk: garbage heaps and police spinners ───────────────────────────────

/** A bin bag, tied at the top, sitting on screen point `p`. */
function binBag(ctx: Ctx, p: Pt, size: number, color: string) {
  oval(ctx, p[0], p[1] - size * 0.7, size * 1.2, size, color);
  oval(ctx, p[0] - size * 0.4, p[1] - size * 1.1, size * 0.4, size * 0.3, palette.bagShine);
  poly(
    ctx,
    [
      [p[0] - size * 0.35, p[1] - size * 1.75],
      [p[0] + size * 0.35, p[1] - size * 1.75],
      [p[0], p[1] - size * 1.45],
    ],
    color,
  );
}

function drum(ctx: Ctx, p: Pt) {
  oval(ctx, p[0], p[1], 5, 2.5, palette.rustShade);
  ctx.fillStyle = palette.rust;
  ctx.fillRect(p[0] - 5, p[1] - 12, 10, 12);
  ctx.fillStyle = palette.rustShade;
  ctx.fillRect(p[0] - 5, p[1] - 8, 10, 1.2);
  ctx.fillRect(p[0] - 5, p[1] - 4, 10, 1.2);
  oval(ctx, p[0], p[1] - 12, 5, 2.5, palette.rustLight);
}

function tyre(ctx: Ctx, p: Pt) {
  oval(ctx, p[0], p[1] - 2, 6, 3.2, palette.tyre);
  oval(ctx, p[0], p[1] - 2.4, 2.6, 1.2, palette.bagBlack);
}

const NEON_SIGNS = ['HOTEL', 'BAR', 'NOODLE', 'ATARI', 'TDK'] as const;

/** A broken neon sign thrown on the heap, still flickering. */
function brokenSign(ctx: Ctx, p: Pt, variant: number, t: number) {
  const text = NEON_SIGNS[variant % NEON_SIGNS.length];
  const color = variant % 2 === 0 ? palette.pink : palette.sky2;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(variant % 2 === 0 ? -0.25 : 0.2);
  ctx.fillStyle = palette.windowDark;
  ctx.beginPath();
  ctx.roundRect(-16, -14, 32, 12, 2);
  ctx.fill();
  // Mostly dark, buzzing back on now and then.
  if (Math.sin(t * 7 + variant * 2) > 0.3 || Math.sin(t * 31 + variant) > 0.9) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = canvasFont('small', 'bold');
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.scale(0.5, 0.5);
    ctx.fillText(text, 0, -15, 56);
  }
  ctx.restore();
}

/**
 * A heap of the city's rubbish where a tent once stood: bin bags, sodden
 * boxes, rusting drums and old tyres, piled highest in the middle, with a
 * dead neon sign on top. `variant` shuffles how it lies.
 */
function garbagePile(ctx: Ctx, prop: Prop, t: number) {
  const random = seededRandom(prop.variant * 7919 + prop.x * 31 + prop.y);
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const rx = prop.w / 2 - 0.3;
  const ry = prop.h / 2 - 0.3;
  const peak = 18 + Math.min(prop.w, prop.h) * 4;

  // A dark, wet spill round the heap, and the heap itself in layers of bags.
  poly(
    ctx,
    rectPoints({ x: prop.x + 0.15, y: prop.y + 0.15, w: prop.w - 0.3, h: prop.h - 0.3 }),
    palette.shadow,
  );
  const c = at(cx, cy);
  const layers = 6;
  for (let i = 0; i < layers; i++) {
    const s = 1 - i / layers;
    oval(
      ctx,
      c[0],
      c[1] - (peak * i) / layers,
      ((rx + ry) / 2) * ISO_RX * s,
      ((rx + ry) / 2) * ISO_RY * s,
      i % 2 === 0 ? palette.bagBlack : palette.bagShade,
    );
  }

  // Loose rubbish on the surface, drawn back to front.
  const kinds = ['bag', 'bag', 'bag', 'bag', 'box', 'box', 'drum', 'tyre'] as const;
  const items: { x: number; y: number; z: number; kind: (typeof kinds)[number]; n: number }[] = [];
  const count = Math.round(prop.w * prop.h * 3);
  while (items.length < count) {
    const u = random() * 2 - 1;
    const v = random() * 2 - 1;
    const r = Math.hypot(u, v);
    if (r > 1) continue;
    items.push({
      x: cx + u * rx * 0.7,
      y: cy + v * ry * 0.7,
      z: peak * (1 - r) * 0.85,
      kind: kinds[Math.floor(random() * kinds.length)],
      n: items.length,
    });
  }
  items.sort((a, b) => a.x + a.y - (b.x + b.y));
  for (const item of items) {
    const p = at(item.x, item.y, item.z);
    switch (item.kind) {
      case 'bag':
        binBag(ctx, p, 4 + (item.n % 3), palette.bags[item.n % palette.bags.length]);
        break;
      case 'box':
        box(
          ctx,
          item.x - 0.15,
          item.y - 0.15,
          0.3,
          0.3,
          item.z,
          7,
          palette.cardboardLight,
          palette.cardboard,
          palette.cardboardShade,
        );
        break;
      case 'drum':
        drum(ctx, p);
        break;
      case 'tyre':
        tyre(ctx, p);
        tyre(ctx, [p[0], p[1] - 3]);
        break;
    }
  }
  brokenSign(ctx, at(cx + rx * 0.3, cy + ry * 0.3, peak * 0.6), prop.variant, t);

  // Bags spilling off the heap onto the ground in front.
  for (let i = 0; i < 4; i++) {
    const p = at(cx + rx * (0.6 + i * 0.1), cy + ry * (0.9 - i * 0.45));
    binBag(ctx, p, 4.5, palette.bags[(i + prop.variant) % palette.bags.length]);
  }
}

/** How high a hovering spinner floats above its pad. */
const SPINNER_HOVER = 18;

/**
 * A police spinner, the flying car from Blade Runner: a dark wedge of a body
 * with a glass canopy, POLICE down the side, a flashing light bar on the roof
 * and thrusters glowing underneath. Variant 0 hovers over a landing pad; the
 * others sit parked on the ground.
 */
function spinner(ctx: Ctx, prop: Prop, t: number) {
  const hovering = prop.variant % 2 === 0;
  const length = Math.min(prop.w - 0.8, 2.6);
  const width = Math.min(prop.h - 0.8, 1.1);
  const x0 = prop.x + (prop.w - length) / 2 - 0.2;
  const y0 = prop.y + (prop.h - width) / 2;
  const x1 = x0 + length;
  const y1 = y0 + width;
  const ym = (y0 + y1) / 2;
  const z = hovering ? SPINNER_HOVER + Math.sin(t * 1.6 + prop.x) * 2.5 : 3;
  const flash = Math.floor(t * 6) % 2 === 0;

  if (hovering) {
    // The landing pad, its edge lights chasing round.
    const pad = { x: prop.x + 0.25, y: prop.y + 0.25, w: prop.w - 0.5, h: prop.h - 0.5 };
    poly(ctx, rectPoints(pad), palette.concreteShade);
    poly(
      ctx,
      rectPoints({ x: pad.x + 0.3, y: pad.y + 0.3, w: pad.w - 0.6, h: pad.h - 0.6 }),
      palette.concrete,
    );
    const edge = rectPoints({ x: pad.x + 0.15, y: pad.y + 0.15, w: pad.w - 0.3, h: pad.h - 0.3 });
    for (let side = 0; side < 4; side++) {
      const [a, b] = [edge[side], edge[(side + 1) % 4]];
      for (let i = 0; i < 4; i++) {
        const s = (i + 0.5) / 4;
        const on = Math.floor(t * 4) % 4 === i;
        oval(
          ctx,
          lerp(a[0], b[0], s),
          lerp(a[1], b[1], s),
          1.4,
          0.8,
          on ? palette.gold : palette.goldShade,
        );
      }
    }
  } else {
    // Landing skids.
    for (const sy of [y0 + 0.15, y1 - 0.15])
      box(
        ctx,
        x0 + 0.3,
        sy - 0.04,
        length - 0.6,
        0.08,
        0,
        3,
        palette.metal,
        palette.metalShade,
        palette.metalShade,
      );
  }

  // Its shadow on the ground, smaller the higher it floats.
  const spread = hovering ? 0.15 : 0;
  poly(
    ctx,
    rectPoints({
      x: x0 + spread,
      y: y0 + spread,
      w: length + 0.4 - spread * 2,
      h: width - spread * 2,
    }),
    palette.shadow,
  );

  // Thrusters glowing underneath.
  if (hovering) {
    ctx.globalAlpha *= 0.45;
    for (const tx of [x0 + 0.4, x1 - 0.3]) {
      const p = at(tx, ym, z * 0.5);
      ctx.fillStyle = palette.sky2;
      ctx.beginPath();
      ctx.ellipse(p[0], p[1], 7, z * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha /= 0.45;
  }

  // The hull, and the sloping nose pointing down the avenue.
  box(
    ctx,
    x0,
    y0,
    length,
    width,
    z,
    8,
    palette.spinnerLight,
    palette.spinner,
    palette.spinnerShade,
  );
  const nose = x1 + 0.5;
  poly(
    ctx,
    [at(x1, y1, z), at(nose, y1 - 0.15, z + 1), at(nose, y1 - 0.15, z + 4), at(x1, y1, z + 8)],
    palette.spinner,
  );
  poly(
    ctx,
    [
      at(nose, y1 - 0.15, z + 1),
      at(nose, y0 + 0.15, z + 1),
      at(nose, y0 + 0.15, z + 4),
      at(nose, y1 - 0.15, z + 4),
    ],
    palette.spinnerShade,
  );
  poly(
    ctx,
    [at(x1, y0, z + 8), at(x1, y1, z + 8), at(nose, y1 - 0.15, z + 4), at(nose, y0 + 0.15, z + 4)],
    palette.spinnerLight,
  );

  // A white stripe and POLICE down the side.
  poly(
    ctx,
    [at(x0, y1, z + 2.5), at(x1, y1, z + 2.5), at(x1, y1, z + 4), at(x0, y1, z + 4)],
    palette.cream,
  );
  onPlane(ctx, at(x0 + length * 0.55, y1, z + 6), () => {
    ctx.font = canvasFont('small', 'bold');
    ctx.fillStyle = palette.white;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.scale(0.32, 0.32);
    ctx.fillText('POLICE', 0, 0);
  });

  // The canopy, with its windscreen sloping down to the nose.
  const cabin0 = x0 + 0.45;
  const cabin1 = cabin0 + length * 0.42;
  box(
    ctx,
    cabin0,
    y0 + 0.15,
    cabin1 - cabin0,
    width - 0.3,
    z + 8,
    7,
    palette.glassLight,
    palette.glass,
    palette.glassShade,
  );
  poly(
    ctx,
    [
      at(cabin1, y0 + 0.15, z + 15),
      at(cabin1, y1 - 0.15, z + 15),
      at(cabin1 + 0.45, y1 - 0.15, z + 8),
      at(cabin1 + 0.45, y0 + 0.15, z + 8),
    ],
    palette.glassLight,
  );
  // The tail fin.
  box(
    ctx,
    x0,
    ym - 0.05,
    0.35,
    0.1,
    z + 8,
    6,
    palette.spinnerLight,
    palette.spinner,
    palette.spinnerShade,
  );

  // The light bar, flashing red and blue, and running lights fore and aft.
  const bar = cabin0 + (cabin1 - cabin0) / 2 - 0.1;
  box(
    ctx,
    bar,
    y0 + 0.2,
    0.2,
    (width - 0.4) / 2,
    z + 15,
    2,
    flash ? palette.red : palette.redShade,
    palette.redShade,
    palette.redShade,
  );
  box(
    ctx,
    bar,
    ym,
    0.2,
    (width - 0.4) / 2,
    z + 15,
    2,
    flash ? palette.blueShade : palette.blue,
    palette.blueShade,
    palette.blueShade,
  );
  const beacon = at(bar + 0.1, ym, z + 17);
  ctx.globalAlpha *= 0.3;
  oval(ctx, beacon[0], beacon[1], 14, 8, flash ? palette.red : palette.blue);
  ctx.globalAlpha /= 0.3;
  const head = at(nose, ym, z + 3);
  oval(ctx, head[0], head[1], 1.6, 1.6, palette.gold);
  const tail = at(x0, y1 - 0.1, z + 5);
  oval(ctx, tail[0], tail[1], 1.4, 1.4, palette.red);
}

/**
 * A police spinner seen side on, far off over the city: a dark wedge with a
 * searchlight sweeping down and its light bar blinking. `dir` is 1 flying
 * right and -1 flying left.
 */
export function drawFlyingSpinner(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  dir: number,
  t: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * dir, size);
  ctx.globalAlpha *= 0.12;
  poly(
    ctx,
    [
      [10, 2],
      [70, 60],
      [30, 60],
    ],
    palette.cream,
  );
  ctx.globalAlpha /= 0.12;
  poly(
    ctx,
    [
      [-14, 0],
      [-10, -4],
      [6, -4],
      [14, 1],
      [12, 3],
      [-12, 3],
    ],
    palette.spinner,
  );
  poly(
    ctx,
    [
      [-6, -4],
      [-3, -8],
      [4, -8],
      [7, -4],
    ],
    palette.glass,
  );
  const flash = Math.floor(t * 5 + x) % 2 === 0;
  oval(ctx, 0, -9, 1.5, 1, flash ? palette.red : palette.blue);
  oval(ctx, 13, 1, 1, 1, palette.gold);
  oval(ctx, -13, 1, 0.9, 0.9, palette.red);
  ctx.restore();
}

// ── Buildings ─────────────────────────────────────────────────────────────

/**
 * Rows of small windows up one face of a building, from ground point `a` to
 * `b`, some lit and some dark. Each lit colour is filled as one path.
 */
function windowGrid(ctx: Ctx, a: Point, b: Point, z: number, h: number, seed: number) {
  const cols = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 0.36));
  const rows = Math.floor((h - 8) / 8);
  const lit = [palette.gold, palette.sky2, palette.windowDark, palette.windowDark] as const;
  for (const color of new Set(lit)) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (lit[Math.floor(hash(col, row, seed) * lit.length)] !== color) continue;
        const s0 = (col + 0.25) / cols;
        const s1 = (col + 0.75) / cols;
        const zb = z + 6 + row * 8;
        const points = [
          at(lerp(a.x, b.x, s0), lerp(a.y, b.y, s0), zb),
          at(lerp(a.x, b.x, s1), lerp(a.y, b.y, s1), zb),
          at(lerp(a.x, b.x, s1), lerp(a.y, b.y, s1), zb + 4),
          at(lerp(a.x, b.x, s0), lerp(a.y, b.y, s0), zb + 4),
        ];
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [px, py] of points.slice(1)) ctx.lineTo(px, py);
        ctx.closePath();
      }
    }
    ctx.fill();
  }
}

/** A concrete block with windows on the two faces we can see. */
function building(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  h: number,
  seed: number,
) {
  box(ctx, x, y, w, d, z, h, palette.concreteLight, palette.concrete, palette.concreteShade);
  windowGrid(ctx, { x, y: y + d }, { x: x + w, y: y + d }, z, h, seed);
  windowGrid(ctx, { x: x + w, y: y + d }, { x: x + w, y }, z, h, seed + 1);
}

const TOWER_BASE = 120;
const TOWER_TOP = 56;

/**
 * A stepped concrete megablock, after the towers of Blade Runner's Los
 * Angeles: lit windows, vertical neon signs and a blinking light on the mast.
 */
function tower(ctx: Ctx, prop: Prop, t: number) {
  const x0 = prop.x + 0.3;
  const y0 = prop.y + 0.3;
  const w = prop.w - 0.6;
  const d = prop.h - 0.6;
  const inset = 0.55;
  poly(ctx, rectPoints({ x: x0 + 0.4, y: y0 + 0.4, w, h: d }), palette.shadow);
  building(ctx, x0, y0, w, d, 0, TOWER_BASE, prop.x * 13 + prop.y);
  building(
    ctx,
    x0 + inset,
    y0 + inset,
    w - inset * 2,
    d - inset * 2,
    TOWER_BASE,
    TOWER_TOP,
    prop.x * 13 + prop.y + 7,
  );

  // Vertical neon signs hung side by side on the front face, tops level,
  // flickering now and then.
  const flicker = Math.sin(t * 13) > 0.97 ? 0.35 : 1;
  const words = ['TYRELL', 'CORP'];
  const tallest = Math.max(...words.map((word) => word.length));
  words.forEach((letters, column) => {
    const z = 30 + (tallest - letters.length) * 12;
    onPlane(ctx, at(x0 + 0.45 + column * 1.2, y0 + d + 0.05, z), () => {
      ctx.fillStyle = palette.windowDark;
      ctx.beginPath();
      ctx.roundRect(-8, -letters.length * 12 - 4, 16, letters.length * 12 + 8, 3);
      ctx.fill();
      ctx.globalAlpha = flicker;
      ctx.strokeStyle = palette.pink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = canvasFont('small', 'bold');
      ctx.fillStyle = palette.pink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < letters.length; i++) {
        ctx.fillText(letters[i], 0, -letters.length * 12 + 6 + i * 12, 12);
      }
      ctx.globalAlpha = 1;
    });
  });

  // A mast on the roof, with a warning light for the spinners.
  const roof = at(x0 + w / 2, y0 + d / 2, TOWER_BASE + TOWER_TOP);
  stroke(
    ctx,
    [
      [roof[0], roof[1]],
      [roof[0], roof[1] - 24],
    ],
    palette.metalShade,
    1.6,
  );
  if (Math.sin(t * 3) > 0) oval(ctx, roof[0], roof[1] - 25, 2.2, 2.2, palette.red);
}

// ── Square things ─────────────────────────────────────────────────────────

function wheel(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r, palette.woodDark);
  oval(ctx, x, y, r * 0.65, r * 0.65, palette.gold);
  oval(ctx, x, y, r * 0.25, r * 0.25, palette.woodDark);
}

function wagon(ctx: Ctx, prop: Prop) {
  const body =
    prop.variant % 2 === 0
      ? { top: palette.red, left: palette.red, right: palette.redShade }
      : { top: palette.blue, left: palette.blue, right: palette.blueShade };
  const x = prop.x + 0.1;
  const y = prop.y + 0.1;
  const w = prop.w - 0.2;
  const d = prop.h - 0.25;
  poly(ctx, rectPoints({ x: x + 0.3, y: y + 0.3, w, h: d }), palette.shadow);
  box(ctx, x, y, w, d, 7, 24, body.top, body.left, body.right);
  // Cage bars along the side.
  for (let i = 1; i < 14; i++) {
    const bx = lerp(x + 0.3, x + w - 0.3, i / 14);
    stroke(ctx, [at(bx, y + d, 11), at(bx, y + d, 27)], palette.cream, 1.4);
  }
  poly(
    ctx,
    [
      at(x + 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 12.5),
      at(x + 0.25, y + d, 12.5),
    ],
    palette.gold,
  );
  box(
    ctx,
    x - 0.05,
    y - 0.05,
    w + 0.1,
    d + 0.1,
    31,
    3,
    palette.gold,
    palette.goldShade,
    palette.goldShade,
  );
  // A gold crest on the side, and the wheels.
  const crest = at(x + w / 2, y + d, 33);
  oval(ctx, crest[0], crest[1] - 2, 7, 4, palette.gold);
  for (const wx of [x + 0.45, x + w - 0.45]) {
    const p = at(wx, y + d + 0.02, 6);
    wheel(ctx, p[0], p[1], 6);
  }
}

function person(
  ctx: Ctx,
  x: number,
  y: number,
  look: Look,
  options: { swing?: number; back?: boolean; dir?: number; player?: boolean; t?: number } = {},
) {
  const swing = options.swing ?? 0;
  const dir = options.dir ?? 1;
  oval(ctx, x, y, 5, 2, palette.shadow);
  if (options.player) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  stroke(
    ctx,
    [
      [x - 1.6, y - 8],
      [x - 1.6 + swing * 1.6, y - 1],
    ],
    look.pants,
    2.6,
  );
  stroke(
    ctx,
    [
      [x + 1.6, y - 8],
      [x + 1.6 - swing * 1.6, y - 1],
    ],
    look.pants,
    2.6,
  );
  ctx.fillStyle = look.shirt;
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 16.5, 8, 9.5, 3);
  ctx.fill();
  stroke(
    ctx,
    [
      [x - 4, y - 15],
      [x - 5 - swing, y - 9],
    ],
    look.skin,
    2,
  );
  stroke(
    ctx,
    [
      [x + 4, y - 15],
      [x + 5 + swing, y - 9],
    ],
    look.skin,
    2,
  );
  oval(ctx, x, y - 20.5, 4, 4, look.skin);
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  if (options.back) ctx.arc(x, y - 20.8, 4.2, 0, Math.PI * 2);
  else ctx.arc(x, y - 21, 4.2, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (!options.back) {
    oval(ctx, x - 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
    oval(ctx, x + 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
  }
  if (look.cap) {
    ctx.fillStyle = look.cap;
    ctx.beginPath();
    ctx.arc(x, y - 22, 4.4, Math.PI, Math.PI * 2);
    ctx.fill();
    if (!options.back)
      poly(
        ctx,
        [
          [x, y - 22.5],
          [x + dir * 7, y - 22.5],
          [x + dir * 7, y - 21.3],
          [x, y - 21.3],
        ],
        look.cap,
      );
  }
  if (options.player) {
    const hop = Math.sin((options.t ?? 0) * 5) * 1.5;
    poly(
      ctx,
      [
        [x - 4, y - 34 + hop],
        [x + 4, y - 34 + hop],
        [x, y - 29 + hop],
      ],
      palette.gold,
    );
  }
}

function cart(ctx: Ctx, prop: Prop, t: number) {
  const kind = prop.variant % CART_KINDS.length;
  const x = prop.x + 0.18;
  const y = prop.y + 0.3;
  const w = 0.64;
  const d = 0.45;
  const look = visitorLook(prop.x + prop.y);
  // The vendor stands behind the cart.
  const vendor = at(prop.x + 0.5, prop.y + 0.12);
  person(ctx, vendor[0], vendor[1], { ...look, shirt: palette.cream, cap: palette.red });
  poly(ctx, rectPoints({ x: x + 0.15, y: y + 0.15, w, h: d }), palette.shadow);

  const body =
    kind === 0
      ? { top: palette.cream, left: palette.red, right: palette.redShade }
      : kind === 1
        ? { top: palette.cream, left: palette.pink, right: palette.pinkShade }
        : { top: palette.cream, left: palette.blue, right: palette.blueShade };
  box(ctx, x, y, w, d, 5, 14, body.top, body.left, body.right);
  stripedWall(ctx, { x, y: y + d }, { x: x + w, y: y + d }, 9, 3, 6, [palette.cream, body.left]);
  const wheelAt = at(x + w * 0.3, y + d + 0.02, 5);
  wheel(ctx, wheelAt[0], wheelAt[1], 5);
  const top = at(x + w / 2, y + d / 2, 19);

  if (kind === 0) {
    box(
      ctx,
      x + 0.06,
      y + 0.06,
      w - 0.12,
      d - 0.12,
      19,
      10,
      'rgba(255,255,255,0.35)',
      'rgba(255,255,255,0.45)',
      'rgba(255,255,255,0.3)',
    );
    for (let i = 0; i < 9; i++)
      oval(
        ctx,
        top[0] - 8 + (i % 5) * 4,
        top[1] - 3 - Math.floor(i / 5) * 3 - (i % 2),
        2,
        2,
        palette.cream,
      );
    box(ctx, x, y, w, d, 29, 2, palette.red, palette.red, palette.redShade);
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++) {
      const sx = top[0] - 7 + i * 7;
      const bob = Math.sin(t * 2 + i) * 0.5;
      stroke(
        ctx,
        [
          [sx, top[1]],
          [sx, top[1] - 9],
        ],
        palette.cream,
        1,
      );
      oval(ctx, sx, top[1] - 13 + bob, 4.5, 4.5, palette.pink);
      oval(ctx, sx - 1.5, top[1] - 14.5 + bob, 1.8, 1.8, palette.cream);
    }
  } else if (kind === 2) {
    stroke(ctx, [top, [top[0], top[1] - 22]], palette.metalShade, 1.2);
    dome(ctx, [top[0], top[1] - 18], 0.75, 0, 9, BLUE, 0, 10);
    for (let i = 0; i < 3; i++)
      oval(
        ctx,
        top[0] - 6 + i * 6,
        top[1] - 2,
        2.5,
        2.5,
        [palette.pink, palette.cream, palette.woodLight][i],
      );
  } else {
    // A giant drink on the roof.
    const [cx, cy] = top;
    poly(
      ctx,
      [
        [cx - 5, cy],
        [cx + 5, cy],
        [cx + 7, cy - 16],
        [cx - 7, cy - 16],
      ],
      palette.red,
    );
    poly(
      ctx,
      [
        [cx - 5.5, cy - 6],
        [cx + 5.5, cy - 6],
        [cx + 6, cy - 10],
        [cx - 6, cy - 10],
      ],
      palette.cream,
    );
    oval(ctx, cx, cy - 16, 7, 2, palette.cream);
    stroke(
      ctx,
      [
        [cx + 1, cy - 16],
        [cx + 4, cy - 24],
      ],
      palette.cream,
      1.5,
    );
  }

  // A little sign above it all.
  const sign = at(prop.x + 0.5, prop.y + 0.5, kind === 2 ? 50 : 42);
  onPlane(ctx, sign, () =>
    signBoard(ctx, CART_KINDS[kind].toUpperCase(), 30, 9, {
      board: palette.board,
      edge: palette.woodDark,
      text: palette.ink,
    }),
  );
}

function ticketBooth(ctx: Ctx, prop: Prop) {
  const x = prop.x + 0.15;
  const y = prop.y + 0.15;
  poly(ctx, rectPoints({ x: x + 0.2, y: y + 0.2, w: 0.7, h: 0.7 }), palette.shadow);
  box(ctx, x, y, 0.7, 0.7, 0, 26, palette.cream, palette.red, palette.redShade);
  poly(
    ctx,
    [
      at(x + 0.15, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 20),
      at(x + 0.15, y + 0.7, 20),
    ],
    palette.opening,
  );
  for (let i = 0; i < 6; i++) {
    const xa = lerp(x - 0.05, x + 0.75, i / 6);
    const xb = lerp(x - 0.05, x + 0.75, (i + 1) / 6);
    poly(
      ctx,
      [at(xa, y + 0.7, 23), at(xb, y + 0.7, 23), at(xb, y + 0.95, 17), at(xa, y + 0.95, 17)],
      i % 2 ? palette.cream : palette.blue,
    );
  }
  box(ctx, x - 0.05, y - 0.05, 0.8, 0.8, 26, 3, palette.blue, palette.blueShade, palette.blueShade);
  onPlane(ctx, at(x + 0.35, y + 0.35, 38), () =>
    signBoard(ctx, 'TICKETS', 28, 9, { board: palette.gold, edge: palette.red, text: palette.red }),
  );
}

function bench(ctx: Ctx, prop: Prop) {
  const x = prop.x + 0.12;
  const y = prop.y + 0.4;
  for (const lx of [x + 0.08, x + 0.68])
    box(ctx, lx, y + 0.05, 0.05, 0.2, 0, 6, palette.woodDark, palette.woodDark, palette.woodDark);
  box(ctx, x, y, 0.76, 0.26, 6, 2, palette.woodLight, palette.wood, palette.woodDark);
  box(ctx, x, y - 0.02, 0.76, 0.06, 8, 7, palette.woodLight, palette.wood, palette.woodDark);
}

function planter(ctx: Ctx, prop: Prop) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 3, c[1] + 1, 10, 4, palette.shadow);
  box(
    ctx,
    prop.x + 0.28,
    prop.y + 0.28,
    0.44,
    0.44,
    0,
    8,
    palette.creamShade,
    palette.cream,
    palette.creamShade,
  );
  oval(ctx, c[0] - 3, c[1] - 13, 5, 5, palette.hedge);
  oval(ctx, c[0] + 3, c[1] - 13, 5, 5, palette.hedgeDark);
  oval(ctx, c[0], c[1] - 17, 5, 5, palette.hedgeLight);
}

function balloons(ctx: Ctx, prop: Prop, t: number) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 2, c[1] + 1, 5, 2, palette.shadow);
  box(
    ctx,
    prop.x + 0.42,
    prop.y + 0.42,
    0.16,
    0.16,
    0,
    4,
    palette.blue,
    palette.blueShade,
    palette.blueShade,
  );
  for (let i = 0; i < 3; i++) {
    const bob = Math.sin(t * 1.8 + i + prop.x) * 1.5;
    const bx = c[0] - 6 + i * 6;
    const by = c[1] - 40 - (i === 1 ? 7 : 0) + bob;
    const color = palette.balloons[(i + prop.x) % palette.balloons.length];
    ctx.strokeStyle = palette.metalShade;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(c[0], c[1] - 4);
    ctx.quadraticCurveTo(bx, by + 18, bx, by + 7);
    ctx.stroke();
    oval(ctx, bx, by, 5, 6.5, color);
    oval(ctx, bx - 1.8, by - 2.5, 1.4, 2, 'rgba(255,255,255,0.6)');
    poly(
      ctx,
      [
        [bx - 1, by + 7],
        [bx + 1, by + 7],
        [bx, by + 6],
      ],
      color,
    );
  }
}

/** How high a billboard's sign stands, to the bottom of its board. */
const BILLBOARD_HEIGHT = 40;

/**
 * The billboard's sign, in plane-local pixels: the banner plus its purple frame.
 * The board keeps the banner image's shape, 4 by 1.
 */
const BILLBOARD_SIGN = { width: 144, height: 36, frame: 3 };

let banner: HTMLImageElement | undefined;

/** The AI DevCon banner, loaded the first time the billboard is drawn. */
function bannerImage(): HTMLImageElement {
  if (!banner) {
    banner = new Image();
    banner.src = bannerUrl;
  }
  return banner;
}

/** Where a billboard's posts stand, and the point its sign is centred on. */
function billboardFrame(prop: Prop) {
  const y = prop.y + 0.5;
  const left = prop.x + 0.35;
  const right = prop.x + prop.w - 0.35;
  return { y, left, right, centre: at((left + right) / 2, y, BILLBOARD_HEIGHT + 18) };
}

/**
 * The screen box a billboard covers, sign and posts, for clicks and fading.
 * The sign sits on a slanted plane (see onPlane), so its corners are mapped
 * with the same 0.894 and 0.447 factors.
 */
function billboardBounds(prop: Prop): Box {
  const { y, left, right, centre } = billboardFrame(prop);
  const halfWidth = BILLBOARD_SIGN.width / 2 + BILLBOARD_SIGN.frame;
  const halfHeight = BILLBOARD_SIGN.height / 2 + BILLBOARD_SIGN.frame;
  const feet = [at(left, y), at(right, y)];
  return {
    left: Math.min(centre[0] - 0.894 * halfWidth, ...feet.map((p) => p[0])),
    right: Math.max(centre[0] + 0.894 * halfWidth, ...feet.map((p) => p[0])),
    top: centre[1] - 0.447 * halfWidth - halfHeight,
    bottom: Math.max(centre[1] + 0.447 * halfWidth + halfHeight, ...feet.map((p) => p[1])),
  };
}

/** The AI DevCon billboard: the event banner, lit, on two posts. Clicking it opens the event page. */
function billboard(ctx: Ctx, prop: Prop, t: number) {
  const { y, left, right, centre } = billboardFrame(prop);
  poly(
    ctx,
    rectPoints({ x: prop.x + 0.3, y: prop.y + 0.4, w: prop.w - 0.4, h: 0.5 }),
    palette.shadow,
  );
  for (const px of [left, right]) {
    box(
      ctx,
      px - 0.07,
      y - 0.07,
      0.14,
      0.14,
      0,
      BILLBOARD_HEIGHT + 12,
      palette.woodLight,
      palette.wood,
      palette.woodDark,
    );
  }
  onPlane(ctx, centre, () => {
    const { width, height, frame } = BILLBOARD_SIGN;
    ctx.fillStyle = palette.purple;
    ctx.beginPath();
    ctx.roundRect(
      -width / 2 - frame,
      -height / 2 - frame,
      width + frame * 2,
      height + frame * 2,
      5,
    );
    ctx.fill();
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -height / 2, width, height, 3);
    ctx.fill();
    // Until the banner loads, the board stays plain.
    const image = bannerImage();
    if (image.complete && image.naturalWidth > 0) {
      ctx.save();
      ctx.clip();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, -width / 2, -height / 2, width, height);
      ctx.restore();
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = Math.sin(t * 4 - i * 0.7) > 0 ? palette.cream : palette.goldShade;
      ctx.beginPath();
      ctx.arc(-width / 2 + 4 + i * ((width - 8) / 11), -height / 2 - 1.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** How high the top of a bunting pole is. */
const POLE_HEIGHT = 44;

function buntingPole(ctx: Ctx, prop: Prop) {
  const [x, y] = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, x + 2, y + 1, 4, 1.6, palette.shadow);
  poly(
    ctx,
    [
      [x - 1.3, y],
      [x + 1.3, y],
      [x + 1.3, y - POLE_HEIGHT],
      [x - 1.3, y - POLE_HEIGHT],
    ],
    palette.cream,
  );
  for (let z = 4; z < POLE_HEIGHT; z += 8)
    poly(
      ctx,
      [
        [x - 1.3, y - z],
        [x + 1.3, y - z - 2],
        [x + 1.3, y - z - 5],
        [x - 1.3, y - z - 3],
      ],
      palette.red,
    );
  knob(ctx, x, y - POLE_HEIGHT - 1);
}

/** Bunting between the poles, skipping any strung outside the view. */
export function drawBunting(ctx: Ctx, map: MidwayMap, t: number, view: Box) {
  map.bunting.forEach(([a, b], n) => {
    const p = at(a.x + 0.5, a.y + 0.5, POLE_HEIGHT - 2);
    const q = at(b.x + 0.5, b.y + 0.5, POLE_HEIGHT - 2);
    if (Math.max(p[0], q[0]) < view.left || Math.min(p[0], q[0]) > view.right) return;
    if (Math.max(p[1], q[1]) + 20 < view.top || Math.min(p[1], q[1]) > view.bottom) return;
    const sag = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.12;
    const points: Pt[] = [];
    const count = 12;
    for (let i = 0; i <= count; i++) {
      const s = i / count;
      points.push([lerp(p[0], q[0], s), lerp(p[1], q[1], s) + 4 * sag * s * (1 - s)]);
    }
    stroke(ctx, points, palette.woodDark, 0.6);
    flags(ctx, points, t, 4, n);
  });
}

function ferrisWheel(ctx: Ctx, prop: Prop, t: number) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const radius = 60;
  const hubZ = 76;
  const spread = 0.28;
  const turn = t * 0.2;
  const cars = 10;
  const hubAt = (offset: number) => at(cx, cy + offset, hubZ);
  const onWheel = (offset: number, angle: number, r = radius): Pt => {
    const [hx, hy] = hubAt(offset);
    return [
      hx + Math.cos(angle) * r * 0.894,
      hy + Math.cos(angle) * r * 0.447 - Math.sin(angle) * r,
    ];
  };
  const ring = (offset: number, r: number, color: string, width: number) => {
    const points: Pt[] = [];
    for (let i = 0; i <= 48; i++) points.push(onWheel(offset, (i / 48) * Math.PI * 2, r));
    stroke(ctx, points, color, width);
  };
  const legs = (offset: number, color: string) => {
    stroke(ctx, [at(cx - 1.4, cy + offset), hubAt(offset), at(cx + 1.4, cy + offset)], color, 4.5);
  };

  const base = at(cx, cy);
  oval(ctx, base[0] + 10, base[1] + 4, 44, 14, palette.shadow);
  legs(-spread - 0.15, palette.creamShade);
  for (const side of [-spread, spread]) {
    if (side > 0) {
      // The cars hang between the two rims.
      for (let i = 0; i < cars; i++) {
        const angle = turn + (i / cars) * Math.PI * 2;
        const [gx, gy] = onWheel(0, angle);
        stroke(
          ctx,
          [
            [gx, gy],
            [gx, gy + 4],
          ],
          palette.metalShade,
          1,
        );
        ctx.fillStyle = palette.red;
        ctx.beginPath();
        ctx.roundRect(gx - 5, gy + 4, 10, 8, 2);
        ctx.fill();
        poly(
          ctx,
          [
            [gx - 6, gy + 4],
            [gx + 6, gy + 4],
            [gx + 4, gy + 1.5],
            [gx - 4, gy + 1.5],
          ],
          palette.gold,
        );
        poly(
          ctx,
          [
            [gx - 3.5, gy + 6],
            [gx + 3.5, gy + 6],
            [gx + 3.5, gy + 8.5],
            [gx - 3.5, gy + 8.5],
          ],
          palette.cream,
        );
      }
    }
    for (let i = 0; i < cars; i++) {
      const angle = turn + (i / cars) * Math.PI * 2;
      stroke(ctx, [hubAt(side), onWheel(side, angle)], palette.cream, 1.4);
    }
    ring(side, radius * 0.6, palette.gold, 4);
    ring(side, radius, side > 0 ? palette.blue : palette.blueShade, 4.5);
  }
  stroke(ctx, [hubAt(-spread), hubAt(spread)], palette.woodDark, 4);
  const hub = hubAt(spread);
  oval(ctx, hub[0], hub[1], 7, 7, palette.wood);
  oval(ctx, hub[0], hub[1], 3.5, 3.5, palette.woodDark);
  legs(spread + 0.15, palette.cream);
  box(ctx, cx - 0.6, cy - 0.5, 1.2, 1, 0, 4, palette.creamShade, palette.cream, palette.creamShade);
}

// ── Booths ────────────────────────────────────────────────────────────────

const BOOTH_SCHEMES = [
  {
    wall: palette.gold,
    wallShade: palette.goldShade,
    awning: [palette.blue, palette.cream],
    awningShade: [palette.blueShade, palette.creamShade],
  },
  {
    wall: palette.cream,
    wallShade: palette.creamShade,
    awning: [palette.red, palette.cream],
    awningShade: [palette.redShade, palette.creamShade],
  },
  {
    wall: palette.sky2,
    wallShade: palette.blue,
    awning: [palette.gold, palette.cream],
    awningShade: [palette.goldShade, palette.creamShade],
  },
  {
    wall: palette.pink,
    wallShade: palette.pinkShade,
    awning: [palette.red, palette.gold],
    awningShade: [palette.redShade, palette.goldShade],
  },
] as const;
const CLOSED_SCHEME = {
  wall: palette.closed,
  wallShade: palette.closedShade,
  awning: [palette.closed, palette.metal],
  awningShade: [palette.closedShade, palette.metalShade],
} as const;

const BOOTH_WALL = 34;
/** How far above a booth's footprint its sign hangs. */
export const BOOTH_SIGN_HEIGHT = BOOTH_WALL + 22;

function target(ctx: Ctx, r: number) {
  const rings = [palette.red, palette.cream, palette.red, palette.cream];
  rings.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1 - i / rings.length), 0, Math.PI * 2);
    ctx.fill();
  });
}

function booth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean) {
  const open = slot.gameId !== undefined;
  const scheme = open ? BOOTH_SCHEMES[slot.index % BOOTH_SCHEMES.length] : CLOSED_SCHEME;
  const x0 = slot.x + 0.15;
  const y0 = slot.y + 0.15;
  const s = 1.7;
  const x1 = x0 + s;
  const y1 = y0 + s;
  const wall = BOOTH_WALL;

  poly(ctx, rectPoints({ x: x0 + 0.35, y: y0 + 0.35, w: s, h: s }), palette.shadow);
  box(ctx, x0, y0, s, s, 0, wall, scheme.wall, scheme.wall, scheme.wallShade);

  // A window and counter on both faces we can see.
  const windows = [
    { a: { x: x0 + 0.15, y: y1 }, b: { x: x1 - 0.15, y: y1 }, out: { x: 0, y: 1 } },
    { a: { x: x1, y: y1 - 0.15 }, b: { x: x1, y: y0 + 0.15 }, out: { x: 1, y: 0 } },
  ];
  windows.forEach(({ a, b, out }, side) => {
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(b.x, b.y, wall - 7), at(a.x, a.y, wall - 7)],
      palette.opening,
    );
    if (open) {
      for (let i = 0; i < 4; i++) {
        const p = at(lerp(a.x, b.x, (i + 0.5) / 4), lerp(a.y, b.y, (i + 0.5) / 4), 13);
        const hop = Math.sin(t * 2 + i + slot.index + side) > 0.9 ? 1.5 : 0;
        const color = palette.balloons[(i + side + slot.index) % palette.balloons.length];
        oval(ctx, p[0], p[1] - hop, 2.6, 2.6, color);
        oval(ctx, p[0] - 1.6, p[1] - 2.4 - hop, 1, 1, color);
        oval(ctx, p[0] + 1.6, p[1] - 2.4 - hop, 1, 1, color);
      }
    } else {
      // Shutters down.
      for (let i = 0; i < 4; i++) {
        const z = 9 + i * 3;
        poly(
          ctx,
          [at(a.x, a.y, z), at(b.x, b.y, z), at(b.x, b.y, z + 2.2), at(a.x, a.y, z + 2.2)],
          palette.metalShade,
        );
      }
    }
    const lip = 0.14;
    const aOut = { x: a.x + out.x * lip, y: a.y + out.y * lip };
    const bOut = { x: b.x + out.x * lip, y: b.y + out.y * lip };
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(bOut.x, bOut.y, 9), at(aOut.x, aOut.y, 9)],
      palette.woodLight,
    );
    poly(
      ctx,
      [at(aOut.x, aOut.y, 9), at(bOut.x, bOut.y, 9), at(bOut.x, bOut.y, 7), at(aOut.x, aOut.y, 7)],
      palette.woodDark,
    );
  });

  box(
    ctx,
    x0 - 0.06,
    y0 - 0.06,
    s + 0.12,
    s + 0.12,
    wall,
    3,
    scheme.wall,
    scheme.wallShade,
    scheme.wallShade,
  );

  // Striped awnings over each window.
  const reach = open ? 0.42 : 0.12;
  const strips = 8;
  for (let i = 0; i < strips; i++) {
    const ya = lerp(y1 + 0.06, y0 - 0.06, i / strips);
    const yb = lerp(y1 + 0.06, y0 - 0.06, (i + 1) / strips);
    poly(
      ctx,
      [
        at(x1 + 0.06, ya, wall),
        at(x1 + 0.06, yb, wall),
        at(x1 + 0.06 + reach, yb, wall - 8),
        at(x1 + 0.06 + reach, ya, wall - 8),
      ],
      scheme.awningShade[i % 2],
    );
  }
  scallops(
    ctx,
    { x: x1 + 0.06 + reach, y: y1 + 0.06 },
    { x: x1 + 0.06 + reach, y: y0 - 0.06 },
    wall - 8,
    strips,
    2.5,
    scheme.awningShade,
  );
  for (let i = 0; i < strips; i++) {
    const xa = lerp(x0 - 0.06, x1 + 0.06, i / strips);
    const xb = lerp(x0 - 0.06, x1 + 0.06, (i + 1) / strips);
    poly(
      ctx,
      [
        at(xa, y1 + 0.06, wall),
        at(xb, y1 + 0.06, wall),
        at(xb, y1 + 0.06 + reach, wall - 8),
        at(xa, y1 + 0.06 + reach, wall - 8),
      ],
      scheme.awning[i % 2],
    );
  }
  scallops(
    ctx,
    { x: x0 - 0.06, y: y1 + 0.06 + reach },
    { x: x1 + 0.06, y: y1 + 0.06 + reach },
    wall - 8,
    strips,
    2.5,
    scheme.awning,
  );

  // The sign on the roof, with the game's name on it.
  const signAt = at(x0 + s / 2, y0 + s / 2, BOOTH_SIGN_HEIGHT - 6);
  onPlane(ctx, signAt, () => {
    ctx.fillStyle = palette.woodDark;
    ctx.fillRect(-20, 2, 2, 12);
    ctx.fillRect(18, 2, 2, 12);
    if (open) {
      ctx.save();
      ctx.translate(0, -18);
      target(ctx, 9);
      ctx.restore();
    }
    signBoard(
      ctx,
      name,
      60,
      16,
      open
        ? { board: palette.cream, edge: palette.red, text: palette.red }
        : { board: palette.metal, edge: palette.closedShade, text: palette.closedShade },
      glow,
    );
    if (open) {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = Math.sin(t * 5 + i * 1.3) > -0.2 ? palette.gold : palette.goldShade;
        ctx.beginPath();
        ctx.arc(-28 + i * (56 / 7), -10, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

// ── Bounds, for clicks and for fading things in front of the player ───────

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The screen box a booth and its sign are drawn in. */
export function boothBounds(slot: BoothSlot): Box {
  const c = toScreen(slot.x + 1, slot.y + 1);
  return { left: c.x - 32, right: c.x + 32, top: c.y - BOOTH_SIGN_HEIGHT - 30, bottom: c.y + 18 };
}

const PROP_HEIGHTS: Record<Prop['kind'], number> = {
  'garbage-pile': 60,
  spinner: SPINNER_HOVER + 50,
  'ferris-wheel': 150,
  tower: TOWER_BASE + TOWER_TOP + 30,
  wagon: 38,
  cart: 50,
  'ticket-booth': 46,
  bench: 16,
  planter: 22,
  balloons: 52,
  'bunting-pole': 0,
  billboard: BILLBOARD_HEIGHT + 40,
};

/** Roughly the screen box a prop is drawn in. */
export function propBounds(prop: Prop): Box {
  if (prop.kind === 'billboard') return billboardBounds(prop);
  const c = toScreen(prop.x + prop.w / 2, prop.y + prop.h / 2);
  const half = ((prop.w + prop.h) * 16) / 2;
  const footprint = ((prop.w + prop.h) * 8) / 2;
  return {
    left: c.x - half,
    right: c.x + half,
    top: c.y - footprint - PROP_HEIGHTS[prop.kind],
    bottom: c.y + footprint,
  };
}

// ── People ────────────────────────────────────────────────────────────────

export interface Look {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  cap?: string;
}

export function visitorLook(n: number): Look {
  return {
    skin: palette.skins[n % palette.skins.length],
    hair: palette.hairs[(n * 3 + 1) % palette.hairs.length],
    shirt: palette.shirts[(n * 2 + 1) % palette.shirts.length],
    pants: palette.pants[n % palette.pants.length],
  };
}

export const PLAYER_LOOK: Look = {
  skin: palette.skins[0],
  hair: palette.hairs[2],
  shirt: palette.red,
  pants: palette.pants[0],
  cap: palette.gold,
};

export function drawWalker(ctx: Ctx, walker: Walker, look: Look, player = false, t = 0) {
  const p = toScreen(walker.x, walker.y);
  const swing = walker.walking ? Math.sin(walker.stride * Math.PI * 2.2) : 0;
  person(ctx, p.x, p.y, look, {
    swing,
    back: walker.facing === 'back',
    dir: walker.flipped ? -1 : 1,
    player,
    t,
  });
}

// ── The gate ──────────────────────────────────────────────────────────────

const ARCH_HEIGHT = 58;
const ARCH_LEFT = -0.45;
const ARCH_RIGHT = 2.2;

export function archBounds(map: MidwayMap): Box {
  const y = map.height - 1;
  const left = toScreen(map.avenueX + ARCH_LEFT - 0.6, y + 0.3);
  const right = toScreen(map.avenueX + ARCH_RIGHT + 0.8, y - 0.3);
  return { left: left.x, right: right.x, top: right.y - ARCH_HEIGHT - 26, bottom: left.y };
}

export function drawArch(ctx: Ctx, map: MidwayMap, t: number) {
  const y = map.height - 0.75;
  const left = map.avenueX + ARCH_LEFT;
  const right = map.avenueX + ARCH_RIGHT;
  for (const px of [left, right])
    box(
      ctx,
      px,
      y - 0.15,
      0.26,
      0.26,
      0,
      ARCH_HEIGHT,
      palette.woodLight,
      palette.wood,
      palette.woodDark,
    );
  const centre = at((left + right + 0.26) / 2, y, ARCH_HEIGHT + 2);
  onPlane(ctx, centre, () => {
    ctx.fillStyle = palette.gold;
    ctx.beginPath();
    ctx.ellipse(0, -10, 18, 14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.red;
    ctx.beginPath();
    ctx.ellipse(0, -10, 12, 9, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    signBoard(ctx, "DECKER'S CARNIVAL", 92, 20, {
      board: palette.wood,
      edge: palette.woodDark,
      text: palette.gold,
    });
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = Math.sin(t * 5 - i * 0.8) > 0 ? palette.cream : palette.goldShade;
      ctx.beginPath();
      ctx.arc(-44 + i * (88 / 13), 13.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  for (const px of [left, right]) {
    const top = at(px + 0.13, y - 0.02, ARCH_HEIGHT);
    flag(ctx, top[0], top[1], t + px, palette.red);
  }
}

// ── The sky ───────────────────────────────────────────────────────────────

export interface Cloud {
  x: number;
  y: number;
  size: number;
  speed: number;
}

export function drawCloud(ctx: Ctx, x: number, y: number, size: number) {
  ctx.fillStyle = palette.cloud;
  ctx.beginPath();
  ctx.roundRect(x - 30 * size, y - 8 * size, 60 * size, 12 * size, 6 * size);
  ctx.arc(x - 14 * size, y - 8 * size, 11 * size, 0, Math.PI * 2);
  ctx.arc(x + 4 * size, y - 13 * size, 15 * size, 0, Math.PI * 2);
  ctx.arc(x + 20 * size, y - 6 * size, 9 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.cloudShade;
  ctx.beginPath();
  ctx.roundRect(x - 30 * size, y, 60 * size, 4 * size, 2 * size);
  ctx.fill();
}

export interface Floater {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** Balloons someone let go of, drifting up into the sky. */
export function drawFloaters(ctx: Ctx, floaters: readonly Floater[]) {
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, 6 - f.age));
    const sway = Math.sin(f.age * 2) * 3;
    ctx.strokeStyle = palette.metalShade;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(f.x + sway, f.y + 7);
    ctx.quadraticCurveTo(f.x + sway - 3, f.y + 13, f.x + sway, f.y + 18);
    ctx.stroke();
    oval(ctx, f.x + sway, f.y, 5, 6.5, f.color);
    oval(ctx, f.x + sway - 1.8, f.y - 2.5, 1.4, 2, 'rgba(255,255,255,0.6)');
  }
  ctx.globalAlpha = 1;
}

// ── The rain ──────────────────────────────────────────────────────────────

/** Streaks of rain per square screen pixel. */
const RAIN_DENSITY = 1 / 2600;
const RAIN_SLANT = 0.18;

/**
 * Rain falling over the whole view, in screen pixels: long faint streaks,
 * and splashes rippling on the ground below `horizon`.
 */
export function drawRain(ctx: Ctx, width: number, height: number, horizon: number, t: number) {
  const count = Math.min(600, Math.round(width * height * RAIN_DENSITY));
  const span = width + height * RAIN_SLANT;
  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';
  for (const [layer, color, length, speed] of [
    [0, palette.rainFar, 10, 420],
    [1, palette.rain, 18, 700],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let i = layer; i < count; i += 2) {
      const fall = speed * (0.85 + hash(i, 1) * 0.3);
      const y = ((hash(i, 2) * (height + length) + t * fall) % (height + length)) - length;
      const x = hash(i, 3) * span - y * RAIN_SLANT;
      ctx.moveTo(x, y);
      ctx.lineTo(x - length * RAIN_SLANT, y + length);
    }
    ctx.stroke();
  }

  const top = Math.max(0, horizon);
  if (top >= height) return;
  ctx.strokeStyle = palette.rain;
  ctx.beginPath();
  for (let i = 0; i < count / 4; i++) {
    const phase = (t * 1.5 + hash(i, 4)) % 1;
    if (phase > 0.3) continue;
    // Each splash lands somewhere new every time round.
    const round = Math.floor(t * 1.5 + hash(i, 4));
    const x = hash(i, round, 5) * width;
    const y = top + hash(i, round, 6) * (height - top);
    const r = 1 + phase * 10;
    ctx.moveTo(x + r, y);
    ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
}

// ── Everything else ───────────────────────────────────────────────────────

export function drawProp(ctx: Ctx, prop: Prop, t: number) {
  switch (prop.kind) {
    case 'garbage-pile':
      return garbagePile(ctx, prop, t);
    case 'spinner':
      return spinner(ctx, prop, t);
    case 'ferris-wheel':
      return ferrisWheel(ctx, prop, t);
    case 'tower':
      return tower(ctx, prop, t);
    case 'wagon':
      return wagon(ctx, prop);
    case 'cart':
      return cart(ctx, prop, t);
    case 'ticket-booth':
      return ticketBooth(ctx, prop);
    case 'bench':
      return bench(ctx, prop);
    case 'planter':
      return planter(ctx, prop);
    case 'balloons':
      return balloons(ctx, prop, t);
    case 'bunting-pole':
      return buntingPole(ctx, prop);
    case 'billboard':
      return billboard(ctx, prop, t);
  }
}

export function drawBooth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean) {
  booth(ctx, slot, name, t, glow);
}

/** A rounded callout with a line of text, pointing down at a screen point. */
export function label(ctx: Ctx, text: string, x: number, y: number) {
  const { colors, radius } = theme;
  ctx.font = canvasFont('small', 'bold');
  const width = ctx.measureText(text).width + 22;
  const height = theme.font.small + 14;
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, Math.min(radius, height / 2));
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, y + height / 2);
  ctx.lineTo(x + 6, y + height / 2);
  ctx.lineTo(x, y + height / 2 + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}
