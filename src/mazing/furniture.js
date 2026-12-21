// furniture.js: twelve pieces visitors can place and configure, and simpler ones that furnish the rest of the house.
// Every piece stands on y = 0 and faces +z. Sizes are real, in metres.
import { Group, Mesh, InstancedMesh, Object3D, Vector3, Matrix4, Color, CylinderGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rbox, cyl, ball, cushion, roundCushion, turned, tub, tube, pebble, slab, leaf, boxUV } from "./geo.js";
import * as M from "./materials.js";

const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
const add = (grp, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); grp.add(m); return m; };

// Merge everything that shares a material, so a sofa is four draw calls instead of twenty
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new Matrix4().copy(group.matrixWorld).invert(), by = new Map(), out = new Group();
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh) { const c = o.clone(); c.castShadow = c.receiveShadow = true; out.add(c); return; }
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new Matrix4().multiplyMatrices(inv, o.matrixWorld));
    (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g);
  });
  for (const [mat, list] of by) {
    const m = new Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat);
    m.castShadow = !mat.userData.noShadow; m.receiveShadow = true;
    out.add(m);
  }
  return out;
}

// ── What can be chosen ──
const COLORS = [
  { id: "cream", label: "Cream", hex: "#ece4d6" }, { id: "sand", label: "Sand", hex: "#c9b092" },
  { id: "clay", label: "Clay", hex: "#b9643d" }, { id: "olive", label: "Olive", hex: "#6b7052" },
  { id: "night", label: "Night", hex: "#262b62" }, { id: "stone", label: "Stone", hex: "#8d8b8f" },
];
const hex = (id) => COLORS.find((c) => c.id === id).hex;
const colour = { id: "color", label: "Colour", kind: "swatch", values: COLORS };
const fabricOpt = { id: "fabric", label: "Fabric", kind: "text", values: [{ id: "boucle", label: "Bouclé" }, { id: "linen", label: "Linen" }, { id: "velvet", label: "Velvet" }, { id: "leather", label: "Leather" }] };
const WOOD = [{ id: "oak", label: "Oak", hex: "#c9a57a" }, { id: "walnut", label: "Walnut", hex: "#7a5238" }, { id: "black", label: "Black", hex: "#2b2a2c" }];
const woodOpt = (label = "Legs") => ({ id: "wood", label, kind: "swatch", values: WOOD });
const METAL = [{ id: "brass", label: "Brass", hex: "#c69a5b" }, { id: "black", label: "Black", hex: "#1f1f24" }, { id: "chrome", label: "Chrome", hex: "#cfd2d8" }];
const metalOpt = (label = "Metal") => ({ id: "metal", label, kind: "swatch", values: METAL });
const TOPS = [{ id: "oak", label: "Oak", hex: "#c9a57a" }, { id: "walnut", label: "Walnut", hex: "#7a5238" }, { id: "travertine", label: "Travertine", hex: "#dccdb4" }, { id: "marble", label: "Marble", hex: "#eeebe6" }];
const topOpt = { id: "top", label: "Material", kind: "swatch", values: TOPS };
const solid = (id) => (id === "travertine" || id === "marble" ? M.stone(id) : M.wood(id));
const SHADES = [{ id: "cream", label: "Cream", hex: "#efe6d6" }, { id: "clay", label: "Clay", hex: "#b9643d" }, { id: "night", label: "Night", hex: "#262b62" }, { id: "olive", label: "Olive", hex: "#6b7052" }];
const shade = (id) => SHADES.find((s) => s.id === id).hex;
const POTS = [{ id: "white", label: "White", hex: "#efeae1" }, { id: "clay", label: "Clay", hex: "#b9643d" }, { id: "night", label: "Night", hex: "#262b62" }];
const pot = (id) => M.ceramic(POTS.find((p) => p.id === id).hex, 0.55);

const tapered = (h, r = 0.022) => new CylinderGeometry(r, r * 0.62, h, 16);

// ── Leaves arranged around stems ──
function foliage(geo, mat, list) {
  const im = new InstancedMesh(geo, mat, list.length), o = new Object3D(), up = new Vector3(0, 1, 0), d = new Vector3();
  list.forEach((l, i) => {
    o.position.set(...l.p); d.set(...l.d).normalize();
    o.quaternion.setFromUnitVectors(up, d); o.rotateY(l.spin); o.scale.setScalar(l.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, new Color().setScalar(l.t ?? 1));
  });
  im.castShadow = im.receiveShadow = true;
  return im;
}

