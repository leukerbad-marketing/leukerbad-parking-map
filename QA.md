# Verification · 2026-12-28

- Eight dependency-free data tests passed: coordinate validation, independent
  child-table joins, exact-coordinate grouping, strict EV filtering, alias
  search, tariff semantics, clearance distinctions, safe links and API errors.
- Chromium headless browser verification passed against the application served
  over local HTTP, including the bundled Leaflet and MarkerCluster libraries.
- Live Supabase reads rendered all 14 places; live OSM background tiles loaded
  without the unavailable-map warning.
- Fixture-based browser checks covered:
  - 14 listed places; 4 with confirmed charging and 7 with an indoor area.
  - Name/alias search, including Briggu → Fischweiher.
  - Shared coordinates: both Flaschen entries accessible in one popup.
  - Explicit seasonal tariff labels and free-summer wording.
  - Missing prices distinguished from a failed prices request.
  - Base-table failures retain the previously loaded dataset with a persistent
    notice, including after search/filter interaction.
  - No results clears map markers and shows an empty state.
  - Directions links use HTTPS.
  - No uncaught application errors.
- Layout verified at 1050, 620, 375 and 320px widths in a 640px iframe. At narrow
  widths, map height remained at least 240px, the list had its own scroll area,
  and the page had no horizontal or vertical overflow beyond the iframe height.
- Desktop and mobile renderings inspected. Markers cluster when zoomed out.

Not verified here: Safari/Firefox, a real hotel CMS, deployment to GitHub Pages,
and proprietary brand webfonts. No repository or public website was created.
