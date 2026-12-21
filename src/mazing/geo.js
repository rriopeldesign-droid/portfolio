// geo.js: the shapes the furniture is made of. Everything is generated, there are no model files.
// Units are metres, and every UV is in metres too, so textures keep one scale on every piece.
import {
  BufferGeometry, Float32BufferAttribute, BoxGeometry, CylinderGeometry, LatheGeometry, SphereGeometry,
  ExtrudeGeometry, Shape, Vector2, Vector3, CatmullRomCurve3, TubeGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const TAU = Math.PI * 2;

// Vertices that share a position share a normal, so seams between UV islands stay smooth
export function smoothNormals(g) {
  const p = g.attributes.position, idx = g.index;
  const acc = new Map(), keys = new Array(p.count);
  const key = (i) => keys[i] ??= `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)}`;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3();
  const n = idx ? idx.count : p.count;
  for (let i = 0; i < n; i += 3) {
    const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(p, ia); b.fromBufferAttribute(p, ib); c.fromBufferAttribute(p, ic);
    ab.subVectors(b, a); ac.subVectors(c, a); ab.cross(ac);
    for (const v of [ia, ib, ic]) {
      const k = key(v), s = acc.get(k);
      if (s) s.add(ab); else acc.set(k, ab.clone());
    }
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    a.copy(acc.get(key(i)) || a.set(0, 1, 0)).normalize();
    out[i * 3] = a.x; out[i * 3 + 1] = a.y; out[i * 3 + 2] = a.z;
  }
  g.setAttribute("normal", new Float32BufferAttribute(out, 3));
  return g;
}

// Project UVs onto the box face each triangle looks at. `grain` is the axis wood fibres run along.
export function boxUV(g, grain = "x") {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    const face = ax > ay && ax > az ? "x" : ay > az ? "y" : "z";
    const rest = ["x", "y", "z"].filter((k) => k !== face);
    const u = rest.includes(grain) ? grain : rest[0], v = rest.find((k) => k !== u);
    [a, b, c].forEach((q, j) => { uv[(i + j) * 2] = q[u]; uv[(i + j) * 2 + 1] = q[v] + (face === "y" ? 0 : 0.37); });
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

export const rbox = (w, h, d, r = 0.012, grain = "x", seg = 3) => boxUV(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)), grain);
export const cyl = (rt, rb, h, seg = 28) => new CylinderGeometry(rt, rb, h, seg);
export const ball = (r, seg = 24) => new SphereGeometry(r, seg, Math.round(seg * 0.7));

// An upholstered cushion: a rounded box whose faces swell in the middle
export function cushion(w, h, d, { r = 0.06, puff = 0.03, side = 0.012, seg = 14, pinch = 0 } = {}) {
  const g = new BoxGeometry(2, 2, 2, seg, Math.max(6, Math.round(seg * 0.6)), seg);
  const p = g.attributes.position, uv = g.attributes.uv;
  const hx = w / 2, hy = h / 2, hz = d / 2;
  r = Math.min(r, hx, hy, hz);
  const warp = (t) => Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.7)); // more vertices near the edges
  const ix = hx - r, iy = hy - r, iz = hz - r;
  const q = new Vector3(), c = new Vector3();
  const faces = p.count / 6;
  for (let i = 0; i < p.count; i++) {
    const tx = warp(p.getX(i)), ty = warp(p.getY(i)), tz = warp(p.getZ(i));
    q.set(tx * hx, ty * hy, tz * hz);
    c.set(Math.max(-ix, Math.min(ix, q.x)), Math.max(-iy, Math.min(iy, q.y)), Math.max(-iz, Math.min(iz, q.z)));
    q.sub(c);
    if (q.lengthSq() > 1e-10) q.setLength(r);
    q.add(c);
    const fx = 1 - Math.pow(Math.abs(tx), 2.4), fy = 1 - Math.pow(Math.abs(ty), 2.4), fz = 1 - Math.pow(Math.abs(tz), 2.4);
    q.y += Math.sign(ty) * Math.pow(Math.abs(ty), 0.8) * puff * Math.sqrt(Math.max(0, fx * fz));
    q.x += Math.sign(tx) * Math.pow(Math.abs(tx), 2) * side * Math.sqrt(Math.max(0, fy * fz));
    q.z += Math.sign(tz) * Math.pow(Math.abs(tz), 2) * side * Math.sqrt(Math.max(0, fy * fx));
    if (pinch) { // throw pillows: thin at the corners
      const k = Math.max(Math.abs(tx), Math.abs(tz)), e = Math.pow(k, 5);
      q.y *= 1 - pinch * e;
      const corner = Math.abs(tx) * Math.abs(tz);
      const pull = 1 - 0.07 * (k - corner) * k;
      q.x *= pull; q.z *= pull;
    }
    p.setXYZ(i, q.x, q.y, q.z);
    const f = Math.floor(i / faces);
    if (f < 2) uv.setXY(i, q.z, q.y); else if (f < 4) uv.setXY(i, q.x, q.z); else uv.setXY(i, q.x, q.y);
  }
  return smoothNormals(g);
}

