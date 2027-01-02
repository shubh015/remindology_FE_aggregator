import type { LngLat, MapShape, MapView } from '../map-stories';

// Draws the animated places map on one canvas: Esri terrain (or a plain atlas look),
// India's outline, and the current step's shapes. Pins are real DOM buttons owned by
// React; the engine only positions them and picks a side for each label.

interface Outlines { land: Path2D; india: Path2D; states: Path2D; rivers: Path2D }
interface OutlineFile { scale: number; land: number[][]; india: number[][]; states: number[][]; rivers: number[][] }
export interface SceneShape { shape: MapShape; fresh: boolean }
export interface PinNode { el: HTMLElement; label: HTMLElement; at: LngLat }
type Side = 'right' | 'left' | 'top' | 'bottom';
type Point = [number, number];
type Camera = [number, number, number]; // centre x, centre y, width; in world units
type Box = [number, number, number, number];

const WORLD = 1000; // width of the whole world in world units
const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile';
const MAX_TILE_ZOOM = 8;
const MAX_TILES = 400;
const SIDES: Side[] = ['right', 'left', 'top', 'bottom'];
const SEAS: [string, number, number][] = [['Arabian Sea', 65, 15], ['Bay of Bengal', 88.5, 14], ['Indian Ocean', 78, 1]];

const worldX = (lng: number) => (lng / 360) * WORLD;
const worldY = (lat: number) => (-Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * WORLD) / (2 * Math.PI);
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Shift a longitude to the copy of the world nearest India, so Pacific pins sit east of Australia. */
export const nearIndia = (lng: number) => (lng < -98 ? lng + 360 : lng);

function toPath(lines: number[][], scale: number, close: boolean, copies: number[]): Path2D {
  const path = new Path2D();
  for (const line of lines) {
    for (const shift of copies) {
      let x = 0;
      let y = 0;
      for (let i = 0; i < line.length; i += 2) {
        x += line[i];
        y += line[i + 1];
        const px = worldX(x / scale + shift);
        const py = worldY(y / scale);
        if (i) path.lineTo(px, py);
        else path.moveTo(px, py);
      }
      if (close) path.closePath();
    }
  }
  return path;
}

let outlinesPromise: Promise<Outlines> | null = null;
function loadOutlines(): Promise<Outlines> {
  outlinesPromise ??= fetch('/maps/places-map.json')
    .then((r) => {
      if (!r.ok) throw new Error(`Map outlines: ${r.status}`);
      return r.json() as Promise<OutlineFile>;
    })
    .then((f) => ({
      land: toPath(f.land, f.scale, true, [0, 360]),
      india: toPath(f.india, f.scale, true, [0]),
      states: toPath(f.states, f.scale, false, [0]),
      rivers: toPath(f.rivers, f.scale, false, [0]),
    }))
    .catch((e) => {
      outlinesPromise = null; // let the next mount try again
      throw e;
    });
  return outlinesPromise;
}

/** The first `t` (0 to 1) of a polyline, measured by length. */
function partial(points: Point[], t: number): Point[] {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const stop = at[at.length - 1] * t;
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (at[i] <= stop) { out.push(points[i]); continue; }
    const u = (stop - at[i - 1]) / (at[i] - at[i - 1] || 1);
    out.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * u, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * u]);
    break;
  }
  return out;
}

export class StoryMapEngine {
  private ctx: CanvasRenderingContext2D;
  private outlines: Outlines | null = null;
  private tiles = new Map<string, HTMLImageElement>();
  private cam: Camera = [worldX(82), worldY(22), 120];
  private flight: { from: Camera; to: Camera; hop: number; start: number; ms: number } | null = null;
  private view: MapView | null = null;
  private shapes: SceneShape[] = [];
  private shapesStart = 0;
  private pins: PinNode[] = [];
  private sides = new WeakMap<HTMLElement, Side>();
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private dirty = true;
  private visible = true;
  private drag: { x: number; y: number; cam: Camera; moved: boolean } | null = null;
  private stop: (() => void)[] = [];
  private colors: Record<string, string>;
  private font: string;
  terrain = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private calm: boolean,
    private onUserMove: () => void,
    onError: () => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    const css = getComputedStyle(canvas);
    const token = (name: string) => css.getPropertyValue(name).trim();
    this.colors = {
      sea: token('--map-sea'), land: token('--map-land'), india: token('--map-india'), border: token('--map-border'),
      state: token('--map-state'), river: token('--map-river'), route: token('--chalk-mint'), navy: token('--chalk-wood'), halo: token('--color-paper-raised'),
    };
    this.font = css.fontFamily;

