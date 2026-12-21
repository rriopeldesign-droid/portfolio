// room.js: the pieces standing in the living room, and the rules for moving them. Pieces stay inside the walls,
// push each other apart, sit on tables, hang on walls, and snap their back to a wall when they get close.
import { Group, Mesh, BoxGeometry, PlaneGeometry, RingGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Plane, Vector3, Raycaster, Vector2 } from "three";
import { CATALOG, bake } from "./furniture.js";
import { contact } from "./materials.js";
import { ROOM, WINDOW } from "./house.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const PAD = ROOM.t / 2 + 0.025;
const IN = { x0: ROOM.x0 + PAD, x1: ROOM.x1 - 0.03, z0: ROOM.z0 + PAD, z1: ROOM.z1 - 0.03 };
const turn = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const near = (from, to) => from + turn(to - from);
let ids = 0;

export class Piece {
  constructor(type, cfg = {}) {
    this.id = ++ids; this.type = type; this.def = CATALOG[type]; this.cfg = { ...this.def.defaults, ...cfg };
    this.root = new Group(); this.inner = new Group(); this.root.add(this.inner);
    this.goal = { x: 0, y: 0, z: 0, ry: 0 }; this.lift = 0; this.liftGoal = 0; this.scale = 1; this.scaleGoal = 1; this.sq = 0; this.sqv = 0; this.vx = 0; this.vz = 0;
    this.on = null; this.wall = this.def.place === "wall" ? "back" : null; this.free = false; // free: something else is animating it
    this.shadow = new Group(); this.root.add(this.shadow); this.grab = new Group(); this.inner.add(this.grab);
    this.build();
  }
  build() {
    const b = this.def.build(this.cfg);
    this.boxes = b.boxes; this.h = b.h; this.top = b.top; this.light = b.light; this.lit = b.lit || []; this.low = b.low; this.wallH = b.wallH; this.round = b.round;
    const old = this.model; this.model = bake(b.group); this.clip = new Plane(new Vector3(0, -1, 0), 1e4); this.mats = new Set();
    this.model.traverse((o) => { if (o.isMesh) { this.mats.add(o.material); o.material.clippingPlanes = [this.clip]; } });
    this.inner.add(this.model);
    // Invisible boxes to grab: quicker and more forgiving than the real shape
    this.grab.clear();
    const box = (x, y, z, w, h, d) => { const m = new Mesh(new BoxGeometry(w, h, d)); m.position.set(x, y, z); m.visible = false; m.userData.piece = this; this.grab.add(m); };
    if (this.type === "arc") { box(0, 0.7, 0, 0.36, 1.4, 0.36); box(this.light.x, this.light.y + 0.12, 0, 0.5, 0.36, 0.5); box(0.4, 1.9, 0, 0.9, 0.24, 0.16); }
    else if (this.type === "pendant") box(0, (this.low + 2.3) / 2, 0, this.boxes[0].w, 2.3 - this.low, this.boxes[0].d);
    else if (this.def.place === "wall") box(0, 0, 0.03, this.boxes[0].w, this.h, 0.08);
    else for (const q of this.boxes) box(q.x, this.h / 2, q.z, q.w * 0.97, this.type === "sofa" && this.boxes.length > 1 && q !== this.boxes[0] ? 0.46 : this.h, q.d * 0.97);
    // Contact shadows
    this.shadow.clear();
    if (this.def.place === "floor" || this.def.place === "top") for (const q of this.boxes) {
      const grow = this.def.place === "top" ? 1.25 : 1 + 0.3 / Math.max(q.w, q.d), m = new Mesh(new PlaneGeometry(q.w * grow, q.d * grow).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: contact(!!this.round), transparent: true, opacity: 0.42, depthWrite: false, color: 0x1a0f08 }));
      m.position.set(q.x, 0.0265, q.z); m.renderOrder = 2; this.shadow.add(m);
    }
    return old;
  }
  destroy() { this.root.removeFromParent(); this.model.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  // Corners of the footprint in the room, for a given place
  rects(g = this.goal) { const c = Math.cos(g.ry), s = Math.sin(g.ry); return this.boxes.map((b) => ({ x: g.x + b.x * c + b.z * s, z: g.z - b.x * s + b.z * c, hw: b.w / 2, hd: b.d / 2, c, s })); }
  radius() { let r = 0; for (const b of this.boxes) r = Math.max(r, Math.hypot(Math.abs(b.x) + b.w / 2, Math.abs(b.z) + b.d / 2)); return r; }
  snap() { Object.assign(this.root.position, { x: this.goal.x, y: this.goal.y, z: this.goal.z }); this.root.rotation.y = this.goal.ry; this.scale = this.scaleGoal; }
  size() { let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const b of this.boxes) { x0 = Math.min(x0, b.x - b.w / 2); x1 = Math.max(x1, b.x + b.w / 2); z0 = Math.min(z0, b.z - b.d / 2); z1 = Math.max(z1, b.z + b.d / 2); } if (this.type === "arc") { x1 = this.light.x + 0.2; x0 = -0.18; z0 = -0.2; z1 = 0.2; } if (this.type === "ficus") { x0 = z0 = -0.4; x1 = z1 = 0.4; } return { x0, x1, z0, z1, w: x1 - x0, d: z1 - z0, h: this.type === "pendant" ? (2.4 - this.low - 0.12) * 0.72 : this.h }; }
  impulse(v) { this.sqv += v; }
  update(dt) {
    const r = this.root, k = 1 - Math.exp(-dt * 17), g = this.goal;
    let moving = false;
    if (!this.free) {
      const px = r.position.x, pz = r.position.z;
      r.position.x += (g.x - r.position.x) * k; r.position.z += (g.z - r.position.z) * k; r.position.y += (g.y - r.position.y) * k;
      const ry = near(r.rotation.y, g.ry); r.rotation.y += (ry - r.rotation.y) * (1 - Math.exp(-dt * 13));
      const vx = (r.position.x - px) / Math.max(dt, 1e-3), vz = (r.position.z - pz) / Math.max(dt, 1e-3);
      this.vx += (vx - this.vx) * Math.min(1, dt * 12); this.vz += (vz - this.vz) * Math.min(1, dt * 12);
      moving = Math.abs(g.x - r.position.x) + Math.abs(g.z - r.position.z) + Math.abs(g.y - r.position.y) + Math.abs(ry - r.rotation.y) > 0.0008;
    }
    this.lift += (this.liftGoal - this.lift) * (1 - Math.exp(-dt * 14));
    this.scale += (this.scaleGoal - this.scale) * (1 - Math.exp(-dt * 13));
    // A soft spring, so pieces land with a little give
    this.sqv += (-this.sq * 340 - this.sqv * 17) * dt; this.sq += this.sqv * dt; this.sq = clamp(this.sq, -0.12, 0.12);
    const c = Math.cos(r.rotation.y), s = Math.sin(r.rotation.y), lean = this.lift > 0.004 && this.def.place !== "wall" ? 0.035 : 0;
    const lx = this.vx * c - this.vz * s, lz = this.vx * s + this.vz * c;
    this.inner.rotation.z = clamp(lx * lean, -0.09, 0.09); this.inner.rotation.x = clamp(-lz * lean, -0.09, 0.09);
    this.inner.position.y = this.def.place === "wall" ? 0 : this.lift; if (this.def.place === "wall") this.inner.position.z = this.lift;
    this.inner.scale.set(1 - this.sq * 0.5, 1 + this.sq, 1 - this.sq * 0.5);
    r.scale.setScalar(Math.max(0.0001, this.scale)); r.visible = this.scale > 0.004;
    for (const m of this.shadow.children) { m.material.opacity = (this.def.place === "top" ? 0.3 : 0.42) * clamp(1 - this.lift * 3.2, 0.25, 1); m.scale.setScalar(1 + this.lift * 0.9); }
    return moving || Math.abs(this.liftGoal - this.lift) > 0.0006 || Math.abs(this.scaleGoal - this.scale) > 0.0008 || Math.abs(this.sq) + Math.abs(this.sqv) * 0.02 > 0.0006 || Math.abs(this.vx) + Math.abs(this.vz) > 0.01;
  }
}

