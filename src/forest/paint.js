// paint.js: every silhouette in the forest, drawn in code at load time.
//
// Each painter draws into four greyscale layers and packs them into one RGBA texture:
//   A = mask    (the silhouette itself)
//   R = warm    (parts that glow peach: lantern paper, cabin windows, embers)
//       or, for things with no lamp in them, skin: what it is made of and which way it leans
//   G = glow    (parts that glow jungle green: fungi, root veins, eyes, spores)
//   B = detail  (bark cracks, hollows, the undersides of things; the shader darkens these)
// Lighting (moon rim, lantern light, fog) happens later in the shader, so one
// texture can be lit differently wherever it stands. Close-up surfaces are in tiles.js.

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 1D value noise in [-1, 1]
function makeNoise(rng) {
  const tbl = Array.from({ length: 256 }, () => rng() * 2 - 1);
  return (x) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    const a = tbl[i & 255], b = tbl[(i + 1) & 255];
    return a + (b - a) * u;
  };
}

const TAU = Math.PI * 2;
const UP = -Math.PI / 2;

// The skin layer says which close-up surface a part wears and its lean, from left (-1) to right (1).
// Its blue channel carries shade, and its green says "solid here", so one brush stroke sets shape, surface,
// lean and shade together.
const BARK = 0, ROCK = 1, LEAF = 2;
const byte = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const wear = (v, shade) => `rgb(${byte(v)},255,${byte(shade)})`;
const skin = (material, lean = 0, shade = 0) => wear((material + 0.5 + Math.max(-1, Math.min(1, lean)) * 0.4) / 3, shade);
const blade = (lean, shade = 0) => wear(0.5 + lean * 0.5, shade); // grass and ferns have no surface, only a lean
const bare = (style) => style.replace(",255,", ",0,"); // the same surface, but not solid

const HULL = 16; // how many steps the outline of a drawing is measured in

class Painter {
  constructor(w, h, seed, base = null, kind = base ? 1 : 0) {
    this.w = w; this.h = h;
    this.r = makeRng(seed);
    this.q = makeRng(seed * 31 + 5); // a second stream for finer detail, so it never changes the shapes drawn from the first
    this.n = makeNoise(this.r);
    this.layers = {};
    this.anchors = {};
    this.skin = kind; // what the red layer holds: 0 lamplight, 1 a surface and its lean, 2 a lean only
    if (base) { this.f = this.layer("f"); this.f.fillStyle = bare(base); this.f.fillRect(0, 0, w, h); }
  }
  // Each layer is a canvas of its own, made the first time it is drawn on
  layer(k) {
    return (this.layers[k] ||= (() => {
      const { w, h } = this;
      // A page canvas, or an OffscreenCanvas when painting in the worker (same pixels either way)
      const c = typeof document !== "undefined" ? document.createElement("canvas") : new OffscreenCanvas(w, h);
      c.width = w; c.height = h;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.fillStyle = x.strokeStyle = "#fff";
      x.lineCap = "round"; x.lineJoin = "round";
      return x;
    })());
  }
  get m() { return this.layer("m"); }
  get g() { return this.layer("g"); }
  get d() { return this.layer("d"); }
  get wm() { return this.layer("wm"); }
  rand(a, b) { return a + (b - a) * this.r(); }
  fine(a, b) { return a + (b - a) * this.q(); }
  anchor(name, x, y) { this.anchors[name] = [x / this.w, 1 - y / this.h]; }

  // Pack the layers into one texture (rows flipped for WebGL, so flipY stays off)
  pack() {
    const { w, h } = this, out = new Uint8Array(w * h * 4), pad = Math.min(w, h) * 0.03;
    const read = (k) => this.layers[k]?.getImageData(0, 0, w, h).data;
    const M = read("m"), G = read("g"), D = read("d"), R = read("wm"), F = read("f");
    // The sides and the top fade out, so nothing ever ends in a straight cut. The foot stands in the ground.
    // How wide the drawing is at each height, bottom to top, so the empty air around it is never drawn
    const hull = Array.from({ length: HULL }, () => [w, 0]);
    const side = Float32Array.from({ length: w }, (_, x) => Math.min(1, Math.min(x, w - 1 - x) / pad));
    for (let y = 0; y < h; y++) {
      const top = Math.min(1, y / pad), span = hull[Math.floor(((h - 1 - y) / h) * HULL)];
      let from = w, to = 0;
      let i = y * w * 4, o = (h - 1 - y) * w * 4;
      for (let x = 0; x < w; x++, i += 4, o += 4) {
        const a = Math.max(M ? M[i + 3] : 0, F ? F[i + 1] : 0) * Math.min(top, side[x]);
        out[o + 2] = Math.min(255, (D ? D[i + 3] : 0) + (F ? F[i + 2] : 0));
        if (a === 0) continue;
        if (a > 5) { if (x < from) from = x; to = x + 1; }
        out[o + 3] = a;
        if (F) out[o] = (F[i] * a) / 255; else if (R) out[o] = Math.min(R[i + 3], a);
        if (G) out[o + 1] = Math.min(G[i + 3], a);
      }
      if (from < span[0]) span[0] = from;
      if (to > span[1]) span[1] = to;
    }
    return { data: out, w, h, aspect: w / h, anchors: this.anchors, skin: this.skin, hull: hull.map(([a, b]) => (b > a ? [a / w, b / w] : [0.5, 0.5])) };
  }
}

// ── Drawing primitives ────────────────────────────────────────────────────────

// The two sides of a tapered limb along a polyline. wf(t) gives the width at t in [0, 1].
function sides(pts, wf, rough = 0, nz = null) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const nx = -dy, ny = dx;
    const w = wf(i / (n - 1)) * 0.5;
    const j1 = nz ? nz(i * 0.37 + 11.3) * rough : 0;
    const j2 = nz ? nz(i * 0.41 + 57.1) * rough : 0;
    L.push([pts[i][0] + nx * (w + j1), pts[i][1] + ny * (w + j1)]);
    R.push([pts[i][0] - nx * (w + j2), pts[i][1] - ny * (w + j2)]);
  }
  return [L, R];
}
const between = (A, B) => { const s = new Path2D(); A.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); for (let i = B.length - 1; i >= 0; i--) s.lineTo(...B[i]); s.closePath(); return s; };

function ribbon(ctx, pts, wf, rough = 0, nz = null) {
  if (pts.length < 2) return;
  ctx.fill(between(...sides(pts, wf, rough, nz)));
  const end = pts[pts.length - 1], w1 = wf(1) * 0.5;
  if (w1 > 0.6) dot(ctx, end[0], end[1], w1);
}

// Clear the shade and glow of whatever is being painted over
function hide(p, path) {
  for (const k of ["d", "g"]) { const c = p.layers[k]; if (c) { c.globalCompositeOperation = "destination-out"; c.fill(path); c.globalCompositeOperation = "source-over"; } }
}

// A limb with a body: bands run along it, each leaning a little further round, so light can wrap it.
// over: it lies on top of something, with a shadow this wide around it.
function limb(p, pts, wf, rough = 0, nz = null, bands = 5, over = 0) {
  const { f } = p, n = pts.length, [L, R] = sides(pts, wf, rough, nz), whole = between(L, R);
  const dx = pts[n - 1][0] - pts[0][0], dy = pts[n - 1][1] - pts[0][1], len = Math.hypot(dx, dy) || 1;
  if (over) {
    // The shadow fades in away from where the limb grows out of what is behind it
    const [ax, ay] = pts[0], [bx, by] = pts[Math.floor(n * 0.6)], cast = f.createLinearGradient(ax, ay, bx, by);
    cast.addColorStop(0.2, "rgba(0,0,255,0)"); cast.addColorStop(1, "rgba(0,0,255,0.5)");
    f.globalCompositeOperation = "lighter"; f.strokeStyle = cast; f.lineWidth = over; f.stroke(whole); f.globalCompositeOperation = "source-over";
    hide(p, whole);
  }
  for (let b = 0; b < bands; b++) {
    const k = b / bands, e = Math.min(1, k + 1.5 / bands), c = bands > 1 ? 1 - (2 * b) / (bands - 1) : 0, under = (c * dx) / len;
    f.fillStyle = skin(BARK, (c * -dy) / len, under > 0.1 ? under * 0.3 : 0);
    const at = (t) => L.map(([x, y], i) => [x + (R[i][0] - x) * t, y + (R[i][1] - y) * t]);
    f.fill(b ? between(at(k), at(e)) : whole);
  }
}

// Where a trunk meets the soil: carry it down to the very edge, and let the ground take the light from it
function foot(p, x, y, w) {
  limb(p, [[x, p.h + 8], [x, y - 2]], () => w, 0, null, 13);
}
function soilShade(p, from = 0.965) {
  const { d, w, h } = p, low = d.createLinearGradient(0, h * from, 0, h);
  low.addColorStop(0, "rgba(255,255,255,0)"); low.addColorStop(1, "rgba(255,255,255,0.8)");
  d.fillStyle = low; d.fillRect(0, h * from, w, h); d.fillStyle = "#fff";
}

// Wander from a point: returns a polyline that turns a little each step
function walk(p, x, y, ang, len, steps, { turn = 0.3, bias = 0, toward = UP, kink = 0 } = {}) {
  const pts = [[x, y]];
  let a = ang;
  const step = len / steps;
  for (let i = 1; i <= steps; i++) {
    a += (p.r() - 0.5) * turn + (toward - a) * bias;
    if (kink && p.r() < kink) a += (p.r() - 0.5) * 1.1; // angular, knuckled turns
    // Keep inside the canvas, so no crown is ever sliced by the texture's edge
    const mg = p.w * 0.1;
    if (x < mg) a += (UP + 0.75 - a) * 0.4;
    else if (x > p.w - mg) a += (UP - 0.75 - a) * 0.4;
    if (y < p.h * 0.05) a += ((Math.cos(a) >= 0 ? -0.15 : -Math.PI + 0.15) - a) * 0.4;
    x += Math.cos(a) * step; y += Math.sin(a) * step;
    pts.push([x, y]);
  }
  return { pts, a };
}

// Irregular blob (foliage clumps, rocks, mushroom caps)
function blob(ctx, p, cx, cy, rx, ry, { rough = 0.25, verts = 22, rot = 0 } = {}) {
  ctx.beginPath();
  const off = p.r() * 100;
  for (let i = 0; i <= verts; i++) {
    const t = (i / verts) * TAU;
    let k = 1 + p.n(off + i * 0.7) * rough;
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
    const xr = x * Math.cos(rot) - y * Math.sin(rot), yr = x * Math.sin(rot) + y * Math.cos(rot);
    i ? ctx.lineTo(cx + xr, cy + yr) : ctx.moveTo(cx + xr, cy + yr);
  }
  ctx.closePath();
  ctx.fill();
}