// A soft round seat or pouffe
export function roundCushion(r, h, edge = 0.05, puff = 0.02) {
  const pts = [new Vector2(0.0001, 0)];
  const e = Math.min(edge, h / 2);
  pts.push(new Vector2(r - e, 0));
  for (let i = 1; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push(new Vector2(r - e + Math.cos(a) * e, e + Math.sin(a) * e)); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push(new Vector2(r - e + Math.cos(a) * e, h - e + Math.sin(a) * e)); }
  for (let i = 1; i <= 8; i++) { const t = i / 8; pts.push(new Vector2(Math.max(0.0001, (r - e) * (1 - t)), h + puff * Math.sin(t * Math.PI / 2))); }
  return capUV(new LatheGeometry(pts, 56), r);
}

// Round upholstery: flat fabric on top, wrapped fabric around the side
function capUV(g, R) {
  g = g.toNonIndexed();
  const p = g.attributes.position, nn = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const top = Math.abs(nn.getY(i) + nn.getY(i + 1) + nn.getY(i + 2)) / 3 > 0.72, a0 = Math.atan2(p.getZ(i), p.getX(i));
    for (let j = i; j < i + 3; j++) {
      let a = Math.atan2(p.getZ(j), p.getX(j)); if (a - a0 > Math.PI) a -= TAU; else if (a - a0 < -Math.PI) a += TAU;
      uv[j * 2] = top ? p.getX(j) : a * R; uv[j * 2 + 1] = top ? p.getZ(j) : p.getY(j);
    }
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

// Lathe and tube UVs run 0 to 1; stretch them to metres
export function metreUV(g) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    uv.setXY(i, uv.getX(i) * TAU * Math.max(r, 0.04), p.getY(i) + r * 0.5);
  }
  return g;
}

// A turned shape from a few control points, smoothed
export function turned(points, seg = 48, smooth = 40) {
  if (smooth) {
    const c = new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)), false, "centripetal");
    points = c.getPoints(smooth).map((v) => [Math.max(0.0001, v.x), v.y]);
  }
  return metreUV(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), seg));
}

// Skin a list of rings (each an array of Vector3) into one closed surface
export function loft(rings, { closed = true, caps = true } = {}) {
  const n = rings[0].length, pos = [], uv = [], idx = [];
  let v = 0;
  rings.forEach((ring, i) => {
    if (i) v += ring[0].distanceTo(rings[i - 1][0]);
    let u = 0;
    for (let j = 0; j <= (closed ? n : n - 1); j++) {
      const q = ring[j % n];
      if (j) u += q.distanceTo(ring[(j - 1) % n]);
      pos.push(q.x, q.y, q.z); uv.push(v, u);
    }
  });
  const m = closed ? n + 1 : n;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  if (caps) for (const [i, flip] of [[0, false], [rings.length - 1, true]]) {
    const ring = rings[i], centre = ring.reduce((s, q) => s.add(q), new Vector3()).divideScalar(n);
    const base = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z); uv.push(0, 0);
    for (let j = 0; j <= n; j++) { const q = ring[j % n]; pos.push(q.x, q.y, q.z); uv.push(q.x, q.y); }
    for (let j = 0; j < n; j++) flip ? idx.push(base, base + 2 + j, base + 1 + j) : idx.push(base, base + 1 + j, base + 2 + j);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return smoothNormals(g);
}

// The wrap-around back of a tub chair: a padded band that follows an arc and rounds off at both ends.
// top(t) gives the height along the band, t from -1 to 1.
export function tub({ rx, rz, from, to, thick, bottom, top, lean = 0.06, seg = 44 }) {
  // Extra rings at both ends, so the arms finish in a round edge as thick as the padding
  const rings = [], n = 22, e = (thick * 0.55) / ((to - from) * Math.max(rx, rz)), ks = [];
  for (let i = 0; i <= 7; i++) ks.push(e * (1 - Math.cos((i / 7) * Math.PI / 2)));
  for (let i = 1; i < seg; i++) ks.push(e + (1 - 2 * e) * (i / seg));
  for (let i = 7; i >= 0; i--) ks.push(1 - e * (1 - Math.cos((i / 7) * Math.PI / 2)));
  for (const k of ks) {
    const t = k * 2 - 1, a = from + (to - from) * k, end = Math.min(1, Math.min(k, 1 - k) / e);
    const s = Math.max(0.02, Math.sqrt(1 - Math.pow(1 - end, 2)));
    const hTop = top(t), h = (hTop - bottom) * (0.8 + 0.2 * s), cy = bottom + (hTop - bottom) / 2, ring = [];
    for (let j = 0; j < n; j++) {
      const q = (j / n) * TAU, c = Math.cos(q), y = Math.sin(q);
      const px = Math.sign(c) * Math.pow(Math.abs(c), 0.72) * thick * 0.5 * s;
      const py = Math.sign(y) * Math.pow(Math.abs(y), 0.5) * h * 0.5 * (0.3 + 0.7 * s);
      const out = px + lean * ((py + h / 2) / h);
      ring.push(new Vector3(Math.cos(a) * (rx + out), cy + py, Math.sin(a) * (rz + out)));
    }
    rings.push(ring);
  }
  return loft(rings);
}

