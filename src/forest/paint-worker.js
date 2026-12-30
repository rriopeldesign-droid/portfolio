// paint-worker.js: runs the texture painters off the page's main thread (bundled to /js/forest-paint.js).
// Receives { i, job: [painter name, ...args] }, replies { i, pk } with the pixel buffer transferred.
// Loaded as a plain script instead (browsers without workers), it just hands the painters to the page.
import * as paint from "./paint.js";
import * as tiles from "./tiles.js";

const P = { ...paint, ...tiles };

if (typeof document !== "undefined") window.forestPainters = P;
else self.onmessage = ({ data: { i, job } }) => {
  try {
    const pk = P[job[0]](...job.slice(1));
    self.postMessage({ i, pk }, [pk.data.buffer]);
  } catch (e) {
    self.postMessage({ i, error: String(e) });
  }
};