// The outline of a mass of leaves: rounded and scalloped, with small leaf tips breaking it up unevenly
function leafy(p, x, y, r, L, ph, off, flat = 0.92) {
  const path = new Path2D(), leaf = Math.min(p.h * 0.0056, r * 0.2), N = Math.max(18, Math.round((r * TAU) / (leaf * 1.7)));
  const edge = (t) => r * (0.84 + 0.16 * Math.pow(Math.abs(Math.sin(t * L * 0.5 + ph)), 0.5) + p.n(off + t * 2.2) * 0.07);
  const at = (t, rr) => [x + Math.cos(t) * rr * 1.08, y + Math.sin(t) * rr * flat];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * TAU, w = TAU / N, rr = edge(t), out = leaf * (0.25 + 0.95 * p.q()), turn = p.fine(0.25, 0.75);
    if (!i) path.moveTo(...at(t, rr - leaf * 0.35));
    path.quadraticCurveTo(...at(t + w * 0.12, rr + out * 0.7), ...at(t + w * turn, rr + out));
    path.quadraticCurveTo(...at(t + w * 0.9, rr + out * 0.5), ...at(t + w, edge(t + w) - leaf * 0.35));
  }
  path.closePath();
  // Loose leaves that stand clear of the mass, so the sky shows between them
  for (let i = 0; i < N * 0.55; i++) {
    const t = p.q() * TAU, [lx, ly] = at(t, edge(t) + leaf * p.fine(0.3, 2)), a = t + p.fine(-1, 1), l = leaf * p.fine(0.55, 1.05), c = Math.cos(a) * l, k = Math.sin(a) * l;
    path.moveTo(lx - c, ly - k); path.quadraticCurveTo(lx - k * 0.6, ly + c * 0.6, lx + c, ly + k); path.quadraticCurveTo(lx + k * 0.6, ly - c * 0.6, lx - c, ly - k);
  }
  return path;
}

// A canopy built from leaf masses. Lower masses overlap higher ones, and each is shaded underneath
// and turned from side to side, so the crown reads as volume, not a flat cutout.
function canopy(p, clumps) {
  const { f, w: W } = p;
  clumps.sort((a, b) => a[1] - b[1]);
  for (let [x, y, r, flat = 0.92] of clumps) {
    const pad = r * 1.18 + 6;
    x = Math.min(W - pad, Math.max(pad, x));
    y = Math.max(pad, y);
    const path = leafy(p, x, y, r, Math.round(p.rand(5, 9)), p.rand(0, TAU), p.r() * 100, flat);
    const turn = f.createLinearGradient(x - r, y - r * 0.3, x + r, y + r * 0.3);
    turn.addColorStop(0, skin(LEAF, -0.95)); turn.addColorStop(1, skin(LEAF, 0.95));
    f.fillStyle = turn; f.fill(path);
    // Then its underside goes into shade
    const under = f.createLinearGradient(x + r * 0.15, y - r * flat, x - r * 0.15, y + r * flat);
    under.addColorStop(0.1, "rgb(0,0,0)"); under.addColorStop(0.5, "rgb(0,0,71)"); under.addColorStop(1, "rgb(0,0,242)");
    f.globalCompositeOperation = "lighter"; f.fillStyle = under; f.fill(path);
    f.fillStyle = "rgb(0,0,90)";
    for (let s = 0; s < 7; s++) dot(f, x + p.rand(-r, r) * 0.8, y + p.rand(-r * 0.2, r * 0.9) * flat, p.rand(1.5, r * 0.08 + 2));
    f.globalCompositeOperation = "source-over";
  }
}

function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

// Recursive branching, shared by the old trees, dead trees and antlers
function branches(p, ctx, x, y, ang, len, w, depth, opts, tips) {
  const steps = 7;
  const { pts, a } = walk(p, x, y, ang, len, steps, {
    turn: opts.turn ?? 0.35, bias: opts.bias ?? 0.04, toward: opts.toward ?? UP, kink: opts.kink ?? 0.15,
  });
  if (p.f) limb(p, pts, (t) => w * (1 - t * 0.6), w * 0.08, p.n, [1, 2, 3, 5][Math.min(3, depth)]);
  else ribbon(ctx, pts, (t) => w * (1 - t * 0.6), w * 0.08, p.n);
  if (opts.curl && depth === 0) {
    // Claw-like curl at the very end of a twig
    let ca = a, cx = pts[steps][0], cy = pts[steps][1];
    const cp = [[cx, cy]];
    for (let i = 0; i < 6; i++) { ca += opts.curl; cx += Math.cos(ca) * len * 0.06; cy += Math.sin(ca) * len * 0.06; cp.push([cx, cy]); }
    ribbon(ctx, cp, (t) => w * 0.4 * (1 - t), 0);
  }
  if (depth <= 0) { tips.push([pts[steps][0], pts[steps][1], a, w]); return; }
  const kids = 2 + (p.r() < (opts.extra ?? 0.4) ? 1 : 0);
  for (let k = 0; k < kids; k++) {
    const at = pts[Math.floor(steps * (0.45 + p.r() * 0.55))];
    const spread = opts.spread ?? 1.2;
    branches(p, ctx, at[0], at[1], a + (p.r() - 0.5) * spread * 2 * (k === 0 ? 0.6 : 1),
      len * (0.55 + p.r() * 0.25), w * (0.55 + p.r() * 0.12), depth - 1, opts, tips);
  }
}

// A shelf fungus growing out of a trunk: a domed cap that is brightest along its lip and pale underside
function bracket(p, x, y, side, w) {
  const { m, g, d } = p, h = w * 0.66, cap = new Path2D(), X = (u) => x + side * w * u;
  cap.moveTo(X(-0.22), y - h * 0.12);
  cap.bezierCurveTo(X(0.25), y - h * 0.85, X(1), y - h * 0.5, X(1.2), y + h * 0.1);
  cap.quadraticCurveTo(X(1.12), y + h * 0.34, X(0.8), y + h * 0.3);
  cap.quadraticCurveTo(X(0.15), y + h * 0.28, X(-0.22), y + h * 0.5);
  cap.closePath();
  d.globalAlpha = 0.5; d.beginPath(); d.ellipse(X(-0.1), y + h * 0.75, w * 0.5, h * 0.4, 0, 0, TAU); d.fill(); d.globalAlpha = 1;
  for (const ctx of [d, g]) { ctx.globalCompositeOperation = "destination-out"; ctx.fill(cap); ctx.globalCompositeOperation = "source-over"; }
  m.fill(cap);
  const lit = g.createLinearGradient(x, y - h * 0.6, X(0.25), y + h * 0.35);
  lit.addColorStop(0, "rgba(255,255,255,0.1)"); lit.addColorStop(0.55, "rgba(255,255,255,0.34)"); lit.addColorStop(0.8, "rgba(255,255,255,1)"); lit.addColorStop(1, "rgba(255,255,255,0.75)");
  g.fillStyle = lit; g.fill(cap); g.fillStyle = "#fff";
  // It fades into the bark it grows from
  const root = g.createLinearGradient(X(-0.24), 0, X(0.3), 0);
  root.addColorStop(0, "#fff"); root.addColorStop(1, "rgba(255,255,255,0)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = root; g.fill(cap); g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff";
  // Growth rings across the cap
  g.save(); g.clip(cap); g.globalCompositeOperation = "destination-out"; g.globalAlpha = 0.4; g.lineWidth = Math.max(0.8, w * 0.07);
  for (const k of [0.45, 0.75]) { g.beginPath(); g.ellipse(X(-0.2), y + h * 0.15, w * 1.25 * k, h * 0.8 * k, 0, 0, TAU); g.stroke(); }
  g.restore();
}

// A little mushroom: a bent stem and a bell of a cap, lit from its gills
function mushroom(p, x, base, h, w, lean = 0) {
  const { m, g, d } = p, tx = x + lean, ty = base - h, ch = w * 0.95;
  const stem = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; stem.push([x + lean * t * t, base + 4 - (h + 4) * t]); }
  const wf = (t) => w * (0.3 - 0.14 * t);
  for (const ctx of [m, d, g]) { if (ctx === m) { ribbon(ctx, stem, wf); continue; } ctx.globalCompositeOperation = "destination-out"; ribbon(ctx, stem, wf); ctx.globalCompositeOperation = "source-over"; }
  const up = g.createLinearGradient(0, base, 0, ty);
  up.addColorStop(0, "rgba(255,255,255,0.03)"); up.addColorStop(1, "rgba(255,255,255,0.42)");
  g.fillStyle = up; ribbon(g, stem, wf);
  // The gills, seen from just below, then the cap over them
  const cap = new Path2D(), lip = ty + ch * 0.12;
  cap.moveTo(tx - w, lip);
  cap.bezierCurveTo(tx - w * 0.95, lip - ch * 0.75, tx - w * 0.45, lip - ch * 1.05, tx + lean * 0.12, lip - ch * 1.08);
  cap.bezierCurveTo(tx + w * 0.45, lip - ch * 1.05, tx + w * 0.95, lip - ch * 0.75, tx + w, lip);
  cap.quadraticCurveTo(tx, lip + ch * 0.36, tx - w, lip);
  cap.closePath();
  for (const ctx of [d, g]) { ctx.globalCompositeOperation = "destination-out"; ctx.fill(cap); ctx.globalCompositeOperation = "source-over"; }
  m.fill(cap);
  const lit = g.createLinearGradient(0, lip - ch * 1.05, 0, lip + ch * 0.18);
  lit.addColorStop(0, "rgba(255,255,255,0.14)"); lit.addColorStop(0.6, "rgba(255,255,255,0.4)"); lit.addColorStop(0.86, "rgba(255,255,255,0.8)"); lit.addColorStop(1, "rgba(255,255,255,1)");
  g.fillStyle = lit; g.fill(cap); g.fillStyle = "#fff";
  // Fine ribs running down to the lip, and a few pale spots
  g.save(); g.clip(cap); g.globalCompositeOperation = "destination-out"; g.globalAlpha = 0.35; g.lineWidth = Math.max(0.7, w * 0.05);
  for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(tx + k * w * 0.13, lip - ch * 0.5); g.quadraticCurveTo(tx + k * w * 0.26, lip - ch * 0.2, tx + k * w * 0.3, lip + ch * 0.3); g.stroke(); }
  g.restore();
  g.globalAlpha = 0.75;
  for (let k = 0; k < 3; k++) dot(g, tx + p.fine(-0.55, 0.5) * w, lip - ch * p.fine(0.4, 0.85), w * p.fine(0.05, 0.1));
  g.globalAlpha = 1;
}

// ── Painters ─────────────────────────────────────────────────────────────────

// Soft noise for the mist and the light shafts, baked once instead of worked out for every pixel of
// every frame. The same four layers as fbm() in shaders.js, made to tile every NOISE_TILE units.
export const NOISE_TILE = 8;
export function paintNoise(seed, { W = 512 } = {}) {
  const r = makeRng(seed), out = new Uint8Array(W * W * 4).fill(255), sum = new Float32Array(W * W), fine = new Float32Array(W * W);
  for (let o = 0, cells = NOISE_TILE, amp = 0.5; o < 5; o++, cells *= 2, amp *= 0.5) {
    const into = o < 4 ? sum : fine; // red: the four soft layers. green: one fine layer on its own
    if (o === 4) amp = 1;
    const lattice = Float32Array.from({ length: cells * cells }, () => r());
    for (let y = 0; y < W; y++) {
      const fy = (y / W) * cells, iy = Math.floor(fy), ty = fy - iy, uy = ty * ty * (3 - 2 * ty), y1 = ((iy + 1) % cells) * cells, y0 = iy * cells;
      for (let x = 0; x < W; x++) {
        const fx = (x / W) * cells, ix = Math.floor(fx), tx = fx - ix, ux = tx * tx * (3 - 2 * tx), x1 = (ix + 1) % cells;
        const top = lattice[y0 + ix] + (lattice[y0 + x1] - lattice[y0 + ix]) * ux, bot = lattice[y1 + ix] + (lattice[y1 + x1] - lattice[y1 + ix]) * ux;
        into[y * W + x] += amp * (top + (bot - top) * uy);
      }
    }
  }
  for (let i = 0; i < sum.length; i++) { out[i * 4] = Math.round(sum[i] * 255); out[i * 4 + 1] = Math.round(fine[i] * 255); }
  return { data: out, w: W, h: W, aspect: 1, anchors: {} };
}

