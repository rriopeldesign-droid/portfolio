// Bundles the forest: js/forest.js (the walk) and js/forest-paint.js (the painters, run in workers).
// Run with `npm run build:forest` (also part of `npm run build`).
// The shaders are written with comments for people; visitors get them without.
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const shaders = {
  name: "shaders",
  setup(b) {
    b.onLoad({ filter: /src\/forest\/(shaders|post)\.js$/ }, async ({ path }) => {
      const tidy = (glsl) => glsl.replace(/\/\/.*$/gm, "").replace(/[ \t]+$/gm, "").replace(/^\s+/gm, "");
      return { contents: (await readFile(path, "utf8")).replace(/(\/\* glsl \*\/ `)([^`]*)`/g, (_, open, glsl) => open + "\n" + tidy(glsl) + "`") };
    });
  },
};
const shared = { bundle: true, minify: true, target: "es2020", plugins: [shaders], logLevel: "warning" };
await Promise.all([
  build({ ...shared, entryPoints: ["src/forest/main.js"], format: "esm", outfile: "js/forest.js" }),
  build({ ...shared, entryPoints: ["src/forest/paint-worker.js"], format: "iife", outfile: "js/forest-paint.js" }),
]);