    loadOutlines().then((o) => { this.outlines = o; this.dirty = true; }, onError);

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.dirty = true; });
    io.observe(canvas);
    this.stop.push(() => ro.disconnect(), () => io.disconnect());
    this.listen('pointerdown', this.onDown);
    this.listen('pointermove', this.onMove);
    this.listen('pointerup', this.onUp);
    this.listen('pointercancel', this.onUp);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.stop.forEach((f) => f());
    this.tiles.clear();
  }

  setScene(view: MapView, shapes: SceneShape[], pins: PinNode[]) {
    this.shapes = shapes;
    this.shapesStart = performance.now() + (this.calm ? 0 : 900);
    this.pins = pins;
    this.flyTo(view);
  }

  setTerrain(on: boolean) { this.terrain = on; this.dirty = true; }

  flyTo(view: MapView) {
    this.view = view;
    if (this.w) this.fly(this.fit(view));
  }

  zoom(factor: number) {
    this.view = null;
    this.fly([this.cam[0], this.cam[1], clamp(this.cam[2] * factor, 3, 1100)]);
  }

  private listen(type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', fn: (e: PointerEvent) => void) {
    this.canvas.addEventListener(type, fn);
    this.stop.push(() => this.canvas.removeEventListener(type, fn));
  }

  // ── Camera ────────────────────────────────────────────────────

  private resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    const first = !this.w;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    if (this.view) {
      const to = this.fit(this.view);
      if (first) this.fly(to);
      else { this.flight = null; this.cam = to; }
    }
    this.dirty = true;
  }

  /** Camera that shows a view in the part of the canvas the card does not cover. */
  private fit([west, south, east, north]: MapView): Camera {
    const wide = this.w > 700;
    const pad = wide ? { l: 30, r: 320, t: 75, b: 30 } : { l: 24, r: 24, t: 75, b: 24 };
    const x0 = worldX(west);
    const x1 = worldX(east);
    const y0 = worldY(north);
    const y1 = worldY(south);
    const k = Math.min((this.w - pad.l - pad.r) / (x1 - x0), (this.h - pad.t - pad.b) / (y1 - y0));
    return [(x0 + x1) / 2 + (pad.r - pad.l) / 2 / k, (y0 + y1) / 2 + (pad.b - pad.t) / 2 / k, this.w / k];
  }

  private fly(to: Camera) {
    const from: Camera = [...this.cam];
    if (this.calm) { this.cam = to; this.flight = null; this.dirty = true; return; }
    // Long moves pull back first, so the reader sees where they are going.
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const hop = Math.max(0, Math.log((far * 1.3) / Math.max(from[2], to[2]) + 1e-6));
    const ms = 1100 + Math.min(900, hop * 500 + Math.abs(Math.log(to[2] / from[2])) * 200);
    this.flight = { from, to, hop, start: performance.now(), ms };
  }

  private project = ([lng, lat]: LngLat): Point => {
    const k = this.w / this.cam[2];
    return [(worldX(lng) - this.cam[0]) * k + this.w / 2, (worldY(lat) - this.cam[1]) * k + this.h / 2];
  };

  private onDown = (e: PointerEvent) => {
    this.drag = { x: e.clientX, y: e.clientY, cam: [...this.cam], moved: false };
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      d.moved = true;
      this.flight = null;
      this.view = null;
      this.onUserMove();
    }
    const k = this.w / d.cam[2];
    this.cam = [d.cam[0] - dx / k, d.cam[1] - dy / k, d.cam[2]];
    this.dirty = true;
  };

  private onUp = () => { this.drag = null; };

  // ── Drawing ───────────────────────────────────────────────────

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.visible || !this.w) return;
    const f = this.flight;
    if (f) {
      const raw = clamp((now - f.start) / f.ms, 0, 1);
      const u = ease(raw);
      const width = Math.exp(Math.log(f.from[2]) + Math.log(f.to[2] / f.from[2]) * u + Math.sin(u * Math.PI) * f.hop * 0.6);
      this.cam = [f.from[0] + (f.to[0] - f.from[0]) * u, f.from[1] + (f.to[1] - f.from[1]) * u, width];
      if (raw === 1) this.flight = null;
      this.dirty = true;
    }
    if (!this.dirty && (this.calm || !this.shapes.length)) return;
    this.dirty = false;
    this.draw(now);
  };

  private draw(now: number) {
    const { ctx, dpr, w, h, colors } = this;
    const k = w / this.cam[2];
    const degrees = this.cam[2] * 0.36;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.sea;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w / 2 - this.cam[0] * k), dpr * (h / 2 - this.cam[1] * k));
    ctx.lineJoin = 'round';
    if (this.terrain) this.drawTiles(k);

    const o = this.outlines;
    if (o) {
      const line = (path: Path2D, color: string, width: number, alpha = 1) => {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = width / k;
        ctx.stroke(path);
        ctx.globalAlpha = 1;
      };
      if (!this.terrain) { ctx.fillStyle = colors.land; ctx.fill(o.land); }
      line(o.land, colors.border, 0.8, this.terrain ? 0.6 : 1);
      ctx.globalAlpha = this.terrain ? 0.2 : 1;
      ctx.fillStyle = colors.india;
      ctx.fill(o.india);
      ctx.globalAlpha = 1;
      if (!this.terrain && degrees < 90) line(o.states, colors.state, 0.9);
      if (degrees < 90) line(o.rivers, colors.river, 1.3, this.terrain ? 0.75 : 0.5);
      if (this.terrain) line(o.india, colors.halo, 4.5, 0.9);
      line(o.india, colors.navy, 1.7);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (degrees > 14 && degrees < 90) {
      for (const [name, lng, lat] of SEAS) this.text(name, this.project([lng, lat]), 500);
    }
    const t = this.calm ? 1 : clamp((now - this.shapesStart) / 1800, 0, 1);
    for (const s of this.shapes) {
      const grown = s.fresh ? ease(t) : 1;
      if (grown > 0) this.drawShape(s.shape, grown, this.calm ? 0 : now);
    }
    this.placePins();
  }

  private drawTiles(k: number) {
    const { ctx } = this;
    const halfW = this.w / 2 / k;
    const halfH = this.h / 2 / k;
    const best = clamp(Math.round(Math.log2((WORLD * k) / 256) + 0.35), 2, MAX_TILE_ZOOM);
    // Coarser levels go underneath, so there is no blank sea while sharper tiles arrive.
    for (const z of new Set([2, Math.max(2, best - 2), best])) {
      const n = 2 ** z;
      const size = WORLD / n;
      const x1 = Math.floor((this.cam[0] + halfW + WORLD / 2) / size);
      const y1 = Math.min(n - 1, Math.floor((this.cam[1] + halfH + WORLD / 2) / size));
      for (let x = Math.floor((this.cam[0] - halfW + WORLD / 2) / size); x <= x1; x++) {
        for (let y = Math.max(0, Math.floor((this.cam[1] - halfH + WORLD / 2) / size)); y <= y1; y++) {
          const img = this.tile(z, ((x % n) + n) % n, y);
          if (img.complete && img.naturalWidth) ctx.drawImage(img, x * size - WORLD / 2, y * size - WORLD / 2, size + 0.6 / k, size + 0.6 / k);
        }
      }
    }
  }

  private tile(z: number, x: number, y: number): HTMLImageElement {
    const key = `${z}/${y}/${x}`;
    let img = this.tiles.get(key);
    if (img) return img;
    img = new Image();
    img.onload = () => { this.dirty = true; };
    img.src = `${TILE_URL}/${key}`;
    this.tiles.set(key, img);
    if (this.tiles.size > MAX_TILES) this.tiles.delete(this.tiles.keys().next().value!);
    return img;
  }

  private text(s: string, [x, y]: Point, weight: number) {
    const { ctx, colors } = this;
    ctx.font = `${weight} 14px ${this.font}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.terrain ? colors.navy : colors.halo;
    ctx.lineWidth = 3.5;
    ctx.strokeText(s, x, y);
    ctx.fillStyle = this.terrain ? colors.halo : colors.navy;
    ctx.fillText(s, x, y);
  }

  private stroke(points: Point[], color: string, width: number, now: number) {
    const { ctx } = this;
    if (points.length < 2) return;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = this.colors.halo;
    ctx.lineWidth = width + 3;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    if (now) {
      // Moving dashes show which way the river, ship or wind goes.
      ctx.setLineDash([3, 15]);
      ctx.lineDashOffset = -now / 32;
      ctx.strokeStyle = this.colors.halo;
      ctx.lineWidth = width / 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private drawShape(s: MapShape, grown: number, now: number) {
    const { ctx, colors } = this;
    switch (s.kind) {
      case 'line': {
        const pts = s.points.map(this.project);
        this.stroke(partial(pts, grown), colors[s.tone], 5, now);
        if (s.ships && grown === 1) for (const lead of [0, 0.5]) this.drawShip(partial(pts, (now / 14000 + lead) % 1));
        break;
      }
      case 'arc': {
        const a = this.project(s.from);
        const b = this.project(s.to);
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2 - Math.abs(b[0] - a[0]) * 0.25;
        const pts = Array.from({ length: 41 }, (_, i): Point => {
          const u = i / 40;
          const q = (p0: number, p1: number, p2: number) => (1 - u) ** 2 * p0 + 2 * u * (1 - u) * p1 + u * u * p2;
          return [q(a[0], mx, b[0]), q(a[1], my, b[1])];
        });
        this.stroke(partial(pts, grown), colors.route, 4, now);
        break;
      }
      case 'warm-pool': {
        const lng = s.fromLng + (s.toLng - s.fromLng) * grown;
        const [x, y] = this.project([lng, 1]);
        const r = this.project([lng + 32, 1])[0] - x;
        const heat = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        heat.addColorStop(0, 'rgb(214 52 30 / .9)');
        heat.addColorStop(0.6, 'rgb(240 120 50 / .5)');
        heat.addColorStop(1, 'rgb(255 190 90 / 0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, 0.42);
        ctx.fillStyle = heat;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 7);
        ctx.fill();
        ctx.restore();
        if (!this.shapes.some((o) => o.shape.kind === 'box')) this.text('Warm water', [x, y + 5], 700);
        break;
      }
      case 'wind': {
        const a = this.project([s.fromLng, s.lat]);
        const b = this.project([s.toLng, s.lat]);
        this.stroke(partial([a, b], grown), colors.navy, 5, now);
        if (grown < 1) break;
        ctx.fillStyle = colors.navy;
        ctx.beginPath();
        ctx.moveTo(b[0] - 16, b[1]);
        ctx.lineTo(b[0] + 4, b[1] - 11);
        ctx.lineTo(b[0] + 4, b[1] + 11);
        ctx.fill();
        this.text('Trade winds', [(a[0] + b[0]) / 2, b[1] - 12], 700);
        break;
      }
      case 'box': {
        const a = this.project([s.view[0], s.view[3]]);
        const b = this.project([s.view[2], s.view[1]]);
        ctx.fillStyle = ctx.strokeStyle = colors.route;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(a[0], a[1], (b[0] - a[0]) * grown, b[1] - a[1]);
        ctx.globalAlpha = 1;
        ctx.strokeRect(a[0], a[1], (b[0] - a[0]) * grown, b[1] - a[1]);
      }
    }
  }

  private drawShip(path: Point[]) {
    const { ctx, colors } = this;
    const at = path[path.length - 1];
    const prev = path[path.length - 2] ?? at;
    ctx.save();
    ctx.translate(at[0], at[1]);
    ctx.rotate(Math.atan2(at[1] - prev[1], at[0] - prev[0]));
    ctx.beginPath();
    for (const [x, y] of [[15, 0], [7, -6], [-13, -6], [-13, 6], [7, 6]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = colors.navy;
    ctx.strokeStyle = colors.halo;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Move the pins, and give each label the first side where it covers nothing. */
  private placePins() {
    const spots = this.pins.map((pin) => ({ pin, p: this.project(pin.at) }));
    const taken: { owner: HTMLElement; box: Box }[] = spots.map(({ pin, p }) => ({ owner: pin.el, box: [p[0] - 12, p[1] - 34, p[0] + 12, p[1]] }));
    const sized = spots.map((s) => ({ ...s, lw: s.pin.label.offsetWidth, lh: s.pin.label.offsetHeight }));
    sized.sort((a, b) => Number(b.pin.el.dataset.active === 'true') - Number(a.pin.el.dataset.active === 'true'));
    const edge = this.w > 700 ? this.w - 304 : this.w - 2; // the card covers the right side on wide screens
    for (const { pin, p, lw, lh } of sized) {
      pin.el.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
      const boxes: Record<Side, Box> = {
        right: [p[0] + 17, p[1] - 30, p[0] + 17 + lw, p[1] - 30 + lh],
        left: [p[0] - 17 - lw, p[1] - 30, p[0] - 17, p[1] - 30 + lh],
        top: [p[0] - lw / 2, p[1] - 42 - lh, p[0] + lw / 2, p[1] - 42],
        bottom: [p[0] - lw / 2, p[1] + 6, p[0] + lw / 2, p[1] + 6 + lh],
      };
      const last = this.sides.get(pin.el);
      const side = (last ? [last, ...SIDES] : SIDES).find((s) => {
        const b = boxes[s];
        return b[0] > 2 && b[2] < edge && !taken.some(({ owner, box }) => owner !== pin.el && b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]);
      });
      pin.label.style.visibility = side ? 'visible' : 'hidden';
      if (!side) continue;
      this.sides.set(pin.el, side);
      taken.push({ owner: pin.label, box: boxes[side] });
      pin.label.style.left = `${boxes[side][0] - p[0]}px`;
      pin.label.style.top = `${boxes[side][1] - p[1]}px`;
    }
  }
}