// An ancient broadleaf: a massive twisted trunk, flaring roots, a dark crown.
export function paintGnarled(seed, { W = 1024, H = 1536, glow = 0.5, crown = 1, hollowEyes = false, roots = 1 } = {}) {
  const p = new Painter(W, H, seed, skin(BARK));
  const { m, n } = p;
  const U = H * 0.5; // sizes follow the height; the extra width is room for the crown
  const ground = H * 0.985;
  const topY = H * p.rand(0.44, 0.52);
  const N = 70;
  const x0 = W * p.rand(0.46, 0.54);
  const lean = p.rand(-0.08, 0.08);
  const trunk = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    trunk.push([x0 + n(t * 2.6 + 3) * U * 0.06 + lean * t * U + Math.sin(t * 7 + seed) * U * 0.01, ground - t * (ground - topY)]);
  }
  const baseW = U * p.rand(0.12, 0.16), topW = U * 0.04;
  const widthAt = (t) => baseW * (1 - t) + topW * t + Math.exp(-t * 10) * U * 0.13;
  foot(p, trunk[0][0], trunk[0][1], widthAt(0));
  limb(p, trunk, widthAt, U * 0.012, n, 13);

  // Roots: they leave the trunk high up, wind out over the ground, fork, and dive into the soil,
  // never out across the path
  const rootCount = Math.round(p.rand(4, 6) * roots), sink = ground + H * 0.02;
  for (let k = 0; k < rootCount; k++) {
    const side = k % 2 ? 1 : -1;
    const sx = x0 + side * baseW * p.rand(0.05, 0.35);
    const sy = ground - H * p.rand(0.035, 0.075);
    const len = Math.min(U * p.rand(0.1, 0.2) * 1.35, side > 0 ? W - sx - 40 : sx - 40);
    const rw = U * p.rand(0.05, 0.08), rise = H * p.fine(0.015, 0.045), bend = p.fine(-1, 1);
    const wind = (t) => (n(t * 3 + k * 9) * 0.016 + Math.sin(t * 7 + bend * 3) * 0.007) * U * Math.sqrt(t);
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([sx + side * len * Math.pow(t, 1.3), sink - (sink - sy + rise) * Math.pow(1 - t, 2.1) + wind(t) * (1 - t) * 1.2]);
    }
    const wf = (t) => rw * (1.05 - 0.85 * Math.pow(t, 0.75)) * Math.min(1, 0.12 + t * 3.4); // it swells out of the trunk, then tapers
    // The fork leaves part way along and goes to ground sooner, or further out
    const from = Math.round(p.fine(9, 13)), [fx, fy] = pts[from], far = p.fine(0.2, 0.5) * len, fork = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; fork.push([fx + side * far * t * p.fine(0.94, 1.02), fy + (sink - fy) * Math.pow(t, 0.8 + bend * 0.3) + wind(t + 0.3) * 0.5 * t * (1 - t)]); }
    limb(p, fork, (t) => rw * 0.5 * (1 - 0.7 * t) * Math.min(1, 0.4 + t * 3), U * 0.003, n, 4, rw * 0.3);
    limb(p, pts, wf, U * 0.005, n, 7, rw * 0.4);
    if (glow <= 0) continue;
    const { g } = p;
    // Light runs in the roots like sap: a fine bright thread with a soft bloom round it, and side threads
    const thread = (line, w, a) => {
      const [ax, ay] = line[0], [bx, by] = line[line.length - 1], fade = g.createLinearGradient(ax, ay, bx, by);
      fade.addColorStop(0, "rgba(255,255,255,0)"); fade.addColorStop(0.25, "#fff"); fade.addColorStop(0.55, "rgba(255,255,255,0.75)"); fade.addColorStop(0.92, "rgba(255,255,255,0)");
      g.strokeStyle = fade;
      const path = new Path2D(); line.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      for (const [ww, aa] of [[w * 6, 0.07], [w * 2.8, 0.13], [w, 0.85]]) { g.lineWidth = ww; g.globalAlpha = a * aa * glow; g.stroke(path); }
      g.globalAlpha = 1; g.strokeStyle = "#fff";
    };
    const vein = pts.slice(4, 22).map(([x, y], i) => [x + n(i * 0.6 + k * 5) * rw * 0.16, y - wf((i + 4) / 24) * (0.1 + 0.14 * n(i * 0.45 + k * 7))]);
    thread(vein, Math.max(1.1, rw * 0.055), 1);
    thread(fork.slice(0, 11), Math.max(0.9, rw * 0.035), 0.8);
    for (let j = 0; j < 4; j++) {
      const at = 2 + Math.floor(p.fine(0, 11)), [vx, vy] = vein[at], up = j % 2 ? 1 : -1, reach = wf((at + 4) / 24) * p.fine(0.25, 0.42), s = side * reach * p.fine(0.6, 1.4);
      thread([[vx, vy], [vx + s * 0.5, vy + up * reach * 0.6], [vx + s, vy + up * reach * 0.75], [vx + s * 1.7, vy + up * reach * 0.8 + reach * 0.4]], Math.max(0.8, rw * 0.026), 0.8);
    }
    for (let i = 2; i < 16; i++) if (p.r() < 0.3 * glow) {
      const [x, y] = pts[i]; dot(g, x + p.rand(-3, 3), y - rw * 0.3 * (1 - i / 20), p.rand(1.2, 3) * 0.75);
    }
  }

  // Limbs and crown
  const tips = [];
  const limbCount = Math.round(p.rand(4, 7));
  for (let k = 0; k < limbCount; k++) {
    const t = p.rand(0.45, 0.98);
    const at = trunk[Math.floor(t * N)];
    const side = p.r() < 0.5 ? -1 : 1;
    branches(p, m, at[0], at[1], UP + side * p.rand(0.5, 1.15), H * p.rand(0.11, 0.17), widthAt(t) * 0.42, 3,
      { spread: 0.7, bias: 0.05, kink: 0.25 }, tips);
  }
  const top = trunk[N];
  for (let k = 0; k < 3; k++) branches(p, m, top[0], top[1], UP + (k - 1) * 0.5, H * 0.14, topW * 0.9, 3, { spread: 0.6 }, tips);

  if (crown > 0) {
    const clumps = [];
    for (const [x, y] of tips) {
      const c = Math.round(p.rand(1, 2.4) * crown);
      for (let i = 0; i < c; i++) {
        const rr = U * p.rand(0.05, 0.085) * crown;
        clumps.push([x + p.rand(-rr, rr) * 0.6, y + p.rand(-rr * 0.5, rr * 0.3), rr]);
      }
    }
    // Fill the heart of the crown so it reads as one canopy, not loose puffs
    for (let i = 0; i < tips.length; i += 2) {
      const [x, y] = tips[i];
      clumps.push([top[0] + (x - top[0]) * 0.62, top[1] + (y - top[1]) * 0.62, U * p.rand(0.07, 0.1) * crown]);
    }
    canopy(p, clumps);
  }

  // Bark cracks: the deep ones, that show from far away
  const { d, g } = p;
  d.globalAlpha = 0.45;
  for (let k = 0; k < 26; k++) {
    const t0 = p.rand(0, 0.85), len = p.rand(0.05, 0.25);
    d.lineWidth = p.rand(1, 3.5);
    const off = p.rand(-0.38, 0.38);
    d.beginPath();
    for (let i = 0; i <= 12; i++) {
      const t = t0 + (len * i) / 12;
      const idx = Math.min(N, Math.floor(t * N));
      const [x, y] = trunk[idx];
      const px = x + off * widthAt(t) + n(i * 0.8 + k * 3) * 3;
      i ? d.lineTo(px, y) : d.moveTo(px, y);
    }
    d.stroke();
  }
  d.globalAlpha = 1;

  // A hollow in the trunk, worn smooth around its lip; sometimes something looks out of it
  const ht = p.rand(0.18, 0.4), hp = trunk[Math.floor(ht * N)];
  const hw = widthAt(ht) * p.rand(0.18, 0.28);
  blob(d, p, hp[0] + p.rand(-0.15, 0.15) * widthAt(ht), hp[1], hw * 0.6, hw, { rough: 0.2 });
  if (hollowEyes) {
    dot(g, hp[0] - hw * 0.18, hp[1] - hw * 0.1, Math.max(1.5, hw * 0.07));
    dot(g, hp[0] + hw * 0.18, hp[1] - hw * 0.1, Math.max(1.5, hw * 0.07));
  }

  // Shelf fungi that glow
  if (glow > 0) {
    const clusters = Math.round(p.rand(2, 5) * glow + 1);
    for (let c = 0; c < clusters; c++) {
      const t = p.rand(0.04, 0.45);
      const [x, y] = trunk[Math.floor(t * N)];
      const side = p.r() < 0.5 ? -1 : 1;
      const ex = x + side * widthAt(t) * 0.5;
      for (let s = 0; s < 3; s++) {
        const fw = U * p.rand(0.012, 0.03);
        bracket(p, ex, y + s * fw * 0.95, side, fw * 1.1);
      }
    }
  }
  soilShade(p);
  p.anchor("base", x0, ground);
  p.anchor("top", top[0], top[1]);
  const t20 = trunk[Math.floor(0.2 * N)];
  p.anchor("t20", t20[0], t20[1]);
  p.anchors.w20 = [widthAt(0.2) / W, 0];
  return p.pack();
}

