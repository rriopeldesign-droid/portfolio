// materials.js: fabrics, woods, stone and metal, all painted into canvases when the page loads.
import {
  CanvasTexture, RepeatWrapping, SRGBColorSpace, NoColorSpace, MeshPhysicalMaterial, MeshStandardMaterial,
  MeshBasicMaterial, Color, DoubleSide,
} from "three";

// ── Seeded random, so the same wood grows on every visit ──
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const make = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; };
let aniso = 4;
export const setAnisotropy = (n) => { aniso = n; };
const texture = (canvas, metres, color = true) => {
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = aniso;
  if (metres) t.repeat.set(1 / (metres[0] ?? metres), 1 / (metres[1] ?? metres));
  return t;
};
const memo = new Map();
const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };

// Draw something and its wrapped copies, so the texture tiles
const wrap = (S, x, y, r, draw) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) draw(x + ox, y + oy); };

// Turn a height canvas into a tangent-space normal map
function normals(canvas, strength) {
  const S = canvas.width, H = canvas.height, src = canvas.getContext("2d").getImageData(0, 0, S, H).data;
  const [out, ctx] = make(S, H), img = ctx.createImageData(S, H), d = img.data;
  const at = (x, y) => src[(((y + H) % H) * S + ((x + S) % S)) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = 1 / Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    d[i] = (-dx * l * 0.5 + 0.5) * 255; d[i + 1] = (dy * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

// ── Fabrics ──
const HEIGHT = {
  boucle(S) {
    const [c, g] = make(S), r = rng(11);
    g.fillStyle = "#3a3a3a"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const x = r() * S, y = r() * S, R = 5 + r() * 9, a0 = r() * 7, v = Math.round(90 + (i / 2600) * 130 + r() * 30);
      wrap(S, x, y, R + 4, (px, py) => {
        g.strokeStyle = `rgba(0,0,0,.35)`; g.lineWidth = 6; g.beginPath(); g.arc(px, py + 1.5, R, a0, a0 + 4.4); g.stroke();
        g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 4; g.beginPath(); g.arc(px, py, R, a0, a0 + 4.4); g.stroke();
      });
    }
    return c;
  },
  linen(S) {
    const [c, g] = make(S), r = rng(5), n = 64, s = S / n;
    g.fillStyle = "#555"; g.fillRect(0, 0, S, S);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const over = (x + y) % 2, v = 130 + r() * 70;
      const gr = over ? g.createLinearGradient(x * s, 0, (x + 1) * s, 0) : g.createLinearGradient(0, y * s, 0, (y + 1) * s);
      gr.addColorStop(0, "#333"); gr.addColorStop(0.5, `rgb(${v | 0},${v | 0},${v | 0})`); gr.addColorStop(1, "#333");
      g.fillStyle = gr;
      if (over) g.fillRect(x * s + 0.5, y * s - s * 0.2, s - 1, s * 1.4); else g.fillRect(x * s - s * 0.2, y * s + 0.5, s * 1.4, s - 1);
    }
    return c;
  },
  velvet(S) {
    const [c, g] = make(S), r = rng(23), img = g.createImageData(S, S);
    for (let i = 0; i < S * S; i++) { const v = 110 + r() * 40; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
    return c;
  },
  leather(S) {
    const [c, g] = make(S), r = rng(31);
    g.fillStyle = "#4a4a4a"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const x = r() * S, y = r() * S, R = 3 + r() * 5.5;
      wrap(S, x, y, R, (px, py) => { const gr = g.createRadialGradient(px - R * 0.2, py - R * 0.2, 0, px, py, R); gr.addColorStop(0, "rgba(190,190,190,.85)"); gr.addColorStop(0.75, "rgba(150,150,150,.6)"); gr.addColorStop(1, "rgba(60,60,60,0)"); g.fillStyle = gr; g.beginPath(); g.arc(px, py, R, 0, 7); g.fill(); });
    }
    return c;
  },
};
const FABRIC = {
  boucle: { metres: 0.42, bump: 3.2, n: 1.0, rough: 1, sheen: 0.55, sheenRough: 0.8, tint: 0.35 },
  linen: { metres: 0.16, bump: 1.8, n: 0.7, rough: 0.95, sheen: 0.25, sheenRough: 0.7, tint: 0.2 },
  velvet: { metres: 0.2, bump: 0.9, n: 0.5, rough: 0.95, sheen: 0.62, sheenRough: 0.42, tint: 0 },
  leather: { metres: 0.3, bump: 1.5, n: 0.5, rough: 0.46, sheen: 0, sheenRough: 1, tint: 0.12 },
};
// The height map doubles as a faint light and dark variation in the colour
const fabricMaps = (kind) => once("f-" + kind, () => {
  const f = FABRIC[kind], h = HEIGHT[kind](512);
  const [c, g] = make(512); g.fillStyle = "#fff"; g.fillRect(0, 0, 512, 512);
  g.globalAlpha = f.tint; g.globalCompositeOperation = "multiply"; g.drawImage(h, 0, 0);
  return { map: f.tint ? texture(c, f.metres) : null, normalMap: texture(normals(h, f.bump), f.metres, false) };
});
export function fabric(kind, color) {
  const f = FABRIC[kind], maps = fabricMaps(kind), col = new Color(color);
  const m = new MeshPhysicalMaterial({ color: col, roughness: f.rough, normalMap: maps.normalMap });
  if (maps.map) { m.map = maps.map; m.color.multiplyScalar(1 + f.tint * 0.75); }
  m.normalScale.set(f.n, f.n);
  m.specularIntensity = kind === "leather" ? 0.8 : 0.22;
  if (f.sheen) { m.sheen = f.sheen; m.sheenRoughness = f.sheenRough; m.sheenColor = col.clone().lerp(new Color(0xffffff), kind === "velvet" ? 0.35 : 0.5); }
  return m;
}

// ── Wood: long wandering fibres, a few cathedral arches, small pores ──
const WOODS = {
  oak: { base: "#c9a57a", dark: "#8f6a42", light: "#dfc19a", rough: 0.62 },
  walnut: { base: "#7a5238", dark: "#472b1b", light: "#9a7050", rough: 0.55 },
  black: { base: "#2b2a2c", dark: "#151416", light: "#434146", rough: 0.6 },
  white: { base: "#e9e3d8", dark: "#cfc6b6", light: "#f6f2ea", rough: 0.6 },
};
function grain(g, W, H, k, r, { lines = 90, arch = true } = {}) {
  g.fillStyle = k.base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < lines; i++) {
    const y0 = r() * H, amp = 3 + r() * 9, f = 1 + Math.floor(r() * 2), ph = r() * 7;
    g.strokeStyle = r() > 0.42 ? k.dark : k.light; g.globalAlpha = 0.05 + r() * 0.16; g.lineWidth = 0.6 + r() * 2.6;
    for (const oy of [-H, 0, H]) { g.beginPath(); for (let x = 0; x <= W; x += 16) { const y = y0 + oy + Math.sin((x / W) * Math.PI * 2 * f + ph) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  }
  if (arch) for (let a = 0; a < 2; a++) {
    const cx = (0.25 + a * 0.5) * W, cy = (0.3 + r() * 0.4) * H;
    for (let i = 1; i < 9; i++) { g.strokeStyle = k.dark; g.globalAlpha = 0.09; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, cy, i * W * 0.024, i * H * 0.034, 0, 0, 7); g.stroke(); }
  }
  g.globalAlpha = 0.22; g.fillStyle = k.dark;
  for (let i = 0; i < 700; i++) g.fillRect(r() * W, r() * H, 4 + r() * 16, 0.8);
  g.globalAlpha = 1;
}
export const wood = (kind) => {
  const k = WOODS[kind];
  const map = once("w-" + kind, () => { const [c, g] = make(1024, 512); grain(g, 1024, 512, k, rng(kind.length * 97)); return texture(c, [1.5, 0.6]); });
  return new MeshStandardMaterial({ map, roughness: k.rough });
};

// ── Floors ──
// Herringbone: on a grid, cell (x, y) belongs to a lying plank when (x - y) mod 2n < n, otherwise to a standing one
const herringbone = (kind) => once("h-" + kind, () => {
  const k = WOODS[kind], n = 5, cells = 30, S = 2048, s = S / cells, r = rng(77), [c, g] = make(S);
  const planks = [];
  for (let i = 0; i < 10; i++) { const [pc, pg] = make(Math.ceil(s * n), Math.ceil(s)); grain(pg, pc.width, pc.height, k, rng(300 + i), { lines: 26, arch: false }); planks.push(pc); }
  const lay = (x, y, len, across, vert) => {
    g.save(); g.translate(x, y); if (vert) { g.translate(across, 0); g.rotate(Math.PI / 2); }
    g.drawImage(planks[Math.floor(r() * 10)], 0, 0, len, across);
    const v = r(); g.fillStyle = v > 0.5 ? `rgba(255,240,214,${(v - 0.5) * 0.26})` : `rgba(66,38,14,${(0.5 - v) * 0.34})`; g.fillRect(0, 0, len, across);
    g.fillStyle = "rgba(255,246,228,.14)"; g.fillRect(1.5, 1.5, len - 3, 1.4);
    g.strokeStyle = "rgba(52,30,12,.42)"; g.lineWidth = 1.6; g.strokeRect(0.5, 0.5, len - 1, across - 1);
    g.restore();
  };
  for (let y = -n; y < cells; y++) for (let x = -n; x < cells; x++) {
    const d = (((x - y) % (2 * n)) + 2 * n) % (2 * n);
    if (d === 0) lay(x * s, y * s, n * s, s, false);
    if (d === 2 * n - 1) lay(x * s, y * s, n * s, s, true);
  }
  const t = texture(c, cells * 0.085); t.rotation = Math.PI / 4;
  return t;
});
const tiles = (kind) => once("t-" + kind, () => {
  const S = 1024, [c, g] = make(S), r = rng(9), n = 4, s = S / n;
  g.fillStyle = "#cfc8bb"; g.fillRect(0, 0, S, S);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = r() * 10; g.fillStyle = `rgb(${232 - v},${226 - v},${216 - v})`; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    g.globalAlpha = 0.05; g.fillStyle = "#6b5f4d";
    for (let i = 0; i < 160; i++) g.fillRect(x * s + r() * s, y * s + r() * s, 1 + r() * 14, 1 + r() * 2);
    g.globalAlpha = 1;
  }
  return texture(c, 2.4);
});
export const FLOORS = {
  oak: () => new MeshStandardMaterial({ map: herringbone("oak"), roughness: 0.58 }),
  walnut: () => new MeshStandardMaterial({ map: herringbone("walnut"), roughness: 0.52 }),
  stone: () => new MeshStandardMaterial({ map: tiles("stone"), roughness: 0.42 }),
};

