// stage.js: the renderer, the light and the camera. It draws only when something has changed.
import {
  WebGLRenderer, Scene, PerspectiveCamera, DirectionalLight, HemisphereLight, PointLight, PMREMGenerator, NeutralToneMapping,
  PCFShadowMap, Color, Vector3, Mesh, BoxGeometry, MeshBasicMaterial, Group, Box3,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { setAnisotropy } from "./materials.js";
import { ROOM } from "./house.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
const FOV = 26;

export function createStage(canvas, { small }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true; renderer.setClearColor(0x000000, 0);
  setAnisotropy(Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy()));
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.5, 80);
  const pm = new PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.03).texture; pm.dispose();
  scene.environment = env;

  const sun = new DirectionalLight(0xfff0dc, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1536 : 2560, small ? 1536 : 2560); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.022; sun.shadow.radius = 3.2;
  const fill = new DirectionalLight(0xffefdd, 0.5); fill.position.set(6, 5, 8);
  const sky = new HemisphereLight(0xffffff, 0xd8c3a5, 0.5);
  scene.add(sun, sun.target, fill, sky);
  const bulbs = Array.from({ length: 4 }, () => { const l = new PointLight(0xffb978, 0, 7.5, 1.7); scene.add(l); return l; });
  // A ceiling nobody sees. It only casts a shadow, so in the room the sun can only come in through the window.
  const lid = new Mesh(new BoxGeometry(1, 0.06, 1), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  lid.castShadow = true; lid.position.y = ROOM.h + 0.03; scene.add(lid);

  const S = { w: 1, h: 1, dpr: 1, cap: small ? 1.5 : 1.75, slow: 0, fast: 0 };
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, dpr = Math.min(window.devicePixelRatio || 1, S.cap);
    if (w === S.w && h === S.h && dpr === S.dpr) return false;
    Object.assign(S, { w, h, dpr }); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h;
    return true;
  }

  // ── Camera shots. `frame` finds the distance and offset that make a box fill a free part of the screen ──
  const T = Math.tan((FOV * Math.PI) / 360);
  function frame(box, az, el, rect) {
    const cx = (box.min[0] + box.max[0]) / 2, cy = (box.min[1] + box.max[1]) / 2, cz = (box.min[2] + box.max[2]) / 2;
    const b = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], r = [Math.cos(az), 0, -Math.sin(az)];
    const u = [b[1] * r[2] - b[2] * r[1], b[2] * r[0] - b[0] * r[2], b[0] * r[1] - b[1] * r[0]], pts = [];
    for (const x of [box.min[0], box.max[0]]) for (const y of [box.min[1], box.max[1]]) for (const z of [box.min[2], box.max[2]]) { const p = [x - cx, y - cy, z - cz], dot = (q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; pts.push([dot(r), dot(u), dot(b)]); }
    const k = S.h / 2 / T, ext = (d) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y, z] of pts) { const s = k / Math.max(0.1, d - z); x0 = Math.min(x0, x * s); x1 = Math.max(x1, x * s); y0 = Math.min(y0, -y * s); y1 = Math.max(y1, -y * s); } return [x0, x1, y0, y1]; };
    let lo = 1, hi = 70; for (let i = 0; i < 26; i++) { const d = (lo + hi) / 2, [x0, x1, y0, y1] = ext(d); if (x1 - x0 > rect.w || y1 - y0 > rect.h) lo = d; else hi = d; }
    const [x0, x1, y0, y1] = ext(hi);
    return { az, el, d: hi, x: cx, y: cy, z: cz, ox: rect.x + rect.w / 2 - S.w / 2 - (x0 + x1) / 2, oy: rect.y + rect.h / 2 - S.h / 2 - (y0 + y1) / 2 };
  }
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = k === "d" ? Math.exp(lerp(Math.log(a.d), Math.log(b.d), t)) : lerp(a[k], b[k], t); return o; };
  const look = new Vector3();
  function aim(s) {
    const ce = Math.cos(s.el); look.set(s.x, s.y, s.z);
    camera.position.set(s.x + Math.sin(s.az) * ce * s.d, s.y + Math.sin(s.el) * s.d, s.z + Math.cos(s.az) * ce * s.d);
    camera.lookAt(look); camera.near = Math.max(0.2, s.d * 0.12); camera.far = s.d + 40;
    camera.setViewOffset(S.w, S.h, -s.ox, -s.oy, S.w, S.h); camera.updateMatrixWorld();
  }

  // ── Light. fold: house to room. studio: a single piece. eve: day to evening ──
  const warm = new Color("#fff0dc"), moon = new Color("#8ea2ff"), skyDay = new Color("#ffffff"), skyEve = new Color("#8d93d8");
  function light({ fold, studio, eve, night }) {
    const f = smooth(clamp(fold)), s = smooth(clamp(studio)), dx = lerp(lerp(-4.2, -7.4, f), -4.4, s), dy = lerp(lerp(8.6, 5.9, f), 8.5, s), dz = lerp(lerp(5.4, -1.5, f), 5.2, s);
    const tx = lerp(2.6, 0, f), tz = lerp(-2.4, 0, f); sun.target.position.set(tx, 0, tz); sun.position.set(tx + dx * 1.7, dy * 1.7, tz + dz * 1.7); sun.target.updateMatrixWorld();
    const r = lerp(lerp(8.8, 5.2, f), 2.6, s), c = sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 2; c.far = 34; c.updateProjectionMatrix(); }
    sun.color.copy(warm).lerp(moon, eve); sun.intensity = lerp(lerp(2.7, 6.2, f * (1 - s)), 0.85, eve) * lerp(1, 0.94, night);
    fill.intensity = lerp(lerp(0.55, 1.15, f), 0.1, eve); sky.intensity = lerp(lerp(0.45, 0.6, f * (1 - s)), 0.16, eve); sky.color.copy(skyDay).lerp(skyEve, eve);
    scene.environmentIntensity = lerp(lerp(0.5, 0.5, f), 0.13, eve);
    const k = smooth(clamp((fold - 0.35) / 0.5)) * (1 - s); lid.visible = k > 0.01; lid.scale.set(6.3 * k, 1, 5.4); lid.position.x = -3.1 + (6.3 * k) / 2; lid.position.z = 0.1;
  }

  // Small pictures of the real pieces for the trays: drawn in a corner of the canvas and copied out before anyone sees it
  const booth = new Scene(); booth.environment = env; booth.environmentIntensity = 0.42;
  { const k = new DirectionalLight(0xfff2e0, 2.0); k.position.set(-4, 5, 3); const g = new DirectionalLight(0xdfe6ff, 0.45); g.position.set(5, 2, 3); booth.add(k, g); }
  const boothCam = new PerspectiveCamera(20, 1, 0.1, 40), bb = new Box3(), bc = new Vector3(), bs = new Vector3();
  function thumb(object, out, { az = 0.5, el = 0.32, zoom = 1, top } = {}) {
    const px = Math.min(out.width, S.h * S.dpr, S.w * S.dpr), css = px / S.dpr; booth.add(object); object.updateMatrixWorld(true);
    bb.setFromObject(object); if (top) bb.max.y = top; bb.getCenter(bc); bb.getSize(bs);
    const wide = Math.max(bs.x * Math.cos(az) + bs.z * Math.sin(az), bs.y * Math.cos(el) + Math.max(bs.x, bs.z) * Math.sin(el) * 0.8), d = (wide * 0.56) / Math.tan((10 * Math.PI) / 180) / zoom + Math.max(bs.x, bs.z) * 0.3;
    boothCam.position.set(bc.x + Math.sin(az) * Math.cos(el) * d, bc.y + Math.sin(el) * d, bc.z + Math.cos(az) * Math.cos(el) * d); boothCam.lookAt(bc);
    renderer.setViewport(0, S.h - css, css, css); renderer.setScissor(0, S.h - css, css, css); renderer.setScissorTest(true); renderer.clear(); renderer.render(booth, boothCam);
    out.getContext("2d").drawImage(canvas, 0, 0, px, px, 0, 0, out.width, out.height);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, S.w, S.h); booth.remove(object);
  }

  // Drop the resolution a step when frames are slow, never mid-interaction guesswork: 20 slow frames in a row
  function pace(ms) { if (ms > 26) { if (++S.slow > 20 && S.cap > 1) { S.cap = Math.max(1, S.cap - 0.25); S.slow = 0; return true; } } else S.slow = Math.max(0, S.slow - 1); return false; }

  return { renderer, scene, camera, S, resize, frame, mix, aim, light, bulbs, thumb, pace, sun, lid, render: () => { renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); } };
}