// A towering cedar: straight trunk, drooping tiers of needles, a spire.
export function paintCedar(seed, { W = 640, H = 1536, spire = true } = {}) {
  const p = new Painter(W, H, seed, skin(BARK));
  const { m, f, n } = p;
  const ground = H * 0.99;
  const cx = W * 0.5 + p.rand(-0.03, 0.03) * W;
  const lean = p.rand(-0.03, 0.03) * W;
  const topY = spire ? H * 0.02 : -H * 0.05;
  const trunk = [];
  for (let i = 0; i <= 50; i++) { const t = i / 50; trunk.push([cx + lean * t + n(t * 3) * 4, ground - t * (ground - topY)]); }
  const bw = W * p.rand(0.055, 0.075);
  foot(p, trunk[0][0], trunk[0][1], bw + W * 0.06);
  limb(p, trunk, (t) => bw * (1 - t * 0.85) + Math.exp(-t * 14) * W * 0.06, 2, n, 9);

  // Needles: hanging sprays along a branch from (x, y), reaching len to one side and drooping
  const needles = (x, y, s, len, droop, long, dark) => {
    const path = new Path2D(), count = Math.round(8 + len / 3.4);
    for (let i = 0; i < count; i++) {
      const u = (i + p.q()) / count, bx = x + s * len * u, by = y - len * 0.03 * Math.sin(u * Math.PI) + droop * u;
      const h = long * (1 - u * 0.55) * p.fine(0.35, 1.1), out = s * h * p.fine(0.1, 0.75), w = Math.max(0.9, long * 0.07);
      path.moveTo(bx - w, by - 1); path.quadraticCurveTo(bx + out * 0.35, by + h * 0.6, bx + out, by + h); path.quadraticCurveTo(bx + out * 0.2 + w, by + h * 0.4, bx + w, by - 1);
    }
    f.fillStyle = skin(LEAF, s * 0.4, dark); f.fill(path);
  };
  // Tiers from the top down; the lowest third is bare trunk
  const bottom = H * p.rand(0.55, 0.7);
  for (let yy = topY + H * 0.05; yy < bottom; yy += H * p.fine(0.009, 0.016)) {
    const t = (yy - topY) / (bottom - topY), s = p.q() < 0.5 ? -1 : 1, len = W * (0.03 + 0.24 * Math.pow(t, 1.1)) * p.fine(0.6, 1.1);
    needles(cx + lean * (1 - (ground - yy) / (ground - topY)), yy, s, len, len * p.fine(0.25, 0.45), H * 0.02, 0.6);
  }
  let y = topY + H * 0.03;
  let side = 1;
  while (y < bottom) {
    const t = (y - topY) / (bottom - topY);
    const len = W * (0.04 + 0.34 * Math.pow(t, 1.15)) * p.rand(0.82, 1.12);
    const tx = cx + lean * (1 - (ground - y) / (ground - topY));
    for (const s of [side, -side]) {
      if (p.r() < 0.12 && t > 0.3) continue; // a missing branch here and there
      const droop = len * p.rand(0.28, 0.5);
      const pts = [[tx, y - len * 0.05]];
      const segs = 36; // fine serration reads as needles, not teeth
      for (let i = 1; i <= segs; i++) {
        const u = i / segs;
        pts.push([tx + s * len * u, y - len * 0.03 * Math.sin(u * Math.PI) + droop * u]);
      }
      // Ragged needle fringe hanging under the branch
      for (let i = segs; i >= 0; i--) {
        const u = i / segs;
        const base = [tx + s * len * u, y + droop * u];
        const hang = H * 0.015 * (1 - u * 0.45) * (0.55 + 0.9 * p.r()) * (0.75 + 0.25 * Math.sin(u * 9 + seed));
        pts.push([base[0] + s * p.rand(-2, 2), base[1] + hang]);
        pts.push([base[0] - s * len * 0.008, base[1] + hang * 0.45]);
      }
      f.fillStyle = skin(LEAF, s * 0.55); poly(f, pts);
      needles(tx, y, s, len * 0.97, droop, H * 0.02, 0.12);
      f.fillStyle = skin(LEAF, 0, 0.9);
      for (let k = 0; k < 4; k++) dot(f, tx + s * len * p.rand(0.2, 0.9), y + droop * 0.4 + p.rand(-4, 8), p.rand(1.5, 4));
    }
    side = -side;
    y += H * p.rand(0.016, 0.028) * (0.7 + t * 0.6);
  }
  const { d } = p;
  d.globalAlpha = 0.6;
  for (let k = 0; k < 10; k++) {
    d.lineWidth = p.rand(1, 2.5);
    const ox = p.rand(-0.35, 0.35) * bw, y0 = p.rand(bottom, ground);
    d.beginPath(); d.moveTo(cx + ox, y0); d.lineTo(cx + ox + p.rand(-3, 3), Math.min(ground, y0 + p.rand(40, 160))); d.stroke();
  }
  d.globalAlpha = 1;
  soilShade(p, 0.98);
  return p.pack();
}

// A dead tree with claw-like twigs and hanging moss strands.
export function paintDead(seed, { W = 768, H = 1280 } = {}) {
  const p = new Painter(W, H, seed, skin(BARK));
  const { m, f, n } = p;
  const ground = H * 0.985;
  const x0 = W * p.rand(0.45, 0.55);
  const trunk = walk(p, x0, ground, UP, H * p.rand(0.45, 0.6), 30, { turn: 0.12, bias: 0.06, kink: 0.08 }).pts;
  const bw = W * p.rand(0.07, 0.1);
  foot(p, trunk[0][0], trunk[0][1], bw + W * 0.07);
  limb(p, trunk, (t) => bw * (1 - t * 0.7) + Math.exp(-t * 9) * W * 0.07, 3, n, 9);
  for (let k = 0; k < 4; k++) {
    const side = k % 2 ? 1 : -1;
    const sx = x0 + side * bw * 0.3;
    const len = Math.min(W * p.rand(0.08, 0.15), side > 0 ? W - sx - 30 : sx - 30);
    const pts = [];
    const sink = ground + H * 0.014;
    for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([sx + side * len * Math.pow(t, 0.85), ground - H * 0.035 + (sink - ground + H * 0.035) * (1 - Math.pow(1 - t, 1.6))]); }
    limb(p, pts, (t) => bw * 0.55 * (1 - 0.7 * t), 2, n, 5, bw * 0.2);
  }
  const tips = [];
  const limbs = Math.round(p.rand(3, 5));
  for (let k = 0; k < limbs; k++) {
    const at = trunk[Math.floor(p.rand(0.4, 1) * (trunk.length - 1))];
    branches(p, m, at[0], at[1], UP + (p.r() < 0.5 ? -1 : 1) * p.rand(0.4, 1.3), H * p.rand(0.12, 0.22), bw * 0.4, 4,
      { spread: 0.9, kink: 0.35, turn: 0.5, curl: p.rand(-0.35, 0.35), extra: 0.3 }, tips);
  }
  // Hanging moss
  m.lineWidth = 1.4; f.lineWidth = 3; f.strokeStyle = bare(skin(LEAF));
  for (const [x, y] of tips) {
    if (p.r() < 0.5) continue;
    const len = p.rand(30, 120);
    const strand = new Path2D(); strand.moveTo(x, y);
    strand.quadraticCurveTo(x + p.rand(-8, 8), y + len * 0.5, x + p.rand(-6, 6), y + len);
    m.stroke(strand); f.stroke(strand);
  }
  const hp = trunk[Math.floor(trunk.length * 0.3)];
  blob(p.d, p, hp[0], hp[1], bw * 0.2, bw * 0.35, { rough: 0.25 });
  soilShade(p);
  return p.pack();
}

// A fern: fronds arching out of the ground, narrow leaflets along each one.
export function paintFern(seed, { W = 1024, H = 768, glow = 0 } = {}) {
  const p = new Painter(W, H, seed, blade(0), 2);
  const { m, g, d, f } = p, z = H / 384;
  const fronds = Math.round(p.rand(7, 12)), order = Array.from({ length: fronds }, (_, k) => k).sort((a, b) => Math.abs(b / (fronds - 1) - 0.5) - Math.abs(a / (fronds - 1) - 0.5));
  for (const k of order) { // the outer fronds lie behind the ones that stand up
    const bx = W * 0.5 + p.rand(-0.06, 0.06) * W;
    const spread = (k / (fronds - 1) - 0.5) * 2.4 + p.rand(-0.15, 0.15);
    const len = H * p.rand(0.55, 0.95);
    const pts = [];
    let a = UP + spread * 0.55, x = bx, y = H;
    for (let i = 0; i <= 30; i++) {
      pts.push([x, y]);
      a += spread * 0.022 + 0.011 * Math.sign(spread || 1);
      x += Math.cos(a) * len / 30; y += Math.sin(a) * len / 30;
    }
    const deep = 0.15 + 0.4 * Math.abs(spread) / 1.35;
    for (let i = 3; i < pts.length - 1; i++) {
      const [px, py] = pts[i], [qx, qy] = pts[i + 1], t = i / pts.length;
      const ang = Math.atan2(qy - py, qx - px), ll = (Math.sin(Math.min(1, t * 2.4) * 1.57) * (1 - t) * 0.125 + 0.012) * H, wide = ll * 0.17 + 1.2 * z;
      for (const s of [-1, 1]) {
        const la = ang + s * (1.12 + p.fine(-0.08, 0.08)), cx = Math.cos(la), cy = Math.sin(la), nx = -cy * wide, ny = cx * wide;
        const ex = px + cx * ll + Math.cos(ang) * ll * 0.12, ey = py + cy * ll + Math.sin(ang) * ll * 0.12 + ll * 0.1;
        const leaf = new Path2D();
        leaf.moveTo(px, py);
        leaf.quadraticCurveTo(px + cx * ll * 0.4 + nx, py + cy * ll * 0.4 + ny, ex, ey);
        leaf.quadraticCurveTo(px + cx * ll * 0.4 - nx, py + cy * ll * 0.4 - ny, px, py);
        f.fillStyle = blade(cx * 0.75 + p.fine(-0.2, 0.2), deep * (1 - t * 0.7) + (cy > 0 ? 0.15 : 0)); f.fill(leaf);
      }
    }
    m.lineWidth = 1.7 * z;
    m.beginPath(); pts.forEach(([px, py], i) => (i ? m.lineTo(px, py) : m.moveTo(px, py))); m.stroke();
    // The young tip is still curled
    const [tx, ty] = pts[pts.length - 1];
    if (glow && p.r() < 0.6) { dot(g, tx, ty, 3 * z); dot(m, tx, ty, 3 * z); }
  }
  return p.pack();
}

// One blade of grass from its root to its tip, bending as it goes. It is narrow where it leaves the soil.
function grassBlade(p, x, y, h, w, bend, lean, deep) {
  const { f } = p, tx = x + bend, ty = y - h, b = new Path2D();
  b.moveTo(x - w * 0.35, y);
  b.bezierCurveTo(x - w * 1.1, y - h * 0.3, x - w * 0.8 + bend * 0.3, y - h * 0.72, tx, ty);
  b.bezierCurveTo(x + w * 0.5 + bend * 0.42, y - h * 0.64, x + w * 1.1, y - h * 0.28, x + w * 0.35, y);
  b.closePath();
  f.fillStyle = blade(lean, deep); f.fill(b);
}
// A tussock: blades fanning out of one oval root, the ones behind in shade
function tussock(p, x, base, size, count, w, wind = 0) {
  for (let k = 0; k < count; k++) {
    const back = 1 - k / count, s = p.rand(-1, 1), h = size * p.rand(0.5, 1) * (1 - Math.abs(s) * 0.38);
    const y = base - (back * 0.16 + s * s * 0.07) * size;
    grassBlade(p, x + s * size * 0.2, y, h, w * p.rand(0.6, 1.25), (s * p.rand(0.15, 0.75) + wind + p.rand(-0.12, 0.12)) * h, Math.max(-1, Math.min(1, s * 0.6 + p.rand(-0.4, 0.4))), 0.55 * back);
  }
}

// A strip of tall grass for path edges and foregrounds: tussocks of every size, some further back than
// others, so the strip has a depth of its own and no straight foot.
export function paintGrass(seed, { W = 2048, H = 512, spores = 0.03 } = {}) {
  const p = new Painter(W, H, seed, blade(0), 2);
  const { m, g, n } = p, z = H / 512, count = 46;
  for (let k = 0; k < count; k++) {
    const back = 1 - k / count, u = p.rand(0.05, 0.95), x = W * u, env = Math.pow(Math.sin(Math.PI * u), 0.6);
    const size = H * (0.2 + 0.72 * (0.5 + 0.5 * n(u * 9)) * p.rand(0.5, 1)) * env, base = H * (0.99 - 0.2 * back * env);
    tussock(p, x, base, Math.min(size, base * 0.96), Math.round(14 + 12 * env), 5.2 * z, n(u * 6 + 40) * 0.22);
    if (p.r() < 0.3 && env > 0.6) {
      // A stalk gone to seed, standing over the rest
      const tall = Math.min(base * 0.95, size * 1.3), bend = p.rand(-0.2, 0.2) * tall;
      grassBlade(p, x, base, tall, 2.2 * z, bend, 0.2, 0.1);
      for (let i = 0; i < 10; i++) { const t = i / 10; m.beginPath(); m.ellipse(x + bend * (1 - 0.3 * t) + (i % 2 ? 4 : -4) * z, base - tall + t * tall * 0.2, 3 * z, 7 * z, i % 2 ? 0.5 : -0.5, 0, TAU); m.fill(); }
    }
    if (p.r() < spores * 14) { const sx = x + p.rand(-0.3, 0.3) * size, sy = base - size * p.rand(0.7, 1); dot(g, sx, sy, 4 * z); dot(m, sx, sy, 4 * z); }
  }
  return p.pack();
}