// How far A must move so the two rectangles stop overlapping, or null
function apart(A, B) {
  let best = 1e9, bx = 0, bz = 0; const dx = B.x - A.x, dz = B.z - A.z;
  for (const [ax, az] of [[A.c, -A.s], [A.s, A.c], [B.c, -B.s], [B.s, B.c]]) {
    const d = dx * ax + dz * az;
    const ra = A.hw * Math.abs(A.c * ax - A.s * az) + A.hd * Math.abs(A.s * ax + A.c * az), rb = B.hw * Math.abs(B.c * ax - B.s * az) + B.hd * Math.abs(B.s * ax + B.c * az);
    const o = ra + rb - 0.015 - Math.abs(d);
    if (o <= 0) return null;
    if (o < best) { best = o; const s = d > 0 ? -1 : 1; bx = ax * s * o; bz = az * s * o; }
  }
  return [bx, bz];
}

export class Room {
  constructor(scene) {
    this.group = new Group(); scene.add(this.group); this.pieces = []; this.selected = null; this.hover = null;
    this.ray = new Raycaster(); this.ndc = new Vector2(); this.v = new Vector3();
    // The ring under the selected piece, with a knob that turns it
    this.ring = new Group(); this.ring.visible = false; this.group.add(this.ring);
    const mat = new MeshBasicMaterial({ color: "#C44500", transparent: true, depthWrite: false, toneMapped: false });
    this.ringMat = mat; this.ringLine = new Mesh(new RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2), mat); this.ringLine.renderOrder = 4;
    // The handle always draws on top, so it can be reached behind a table
    const cv = document.createElement("canvas"); cv.width = cv.height = 192; const g = cv.getContext("2d"); g.lineCap = g.lineJoin = "round";
    g.fillStyle = "#fff"; g.beginPath(); g.arc(96, 96, 94, 0, 7); g.fill(); g.fillStyle = "#C44500"; g.beginPath(); g.arc(96, 96, 80, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 12;
    g.beginPath(); g.arc(96, 58, 56, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    for (const k of [-1, 1]) { const x = 96 + k * 45.3, y = 91; g.beginPath(); g.moveTo(x - k * 32, y - 1); g.lineTo(x, y); g.lineTo(x + k * 2, y + 32); g.stroke(); }
    const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
    this.knob = new Group(); const disc = new Mesh(new PlaneGeometry(0.36, 0.36).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); disc.renderOrder = 20; this.knob.add(disc);
    this.knobHit = new Mesh(new BoxGeometry(0.5, 0.16, 0.5)); this.knobHit.visible = false; this.knob.add(this.knobHit);
    this.ring.add(this.ringLine, this.knob); this.ringA = 0;
  }
  add(type, { x = 0, z = 0, ry = 0, y, cfg, wall, on } = {}, instant = true) {
    const p = new Piece(type, cfg); this.pieces.push(p); this.group.add(p.root);
    Object.assign(p.goal, { x, z, ry }); if (y != null) p.goal.y = y;
    if (p.def.place === "wall") { p.wall = wall || "back"; this.hang(p, wall === "left" ? z : x, y ?? 1.6); }
    if (on) this.seat(p, on);
    if (instant) p.snap();
    return p;
  }
  remove(p) { this.pieces = this.pieces.filter((q) => q !== p); for (const q of this.pieces) if (q.on?.piece === p) { q.on = null; q.goal.y = 0; this.resolve(q); } if (this.selected === p) this.select(null); if (this.hover === p) this.hover = null; p.leaving = true; p.scaleGoal = 0; this.leaving = (this.leaving || []).concat(p); }
  select(p) { if (this.selected === p) return; this.selected = p; if (p) { p.impulse(0.55); } this.onSelect?.(p); }

  aim(camera, nx, ny) { this.ndc.set(nx, ny); this.ray.setFromCamera(this.ndc, camera); return this.ray; }
  pick() {
    if (this.selected && this.ring.visible && this.knob.visible) { const k = this.ray.intersectObject(this.knobHit, false); if (k.length) return { knob: true, piece: this.selected, point: k[0].point }; }
    const list = []; for (const p of this.pieces) if (!p.leaving && !p.free) list.push(...p.grab.children);
    const hits = this.ray.intersectObjects(list, false);
    if (!hits.length) return null;
    // A rug only wins when nothing stands in the way; small things on top win over their table
    const h = hits.find((q) => q.object.userData.piece.def.place !== "rug") || hits[0];
    return { piece: h.object.userData.piece, point: h.point };
  }
  floorAt(y = 0) { const o = this.ray.ray.origin, d = this.ray.ray.direction; if (Math.abs(d.y) < 1e-4) return null; const t = (y - o.y) / d.y; return t > 0 ? { x: o.x + d.x * t, z: o.z + d.z * t } : null; }
  wallAt() {
    const o = this.ray.ray.origin, d = this.ray.ray.direction, zb = ROOM.z0 + ROOM.t / 2, xl = ROOM.x0 + ROOM.t / 2;
    const tb = (zb - o.z) / d.z, bx = o.x + d.x * tb, by = o.y + d.y * tb;
    if (tb > 0 && bx > xl) return { wall: "back", u: bx, v: by };
    const tl = (xl - o.x) / d.x; return tl > 0 ? { wall: "left", u: o.z + d.z * tl, v: o.y + d.y * tl } : null;
  }

  // ── Placing rules ──
  hang(p, u, v) {
    const w = p.boxes[0].w / 2 + 0.06, h = p.wallH / 2;
    v = clamp(v, h + 0.35, ROOM.h - h - 0.1);
    if (p.wall === "back") { u = clamp(u, IN.x0 + w, IN.x1 - w); }
    else {
      const a = WINDOW.z0 - 0.4 - w, b = WINDOW.z1 + 0.4 + w; if (u > a && u < b) u = b; u = clamp(u, b, IN.z1 - w);
    }
    for (const q of this.pieces) if (q !== p && q.def.place === "wall" && q.wall === p.wall && !q.leaving) { const qu = q.u, need = w + q.boxes[0].w / 2 + 0.05; if (Math.abs(u - qu) < need && Math.abs(v - q.goal.y) < h + q.wallH / 2) { u = qu + (u >= qu ? need : -need); if (p.wall === "back" && (u > IN.x1 - w || u < IN.x0 + w)) u = qu - Math.sign(u - qu) * need; } }
    p.u = u;
    if (p.wall === "back") Object.assign(p.goal, { x: u, y: v, z: ROOM.z0 + ROOM.t / 2 + 0.002, ry: 0 }); else Object.assign(p.goal, { x: ROOM.x0 + ROOM.t / 2 + 0.002, y: v, z: u, ry: Math.PI / 2 });
  }
  // Put a small thing on a table and keep it there when the table moves
  seat(p, table) { const c = Math.cos(table.goal.ry), s = Math.sin(table.goal.ry), dx = p.goal.x - table.goal.x, dz = p.goal.z - table.goal.z; p.on = { piece: table, x: dx * c - dz * s, z: dx * s + dz * c, r: p.goal.ry - table.goal.ry }; p.goal.y = table.top; }
  carry(table) { const c = Math.cos(table.goal.ry), s = Math.sin(table.goal.ry); for (const q of this.pieces) if (q.on?.piece === table) Object.assign(q.goal, { x: table.goal.x + q.on.x * c + q.on.z * s, z: table.goal.z - q.on.x * s + q.on.z * c, ry: table.goal.ry + q.on.r, y: table.top }); }
  tableUnder() {
    let best = null; const o = this.ray.ray.origin, d = this.ray.ray.direction;
    for (const q of this.pieces) { if (!q.top || q.leaving) continue; const t = (q.top - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t, c = Math.cos(q.goal.ry), s = Math.sin(q.goal.ry), dx = x - q.goal.x, dz = z - q.goal.z, lx = dx * c - dz * s, lz = dx * s + dz * c, b = q.boxes[0]; if (Math.abs(lx) < b.w / 2 + 0.06 && Math.abs(lz) < b.d / 2 + 0.06 && (!best || t < best.t)) best = { t, piece: q, x: clamp(lx, -b.w / 2 + 0.16, b.w / 2 - 0.16), z: clamp(lz, -b.d / 2 + 0.14, b.d / 2 - 0.14) }; }
    return best;
  }
  bounds(p) { let sx = 0, sz = 0; for (const r of p.rects()) { const ex = r.hw * Math.abs(r.c) + r.hd * Math.abs(r.s), ez = r.hw * Math.abs(r.s) + r.hd * Math.abs(r.c); sx = Math.max(sx, IN.x0 - (r.x - ex)) || Math.min(sx, IN.x1 - (r.x + ex)); sz = Math.max(sz, IN.z0 - (r.z - ez)) || Math.min(sz, IN.z1 - (r.z + ez)); } p.goal.x += sx; p.goal.z += sz; return Math.abs(sx) + Math.abs(sz); }
  solid(p) { return (p.def.place === "floor" || (p.def.place === "top" && !p.on)) && !p.leaving; }
  hits(p) { if (!this.solid(p)) return null; for (const q of this.pieces) { if (q === p || !this.solid(q) || q.free) continue; for (const a of p.rects()) for (const b of q.rects()) { const m = apart(a, b); if (m) return m; } } return null; }
  // Slide out of walls and other pieces. Returns true when the place works.
  resolve(p) {
    if (p.def.place === "wall") { this.hang(p, p.u, p.goal.y); return true; }
    if (p.on) return true;
    if (p.def.place === "rug") { const w = p.rects()[0], keep = 0.5; p.goal.x = clamp(p.goal.x, IN.x0 + keep, IN.x1 - keep); p.goal.z = clamp(p.goal.z, IN.z0 + keep, IN.z1 - keep); this.bounds(p); return !!w; }
    this.bounds(p);
    if (p.def.place === "ceiling") return true;
    for (let i = 0; i < 10; i++) { const m = this.hits(p); if (!m) return true; p.goal.x += m[0] * 1.01; p.goal.z += m[1] * 1.01; this.bounds(p); }
    return !this.hits(p);
  }
  // Move towards a point, with walls that catch the backs of sofas and sideboards
  moveTo(p, x, z) {
    p.goal.x = x; p.goal.z = z;
    if (p.def.wall && p.type !== "rug") {
      const d = p.boxes[0].d / 2, toBack = z - d - IN.z0, toLeft = x - d - IN.x0;
      if (toBack < 0.3 && toBack <= toLeft) { p.goal.ry = near(p.goal.ry, 0); p.goal.z = IN.z0 + d; } else if (toLeft < 0.3) { p.goal.ry = near(p.goal.ry, Math.PI / 2); p.goal.x = IN.x0 + d; }
    }
    p.ok = this.resolve(p); this.carry(p); return p.ok;
  }
  rotate(p, ry) { if (p.def.place === "wall" || p.def.place === "ceiling") return; if (p.on) { p.on.r += ry - p.goal.ry; p.goal.ry = ry; return; } const was = { ...p.goal }; p.goal.ry = ry; if (!this.resolve(p)) Object.assign(p.goal, was); this.carry(p); }

  // Find somewhere sensible for a piece that was tapped rather than dragged
  findSpot(p) {
    const g = p.goal, ok = () => { const x = g.x, z = g.z; if (this.bounds(p) > 0.02) return false; if (this.hits(p)) return false; g.x = x; g.z = z; return true; };
    if (p.def.place === "wall") { for (const [w, u] of [["back", -0.2], ["back", 1.6], ["back", -1.7], ["left", 1.6], ["back", 0.7], ["back", -1.1]]) { if (!this.pieces.some((q) => q !== p && q.def.place === "wall" && q.wall === w && Math.abs(q.u - u) < 0.85)) { p.wall = w; this.hang(p, u, 1.62); return true; } } p.wall = "back"; this.hang(p, 2, 1.62); return true; }
    if (p.def.place === "rug") { Object.assign(g, { x: 0.1, z: 0.1 }); return true; }
    if (p.def.place === "ceiling") { const t = this.pieces.find((q) => q.type === "coffee"); Object.assign(g, t ? { x: t.goal.x, z: t.goal.z } : { x: 0.2, z: 0.1 }); if (this.pieces.some((q) => q !== p && q.type === "pendant" && Math.hypot(q.goal.x - g.x, q.goal.z - g.z) < 0.6)) g.x += 1; return true; }
    if (p.def.place === "top") for (const t of this.pieces) if (t.top && !t.leaving) for (const off of [0, 0.5, -0.5, 0.25, -0.25]) { if (Math.abs(off) > t.boxes[0].w / 2 - 0.16) continue; if (this.pieces.some((q) => q !== p && q.on?.piece === t && Math.abs(q.on.x - off) < 0.32)) continue; const c = Math.cos(t.goal.ry), s = Math.sin(t.goal.ry); Object.assign(g, { x: t.goal.x + off * c, z: t.goal.z - off * s, ry: t.goal.ry }); this.seat(p, t); return true; }
    const d = p.boxes[0].d / 2;
    if (p.def.wall) { for (let x = 0; x < 2.4; x += 0.3) for (const s of [1, -1]) { Object.assign(g, { x: -0.2 + x * s, z: IN.z0 + d, ry: 0 }); if (ok()) return true; } for (let z = 1.5; z > -1.6; z -= 0.3) { Object.assign(g, { x: IN.x0 + d, z, ry: Math.PI / 2 }); if (ok()) return true; } }
    const c = { armchair: [1.7, 0.1, -1.95], coffee: [0, -0.5, 0], arc: [1.9, -2.15, Math.PI], ficus: [-2.45, -2.0, 0.4], side: [1.4, -2.0, 0] }[p.type] || [0.2, 0.6, 0];
    for (let r = 0; r < 4.2; r += 0.24) for (let a = 0; a < 12; a++) { Object.assign(g, { x: c[0] + Math.cos(a * 0.5236) * r, z: c[1] + Math.sin(a * 0.5236) * r, ry: p.type === "arc" && c[0] + Math.cos(a * 0.5236) * r < 0 ? 0 : c[2] }); if (ok()) return true; if (!r) break; }
    return false;
  }

  update(dt, showRing) {
    let moving = false;
    for (const p of this.pieces) moving = p.update(dt) || moving;
    if (this.leaving) { for (const p of this.leaving) { p.update(dt); moving = true; if (p.scale < 0.006) p.destroy(); } this.leaving = this.leaving.filter((p) => p.root.parent); if (!this.leaving.length) this.leaving = null; }
    const s = this.selected, spin = s && !["wall", "ceiling"].includes(s.def.place), want = s && showRing && spin ? 1 : 0;
    this.ringA += (want - this.ringA) * (1 - Math.exp(-dt * 14)); if (Math.abs(want - this.ringA) > 0.004) moving = true;
    this.ring.visible = this.ringA > 0.01 && !!s;
    if (this.ring.visible) {
      const r = s.def.place === "rug" ? Math.min(s.radius(), 1.5) : s.radius() + 0.1, R = r * (0.92 + 0.08 * this.ringA);
      this.ring.position.set(s.root.position.x, (s.on ? s.on.piece.top : 0) + 0.034, s.root.position.z); this.ring.rotation.y = s.root.rotation.y;
      this.ringLine.scale.set(R, 1, R); this.knob.position.set(0, 0.004, R); this.ringMat.opacity = this.ringA; this.knob.children[0].material.opacity = this.ringA;
      const bad = s.ok === false; this.ringMat.color.set(bad ? "#BE1E3C" : "#C44500");
    }
    return moving;
  }
}
