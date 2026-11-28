# Grey Tile Roof Inspector

A single-page Three.js gable-roof viewer with 192 individually selectable ceramic tiles.

## Run

```bash
npm install
npm start
```

Open `http://localhost:4173/`. The app serves local copies of Three.js and the three texture fixtures, so it makes no network requests after install.

## Controls

- Drag to orbit; scroll to zoom.
- Click a tile to inspect it.
- Press `R` to clear the selection.
- `window.log_stat()` returns selection, hit point, and tile count as JSON.
- `window.goto_tile(id)` selects tile IDs `0`-`191`; it returns `false` for invalid IDs.

Tile IDs are row-major per slope: IDs `0`-`95` cover the `+Z` slope and `96`-`191` cover the `-Z` slope.