// A single tuft, for the edge of the path: a few broad leaves low down, blades above them
export function paintTuft(seed, { W = 512, H = 384 } = {}) {
  const p = new Painter(W, H, seed, blade(0), 2), z = H / 384;
  tussock(p, W * 0.5, H * 0.985, H * 0.9, 58, 6 * z);
  for (let k = 0; k < 9; k++) { const side = k % 2 ? 1 : -1; grassBlade(p, W * (0.5 + side * p.rand(0.02, 0.12)), H * p.rand(0.95, 0.995), H * p.rand(0.12, 0.26), p.rand(8, 13) * z, side * W * p.rand(0.08, 0.2), side * 0.7, 0.15); }
  return p.pack();
}

// A broken boulder: a bright top, and faces below it that each turn their own way
function boulder(p, cx, base, rw, rh) {
  const { m, f, d } = p, N = 8, out = [], ridge = [], foot = [];
  for (let i = 0; i <= N; i++) {
    const t = Math.PI * (1 + i / N), j = p.rand(0.84, 1.06), k = p.rand(0.6, 0.78);
    out.push([cx + Math.cos(t) * rw * j, base + 6 + Math.sin(t) * rh * j]);
    ridge.push([cx + Math.cos(t) * rw * k * 1.06 - rw * 0.04, base + 6 + Math.sin(t) * rh * k]);
    foot.push([cx + Math.cos(t) * rw * 0.98, base + 8]);
  }
  const whole = [...out, [cx + rw, base + 8], [cx - rw, base + 8]];
  poly(m, whole);
  d.globalCompositeOperation = "destination-out"; poly(d, whole); d.globalCompositeOperation = "source-over";
  const face = (pts, lean, dark) => { f.fillStyle = skin(ROCK, lean); poly(f, pts); d.globalCompositeOperation = "destination-out"; poly(d, pts); d.globalCompositeOperation = "source-over"; d.globalAlpha = dark; poly(d, pts); d.globalAlpha = 1; };
  for (let i = 0; i < N; i++) {
    const c = Math.cos(Math.PI * (1 + (i + 0.5) / N)), wide = p.r() < 0.4 && i < N - 1 ? 2 : 1; // some faces are broader than others
    for (let e = i; e < i + wide; e++) {
      face([ridge[e], ridge[e + 1], foot[e + 1], foot[e]], c * 0.75 + 0.12 * wide, 0.42 + 0.2 * Math.abs(c) + 0.06 * (i % 3));
      face([out[e], out[e + 1], ridge[e + 1], ridge[e]], c * 0.9, Math.abs(c) * 0.22);
    }
    i += wide - 1;
  }
  // A crack or two running down from the ridge
  d.globalAlpha = 0.7;
  for (let k = 0; k < 2; k++) {
    let [x, y] = ridge[2 + Math.floor(p.r() * (N - 3))];
    for (let i = 0; i < 4; i++) { const nx = x + p.rand(-0.09, 0.09) * rw, ny = y + rh * p.rand(0.1, 0.2); d.lineWidth = Math.max(1, rw * 0.018 * (1 - i / 5)); d.beginPath(); d.moveTo(x, y); d.lineTo(nx, ny); d.stroke(); x = nx; y = ny; }
  }
  d.globalAlpha = 1;
  return out;
}

// Moss that glows a little, lying along the top of a stone in small cushions
function mossOn(p, pts, amount, size) {
  const { m, g, f } = p;
  for (let i = 1; i < pts.length - 1; i++) {
    if (p.r() > amount) continue;
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1] || pts[i];
    if (Math.abs(by - ay) > Math.abs(bx - ax) * 0.8) continue; // it lies on top, it does not hang off the side
    for (let k = 0; k < 13; k++) {
      const t = p.r(), rx = size * p.rand(0.16, 0.5), ry = rx * p.rand(0.4, 0.6), x = ax + (bx - ax) * t, y = ay + (by - ay) * t + ry * 0.35 + size * 0.5 * p.r() * p.r();
      f.fillStyle = skin(LEAF, p.rand(-0.7, 0.7));
      for (const ctx of [m, f]) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
      g.globalAlpha = 0.1; g.beginPath(); g.ellipse(x, y - ry * 0.2, rx * 0.8, ry * 0.6, 0, 0, TAU); g.fill();
      if (k % 4 === 0) { g.globalAlpha = 0.85; dot(g, x + p.rand(-0.5, 0.5) * rx, y - ry * 0.5, size * p.rand(0.04, 0.08)); }
      g.globalAlpha = 1;
    }
  }
}

// Broken boulders with glowing moss along their tops, small stones at their feet.
export function paintRocks(seed, { W = 768, H = 384, moss = 0.5 } = {}) {
  const p = new Painter(W, H, seed, skin(ROCK)), base = H * 0.99;
  const count = Math.round(p.rand(2, 3.4)), at = [];
  for (let k = 0; k < count; k++) { const rw = W * p.rand(0.15, 0.27); at.push([W * Math.min(0.94 - rw / W, Math.max(0.06 + rw / W, p.rand(0.2, 0.8))), rw, H * p.rand(0.42, 0.86)]); }
  at.sort((a, b) => b[2] - a[2]); // the tall ones stand behind
  for (const [cx, rw, rh] of at) mossOn(p, boulder(p, cx, base, rw, rh), moss, H * 0.05);
  for (let k = 0; k < 5; k++) boulder(p, W * p.rand(0.1, 0.9), base, W * p.rand(0.025, 0.055), H * p.rand(0.07, 0.15));
  return p.pack();
}

// A few mushrooms growing together, lit from within
export function paintFungi(seed, { W = 512, H = 320 } = {}) {
  const p = new Painter(W, H, seed), n = Math.round(p.rand(5, 8)), list = [];
  for (let k = 0; k < n; k++) { const u = (k + 0.5) / n + p.rand(-0.05, 0.05), mid = 1 - Math.abs(u - 0.5) * 1.3; list.push([W * (0.12 + 0.76 * u), H * p.rand(0.22, 0.66) * mid + H * 0.06, W * p.rand(0.035, 0.075) * (0.6 + 0.6 * mid), (u - 0.5) * W * 0.1 + p.rand(-8, 8)]); }
  list.sort((a, b) => b[1] - a[1]);
  for (const [x, h, w, lean] of list) mushroom(p, x, H, h, w, lean);
  return p.pack();
}

// The trails signpost: four boards pointing different ways, rope around the post.
export function paintSignpost(seed, { W = 640, H = 1024 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, d } = p;
  const cx = W * 0.5, pw = W * 0.05;
  poly(m, [[cx - pw, H], [cx - pw * 0.8, H * 0.2], [cx - pw * 0.2, H * 0.17], [cx + pw * 0.9, H * 0.21], [cx + pw, H]]);
  const boards = [
    { y: 0.26, dir: -1, len: 0.42, a: -0.08 },
    { y: 0.34, dir: 1, len: 0.38, a: 0.1 },
    { y: 0.43, dir: -1, len: 0.34, a: 0.14 },
    { y: 0.51, dir: 1, len: 0.4, a: -0.12 },
  ];
  for (const b of boards) {
    const bh = H * 0.055, len = W * b.len;
    const y = H * b.y, x = cx;
    const ca = Math.cos(b.a), sa = Math.sin(b.a);
    const tr = (u, v) => [x + (u * ca - v * sa) * b.dir, y + (u * sa + v * ca)];
    poly(m, [tr(-pw * 1.4, -bh / 2), tr(len - bh * 0.6, -bh / 2), tr(len, 0), tr(len - bh * 0.6, bh / 2), tr(-pw * 1.4, bh / 2)]);
    d.globalAlpha = 0.6; d.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const v = (k - 1) * bh * 0.25; const a = tr(0, v), c = tr(len * 0.8, v + p.rand(-2, 2)); d.beginPath(); d.moveTo(...a); d.lineTo(...c); d.stroke(); }
    d.globalAlpha = 1;
  }
  // Rope wound around the post with strands hanging down
  m.lineWidth = 5;
  for (let k = 0; k < 4; k++) { const y = H * 0.6 + k * 9; m.beginPath(); m.moveTo(cx - pw * 1.2, y); m.lineTo(cx + pw * 1.2, y + 6); m.stroke(); }
  m.lineWidth = 2.5;
  for (let k = 0; k < 5; k++) { const x = cx + p.rand(-pw, pw); m.beginPath(); m.moveTo(x, H * 0.63); m.quadraticCurveTo(x + p.rand(-12, 12), H * 0.68, x + p.rand(-6, 6), H * p.rand(0.7, 0.76)); m.stroke(); }
  return p.pack();
}

// The workshop: a crooked cabin with a ragged roof and a warm window.
export function paintCabin(seed, { W = 1024, H = 896 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, d, wm } = p;
  const g0 = H * 0.98;
  // Stilts and stones
  for (let k = 0; k < 5; k++) blob(m, p, W * (0.22 + k * 0.14), g0 - 6, W * 0.035, H * 0.03, { rough: 0.3 });
  // Walls
  poly(m, [[W * 0.2, g0 - H * 0.03], [W * 0.205, H * 0.5], [W * 0.79, H * 0.49], [W * 0.8, g0 - H * 0.03]]);
  // Chimney
  poly(m, [[W * 0.64, H * 0.4], [W * 0.645, H * 0.2], [W * 0.715, H * 0.205], [W * 0.71, H * 0.4]]);
  // Roof with a ragged thatch edge
  const roof = [[W * 0.1, H * 0.55], [W * 0.5, H * 0.15], [W * 0.92, H * 0.54]];
  for (let i = 20; i >= 0; i--) { const x = W * 0.1 + (W * 0.82 * i) / 20; roof.push([x, H * 0.55 + (i % 2 ? p.rand(10, 26) : p.rand(0, 6))]); }
  poly(m, roof);
  // Log lines
  d.globalAlpha = 0.65; d.lineWidth = 2;
  for (let y = H * 0.6; y < g0 - 20; y += 22) { d.beginPath(); d.moveTo(W * 0.2, y + p.rand(-2, 2)); d.lineTo(W * 0.8, y + p.rand(-2, 2)); d.stroke(); }
  d.globalAlpha = 1;
  // Door, dark, with a crack of warm light
  poly(d, [[W * 0.57, g0 - H * 0.03], [W * 0.57, H * 0.66], [W * 0.68, H * 0.66], [W * 0.68, g0 - H * 0.03]]);
  wm.lineWidth = 3; wm.beginPath(); wm.moveTo(W * 0.678, H * 0.67); wm.lineTo(W * 0.678, g0 - H * 0.04); wm.stroke();
  // Window: warm panes, dark cross bars
  const wx0 = W * 0.29, wx1 = W * 0.45, wy0 = H * 0.63, wy1 = H * 0.79;
  wm.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  wm.globalCompositeOperation = "destination-out";
  wm.fillRect((wx0 + wx1) / 2 - 4, wy0, 8, wy1 - wy0);
  wm.fillRect(wx0, (wy0 + wy1) / 2 - 4, wx1 - wx0, 8);
  wm.globalCompositeOperation = "source-over";
  p.anchor("window", (wx0 + wx1) / 2, (wy0 + wy1) / 2);
  // Porch lantern
  m.lineWidth = 3; m.beginPath(); m.moveTo(W * 0.74, H * 0.58); m.lineTo(W * 0.74, H * 0.62); m.stroke();
  blob(m, p, W * 0.74, H * 0.645, W * 0.016, H * 0.026, { rough: 0.05 });
  blob(wm, p, W * 0.74, H * 0.645, W * 0.013, H * 0.022, { rough: 0.05 });
  p.anchor("lantern", W * 0.74, H * 0.645);
  p.anchor("chimney", W * 0.68, H * 0.2);
  return p.pack();
}

