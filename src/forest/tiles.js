// tiles.js: the close-up surfaces. Painted silhouettes give each thing its shape; these give it a
// skin that stays crisp however near you stand: bark, leaves, rock, the path and the forest floor.
//
// Every surface tiles without a seam and is worked out from a height map:
//   R, G = which way the surface leans (sideways, upward), 0.5 = straight at you
//   B    = tone, dark to light
//   A    = what stands out: ridges of bark, the top leaves, stones on the path, litter on the floor
import { makeRng } from "./paint.js";

class Tile {
  constructor(size, seed) {
    this.S = size; this.M = size - 1; // size is a power of two, so & M wraps
    this.r = makeRng(seed);
    this.h = new Float32Array(size * size);
    this.tone = new Float32Array(size * size);
    this.top = new Float32Array(size * size);
  }
  rand(a, b) { return a + (b - a) * this.r(); }

  // One layer of soft noise, cx by cy cells across the tile, added to a map
  noise(into, cx, cy, amp) {
    const { S, r } = this, grid = Float32Array.from({ length: cx * cy }, () => r() - 0.5);
    const xi = new Uint16Array(S), xj = new Uint16Array(S), xu = new Float32Array(S);
    for (let x = 0; x < S; x++) { const f = (x / S) * cx, i = f | 0, t = f - i; xi[x] = i; xj[x] = (i + 1) % cx; xu[x] = t * t * (3 - 2 * t); }
    for (let y = 0, k = 0; y < S; y++) {
      const f = (y / S) * cy, i = f | 0, t = f - i, u = t * t * (3 - 2 * t), a = i * cx, b = ((i + 1) % cy) * cx;
      for (let x = 0; x < S; x++, k++) {
        const p = grid[a + xi[x]], q = grid[b + xi[x]], top = p + (grid[a + xj[x]] - p) * xu[x], bot = q + (grid[b + xj[x]] - q) * xu[x];
        into[k] += amp * (top + (bot - top) * u);
      }
    }
  }
  // Visit every texel in a turned ellipse, wrapping at the edges. fn(index, u, v): u, v run -1 to 1.
  stamp(cx, cy, rx, ry, rot, fn) {
    const { S, M } = this, c = Math.cos(rot), s = Math.sin(rot), R = Math.ceil(Math.max(rx, ry));
    for (let y = -R; y <= R; y++) {
      const row = ((cy + y) & M) * S;
      for (let x = -R; x <= R; x++) {
        const u = (x * c + y * s) / rx, v = (y * c - x * s) / ry;
        if (u * u + v * v < 1) fn(row + ((cx + x) & M), u, v);
      }
    }
  }
  // Cracked plates: each texel learns how far it is from the nearest crack, and which plate it is on
  plates(cx, cy, warp, stagger, fn) {
    const { S, r } = this, n = cx * cy;
    const px = Float32Array.from({ length: n }, () => 0.15 + 0.7 * r()), py = Float32Array.from({ length: n }, (_, c) => 0.15 + (0.7 - stagger * 0.2) * r() + ((c % cx) % 2) * stagger); // every other column sits lower
    const wx = new Float32Array(S * S), wy = new Float32Array(S * S);
    this.noise(wx, cx * 2, cy * 2, warp); this.noise(wx, cx * 5, cy * 5, warp * 0.5); this.noise(wy, cx * 2, cy * 2, warp);
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const fx = (x / S) * cx + wx[k], fy = (y / S) * cy + wy[k], ix = Math.floor(fx), iy = Math.floor(fy);
      let d1 = 9, d2 = 9, id = 0, dx = 0, dy = 0;
      for (let j = iy - (stagger ? 2 : 1); j <= iy + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) {
        const c = ((j + cy * 2) % cy) * cx + ((i + cx) % cx), ex = i + px[c] - fx, ey = j + py[c] - fy, d = ex * ex + ey * ey;
        if (d < d1) { d2 = d1; d1 = d; id = c; dx = ex; dy = ey; } else if (d < d2) d2 = d;
      }
      fn(k, Math.sqrt(d2) - Math.sqrt(d1), id, dx, dy);
    }
  }
  // Read the lean of the surface from its heights, and write the finished tile
  write(out, layer, relief) {
    const { S, M, h, tone, top } = this;
    let o = layer * S * S * 4;
    for (let y = 0, k = 0; y < S; y++) {
      const up = ((y + 1) & M) * S, down = ((y - 1) & M) * S, row = y * S;
      for (let x = 0; x < S; x++, k++, o += 4) {
        const gx = (h[row + ((x - 1) & M)] - h[row + ((x + 1) & M)]) * relief, gy = (h[down + x] - h[up + x]) * relief;
        const l = 127 / Math.sqrt(1 + gx * gx + gy * gy);
        out[o] = 128 + gx * l; out[o + 1] = 128 + gy * l;
        out[o + 2] = Math.max(0, Math.min(1, tone[k])) * 255; out[o + 3] = Math.max(0, Math.min(1, top[k])) * 255;
      }
    }
  }
}

