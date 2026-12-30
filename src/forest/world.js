// world.js: builds the forest. A 2.5D diorama: painted cutouts standing at depth,
// a path that winds between them, lanterns, landmarks, and things that watch.
import { Vec3, Vec4, Mesh, Geometry, Material, plane, trimmed } from "./gl.js";
import { makeRng, paintBoard } from "./paint.js"; // every other painter lives in the worker bundle
import * as S from "./shaders.js";

export const pathX = (z) => 2.2 * Math.sin(z * 0.045) + 1.2 * Math.sin(z * 0.11 + 1.3);

// The wind. The same function as wind() in shaders.js, for the things that are moved from here.
export const wind = (x, z, t) => {
  const p = x * 0.09 + z * 0.05 - t * 0.75;
  const g = Math.max(0, Math.sin(p + 0.8 * Math.sin(p * 0.37 + 2)));
  return 0.3 + 0.1 * Math.sin(p * 2.3 + z * 0.4) + g * g * (0.55 + 0.45 * Math.sin(p * 0.23 + 1));
};
// Smooth, never-repeating wavering between 0 and 1, for flames
const waver = (t) => {
  const at = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(t), f = t - i;
  return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f);
};

const hex = (h) => new Vec3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
const rgb = (r, g, b) => new Vec3(r, g, b);
export const C = {
  warm: hex(0xfeb192),      // peach: the human world
  ember: hex(0xb8552f),
  glow: hex(0x01b36c),      // jungle: the spirit world
};

// Where the walker stands at each stop, and how far the day has turned to night there
export const STOPS = [
  { id: "arrival", cam: 9, look: 0, night: 0 },
  { id: "lookout", cam: -15, look: 3.4, night: 0.16 },
  { id: "grove", cam: -41, look: 2.2, lookPortrait: 3.6, night: 0.36 }, // portrait turns further, so the waypost is in frame
  { id: "sapling", cam: -69, look: 1.3, night: 0.56 },
  { id: "workshop", cam: -92, look: -2.4, night: 0.74 },
  { id: "trails", cam: -117, look: 1.8, night: 0.9 },
  { id: "campfire", cam: -141, look: 0.4, night: 1 },
];
const nightAt = (z) => {
  if (z >= STOPS[0].cam) return 0;
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = STOPS[i], b = STOPS[i + 1];
    if (z >= b.cam) return a.night + (b.night - a.night) * ((a.cam - z) / (a.cam - b.cam));
  }
  return 1;
};

// The light along the walk. Every stop has its own hour, and the hours blend as you walk between them.
//   sky:    top, mid, horizon, and the halo of light around the sun or moon
//   air:    fog, the low mist, how much light the air catches toward the sun or moon, how thick it is
//   forest: silhouettes, light from the open sky, the rim light and where it comes from, earth, path, ridges
//   finish: exposure, contrast, saturation, glow, rays; lift colours the shadows, gain the highlights
const TIME = [
  { n: 0, // the arrival: late gold
    top: 0x4d7594, mid: 0xdcb4a0, horizon: 0xffb87c, halo: 0xffbb74, fog: 0x6d7a7a, fogLow: 0x918a76, scatter: rgb(0.46, 0.25, 0.08), density: 0.018,
    base: 0x11271a, sky: rgb(0.026, 0.055, 0.054), moon: 0xffc37a, lx: 0.95, ly: 0.32, ground: 0x1b2717, path: 0x604632, ridge0: 0xcba68c, ridge1: 0xa58e7c, ridge2: 0x827f70,
    exposure: 1, contrast: 0.32, saturation: 1.0, glow: 0.55, rays: 0.5, lift: rgb(0.0, 0.014, 0.018), gain: rgb(1.03, 0.99, 0.96) },
  { n: 0.16, // the lookout: amber
    top: 0x3b5e7c, mid: 0xd69a82, horizon: 0xffa266, halo: 0xffa663, fog: 0x5c6a70, fogLow: 0x7d7368, scatter: rgb(0.46, 0.21, 0.07), density: 0.021,
    base: 0x0f231d, sky: rgb(0.024, 0.048, 0.056), moon: 0xffb274, lx: 0.95, ly: 0.35, ground: 0x172319, path: 0x523d31, ridge0: 0xb87f6c, ridge1: 0x85716b, ridge2: 0x606564,
    exposure: 1.02, contrast: 0.32, saturation: 1.0, glow: 0.6, rays: 0.5, lift: rgb(0.0, 0.014, 0.022), gain: rgb(1.04, 0.99, 0.95) },
  { n: 0.36, // the grove: peach dusk
    top: 0x31455f, mid: 0xbd8a7c, horizon: 0xffa878, halo: 0xff9f70, fog: 0x454f5c, fogLow: 0x6a5f60, scatter: rgb(0.36, 0.17, 0.08), density: 0.026,
    base: 0x0d1c1c, sky: rgb(0.022, 0.04, 0.054), moon: 0xffb08c, lx: 0.95, ly: 0.4, ground: 0x121d1a, path: 0x3c332e, ridge0: 0x6f5f6b, ridge1: 0x4f525f, ridge2: 0x3c4a57,
    exposure: 1.05, contrast: 0.32, saturation: 0.96, glow: 0.95, rays: 0.3, lift: rgb(0.0, 0.012, 0.022), gain: rgb(1.04, 0.99, 0.96) },
  { n: 0.56, // DateNight's sapling: blue hour
    top: 0x122a46, mid: 0x35557a, horizon: 0x8c8a98, halo: 0xb87a6a, fog: 0x213e52, fogLow: 0x33566c, scatter: rgb(0.12, 0.09, 0.09), density: 0.029,
    base: 0x07151b, sky: rgb(0.014, 0.034, 0.054), moon: 0x93bcd6, lx: 0.8, ly: 0.6, ground: 0x081318, path: 0x222c33, ridge0: 0x344c66, ridge1: 0x274156, ridge2: 0x1e3747,
    exposure: 1.08, contrast: 0.32, saturation: 0.94, glow: 1.6, rays: 0, lift: rgb(0.0, 0.01, 0.022), gain: rgb(1.0, 1.0, 1.02) },
  { n: 0.74, // the workshop: moonrise
    top: 0x07152a, mid: 0x14324c, horizon: 0x2f5a6c, halo: 0x9c7f78, fog: 0x102e3e, fogLow: 0x1a4654, scatter: rgb(0.09, 0.12, 0.13), density: 0.03,
    base: 0x050f14, sky: rgb(0.01, 0.028, 0.042), moon: 0x9fc6d2, lx: 0.76, ly: 0.66, ground: 0x050f13, path: 0x182328, ridge0: 0x1b3e4e, ridge1: 0x163442, ridge2: 0x102a36,
    exposure: 1.1, contrast: 0.32, saturation: 0.95, glow: 1.9, rays: 0.4, lift: rgb(0.0, 0.012, 0.02), gain: rgb(1.03, 1.0, 0.98) },
  { n: 0.9, // the trails: teal night
    top: 0x030e17, mid: 0x0e333a, horizon: 0x205355, halo: 0x8f7a68, fog: 0x0c2b30, fogLow: 0x15403f, scatter: rgb(0.045, 0.075, 0.07), density: 0.031,
    base: 0x040d0e, sky: rgb(0.008, 0.028, 0.032), moon: 0x9acbc2, lx: 0.73, ly: 0.69, ground: 0x040c0b, path: 0x151e1e, ridge0: 0x173f40, ridge1: 0x123435, ridge2: 0x0d292b,
    exposure: 1.1, contrast: 0.32, saturation: 0.95, glow: 1.9, rays: 0.35, lift: rgb(0.0, 0.014, 0.016), gain: rgb(1.04, 1.0, 0.96) },
  { n: 1, // the campfire: deep night around the one warm thing in it
    top: 0x01070b, mid: 0x071e20, horizon: 0x17423e, halo: 0x86705a, fog: 0x092120, fogLow: 0x103431, scatter: rgb(0.03, 0.08, 0.065), density: 0.033,
    base: 0x030c0a, sky: rgb(0.005, 0.022, 0.021), moon: 0x86bfae, lx: 0.72, ly: 0.7, ground: 0x030908, path: 0x131a17, ridge0: 0x11322f, ridge1: 0x0e2a28, ridge2: 0x0a201f,
    exposure: 1.1, contrast: 0.34, saturation: 1.0, glow: 1.9, rays: 0, lift: rgb(0.0, 0.012, 0.012), gain: rgb(1.05, 1.0, 0.94) },
].map((k) => Object.fromEntries(Object.entries(k).map(([key, v]) => [key, typeof v === "number" && v > 2 ? hex(v) : v])));
// What the light is right now: update() blends it from the hours above, and the shaders read it from here
const NOW = Object.fromEntries(Object.entries(TIME[0]).map(([key, v]) => [key, v.clone ? v.clone() : v]));

