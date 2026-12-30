// still.js: renders the opening view once, for the picture the page shows while the live forest
// gets ready. Only scripts/build-still.mjs loads this; it is never published.
import { Renderer, Camera } from "./gl.js";
import { buildWorld, pathX, STOPS } from "./world.js";

const save = (name, body) => fetch(`/save/${name}`, { method: "POST", body });

// Exactly where main.js puts the camera on its first frame
async function shoot(name, w, h, fov, quality) {
  const canvas = document.createElement("canvas");
  const renderer = new Renderer(canvas), camera = new Camera(fov, 0.1, 160), z = STOPS[0].cam;
  const world = await buildWorld({ quality: 1 });
  renderer.setSize(w * 2, h * 2, 1); // drawn at twice the size, then scaled down for clean edges
  camera.setLens(fov, w / h);
  world.setSize(h * 2, 1, fov);
  camera.position.set(pathX(z), 1.62, z);
  camera.lookAt(pathX(z - 9), 1.75, z - 9);
  world.update(0, 0, camera, null);
  world.look.edge = 0; // the page darkens the edges itself (.forest-sky), to fit any window
  renderer.render(world.scene, camera, world.look);
  const out = new OffscreenCanvas(w, h), x = out.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(canvas, 0, 0, w, h);
  await save(name, await out.convertToBlob({ type: "image/webp", quality }));
}

try {
  // The camera's height of view is fixed, so a still scaled to the window's height lines up at any width
  await shoot("forest-still.webp", 1440, 600, 55, 0.32);
  await shoot("forest-still-tall.webp", 560, 700, 68, 0.35);
  await save("done", "");
} catch (e) { await save("error", String(e?.stack || e)); }