const done = (t, relief) => {
  const { S } = t, data = new Uint8Array(S * S * 4);
  t.write(data, 0, relief);
  return { data, w: S, h: S, aspect: 1, anchors: {} };
};

// A fallen or growing leaf: pointed at both ends, folded along its middle
function leaf(t, x, y, len, rot, tone, lift, top) {
  const { h, S } = t, w = len * t.rand(0.36, 0.46), tilt = t.rand(-0.5, 0.5) * lift, i0 = (y & t.M) * S + (x & t.M), base = h[i0] + lift;
  t.stamp(x, y, len, w, rot, (k, u, v) => {
    const half = 1 - u * u, a = Math.abs(v);
    if (a > half) return;
    const c = Math.min(1, (half - a) * w * 0.9), vein = a < 0.09 ? 0.86 : 1; // c: how much of this texel the leaf covers
    h[k] += (base + tilt * u - a * lift * 0.7 + (v > 0 ? tilt * a : 0) - h[k]) * c;
    t.tone[k] += (tone * vein * (0.82 + 0.3 * (u * 0.5 + 0.5)) * (v > 0 ? 1.1 : 0.92) - t.tone[k]) * c;
    t.top[k] += (top - t.top[k]) * c;
  });
}

// The ground, EARTH_SPAN world units across
export const EARTH_SPAN = 4;

// The path: trodden earth, grit, pebbles, a few broad flat stones, a stray leaf
export function paintPath(seed, { S = 1024 } = {}) {
  const z = S / 1024, p = new Tile(S, seed), at = () => (p.r() * S) | 0;
  for (const [c, a] of [[6, 0.5], [22, 0.34], [160, 0.16]]) p.noise(p.h, c, c, a);
  for (const [c, a] of [[5, 0.2], [40, 0.18], [300, 0.2]]) p.noise(p.tone, c, c, a);
  for (let k = 0; k < p.tone.length; k++) p.tone[k] = 0.36 + p.tone[k] + p.h[k] * 0.2;
  const stones = (n, r0, r1, rise) => {
    for (let i = 0; i < n; i++) {
      const r = Math.max(1.3, p.rand(r0, r1) * z), x = at(), y = at(), a = p.rand(0, 3.1), sq = p.rand(0.6, 0.95), f1 = p.rand(0, 6), f2 = p.rand(0, 6);
      const tone = p.rand(0.42, 0.86), bed = p.h[y * S + x] - rise * 0.35, tx = p.rand(-0.25, 0.25), ty = p.rand(-0.25, 0.25);
      if (r > 5) p.stamp(x, y, r * 1.35, r * sq * 1.35, a, (k, u, v) => { p.tone[k] *= 0.6 + 0.4 * (u * u + v * v); }); // earth is darker where a stone sits in it
      p.stamp(x, y, r, r * sq, a, (k, u, v) => {
        const d = (u * u + v * v) * (1.16 + 0.26 * Math.sin(u * 2.6 + f1) * Math.cos(v * 2.9 + f2));
        if (d >= 1) return;
        const top = bed + rise * (Math.pow(1 - d, 0.42) + u * tx + v * ty);
        if (top < p.h[k]) return; // the rest of it is under the earth
        const c = Math.min(1, (top - p.h[k]) * 9, (1 - d) * r * 0.5); // soft where it meets the earth
        p.h[k] += (top - p.h[k]) * c;
        p.tone[k] += (tone * (0.8 + 0.2 * (1 - d)) - 0.12 + p.tone[k] * 0.3 - p.tone[k]) * c;
        p.top[k] = Math.max(p.top[k], c);
      });
    }
  };
  stones(5200, 1.4, 3.2, 0.3); stones(1200, 3.5, 8, 0.55); stones(230, 9, 19, 0.8); stones(30, 22, 38, 0.9);
  for (let i = 0; i < 60; i++) leaf(p, at(), at(), p.rand(11, 17) * z, p.rand(0, 6.3), p.rand(0.45, 0.8), 0.35, 0.55);
  return done(p, 1.5);
}