// The lookout: a crag that climbs in broken steps and ends in an overhang, with one windswept pine holding on to it.
export function paintLookout(seed, { W = 1408, H = 1152 } = {}) {
  const p = new Painter(W, H, seed, skin(ROCK));
  const { m, f, d } = p, base = H * 0.99;
  // Left foot, up the steps, along the top, over the lip, back under it, and down to the right foot
  const top = [[0.05, 1.01], [0.08, 0.93], [0.13, 0.905], [0.155, 0.83], [0.225, 0.81], [0.25, 0.725], [0.33, 0.7], [0.365, 0.625], [0.46, 0.6], [0.5, 0.555], [0.62, 0.535], [0.74, 0.525], [0.84, 0.53], [0.9, 0.55]];
  const face = [[0.905, 0.585], [0.86, 0.625], [0.8, 0.665], [0.775, 0.73], [0.79, 0.8], [0.83, 0.87], [0.87, 0.94], [0.9, 1.01]];
  const jag = ([u, v]) => [W * u + p.rand(-7, 7), H * v + p.rand(-5, 5)];
  // Between the points it breaks into smaller edges
  const rough = (pts) => pts.flatMap(([x, y], i) => { const b = pts[i + 1]; if (!b) return [[x, y]]; const k = p.rand(0.35, 0.65); return [[x, y], [x + (b[0] - x) * k + p.rand(-6, 6), y + (b[1] - y) * k + p.rand(-6, 6)]]; });
  const crest = rough(top.map(jag)), side = rough(face.map(jag)), whole = [...crest, ...side];
  poly(m, whole);
  const inside = new Path2D(); whole.forEach(([x, y], i) => (i ? inside.lineTo(x, y) : inside.moveTo(x, y))); inside.closePath();
  for (const c of [f, d]) { c.save(); c.clip(inside); }
  // The face is broken into blocks. Each course of them sits a little proud of the one below, on a ledge that
  // catches the light, over a dark seam.
  const upper = (x) => { for (let i = 1; i < crest.length; i++) if (crest[i][0] >= x) { const [a, b] = [crest[i - 1], crest[i]], k = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k; } return H * 0.55; };
  const rows = [0, 0.13, 0.3, 0.5, 0.73, 1.04], cols = 13, grid = rows.map((v, j) => Array.from({ length: cols + 1 }, (_, i) => {
    const x = W * (0.03 + (0.9 * (i + (j % 2) * 0.45)) / cols) + p.rand(-13, 13), y0 = upper(x);
    return [x, y0 + (base + 20 - y0) * v + (j ? p.rand(-13, 13) : -6)];
  }));
  for (let j = rows.length - 2; j >= 0; j--) for (let i = 0; i < cols; i++) {
    const [a, b] = [grid[j][i], grid[j][i + 1]], [c, e] = [grid[j + 1][i + 1], grid[j + 1][i]], u = i / (cols - 1), quad = [a, b, c, e];
    f.fillStyle = skin(ROCK, u * 1.5 - 0.85 + p.rand(-0.42, 0.42)); poly(f, quad);
    d.globalCompositeOperation = "destination-out"; poly(d, quad); d.globalCompositeOperation = "source-over";
    d.globalAlpha = Math.min(0.85, 0.2 + 0.09 * j + p.rand(0, 0.22) + (u > 0.72 && j > 0 ? 0.25 : 0)); poly(d, quad); // it is darkest under the overhang
    const lip = H * p.rand(0.007, 0.016), ledge = [a, b, [b[0], b[1] + lip], [a[0], a[1] + lip]];
    d.globalAlpha = 1; d.globalCompositeOperation = "destination-out"; poly(d, ledge); d.globalCompositeOperation = "source-over";
    d.globalAlpha = 0.8; d.lineWidth = p.rand(2, 5); d.beginPath(); d.moveTo(e[0], e[1] - 3); d.lineTo(c[0], c[1] - 3); d.stroke();
    if (p.r() < 0.6) { d.globalAlpha = 0.75; d.lineWidth = p.rand(1.5, 3.5); d.beginPath(); d.moveTo(b[0], b[1] + lip); d.lineTo((b[0] + c[0]) / 2 + p.rand(-9, 9), (b[1] + c[1]) / 2); d.lineTo(...c); d.stroke(); }
    d.globalAlpha = 1;
  }
  f.restore(); d.restore();
  mossOn(p, crest, 0.6, H * 0.013);
  for (let k = 0; k < 10; k++) boulder(p, W * (k < 6 ? p.rand(0.08, 0.36) : p.rand(0.66, 0.88)), base, W * p.rand(0.02, 0.06), H * p.rand(0.03, 0.085));
  // The pine grows from a crack near the edge and has been leaning away from the wind all its life
  const [bx, by] = [W * 0.72, H * 0.535], trunk = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30; trunk.push([bx - t * t * W * 0.17 + Math.sin(t * 5) * W * 0.012, by + 14 - t * H * 0.4]); }
  for (const s of [-1, 1, -0.5]) limb(p, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [bx + s * t * W * 0.055, by - 12 * (1 - t) + t * t * H * 0.05]; }), (t) => W * 0.014 * (1 - t * 0.8), 1, p.n, 3, 3);
  limb(p, trunk, (t) => W * 0.028 * (1 - t * 0.72) + Math.exp(-t * 16) * W * 0.02, 2, p.n, 7, 5);
  const pads = [];
  for (const [at, reach, up] of [[0.5, 0.15, 0.02], [0.62, 0.1, -0.02], [0.72, 0.19, 0.015], [0.84, 0.13, 0.02], [0.95, 0.17, 0.03], [1, 0.09, 0.045]]) {
    const [tx, ty] = trunk[Math.floor(at * 30)], s = reach === 0.1 ? 1 : -1, ex = tx + s * W * reach, ey = ty - H * up;
    limb(p, [[tx, ty], [tx + (ex - tx) * 0.4, ty - H * up * 0.2], [tx + (ex - tx) * 0.75, ey + 6], [ex, ey]], (t) => W * 0.01 * (1 - t * 0.7), 1, p.n, 3);
    for (const [k, r] of [[0.45, 0.036], [0.75, 0.045], [1.05, 0.034]]) pads.push([tx + (ex - tx) * k, ty + (ey - ty) * k - H * 0.012, W * r * p.rand(0.85, 1.1), 0.42]);
  }
  canopy(p, pads);
  return p.pack();
}

// DateNight: a young sapling whose leaves glow. New growth.
export function paintSapling(seed, { W = 512, H = 768 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, g } = p;
  const ground = H * 0.97;
  const trunk = walk(p, W * 0.5, ground, UP, H * 0.55, 20, { turn: 0.15, bias: 0.08 }).pts;
  ribbon(m, trunk, (t) => 12 * (1 - t * 0.7), 1, p.n);
  const tips = [];
  for (let k = 0; k < 5; k++) {
    const at = trunk[Math.floor(p.rand(0.4, 1) * 20)];
    branches(p, m, at[0], at[1], UP + (p.r() - 0.5) * 2, H * p.rand(0.08, 0.16), 4, 1, { spread: 0.7 }, tips);
  }
  for (const [x, y] of tips) for (let i = 0; i < 5; i++) {
    const lx = x + p.rand(-26, 26), ly = y + p.rand(-22, 14), rot = p.rand(0, Math.PI);
    // A pointed leaf, brightest at its edge
    const c = Math.cos(rot), s = Math.sin(rot), at = (u, v) => [lx + u * c - v * s, ly + u * s + v * c], leaf = new Path2D();
    leaf.moveTo(...at(-11, 0)); leaf.quadraticCurveTo(...at(-1, -8.5), ...at(12, 0)); leaf.quadraticCurveTo(...at(-1, 8.5), ...at(-11, 0));
    m.fill(leaf); g.globalAlpha = 0.72; g.fill(leaf); g.globalAlpha = 1; g.lineWidth = 1.4; g.stroke(leaf);
  }
  // A ring of small glowing mushrooms around the base
  for (let k = 0; k < 9; k++) {
    const mx = W * 0.5 + (k - 4) * W * 0.09 + p.rand(-8, 8);
    mushroom(p, mx, H, H - ground + p.rand(10, 30), p.rand(6.5, 11), p.rand(-5, 5));
  }
  return p.pack();
}

// Something tall between the trees: antlers, a hunched cloak, long arms. Two green eyes.
export function paintFigure(seed, { W = 448, H = 1536 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, g } = p;
  const cx = W * 0.5, headY = H * 0.17, shoulderY = H * 0.2;
  // Cloak
  const hem = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16; hem.push([cx - W * 0.33 + u * W * 0.66, H * (0.94 + (i % 2 ? p.rand(0.01, 0.05) : 0))]); }
  poly(m, [[cx - W * 0.14, shoulderY], [cx + W * 0.14, shoulderY], [cx + W * 0.22, H * 0.5], ...hem.reverse(), [cx - W * 0.22, H * 0.5]]);
  // Head, pushed forward and low
  blob(m, p, cx, headY, W * 0.07, H * 0.026, { rough: 0.1 });
  // Long arms hanging past the knees
  for (const s of [-1, 1]) {
    const arm = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; arm.push([cx + s * (W * 0.15 + Math.sin(t * 2.6) * W * 0.07), shoulderY + t * H * 0.55]); }
    ribbon(m, arm, (t) => 16 * (1 - t * 0.5), 1.5, p.n);
    const [hx, hy] = arm[20];
    m.lineWidth = 3.2;
    for (let f = 0; f < 4; f++) { m.beginPath(); m.moveTo(hx, hy); m.quadraticCurveTo(hx + s * (f - 1.5) * 6, hy + 40, hx + s * (f - 1.5) * 9 + s * 4, hy + p.rand(70, 95)); m.stroke(); }
  }
  // Antlers
  const tips = [];
  for (const s of [-1, 1]) branches(p, m, cx + s * W * 0.03, headY - H * 0.015, UP + s * 0.55, H * 0.08, 7, 3,
    { spread: 0.7, kink: 0.4, turn: 0.45, toward: UP + s * 0.4, bias: 0.06 }, tips);
  // Eyes
  for (const s of [-1, 1]) { for (const ctx of [m, g]) dot(ctx, cx + s * W * 0.025, headY + 2, 3.2); }
  p.anchor("eyes", cx, headY + 2);
  return p.pack();
}

