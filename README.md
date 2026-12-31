# Azul Niwas Kitchen Visual Studio

A self-contained, 100% data-driven photo decision studio for the Azul Niwas kitchen (`350 Madrid St`).  
Served locally at `http://localhost:8777/` (`python3 -m http.server 8777 --bind 127.0.0.1 --directory .`) and published to GitHub Pages at `https://dhanur.github.io/azul-niwas-kitchen/`.

## Architecture (Zero Kitchen Hardcoding in UI or QA)

Both the React/Silk frontend (`src/App.jsx` + `src/studio.css` bundled into `app.js` + `app.css`) and the 5-check automated QA suite (`eval_studio.py`) contain **zero hardcoded kitchen options or view IDs**. Every view, layer rule, hotspot, pinned finish group, spatial zone accordion, and open-cabinet zoom is driven declaratively by **`catalog.json`**.

```text
outputs/studio/
├── index.html          # Lightweight app shell loading app.css + app.js
├── catalog.json        # Declarative 4-primary-view menu, layers, hotspots, zooms & product links
├── src/                # React + @silk-hq/components source (App.jsx, studio.css)
├── app.js / app.css    # Minified production bundle (zero node_modules stored in repo)
├── build_layers.py     # FFT alignment, feathered RGBA mask extraction & Morning/Night relighting
├── eval_studio.py      # Room-agnostic 5-check QA & Playwright Desktop/Mobile E2E suite
├── masks.json          # Normalized polygon and box masks per view
├── img/                # Archived camera-locked source plates, Today photos & open-interior views
└── layers/             # Pre-aligned Morning/Night base plates & transparent RGBA overlays
```

## Four Uniform 16:9 Primary Room Views (`1344 × 756`)

1. **`Full View` (`v1`):** Sweeping hall-entry view across the cooking stack, corner sink, main counter, ceiling light rings, and lived-in `Tidy / Messy` state (`img/hall-today.jpg`).
2. **`Main Counter` (`v6`):** Square-on full elevation covering the corner sink, pot rack, parlor palm, dishwasher, Breville cubby, waterfall end, 33" pantry wall, and pantry door together (`img/main-counter-today.jpg`).
3. **`Side Counter` (`v5`):** Centered, uncropped elevation of the full 80" side counter framed by the hall and dining doorways (`img/side-wide-today.jpg`).
4. **`Fridge Wall` (`v3`):** Pantry door, built-in stainless fridge, and swappable 3-zone coffee & wine niche (`img/fridge-today.jpg`).

Secondary close-ups (`Corner Sink` `v2`, `33" Wall Zoom` `v4`) and open-interior / special-angle views (`Under Cooktop`, `Breville Garage`, `Open Dishwasher`, `Narrow Trash`, `Dish Cabinet`, `Look Up`, `Cabinet Sides`, `Pulled-Out Coffee`) open cleanly via zoom chips or hotspots without hijacking the camera during normal option browsing.

## Navigation, Shortcuts & Verification

- **Pinned `Room Finishes` + Spatial Wall Zones:** Global finishes (`Countertop`, `Open Ends`, `Hardware`, `Light Rings`) stay docked above the five wall zones, while clicking options updates the active view in place whenever visible.
- **Optical Polish & Shortcuts:** 185ms double-buffered canvas crossfade, press-and-hold `Hold Today` (`Space`), draggable `Compare` split slider (`C`), primary view keys (`1`–`4` or `[` / `]` / arrows), `Morning / Night` (`L`), and the **`My Build`** summary & share-link drawer (`B`).
- **Mandatory QA Gate:** Run `python3 eval_studio.py --port 8777` after any change and visually inspect `eval_01_today_vs_default.jpg`, `eval_02_morning_vs_night.jpg`, and `eval_03_inside_views.jpg` before committing or publishing.