// ── Stone ──
const STONES = { travertine: ["#dccdb4", "#b89f7c", "#efe5d3"], marble: ["#e2ded8", "#a9a4a0", "#ffffff"], terrazzo: ["#e8e2d8", "#b5653b", "#2a2c55"] };
export const stone = (kind) => {
  const map = once("s-" + kind, () => {
    const [base, dark, light] = STONES[kind], S = 1024, [c, g] = make(S), r = rng(41);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    if (kind === "travertine") {
      for (let i = 0; i < 90; i++) { const y0 = r() * S, a = 6 + r() * 18, ph = r() * 7; g.strokeStyle = r() > 0.5 ? dark : light; g.globalAlpha = 0.06 + r() * 0.12; g.lineWidth = 2 + r() * 16; for (const o of [-S, 0, S]) { g.beginPath(); for (let x = 0; x <= S; x += 24) { const y = y0 + o + Math.sin((x / S) * 6.283 * 2 + ph) * a; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
      g.fillStyle = "#8b7354"; for (let i = 0; i < 420; i++) { g.globalAlpha = 0.18 + r() * 0.3; const x = r() * S, y = r() * S; g.beginPath(); g.ellipse(x, y, 2 + r() * 12, 1 + r() * 2.4, 0, 0, 7); g.fill(); }
    } else if (kind === "marble") {
      for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S, a = 0.6 + r() * 0.5; g.strokeStyle = dark; g.globalAlpha = 0.12 + r() * 0.3; g.lineWidth = 0.6 + r() * 3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 40; j++) { a += (r() - 0.5) * 0.5; x += Math.cos(a) * 20; y += Math.sin(a) * 20; g.lineTo(x, y); } g.stroke(); }
    }
    g.globalAlpha = 1;
    return texture(c, 1.1);
  });
  return new MeshStandardMaterial({ map, roughness: kind === "marble" ? 0.22 : 0.5 });
};

// ── Plain finishes ──
const METALS = { brass: [0xc69a5b, 0.28], black: [0x1b1b20, 0.45], chrome: [0xd9dbe0, 0.14], white: [0xf1ede6, 0.5] };
export const metal = (kind) => new MeshStandardMaterial({ color: METALS[kind][0], roughness: METALS[kind][1], metalness: kind === "white" ? 0 : kind === "black" ? 0.4 : 1 });
export const ceramic = (color, rough = 0.42) => new MeshStandardMaterial({ color, roughness: rough });
export const paint = (color) => new MeshStandardMaterial({ color, roughness: 0.96 });
export const plain = (color, rough = 0.8) => new MeshStandardMaterial({ color, roughness: rough });
export const glow = (color, intensity = 0) => new MeshStandardMaterial({ color, roughness: 0.7, emissive: 0xffc88a, emissiveIntensity: intensity, side: DoubleSide });
export const sheer = (color) => { const m = fabric("linen", color); m.side = DoubleSide; m.transparent = true; m.opacity = 0.86; return m; };
export const basic = (color, extra = {}) => new MeshBasicMaterial({ color, ...extra });
export const leafy = (light, dark) => {
  const map = once("leaf" + light + dark, () => {
    const [c, g] = make(128, 256), r = rng(3), gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, dark); gr.addColorStop(0.5, light); gr.addColorStop(1, dark);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
    g.strokeStyle = "rgba(235,245,210,.5)"; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 256); g.stroke();
    g.lineWidth = 1.1; g.globalAlpha = 0.45;
    for (let y = 8; y < 256; y += 20) { g.beginPath(); g.moveTo(64, y + 18); g.quadraticCurveTo(28, y + 6 + r() * 4, 2, y - 14); g.moveTo(64, y + 18); g.quadraticCurveTo(100, y + 6 + r() * 4, 126, y - 14); g.stroke(); }
    return texture(c, null);
  });
  return new MeshPhysicalMaterial({ map, roughness: 0.48, side: DoubleSide, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new Color(0xcfe3b0) });
};

