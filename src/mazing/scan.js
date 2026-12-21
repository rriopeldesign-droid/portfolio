// scan.js: the 3D model view. One piece on a turntable, its measurements, and a line that rises through it turning
// product photos into points, points into a mesh and the mesh into the finished model.
import { Group, Mesh, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, Plane, PlaneGeometry, Vector3, CanvasTexture, SRGBColorSpace, RingGeometry, BoxGeometry, Color, DoubleSide, MeshStandardMaterial, CylinderGeometry } from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { turned } from "./geo.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (t) => t * t * (3 - 2 * t);

export function createScan(scene) {
  const root = new Group(); root.visible = false; scene.add(root);
  const disc = new Mesh(turned([[0, -0.05], [0.985, -0.05], [1, -0.04], [1, -0.008], [0.992, 0], [0, 0]], 96, 0), new MeshStandardMaterial({ color: "#fbf8f3", roughness: 0.7 })); disc.receiveShadow = true; disc.position.y = 0.006; root.add(disc); // a hair above the floor, so the two never flicker
  const sweep = new Mesh(new RingGeometry(0.989, 1, 128).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: "#C44500", side: DoubleSide, transparent: true, toneMapped: false })), veil = new Mesh(new CylinderGeometry(0.985, 0.985, 0.16, 96, 1, true).translate(0, 0.08, 0), new MeshBasicMaterial({ color: "#C44500", transparent: true, opacity: 0.09, side: DoubleSide, depthWrite: false, toneMapped: false }));
  sweep.add(veil); root.add(sweep);
  const dims = new Group(); root.add(dims); const lineMat = new MeshBasicMaterial({ color: "#64677B", toneMapped: false, transparent: true });
  const bars = Array.from({ length: 9 }, () => { const m = new Mesh(new BoxGeometry(1, 1, 1), lineMat); dims.add(m); return m; });
  const s = { piece: null, layers: null, k: 3, R: 1, H: 1 };

  function clear() { if (!s.layers) return; for (const g of [s.layers.points, s.layers.wire, s.layers.photos]) { g.removeFromParent(); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); } s.layers = null; }

  function load(piece, shoot, warm) {
    clear(); s.piece = piece; const size = piece.size(), pad = piece.def.place === "ceiling" ? 0.25 - piece.low : piece.def.place === "wall" ? piece.h / 2 + 0.06 : 0;
    s.pad = pad; s.H = piece.type === "pendant" ? size.h + 0.55 : piece.h + (piece.def.place === "wall" ? 0.06 : 0); s.size = size; s.R = Math.hypot(size.w, size.d) / 2 + 0.22;
    disc.scale.set(s.R, 1, s.R); sweep.scale.set(s.R, 1, s.R);
    const lo = new Plane(new Vector3(0, -1, 0), 0), hi = new Plane(new Vector3(0, 1, 0), 0), lo2 = new Plane(new Vector3(0, -1, 0), 0), hi2 = new Plane(new Vector3(0, 1, 0), 0);
    // Points spread evenly over every surface, in the colour of the material they came from
    const pos = [], col = [], meshes = []; piece.model.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const v = new Vector3(), n = new Vector3(), c = new Color(), navy = new Color("#101777"), orange = new Color("#C44500"), total = 15000, area = meshes.map((m) => { m.geometry.computeBoundingSphere(); return Math.pow(m.geometry.boundingSphere.radius, 1.4) * (m.isInstancedMesh ? 1.6 : 1); }), sum = area.reduce((a, b) => a + b, 0);
    meshes.forEach((m, i) => { const smp = new MeshSurfaceSampler(m).build(), N = Math.round((total * area[i]) / sum), mt = m.matrix.clone(); for (let j = 0; j < N; j++) { smp.sample(v, n); if (m.isInstancedMesh) { m.getMatrixAt(j % m.count, mt); v.applyMatrix4(mt); } pos.push(v.x + n.x * 0.002, v.y, v.z + n.z * 0.002); c.copy(j % 9 ? navy : orange); if (j % 9) c.lerp(new Color("#7c82c9"), (j % 5) / 6); col.push(c.r, c.g, c.b); } });
    const pg = new BufferGeometry(); pg.setAttribute("position", new Float32BufferAttribute(pos, 3)); pg.setAttribute("color", new Float32BufferAttribute(col, 3));
    const points = new Points(pg, new PointsMaterial({ size: 0.0125, vertexColors: true, transparent: true, clippingPlanes: [lo, hi2], toneMapped: false })); points.renderOrder = 3;
    const wire = new Group(), wm = new MeshBasicMaterial({ color: "#2c3488", wireframe: true, transparent: true, opacity: 0.34, clippingPlanes: [lo2, hi], toneMapped: false }), solid = new MeshBasicMaterial({ color: "#ece9f4", clippingPlanes: [lo2, hi], polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, toneMapped: false });
    meshes.forEach((m) => { const a = m.clone(), b = m.clone(); a.material = solid; b.material = wm; a.castShadow = b.castShadow = false; a.receiveShadow = b.receiveShadow = false; if (m.isInstancedMesh) a.instanceColor = b.instanceColor = null; wire.add(a, b); });
    // Four product photos to start from
    const photos = new Group(); [0.55, -0.55, 0, Math.PI].forEach((az, i) => {
      const cv = document.createElement("canvas"); cv.width = 420; cv.height = 420; const g = cv.getContext("2d"), sh = document.createElement("canvas"); sh.width = sh.height = 360; shoot(az, sh);
      g.fillStyle = "#fff"; g.fillRect(0, 0, 420, 420); g.fillStyle = "#F5F3EF"; g.fillRect(14, 14, 392, 392); g.drawImage(sh, 30, 30);
      const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: DoubleSide })); m.userData.i = i; m.renderOrder = 8 + i; photos.add(m);
    });
    piece.inner.add(points, wire); root.add(photos); s.layers = { points, wire, photos, lo, hi, lo2, hi2, pm: points.material, wm, solid };
    // Measurements: width along the front, depth along the side, height at the back corner
    const t = 0.006, { x0, x1, z0, z1, w, d, h } = size, y = 0.012, zf = z1 + 0.13, xr = x1 + 0.13, y0 = piece.type === "pendant" ? 0.25 : piece.def.place === "wall" ? 0.06 : 0;
    const set = (i, a, b) => { const m = bars[i]; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.scale.set(Math.max(t, Math.abs(a[0] - b[0])), Math.max(t, Math.abs(a[1] - b[1])), Math.max(t, Math.abs(a[2] - b[2]))); }, k = 0.045;
    set(0, [x0, y, zf], [x1, y, zf]); set(1, [x0, y, zf - k], [x0, y, zf + k]); set(2, [x1, y, zf - k], [x1, y, zf + k]);
    set(3, [xr, y, z0], [xr, y, z1]); set(4, [xr - k, y, z0], [xr + k, y, z0]); set(5, [xr - k, y, z1], [xr + k, y, z1]);
    set(6, [xr, y0, z0], [xr, y0 + h, z0]); set(7, [xr - k, y0, z0], [xr + k, y0, z0]); set(8, [xr - k, y0 + h, z0], [xr + k, y0 + h, z0]);
    s.marks = [{ p: new Vector3((x0 + x1) / 2, y, zf), v: w }, { p: new Vector3(xr, y, (z0 + z1) / 2), v: d }, { p: new Vector3(xr, y0 + h / 2, z0), v: h }];
    // Draw every layer once out of sight, so nothing has to be prepared halfway through the steps
    points.visible = wire.visible = true; warm(); set3(3);
  }

  // k runs from 0 to 3: photos, points, mesh, finished
  function set3(k) {
    s.k = k; const L = s.layers; if (!L) return; const top = s.H + 0.03, off = s.pad;
    const at = (a) => -0.02 + (top + 0.04) * smooth(clamp(k - a)), y1 = at(0), y2 = at(1), y3 = at(2);
    // Points fill up below line 1, mesh below line 2, the finished piece below line 3
    L.lo.constant = y1; L.hi2.constant = -y2; L.lo2.constant = y2; L.hi.constant = -y3; s.piece.clip.constant = k >= 3 ? (s.piece.type === "pendant" ? top : 1e4) : y3;
    L.points.visible = k > 0 && k < 2; L.wire.visible = k > 1 && k < 3;
    const line = k < 1 ? y1 : k < 2 ? y2 : y3, f = k % 1, busy = k > 0 && k < 3 ? Math.min(1, Math.min(f, 1 - f) * 9) : 0; sweep.position.y = Math.max(0.004, line); sweep.material.opacity = busy; veil.material.opacity = busy * 0.09; sweep.visible = busy > 0.01;
    L.fade = 1 - smooth(clamp(k * 1.25)); void off;
  }

  const q = new Vector3(), right = new Vector3(), up = new Vector3();
  function update(camera, show) {
    root.visible = show > 0.01; if (!root.visible || !s.layers) return; const e = smooth(clamp(show)); disc.scale.set(s.R * e, 1, s.R * e);
    dims.rotation.y = s.piece.root.rotation.y; lineMat.opacity = smooth(clamp((show - 0.7) / 0.3)) * clamp((s.k - 2.6) / 0.4); dims.visible = lineMat.opacity > 0.01;
    // Photos fan out in front of the camera, then fly into the piece as the points appear
    const f = s.layers.fade; s.layers.photos.visible = f > 0.01; right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    const w = s.R * 0.47;
    for (const m of s.layers.photos.children) { const i = m.userData.i, x = (i - 1.5) * w * 1.04 * f, y = s.H * 0.5 + Math.abs(i - 1.5) * -0.05 * w * f; q.set(0, y, 0).addScaledVector(right, x); m.position.copy(q).addScaledVector(camera.getWorldDirection(up).negate(), s.R * 0.75 * f); m.quaternion.copy(camera.quaternion); m.rotateZ((1.5 - i) * 0.05 * f); m.scale.setScalar(w * (0.4 + 0.6 * f)); m.material.opacity = clamp(f * 1.6); }
  }
  return { root, load, clear, set: set3, update, state: s, dims };
}