export const CATALOG = {
  sofa: {
    name: "Sofa", side: "left", place: "floor", wall: true,
    options: [
      { id: "size", label: "Modules", kind: "text", values: [{ id: "two", label: "2 seats" }, { id: "three", label: "3 seats" }, { id: "corner", label: "Corner" }] },
      fabricOpt, colour, woodOpt(),
    ],
    defaults: { size: "three", fabric: "boucle", color: "cream", wood: "oak" },
    build(c) {
      const g = new Group(), n = c.size === "two" ? 2 : 3, w = { two: 1.78, three: 2.34, corner: 2.6 }[c.size], D = 0.94, leg = 0.13, arm = 0.21;
      const f = M.fabric(c.fabric, hex(c.color)), wd = M.wood(c.wood), inner = w - arm * 2, sw = inner / n;
      const p1 = M.fabric("linen", c.color === "clay" ? "#ece4d6" : "#b9643d"), p2 = M.fabric("boucle", c.color === "night" ? "#c9b092" : "#2c316b");
      add(g, cushion(w - 0.05, 0.2, D - 0.06, { r: 0.05, puff: 0, side: 0.004 }), f, 0, leg + 0.1, 0);
      for (const s of [-1, 1]) add(g, cushion(arm, 0.5, D, { r: 0.1, puff: 0.012, side: 0.014 }), f, s * (w / 2 - arm / 2), leg + 0.25, 0);
      add(g, cushion(w - 0.06, 0.62, 0.2, { r: 0.095, puff: 0.008, side: 0.012 }), f, 0, leg + 0.31, -(D / 2 - 0.1));
      const ch = c.size === "corner" ? 0.72 : 0;
      for (let i = 0; i < n; i++) {
        const x = -inner / 2 + sw * (i + 0.5), long = ch && i === 0;
        add(g, cushion(sw - 0.006, 0.18, long ? 0.72 + ch : 0.72, { r: 0.06, puff: 0.032, side: 0.008, seg: 16 }), f, x, leg + 0.285, 0.115 + (long ? ch / 2 : 0));
        add(g, cushion(sw - 0.012, 0.42, 0.19, { r: 0.085, puff: 0.014, side: 0.05, seg: 14 }), f, x, leg + 0.55, -0.235, -0.17);
      }
      if (ch) { const x = -inner / 2 + sw / 2; add(g, cushion(sw + 0.02, 0.2, ch + 0.3, { r: 0.05, puff: 0, side: 0.004 }), f, x, leg + 0.1, D / 2 - 0.18 + ch / 2); }
      add(g, cushion(0.46, 0.15, 0.46, { r: 0.05, puff: 0.05, pinch: 0.72 }), p1, -inner / 2 + 0.22, leg + 0.57, -0.06, 1.2, 0.32, 0);
      add(g, cushion(0.4, 0.13, 0.4, { r: 0.05, puff: 0.045, pinch: 0.72 }), p2, inner / 2 - 0.22, leg + 0.55, -0.05, 1.18, -0.4, 0.06);
      const feet = [[-w / 2 + 0.14, D / 2 - 0.12], [w / 2 - 0.14, D / 2 - 0.12], [-w / 2 + 0.14, -D / 2 + 0.12], [w / 2 - 0.14, -D / 2 + 0.12]];
      if (ch) { feet[0] = [-inner / 2 + 0.06, D / 2 + ch - 0.12]; feet.push([-inner / 2 + sw - 0.08, D / 2 + ch - 0.12]); }
      feet.forEach(([x, z]) => add(g, tapered(leg + 0.02), wd, x, leg / 2, z));
      const boxes = [{ x: 0, z: 0, w, d: D }];
      if (ch) boxes.push({ x: -inner / 2 + sw / 2, z: D / 2 + ch / 2, w: sw, d: ch });
      return { group: g, boxes, h: 0.92 };
    },
  },

  armchair: {
    name: "Armchair", side: "left", place: "floor",
    options: [fabricOpt, colour, woodOpt()],
    defaults: { fabric: "velvet", color: "clay", wood: "walnut" },
    build(c) {
      const g = new Group(), f = M.fabric(c.fabric, hex(c.color)), wd = M.wood(c.wood);
      add(g, tub({ rx: 0.335, rz: 0.335, from: 2.62, to: 6.805, thick: 0.145, bottom: 0.17, top: (t) => 0.79 - 0.21 * Math.pow(Math.abs(t), 2.2), lean: 0.05 }), f);
      add(g, roundCushion(0.36, 0.13, 0.05, 0), f, 0, 0.16, 0.02);
      add(g, roundCushion(0.345, 0.19, 0.08, 0.03), f, 0, 0.27, 0.055);
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(g, tapered(0.2, 0.02), wd, x * 0.235, 0.095, z * 0.225, z * 0.16, 0, -x * 0.16);
      return { group: g, boxes: [{ x: 0, z: 0, w: 0.86, d: 0.84 }], h: 0.8, round: true };
    },
  },

  coffee: {
    name: "Coffee table", side: "left", place: "floor",
    options: [topOpt],
    defaults: { top: "travertine" },
    build(c) {
      const g = new Group(), m = solid(c.top);
      add(g, pebble(1.16, 0.74, 0.055, 0.02), m, 0, 0.315, 0);
      for (const [x, z] of [[-0.32, 0.06], [0.24, 0.17], [0.2, -0.17]]) add(g, cyl(0.075, 0.075, 0.33, 36), m, x, 0.165, z);
      return { group: g, boxes: [{ x: 0, z: 0, w: 1.12, d: 0.72 }], h: 0.37, top: 0.37, round: true };
    },
  },

  side: {
    name: "Side table", side: "left", place: "floor",
    options: [topOpt],
    defaults: { top: "oak" },
    build(c) {
      const g = new Group(), m = solid(c.top);
      add(g, turned([[0, 0], [0.17, 0], [0.18, 0.012], [0.18, 0.03], [0.17, 0.045], [0, 0.045]], 48, 0), m);
      const n = 18, flute = cyl(0.018, 0.018, 0.44, 10);
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; add(g, flute, m, Math.cos(a) * 0.088, 0.255, Math.sin(a) * 0.088); }
      add(g, cyl(0.09, 0.09, 0.44, 24), m, 0, 0.255, 0);
      add(g, turned([[0, 0], [0.235, 0], [0.25, 0.01], [0.25, 0.028], [0.24, 0.038], [0, 0.038]], 56, 0), m, 0, 0.472, 0);
      return { group: g, boxes: [{ x: 0, z: 0, w: 0.5, d: 0.5 }], h: 0.51, top: 0.51, round: true };
    },
  },

  sideboard: {
    name: "Sideboard", side: "left", place: "floor", wall: true,
    options: [woodOpt("Wood"), metalOpt("Legs")],
    defaults: { wood: "oak", metal: "black" },
    build(c) {
      const g = new Group(), wd = M.wood(c.wood), mt = M.metal(c.metal), w = 1.7, d = 0.44, y0 = 0.16, h = 0.52;
      add(g, rbox(w, 0.03, d, 0.01), wd, 0, y0 + h - 0.015, 0);
      add(g, rbox(w, 0.03, d, 0.01), wd, 0, y0 + 0.015, 0);
      for (const s of [-1, 1]) add(g, rbox(0.03, h, d, 0.01, "y"), wd, s * (w / 2 - 0.015), y0 + h / 2, 0);
      add(g, rbox(w - 0.05, h - 0.05, d - 0.06, 0.004), wd, 0, y0 + h / 2, -0.02);
      const n = 44, slat = boxUV(cyl(0.0165, 0.0165, h - 0.066, 8).toNonIndexed(), "y");
      for (let i = 0; i < n; i++) { const x = -(w - 0.1) / 2 + ((w - 0.1) / (n - 1)) * i; if (Math.abs(x) > 0.012) add(g, slat, wd, x, y0 + h / 2, d / 2 - 0.04); }
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(g, cyl(0.012, 0.009, y0, 12), mt, x * (w / 2 - 0.13), y0 / 2, z * (d / 2 - 0.08));
      return { group: g, boxes: [{ x: 0, z: 0, w, d }], h: y0 + h, top: y0 + h };
    },
  },

  rug: {
    name: "Rug", side: "left", place: "rug",
    options: [
      { id: "pattern", label: "Pattern", kind: "swatch", values: [{ id: "line", label: "Lines", hex: "#e2d9cb" }, { id: "arch", label: "Arches", hex: "#d58a63" }, { id: "night", label: "Night", hex: "#22265e" }, { id: "clay", label: "Clay", hex: "#b97a58" }] },
      { id: "shape", label: "Shape", kind: "text", values: [{ id: "rect", label: "Rectangle" }, { id: "round", label: "Round" }] },
    ],
    defaults: { pattern: "line", shape: "rect" },
    build(c) {
      const g = new Group(), round = c.shape === "round", w = round ? 2.3 : 2.9, d = round ? 2.3 : 2.04;
      const m = M.rug(c.pattern, round); m.userData.noShadow = true;
      add(g, slab(w, d, 0.022, round ? 9 : 0.09), m);
      return { group: g, boxes: [{ x: 0, z: 0, w, d }], h: 0.022, round, flat: true };
    },
  },

  arc: {
    name: "Arc lamp", side: "right", place: "floor",
    options: [{ id: "shade", label: "Shade", kind: "swatch", values: SHADES }, metalOpt()],
    defaults: { shade: "cream", metal: "brass" },
    build(c) {
      const g = new Group(), mt = M.metal(c.metal), st = M.stone("marble"), sh = M.ceramic(shade(c.shade), 0.5), inn = M.glow("#fff3df"), hx = 0.92, hy = 1.68;
      sh.side = 2;
      add(g, turned([[0, 0], [0.165, 0], [0.175, 0.01], [0.175, 0.055], [0.165, 0.065], [0, 0.065]], 48, 0), st);
      add(g, tube([[0, 0.05, 0], [0, 0.75, 0], [0.02, 1.35, 0], [0.18, 1.8, 0], [0.5, 1.98, 0], [0.8, 1.92, 0], [hx, hy + 0.12, 0]], 0.0125, 64, 12), mt);
      const dome = [[0.03, 0.15], [0.09, 0.142], [0.16, 0.1], [0.2, 0.03], [0.205, 0]];
      add(g, turned(dome, 48, 24), sh, hx, hy, 0);
      add(g, turned(dome.map(([x, y]) => [x * 0.965, y * 0.965 - 0.001]), 40, 20), inn, hx, hy, 0);
      add(g, cyl(0.02, 0.03, 0.05, 20), mt, hx, hy + 0.16, 0);
      const bulb = M.glow("#fff6e6"); add(g, ball(0.045, 18), bulb, hx, hy + 0.05, 0);
      return { group: g, boxes: [{ x: 0, z: 0, w: 0.4, d: 0.4 }], h: 2.0, round: true, light: { x: hx, y: hy - 0.08, z: 0, power: 1 }, lit: [[inn, 1.1], [bulb, 5]], over: [{ x: hx / 2, z: 0, w: hx + 0.4, d: 0.42 }] };
    },
  },

  pendant: {
    name: "Pendant", side: "right", place: "ceiling",
    options: [{ id: "size", label: "Size", kind: "text", values: [{ id: "s", label: "45 cm" }, { id: "l", label: "65 cm" }] }, metalOpt("Fitting")],
    defaults: { size: "l", metal: "brass" },
    build(c) {
      const g = new Group(), R = c.size === "l" ? 0.325 : 0.225, y = 1.72, sh = M.glow("#fbf4e6"), mt = M.metal(c.metal), pts = [];
      const ribs = c.size === "l" ? 15 : 11;
      for (let i = 0; i <= ribs * 6; i++) { const t = i / (ribs * 6), a = -Math.PI / 2 + 0.2 + t * (Math.PI - 0.4), rib = 1 - 0.028 * Math.abs(Math.sin(t * ribs * Math.PI + Math.PI / 2)); pts.push([Math.cos(a) * R * rib, Math.sin(a) * R * 0.86]); }
      add(g, turned(pts, 48, 0), sh, 0, y, 0);
      add(g, cyl(0.05, 0.06, 0.05, 24), mt, 0, y + R * 0.86, 0);
      const cord = M.plain("#d8d2c6", 0.9); add(g, cyl(0.0045, 0.0045, 2.6 - y - R * 0.86, 8), cord, 0, (2.6 + y + R * 0.86) / 2, 0);
      add(g, cyl(0.055, 0.055, 0.022, 24), mt, 0, 2.59, 0);
      return { group: g, boxes: [{ x: 0, z: 0, w: R * 2, d: R * 2 }], h: 2.6, round: true, light: { x: 0, y: y - 0.05, z: 0, power: 1.25 }, lit: [[sh, 0.95]], low: y - R };
    },
  },

  mushroom: {
    name: "Table lamp", side: "right", place: "top",
    options: [{ id: "shade", label: "Glass", kind: "swatch", values: SHADES }],
    defaults: { shade: "clay" },
    build(c) {
      const g = new Group(), col = new Color(shade(c.shade)), sh = M.glow(col), base = M.ceramic(shade(c.shade), 0.3);
      sh.roughness = 0.25; sh.emissive.set(col.clone().lerp(new Color("#ffb870"), 0.55));
      add(g, turned([[0, 0], [0.085, 0], [0.095, 0.012], [0.08, 0.05], [0.045, 0.12], [0.04, 0.2], [0.05, 0.25]], 40, 40), base);
      add(g, turned([[0.05, 0.235], [0.13, 0.225], [0.172, 0.245], [0.165, 0.3], [0.12, 0.355], [0.05, 0.38], [0, 0.383]], 48, 48), sh);
      return { group: g, boxes: [{ x: 0, z: 0, w: 0.3, d: 0.3 }], h: 0.385, round: true, light: { x: 0, y: 0.3, z: 0, power: 0.5 }, lit: [[sh, 0.9]] };
    },
  },

  ficus: {
    name: "Rubber fig", side: "right", place: "floor",
    options: [{ id: "pot", label: "Pot", kind: "swatch", values: POTS }, { id: "size", label: "Height", kind: "text", values: [{ id: "m", label: "1.3 m" }, { id: "l", label: "1.7 m" }] }],
    defaults: { pot: "white", size: "l" },
    build(c) {
      const g = new Group(), r = M.rng(19), k = c.size === "l" ? 1 : 0.76, bark = M.plain("#6b5340", 0.9), gr = M.leafy("#4c7a45", "#274d30"), leaves = [];
      add(g, turned([[0, 0], [0.13, 0], [0.145, 0.01], [0.165, 0.12], [0.19, 0.3], [0.195, 0.345], [0.182, 0.35], [0.175, 0.31], [0, 0.31]], 48, 0), pot(c.pot));
      add(g, cyl(0.176, 0.176, 0.012, 32), M.plain("#3d2f25", 1), 0, 0.312, 0);
      const stems = [[0.03, 0.01, 0.1, 0.06, 1.28], [-0.05, 0.03, -0.17, 0.08, 1.02], [0.02, -0.05, 0.05, -0.2, 0.84]];
      stems.forEach(([x0, z0, x1, z1, h], s) => {
        const H = h * k, P = (t) => [x0 + (x1 - x0) * t * t + Math.sin(t * 5 + s) * 0.018, 0.3 + H * t, z0 + (z1 - z0) * t * t];
        add(g, tube([0, 0.25, 0.5, 0.75, 1].map(P), 0.0105 - s * 0.0015, 24, 8), bark);
        const n = Math.round(24 * h * (0.75 + k * 0.25));
        for (let i = 0; i < n; i++) {
          const t = 0.24 + 0.76 * (i / (n - 1)), a = i * 2.4 + s * 1.3 + r() * 0.5, up = 0.35 + t * t * 1.25 + r() * 0.25;
          leaves.push({ p: P(Math.min(1, t)), d: [Math.cos(a), up, Math.sin(a)], spin: a + r() * 0.6, s: (0.78 + r() * 0.42) * (1.1 - 0.35 * t) * (0.7 + 0.3 * k), t: 0.75 + r() * 0.45 });
        }
      });
      g.add(foliage(leaf(0.3, 0.155, { bend: 0.75, fold: 0.16, wave: 0.006, blunt: 0.72 }), gr, leaves));
      return { group: g, boxes: [{ x: 0, z: 0, w: 0.5, d: 0.5 }], h: 0.3 + 1.42 * k, round: true };
    },
  },

  snake: {
    name: "Snake plant", side: "right", place: "top",
    options: [{ id: "pot", label: "Pot", kind: "swatch", values: POTS }],
    defaults: { pot: "night" },
    build(c) {
      const g = new Group(), r = M.rng(5), gr = M.leafy("#7f9b5a", "#3a5f3f"), leaves = [];
      add(g, turned([[0, 0], [0.075, 0], [0.085, 0.01], [0.1, 0.09], [0.1, 0.15], [0.092, 0.155], [0.088, 0.13], [0, 0.13]], 40, 0), pot(c.pot));
      add(g, cyl(0.088, 0.088, 0.01, 24), M.plain("#3d2f25", 1), 0, 0.132, 0);
      for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 0.012 + (i / 13) * 0.05; leaves.push({ p: [Math.cos(a) * q, 0.12, Math.sin(a) * q], d: [Math.cos(a) * (0.05 + i * 0.022), 1, Math.sin(a) * (0.05 + i * 0.022)], spin: a + r(), s: 1.08 - i * 0.045 + r() * 0.12, t: 0.8 + r() * 0.35 }); }
      g.add(foliage(leaf(0.4, 0.05, { bend: 0.1, fold: 0.3, wave: 0.004, blunt: 0.5, segL: 10 }), gr, leaves));
      return { group: g, boxes: [{ x: 0, z: 0, w: 0.24, d: 0.24 }], h: 0.56, round: true };
    },
  },

  picture: {
    name: "Wall art", side: "right", place: "wall",
    options: [{ id: "art", label: "Print", kind: "swatch", values: [{ id: "sun", label: "Sun", hex: "#c44500" }, { id: "arch", label: "Arch", hex: "#101777" }, { id: "line", label: "Line", hex: "#efe7da" }] }, woodOpt("Frame")],
    defaults: { art: "sun", wood: "oak" },
    build(c) {
      const g = new Group(), wd = M.wood(c.wood), w = 0.78, h = 1.0, t = 0.028, d = 0.035;
      add(g, rbox(w, t, d, 0.006), wd, 0, h / 2 - t / 2, d / 2); add(g, rbox(w, t, d, 0.006), wd, 0, -h / 2 + t / 2, d / 2);
      for (const s of [-1, 1]) add(g, rbox(t, h, d, 0.006, "y"), wd, s * (w / 2 - t / 2), 0, d / 2);
      const mat = M.plain("#faf7f1", 0.95), pic = M.art(c.art), plate = rbox(w - 0.04, h - 0.04, 0.012, 0.001); add(g, plate, mat, 0, 0, 0.008);
      const face = rbox(w - 0.2, h - 0.22, 0.002, 0.0005), p = face.attributes.position, uv = face.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (w - 0.2) + 0.5, p.getY(i) / (h - 0.22) + 0.5);
      add(g, face, pic, 0, 0, 0.0155);
      return { group: g, boxes: [{ x: 0, z: 0, w, d: 0.05 }], h, wallH: h };
    },
  },
};

