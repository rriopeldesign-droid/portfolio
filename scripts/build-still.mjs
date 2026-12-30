// Renders the homepage's opening still from the real forest, with headless Chrome:
//   img/forest-still.webp (landscape) and img/forest-still-tall.webp (phones)
// The page shows it while the live forest loads, then the canvas fades in over the same view.
// Run `npm run build:still` after changing how the opening scene looks (needs js/forest-paint.js built).
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, normalize } from "node:path";
import { build } from "esbuild";

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const bundle = (await build({ entryPoints: ["src/forest/still.js"], bundle: true, format: "esm", target: "es2022", write: false })).outputFiles[0].text;
const page = `<!doctype html><link rel="stylesheet" href="/css/fonts.css"><script type="module" src="/js/still.js"></script>`;
const TYPES = { js: "text/javascript", css: "text/css", woff2: "font/woff2" };
const tmp = mkdtempSync(join(tmpdir(), "still-"));
let chrome;

const finish = (code) => { chrome?.kill(); server.close(); setTimeout(() => { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); process.exit(code); }, 400); };
const server = createServer((req, res) => {
  const path = normalize(req.url.split("?")[0]);
  if (req.method === "POST" && path.startsWith("/save/")) {
    const chunks = [];
    req.on("data", (c) => chunks.push(c)).on("end", () => {
      res.end();
      const name = path.slice(6), body = Buffer.concat(chunks);
      if (name === "done") return finish(0);
      if (name === "error") { console.error("build-still:", body.toString()); return finish(1); }
      if (!/^forest-still(-tall)?\.webp$/.test(name)) return;
      writeFileSync(join("img", name), body);
      console.log(`build-still: wrote img/${name} (${(body.length / 1024).toFixed(1)} KB)`);
    });
    return;
  }
  const type = TYPES[path.split(".").pop()];
  if (path === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page);
  if (path === "/js/still.js") return res.writeHead(200, { "content-type": TYPES.js }).end(bundle);
  if (type && /^\/(js|css|fonts)\/[\w.-]+$/.test(path) && existsSync("." + path)) return res.writeHead(200, { "content-type": type }).end(readFileSync("." + path));
  res.writeHead(404).end();
});
server.listen(0, "127.0.0.1", () => {
  chrome = execFile(CHROME, ["--headless=new", "--no-first-run", `--user-data-dir=${tmp}`, `http://127.0.0.1:${server.address().port}/`], () => {});
});
setTimeout(() => { console.error("build-still: timed out"); finish(1); }, 60000).unref();