export function tube(points, r, seg = 40, radial = 12) {
  const c = new CatmullRomCurve3(points.map((q) => new Vector3(...q)), false, "centripetal");
  return new TubeGeometry(c, seg, r, radial, false);
}

// An organic table top: a circle pulled into a pebble
export function pebble(w, d, h, bevel = 0.016) {
  const s = new Shape(), N = 72;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU, e = 0.82;
    const wob = 1 + 0.045 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 3 + 2.1);
    const x = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e) * (w / 2 - bevel) * wob;
    const y = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e) * (d / 2 - bevel) * wob;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const g = new ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 1 });
  g.translate(0, 0, bevel); g.rotateX(-Math.PI / 2);
  return smoothNormalsByAngle(g);
}

// Extrusions keep their crisp top edge but the rim shades smoothly
function smoothNormalsByAngle(g) {
  const p = g.attributes.position, flat = g.attributes.normal, map = new Map();
  const k = (i) => `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`;
  for (let i = 0; i < p.count; i++) { const q = k(i); (map.get(q) || map.set(q, []).get(q)).push(i); }
  const out = new Float32Array(p.count * 3), a = new Vector3(), b = new Vector3(), s = new Vector3();
  for (const list of map.values()) for (const i of list) {
    a.fromBufferAttribute(flat, i); s.set(0, 0, 0);
    for (const j of list) { b.fromBufferAttribute(flat, j); if (a.dot(b) > 0.6) s.add(b); }
    s.normalize(); out[i * 3] = s.x; out[i * 3 + 1] = s.y; out[i * 3 + 2] = s.z;
  }
  g.setAttribute("normal", new Float32BufferAttribute(out, 3));
  return g;
}

// A flat rounded rectangle or disc with a small thickness, UVs from 0 to 1 across it (rugs)
export function slab(w, d, h, r) {
  const s = new Shape(), x = -w / 2, y = -d / 2;
  r = Math.min(r, w / 2, d / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const g = new ExtrudeGeometry(s, { depth: h * 0.5, bevelEnabled: true, bevelSize: 0.008, bevelThickness: h * 0.25, bevelSegments: 2, curveSegments: 24 });
  g.rotateX(-Math.PI / 2); g.translate(0, h * 0.25, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 0.5 - p.getZ(i) / d);
  return g;
}

// One leaf, growing along +y, folded a little along its spine and bending back
export function leaf(len, wid, { bend = 0.35, fold = 0.18, wave = 0.02, blunt = 0.75, segL = 9, segW = 4 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segL; i++) {
    const t = i / segL, half = wid / 2 * Math.pow(Math.sin(Math.PI * Math.pow(t, blunt)), 0.85) + 0.002;
    const ang = bend * t * t, y = Math.sin(Math.PI / 2 - ang) * len * t, z = -Math.sin(ang) * len * t;
    for (let j = 0; j <= segW; j++) {
      const s = (j / segW) * 2 - 1;
      pos.push(s * half, y, z + Math.abs(s) * half * fold * 2 + Math.sin(t * 11 + s * 2) * wave * Math.abs(s));
      uv.push(j / segW, t);
    }
  }
  const m = segW + 1;
  for (let i = 0; i < segL; i++) for (let j = 0; j < segW; j++) { const a = i * m + j; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Pleated fabric hanging from a rail
export function curtain(w, h, folds = 7, depth = 0.045) {
  const nx = folds * 10, ny = 10, pos = [], uv = [], idx = [];
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) {
    const u = j / nx, v = i / ny, flare = 0.75 + 0.35 * (1 - v);
    pos.push((u - 0.5) * w, v * h, Math.sin(u * folds * TAU + Math.sin(v * 2.2) * 0.35) * depth * flare);
    uv.push(u * w * 1.6, v * h);
  }
  const m = nx + 1;
  for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) { const a = i * m + j; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