// The grove: each project is a tree, grown by its impact. The waypost at the edge of the
// grove carries one arrow board per project; the boards are the links.
export const PROJECTS = [
  { id: "onboarding", name: "Host Onboarding", value: "$3.4M", impact: 3.4, url: "/case-studies/host-onboarding.html", dx: 6.2, z: -60 },
  { id: "dashboard", name: "Host Dashboard", value: "$1.5M", impact: 1.5, url: "/case-studies/host-dashboard.html", dx: 9.4, z: -54.5 },
  { id: "lifecycle", name: "Lifecycle Email", value: "$1.2M", impact: 1.2, url: "/case-studies/lifecycle-campaigns.html", dx: 13, z: -63 },
  { id: "payinfull", name: "Pay-in-Full", value: "$4M", impact: 4.0, url: "/case-studies/pay-in-full.html", dx: 7.4, z: -69 },
  { id: "claims", name: "Inspection & Claims", value: "$500K", impact: 0.5, url: null, dx: 16, z: -58 },
];
const BOARDS = [
  // Boards read top to bottom by impact, the same order as the grove list on the page
  ...PROJECTS.filter((p) => p.url).sort((a, b) => b.impact - a.impact).map((p) => ({ id: p.id, name: p.name, value: p.value, url: p.url, tree: p.id })),
  { id: "all", name: { de: "Alle Projekte", fr: "Tous les projets" }[document.documentElement.lang] || "All the work", value: "", url: "/work.html", tree: null },
];
const WAYPOST = { dx: 2.6, z: -47.5 };

// Yield to the browser between paint jobs without timer throttling (background tabs clamp setTimeout)
const chan = typeof MessageChannel !== "undefined" ? new MessageChannel() : null;
const queue = [];
if (chan) chan.port1.onmessage = () => queue.shift()?.();
let lastYield = performance.now();
const idle = () => {
  if (performance.now() - lastYield < 30) return Promise.resolve();
  return new Promise((r) => { queue.push(() => { lastYield = performance.now(); r(); }); chan ? chan.port2.postMessage(0) : setTimeout(() => queue.shift()?.(), 0); });
};

