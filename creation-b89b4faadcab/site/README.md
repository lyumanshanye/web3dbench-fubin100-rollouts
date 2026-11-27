# DeepCAD slot reconstruction

Single-page Three.js reconstruction of `fixtures/00524212.json`. There is no build step and no network access at runtime.

## Run

```sh
npm install
npm start
```

Open `http://localhost:4173/`. The small Node server serves `public/` and the original fixture.

## Geometry

- `base` is a 0.48 x 0.34 x 1.97 solid with its minimum corner at (-0.48, 0, 0).
- `plate` is the JJy rectangle with its slot-profile cutouts, extruded from z=0 to z=1.97.
- The project’s plate is separated from the base by 0.24 world units at slider value 0, since the two fixture X ranges otherwise overlap. The slider still moves the plate relative to that clearance and reports its raw value from -1 to 1.
- `window.log_stat()` returns world-space bounds as JSON and the current slider value.
- `window.setOffsetX(v)` updates the slider and plate position.

## Test

```sh
npm test
```

`npm test` starts from an already running server and checks geometry bounds, offset behavior, reset, and picking with Playwright.
