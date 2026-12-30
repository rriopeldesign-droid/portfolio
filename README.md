# Robert Riopel, Senior Product Designer

The source of **[robertriopel.ca](https://robertriopel.ca)**, the portfolio of Robert Riopel: Senior Product Designer | Product Design, Design Systems & AI Tooling | Co-founder, DateNight. Based in Canada, with $8M+ in measurable impact.

- Portfolio: [robertriopel.ca](https://robertriopel.ca)
- Case studies: [robertriopel.ca/work.html](https://robertriopel.ca/work.html)
- About: [robertriopel.ca/about.html](https://robertriopel.ca/about.html)
- Writing: [robertriopel.ca/writing/](https://robertriopel.ca/writing/)
- Essay: [The End of Figma](https://robertriopel.ca/death-of-figma/)
- LinkedIn: [robert-riopel-product-design](https://www.linkedin.com/in/robert-riopel-product-design/)

## How the site is built

Static HTML on GitHub Pages, no framework. A push to `main` deploys it.

- The homepage is a walk through a 3D forest, drawn by its own small WebGL2 renderer (`src/forest/gl.js`). The engine is in `src/forest/` and is bundled to `js/forest.js`.
- The opening still shown while the forest loads is rendered from the real scene. Run `npm run build:still` after changing how the first view looks.
- `index.html`, `de/index.html` and `fr/index.html` are generated from `src/home/` (template, head per language, and the words in `src/home/strings.mjs`). Edit those, not the generated pages.
- Styles: Tailwind CSS from `src/input.css` to `css/style.css`, plus the hand-written `css/forest.css`.
- `llms.txt` and `llms-full.txt` describe the site for AI assistants.
- Share images: `src/og/og-image.html` (homepage and About) and `src/og/og-page.html` (every other page). With the site served on port 8123, `node scripts/build-og.mjs` renders them all to `img/og/`.
- Writing: `writing/` holds the index and one folder per article. New articles start from `src/writing/article.html`.
- Cookies: `js/consent.js` runs on every page. It asks the question, remembers the answer and loads Microsoft Clarity only on robertriopel.ca, only after Accept. Any link with `data-cookie-settings` reopens it. The privacy pages are `privacy/`, `de/datenschutz/` and `fr/confidentialite/`, so update all three when something changes.

```bash
npm install
npm run build
```

The deploy workflow stamps sitemap and structured-data dates from git history, then notifies search engines through IndexNow.
