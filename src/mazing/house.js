// house.js: the dollhouse. An L-shaped flat: living room at the front, kitchen behind it, bedroom, bath and hall to
// the right, and a terrace in the corner of the L. The house draws itself as a floor plan, stands up, and folds
// away again around the living room when the visitor steps inside.
import { Group, Mesh, BoxGeometry, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial, Color, CanvasTexture, SRGBColorSpace, DoubleSide } from "three";
import { rbox, cyl, curtain } from "./geo.js";
import * as M from "./materials.js";
import { PROPS, CATALOG, bake } from "./furniture.js";

export const ROOM = { x0: -3, x1: 3, z0: -2.5, z1: 2.5, h: 2.6, cut: 1.32, t: 0.14 };
export const WINDOW = { z0: -1.75, z1: 0.45, sill: 0.34, head: 2.28 };
export const HOUSE_BOX = { min: [-3.1, -0.1, -7.4], max: [8.3, 1.4, 2.6] };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const outBack = (t, k = 1.4) => 1 + (k + 1) * Math.pow(t - 1, 3) + k * Math.pow(t - 1, 2);
const inOut = (t) => t * t * (3 - 2 * t);
const span = (t, a, d) => clamp((t - a) / d);

export function buildHouse() {
  const root = new Group(), els = [];
  const wallMat = M.paint("#f1eadf"), otherWall = M.paint("#f1eadf"), capMat = new MeshBasicMaterial({ color: "#fffaf2" });
  const lineMat = new MeshBasicMaterial({ color: "#ffffff", transparent: true });
  const unit = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const T = ROOM.t;

  // ── Walls: boxes that grow. `part` boxes only exist between two heights (window sill and header) ──
  const walls = [];
  const wall = (x0, z0, x1, z1, { keep = false, from = 0, to = 9, mat } = {}) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), m = mat || (keep ? wallMat : otherWall);
    const mesh = new Mesh(unit, [m, m, capMat, m, m, m]);
    const w = alongX ? Math.abs(x1 - x0) : T, d = alongX ? T : Math.abs(z1 - z0);
    mesh.position.set((x0 + x1) / 2, from, (z0 + z1) / 2); mesh.scale.set(w, 1, d);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    walls.push({ mesh, keep, from, to, dist: Math.hypot((x0 + x1) / 2, (z0 + z1) / 2) });
  };
  const e = T / 2;
  // Living room
  wall(-3 - e, -2.5, 3, -2.5, { keep: true });
  wall(-3, -2.5, -3, WINDOW.z0, { keep: true });
  wall(-3, WINDOW.z1, -3, 2.5 + e, { keep: true });
  wall(-3, WINDOW.z0, -3, WINDOW.z1, { keep: true, to: WINDOW.sill });
  wall(-3, WINDOW.z0, -3, WINDOW.z1, { keep: true, from: WINDOW.head });
  // Kitchen, with its own window
  wall(-3, -7.3, -3, -6.3); wall(-3, -6.3, -3, -4.2, { to: 0.9 }); wall(-3, -4.2, -3, -2.57);
  wall(-3 - e, -7.3, 8.2 + e, -7.3);
  wall(3, -7.3 + e, 3, -3.5);
  // Bedroom, bath and hall
  wall(8.2, -7.3 + e, 8.2, -6.2); wall(8.2, -6.2, 8.2, -4.6, { to: 0.8 }); wall(8.2, -4.6, 8.2, -0.4);
  wall(3 - e, -3.1, 3.7, -3.1); wall(4.6, -3.1, 8.2 - e, -3.1);
  wall(5.4, -3.1 + e, 5.4, -1.6); wall(5.4, -0.75, 5.4, -0.4 - e);
  wall(4.5, -0.4, 8.2 + e, -0.4);

  // ── Floors ──
  const oak = M.FLOORS.oak(), stoneF = M.FLOORS.stone(), deck = M.wood("oak");
  const floors = [];
  const floor = (x0, z0, x1, z1, mat, keep) => {
    const w = x1 - x0, d = z1 - z0, g = new PlaneGeometry(w, d).rotateX(-Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + (x0 + x1) / 2, -(p.getZ(i) + (z0 + z1) / 2));
    const m = keep ? mat : mat.clone(); m.transparent = !keep;
    const mesh = new Mesh(g, m); mesh.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); mesh.receiveShadow = true; root.add(mesh);
    const base = new Mesh(new BoxGeometry(w + (keep ? T : 0), 0.13, d + (keep ? T : 0)), new MeshStandardMaterial({ color: "#efe8dc", roughness: 0.9, transparent: !keep }));
    base.position.set(mesh.position.x, -0.0685, mesh.position.z); base.receiveShadow = true; root.add(base);
    floors.push({ mesh, base, keep, delay: Math.hypot((x0 + x1) / 2, (z0 + z1) / 2) * 0.045 });
    return mesh;
  };
  const living = floor(-3, -2.5, 3, 2.5, oak, true);
  floor(-3, -7.3, 3, -2.5, oak); floor(3, -7.3, 8.2, -3.1, oak); floor(3, -3.1, 5.4, -0.4, oak); floor(5.4, -3.1, 8.2, -0.4, stoneF);
  // Terrace boards
  floor(3, -0.4, 8.2, 2.5, new MeshStandardMaterial({ color: "#b99a78", roughness: 0.85 }));
  const boards = new Group(); for (let i = 0; i < 20; i++) { const b = new Mesh(rbox(5.16, 0.02, 0.132, 0.006), deck); b.position.set(5.6, 0.012, -0.32 + i * 0.1455); b.receiveShadow = true; boards.add(b); }
  // Skirting in the living room
  const skirt = new Group(), sk = M.paint("#f7f2ea");
  { const a = new Mesh(rbox(6, 0.085, 0.016, 0.004), sk); a.position.set(0, 0.0425, -2.5 + e + 0.008); const b = new Mesh(rbox(0.016, 0.085, 5, 0.004), sk); b.position.set(-3 + e + 0.008, 0.0425, 0); skirt.add(a, b); skirt.children.forEach((m) => { m.receiveShadow = true; }); }
  root.add(skirt);

  // ── Living room window: frame, glass, sky and curtains ──
  const win = new Group(), ww = WINDOW.z1 - WINDOW.z0, wh = WINDOW.head - WINDOW.sill, frame = M.paint("#fbf8f2");
  const bar = (w, h, d, x, y, z) => { const m = new Mesh(rbox(w, h, d, 0.006), frame); m.position.set(x, y, z); m.castShadow = true; win.add(m); };
  const zc = (WINDOW.z0 + WINDOW.z1) / 2;
  bar(0.09, 0.05, ww, -3, 0.025, zc); bar(0.09, 0.05, ww, -3, wh - 0.025, zc);
  for (const z of [WINDOW.z0 + 0.025, zc, WINDOW.z1 - 0.025]) bar(0.08, wh, 0.05, -3, wh / 2, z);
  bar(0.05, 0.03, ww, -3, wh * 0.7, zc);
  const sill = new Mesh(rbox(0.2, 0.03, ww + 0.08, 0.01), frame); sill.position.set(-3 + 0.09, -0.012, zc); sill.castShadow = sill.receiveShadow = true; win.add(sill);
  const skyC = document.createElement("canvas"); skyC.width = 8; skyC.height = 128;
  const skyG = skyC.getContext("2d"), gr = skyG.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#cfe2f5"); gr.addColorStop(0.55, "#f3efe6"); gr.addColorStop(1, "#dfe6d2"); skyG.fillStyle = gr; skyG.fillRect(0, 0, 8, 128);
  const skyT = new CanvasTexture(skyC); skyT.colorSpace = SRGBColorSpace;
  const pane = new Mesh(new PlaneGeometry(ww, wh).rotateY(Math.PI / 2), new MeshBasicMaterial({ map: skyT, side: DoubleSide })); pane.position.set(-3.045, wh / 2, zc); win.add(pane);
  win.position.y = WINDOW.sill; root.add(win);
  const drapes = new Group(), cloth = M.sheer("#f4eee3"); cloth.userData.noShadow = true;
  for (const [z, w] of [[WINDOW.z0 - 0.08, 0.5], [WINDOW.z1 + 0.08, 0.5]]) { const c = new Mesh(curtain(w, 2.36, 6, 0.036).rotateY(Math.PI / 2), cloth); c.position.set(-3 + 0.16, 0.03, z); c.receiveShadow = true; drapes.add(c); }
  const rail = new Mesh(cyl(0.011, 0.011, ww + 0.9, 12).rotateX(Math.PI / 2), M.metal("brass")); rail.position.set(-3 + 0.16, 2.41, zc); rail.castShadow = true; drapes.add(rail);
  root.add(drapes);

  // ── The plan: lines on the ground, drawn first ──
  const lines = [], line = (x0, z0, x1, z1, w = 0.045) => {
    const len = Math.hypot(x1 - x0, z1 - z0), g = new PlaneGeometry(1, w).translate(0.5, 0, 0).rotateX(-Math.PI / 2), m = new Mesh(g, lineMat);
    m.position.set(x0, 0.004, z0); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.userData.len = len; m.renderOrder = 1; root.add(m);
    lines.push({ m, len, delay: lines.length * 0.045 });
  };
  [[-3, 2.5, -3, -7.3], [-3, -7.3, 8.2, -7.3], [8.2, -7.3, 8.2, 2.5], [8.2, 2.5, -3, 2.5], [-3, -2.5, 3, -2.5], [3, -7.3, 3, 2.5], [3, -3.1, 8.2, -3.1], [5.4, -3.1, 5.4, -0.4], [3, -0.4, 8.2, -0.4],
    [3.7, -3.1, 3.7, -3.95], [5.4, -0.75, 6.2, -0.75]].forEach((l) => line(...l));
  for (const [a, b] of [[[-3, 3.0], [8.2, 3.0]], [[8.75, 2.5], [8.75, -7.3]]]) line(...a, ...b, 0.018);
  for (const [x, z] of [[-3, 3], [3, 3], [8.2, 3]]) line(x, z - 0.12, x, z + 0.12, 0.018);
  for (const z of [2.5, -0.4, -3.1, -7.3]) line(8.63, z, 8.87, z, 0.018);

  // ── Furniture for the other rooms ──
  const props = [];
  const put = (grp, x, z, ry = 0) => { const g = bake(grp); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); props.push({ g, x, z, delay: Math.hypot(x, z) * 0.06 }); return g; };
  const P = PROPS;
  put(P.kitchen(4.4), -0.7, -6.88); put(P.wardrobe(1.3), 2.2, -6.9);
  put(P.island(), -0.9, -5.3); put(P.stool(), -1.4, -4.62); put(P.stool(), -0.5, -4.62);
  put(P.dining(), 0.9, -3.72); [[0.35, -3.05, Math.PI], [1.4, -3.05, Math.PI], [0.35, -4.4, 0], [1.4, -4.4, 0]].forEach(([x, z, r]) => put(P.chair(), x, z, r));
  put(P.bed(), 5.7, -6.0); put(P.nightstand(), 4.35, -6.95); put(P.nightstand(), 7.05, -6.95); put(P.wardrobe(1.9), 3.42, -4.7, Math.PI / 2);
  put(CATALOG.rug.build({ pattern: "clay", shape: "round" }).group, 5.7, -4.7);
  put(P.tub(), 7.5, -2.3, Math.PI / 2).scale.setScalar(0.94); put(P.vanity(), 6.4, -2.78); put(P.toilet(), 6.05, -0.85, Math.PI);
  put(P.shelf(), 4.15, -2.88); put(CATALOG.snake.build({ pot: "clay" }).group, 5.05, -2.75);
  put(boards, 0, 0); props[props.length - 1].delay = 0.32;
  put(CATALOG.armchair.build({ fabric: "linen", color: "stone", wood: "oak" }).group, 5.1, 0.75, 0.5); put(CATALOG.armchair.build({ fabric: "linen", color: "stone", wood: "oak" }).group, 6.7, 0.7, -0.4);
  put(CATALOG.side.build({ top: "travertine" }).group, 5.92, 1.35); put(CATALOG.ficus.build({ pot: "clay", size: "m" }).group, 7.75, 0.15); put(CATALOG.ficus.build({ pot: "white", size: "m" }).group, 3.75, 0.05); put(CATALOG.snake.build({ pot: "white" }).group, 7.8, 2.1);

  // ── The ground the model stands on ──
  // Soft shadow under the room once it stands alone
  const ground = new Mesh(new PlaneGeometry(9.6, 8.4).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: M.contact(false), color: "#3a2a4a", transparent: true, depthWrite: false, toneMapped: false }));
  ground.position.set(0.35, -0.137, 0.4); ground.renderOrder = -1; root.add(ground);

  // Corners are darker than open wall, so the room gets soft gradients where surfaces meet
  const ao = new Group(), shade = (w, h, ry, rx, x, y, z, o) => { const g = new PlaneGeometry(w, h); const m = new Mesh(g, new MeshBasicMaterial({ map: M.falloff(), color: "#4a2f1c", transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.rotation.set(rx, ry, 0, "YXZ"); m.position.set(x, y, z); m.userData.o = o; m.renderOrder = 1; ao.add(m); return m; };
  const wx = -3 + e, wz = -2.5 + e, len = 5.93, dep = 4.93, H = ROOM.h;
  shade(len, 0.9, 0, -Math.PI / 2, wx + len / 2, 0.0032, wz + 0.45, 0.3).rotateZ(Math.PI); shade(dep, 0.9, Math.PI / 2, -Math.PI / 2, wx + 0.45, 0.0034, wz + dep / 2, 0.3).rotateZ(Math.PI);
  shade(len, 0.75, 0, 0, wx + len / 2, 0.375, wz + 0.003, 0.17); shade(dep, 0.75, Math.PI / 2, 0, wx + 0.003, 0.375, wz + dep / 2, 0.17);
  { const a = shade(H, 0.8, 0, 0, wx + 0.4, H / 2, wz + 0.004, 0.2); a.rotateZ(-Math.PI / 2); const b = shade(H, 0.8, Math.PI / 2, 0, wx + 0.004, H / 2, wz + 0.4, 0.2); b.rotateZ(Math.PI / 2); }
  root.add(ao);

  const lineDark = new Color("#d6d5ea"), lineLight = new Color("#d9d1c3");
  const s = { T: 0, fold: 0, studio: 0 };

  // T is seconds since the plan started drawing; fold is 0 for the whole house and 1 for the living room alone;
  // studio puts even the living room away, so one piece can stand by itself.
  function set(T, fold, studio = 0, light = 0) {
    if (Math.abs(T - s.T) < 1e-4 && Math.abs(fold - s.fold) < 1e-4 && Math.abs(studio - s.studio) < 1e-4) return false;
    Object.assign(s, { T, fold, studio });
    for (const l of lines) { const k = outCubic(span(T, l.delay, 0.85)); l.m.scale.x = Math.max(0.0001, l.len * k); l.m.visible = k > 0 && fold < 0.7; }
    lineMat.color.copy(lineDark).lerp(lineLight, light); lineMat.opacity = (1 - studio) * (1 - inOut(clamp((fold - 0.25) / 0.45)));
    const up = ROOM.cut + (ROOM.h - ROOM.cut) * inOut(clamp((fold - 0.3) / 0.6)), gone = 1 - inOut(studio);
    for (const w of walls) {
      const rise = outBack(span(T, 0.95 + w.dist * 0.07, 0.95), 0.9);
      let h = rise * (w.keep ? up * gone : ROOM.cut * (1 - inOut(clamp(fold * 1.9 - w.dist * 0.055))));
      h = Math.min(h, w.to) - w.from;
      w.mesh.visible = h > 0.004; if (w.mesh.visible) w.mesh.scale.y = h;
    }
    for (const f of floors) {
      const k = outCubic(span(T, 0.55 + f.delay, 0.8)), o = f.keep ? 1 : 1 - inOut(clamp(fold * 2.1 - 0.35 - f.delay));
      const y = (1 - k) * -0.5, vis = k > 0.001 && o > 0.004 && (!f.keep || studio < 0.995);
      f.mesh.visible = f.base.visible = vis;
      f.mesh.position.y = y; f.base.position.y = y - 0.0685;
      const g = f.keep ? 1 - inOut(studio) : 1; f.mesh.scale.set(g, 1, g); f.base.scale.set(g, 1, g);
      if (!f.keep) { f.mesh.material.opacity = f.base.material.opacity = o * k; } else if (k < 1) { f.mesh.scale.set(k, 1, k); f.base.scale.set(k, 1, k); }
    }
    const winK = clamp((up * gone - 1.9) / 0.6) * (T > 2 ? 1 : 0);
    win.visible = gone > 0.02 && T > 1.7; const wy = clamp((up * gone * outCubic(span(T, 1.6, 0.8)) - WINDOW.sill) / wh); win.scale.y = Math.max(0.001, wy);
    drapes.visible = winK > 0.01; drapes.scale.set(1, 1, 1); drapes.position.y = (1 - outCubic(winK)) * 0.5; cloth.opacity = 0.86 * winK;
    skirt.visible = T > 1.4 && gone > 0.5;
    const deep = inOut(clamp((fold - 0.72) / 0.28)) * clamp(gone * 3 - 2); ao.visible = deep > 0.01; for (const m of ao.children) m.material.opacity = m.userData.o * deep;
    ground.material.opacity = 0.2 * inOut(clamp((fold - 0.5) / 0.5)) * gone; ground.visible = ground.material.opacity > 0.005;
    for (const p of props) {
      const k = span(T, 1.75 + p.delay * 1.15, 0.75), out = inOut(clamp(fold * 2.6 - p.delay * 0.35));
      const sc = Math.max(0, outBack(k, 1.6)) * (1 - out); p.g.visible = sc > 0.003;
      if (p.g.visible) { p.g.scale.setScalar(sc); p.g.position.y = (1 - outCubic(k)) * 0.9; }
    }
    return true;
  }
  return { root, set, capMat, wallMat, living, floors: M.FLOORS, pane, skyT, ground, state: s, ASSEMBLED: 4.1 };
}
