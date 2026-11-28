# bulletRigidSet

Single-page Three.js viewer for four rigid sets over a 4x3 grid of static boxes.

## Run

```sh
npm install
npm start
```

Open http://localhost:3000/.

The page imports a local copy of Three.js from `vendor/three.module.min.js`, so
it does not depend on a CDN or a build step. `npm test` runs Playwright smoke
tests and real canvas-click checks against a server already running on port
3000.

## Browser API

- `window.saveSets()` serializes the four sets to the `bulletRigidSets`
  localStorage key and returns the JSON string.
- `window.loadSets()` restores that key, re-renders colors, and returns the
  number of sets (0 for missing or invalid JSON).
- `window.log_stat()` returns `{ setCount, activeSetId, memberCounts, colorOf }`.
- `window.reset()` performs the same reset as the Reset button.

Click a box to toggle it in the active set. Drag the scene to look around;
double-click to return to the initial camera. The palette is enabled only when
the active set has color override turned on.
