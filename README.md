# Leukerbad parking map

A German, responsive iframe map using the four live public LeukerbaDB parking
tables. Plain HTML/CSS/JavaScript, locally bundled Leaflet 1.9.4 + MarkerCluster 1.5.3, OpenStreetMap
background tiles. No framework or build step. No database writes.

## Try it on Windows

1. Extract the ZIP. Open the folder containing **index.html and preview.html**.
2. Open a terminal in that folder and run `py -m http.server 8000`.
3. Open http://localhost:8000/preview.html for wide and narrow embeds.
4. The widget alone is http://localhost:8000/.

On macOS/Linux use `python3 -m http.server 8000`. Opening via file:// is not
supported, because the application uses ES modules. If preview.html returns 404,
check the terminal's current directory: `dir` should show preview.html directly.

## Hosting and iframe

Host this folder on any HTTPS static host, including GitHub Pages. No Python
server is needed in production. For a new GitHub repo named
`leukerbad-parking-map` under `anka-gueldenpfennig`:

1. Push this folder's contents to branch `main` at the repository root. Include
   `.github/workflows/pages.yml` (a hidden folder in some file browsers).
2. Settings → Pages → Build and deployment → GitHub Actions.
3. Run the workflow or push another change. The workflow runs tests and publishes
   only the website files and vendor directory.

After publication at that repository name, use:

```html
<iframe
  src="https://anka-gueldenpfennig.github.io/leukerbad-parking-map/"
  title="Parkplätze in Leukerbad"
  width="100%"
  height="640"
  style="display:block; width:100%; height:640px; border:0;"
  loading="lazy"
></iframe>
```

**That URL is a proposed destination, not an already published site.** A GitHub
repo has not been created or changed by this deliverable. Change src if hosting
elsewhere. A CMS must allow iframe embeds and the chosen host in its frame policy.
A restrictive iframe sandbox may block scripts or the Supabase requests.

Recommended width ≥ 320px and height ≥ 640px. The app fills the iframe height
(minimum 520px). On narrow screens the map sits above a separately scrolling list;
on wide screens the list is beside the map. Wheel zoom is disabled so scrolling
the surrounding hotel page remains comfortable; zoom buttons and touch work.
Popup details scroll inside the map. Every location is also keyboard-accessible
through the list. Location permission is not requested.

## Data and interpretation

The data was checked against the actual public API and the current parking
handover documentation on 2026-12-28. Initial read: 14 places, 15 areas, 25 tariffs,
28 confirmed payment rules. All 14 places have coordinates. Values remain live;
there is no bundled snapshot substituted for a failed API request.

- `parking_information`: base places, IDs, names/aliases, latitude/longitude,
  Google Maps URLs, confirmed capacity totals, maximum stay and edit timestamp.
- `parking_areas`: independently joined sections with their own parking type,
  height limit, charging and coach suitability. Approximate capacity descriptions
  remain distinct from confirmed totals. Do not treat these as live vacancies.
- `parking_prices`: independently joined quoted CHF tariffs with their exact
  durations, seasons, labels and conditions.
- `parking_payment_types`: independently joined confirmed accepted or explicitly
  rejected payment methods. A missing rule is unknown, not a refusal.

Parent places remain present when child rows are absent. Independent reads avoid
multiplying areas × prices × payment methods. Requests are paged and ordered.
No joins on names, and no geocoding or added coordinates.

At initial build two exact-coordinate pairs exist: the garage and surface lot at
Leukerbad Therme, and the garage and surface lot at Flaschen. Each pair uses one
marker labelled **P2** whose popup contains both complete entries. Selecting
either entry in the list opens that popup. Other markers use the list number.
Nearby markers are additionally grouped at low zoom; the circle count is the
number of parking locations (not just marker groups). Clicking a circle zooms in.
No marker is moved to an invented position to separate the entries. Missing or
invalid coordinates remain accessible through the list and are reported above
it. 'Alle anzeigen' fits the current filtered set.

Filters: 'Mit Ladestation' requires at least one area with ev_charging=true;
'Überdacht' requires an indoor area. These are separate modes and do not combine
vehicle criteria from different areas. Search matches the name and aliases.

All seasons are explicitly labelled in tariffs; no season dates are inferred
from the calendar. Unknown seasons remain qualified. Hourly prices are not
extrapolated. Free-summer labels are preserved as an overall tariff, rather than
misleadingly describing only a free hour. Null/missing prices are not zero.
Maximum stay is shown separately from ticket validity. 'No posted limit' and
'clearance unverified' are distinct; neither guarantees that every vehicle fits.

Current known English capacity descriptions and the free-summer label/condition
have German display translations in app.js/data.js. Newly entered free text is
shown as entered; maintain it in German or extend the display translations.

## Refresh and failures

Fetches live data on opening, then every 30 minutes while the document is visible.
Returning to a tab refreshes if due. A manual 'Aktualisieren' button and network
reconnection trigger a reload. Each table request has a 15-second timeout.

If the base table fails, a visible error appears; a previously loaded dataset
stays visible with a failed-refresh notice. A successful empty base response
clears all prior places. If a child read fails, locations remain on the map and
the corresponding detail section explicitly says it is unavailable. Missing
rows in a successful response say no details have been recorded.

The footer's 'Geladen' time is the browser read time. Popup 'Zuletzt bearbeitet'
is the latest edit timestamp among that place and its displayed child records;
it is not verification of prices or live occupancy. Manual data does not expire
after minutes as the bath status in the earlier widget does.

## Configuration and design

`config.js` contains the previously supplied public Supabase URL and publishable
key. Browser-visible credentials are intentional. Database grants/RLS enforce
read access; no secret or service-role key is included. Existing policies and data
have not been changed. A public key must only access tables safe for public use.

White background, red #CB2C30, gold #CBA052. Typography falls back to Helvetica and
Arial. Licensed Mark Pro Bold and Helvetica Now Text webfonts are not included;
add licensed font files/@font-face rules to apply them later. This package is a
separate parking widget and does not modify the weather/baths widget.

No application cookies, analytics, tracking scripts, geolocation or external font
requests. The browser does contact Supabase and the configured tile provider.
Routing links open the stored Google Maps URL in a new tab.

## Background map and licensing

Leaflet 1.9.4 (BSD) and MarkerCluster 1.5.3 (MIT) are bundled locally, including
their licences in vendor/. Its CSS
contains optional default icon/layer-image references; this app uses custom
markers and no layer picker, so those images are unused.

The default OSM Standard background uses visible attribution and normal browser
caching/referrers. Do not hide the attribution, bulk-download tiles or add offline
prefetching. OSM's public tile service is best-effort and subject to its usage
policy: https://operations.osmfoundation.org/policies/tiles/

Before a broad hotel rollout, select a tile service with suitable traffic terms
and service guarantees if needed. The URL/attribution are replaceable in config.js.
Do not put a secret provider token in browser code. If tiles fail, a warning
appears while the parking list remains usable.

## Verification

Run `npm test` (Node 22+; no npm dependencies required) for the data semantics tests.
Browser verification details are recorded in QA.md. Database changes are not needed.
