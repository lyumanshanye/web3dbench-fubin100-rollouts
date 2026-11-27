# For Each Element

A single-page Three.js demo that iterates over a 4 × 3 face grid and grows one deterministic building for each selected face.

## Run

```sh
npm install
npm start
```

Open `http://localhost:4173/`.

- Click a face tile or a building outline to select it.
- Click **Invert selection** (or press `I`) to invert every face's `selected` attribute.
- `window.log_stat()` returns the exact generated building data.
- `npm test` runs the Playwright regression test (requires Chromium via `npx playwright install chromium`).
- `node screenshot.mjs` captures `screenshot.png`.