// The forest floor: cushions of moss, twigs, last year's leaves
export function paintFloor(seed, { S = 1024 } = {}) {
  const z = S / 1024, f = new Tile(S, seed), at = () => (f.r() * S) | 0;
  for (const [c, a] of [[7, 0.5], [20, 0.35]]) f.noise(f.h, c, c, a);
  for (const [c, a] of [[6, 0.24], [40, 0.14]]) f.noise(f.tone, c, c, a);
  for (let k = 0; k < f.tone.length; k++) f.tone[k] = 0.26 + f.tone[k];
  for (let i = 0; i < 2600; i++) {
    const r = f.rand(7, 24) * z, x = at(), y = at(), rise = (r / z) * 0.022, bed = f.h[y * S + x] * 0.6, tone = f.rand(-0.03, 0.1);
    f.stamp(x, y, r, r * f.rand(0.7, 1), f.rand(0, 3), (k, u, v) => {
      const top = bed + rise * Math.sqrt(1 - u * u - v * v);
      if (top > f.h[k]) { f.h[k] = top; f.tone[k] += tone * (1 - u * u - v * v) * 0.6; }
    });
  }
  f.noise(f.h, 320, 320, 0.34); f.noise(f.tone, 320, 320, 0.3);
  // Leaves gather in drifts: most fall near another one
  const drifts = Array.from({ length: 26 }, () => [at(), at(), f.rand(30, 120) * z]);
  for (let i = 0; i < 620; i++) {
    let x = at(), y = at();
    if (i % 4) { const [dx, dy, r] = drifts[i % 26], a = f.rand(0, 6.3), d = r * Math.sqrt(f.r()); x = (dx + Math.cos(a) * d) | 0; y = (dy + Math.sin(a) * d) | 0; }
    leaf(f, x, y, f.rand(9, 18) * z, f.rand(0, 6.3), f.rand(0.26, 0.5) + 0.42 * (i / 620) * f.r(), 0.4, 1);
    if (i % 9 === 0) {
      const tx = at(), ty = at(), tone = f.rand(0.35, 0.65), bed = f.h[ty * S + tx] + 0.35;
      f.stamp(tx, ty, f.rand(16, 52) * z, Math.max(1.2, f.rand(1.4, 3) * z), f.rand(0, 3.1), (k, u, v) => { f.h[k] = Math.max(f.h[k], bed + 0.25 * Math.sqrt(1 - v * v)); f.tone[k] = tone * (1 - 0.3 * v * v); f.top[k] = 0.8; });
    }
  }
  return done(f, 1.3);
}

// The skins, SKIN_SPAN world units across
export const SKIN_SPAN = 1.6;

// Bark: long plates with deep fissures between them, fibres running up the tree
export function paintBark(seed, { S = 512 } = {}) {
  const b = new Tile(S, seed), plate = Float32Array.from({ length: 40 }, () => b.r());
  b.plates(8, 2, 0.62, 0.5, (k, gap, id) => {
    const ridge = Math.min(1, gap * 3);
    b.h[k] = 1.5 * Math.pow(ridge, 0.7) + plate[id] * 0.4;
    b.tone[k] = 0.16 + 0.42 * ridge + plate[id] * 0.16;
    b.top[k] = ridge;
  });
  for (const [cx, cy, a] of [[24, 3, 0.9], [64, 6, 0.6], [160, 12, 0.4]]) { b.noise(b.h, cx, cy, a); b.noise(b.tone, cx, cy, a * 0.34); }
  return done(b, (0.8 * S) / 512);
}

// Rock: broken into uneven faces, each tipped its own way, with grain and pale lichen
export function paintStone(seed, { S = 512 } = {}) {
  const z = S / 512, s = new Tile(S, seed), tip = Float32Array.from({ length: 60 }, () => s.r() - 0.5);
  for (const [cx, cy, k0, warp] of [[2, 2, 1, 0.5], [6, 4, 0.42, 0.5]]) s.plates(cx, cy, warp, 0, (k, gap, id, dx, dy) => {
    const crack = Math.min(1, gap * 9);
    s.h[k] += ((dx * tip[id] + dy * tip[id + 25]) * (20 / cx) + crack * 0.8) * k0 * 1.4;
    s.tone[k] += (0.1 + 0.2 * crack + (tip[id + 30] + 0.5) * 0.16) * (k0 < 1 ? 0.7 : 1);
    s.top[k] = crack;
  });
  for (const [c, a] of [[12, 0.9], [36, 0.8], [130, 0.6]]) { s.noise(s.h, c, c, a); s.noise(s.tone, c, c, a * 0.26); }
  for (let i = 0; i < 60; i++) {
    const r = s.rand(4, 17) * z, t = s.rand(0.08, 0.24), f1 = s.rand(0, 6);
    s.stamp((s.r() * S) | 0, (s.r() * S) | 0, r, r * s.rand(0.6, 1), s.rand(0, 3), (k, u, v) => { if ((u * u + v * v) * (1.2 + 0.5 * Math.sin(u * 5 + f1) * Math.sin(v * 6)) < 1) s.tone[k] += t; });
  }
  return done(s, 0.7 * z);
}

// Leaves, heaped from the dark inside of the crown to the light on top
export function paintLeaves(seed, { S = 512 } = {}) {
  const z = S / 512, l = new Tile(S, seed), N = 1300;
  l.tone.fill(0.1);
  for (let i = 0; i < N; i++) {
    const o = i / N;
    leaf(l, (l.r() * S) | 0, (l.r() * S) | 0, l.rand(15, 25) * z, -Math.PI / 2 + l.rand(-1.15, 1.15), (0.2 + 0.6 * o * o) * l.rand(0.72, 1.2), 0.5, o);
  }
  return done(l, 1.1 * z);
}
