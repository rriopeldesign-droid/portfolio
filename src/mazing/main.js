// main.js: the walkthrough on the Mazing homepage. A house draws itself, the visitor steps into its living room,
// the furniture moves to the sides of the screen, and from there everything can be placed, viewed and configured.
import { Vector3, Color, Plane, Group } from "three";
import { createStage, smooth } from "./stage.js";
import { buildHouse, ROOM, HOUSE_BOX } from "./house.js";
import { Room, Piece } from "./room.js";
import { CATALOG, bake } from "./furniture.js";
import { createScan } from "./scan.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const TYPES = Object.keys(CATALOG), LEFT = TYPES.filter((t) => CATALOG[t].side === "left"), RIGHT = TYPES.filter((t) => CATALOG[t].side === "right");
const icon = (id) => `<svg class="mz-icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const cm = (m) => `${Math.round(m * 100)} cm`;

// ── Three ways to furnish the room. The first is the one you see in the house ──
const WALLS = [{ id: "chalk", label: "Chalk", hex: "#f1eadf" }, { id: "blush", label: "Blush", hex: "#e3c4b0" }, { id: "sage", label: "Sage", hex: "#b9bfa5" }, { id: "night", label: "Night", hex: "#3a3f73" }];
const FLOORS = [{ id: "oak", label: "Oak", hex: "#c9a57a" }, { id: "walnut", label: "Walnut", hex: "#7a5238" }, { id: "stone", label: "Stone", hex: "#ddd6ca" }];
const Z = ROOM.z0 + 0.095, X = ROOM.x0 + 0.095, PI = Math.PI;
const STYLES = [
  { name: "Vienna morning", wall: "chalk", floor: "oak", eve: false, items: [
    ["rug", { x: 0.05, z: -0.35 }], ["sofa", { x: -0.25, z: Z + 0.47 }], ["coffee", { x: -0.15, z: -0.42, ry: 0.12 }], ["armchair", { x: 1.75, z: 0.35, ry: -2.05 }],
    ["side", { x: 1.38, z: -2.02 }], ["mushroom", { x: 1.38, z: -2.02, on: "side" }], ["arc", { x: 2.5, z: -1.95, ry: PI }], ["ficus", { x: -2.42, z: -1.95, ry: 0.4 }],
    ["sideboard", { x: X + 0.22, z: 1.52, ry: PI / 2 }], ["snake", { x: X + 0.22, z: 2.02, on: "sideboard" }], ["picture", { x: -0.25, y: 1.72 }], ["pendant", { x: -0.15, z: -0.4 }] ] },
  { name: "Evening in", wall: "blush", floor: "walnut", eve: true, items: [
    ["rug", { x: 0.35, z: 0.05, cfg: { pattern: "clay", shape: "round" } }], ["sofa", { x: 0.35, z: Z + 0.47, cfg: { size: "corner", fabric: "velvet", color: "olive", wood: "walnut" } }], ["coffee", { x: 0.75, z: -0.1, ry: 0.4, cfg: { top: "walnut" } }],
    ["armchair", { x: 2.1, z: 0.95, ry: -2.3, cfg: { fabric: "leather", color: "clay", wood: "walnut" } }], ["arc", { x: -1.95, z: -2.12, cfg: { shade: "clay", metal: "brass" } }], ["ficus", { x: 2.35, z: -1.95, cfg: { pot: "clay" } }],
    ["sideboard", { x: X + 0.22, z: 1.52, ry: PI / 2, cfg: { wood: "walnut", metal: "brass" } }], ["mushroom", { x: X + 0.22, z: 1.0, on: "sideboard" }], ["snake", { x: X + 0.22, z: 2.05, on: "sideboard", cfg: { pot: "white" } }],
    ["picture", { x: 0.0, y: 1.74, cfg: { art: "line", wood: "black" } }], ["picture", { x: 0.95, y: 1.74, cfg: { art: "arch", wood: "black" } }], ["pendant", { x: 0.75, z: -0.1, cfg: { size: "l", metal: "black" } }] ] },
  { name: "Gallery blue", wall: "sage", floor: "stone", eve: false, items: [
    ["rug", { x: -0.2, z: 0.35, ry: 0, cfg: { pattern: "arch" } }], ["sofa", { x: 0.9, z: -0.95, ry: 0, cfg: { size: "two", fabric: "velvet", color: "night", wood: "black" } }], ["armchair", { x: -1.75, z: 0.55, ry: 1.75, cfg: { fabric: "boucle", color: "cream", wood: "black" } }], ["armchair", { x: 0.5, z: 1.75, ry: PI, cfg: { fabric: "boucle", color: "cream", wood: "black" } }],
    ["coffee", { x: 0.1, z: 0.45, ry: -0.2, cfg: { top: "marble" } }], ["sideboard", { x: -0.6, z: Z + 0.22, cfg: { wood: "black", metal: "brass" } }], ["snake", { x: -1.15, z: Z + 0.22, on: "sideboard", cfg: { pot: "clay" } }], ["mushroom", { x: 0.0, z: Z + 0.22, on: "sideboard", cfg: { shade: "night" } }],
    ["picture", { x: -0.6, y: 1.62, cfg: { art: "arch", wood: "oak" } }], ["ficus", { x: 2.4, z: -1.9, cfg: { pot: "night" } }], ["arc", { x: 2.4, z: -0.55, ry: PI, cfg: { shade: "night", metal: "chrome" } }], ["side", { x: -2.4, z: 1.55, cfg: { top: "travertine" } }] ] },
];
const FACE = { sofa: [0.5, 0.3], armchair: [0.55, 0.3], coffee: [0.5, 0.42], side: [0.5, 0.35], sideboard: [0.5, 0.22], rug: [0.3, 0.85], arc: [0.35, 0.14], pendant: [0.4, 0.05], mushroom: [0.4, 0.2], ficus: [0.4, 0.16], snake: [0.4, 0.2], picture: [0.4, 0.05] };
const THUMB_ZOOM = { pendant: 1.12, sofa: 1.08, coffee: 1.1, arc: 1.12 };

export function mount(root) {
  const $ = (s) => root.querySelector(s), canvas = $("[data-canvas]"), pin = $("[data-pin]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = Math.min(screen.width, screen.height) < 760;
  let stage; try { stage = createStage(canvas, { small }); } catch { root.classList.add("no-3d"); return null; }
  const { scene, camera, S } = stage, house = buildHouse(), room = new Room(scene), scan = createScan(scene); scene.add(house.root);

  const st = {
    T: reduce.matches ? 99 : 0, q: 0, qv: 0, p: 0, mode: "room", inside: false, unpacked: false, busy: false, touched: false, eve: 0, eveGoal: 0, studio: 0, studioGoal: 0, close: 0, closeGoal: 0,
    style: 0, orbit: { az: 0, el: 0, gaz: 0, gel: 0 }, tilt: { x: 0, y: 0, gx: 0, gy: 0 }, spin: 0, spinV: 0, scanK: 3, scanPlay: false, drag: null, focus: null, wipe: null, flights: [], spawns: [], dirty: true, visible: true, last: 0, shot: null, wall: new Color(WALLS[0].hex), wallGoal: new Color(WALLS[0].hex), floor: "oak", raf: 0, started: false,
  };
  // One frame is ever waiting at a time. While a frame is being drawn, wake() only marks the next one as needed and the
  // loop asks for it when it ends. Asking twice would double the work every frame.
  let drawing = false; const wake = () => { st.dirty = true; if (!drawing && !st.raf && st.visible) { st.last = performance.now(); st.raf = requestAnimationFrame(tick); } };
  const say = (t) => { $("[data-live]").textContent = t; };

  // ── The living room as you first see it ──
  const spawn = ([type, o], delay = 0) => { const run = () => { const on = o.on && room.pieces.find((p) => p.type === o.on && !p.leaving), p = room.add(type, { ...o, on, cfg: o.cfg }, true); p.delay = 0; return p; }; if (!delay) return run(); st.spawns.push({ at: delay, run }); return null; };
  const furnish = (i) => STYLES[i].items.map((it) => spawn(it));
  furnish(0).forEach((p, i) => { p.intro = 2.0 + i * 0.09; p.free = true; p.scale = 0.0001; });

  // ── Trays ──
  const cards = {}, tray = (list, side) => { const ul = $(`[data-tray="${side}"]`); list.forEach((t) => { const c = el(`<li><button class="r-card" type="button" data-type="${t}"><canvas width="224" height="224" aria-hidden="true"></canvas><span>${CATALOG[t].name}</span></button></li>`); ul.append(c); cards[t] = c.firstChild; }); };
  tray(LEFT, "left"); tray(RIGHT, "right");
  const thumbs = [...TYPES];
  const drawThumb = () => { const t = thumbs.shift(), d = CATALOG[t], m = bake(d.build(d.defaults).group), hold = new Group(); hold.add(m); if (t === "pendant") { m.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = [new Plane(new Vector3(0, -1, 0), 2.28)]; }); } stage.thumb(hold, cards[t].querySelector("canvas"), { az: FACE[t][0], el: FACE[t][1], zoom: THUMB_ZOOM[t] || 1, top: t === "pendant" ? 2.28 : 0 }); m.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); if (!thumbs.length) root.classList.add("has-thumbs"); };

  // ── Room settings ──
  const swatches = (name, list, fn) => { const box = $(`[data-set="${name}"]`); list.forEach((v, i) => { const b = el(`<button type="button" class="r-dot" aria-pressed="${!i}" aria-label="${v.label} ${name}" title="${v.label}" style="--c:${v.hex}"></button>`); b.onclick = () => { fn(v.id); st.touched = true; }; b.dataset.id = v.id; box.append(b); }); };
  const press = (name, id) => $(`[data-set="${name}"]`).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === id));
  const setWall = (id) => { st.wallGoal.set(WALLS.find((w) => w.id === id).hex); press("wall", id); wake(); };
  const setFloor = (id) => { if (st.floor === id) return; st.floor = id; house.living.material.dispose(); house.living.material = house.floors[id](); press("floor", id); wake(); };
  const setEve = (on) => { st.eveGoal = on ? 1 : 0; $("[data-day]").setAttribute("aria-checked", on); root.classList.toggle("is-eve", on); wake(); };
  swatches("wall", WALLS, setWall); swatches("floor", FLOORS, setFloor);
  $("[data-day]").onclick = () => { setEve(!st.eveGoal); say(st.eveGoal ? "Evening. The lamps are on." : "Daylight."); };

  const clearRoom = () => { room.select(null); [...room.pieces].forEach((p) => room.remove(p)); st.spawns.length = 0; };
  const style = (i) => { st.touched = true; st.style = i; clearRoom(); const s = STYLES[i]; setWall(s.wall); setFloor(s.floor); setEve(s.eve); s.items.forEach((it, j) => spawn(it, 0.32 + j * 0.075)); say(`${s.name}. ${s.items.length} pieces placed.`); $("[data-style-name]").textContent = s.name; wake(); };
  $("[data-style]").onclick = () => style(st.styled ? (st.style + 1) % STYLES.length : (st.styled = true, 1));
  $("[data-clear]").onclick = () => { st.touched = true; clearRoom(); say("The room is empty."); wake(); };

  // ── Selection toolbar ──
  const bar = $("[data-bar]");
  room.onSelect = (p) => { syncList(); if (!p) { bar.classList.remove("is-on"); return; } bar.querySelector("[data-bar-name]").textContent = p.def.name; bar.querySelectorAll("[data-turn]").forEach((b) => { b.hidden = ["wall", "ceiling"].includes(p.def.place); }); wake(); };
  const turnBy = (p, a) => { const step = PI / 12; room.rotate(p, Math.round((p.goal.ry + a) / step) * step); p.impulse(0.4); st.touched = true; wake(); };
  bar.onclick = (e) => { const b = e.target.closest("button"), p = room.selected; if (!b || !p) return; if (b.dataset.turn) turnBy(p, b.dataset.turn * PI / 4); else if (b.dataset.act === "remove") remove(p); else if (b.dataset.act === "copy") place(p.type, p.cfg); else if (b.dataset.act === "config") setMode("config", p); else if (b.dataset.act === "model") setMode("model", p); };
  const remove = (p) => { const n = p.def.name; room.remove(p); st.touched = true; syncList(); say(`${n} removed.`); wake(); };
  function place(type, cfg) {
    if (room.pieces.length >= 24) { say("The room is full. Remove something first."); toast("The room is full. Remove something first."); return null; }
    const p = new Piece(type, cfg); if (!room.findSpot(p)) { p.destroy(); toast("No free spot for that one. Move something first."); say("No free spot. Move something first."); return null; }
    room.pieces.push(p); room.group.add(p.root); p.snap(); p.scale = 0.02; p.lift = 0.5; if (p.def.place === "ceiling" || p.def.place === "wall") p.lift = 0.12; p.land = true; st.touched = true; room.select(p); syncList(); say(`${p.def.name} placed.`); wake(); return p;
  }
  let toastT; const toast = (t) => { const n = $("[data-toast]"); n.textContent = t; n.classList.add("is-on"); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove("is-on"), 2600); };

  // ── The same room as a list, for the keyboard and screen readers ──
  const list = $("[data-list]");
  function syncList() { const alive = room.pieces.filter((p) => !p.leaving); list.querySelectorAll("button").forEach((b) => { if (!alive.some((p) => String(p.id) === b.dataset.id)) b.parentNode.remove(); }); alive.forEach((p) => { let b = list.querySelector(`[data-id="${p.id}"]`); if (!b) { const li = el(`<li><button type="button" data-id="${p.id}">${p.def.name}</button></li>`); list.append(li); b = li.firstChild; b.onfocus = () => { if (st.mode === "room") room.select(p); wake(); }; } b.setAttribute("aria-pressed", room.selected === p); }); }
  function nudge(e, p) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.shiftKey ? 0.4 : 0.1; if (d || /^r$/i.test(e.key)) room.select(p);
    if (d) { st.touched = true; if (p.def.place === "wall") room.hang(p, p.u + d[0] * k * (p.wall === "left" ? -1 : 1), p.goal.y - d[1] * k); else if (p.on) { p.on.x += d[0] * k * 0.6; p.on.z += d[1] * k * 0.6; const b = p.on.piece.boxes[0]; p.on.x = clamp(p.on.x, -b.w / 2 + 0.15, b.w / 2 - 0.15); p.on.z = clamp(p.on.z, -b.d / 2 + 0.13, b.d / 2 - 0.13); room.carry(p.on.piece); } else room.moveTo(p, p.goal.x + d[0] * k, p.goal.z + d[1] * k); }
    else if (e.key === "r" || e.key === "R") { turnBy(p, e.shiftKey ? -PI / 12 : PI / 12); say(`${p.def.name} turned.`); }
    else if (e.key === "Delete" || e.key === "Backspace") { const b = document.activeElement?.closest?.("li")?.nextElementSibling?.firstChild; remove(p); b?.focus?.(); }
    else if (e.key === "Escape") room.select(null); else return;
    e.preventDefault(); wake();
  }
  root.addEventListener("keydown", (e) => { if (!st.inside) return; if (st.mode !== "room") { if (e.key === "Escape") { setMode("room"); $('[data-mode="room"]').focus(); } return; } const id = e.target.closest?.("[data-id]"), p = id && room.pieces.find((q) => String(q.id) === id.dataset.id); if (p) nudge(e, p); else if (room.selected && (e.target === document.body || e.target === root)) nudge(e, room.selected); });
  document.addEventListener("keydown", (e) => { if (st.inside && st.mode === "room" && room.selected && document.activeElement === document.body && ["r", "R", "Delete", "Backspace", "Escape", "ArrowLeft", "ArrowRight"].includes(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) nudge(e, room.selected); });

  // ── Modes ──
  const modeBtns = [...root.querySelectorAll("[data-mode]")];
  function setMode(m, piece) {
    if (!st.inside && m !== "room") return; if (m === st.mode && !piece) return; const was = st.mode; if (was === "model" && m !== "model") leaveModel();
    let p = piece || (m === "room" ? null : (was !== "room" && st.focus && !st.focus.leaving ? st.focus : null) || room.selected || room.pieces.find((q) => q.type === "sofa" && !q.leaving) || room.pieces.find((q) => !q.leaving));
    if (m !== "room" && !p) p = place("sofa"); room.select(null); st.mode = m; root.dataset.mode = m; st.orbit.gaz = st.orbit.gel = 0; st.closeGoal = m === "config" ? 1 : 0; st.studioGoal = m === "model" ? 1 : 0;
    modeBtns.forEach((b) => b.setAttribute("aria-checked", b.dataset.mode === m)); if (m === "room") { st.focus = null; if (was !== "room") say("Room designer."); } else focusOn(p); syncCards(); wake();
  }
  modeBtns.forEach((b, i) => { b.onclick = () => setMode(b.dataset.mode); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const n = modeBtns[(i + d + modeBtns.length) % modeBtns.length]; n.focus(); setMode(n.dataset.mode); } }; });
  const syncCards = () => TYPES.forEach((t) => { cards[t].classList.toggle("is-current", st.mode !== "room" && st.focus?.type === t); });
  function focusOn(p) {
    if (st.mode === "model") { if (st.focus && st.focus !== p) sendHome(st.focus); st.focus = p; enterModel(p); } else { st.focus = p; p.impulse(0.4); panel(p); }
    syncCards(); wake();
  }

  // 3D model: everything else steps aside and the piece moves to the turntable
  const sendHome = (p) => { if (p.home) { Object.assign(p.goal, p.home); p.home = null; } p.clip.constant = 1e4; p.scaleGoal = 0; };
  function enterModel(p) {
    room.pieces.forEach((q) => { if (q !== p) { q.scaleGoal = 0; } }); if (!p.home) p.home = { ...p.goal }; p.scaleGoal = 1; p.root.scale.setScalar(1);
    scan.load(p, (az, cv) => { const m = p.model, par = m.parent, hold = new Group(); if (p.type === "pendant") { p.clip.constant = 2.28; } hold.add(m); stage.thumb(hold, cv, { az, el: 0.26, zoom: 0.95, top: p.type === "pendant" ? 2.28 : 0 }); par.add(m); p.clip.constant = 1e4; }, stage.render);
    Object.assign(p.goal, { x: 0, z: 0, y: scan.state.pad }); p.center = scan.state.size;  st.spin = 0; st.spinV = 0;
    $("[data-model-name]").textContent = p.def.name; $("[data-model-size]").textContent = `${[p.center.w, p.center.d, p.center.h].map((v) => Math.round(v * 100)).join(" × ")} cm`;
    if (reduce.matches) setScan(3); else { setScan(0); playScan(1.5); } say(`${p.def.name} as a 3D model. Drag to turn it.`);
  }
  function leaveModel() { stopScan(); const p = st.focus; scan.set(3); room.pieces.forEach((q) => { if (q.home) { Object.assign(q.goal, q.home); q.home = null; } q.clip.constant = 1e4; q.scaleGoal = 1; }); if (p) { scan.clear(); } }
  const range = $("[data-scan]"), STAGES = ["Product photos", "Point cloud", "3D mesh", "Finished model"];
  const steps = [...$("[data-scan-steps]").querySelectorAll("button")], playBtn = $("[data-scan-play]"); let stepNow = -1;
  function setScan(k, from) {
    st.scanK = k; scan.set(k); if (!from) range.value = String(k); range.style.setProperty("--p", (k / 3).toFixed(4));
    const n = Math.round(k); if (n !== stepNow) { stepNow = n; range.setAttribute("aria-valuetext", STAGES[n]); steps.forEach((b, i) => { b.setAttribute("aria-pressed", i === n); b.classList.toggle("is-done", i <= n); }); }
    playLabel(); wake();
  }
  // It plays by itself, resting on each step. The button pauses and replays; picking a step or dragging the slider takes over.
  let playNow = ""; const playLabel = () => { const v = st.scanPlay === "auto" ? "Pause" : st.scanK >= 3 ? "Replay" : "Play"; if (v !== playNow) { playNow = v; playBtn.dataset.state = v; playBtn.setAttribute("aria-label", v); playBtn.title = v; } };
  function stopScan() { st.scanPlay = false; st.scanHold = 0; playLabel(); }
  function playScan(hold) { if (st.scanK >= 3) setScan(0); st.scanPlay = "auto"; st.scanTo = Math.min(3, Math.floor(st.scanK + 0.001) + 1); st.scanV = 0.85; st.scanHold = hold; playLabel(); wake(); }
  function goScan(to) { if (reduce.matches) { stopScan(); setScan(to); return; } st.scanPlay = "to"; st.scanTo = to; st.scanV = Math.max(1.1, Math.abs(to - st.scanK) / 1.3); st.scanHold = 0; playLabel(); wake(); }
  playBtn.onclick = () => { if (st.scanPlay === "auto") stopScan(); else playScan(st.scanK % 1 ? 0 : 0.5); };
  range.onpointerdown = stopScan; range.oninput = () => { stopScan(); setScan(+range.value, true); };
  // Let go anywhere and it settles on the nearest step
  range.onpointerup = range.onpointercancel = range.onchange = () => { if (!st.scanPlay && st.scanK % 1) goScan(Math.round(st.scanK)); };
  range.onkeydown = (e) => { const to = { ArrowRight: Math.floor(st.scanK + 0.001) + 1, ArrowUp: Math.floor(st.scanK + 0.001) + 1, ArrowLeft: Math.ceil(st.scanK - 0.001) - 1, ArrowDown: Math.ceil(st.scanK - 0.001) - 1, Home: 0, End: 3 }[e.key]; if (to === undefined) return; e.preventDefault(); goScan(clamp(to, 0, 3)); };
  steps.forEach((b) => { b.onclick = () => goScan(+b.dataset.step); });

  // Configurator: options in a panel, and each change wipes across the piece
  const opts = $("[data-options]");
  function panel(p) {
    $("[data-config-name]").textContent = p.def.name; opts.replaceChildren();
    p.def.options.forEach((o) => { const cur = o.values.find((v) => v.id === p.cfg[o.id]), f = el(`<fieldset class="r-opt"><legend>${o.label} <span>${cur.label}</span></legend><div class="r-opt-row r-opt-row--${o.kind}"></div></fieldset>`), row = f.lastChild;
      o.values.forEach((v) => { const b = el(o.kind === "swatch" ? `<button type="button" class="r-dot r-dot--lg" title="${v.label}" aria-label="${v.label}" style="--c:${v.hex}"></button>` : `<button type="button" class="r-chip">${v.label}</button>`); b.setAttribute("aria-pressed", v.id === p.cfg[o.id]); b.onclick = () => { if (p.cfg[o.id] === v.id) return; row.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); f.querySelector("legend span").textContent = v.label; restyle(p, { [o.id]: v.id }); say(`${o.label}: ${v.label}`); }; row.append(b); }); opts.append(f); });
    const n = p.def.options.reduce((a, o) => a * o.values.length, 1); $("[data-config-count]").textContent = n > 1 ? `${n} versions of this piece, all from one 3D model.` : "";
  }
  const finishWipe = () => { const w = st.wipe; if (!w) return; w.old.removeFromParent(); w.old.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); w.p.clip.normal.set(0, -1, 0); w.p.clip.constant = 1e4; st.wipe = null; };
  function restyle(p, change) {
    finishWipe(); st.touched = true; const oldClip = p.clip; Object.assign(p.cfg, change); const old = p.build(); p.impulse(0.35);
    if (!room.resolve(p)) toast("That size needs more space. Move something first."); room.carry(p);
    const dir = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0); st.wipe = { p, old, oldClip, dir, t: reduce.matches ? 1 : 0, r: p.radius() + 0.45 }; wake();
  }

  // ── Stepping inside ──
  const enterInside = () => { st.inside = true; root.classList.add("is-inside"); if (!st.unpacked) unpack(); };
  const leaveInside = () => { if (st.mode !== "room") setMode("room"); room.select(null); st.inside = false; root.classList.remove("is-inside"); if (st.drag) st.drag = null; if (!st.touched && st.unpacked) repack(); };
  const stays = (p) => p.type === "sofa" || p.type === "rug";
  function unpack() {
    st.unpacked = true; root.classList.add("is-unpacking"); while (thumbs.length) drawThumb();
    const go = room.pieces.filter((p) => !stays(p) && !p.leaving); TYPES.forEach((t) => cards[t].classList.toggle("is-in", reduce.matches));
    if (reduce.matches) { go.forEach((p) => room.remove(p)); root.classList.remove("is-unpacking"); syncList(); return; }
    // Sofa and rug stay, so there is something to grab at once. Everything else lifts off and flies to its card.
    go.forEach((p) => { p.on = null; p.free = true; }); go.sort((a, b) => a.goal.x - b.goal.x).forEach((p, i) => st.flights.push({ p, type: p.type, t: -0.12 - i * 0.085, from: p.root.position.clone(), ry: p.root.rotation.y }));
    setTimeout(() => ["sofa", "rug"].forEach((t) => cards[t].classList.add("is-in")), 500);
  }
  const repack = () => { st.unpacked = false; st.flights.forEach((f) => f.p.destroy()); st.flights.length = 0; root.classList.remove("is-unpacking"); [...room.pieces].filter((p) => !stays(p)).forEach((p) => { room.pieces = room.pieces.filter((q) => q !== p); p.destroy(); }); STYLES[0].items.filter(([t]) => t !== "sofa" && t !== "rug").forEach((it, i) => { spawn(it, 0.04 + i * 0.05); }); };
  const ray = new Vector3(), dest = new Vector3(), fwd = new Vector3();
  function fly(dt) {
    if (!st.flights.length) return false; const pr = canvas.getBoundingClientRect(); camera.getWorldDirection(fwd);
    st.flights = st.flights.filter((f) => {
      f.t += dt / 0.95; if (f.t < 0) return true; const k = clamp(f.t), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, r = cards[f.type].getBoundingClientRect(), p = f.p, size = p.size();
      const cx = clamp(r.left + r.width / 2, 10, innerWidth - 10), cy = r.top + r.height * 0.42; ray.set(((cx - pr.left) / pr.width) * 2 - 1, -((cy - pr.top) / pr.height) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
      const D = 5.2; dest.copy(camera.position).addScaledVector(ray, D / ray.dot(fwd)); const perPx = (2 * D * Math.tan((26 * PI) / 360)) / S.h, sc = (r.height * 0.55 * perPx) / Math.max(size.w, size.h, size.d);
      p.root.position.lerpVectors(f.from, dest, e); p.root.position.y += Math.sin(k * PI) * 0.55; p.scale = p.scaleGoal = lerp(1, sc, e); p.root.rotation.y = f.ry + e * 1.2; for (const m of p.shadow.children) m.visible = k < 0.1;
      if (k > 0.86) cards[f.type].classList.add("is-in"); if (k >= 1) { room.pieces = room.pieces.filter((q) => q !== p); p.destroy(); syncList(); if (st.flights.length === 1) { root.classList.remove("is-unpacking"); setTimeout(() => { if (st.inside && !room.selected && st.mode === "room") { room.select(room.pieces.find((q) => q.type === "sofa") || null); wake(); } }, 260); } return false; }
      return true;
    }); return true;
  }

  // ── Pointer: grab, drag, turn, look around ──
  const ndc = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1]; };
  const aimAt = (e) => room.aim(camera, ...ndc(e)), active = () => st.inside && !st.flights.length;
  const angleTo = (p) => { const f = room.floorAt((p.on ? p.on.piece.top : 0) + 0.03); return f ? Math.atan2(f.x - p.goal.x, f.z - p.goal.z) : p.goal.ry; };
  const overTray = (e) => [...root.querySelectorAll(".r-tray")].some((t) => { const r = t.getBoundingClientRect(); return r.width && e.clientX > r.left - 4 && e.clientX < r.right + 4 && e.clientY > r.top - 4 && e.clientY < r.bottom + 4; });
  function grab(e, p, point) { const d = (st.drag = { kind: "move", p, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, y: point ? point.y : 0, dx: 0, dz: 0 }); if (p.def.place === "wall") { const w = room.wallAt(); if (w && w.wall === p.wall) { d.dx = p.u - w.u; d.dz = p.goal.y - w.v; } } else { d.y = clamp(d.y, 0, 1.9); const f = room.floorAt(d.y); if (f) { d.dx = p.goal.x - f.x; d.dz = p.goal.z - f.z; } } return d; }
  function follow(e) {
    const d = st.drag, p = d.p; aimAt(e); d.out = overTray(e); p.scaleGoal = d.out ? 0.45 : 1; root.classList.toggle("is-dropping", d.out);
    if (p.def.place === "wall") { const w = room.wallAt(); if (w) { p.wall = w.wall; room.hang(p, w.u + d.dx, w.v + d.dz); } }
    else {
      if (p.def.place === "top") { const t = room.tableUnder(); if (t && t.piece !== p) { const c = Math.cos(t.piece.goal.ry), s = Math.sin(t.piece.goal.ry); p.goal.x = t.piece.goal.x + t.x * c + t.z * s; p.goal.z = t.piece.goal.z - t.x * s + t.z * c; room.seat(p, t.piece); p.ok = true; return wake(); } p.on = null; p.goal.y = 0; }
      const f = room.floorAt(d.y); if (f) room.moveTo(p, clamp(f.x + d.dx, -6, 6), clamp(f.z + d.dz, -6, 6));
    } wake();
  }
  function onDown(e) {
    if (e.button > 0 || st.drag) return; if (!active()) { if (!st.inside) { st.drag = { kind: "orbit", id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; canvas.setPointerCapture(e.pointerId); } return; }
    canvas.setPointerCapture(e.pointerId); aimAt(e);
    if (st.mode === "room") { const h = room.pick(); if (h?.knob) { st.drag = { kind: "turn", p: h.piece, id: e.pointerId, a: h.piece.goal.ry - angleTo(h.piece), sx: e.clientX, sy: e.clientY }; root.classList.add("is-grabbing"); return; } if (h) { room.select(h.piece); grab(e, h.piece, h.point); root.classList.add("is-grabbing"); wake(); return; } }
    st.drag = { kind: st.mode === "model" ? "spin" : "orbit", id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, empty: true };
  }
  function onMove(e) {
    const d = st.drag;
    if (!d) { if (e.pointerType === "mouse") { const [x, y] = ndc(e); st.tilt.gx = x; st.tilt.gy = y; if (!st.inside) { if (st.T > 1) wake(); } else if (active() && st.mode === "room") { aimAt(e); const h = room.pick(); canvas.style.cursor = h ? (h.knob ? "ew-resize" : "grab") : "default"; } else canvas.style.cursor = "grab"; } return; }
    if (d.id !== e.pointerId) return; const far = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
    if (d.kind === "move") { if (!d.moved && far < 5) return; if (!d.moved) { d.moved = true; d.p.liftGoal = d.p.def.place === "wall" ? 0.05 : d.p.def.place === "ceiling" ? 0 : d.p.def.place === "rug" ? 0.02 : 0.075; bar.classList.remove("is-on"); st.touched = true; } follow(e); }
    else if (d.kind === "turn") { aimAt(e); const step = PI / 12, raw = angleTo(d.p) + d.a, snapd = Math.round(raw / step) * step; room.rotate(d.p, e.shiftKey ? raw : Math.abs(raw - snapd) < 0.075 ? snapd : raw); d.moved = true; st.touched = true; wake(); }
    else { const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; if (d.kind === "spin") { st.spin += dx * 0.0095; const el = Math.max(8, e.timeStamp - (d.t || e.timeStamp - 16)) / 1000; d.t = e.timeStamp; st.spinV = clamp(lerp(st.spinV, (dx * 0.0095) / el, 0.6), -3.6, 3.6); st.orbit.gel = clamp(st.orbit.gel + dy * 0.003, -0.3, 0.7); } else { const lim = st.inside ? (st.mode === "config" ? 0.7 : 0.62) : 0.85; st.orbit.gaz = clamp(st.orbit.gaz - dx * 0.0042, -lim, lim); if (e.pointerType === "mouse") st.orbit.gel = clamp(st.orbit.gel + dy * 0.0028, -0.2, 0.5); } wake(); }
  }
  function onUp(e) {
    const d = st.drag; if (!d || d.id !== e.pointerId) return; st.drag = null; if (d.kind === "spin" && e.timeStamp - (d.t || 0) > 90) st.spinV = 0; root.classList.remove("is-grabbing", "is-dropping", "is-carrying");
    if (d.kind === "move") { const p = d.p; p.liftGoal = 0; if (d.out) { remove(p); } else { if (d.moved) { p.impulse(-1.5); if (p.ok === false) { if (d.fresh || !room.findSpot(p)) { toast("No free spot there."); remove(p); } else p.ok = true; } } p.scaleGoal = 1; } }
    else if (d.empty && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) room.select(null); wake();
  }
  canvas.addEventListener("pointerdown", onDown); canvas.addEventListener("pointermove", onMove); canvas.addEventListener("pointerup", onUp); canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", () => { st.tilt.gx = st.tilt.gy = 0; if (!st.inside) wake(); });
  // On touch screens the page still scrolls, unless the finger lands on something that can be moved
  canvas.addEventListener("touchstart", (e) => { if (!active() || e.touches.length > 1) return; if (st.mode !== "room") { return; } const t = e.touches[0]; aimAt(t); if (room.pick()) e.preventDefault(); }, { passive: false });

  // Dragging out of a tray. A tap or Enter places the piece in a sensible spot instead.
  Object.values(cards).forEach((c) => {
    let start = null;
    c.addEventListener("pointerdown", (e) => { if (e.button > 0 || !active()) return; start = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    c.addEventListener("pointermove", (e) => { if (!start || st.mode !== "room" || start.id !== e.pointerId) return; if (st.drag) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.hypot(dx, dy) < 8) return; if (e.pointerType !== "mouse" && Math.abs(dx) > Math.abs(dy)) return;
      if (room.pieces.length >= 24) { start = null; toast("The room is full. Remove something first."); return; }
      const p = new Piece(c.dataset.type); aimAt(e); const f = room.floorAt(0) || { x: 0, z: 0 }; Object.assign(p.goal, { x: clamp(f.x, -2.5, 2.5), z: clamp(f.z, -2, 2) }); if (p.def.place === "wall") { p.wall = "back"; p.u = 0; } room.pieces.push(p); room.group.add(p.root); p.snap(); p.scale = 0.2; room.select(p); st.drag = { kind: "move", p, id: e.pointerId, sx: start.x, sy: start.y, moved: true, fresh: true, y: p.type === "pendant" ? 1.7 : p.def.place === "rug" ? 0 : Math.min(0.4, p.h / 2), dx: 0, dz: 0 }; p.liftGoal = 0.075; bar.classList.remove("is-on"); c.setPointerCapture(e.pointerId); c.dataset.dragged = "1"; root.classList.add("is-grabbing", "is-carrying"); st.touched = true; follow(e); syncList(); start = null; });
    c.addEventListener("pointermove", (e) => { if (st.drag?.id === e.pointerId && st.drag.kind === "move") follow(e); });
    const end = (e) => { start = null; if (st.drag?.id === e.pointerId) onUp(e); }; c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
    c.addEventListener("touchmove", (e) => { if (st.drag) e.preventDefault(); }, { passive: false });
    c.addEventListener("click", () => { if (c.dataset.dragged) { delete c.dataset.dragged; return; } if (!active()) return; const t = c.dataset.type; if (st.mode === "room") place(t); else { let p = room.pieces.find((q) => q.type === t && !q.leaving); if (!p) { const m = st.mode; if (m === "model") room.pieces.forEach((q) => { if (q.home) Object.assign(q.goal, q.home); }); p = place(t); room.select(null); if (!p) return; } if (p !== st.focus) focusOn(p); } });
  });

  // ── Scroll ──
  function readScroll() { const r = root.getBoundingClientRect(), zoom = innerHeight * 0.9; st.p = clamp(-r.top / zoom); }
  addEventListener("scroll", () => { readScroll(); if (st.visible) wake(); }, { passive: true });
  $("[data-enter]").onclick = () => { const y = root.getBoundingClientRect().top + scrollY + innerHeight * 1.0; scrollTo({ top: y, behavior: reduce.matches ? "auto" : "smooth" }); };
  $("[data-exit]").onclick = () => { scrollTo({ top: root.getBoundingClientRect().top + scrollY, behavior: reduce.matches ? "auto" : "smooth" }); };

  // ── Where the camera stands ──
  const ROOM_BOX = { min: [-3.05, 0, -2.55], max: [3, 2.45, 2.5] };
  function rects() {
    const { w, h } = S, wide = w >= 1000, tab = w >= 700;
    if (wide) { const side = clamp(w * 0.15, 190, 236); return { house: { x: w * 0.425, y: 84, w: w * 0.565, h: h - 128 }, room: { x: side + 8, y: 92, w: w - side * 2 - 16, h: h - 92 - 118 }, model: { x: side + 50, y: 130, w: w - side * 2 - 100, h: h - 130 - 232 }, config: { x: side + 30, y: 130, w: w - side - 30 - 410, h: h - 130 - 150 } }; }
    const b = tab ? 236 : 226; return { house: { x: tab ? w * 0.06 : 6, y: h * (tab ? 0.45 : 0.5), w: w * (tab ? 0.88 : 1) - (tab ? 0 : 12), h: h * (tab ? 0.5 : 0.4) }, room: { x: w * -0.02, y: 100, w: w * 1.04, h: h - 116 - b }, model: { x: 22, y: 130, w: w - 44, h: h - 130 - (tab ? 300 : 340) }, config: { x: 14, y: 100, w: w - 28, h: h - 100 - 390 } };
  }
  const boxOf = (p) => { const s = p.size(), c = Math.cos(p.goal.ry), n = Math.sin(p.goal.ry), out = { min: [1e9, p.goal.y, 1e9], max: [-1e9, p.goal.y + s.h, -1e9] }; if (p.def.place === "wall") { out.min[1] = p.goal.y - p.h / 2; out.max[1] = p.goal.y + p.h / 2; } if (p.type === "pendant") { out.min[1] = p.low; out.max[1] = p.low + 0.75; } for (const x of [s.x0, s.x1]) for (const z of [s.z0, s.z1]) { const wx = p.goal.x + x * c + z * n, wz = p.goal.z - x * n + z * c; out.min[0] = Math.min(out.min[0], wx); out.max[0] = Math.max(out.max[0], wx); out.min[2] = Math.min(out.min[2], wz); out.max[2] = Math.max(out.max[2], wz); } const g = Math.max(0.12, (0.95 - Math.max(out.max[0] - out.min[0], out.max[1] - out.min[1])) / 2); for (let i = 0; i < 3; i++) { out.min[i] -= g * (i === 1 ? 0.6 : 1); out.max[i] += g; } return out; };
  function shoot() {
    const R = rects(), o = st.orbit, t = st.tilt, tall = S.w / S.h < 0.8, A = stage.frame(HOUSE_BOX, 0.62 + o.az + t.x * 0.045, 0.72 + o.el - t.y * 0.03, R.house);
    let B = stage.frame(ROOM_BOX, (tall ? 0.7 : 0.6) + o.az, (tall ? 0.56 : 0.42) + o.el, R.room);
    if (st.close > 0.001 && st.closeShot) { const f = st.closeShot, az = clamp(f.az + o.az, 0.02, 1.5); B = stage.mix(B, stage.frame(f.box, az, clamp(0.3 + o.el, 0.06, 1.1), R.config), smooth(st.close)); }
    if (st.studio > 0.001) { const s = scan.state, r = s.R || 1, H = Math.max(0.4, s.H || 1); B = stage.mix(B, stage.frame({ min: [-r, 0, -r], max: [r, H, r] }, 0.0 + 0.28, clamp(0.26 + o.el, 0.04, 1.1), R.model), smooth(st.studio)); }
    return stage.mix(A, B, st.e = smooth(clamp(st.q)));
  }

  // ── Floating labels ──
  const proj = new Vector3(), toPx = (v) => { proj.copy(v).project(camera); return [(proj.x * 0.5 + 0.5) * S.w, (-proj.y * 0.5 + 0.5) * S.h, proj.z]; }, dimEls = [...root.querySelectorAll("[data-dim]")];
  function overlays() {
    const p = room.selected, on = p && st.mode === "room" && st.inside && !st.drag && !p.free;
    bar.classList.toggle("is-on", !!on);
    if (on && S.w >= 700) { const top = p.def.place === "wall" ? p.h / 2 : p.type === "pendant" ? p.low + 0.7 - p.goal.y : p.h; const [x, y] = toPx(new Vector3(p.root.position.x, p.root.position.y + top, p.root.position.z)), w = bar.offsetWidth / 2; bar.style.transform = `translate(${clamp(x, w + 12, S.w - w - 12).toFixed(1)}px, ${clamp(y - 26, 150, S.h - 150).toFixed(1)}px) translate(-50%, -100%)`; } else if (S.w < 700) bar.style.transform = "";
    const dim = st.mode === "model" && scan.dims.visible; dimEls.forEach((n, i) => { n.classList.toggle("is-on", dim); if (dim && scan.state.marks) { const m = scan.state.marks[i], [x, y] = toPx(scan.dims.localToWorld(m.p.clone())); n.textContent = cm(m.v); n.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; } });
  }

  // ── The loop. It stops by itself when nothing moves ──
  const near = (a, b, e = 0.0006) => Math.abs(a - b) < e, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
  function tick(now) {
    st.raf = 0; drawing = true; let more = false; try { more = draw(now); } finally { drawing = false; }
    if (!st.raf && st.visible && (more || st.dirty || thumbs.length)) st.raf = requestAnimationFrame(tick);
  }
  function draw(now) {
    const raw = now - st.last, dt = Math.min(0.05, Math.max(0.001, raw / 1000)); st.last = now; let busy = st.dirty; st.dirty = false;
    if (stage.resize()) busy = true;
    // The house builds itself, faster if the visitor is already scrolling
    if (st.T < house.ASSEMBLED + 0.9) { st.T += dt * (st.p > 0.25 ? 2.6 : 1); busy = true; if (st.T >= 2.6) root.classList.add("is-built"); }
    // Scrolling gives a little push, and past a third of the way the camera walks in at its own pace
    st.go = st.go ? st.p > 0.2 : st.p > 0.3; const goal = st.go ? 1 : st.p * 0.3; if (reduce.matches) { st.q = st.go ? 1 : 0; st.qv = 0; } else { const w = 2.5; st.qv += ((goal - st.q) * w * w - 2 * w * st.qv) * dt; st.qv = clamp(st.qv, -0.75, 0.62); st.q += st.qv * dt; }
    if (!near(st.q, goal, 0.0004) || Math.abs(st.qv) > 0.0008) busy = true; else st.q = goal;
    if (st.q > 0.955 && !st.inside) enterInside(); else if (st.q < 0.9 && st.inside && !st.go) leaveInside();
    for (const [k, g, sp] of [["eve", "eveGoal", 4.2], ["studio", "studioGoal", 3.6], ["close", "closeGoal", 3.6]]) { const v = reduce.matches ? st[g] : damp(st[k], st[g], sp, dt); if (!near(st[k], st[g])) busy = true; st[k] = near(v, st[g], 0.0005) ? st[g] : v; }
    const o = st.orbit; if (!st.drag && !st.inside) { o.gaz = damp(o.gaz, 0, st.q > 0.1 ? 3 : 0, dt); o.gel = damp(o.gel, 0, st.q > 0.1 ? 3 : 0, dt); } o.az = damp(o.az, o.gaz, 9, dt); o.el = damp(o.el, o.gel, 9, dt); if (!near(o.az, o.gaz) || !near(o.el, o.gel)) busy = true;
    const t = st.tilt, tk = reduce.matches || st.q > 0.5 ? 0 : 1; t.x = damp(t.x, t.gx * tk, 3, dt); t.y = damp(t.y, t.gy * tk, 3, dt); if (!st.inside && (!near(t.x, t.gx * tk, 0.002) || !near(t.y, t.gy * tk, 0.002))) busy = true;
    const wm = house.wallMat.color; st.wall.lerp(st.wallGoal, 1 - Math.exp(-dt * 7)); if (Math.abs(st.wall.r - st.wallGoal.r) + Math.abs(st.wall.g - st.wallGoal.g) + Math.abs(st.wall.b - st.wallGoal.b) > 0.002) busy = true; wm.copy(st.wall);
    // New arrivals drop in one after another
    if (st.spawns.length) { busy = true; st.spawns = st.spawns.filter((s) => { s.at -= dt; if (s.at > 0) return true; const p = s.run(); p.scale = 0.02; p.lift = p.def.place === "floor" ? 0.75 : 0.14; p.land = true; syncList(); return false; }); }
    for (const p of room.pieces) { if (p.intro != null) { const k = clamp((st.T - p.intro) / 0.7); p.scaleGoal = p.scale = Math.max(0.0001, k < 1 ? 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2) : 1); p.lift = (1 - k) * (1 - k) * (p.def.place === "floor" ? 0.9 : 0.12); if (k >= 1) { p.intro = null; p.free = false; } } if (p.land && p.lift < 0.03) { p.land = false; p.impulse(-1.3); }
      // Pendants need a ceiling to hang from, so in the open house they fade in only as the walls grow
      if (p.type === "pendant" && st.mode !== "model" && !p.leaving && !p.free) { const v = clamp((st.q - 0.62) / 0.25); if (v < 1) { p.scaleGoal = p.scale = Math.max(0.0001, v); } else if (!st.drag) p.scaleGoal = 1; } }
    const flying = fly(dt); if (flying) busy = true;
    // 3D model: scanning and spinning
    if (st.mode === "model") { const p = st.focus; if (st.scanPlay) { busy = true; if (st.scanHold > 0) st.scanHold -= dt; else { const d = st.scanTo - st.scanK, v = st.scanV * dt; if (Math.abs(d) > v) setScan(st.scanK + Math.sign(d) * v); else { const next = st.scanPlay === "auto" && st.scanTo < 3; if (!next) st.scanPlay = false; setScan(st.scanTo); if (next) { st.scanTo++; st.scanHold = 0.9; } } } }
      if (!st.drag) { st.spinV = damp(st.spinV, 0, 3.2, dt); if (Math.abs(st.spinV) > 0.004) { st.spin += st.spinV * dt; busy = true; } if (st.scanPlay === "auto") st.spin = damp(st.spin, Math.round(st.spin / (2 * PI)) * 2 * PI, 2, dt); }
      // It turns a little with every step and always ends facing the visitor
      p.goal.ry = -0.32 + st.spin + (st.scanK - 3) * 0.3; p.root.rotation.y = st.studio > 0.6 ? p.goal.ry : p.root.rotation.y; const c = p.center, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, co = Math.cos(p.root.rotation.y), si = Math.sin(p.root.rotation.y); p.goal.x = -(cx * co + cz * si); p.goal.z = cx * si - cz * co; if (st.studio > 0.9) { p.root.position.x = p.goal.x; p.root.position.z = p.goal.z; } scan.dims.position.set(p.root.position.x, 0, p.root.position.z); }
    if (st.closeGoal && st.focus) { const p = st.focus, f = ((p.goal.ry + PI) % (2 * PI)) - PI, box = boxOf(p), az = p.def.place === "wall" ? (p.wall === "left" ? 1.15 : 0.35) : clamp(Math.abs(f) < 1.9 ? f * 0.55 + 0.42 : 0.7, 0.2, 1.2); if (!st.closeShot || st.close < 0.02) st.closeShot = { box, az }; else { const c = st.closeShot, k = 1 - Math.exp(-dt * 6); let mv = Math.abs(az - c.az); c.az += (az - c.az) * k; for (const e of ["min", "max"]) for (let i = 0; i < 3; i++) { mv += Math.abs(box[e][i] - c.box[e][i]); c.box[e][i] += (box[e][i] - c.box[e][i]) * k; } if (mv > 0.004) busy = true; } }
    if (st.wipe) { const w = st.wipe; w.t += dt / 0.72; busy = true; const k = smooth(clamp(w.t)), c = w.dir.dot(w.p.root.position) - w.r + 2 * w.r * k; w.p.clip.normal.copy(w.dir).negate(); w.p.clip.constant = c; w.oldClip.normal.copy(w.dir); w.oldClip.constant = -c; if (w.t >= 1) finishWipe(); }
    if (room.update(dt, st.mode === "room" && st.inside)) busy = true;
    const night = 1 - st.e || 0; house.set(st.T, st.q, st.studio, st.e || 0);
    // Lamps really light the room
    let li = 0; for (const p of room.pieces) { for (const [m, v] of p.lit) m.emissiveIntensity = v * lerp(0.1, 1, st.eve); if (p.light && li < 4 && st.eve > 0.01 && p.scale > 0.5 && st.studio < 0.5) { const b = stage.bulbs[li++]; b.position.set(p.light.x, p.light.y, p.light.z).applyMatrix4(p.root.matrixWorld); b.intensity = p.light.power * 9.5 * st.eve * p.scale; } } for (; li < 4; li++) stage.bulbs[li].intensity = 0;
    house.pane.material.color.setRGB(lerp(1, 0.045, st.eve), lerp(1, 0.06, st.eve), lerp(1, 0.2, st.eve)); house.capMat.color.setRGB(lerp(1, 0.5, st.eve), lerp(0.955, 0.33, st.eve), lerp(0.89, 0.25, st.eve));
    if (busy) {
      stage.light({ fold: st.q, studio: st.studio, eve: st.eve * (1 - 0.75 * st.studio), night }); st.shot = shoot(); stage.aim(st.shot); scan.update(camera, st.studio);
      if (thumbs.length && st.T > house.ASSEMBLED) drawThumb();
      stage.render(); overlays(); root.style.setProperty("--in", (st.e || 0).toFixed(3)); root.style.setProperty("--eve", st.eve.toFixed(3));
      if (!st.started) { st.started = true; root.classList.add("is-ready"); }
      if (raw < 200 && st.T > 1 && stage.pace(raw)) st.dirty = true;
    }
    return busy;
  }

  new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; if (st.visible) wake(); else if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; } }).observe(pin);
  new ResizeObserver(wake).observe(canvas); document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  // Phones may drop the 3D context in the background. Give it a moment to come back before showing the still image.
  let lost; canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); clearTimeout(lost); lost = setTimeout(() => root.classList.add("no-3d"), 2500); });
  canvas.addEventListener("webglcontextrestored", () => { clearTimeout(lost); root.classList.remove("no-3d"); wake(); });
  readScroll(); syncList(); stage.resize(); stage.renderer.compileAsync(scene, camera).catch(() => {}).then(() => { st.last = performance.now(); wake(); });
  const api = { enter: () => $("[data-enter]").click(), open: (m) => {
    $("[data-enter]").click();
    // Once the page has arrived, tuck the site header away again so the room has the whole screen
    const settled = () => Math.abs(root.getBoundingClientRect().top + innerHeight) < 3, wait = setInterval(() => { if (!active() || !settled()) return; clearInterval(wait); setMode(m); document.querySelector(".mz-header")?.classList.add("is-hidden"); }, 120);
    setTimeout(() => clearInterval(wait), 9000);
  }, st, room, stage, house, scan, style, wake, setMode, tick };
  return api;
}