// Paint jobs ([painter name, ...args]) in background workers. Resolves to the packs in job order,
// or rejects (the caller then paints on the page) when workers or OffscreenCanvas are unavailable.
const paintUrl = new URL("./forest-paint.js", import.meta.url);
paintUrl.search = new URL(import.meta.url).search; // the same version stamp as this bundle, so an older cached worker is never mixed in
function paintInWorkers(jobs, onEach) {
  if (!jobs.length || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return Promise.reject();
  const cores = navigator.hardwareConcurrency || 2, count = Math.max(1, Math.min(cores >= 8 ? 5 : 3, cores - 1));
  return new Promise((resolve, reject) => {
    const out = new Array(jobs.length);
    const workers = [];
    let next = 0, left = jobs.length, failed = false;
    const fail = () => { if (failed) return; failed = true; workers.forEach((w) => w.terminate()); reject(); };
    const feed = (w) => { if (next < jobs.length) { const i = next++; w.postMessage({ i, job: jobs[i] }); } };
    for (let n = 0; n < count; n++) {
      let w;
      try { w = new Worker(paintUrl); } catch { return fail(); }
      workers.push(w);
      w.onerror = fail;
      w.onmessage = ({ data }) => {
        if (data.error) return fail();
        out[data.i] = data.pk;
        onEach();
        if (--left === 0) { workers.forEach((x) => x.terminate()); resolve(out); } else feed(w);
      };
      feed(w);
    }
  });
}

// Without workers, the same file loads as a plain script and the painters run on the page
const loadPainters = () => new Promise((resolve, reject) => {
  const el = document.createElement("script");
  el.src = paintUrl;
  el.onload = () => resolve(window.forestPainters);
  el.onerror = reject;
  document.head.append(el);
});

export async function buildWorld({ quality = 1, onProgress = () => {}, note = () => {} } = {}) {
  const scene = [];
  const add = (m) => { scene.push(m); return m; };
  const rnd = makeRng(2026);
  const R = (a, b) => a + (b - a) * rnd();
  const q = (n) => Math.round(n * quality);

  const common = {
    uTime: { value: 0 },
    uLights: { value: Array.from({ length: S.MAX_LIGHTS }, () => new Vec4()) },
    uLit: { value: 0 },
    uNoise: { value: null },
    uSkins: { value: null },
    uWarm: { value: C.warm },
    uGlow: { value: C.glow },
    uFog: { value: NOW.fog },
    uFogLow: { value: NOW.fogLow },
    uFogDensity: { value: 0.031 },
    uScatter: { value: NOW.scatter },
    uSky: { value: NOW.sky },
    uCam: { value: new Vec3() },
    uSunDir: { value: new Vec3(0, 0, -1) },
    uFacing: { value: new Vec3(0, 0, 1) },
    uNight: { value: 0 },
    uLightDir: { value: new Vec3(0.72, 0.7, 0) },
    uBill: { value: 0 },
    uBillRight: { value: new Vec3(1, 0, 0) },
    uBreeze: { value: 0.4 },
    uDrift: { value: 0 },
  };

  // ── Paint every texture, yielding between each so the page stays responsive ──
  const tile = quality < 1 ? 512 : 1024;
  const specs = {
    noise: ["paintNoise", 137, { W: 512 }],
    // Close-up surfaces, which tile (tiles.js)
    path: ["paintPath", 151, { S: tile }],
    floor: ["paintFloor", 152, { S: tile }],
    bark: ["paintBark", 153, { S: tile / 2 }],
    stone: ["paintStone", 154, { S: tile / 2 }],
    leaves: ["paintLeaves", 155, { S: tile / 2 }],
    gnarledA: ["paintGnarled", 11, { W: q(1024), H: q(1536), glow: 0.55 }],
    gnarledB: ["paintGnarled", 29, { W: q(1024), H: q(1536), glow: 0.3 }],
    // The same tree with something looking out of its hollow; only planted deep in the forest
    gnarledEyes: ["paintGnarled", 29, { W: q(1024), H: q(1536), glow: 0.3, hollowEyes: true }],
    gnarledC: ["paintGnarled", 47, { W: q(1024), H: q(1536), glow: 0.8, crown: 0.8 }],
    groveA: ["paintGnarled", 83, { W: q(1024), H: q(1536), glow: 1, roots: 1.4, crown: 0.9 }],
    groveB: ["paintGnarled", 97, { W: q(1024), H: q(1536), glow: 1, roots: 1.3, crown: 1 }],
    cedarA: ["paintCedar", 5, { W: q(640), H: q(1536) }],
    cedarB: ["paintCedar", 17, { W: q(640), H: q(1536) }],
    cedarC: ["paintCedar", 23, { W: q(512), H: q(1280) }],
    deadA: ["paintDead", 31, { W: q(768), H: q(1280) }],
    deadB: ["paintDead", 61, { W: q(640), H: q(1152) }],
    fernA: ["paintFern", 3, { W: q(1024), H: q(768) }],
    fernB: ["paintFern", 9, { W: q(1024), H: q(768), glow: 1 }],
    grassA: ["paintGrass", 7, { W: q(2048), H: q(512) }],
    grassB: ["paintGrass", 13, { W: q(2048), H: q(512), spores: 0.06 }],
    tuftA: ["paintTuft", 19, { W: q(512), H: q(384) }],
    tuftB: ["paintTuft", 103, { W: q(512), H: q(384) }],
    fungi: ["paintFungi", 107, { W: q(512), H: q(320) }],
    rocksA: ["paintRocks", 21, { W: q(768), H: q(384) }],
    rocksB: ["paintRocks", 37, { W: q(768), H: q(384), moss: 0.8 }],
    signpost: ["paintSignpost", 41, { W: q(640), H: q(1024) }],
    cabin: ["paintCabin", 43, { W: q(1024), H: q(896) }],
    lookout: ["paintLookout", 53, { W: q(1408), H: q(1152) }],
    sapling: ["paintSapling", 59, { W: q(512), H: q(768) }],
    figure: ["paintFigure", 67, { W: q(448), H: q(1536) }],
    hand: ["paintHand", 71, { W: q(640), H: q(384) }],
    post: ["paintLanternPost", 73, { W: q(320), H: q(896) }],
    lantern: ["paintLantern", 74, { W: q(224) }],
    lanternB: ["paintLantern", 80, { W: q(224), tall: 1.08, string: 1.34 }],
    waypost: ["paintWaypost", 79, { W: q(512), H: q(1024) }],
    campfire: ["paintCampfire", 89, { W: q(1024), H: q(512) }],
    hollow: ["paintHollow", 113, { W: q(1024), H: q(640) }],
    saucer: ["paintSaucer", 127, { W: q(512), H: q(320) }],
  };
  // The boards carry words, so wait (briefly) for the page fonts before painting them
  await Promise.race([
    Promise.all([document.fonts?.load('600 64px "Inter Tight"'), document.fonts?.load("800 64px Syne")]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});
  BOARDS.forEach((b, i) => {
    specs["board" + i] = () => paintBoard(101 + i * 7, { W: q(1152), H: q(208), name: b.name.toUpperCase(), value: b.value, dir: 1 });
  });
  const packs = {};
  const keys = Object.keys(specs);
  const tPaint = performance.now();
  let done = 0;
  const tick = () => onProgress(Math.min(1, ++done / keys.length));
  // The painters run in background workers, so the page stays smooth while the forest is made.
  // Boards are painted here: they need the page's fonts. Without workers, everything is painted here.
  let painters = null;
  const local = async (k) => {
    const s = specs[k];
    packs[k] = typeof s === "function" ? s() : (painters ||= await loadPainters())[s[0]](...s.slice(1));
    tick();
    await idle();
  };
  const jobs = keys.filter((k) => Array.isArray(specs[k]));
  const remote = await paintInWorkers(jobs.map((k) => specs[k]), () => tick()).catch(() => null);
  if (remote) jobs.forEach((k, i) => { packs[k] = remote[i]; });
  for (const k of keys) if (!packs[k]) await local(k);
  console.info(`[forest] painted ${keys.length} textures in ${Math.round(performance.now() - tPaint)}ms${remote ? " (workers)" : ""}`);

  const noise = common.uNoise.value = { w: packs.noise.w, h: packs.noise.h, data: packs.noise.data, repeat: true };
  // Surfaces of one size go to the GPU as one stack
  const stack = (names, aniso) => {
    const { w, h } = packs[names[0]], data = new Uint8Array(w * h * 4 * names.length);
    names.forEach((k, i) => { data.set(packs[k].data, i * w * h * 4); delete packs[k]; });
    return { w, h, data, layers: names.length, repeat: true, aniso };
  };
  const earth = stack(["path", "floor"], 4);
  const skins = common.uSkins.value = stack(["bark", "stone", "leaves"], 4);

  // ── Cutout groups: one instanced mesh per texture ──
  const groups = {};
  const group = (key, rimPx = 5) => {
    if (groups[key]) return groups[key];
    const pk = packs[key];
    groups[key] = { key, pk, tex: { w: pk.w, h: pk.h, data: pk.data }, rimPx, items: [] };
    pk.data = null; // the texture owns the pixels now, and lets go of them once they reach the GPU
    return groups[key];
  };
  // Place a cutout. x, z are its base centre; h its height in world units.
  const place = (key, x, y, z, h, o = {}) => {
    const g = group(key, o.rimPx);
    const item = {
      x, y, z, h, w: h * g.pk.aspect,
      shade: o.shade ?? R(0.78, 1.22), seed: o.seed ?? rnd(), sway: o.sway ?? 1, emit: o.emit ?? 0,
      opacity: o.opacity ?? 1, flip: o.flip ?? (rnd() < 0.5 ? -1 : 1), glow: o.glow ?? 1, rim: o.rim ?? 1,
      g, index: g.items.length,
    };
    g.items.push(item);
    return item;
  };
  // World position of a painter anchor on a placed item
  const anchorPos = (item, name) => {
    const [u, v] = item.g.pk.anchors[name];
    return new Vec3(item.x + (u - 0.5) * item.w * item.flip, item.y + v * item.h, item.z + 0.02);
  };

  // ── Landmarks and clearings ──
  const at = (dx, z) => pathX(z) + dx;
  const clearings = [
    { x: at(0, 4), z: 4, r: 12 },
    { x: at(6.5, -25), z: -25, r: 6 },
    { x: at(8, -60), z: -60, r: 9.5 },
    { x: at(2.6, -79), z: -79, r: 4.5 },
    { x: at(-7.5, -104), z: -104, r: 7.5 },
    { x: at(3.3, -126), z: -126, r: 3.4 },
    { x: at(16, -160), z: -160, r: 19 }, // the valley seen from the signpost
    { x: at(0.5, -150), z: -150, r: 6.5 },
  ];
  const isClear = (x, z, pad = 0) => clearings.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + pad);

  // ── The forest ──
  const pickTree = (weights) => {
    let r = rnd() * weights.reduce((s, w) => s + w[1], 0);
    for (const [k, w] of weights) { if ((r -= w) <= 0) return k; }
    return weights[0][0];
  };
  const treeH = { gnarledA: [15, 24], gnarledB: [14, 22], gnarledC: [13, 20], cedarA: [22, 34], cedarB: [20, 30], cedarC: [16, 26], deadA: [9, 15], deadB: [8, 13] };
  const minDx = (k) => (k.startsWith("gnarled") ? 5 : k.startsWith("dead") ? 4 : 6);
  const glowOf = (k) => (k === "gnarledC" ? 1.2 : 1);
  // The opening is welcoming: the uncanny things only start past the sapling (DateNight)
  const DEEP = -72;
  const deepen = (k, z) => (k === "gnarledB" && z < DEEP ? "gnarledEyes" : k);

  // Near band: the giants beside the path
  for (let z = 24; z > -200; z -= R(3.4, 5.6)) {
    for (const side of [-1, 1]) {
      const dead = z > -45 ? 0.25 : 1; // few dead trees at the start
      const k = pickTree([["gnarledA", 3], ["gnarledB", 2], ["gnarledC", 2], ["cedarC", 1], ["deadA", 1.4 * dead], ["deadB", 1.2 * dead]]);
      const dx = R(minDx(k), minDx(k) + 4.5);
      const zz = z + R(-1.2, 1.2), x = at(side * dx, zz);
      if (!isClear(x, zz, 1)) continue;
      place(deepen(k, zz), x, 0, zz, R(...treeH[k]), { glow: glowOf(k) });
    }
  }
  // Mid band
  for (let z = 24; z > -215; z -= R(2.6, 4.4)) {
    for (const side of [-1, 1]) {
      const k = pickTree([["cedarA", 3], ["cedarB", 3], ["cedarC", 2], ["gnarledA", 1.5], ["gnarledB", 1], ["deadA", 0.6]]);
      const zz = z + R(-1, 1), x = at(side * R(9.5, 22), zz);
      if (!isClear(x, zz, 2)) continue;
      place(deepen(k, zz), x, 0, zz, R(...treeH[k]) * 0.68, { rim: 0.8 });
    }
  }
  // Far band: fog silhouettes
  for (let z = 14; z > -235; z -= R(2, 3.4)) {
    for (const side of [-1, 1]) {
      const k = pickTree([["cedarA", 3], ["cedarB", 3], ["cedarC", 2], ["gnarledA", 1]]);
      const zz = z + R(-1, 1), x = at(side * R(22, 46), zz);
      if (!isClear(x, zz, 3)) continue;
      place(k, x, 0, zz, R(...treeH[k]) * 0.55, { rim: 0.6, sway: 0.5 });
    }
  }
  // The path ends in a wall of trees beyond the campfire
  for (let i = 0; i < 26; i++) {
    const zz = R(-162, -182), k = pickTree([["cedarA", 2], ["gnarledA", 2], ["gnarledB", 1], ["cedarB", 2]]);
    place(k, at(R(-14, 14), zz), 0, zz, R(...treeH[k]));
  }
  // Undergrowth
  for (let z = 22; z > -172; z -= R(1.1, 2.4)) {
    for (const side of [-1, 1]) {
      if (rnd() < 0.25) continue;
      const dx = R(2.3, 6.5), zz = z + R(-0.5, 0.5), x = at(side * dx, zz);
      if (!isClear(x, zz, 0.5)) continue;
      // Nothing big right in front of the walker where they stop to read
      if (dx < 4.5 && STOPS.some((st) => zz < st.cam && zz > st.cam - 7)) continue;
      place(rnd() < 0.3 ? "fernB" : "fernA", x, 0, zz, R(0.8, 1.3) + dx * 0.14, { glow: 1, rim: 0.9 });
    }
  }
  for (let z = 22; z > -172; z -= R(2.2, 3.6)) {
    for (const side of [-1, 1]) {
      const h = R(0.8, 1.5), zz = z + R(-0.4, 0.4);
      const w = h * 4;
      place(rnd() < 0.3 ? "grassB" : "grassA", at(side * (R(1.25, 1.9) + w / 2), zz), 0, zz, h, { glow: 1.2, rim: 0.45 });
    }
  }
  for (let z = 18; z > -165; z -= R(5, 11)) {
    const side = rnd() < 0.5 ? -1 : 1, zz = z, x = at(side * R(2.6, 10), zz);
    if (!isClear(x, zz, -1)) continue;
    place(rnd() < 0.5 ? "rocksA" : "rocksB", x, 0, zz, R(0.9, 2.4), { glow: 1 });
  }

  // ── Lights ──
  const lights = []; // { pos, base, lit, target, seed, ignite }
  const addLight = (pos, base, o = {}) => {
    const l = { pos, base, lit: o.lit ?? 0, target: o.lit ?? 0, seed: rnd() * 100, ignite: o.ignite ?? null, flick: o.flick ?? 1, item: o.item, halo: null };
    lights.push(l);
    return l;
  };
  const flat = plane(), standing = plane(0.5);
  const facers = []; // glows that turn to face the walker once they leave the path
  const addHalo = (pos, size, color, light) => {
    const m = add(new Mesh(flat, new Material({
      uniforms: { uColor: { value: color }, uIntensity: { value: 0 } }, vert: S.haloVert, frag: S.haloFrag, blend: "add",
    }), 5));
    m.position.copy(pos);
    m.scale.set(size, size, 1);
    facers.push(m);
    const h = { mesh: m, light, size };
    if (light) light.halo = h;
    return h;
  };

  // Lanterns swing from their hooks on the wind, and carry their light with them
  const swinging = [];
  const hang = (key, post, o) => {
    const hook = anchorPos(post, "hook"), lamp = anchorPos(post, "lantern"), drop = hook.y - lamp.y;
    const h = drop / (1 - packs[key].anchors.lantern[1]);
    const item = place(key, hook.x, hook.y - h, post.z + 0.02, h, { flip: 1, sway: 0, glow: 0, seed: 0.5, ...o });
    const beat = 2.7 + 0.5 * Math.sin(post.z * 7.7); // none of them keeps quite the same time
    swinging.push({ item, hook, drop, beat, a: null, v: 0, carry: [] });
    return item;
  };
  const carries = (v) => { swinging[swinging.length - 1].carry.push({ v, x: v.x, y: v.y }); }; // moves with the last lantern hung

  // Lanterns along the path; they light as the walker approaches
  let lside = 1;
  for (let z = -1; z > -150; z -= 7.6) {
    // Leave room at the waypost (it has its own lantern) and around the sapling
    if (Math.abs(z - WAYPOST.z) < 3.5 || Math.abs(z + 79) < 3.5 || z < -140) { lside = -lside; continue; } // the fire lights the end
    // The lantern that would stand in front of the signpost steps just behind it instead, and lights its boards,
    // and the one that would hang in the walker's face at the lookout stands just short of it.
    const lz = Math.abs(z + 126) < 3.5 ? -127.6 : Math.abs(z + 16.2) < 1 ? -13.3 : z;
    const dx = 2.3 * lside; // far enough out that the lantern on its arm hangs at the path edge, not over it
    const item = place("post", at(dx, lz), 0, lz, 2.9, { flip: -lside, sway: 0, glow: 0, shade: 1, rim: 0.4 });
    const pos = anchorPos(item, "lantern");
    const l = addLight(pos, 1.0, { ignite: lz, item: hang("lantern", item, { shade: 1, rim: 0.4 }) });
    const halo = addHalo(pos, 2.6, C.warm, l);
    carries(pos); carries(halo.mesh.position);
    lside = -lside;
  }

  // The lookout (about), the first stop past the arrival
  place("lookout", at(8.5, -24), 0, -24, 3.9, { flip: -1, sway: 1, glow: 1 }); // only its pine moves

  // The grove: one tree per project, its height grown from its impact
  const trees = {};
  PROJECTS.forEach((pr, i) => {
    const h = 7 + pr.impact * 5.2;
    const x = at(pr.dx, pr.z);
    const tree = place(i % 2 ? "groveB" : "groveA", x, 0, pr.z, h, { glow: 2.2, shade: 0.9, flip: i % 2 ? -1 : 1 });
    // The grove glows from its roots
    const root = addLight(new Vec3(x, 0.5, pr.z + 0.6), -0.9, { lit: 0.55 });
    addHalo(new Vec3(x, 0.5, pr.z + 0.4), 3.5 + pr.impact * 1.2, C.glow, root);
    trees[pr.id] = { tree, root };
  });

  // The waypost: a lantern on top, one arrow board per project, pointing into the grove
  const wpX = at(WAYPOST.dx, WAYPOST.z);
  const post = place("waypost", wpX, 0, WAYPOST.z, 4.1, { flip: 1, sway: 0, shade: 1.05, glow: 1, rim: 0.8 });
  const postLamp = anchorPos(post, "lantern");
  const postLight = addLight(postLamp.clone().add(new Vec3(0, 0, 0.35)), 1.35, { ignite: WAYPOST.z + 4, item: hang("lanternB", post, { shade: 1.05, rim: 0.8 }) });
  carries(postLight.pos);
  carries(addHalo(postLamp, 2.4, C.warm, postLight).mesh.position);
  const BH = 0.44, GAP = 0.09, topY = 3.12 - BH;
  const grove = BOARDS.map((b, i) => {
    const key = "board" + i;
    const w = BH * packs[key].aspect;
    const item = place(key, wpX + w * 0.41, topY - i * (BH + GAP), WAYPOST.z + 0.04 + i * 0.002, BH,
      { flip: 1, sway: 0, shade: 1.15, emit: 0, glow: 0, rim: 0.7 });
    return { ...b, item, w, lit: 0, hover: 0, start: null, rect: null, link: b.tree ? trees[b.tree] : null };
  });
  let focusId = null;
  // DateNight: the sapling, glowing in its own small clearing
  const sap = place("sapling", at(2.7, -79), 0, -79, 3.3, { glow: 1.6, shade: 0.9, flip: 1 });
  const sapLight = addLight(new Vec3(sap.x, 1.6, sap.z + 0.3), -2.2, { lit: 1 });
  sapLight.boost = 1.35;
  addHalo(new Vec3(sap.x, 1.5, sap.z + 0.1), 6, C.glow, sapLight);

  // The workshop
  const cabin = place("cabin", at(-7.6, -104), 0, -104, 7, { flip: 1, sway: 0, shade: 1, emit: 1 });
  const win = anchorPos(cabin, "window");
  addHalo(win, 4.5, C.warm, addLight(win.clone().add(new Vec3(0, 0, 1.2)), 1.7, { ignite: -104 + 3, item: cabin }));
  const porch = anchorPos(cabin, "lantern");
  addHalo(porch, 1.6, C.warm, addLight(porch.clone().add(new Vec3(0, 0, 0.5)), 0.7, { ignite: -104 + 3 }));

  // Smoke from its chimney
  const smokeAt = anchorPos(cabin, "chimney");

  // A hand around a tree near the workshop. It lets go when you come close.
  // The tree stands left of the path; the fingers reach around its right edge, toward you.
  const handTreeZ = -94.5, handTreeX = at(-5.2, handTreeZ);
  const handTree = place("gnarledEyes", handTreeX, 0, handTreeZ, 15, { flip: 1, glow: 0.8 });
  const t20 = anchorPos(handTree, "t20");
  const trunkRight = t20.x + handTree.g.pk.anchors.w20[0] * handTree.w * 0.5;
  const hand = place("hand", trunkRight + 0.85, t20.y - 0.62, handTreeZ - 0.06, 1.25, { flip: -1, sway: 0, shade: 0.8, rim: 1.2 });
  const handState = { item: hand, baseX: hand.x, t: 0, gone: false };

  // Trails signpost, the last stop before the fire
  place("signpost", at(3.3, -126), 0, -126, 3.6, { flip: 1, sway: 0, shade: 1.1 });

  // The campfire at the end of the path
  const fireX = at(0.6, -150);
  place("campfire", fireX, 0, -150, 1.06, { flip: 1, sway: 0, shade: 1, emit: 1 });
  place("rocksA", fireX - 2.6, 0, -149.2, 0.9, { flip: 1 });
  place("rocksB", fireX + 2.8, 0, -150.6, 1.0, { flip: -1 });
  const fireLight = addLight(new Vec3(fireX, 0.9, -149.6), 4.6, { ignite: -150 + 30, flick: 2.2 });
  addHalo(new Vec3(fireX, 0.8, -149.9), 6.5, C.warm, fireLight);
  const flame = add(new Mesh(standing, new Material({
    uniforms: { uTime: common.uTime, uBreeze: common.uBreeze, uWarm: { value: C.warm }, uEmber: { value: C.ember }, uFire: { value: 0 } }, vert: S.flameVert, frag: S.flameFrag, blend: "add",
  }), 6));
  flame.position.set(fireX, 0.12, -149.95);
  flame.scale.set(1.5, 1.75, 1);
  facers.push(flame);

  // Something tall between the trees, across the path from the cabin. Look again and it is gone.
  const figZ = -116, figure = place("figure", at(10.5, figZ), 0, figZ, 7.2, { flip: 1, sway: 0.2, shade: 0.7, opacity: 0, glow: 1.6, rim: 0.7 });
  const figState = { item: figure, op: 0, gone: false };

  // ── The hidden layer ──
  // Everything below draws from its own random stream, so the forest above grows exactly as before.
  const xr = makeRng(4242);
  const X = (a, b) => a + (b - a) * xr();
  const own = (o = {}) => ({ shade: X(0.8, 1.15), seed: xr(), flip: xr() < 0.5 ? -1 : 1, ...o });

  // The Hollow: a cave mouth off the path, deep past the sapling, where the uncanny things live.
  // It is never pointed at; you notice its breathing green light, or you don't.
  const HOLLOW = { dx: 10.5, z: -88 };
  const hollow = place("hollow", at(HOLLOW.dx, HOLLOW.z), 0, HOLLOW.z, 3.4, { flip: 1, sway: 0, shade: 0.85, seed: 0.37, glow: 0.9, rim: 0.9 });
  const mouthPos = anchorPos(hollow, "mouth"), mouthTop = anchorPos(hollow, "mouthTop");
  const hollowHalo = addHalo(mouthPos.clone().add(new Vec3(0, -0.2, 0.35)), 3.4, C.glow, null);
  // Clear the trees and ferns standing right in front of it (hidden, not removed, so nothing else moves)
  for (const g of Object.values(groups)) {
    if (g.key === "hollow") continue;
    for (const it of g.items) {
      if (it.z > HOLLOW.z - 1.2 && it.z < HOLLOW.z + 7 && Math.abs(it.x - hollow.x) < 3.2 + it.w * 0.2) it.opacity = 0;
    }
  }

  // Behind the start, where the path never looks: more forest, so turning around finds trees, not the edge of the world
  for (let i = 0; i < 70; i++) {
    const zz = X(25, 58), dx = X(-34, 34), k = ["cedarA", "cedarB", "gnarledA", "gnarledC", "cedarC", "deadA"][Math.floor(xr() * 6)];
    place(k, at(dx, zz), 0, zz, X(...treeH[k]) * (Math.abs(dx) > 14 ? 0.7 : 1), own({ rim: 0.8 }));
  }
  for (let z = 26; z < 40; z += X(1.4, 2.6)) {
    for (const side of [-1, 1]) {
      const zz = z + X(-0.5, 0.5), dx = X(2.3, 7);
      place(xr() < 0.3 ? "fernB" : "fernA", at(side * dx, zz), 0, zz, X(0.8, 1.3) + dx * 0.14, own({ glow: 1, rim: 0.9 }));
    }
  }

  // Tufts of grass along the ragged edge of the path, and mushrooms among them once the light goes
  for (let z = 21; z > -166; z -= X(0.7, 1.5)) {
    for (const side of [-1, 1]) {
      if (xr() < 0.22) continue;
      const zz = z + X(-0.3, 0.3);
      place(xr() < 0.5 ? "tuftA" : "tuftB", at(side * X(1.15, 2.1), zz), -0.01, zz, X(0.2, 0.46), own({ rim: 0.45, sway: 1.6 }));
    }
  }
  for (let z = -34; z > -166; z -= X(3.5, 8)) {
    const side = xr() < 0.5 ? -1 : 1, zz = z, x = at(side * X(1.5, 3.4), zz);
    if (Math.abs(zz + 79) < 3 || Math.abs(zz + 150) < 4) continue; // the sapling and the fire keep their clearings
    place("fungi", x, -0.01, zz, X(0.2, 0.42), own({ glow: 1.2, rim: 0.5, sway: 0 }));
  }

  // The saucer: only there for those who leave the path, and only behind them.
  const UFO = { dx: -3.6, z: 19.5, y: 2.7 };
  const saucer = place("saucer", at(UFO.dx, UFO.z), UFO.y, UFO.z, 0.95, { flip: 1, sway: 0, shade: 1, seed: 0.81, emit: 0, glow: 1.6, rim: 1, opacity: 0 });
  const ufo = { item: saucer, baseX: saucer.x, hover: 0, rise: 0, gone: false };
  const ufoHalo = addHalo(new Vec3(saucer.x, UFO.y + 0.3, UFO.z + 0.2), 2.2, C.glow, null);
  const beam = add(new Mesh(plane(-0.5), new Material({
    uniforms: { uTime: common.uTime, uIntensity: { value: 0 }, uGlow: { value: C.glow } }, vert: S.beamVert, frag: S.beamFrag, blend: "add",
  }), 6));
  facers.push(beam);

  // Things to bump into while wandering: trunks, the cabin, rocks, the fire
  const colliders = [];
  for (const g of Object.values(groups)) {
    const k = g.key;
    const r = /^(gnarled|grove)/.test(k) ? 0.11 : /^cedar/.test(k) ? 0.1 : /^dead/.test(k) ? 0.07 : k === "cabin" ? 0.36
      : k === "lookout" ? 0.3 : /^rocks/.test(k) ? 0.28 : k === "campfire" ? 0.5 : /^(waypost|signpost|post)$/.test(k) ? 0.12 : 0;
    if (!r) continue;
    for (const it of g.items) {
      if (it.opacity === 0 || (/^rocks/.test(k) && it.h < 1.2)) continue;
      colliders.push({ x: it.x, z: it.z, r: Math.max(0.3, it.w * r) });
    }
  }

  // ── Build the instanced meshes ──
  const writeItem = (it) => {
    // Column-major: scale on the diagonal, position in the last column
    const m = it.g.matrix.data, o = it.index * 16;
    m[o] = it.w * it.flip; m[o + 5] = it.h; m[o + 10] = 1; m[o + 12] = it.x; m[o + 13] = it.y; m[o + 14] = it.z; m[o + 15] = 1;
  };
  for (const g of Object.values(groups)) {
    const n = g.items.length, hung = /^lantern/.test(g.key), still = /^rocks/.test(g.key);
    if (still) for (const it of g.items) it.sway = 0;
    const moves = !hung && g.items.some((it) => it.sway > 0);
    g.matrix = { data: new Float32Array(n * 16), size: 16, step: 1, live: true };
    g.a1 = { data: new Float32Array(n * 4), size: 4, step: 1, live: true };
    g.a2 = { data: new Float32Array(n * 4), size: 4, step: 1, live: true };
    g.items.forEach((it, i) => {
      writeItem(it);
      g.a1.data.set([it.shade, it.seed, it.sway, it.emit], i * 4);
      g.a2.data.set([it.opacity, it.flip, it.glow, it.rim], i * 4);
    });
    const mesh = add(new Mesh(trimmed(g.pk.hull, moves ? 6 : 1).extend({ instanceMatrix: g.matrix, aP1: g.a1, aP2: g.a2 }, n), new Material({
      uniforms: { ...common, map: { value: g.tex }, uRimPx: { value: g.rimPx }, uSkin: { value: g.pk.skin || 0 }, uRoot: { value: g.key === "lookout" ? 0.47 : 0 }, uHang: { value: hung ? 1 : 0 }, uBase: { value: NOW.base }, uMoon: { value: NOW.moon } },
      vert: S.cutoutVert, frag: S.cutoutFrag, cutout: true,
    })));
    mesh.cull = false;
  }
  const setIn = (attr, i, v) => { if (attr.data[i] !== Math.fround(v)) { attr.data[i] = v; attr.dirty = true; } };
  const setP1 = (it, idx, v) => setIn(it.g.a1, it.index * 4 + idx, v);
  const setP2 = (it, idx, v) => setIn(it.g.a2, it.index * 4 + idx, v);
  const moveItem = (it) => { writeItem(it); it.g.matrix.dirty = true; };

  // ── Sky ── drawn after everything solid, so only the sky you can see costs anything
  const sky = add(new Mesh(flat, new Material({
    uniforms: {
      ...common,
      uCamRight: { value: new Vec3(1, 0, 0) }, uCamUp: { value: new Vec3(0, 1, 0) }, uCamFwd: { value: new Vec3(0, 0, -1) },
      uTanHalf: { value: new Vec3(1, 1, 0) }, uMoon: { value: NOW.moon },
      uSunH: { value: 0.12 }, uSunA: { value: 1 }, uDusk: { value: 1 }, uMoonA: { value: 0 }, uSun: { value: NOW.moon },
      uTop: { value: NOW.top }, uMid: { value: NOW.mid }, uHorizon: { value: NOW.horizon }, uHalo: { value: NOW.halo },
      uRidge0: { value: NOW.ridge0 }, uRidge1: { value: NOW.ridge1 }, uRidge2: { value: NOW.ridge2 },
    },
    vert: S.skyVert, frag: S.skyFrag,
  }), 10));
  sky.cull = false;

  // ── Ground ──
  const ground = add(new Mesh(new Geometry({
    position: { data: new Float32Array([-130, 0, -240, -130, 0, 60, 130, 0, -240, 130, 0, 60]), size: 3 },
  }, { index: { data: new Uint16Array([0, 1, 2, 1, 3, 2]) }, count: 6 }), new Material({
    uniforms: { ...common, uEarth: { value: earth }, uGround: { value: NOW.ground }, uPath: { value: NOW.path }, uMoon: { value: NOW.moon } }, vert: S.groundVert, frag: S.groundFrag,
  }), 5));
  ground.cull = false;

  const edgeOn = []; // flat banks of mist and light that fade when seen side-on
  // ── Sun shafts: slanting beams of late light through the first stretch of trees ──
  const shafts = { ...common, uSun: { value: NOW.moon }, uShaft: { value: 1 } };
  for (let z = 14; z > -62; z -= R(5, 8)) {
    const m = add(new Mesh(standing, new Material({ uniforms: { ...shafts, uSeed: { value: rnd() }, uFace: { value: 1 } }, vert: S.mistVert, frag: S.shaftFrag, blend: "add" }), 3));
    edgeOn.push(m);
    m.position.set(at(R(-7, 7), z), -0.5, z);
    m.scale.set(R(9, 15), R(13, 18), 1);
  }

  // ── Mist banks ──
  for (let z = 16; z > -200; z -= R(7, 12)) {
    const tall = rnd() < 0.25;
    const m = add(new Mesh(standing, new Material({
      uniforms: { ...common, uOpacity: { value: tall ? R(0.12, 0.2) : R(0.3, 0.55) }, uSeed: { value: rnd() }, uFace: { value: 1 } },
      vert: S.mistVert, frag: S.mistFrag, blend: "normal",
    }), 2));
    m.position.set(at(R(-5, 5), z), tall ? -0.5 : -0.2, z);
    m.scale.set(R(28, 46), tall ? R(9, 14) : R(2.4, 4.5), 1);
    edgeOn.push(m);
  }

  // ── Fireflies ──
  const FF = quality < 1 ? 150 : 240;
  const ffPos = new Float32Array(FF * 3), ffSeed = new Float32Array(FF * 4);
  for (let i = 0; i < FF; i++) {
    ffPos.set([R(-11, 11), R(0.3, 4.8), R(0, 46)], i * 3);
    ffSeed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  const ffMat = new Material({
    uniforms: { uTime: common.uTime, uDrift: common.uDrift, uCamZ: { value: 0 }, uScale: { value: 800 }, uGlow: { value: C.glow }, uNight: common.uNight },
    vert: S.fireflyVert, frag: S.fireflyFrag, blend: "add",
  });
  const points = (pos, seed) => new Geometry({ position: { data: pos, size: 3 }, aSeed: { data: seed, size: 4 } }, { points: true, count: pos.length / 3 });
  add(new Mesh(points(ffPos, ffSeed), ffMat, 8)).cull = false;

  // ── Leaves on the wind, sparks over the fire, and smoke from the chimney ──
  const seeds = (n, x, y0, y1, z) => {
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { pos.set([X(-x, x), X(y0, y1), X(0, z)], i * 3); seed.set([xr(), xr(), xr(), xr()], i * 4); }
    return points(pos, seed);
  };
  const leafMat = new Material({
    uniforms: { ...common, uMoon: { value: NOW.moon }, uCamZ: ffMat.uniforms.uCamZ, uScale: ffMat.uniforms.uScale }, vert: S.leafVert, frag: S.leafFrag, blend: "normal",
  });
  add(new Mesh(seeds(quality < 1 ? 48 : 80, 11, 5, 10, 34), leafMat, 4)).cull = false;
  const sparks = add(new Mesh(seeds(40, 0, 0, 0, 0), new Material({
    uniforms: { uTime: common.uTime, uBreeze: common.uBreeze, uScale: ffMat.uniforms.uScale, uFire: flame.material.uniforms.uFire }, vert: S.sparkVert, frag: S.sparkFrag, blend: "add",
  }), 7));
  sparks.position.copy(flame.position);
  sparks.cull = false;
  const smoke = add(new Mesh(standing, new Material({ uniforms: { ...common, uFace: { value: 1 } }, vert: S.mistVert, frag: S.smokeFrag, blend: "normal" }), 2));
  smoke.scale.set(8, 6.5, 1);
  smoke.position.set(smokeAt.x + 8 * 0.3, smokeAt.y - 0.12, smokeAt.z - 0.1);
  edgeOn.push(smoke);

  // ── Watchers: eyes in the far canopy, seen from the signpost ──
  const WP = 170;
  const wPos = new Float32Array(WP * 2 * 3), wSeed = new Float32Array(WP * 2 * 4);
  for (let i = 0; i < WP; i++) {
    const z = R(-182, -222), x = at(R(-2, 44), z), y = R(1.2, 11);
    const s = [rnd() * 0.95, rnd(), rnd(), rnd()];
    wPos.set([x - 0.11, y, z, x + 0.11, y, z], i * 6);
    wSeed.set([...s, ...s], i * 8);
  }
  const wMat = new Material({
    uniforms: { uTime: common.uTime, uReveal: { value: 0 }, uScale: { value: 800 }, uGlow: { value: C.glow } },
    vert: S.watcherVert, frag: S.watcherFrag, blend: "add",
  });
  const watchers = add(new Mesh(points(wPos, wSeed), wMat, 7));
  watchers.cull = false;

  // ── Eyes in the dark beside the path ──
  const eyes = [];
  for (const z of [-86, -98, -112, -122, -134, -146]) {
    const side = rnd() < 0.5 ? -1 : 1;
    const m = add(new Mesh(flat, new Material({
      uniforms: { uOpen: { value: 0 }, uAlpha: { value: 0 }, uGaze: { value: 0 }, uGlow: { value: C.glow } }, vert: S.eyesVert, frag: S.eyesFrag, blend: "add",
    }), 9));
    const s = R(0.42, 0.62);
    m.position.set(at(side * R(5, 11), z), R(0.45, 2.3), z);
    m.scale.set(s, s / 3, 1);
    facers.push(m);
    eyes.push({ mesh: m, open: 0, alpha: 0, next: R(1, 5), blink: 0, gone: false, shy: 0, gaze: 0, turn: 0, glance: 0 });
  }

  // ── Per-frame update ──
  const tmp = new Vec3();
  const lightSlots = common.uLights.value;
  const ranked = [];
  let revealT = 0;

  const lerpKeys = (n) => {
    let i = 0;
    while (i < TIME.length - 2 && n > TIME[i + 1].n) i++;
    const a = TIME[i], b = TIME[i + 1], k = Math.min(1, Math.max(0, (n - a.n) / (b.n - a.n)));
    for (const key in NOW) {
      if (NOW[key].lerpVectors) NOW[key].lerpVectors(a[key], b[key], k);
      else NOW[key] = a[key] + (b[key] - a[key]) * k;
    }
    common.uFogDensity.value = NOW.density;
    common.uLightDir.value.set(NOW.lx, NOW.ly, 0);
  };
  const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  let night = 0;
  const sun = { x: 0.5, y: 0.5 };       // where the sun or moon is on the screen
  const look = { lift: NOW.lift, gain: NOW.gain, rayTint: NOW.halo, sun, exposure: 1, contrast: 0, saturation: 1, glow: 1, rays: 0, edge: 0.6 };
  let bill = 0, faced = false;          // how far the world has turned to face a wandering walker
  const noted = new Set();
  const once = (id) => { if (!noted.has(id)) { noted.add(id); note(id); } };
  const right = common.uBillRight.value;
  // Where a point dx along a cutout's width lands, once the cutout has turned toward the walker
  const along = (it, dx) => [it.x + dx * (1 - bill) + right.x * dx * bill, it.z + right.z * dx * bill];
  const toScreen = (v, cam) => { tmp.copy(v).project(cam); return { x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight, z: tmp.z, on: tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1 }; };
  // The two hidden ways out, as round hit areas on screen
  const targets = [
    { kind: "hollow", url: "/fun.html", hover: 0, hit: null },
    { kind: "ufo", url: "/fun2.html", hover: 0, hit: null },
  ];
  let leaving = null; // { kind, t } once the walker has gone in

  function update(t, dt, cam, pointer) {
    common.uTime.value = t;
    const camZ = cam.position.z;
    // The wind where the walker stands. It moves the air itself: mist, smoke, flames, light through the crowns
    const here = wind(cam.position.x, camZ - 6, t);
    common.uBreeze.value += (here - common.uBreeze.value) * Math.min(1, dt * 2.5);
    common.uDrift.value += common.uBreeze.value * dt;
    // Each lantern is a small pendulum that the gusts push and let go
    for (const s of swinging) {
      if (s.a !== null && Math.abs(s.item.z - camZ) > 60) continue;
      const push = 0.2 * (wind(s.hook.x, s.hook.z, t) - 0.25);
      if (s.a === null) s.a = push;
      s.v += ((push - s.a) * s.beat * s.beat - s.v * 0.5) * dt;
      s.a += s.v * dt;
      setP1(s.item, 2, s.a);
      for (const c of s.carry) { c.v.x = c.x + Math.sin(s.a) * s.drop; c.v.y = c.y + (1 - Math.cos(s.a)) * s.drop; }
    }
    // The day turns as you walk
    night = nightAt(camZ);
    common.uNight.value = night;
    lerpKeys(night);
    const su = sky.material.uniforms;
    su.uSunH.value = 0.13 - 0.2 * sm(0, 0.42, night);   // the sun sinks behind the ridges by the grove
    su.uSunA.value = 1 - sm(0.36, 0.5, night);
    su.uDusk.value = 1 - sm(0.42, 0.72, night);
    su.uMoonA.value = sm(0.48, 0.75, night);
    shafts.uShaft.value = 1 - sm(0.12, 0.34, night);
    ffMat.uniforms.uCamZ.value = camZ;

    // The sun, then the moon, lights the air around it and throws the rays. The glow moves over
    // from one to the other during blue hour, while both are faint.
    {
      const k = sm(0.48, 0.7, night), low = Math.max(0.01, su.uSunH.value - 0.008), az = 0.42 - 0.27 * k, el = low + (0.26 - low) * k;
      const d = common.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      common.uCam.value.copy(cam.position);
      const v = cam.viewProj, w = v[3] * d.x + v[7] * d.y + v[11] * d.z;
      if (w > 0.05) {
        sun.x = (v[0] * d.x + v[4] * d.y + v[8] * d.z) / w * 0.5 + 0.5;
        sun.y = (v[1] * d.x + v[5] * d.y + v[9] * d.z) / w * 0.5 + 0.5;
      }
      // Rays fade out as their source leaves the view, sets, or is behind the walker
      const off = Math.max(Math.abs(sun.x - 0.5), Math.abs(sun.y - 0.5));
      look.rays = NOW.rays * (w > 0.05 ? 1 - sm(0.5, 0.9, off) : 0) * (night < 0.5 ? 1 - sm(0.3, 0.45, night) : sm(0.68, 0.76, night));
    }
    look.exposure = NOW.exposure; look.contrast = NOW.contrast; look.saturation = NOW.saturation; look.glow = NOW.glow;

    // Lanterns ignite one by one ahead of the walker, then flicker
    for (const l of lights) {
      if (l.ignite !== null && l.target === 0 && camZ - l.ignite < 24 && night > 0.26) { l.target = 1; l.delay = (camZ - l.ignite) > 0 ? R(0, 0.5) : 0; }
      if (l.target > l.lit) {
        if ((l.delay -= dt) > 0) continue;
        l.lit = Math.min(1, l.lit + dt * (0.9 + rnd() * 2) * (rnd() < 0.3 ? 0.2 : 1));
      }
    }
    const wake = sm(0.2, 0.55, night); // the forest's own light comes up as night falls
    for (const l of lights) {
      // Flames waver, and duck now and then; the forest's own light only breathes
      const fl = l.base < 0 ? 0.86 + 0.1 * Math.sin(t * 0.8 + l.seed)
        : 0.82 + 0.13 * waver(t * 2.1 + l.seed) + 0.1 * (waver(t * 7.5 + l.seed * 3) - 0.3) * l.flick - 0.25 * Math.max(0, waver(t * 0.9 + l.seed * 7) - 0.75) * (l.flick - 0.5);
      if (l === fireLight) { l.pos.x = fireX + (waver(t * 3.1) - 0.5) * 0.3; l.pos.y = 0.8 + waver(t * 4.3 + 50) * 0.3; }
      l.now = l.base * l.lit * fl * (l.boost ?? 1) * (l.base < 0 ? wake : 1);
      if (l.item) setP1(l.item, 3, l.lit * fl * (l.boost ?? 1));
      if (l.halo) {
        const d = Math.max(0.5, -(l.halo.mesh.position.z - camZ));
        const fogK = Math.exp(-Math.pow(d * NOW.density, 2));
        // Walking through a glow should not fill the view with it
        l.halo.mesh.material.uniforms.uIntensity.value = l.lit * fl * fogK * (l.boost ?? 1) * (0.25 + 0.75 * sm(1, 9, d));
      }
    }
    {
      const d = Math.max(0, camZ - flame.position.z);
      flame.material.uniforms.uFire.value = fireLight.lit * (0.55 + 0.5 * fireLight.now / fireLight.base) * Math.exp(-Math.pow(d * NOW.density * 0.8, 2));
    }
    // Pick the lights that matter most to the view: near a point a few steps ahead, in reach, and not too faint
    ranked.length = 0;
    tmp.set(cam.position.x - cam.world[8] * 7, cam.position.y, cam.position.z - cam.world[10] * 7);
    for (const l of lights) {
      l.far = l.pos.distanceToSquared(tmp);
      // Lights behind the walker give way to the ones in view
      if ((l.pos.x - cam.position.x) * cam.world[8] + (l.pos.z - cam.position.z) * cam.world[10] > 4) l.far += 500;
      l.far /= Math.sqrt(Math.min(1, Math.abs(l.now) + 0.001));
      if (l.now && l.far < 1300) ranked.push(l);
    }
    ranked.sort((a, b) => a.far - b.far);
    common.uLit.value = ranked.length ? 1 : 0;
    // Each fades out before it loses its place, so none of them ever pops
    const limit = Math.min(1300, ranked[S.MAX_LIGHTS]?.far ?? 1300);
    for (let i = 0; i < S.MAX_LIGHTS; i++) {
      const l = ranked[i];
      if (l) lightSlots[i].set(l.pos.x, l.pos.y, l.pos.z, l.now * sm(0, 0.25, 1 - l.far / limit)); else lightSlots[i].set(0, -100, 0, 0);
    }

    // The sky is drawn by true view direction, so it needs the camera's exact frame
    const e = cam.world, ty = Math.tan((cam.fov * Math.PI) / 360);
    su.uCamRight.value.set(e[0], e[1], e[2]);
    su.uCamUp.value.set(e[4], e[5], e[6]);
    su.uCamFwd.value.set(-e[8], -e[9], -e[10]);
    su.uTanHalf.value.set(ty * cam.aspect, ty, 0);

    // Off the path, cutouts, glows and mist turn to face the walker so nothing is seen edge-on
    common.uBill.value = bill;
    if (bill > 0) {
      right.set(e[0], 0, e[2]).normalize();
      common.uFacing.value.set(-right.z * bill, 0, 1 - bill + right.x * bill).normalize();
      for (const m of facers) m.facing = cam;
      const fz = e[10] / (Math.hypot(e[8], e[10]) || 1); // 1 looking down the path, -1 looking back
      const face = 1 + (sm(0.25, 0.8, Math.abs(fz)) - 1) * bill;
      // Sun shafts slant from the low sun ahead; from behind they would read as flat panes
      const shaftFace = 1 + (sm(0.25, 0.8, fz) - 1) * bill;
      for (const m of edgeOn) m.material.uniforms.uFace.value = m.material.uniforms.uShaft ? shaftFace : face;
      faced = true;
    } else if (faced) {
      for (const m of facers) m.facing = null;
      common.uFacing.value.set(0, 0, 1);
      for (const m of edgeOn) m.material.uniforms.uFace.value = 1;
      faced = false;
    }

    // Banks of mist and light too far off or already behind the walker add nothing, so they are not drawn
    for (const m of edgeOn) {
      const p = m.position, d = -((p.x - e[12]) * e[8] + (p.y - e[13]) * e[9] + (p.z - e[14]) * e[10]);
      const reach = (Math.abs(e[8]) * m.scale.x + Math.abs(e[9]) * m.scale.y * 2) / 2;
      const shaft = m.material.uniforms.uShaft;
      m.visible = d + reach > 1.2 && d - reach < 80 && (!shaft || shaft.value > 0.01);
    }

    // Eyes: blink at random, close when you come close or point at them
    for (const e of eyes) {
      const d = camZ - e.mesh.position.z;
      if (e.gone) { e.alpha = Math.max(0, e.alpha - dt * 3); }
      else {
        if (d < 7.5 && d > -2) e.gone = true;
        const visible = d > 7.5 && d < 46 && camZ < DEEP;
        const target = visible ? 1 : 0;
        e.alpha += (target - e.alpha) * Math.min(1, dt * 0.8);
        if (pointer && e.screen && Math.hypot(pointer.x - e.screen.x, pointer.y - e.screen.y) < 70) e.shy = 2.5;
        e.shy = Math.max(0, e.shy - dt);
        e.next -= dt;
        if (e.next < 0) { e.blink = 0.15; e.next = rnd() < 0.25 ? 0.32 : R(2.5, 7); } // sometimes twice in a row
        e.blink = Math.max(0, e.blink - dt);
      }
      // They glance around, but keep coming back to the walker, and hold still once you are near
      if ((e.glance -= dt) < 0) { e.turn = d > 16 && rnd() < 0.55 ? R(-1, 1) : 0; e.glance = e.turn ? R(0.5, 1.6) : R(1.5, 4); }
      const toward = Math.max(-1, Math.min(1, (cam.position.x - e.mesh.position.x) / 9));
      e.gaze += ((e.turn || toward) - e.gaze) * Math.min(1, dt * 14);
      e.mesh.material.uniforms.uGaze.value = e.gaze;
      const openT = e.gone || e.shy > 0 || e.blink > 0 ? 0 : 1;
      e.open += (openT - e.open) * Math.min(1, dt * (openT ? 5 : 16));
      e.mesh.material.uniforms.uOpen.value = e.open;
      e.mesh.material.uniforms.uAlpha.value = e.alpha * Math.exp(-Math.pow(Math.max(0, d) * 0.022, 2));
      tmp.copy(e.mesh.position).project(cam);
      e.screen = { x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight };
    }

    // The figure: appears in the distance, gone once you get close
    {
      const d = camZ - figZ;
      if (!figState.gone && d < 25) figState.gone = true;
      const target = !figState.gone && d < 46 && camZ < DEEP + 2 ? 1 : 0;
      figState.op += (target - figState.op) * Math.min(1, dt * (figState.gone ? 7 : 0.6));
      setP2(figure, 0, figState.op);
    }

    // The hand lets go of the tree
    {
      const d = camZ - handTreeZ;
      if (!handState.gone && d < 8) handState.gone = true;
      if (handState.gone && handState.t < 1) {
        handState.t = Math.min(1, handState.t + dt * 1.4);
        const e = handState.t * handState.t * (3 - 2 * handState.t);
        hand.x = handState.baseX - e * 1.2;
        moveItem(hand);
        setP2(hand, 0, 1 - e);
      }
    }

    // Watchers open their eyes as you near the signpost
    if (camZ < -104) revealT = Math.min(1, revealT + dt / 7);
    wMat.uniforms.uReveal.value = revealT;

    // The waypost: boards light one by one once its lantern is lit, and answer the pointer
    let hovered = null;
    const corner = (x, y, z) => { tmp.set(x, y, z).project(cam); return [(tmp.x * 0.5 + 0.5) * innerWidth, (-tmp.y * 0.5 + 0.5) * innerHeight, tmp.z]; };
    grove.forEach((b, i) => {
      const it = b.item;
      const l = along(it, -it.w / 2), r = along(it, it.w / 2);
      const a = corner(l[0], it.y + it.h * 0.88, l[1]), c = corner(r[0], it.y + it.h * 0.12, r[1]);
      b.rect = a[2] < 1 && c[2] < 1 ? { x0: a[0], y0: a[1], x1: c[0], y1: c[1] } : null;
      if (b.start === null && postLight.lit > 0.6) { b.start = t + 0.35 + i * 0.28; once("lanterns"); }
      if (b.start !== null && t > b.start) b.lit = Math.min(1, b.lit + dt * 1.6);
      if (pointer && b.lit > 0.5 && b.rect && pointer.x > b.rect.x0 && pointer.x < b.rect.x1 && pointer.y > b.rect.y0 && pointer.y < b.rect.y1) hovered = b;
    });
    if (!hovered && focusId) hovered = grove.find((b) => b.id === focusId && b.lit > 0.2) || null;
    for (const b of grove) {
      const on = b === hovered ? 1 : 0;
      b.hover += (on - b.hover) * Math.min(1, dt * (on ? 10 : 5));
      const flick = 0.93 + 0.09 * waver(t * 3 + b.w * 9);
      setP1(b.item, 3, (0.12 + 0.58 * b.lit + 0.32 * b.hover) * flick);
      setP2(b.item, 2, b.hover * 1.5);
      if (b.link) {
        setP2(b.link.tree, 2, 2.2 + b.hover * 3.2);
        b.link.root.boost = 1 + b.hover * 1.8;
      }
    }

    // ── The Hollow breathes; the saucer only shows itself off the path ──
    const camP = cam.position;
    {
      const T = targets[0];
      const c = toScreen(mouthPos, cam), top = toScreen(mouthTop, cam);
      const dist = Math.hypot(camP.x - mouthPos.x, camP.z - mouthPos.z);
      T.hit = c.z < 1 && dist < 48 ? { x: c.x, y: c.y, r: Math.max(18, Math.hypot(top.x - c.x, top.y - c.y) * 1.25) } : null;
      const breath = 0.5 + 0.5 * Math.sin(t * 0.85);
      const go = leaving?.kind === "hollow" ? Math.min(1, leaving.t / 0.9) : 0;
      setP2(hollow, 2, (0.75 + 0.35 * breath) * (1 + T.hover * 1.4) + go * 4);
      const fogK = Math.exp(-Math.pow(Math.max(0.5, dist) * 0.028, 2));
      hollowHalo.mesh.material.uniforms.uIntensity.value = ((0.16 + 0.12 * breath) * (0.4 + 0.6 * night) + T.hover * 0.35 + go * 1.2) * fogK;
    }
    {
      const T = targets[1];
      const show = sm(0.35, 0.95, bill);
      if (leaving?.kind === "ufo") ufo.rise += dt * (1.2 + ufo.rise * 6);
      saucer.y = UFO.y + Math.sin(t * 1.1) * 0.14 + ufo.rise;
      saucer.x = ufo.baseX + Math.sin(t * 0.37) * 0.12;
      moveItem(saucer);
      setP2(saucer, 0, show);
      setP1(saucer, 3, (0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6), 2)) * (1 + T.hover * 0.5));
      const bp = anchorPos(saucer, "beam");
      beam.position.copy(bp);
      beam.scale.set(1.3, bp.y, 1);
      beam.material.uniforms.uIntensity.value = show * (0.55 + 0.2 * Math.sin(t * 1.7) + T.hover * 0.5 + (leaving?.kind === "ufo" ? 2 : 0)) * (ufo.rise > 0 ? Math.max(0, 1 - ufo.rise * 0.4) : 1);
      ufoHalo.mesh.position.set(saucer.x, saucer.y + 0.35, saucer.z + 0.2);
      ufoHalo.mesh.material.uniforms.uIntensity.value = show * (0.35 + T.hover * 0.4);
      const c = toScreen(new Vec3(saucer.x, saucer.y + saucer.h * 0.45, saucer.z), cam);
      const top = toScreen(new Vec3(saucer.x, saucer.y + saucer.h * 0.95, saucer.z), cam);
      const dist = Math.hypot(camP.x - saucer.x, camP.z - saucer.z);
      T.hit = show > 0.6 && c.z < 1 && dist < 36 ? { x: c.x, y: c.y, r: Math.max(26, Math.hypot(top.x - c.x, top.y - c.y) * 1.9) } : null;
    }
    if (leaving) leaving.t += dt;
    const inHit = (T, x, y) => T.hit && Math.hypot(x - T.hit.x, y - T.hit.y) < T.hit.r;
    if (!hovered && pointer) hovered = targets.find((T) => inHit(T, pointer.x, pointer.y)) || null;
    for (const T of targets) { const on = T === hovered ? 1 : 0; T.hover += (on - T.hover) * Math.min(1, dt * (on ? 6 : 3)); }
    // Glows that are out are not drawn either
    for (const m of facers) { const u = m.material.uniforms, k = u.uIntensity || u.uAlpha || u.uFire; m.visible = !k || k.value > 0.002; }
    watchers.visible = revealT > 0;
    sparks.visible = flame.visible;
    return { hovered };
  }

  return {
    scene, update, look,
    textures: [noise, earth, skins, ...Object.values(groups).map((g) => g.tex)],
    // Which board (if any) sits under a screen point; used for taps
    pick(x, y) {
      return grove.find((b) => b.lit > 0.5 && b.rect && x > b.rect.x0 && x < b.rect.x1 && y > b.rect.y0 && y < b.rect.y1)
        || targets.find((T) => T.hit && Math.hypot(x - T.hit.x, y - T.hit.y) < T.hit.r) || null;
    },
    // Wandering: how far the world has turned toward the walker (0 on the path, 1 off it)
    setWander(b) { bill = b; },
    // Where the saucer hangs, so a walker back from the void can turn to face it
    ufoSpot: { x: saucer.x, z: UFO.z },
    // Step into the Hollow or under the saucer; the world plays its part, the page does the rest
    leave(kind) { if (!leaving) leaving = { kind, t: 0 }; },
    // Which hidden way out (if any) a wandering walker is standing in
    near(x, z) {
      if (Math.hypot(x - mouthPos.x, z - mouthPos.z) < 1.7) return targets[0];
      if (bill > 0.9 && Math.hypot(x - saucer.x, z - saucer.z) < 1.6) return targets[1];
      return null;
    },
    // Keep a walker out of trunks, walls and the fire, and inside the forest
    collide(x, z, r = 0.4) {
      z = Math.min(24, Math.max(-157, z));
      const px = pathX(z);
      x = px + Math.min(15, Math.max(-15, x - px));
      for (const c of colliders) {
        const dz = z - c.z;
        if (Math.abs(dz) > c.r + r) continue;
        const dx = x - c.x, d = Math.hypot(dx, dz), min = c.r + r;
        if (d < min && d > 1e-4) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
      }
      return [x, z];
    },
    focus(id) { focusId = id; },
    setSize(h, pr, fovY) {
      const scale = (h * pr) / (2 * Math.tan((fovY * Math.PI) / 360));
      ffMat.uniforms.uScale.value = scale;
      wMat.uniforms.uScale.value = scale;
    },
    igniteNear(camZ) {
      if (nightAt(camZ) <= 0.26) return;
      for (const l of lights) if (l.ignite !== null && camZ - l.ignite < 24) { l.target = 1; l.delay = Math.max(0, (camZ - l.ignite)) * 0.09 + 0.5; }
    },
  };
}