// Long fingers curled around a trunk, reaching from behind it.
export function paintHand(seed, { W = 640, H = 384 } = {}) {
  const p = new Painter(W, H, seed);
  const { m } = p;
  const fingers = [0.22, 0.4, 0.58, 0.76];
  fingers.forEach((fy, k) => {
    const len = W * p.rand(0.62, 0.8) * (k === 3 ? 0.85 : 1);
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const curl = Math.pow(t, 3) * H * 0.18;
      pts.push([W - t * len, H * fy + curl + Math.sin(t * 9 + k) * 2]);
    }
    const knuckle = (t) => 1 + 0.35 * Math.exp(-Math.pow((t - 0.33) * 14, 2)) + 0.3 * Math.exp(-Math.pow((t - 0.66) * 14, 2));
    ribbon(m, pts, (t) => H * 0.075 * (1 - t * 0.55) * knuckle(t), 0.8, p.n);
    const [tx, ty] = pts[30];
    poly(m, [[tx + 6, ty - 6], [tx - 20, ty + 10], [tx + 2, ty + 6]]); // claw
  });
  return p.pack();
}

// A paper lantern on its string. It hangs from the top of the picture, so the world can swing it.
// tall: half the height of its body, string: the length of its string, both in lantern radii.
export function paintLantern(seed, { W = 224, tall = 1.4, string = 1.1 } = {}) {
  const r = W * 0.42, H = Math.round(r * (string + tall * 2 + 0.22)), p = new Painter(W, H, seed);
  const { m, d, wm } = p, x = W / 2, y = r * (string + tall + 0.06), h = r * tall;
  m.lineWidth = r * 0.045; m.beginPath(); m.moveTo(x, 0); m.lineTo(x, y - h); m.stroke();
  for (const s of [-1, 1]) m.fillRect(x - r * 0.6, y + s * h - r * 0.11, r * 1.2, r * 0.22);
  blob(m, p, x, y, r, h, { rough: 0.02, verts: 30 });
  blob(wm, p, x, y, r * 0.93, h * 0.93, { rough: 0.02, verts: 30 });
  // The paper is folded over thin ribs
  d.globalAlpha = 0.45; d.lineWidth = r * 0.042;
  for (let k = -2; k <= 2; k++) { d.beginPath(); d.ellipse(x, y + k * h * 0.31, r * 0.93 * Math.cos(k * 0.36), r * 0.06, 0, 0, Math.PI); d.stroke(); }
  d.globalAlpha = 1;
  p.anchor("lantern", x, y);
  return p.pack();
}

// A lantern post. The lantern that hangs from its arm is painted by paintLantern.
export function paintLanternPost(seed, { W = 320, H = 896 } = {}) {
  const p = new Painter(W, H, seed);
  const { m } = p;
  const cx = W * 0.3;
  poly(m, [[cx - 9, H], [cx - 7, H * 0.08], [cx + 7, H * 0.08], [cx + 9, H]]);
  m.lineWidth = 9; m.beginPath(); m.moveTo(cx, H * 0.1); m.quadraticCurveTo(cx + W * 0.25, H * 0.05, cx + W * 0.42, H * 0.1); m.stroke();
  const lx = cx + W * 0.42;
  p.anchor("hook", lx, H * 0.1);
  p.anchor("lantern", lx, H * 0.23);
  return p.pack();
}

// The grove's waypost: a tall post with a capped top and a short arm for its lantern.
// The arrow boards are painted separately so each can light up on its own.
export function paintWaypost(seed, { W = 512, H = 1024 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, d } = p;
  const cx = W * 0.5, pw = W * 0.045;
  poly(m, [[cx - pw * 1.15, H], [cx - pw, H * 0.075], [cx, H * 0.045], [cx + pw, H * 0.075], [cx + pw * 1.15, H]]);
  d.globalAlpha = 0.5; d.lineWidth = 2;
  for (let k = 0; k < 3; k++) { const x = cx + (k - 1) * pw * 0.5; d.beginPath(); d.moveTo(x, H * 0.1); d.lineTo(x + p.rand(-3, 3), H * 0.95); d.stroke(); }
  d.globalAlpha = 1;
  // The arm, reaching toward the path
  const ax = W * 0.14, ay = H * 0.1;
  m.lineWidth = 12; m.beginPath(); m.moveTo(cx, H * 0.11); m.quadraticCurveTo((cx + ax) / 2, H * 0.085, ax, ay); m.stroke();
  p.anchor("hook", ax, ay);
  p.anchor("lantern", ax, H * 0.19);
  p.r(); p.r(); // the lantern used to be drawn here; the moss below still grows where it did
  // Moss and a few glowing caps at the foot
  for (let k = 0; k < 5; k++) blob(m, p, cx + p.rand(-pw * 2.2, pw * 2.2), H - p.rand(4, 14), W * p.rand(0.025, 0.05), H * 0.012, { rough: 0.4 });
  for (let k = 0; k < 5; k++) mushroom(p, cx + (k < 2 ? -1 : 1) * p.rand(pw * 1.3, pw * 3.2), H, p.rand(14, 40), p.rand(6, 10), p.rand(-5, 5));
  return p.pack();
}

// One arrow board for the waypost. The words are painted in the warm layer, so they glow
// like lantern paper; the outline is in the glow layer and only shows when the board is hovered.
export function paintBoard(seed, { W = 1024, H = 208, name = "", value = "", dir = 1 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, g, d, wm } = p;
  const tilt = p.rand(-0.025, 0.025);
  const cy = H / 2, bh = H * 0.74;
  const x0 = 26, x1 = W - 120, tip = W - 22;
  const ca = Math.cos(tilt), sa = Math.sin(tilt);
  const tr = ([x, y]) => {
    const u = x - W / 2, v = y - cy;
    const rx = W / 2 + u * ca - v * sa, ry = cy + u * sa + v * ca;
    return [dir > 0 ? rx : W - rx, ry];
  };
  const shape = [];
  // Top edge, a little ragged, then the arrow point, then the bottom edge back
  for (let i = 0; i <= 12; i++) shape.push([x0 + ((x1 - x0) * i) / 12, cy - bh / 2 + p.rand(-1.5, 1.5)]);
  shape.push([tip, cy]);
  for (let i = 12; i >= 0; i--) shape.push([x0 + ((x1 - x0) * i) / 12, cy + bh / 2 + p.rand(-1.5, 1.5)]);
  shape.push([x0 - 6, cy + p.rand(-8, 8)]);
  const pts = shape.map(tr);
  poly(m, pts);
  // Grain and two nails
  d.globalAlpha = 0.55; d.lineWidth = 1.6;
  for (let k = 0; k < 4; k++) {
    const v = cy + (k - 1.5) * bh * 0.22;
    d.beginPath(); d.moveTo(...tr([x0 + 10, v])); d.lineTo(...tr([x1 - 30, v + p.rand(-3, 3)])); d.stroke();
  }
  d.globalAlpha = 1;
  // Glowing outline (hidden until hover)
  g.lineWidth = 9;
  g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.stroke();
  // The words
  const right = x1 - 34;
  const vfs = H * 0.34;
  wm.font = `800 ${vfs}px Syne, sans-serif`;
  const vw = value ? wm.measureText(value).width : 0;
  let fs = H * 0.34;
  const setName = () => { wm.font = `600 ${fs}px "Inter Tight", system-ui, sans-serif`; if ("letterSpacing" in wm) wm.letterSpacing = `${(fs * 0.06).toFixed(1)}px`; };
  setName();
  const room = right - vw - 36 - (x0 + 44);
  while (wm.measureText(name).width > room && fs > 18) { fs -= 2; setName(); }
  wm.save();
  wm.translate(W / 2, cy); wm.rotate(dir > 0 ? tilt : -tilt); wm.translate(-W / 2, -cy);
  const nx = dir > 0 ? x0 + 44 : W - right;
  wm.textBaseline = "middle";
  wm.textAlign = "left";
  wm.fillText(name, nx, cy + fs * 0.04);
  if (value) {
    if ("letterSpacing" in wm) wm.letterSpacing = "0px";
    wm.font = `800 ${vfs}px Syne, sans-serif`;
    wm.textAlign = "right";
    wm.fillText(value, dir > 0 ? right : W - x0 - 48, cy + vfs * 0.03);
  }
  wm.restore();
  return p.pack();
}

// The campfire: a ring of stones, a bed of ash, and logs leaning together with embers in their cracks.
export function paintCampfire(seed, { W = 1024, H = 512 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, d, wm } = p, cx = W * 0.5, cy = H * 0.84, rx = W * 0.4, ry = H * 0.11;
  const stone = (x, y, w, h, lit) => {
    const pts = []; for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU, k = p.rand(0.84, 1.08); pts.push([x + Math.cos(t) * w * k, y + Math.sin(t) * h * k]); }
    poly(m, pts); d.globalCompositeOperation = "destination-out"; poly(d, pts); d.globalCompositeOperation = "source-over";
    d.save(); const clip = new Path2D(); pts.forEach(([a, b], i) => (i ? clip.lineTo(a, b) : clip.moveTo(a, b))); clip.closePath(); d.clip(clip);
    // The side away from the fire stays dark
    const away = d.createLinearGradient(x + (cx - x) * 0.12, y - h * lit, x - (cx - x) * 0.12, y + h * lit);
    away.addColorStop(0.2, "rgba(255,255,255,0)"); away.addColorStop(0.9, "rgba(255,255,255,0.72)");
    d.fillStyle = away; d.fillRect(x - w * 1.2, y - h * 1.2, w * 2.4, h * 2.4); d.fillStyle = "#fff"; d.restore();
  };
  for (let k = 0; k < 9; k++) { const t = Math.PI * (1.04 + (k / 8) * 0.92); stone(cx + Math.cos(t) * rx * 0.94, cy + Math.sin(t) * ry, W * p.rand(0.032, 0.045), H * p.rand(0.05, 0.065), -1); }
  // Ash and glowing coals
  m.beginPath(); m.ellipse(cx, cy + 4, rx * 0.8, ry * 0.85, 0, 0, TAU); m.fill();
  d.globalAlpha = 0.6; d.beginPath(); d.ellipse(cx, cy + 4, rx * 0.8, ry * 0.85, 0, 0, TAU); d.fill(); d.globalAlpha = 1;
  const heat = wm.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.62);
  heat.addColorStop(0, "rgba(255,255,255,0.75)"); heat.addColorStop(0.5, "rgba(255,255,255,0.3)"); heat.addColorStop(1, "rgba(255,255,255,0)");
  wm.save(); wm.beginPath(); wm.ellipse(cx, cy + 4, rx * 0.66, ry * 0.66, 0, 0, TAU); wm.clip(); wm.fillStyle = heat; wm.fillRect(0, 0, W, H); wm.restore();
  for (let k = 0; k < 90; k++) { const a = p.rand(0, TAU), q = Math.sqrt(p.r()) * 0.7; wm.globalAlpha = p.rand(0.4, 1); wm.beginPath(); wm.ellipse(cx + Math.cos(a) * rx * q, cy + 3 + Math.sin(a) * ry * q, p.rand(2, 8), p.rand(1.5, 4), p.rand(-0.5, 0.5), 0, TAU); wm.fill(); }
  wm.globalAlpha = 1;
  // The logs: butts out on the ground, heads together in the fire
  for (const [ax, ay, bx, by, w] of [[-0.3, 0.02, 0.07, -0.42, 0.05], [0.31, 0.0, -0.05, -0.46, 0.052], [-0.17, 0.07, 0.1, -0.36, 0.05], [0.2, 0.08, -0.1, -0.31, 0.046], [-0.36, 0.06, 0.24, 0.0, 0.05]]) {
    const A = [cx + ax * W, cy + ay * H], B = [cx + bx * W, cy + by * H], pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + p.n(i * 0.5 + ax * 40) * 5]); }
    const wf = (t) => W * w * (1 - t * 0.35), len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    for (const c of [d, wm]) { c.globalCompositeOperation = "destination-out"; ribbon(c, pts, wf); c.globalCompositeOperation = "source-over"; }
    ribbon(m, pts, wf, 3, p.n);
    d.globalAlpha = 0.5; ribbon(d, pts.map(([x, y]) => [x, y + W * w * 0.22]), (t) => wf(t) * 0.55); // underside
    d.globalAlpha = 0.55; d.lineWidth = 2;
    for (let k = -2; k <= 2; k++) { d.beginPath(); pts.forEach(([x, y], i) => { const o = k * W * w * 0.17 + p.n(i * 0.7 + k * 9) * 3, nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len; i ? d.lineTo(x + nx * o, y + ny * o) : d.moveTo(x + nx * o, y + ny * o); }); d.stroke(); }
    // The cut end shows its rings
    d.globalAlpha = 1; m.beginPath(); m.ellipse(A[0], A[1], W * w * 0.3, W * w * 0.5, Math.atan2(B[1] - A[1], B[0] - A[0]), 0, TAU); m.fill();
    d.globalCompositeOperation = "destination-out"; d.beginPath(); d.ellipse(A[0], A[1], W * w * 0.3, W * w * 0.5, Math.atan2(B[1] - A[1], B[0] - A[0]), 0, TAU); d.fill(); d.globalCompositeOperation = "source-over";
    d.globalAlpha = 0.6; for (const k of [0.35, 0.7]) { d.beginPath(); d.ellipse(A[0], A[1], W * w * 0.3 * k, W * w * 0.5 * k, Math.atan2(B[1] - A[1], B[0] - A[0]), 0, TAU); d.stroke(); } d.globalAlpha = 1;
    // Embers eating into the head of the log, in cracked squares
    for (let k = 0; k < 16; k++) { const t = p.rand(0.5, 1), [x, y] = pts[Math.min(12, Math.round(t * 12))]; wm.globalAlpha = p.rand(0.3, 0.9) * (t - 0.4); wm.fillRect(x + p.rand(-0.4, 0.3) * wf(t), y + p.rand(-0.3, 0.3) * wf(t), p.rand(4, 11), p.rand(3, 8)); }
    wm.globalAlpha = 1;
  }
  for (let k = 0; k < 11; k++) { const t = Math.PI * (0.02 + (k / 10) * 0.96); stone(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry * 0.95 + 4, W * p.rand(0.036, 0.054), H * p.rand(0.06, 0.085), 1); }
  return p.pack();
}