// ── Things with a picture on them ──
export const RUGS = {
  arch: ["#ece3d4", "#c86d43", "#22265e"], line: ["#e9e2d6", "#b9a88f", "#8d7a62"], night: ["#22265e", "#d6d5ea", "#c86d43"], clay: ["#c98f6d", "#f0e4d3", "#8a4b2f"],
};
export const rug = (kind, round) => {
  const map = once(`rug-${kind}-${round}`, () => {
    const [bg, a, b] = RUGS[kind], W = 1024, H = round ? 1024 : 720, [c, g] = make(W, H), r = rng(8);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.lineCap = "round";
    // The pattern stops at the border, so the woven edge stays plain
    g.save(); g.beginPath(); if (round) g.arc(W / 2, H / 2, W / 2 - 26, 0, 7); else g.rect(24, 24, W - 48, H - 48); g.clip();
    if (kind === "line") {
      g.strokeStyle = a; g.lineWidth = 5; for (let i = 0; i < 16; i++) { g.globalAlpha = 0.75; g.beginPath(); for (let x = -20; x <= W + 20; x += 20) { const y = (i + 0.5) * (H / 16) + Math.sin(x * 0.011 + i * 0.5) * 16; x > -20 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.globalAlpha = 1;
    } else {
      const arcs = (x, y, R, col, n = 5) => { g.strokeStyle = col; g.lineWidth = R / (n * 2); for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x, y, R * (1 - i / n) - g.lineWidth / 2, 0, 7); g.stroke(); } };
      arcs(W * 0.24, H * 1.0, H * 0.62, a); arcs(W * 0.8, H * 0.04, H * 0.56, b); arcs(W * 0.62, H * 0.72, H * 0.2, a, 3);
    }
    g.restore();
    g.strokeStyle = b; g.globalAlpha = 0.5; g.lineWidth = 7; if (round) { g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 26, 0, 7); g.stroke(); } else g.strokeRect(24, 24, W - 48, H - 48);
    // Wool pile
    g.globalAlpha = 0.07; for (let i = 0; i < 26000; i++) { g.fillStyle = r() > 0.5 ? "#000" : "#fff"; g.fillRect(r() * W, r() * H, 1 + r() * 2, 2 + r() * 5); }
    g.globalAlpha = 1;
    return texture(c, null);
  });
  const m = fabric("boucle", "#ffffff"); m.color.set(0xffffff); m.map = map; m.normalMap = once("rugn-" + round, () => { const t = m.normalMap.clone(); t.repeat.set(9, round ? 9 : 6.4); t.needsUpdate = true; return t; }); m.sheen = 0.2;
  return m;
};
export const ARTS = {
  sun: (g, W, H) => { g.fillStyle = "#f3eadc"; g.fillRect(0, 0, W, H); g.fillStyle = "#c44500"; g.beginPath(); g.arc(W * 0.5, H * 0.38, W * 0.24, 0, 7); g.fill(); [["#22265e", 0.62], ["#4d5296", 0.7], ["#d6d5ea", 0.79]].forEach(([c, y], i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * (y + 0.05)); g.bezierCurveTo(W * 0.3, H * (y - 0.09 + i * 0.05), W * 0.6, H * (y + 0.12 - i * 0.03), W, H * (y - 0.02)); g.lineTo(W, H); g.fill(); }); },
  arch: (g, W, H) => { g.fillStyle = "#101777"; g.fillRect(0, 0, W, H); ["#f3eadc", "#e8a27a", "#c44500", "#030134"].forEach((c, i) => { const R = W * (0.36 - i * 0.085); g.fillStyle = c; g.beginPath(); g.arc(W / 2, H * 0.48, R, Math.PI, 0); g.lineTo(W / 2 + R, H * 0.86); g.lineTo(W / 2 - R, H * 0.86); g.fill(); }); },
  line: (g, W, H) => { g.fillStyle = "#efe7da"; g.fillRect(0, 0, W, H); g.strokeStyle = "#030134"; g.lineWidth = 7; g.lineJoin = g.lineCap = "round"; g.beginPath(); g.moveTo(W * 0.2, H * 0.72); g.bezierCurveTo(W * 0.1, H * 0.2, W * 0.7, H * 0.1, W * 0.68, H * 0.42); g.bezierCurveTo(W * 0.66, H * 0.66, W * 0.3, H * 0.6, W * 0.42, H * 0.4); g.bezierCurveTo(W * 0.52, H * 0.24, W * 0.95, H * 0.5, W * 0.76, H * 0.8); g.stroke(); g.fillStyle = "#d98a5f"; g.globalAlpha = 0.85; g.beginPath(); g.arc(W * 0.66, H * 0.28, W * 0.12, 0, 7); g.fill(); g.globalAlpha = 1; },
};
export const art = (kind) => new MeshStandardMaterial({ roughness: 0.75, map: once("art-" + kind, () => { const [c, g] = make(512, 660); ARTS[kind](g, 512, 660); return texture(c, null); }) });

// Dark at the bottom edge, gone at the top
export const falloff = () => once("falloff", () => { const [c, g] = make(8, 128), img = g.createImageData(8, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 8; x++) img.data[(y * 8 + x) * 4 + 3] = Math.pow(y / 127, 2.6) * 255; g.putImageData(img, 0, 0); const t = texture(c, null, false); t.wrapS = t.wrapT = 1001; return t; });

// Soft shadow where something meets the floor
export const contact = (round) => once("contact" + round, () => {
  const S = 128, [c, g] = make(S);
  if (round) { const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,.85)"); gr.addColorStop(0.55, "rgba(0,0,0,.42)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
  else { g.filter = "none"; const img = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const e = 24, dx = Math.min(1, Math.min(x, S - 1 - x) / e), dy = Math.min(1, Math.min(y, S - 1 - y) / e), k = dx * dx * (3 - 2 * dx) * dy * dy * (3 - 2 * dy); img.data[(y * S + x) * 4 + 3] = k * 215; } g.putImageData(img, 0, 0); }
  return texture(c, null, false);
});