// ── Furniture for the other rooms. It only shows in the dollhouse, so it stays simple ──
const leg4 = (g, m, w, d, h, r = 0.02) => { for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(g, tapered(h, r), m, x * w / 2, h / 2, z * d / 2); };
export const PROPS = {
  bed() {
    const g = new Group(), f = M.fabric("linen", "#c9b092"), sheet = M.fabric("linen", "#f4efe6"), quilt = M.fabric("boucle", "#ece4d6"), th = M.fabric("velvet", "#b9643d"), wd = M.wood("oak");
    add(g, cushion(1.9, 0.26, 2.1, { r: 0.05, puff: 0 }), f, 0, 0.24, 0); add(g, cushion(2.0, 0.95, 0.16, { r: 0.075, puff: 0.01 }), f, 0, 0.55, -1.08);
    add(g, cushion(1.78, 0.24, 2.0, { r: 0.08, puff: 0.02 }), sheet, 0, 0.45, 0.02); add(g, cushion(1.96, 0.13, 1.4, { r: 0.06, puff: 0.03 }), quilt, 0, 0.55, 0.36);
    add(g, cushion(1.98, 0.06, 0.55, { r: 0.028, puff: 0.012 }), th, 0, 0.635, 0.72);
    for (const s of [-1, 1]) { add(g, cushion(0.74, 0.2, 0.46, { r: 0.07, puff: 0.05, pinch: 0.4 }), sheet, s * 0.44, 0.68, -0.72, 0.5); }
    leg4(g, wd, 1.6, 1.8, 0.12, 0.03); return g;
  },
  nightstand() { const g = new Group(), wd = M.wood("oak"); add(g, rbox(0.48, 0.36, 0.4, 0.012), wd, 0, 0.3, 0); add(g, rbox(0.44, 0.15, 0.01, 0.004), M.wood("white"), 0, 0.38, 0.2); add(g, rbox(0.44, 0.15, 0.01, 0.004), M.wood("white"), 0, 0.22, 0.2); leg4(g, wd, 0.38, 0.3, 0.13, 0.014); return g; },
  wardrobe(w = 1.8) { const g = new Group(), a = M.wood("white"), b = M.metal("brass"); add(g, rbox(w, 1.18, 0.6, 0.01, "y"), a, 0, 0.59, 0); const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) { const dw = w / n; add(g, rbox(dw - 0.012, 1.14, 0.02, 0.006, "y"), a, -w / 2 + dw * (i + 0.5), 0.59, 0.305); add(g, cyl(0.007, 0.007, 0.24, 8), b, -w / 2 + dw * (i + (i % 2 ? 0.1 : 0.9)), 0.8, 0.33); } return g; },
  kitchen(w = 4) {
    const g = new Group(), front = M.ceramic("#3b4170", 0.6), top = M.stone("marble"), b = M.metal("brass"), steel = M.metal("chrome");
    add(g, rbox(w, 0.84, 0.6, 0.006), front, 0, 0.47, 0); add(g, rbox(w + 0.02, 0.035, 0.64, 0.008), top, 0, 0.905, 0.01); add(g, rbox(w - 0.05, 0.08, 0.5, 0.002), M.plain("#1c1e33"), 0, 0.04, 0);
    const n = Math.round(w / 0.6); for (let i = 0; i < n; i++) { const dw = w / n, x = -w / 2 + dw * (i + 0.5); add(g, rbox(dw - 0.01, 0.8, 0.018, 0.005), front, x, 0.485, 0.305); add(g, rbox(0.2, 0.012, 0.014, 0.005), b, x, 0.82, 0.325); }
    add(g, rbox(0.6, 0.012, 0.42, 0.005), M.plain("#15151a", 0.2), w * 0.22, 0.926, 0); for (const [x, z] of [[-0.13, -0.09], [0.13, -0.09], [-0.13, 0.1], [0.13, 0.1]]) add(g, cyl(0.075, 0.075, 0.004, 24), M.plain("#33333c", 0.4), w * 0.22 + x, 0.934, z);
    add(g, rbox(0.5, 0.02, 0.36, 0.02), steel, -w * 0.2, 0.918, 0.02); add(g, tube([[0, 0, 0], [0, 0.24, 0], [0, 0.31, 0.06], [0, 0.27, 0.15]], 0.011, 24, 10), b, -w * 0.2, 0.92, -0.2);
    return g;
  },
  island() { const g = new Group(), wd = M.wood("oak"), top = M.stone("marble"); add(g, rbox(1.9, 0.86, 0.8, 0.012, "y"), wd, 0, 0.45, 0); add(g, rbox(2.05, 0.04, 0.96, 0.012), top, 0, 0.9, 0); add(g, turned([[0, 0], [0.09, 0], [0.16, 0.05], [0.18, 0.09], [0.172, 0.09], [0.15, 0.055], [0, 0.02]], 32, 0), M.ceramic("#b9643d"), 0.5, 0.92, 0.05); return g; },
  stool() { const g = new Group(); add(g, roundCushion(0.18, 0.07, 0.03, 0.01), M.fabric("leather", "#b98a5e"), 0, 0.62, 0); const wd = M.wood("oak"); for (let i = 0; i < 4; i++) { const a = 0.785 + i * 1.5708; add(g, tapered(0.63, 0.016), wd, Math.cos(a) * 0.15, 0.31, Math.sin(a) * 0.15, -Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09); } return g; },
  dining() { const g = new Group(), wd = M.wood("oak"); add(g, pebble(2.1, 1.0, 0.045, 0.016), wd, 0, 0.7, 0); for (const s of [-1, 1]) add(g, cyl(0.13, 0.19, 0.7, 36), wd, s * 0.6, 0.35, 0); add(g, turned([[0, 0], [0.06, 0], [0.085, 0.06], [0.05, 0.16], [0.035, 0.22], [0.045, 0.24]], 28, 30), M.ceramic("#ece4d6"), 0.1, 0.745, 0); return g; },
  chair(col = "#6b7052") { const g = new Group(), wd = M.wood("oak"), f = M.fabric("linen", col); add(g, cushion(0.46, 0.07, 0.44, { r: 0.03, puff: 0.018 }), f, 0, 0.45, 0); add(g, tub({ rx: 0.23, rz: 0.21, from: 3.45, to: 5.98, thick: 0.035, bottom: 0.6, top: () => 0.8, lean: 0.05, seg: 24 }), wd); for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(g, tapered(z < 0 ? 0.72 : 0.44, 0.018), wd, x * 0.19, z < 0 ? 0.36 : 0.22, z * 0.18, z < 0 ? -0.06 : 0.05, 0, -x * 0.05); return g; },
  tub() { const g = new Group(), w = M.ceramic("#f7f5f0", 0.2), n = 40, rings = []; const b = turned([[0.0, 0], [0.8, 0], [0.86, 0.05], [0.92, 0.3], [0.96, 0.56], [0.94, 0.58], [0.9, 0.55], [0.84, 0.2], [0.74, 0.12], [0, 0.12]], 64, 0); b.scale(0.9, 1, 0.44); add(g, b, w); const water = cyl(0.8, 0.8, 0.01, 48); water.scale(0.88, 1, 0.42); add(g, water, M.plain("#cfe0e4", 0.05), 0, 0.4, 0); return g; },
  vanity() { const g = new Group(), wd = M.wood("walnut"), top = M.stone("marble"); add(g, rbox(1.2, 0.42, 0.46, 0.01), wd, 0, 0.55, 0); add(g, rbox(1.24, 0.03, 0.5, 0.008), top, 0, 0.775, 0); add(g, turned([[0, 0], [0.12, 0], [0.19, 0.06], [0.2, 0.11], [0.19, 0.11], [0.17, 0.06], [0, 0.03]], 40, 0), M.ceramic("#f7f5f0", 0.2), 0, 0.79, 0.02); return g; },
  toilet() { const g = new Group(), w = M.ceramic("#f7f5f0", 0.2); const b = turned([[0, 0], [0.13, 0], [0.14, 0.1], [0.19, 0.33], [0.2, 0.4], [0, 0.42]], 36, 0); b.scale(1, 1, 1.3); add(g, b, w, 0, 0, 0.08); add(g, rbox(0.4, 0.5, 0.17, 0.03), w, 0, 0.55, -0.24); return g; },
  desk() { const g = new Group(), wd = M.wood("walnut"), bl = M.metal("black"); add(g, rbox(1.4, 0.035, 0.66, 0.01), wd, 0, 0.73, 0); leg4(g, bl, 1.26, 0.52, 0.72, 0.016); add(g, rbox(0.6, 0.36, 0.015, 0.008), M.plain("#14151f", 0.25), 0, 1.0, -0.16); add(g, cyl(0.02, 0.02, 0.1, 12), bl, 0, 0.79, -0.17); add(g, cyl(0.1, 0.1, 0.01, 24), bl, 0, 0.752, -0.17); return g; },
  shelf() { const g = new Group(), wd = M.wood("oak"), r = M.rng(4), cols = ["#b9643d", "#22265e", "#ece4d6", "#6b7052", "#c9b092"].map((c) => M.plain(c)); for (let i = 0; i < 4; i++) add(g, rbox(1.3, 0.025, 0.3, 0.005), wd, 0, 0.05 + i * 0.37, 0); for (const s of [-1, 1]) add(g, rbox(0.025, 1.18, 0.3, 0.005, "y"), wd, s * 0.64, 0.6, 0); for (let i = 0; i < 3; i++) { let x = -0.58; while (x < 0.5) { const t = 0.025 + r() * 0.03, h = 0.18 + r() * 0.1; if (r() > 0.18) add(g, rbox(t, h, 0.2, 0.003), cols[Math.floor(r() * 5)], x, 0.063 + i * 0.37 + h / 2, 0); x += t + 0.004 + (r() > 0.85 ? 0.15 : 0); } } return g; },
};