// The Hollow: a low mound of rock and earth with a cave mouth. Roots hang over the opening,
// and something green breathes far down inside. Leads to the maze.
export function paintHollow(seed, { W = 1024, H = 640 } = {}) {
  const p = new Painter(W, H, seed, skin(ROCK));
  const { m, g, d } = p;
  const base = H * 0.985;
  // The mound, ragged along its top, low at both ends
  const top = [];
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const hump = Math.pow(Math.sin(Math.PI * u), 0.75);
    const y = base - H * (0.05 + 0.7 * hump) * (1 + p.n(u * 7 + 3) * 0.09) - (p.r() < 0.18 ? p.rand(0, H * 0.025) : 0);
    top.push([W * (0.03 + u * 0.94), y]);
  }
  poly(m, [[W * 0.03, base + 6], ...top, [W * 0.97, base + 6]]);
  // Boulders shouldering out of the earth
  for (let k = 0; k < 7; k++) {
    const u = p.rand(0.12, 0.88), hump = Math.pow(Math.sin(Math.PI * u), 0.75);
    const x = W * u, y = base - H * 0.7 * hump * p.rand(0.55, 0.95);
    const rx = W * p.rand(0.05, 0.09), ry = H * p.rand(0.06, 0.1);
    blob(m, p, x, y, rx, ry, { rough: 0.3 });
    d.globalAlpha = 0.5; d.lineWidth = 2;
    d.beginPath(); d.moveTo(x - rx * 0.4, y - ry * 0.2); d.lineTo(x + p.rand(-rx, rx) * 0.3, y + ry * 0.7); d.stroke();
    d.globalAlpha = 1;
  }
  // Grass and a few dead stalks along the crest
  m.lineWidth = 2.2;
  for (let i = 2; i < top.length - 2; i++) {
    if (p.r() < 0.45) continue;
    const [x, y] = top[i];
    for (let k = 0; k < 3; k++) {
      const h = p.rand(10, 34), lean = p.rand(-10, 10);
      m.beginPath(); m.moveTo(x + k * 3, y + 3); m.quadraticCurveTo(x + k * 3 + lean * 0.3, y - h * 0.6, x + k * 3 + lean, y - h); m.stroke();
    }
  }
  // The mouth: a crooked arch
  const mx = W * 0.5, mw = W * 0.15, mh = H * 0.52;
  const mouth = new Path2D(), arch = [];
  for (let i = 0; i <= 56; i++) {
    const a = Math.PI + (i / 56) * Math.PI;
    const k = 1 + p.n(i * 0.21 + 20) * 0.09;
    const x = mx + Math.cos(a) * mw * k, y = base - Math.pow(Math.max(0, -Math.sin(a)), 0.8) * mh * k;
    arch.push([x, y]);
    i ? mouth.lineTo(x, y) : mouth.moveTo(x, y);
  }
  mouth.lineTo(mx + mw, base + 6); mouth.lineTo(mx - mw, base + 6); mouth.closePath();
  // Inside is darker than the rock around it
  d.fill(mouth);
  // Light from far down: brightest low and deep, fading toward the lip
  g.save(); g.clip(mouth);
  const deep = g.createRadialGradient(mx, base - mh * 0.18, 0, mx, base - mh * 0.3, mh * 0.95);
  deep.addColorStop(0, "rgba(255,255,255,0.9)");
  deep.addColorStop(0.35, "rgba(255,255,255,0.42)");
  deep.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = deep; g.fillRect(0, 0, W, H);
  g.restore();
  // A thin lip of light where the glow catches the edge of the arch
  g.globalAlpha = 0.28; g.lineWidth = 3;
  g.beginPath(); arch.slice(6, -6).forEach(([x, y], i) => (i ? g.lineTo(x, y + 4) : g.moveTo(x, y + 4))); g.stroke();
  g.globalAlpha = 1;
  // Roots hanging over the opening, dark against the light
  for (let k = 0; k < 11; k++) {
    const u = p.rand(0.12, 0.88), [ax, ay] = arch[Math.floor(u * 56)];
    const len = p.rand(0.12, 0.42) * mh;
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([ax + Math.sin(t * 3 + k) * 5 + (mx - ax) * 0.05 * t, ay - 2 + t * len]); }
    const w0 = p.rand(2.5, 5), wf = (t) => w0 * (1 - t * 0.8);
    for (const ctx of [m, g, d]) {
      if (ctx !== m) ctx.globalCompositeOperation = "destination-out";
      ribbon(ctx, pts, wf, 0.6, p.n);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  // A few small glowing caps on the threshold
  for (let k = 0; k < 5; k++) {
    const x = mx + p.rand(-mw * 1.5, mw * 1.5), h = p.rand(6, 15);
    if (Math.abs(x - mx) < mw * 0.85) continue;
    m.lineWidth = 2.5; m.beginPath(); m.moveTo(x, base + 2); m.lineTo(x, base - h); m.stroke();
    for (const ctx of [m, g]) { ctx.beginPath(); ctx.ellipse(x, base - h, p.rand(4, 8), 3.6, 0, Math.PI, 0); ctx.fill(); }
  }
  p.anchor("mouth", mx, base - mh * 0.42);
  p.anchor("mouthTop", mx, base - mh);
  return p.pack();
}

// A small saucer, hovering where it should not be. Someone small looks out of the dome.
export function paintSaucer(seed, { W = 512, H = 320 } = {}) {
  const p = new Painter(W, H, seed);
  const { m, g, d, wm } = p;
  const cx = W * 0.5, cy = H * 0.6, rx = W * 0.44, ry = H * 0.1;
  // Dome
  const dome = new Path2D();
  dome.ellipse(cx, cy - ry * 0.4, W * 0.16, H * 0.27, 0, Math.PI, 0);
  dome.closePath();
  m.fill(dome);
  g.save(); g.clip(dome);
  const lit = g.createLinearGradient(0, cy - H * 0.3, 0, cy);
  lit.addColorStop(0, "rgba(255,255,255,0.18)"); lit.addColorStop(1, "rgba(255,255,255,0.55)");
  g.fillStyle = lit; g.fillRect(0, 0, W, H);
  // The passenger: a round head on a thin neck, two dark eyes
  g.globalCompositeOperation = "destination-out";
  g.beginPath(); g.ellipse(cx + W * 0.02, cy - H * 0.2, W * 0.045, H * 0.07, 0.15, 0, Math.PI * 2); g.fill();
  g.fillRect(cx + W * 0.012, cy - H * 0.15, W * 0.016, H * 0.12);
  g.beginPath(); g.ellipse(cx + W * 0.02, cy - H * 0.06, W * 0.06, H * 0.05, 0, Math.PI, 0); g.fill();
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 0.9;
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + W * 0.02 + s * W * 0.018, cy - H * 0.205, W * 0.011, H * 0.022, s * 0.5, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
  g.restore();
  // Antenna
  m.lineWidth = 3; m.beginPath(); m.moveTo(cx, cy - ry * 0.4 - H * 0.27); m.lineTo(cx + 6, cy - ry * 0.4 - H * 0.36); m.stroke();
  for (const c of [m, wm]) dot(c, cx + 6, cy - ry * 0.4 - H * 0.37, 4.5);
  // The lens-shaped body and the bulge beneath it
  m.beginPath(); m.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); m.fill();
  m.beginPath(); m.ellipse(cx, cy + ry * 0.8, W * 0.17, H * 0.07, 0, 0, Math.PI * 2); m.fill();
  d.globalAlpha = 0.55; d.lineWidth = 2.5;
  d.beginPath(); d.ellipse(cx, cy + 2, rx * 0.97, ry * 0.32, 0, 0, Math.PI); d.stroke();
  d.globalAlpha = 0.3;
  for (let k = -3; k <= 3; k++) { const x = cx + k * rx * 0.24; d.beginPath(); d.moveTo(x, cy - ry * 0.7); d.lineTo(x * 1.0 + k * 3, cy + ry * 0.5); d.stroke(); }
  d.globalAlpha = 1;
  // Running lights along the rim, and a glow underneath
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.1 + (k / 8) * 0.8);
    dot(wm, cx - Math.cos(a) * rx * 0.86, cy + Math.sin(a) * ry * 0.45, 5);
  }
  g.globalAlpha = 0.8;
  g.beginPath(); g.ellipse(cx, cy + ry * 1.25, W * 0.11, H * 0.03, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  p.anchor("beam", cx, cy + ry * 1.3);
  return p.pack();
}
