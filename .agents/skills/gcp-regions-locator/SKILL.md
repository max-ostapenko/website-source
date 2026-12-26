---
name: gcp-regions-locator
description: Audit, triangulate, visually verify in Google Maps Satellite View, and update Google Cloud region and data center coordinates in public/static/data/gcp-regions.json. Use when reviewing GCP regions, hunting exact campus coordinates, cross-checking trackdatacenters.com or OpenStreetMap, verifying satellite imagery, or updating the Regions Locator map.
---

# Google Cloud Regions Locator Workflow

Systematically audit, triangulate, visually verify, and update entries in [public/static/data/gcp-regions.json](../../../public/static/data/gcp-regions.json) for the interactive Regions Locator map.

## Dataset & Schema

Defined by the `GcpRegion` interface in [src/lib/toolData.ts](../../../src/lib/toolData.ts):

```ts
{
  id: string;                              // e.g. "us-east5-lancaster" or "us-west1"
  locationName: string;                    // "City, State/Region, Country" (optional codename/address prefix)
  lat: number;                             // WGS84 (EPSG:4326), up to 6 decimals
  lng: number;                             // WGS84 (EPSG:4326), up to 6 decimals
  approximate?: boolean;                           // omit when exact
  status?: 'operational' | 'construction' | 'planned'; // omit when operational
  ownership?: 'self-built' | 'colocation' | 'partner'; // defaults to "self-built"
  gcpRole?: 'public-region' | 'specialized-region' | 'announced-region' | 'google-dc';
  parentRegion?: string;                   // official GCP region backed by this campus
  zones?: number;                          // Compute Engine standard zone count
  aiZones?: number;                        // Compute Engine AI zone count (*-ai*)
  ipv4Prefixes?: number;                   // IPv4 prefix count from gstatic cloud.json
  ipv6Prefixes?: number;                   // IPv6 prefix count from gstatic cloud.json
  cfePct?: number;                         // 0–100 Carbon-Free Energy % (region-carbon-info 2025)
  carbonIntensity?: number;                // gCO2eq/kWh grid carbon intensity (2025)
  accelerators?: string[];                 // Flagship GPU/TPU families from gcloud accelerator-types
  codename?: string;                       // verified project codename (e.g. "Project Loch")
  capacityMW?: number;                     // reported MW capacity when available
  verifiedAt?: string;                     // ISO YYYY-MM of last satellite verification
}
```

Rules:
- **ID taxonomy:**
  - Mapped to a live GCP region (`public-region` or `specialized-region`): `<gcp-region>` (primary/single campus, e.g. `us-east5`, `us-central2`, `us-west8`) or `<gcp-region>-<campus-slug>` (additional campuses, e.g. `us-east5-lancaster`, `us-central1-council-bluffs-1`, `europe-west4-groningen`). Omit `parentRegion` when `id === parentRegion`.
  - Standalone or announced campus (no live GCP region yet): `<geo>-<campus-slug>` (real continent prefix, no `X-` placeholders, e.g. `us-project-thelma`, `europe-dublin`, `asia-malaysia`).
- Keep entries sorted alphabetically by `id` (`localeCompare`).
- Omit `approximate` when visually confirmed exact; omit `status` when operational.
- Keep `ownership` explicit (`self-built`, `colocation`, or `partner`) and update `verifiedAt` (`YYYY-MM`) after re-verifying on satellite imagery.
- Never duplicate an `id`.

## 5-Step Workflow

### Step 1 — Audit & Triage (Read-Only)
1. Compare against live GCP regions and published Cloud IP ranges (unauthenticated):
   ```bash
   gcloud compute regions list --format="value(name)" --quiet
   curl -sS https://www.gstatic.com/ipranges/cloud.json | jq -r '.prefixes[].scope' | sort -u
   ```
2. Cross-check `datacenters.google/locations` and recent Google press releases for newly announced or newly operational campuses.
   - **US shell-entity bulk diff:** Query `https://trackdatacenters.com/` public paginated API (`/api/data/data-centers?limit=500&cursor={n}&fields=complete` with header `X-App-Request: 1`) via the `browser` subagent, filter for `/google|alphabet/i` across `name`, `alternateNames`, `stakeholders`, `companies`, and `info`, and Haversine-diff against all `us-*` entries in `public/static/data/gcp-regions.json` to catch LLC-shell campuses not yet listed on `datacenters.google`.
3. Run a programmatic audit on `public/static/data/gcp-regions.json` to flag:
   - Duplicate IDs or unsorted entries
   - Missing live GCP regions
   - Status drift (`construction` → operational)
   - Exact entries with `<= 3` decimal places or geographic outliers (e.g., wrong state/latitude typo)
4. Classify every `approximate: true` entry into:
   - **Self-Built** — Google-owned campus (exact building/pad pin achievable).
   - **Colocation** — Leased metro halls (narrow to host provider campus).
   - **Hybrid / Verify** — Both colocation region and nearby owned campus exist, or ownership model is unclear.
5. Group work into batches of **5–8 sites**. See [references/triage-backlog.md](references/triage-backlog.md) for the current queue.

### Step 2 — Triangulate Self-Built Campuses (3-Source Rule)
Never rely on a single directory. Triangulate every Self-Built candidate across:

1. **Source 1 — Public Records (Primary):**
   - County/municipal zoning minutes, assessor parcel IDs, U.S. Army Corps of Engineers (USACE) / environmental impact permits, utility interconnection filings, local business journals, and Google LLC shells / project codenames.
2. **Source 2 — `trackdatacenters.com` (US Second Opinion):**
   - Use the `browser` subagent to check `https://trackdatacenters.com/` for US sites.
   - Extract parcel polygons, codenames, power/cooling specs, status (`proposed`, `construction`, `delayed`), linked primary sources, and neighboring non-Google campuses (e.g., Microsoft, Meta) for disambiguation.
   - Treat it as a **second opinion**, not ground truth — it can omit active sites or mark completed pads `uncertain`.
3. **Source 3 — OpenStreetMap API (Global / Third Opinion):**
   - Essential outside the US where `trackdatacenters.com` has no coverage, and great inside the US for exact polygons/substations:
     ```bash
     curl -s "https://api.openstreetmap.org/api/0.6/map.json?bbox=<minLon>,<minLat>,<maxLon>,<maxLat>"
     ```
   - Filter ways for `industrial=data_centre`, `telecom=data_center`, `operator=Google`, `name`, `alt_name`, and `power=substation`.
   - **Coordinate system:** OSM, Google Maps, `trackdatacenters.com`, and Leaflet all use **WGS84 (`EPSG:4326`)** — no offset conversion is needed (mainland China GCJ-02 does not affect GCP regions).

### Step 3 — Triangulate Colocation Metro Regions
For metro regions without a Google-owned campus:
- Cross-reference Google Cloud Interconnect partner facilities, PeeringDB, Data Center Dynamics, and Baxtel.
- Document the host provider campus and confidence tier.
- Keep `"approximate": true` unless a single dedicated building is confirmed.

### Step 4 — Compile Structured Coordinate Dossiers
For each batch, produce a dossier per site containing:
- **Current entry** (`id`, `locationName`, `lat`, `lng`, `approximate`, `status`)
- **Proposed coordinates** (`lat`, `lng` to 6 decimals)
- **Codename / LLC shell** and **street address / parcel / industrial park**
- **Status check** (`operational` vs `construction` vs `delayed`)
- **Primary source URLs** (only verified URLs retrieved during research)
- **Confidence tier** (`High` / `Medium` / `Low`)
- **Step 5 visual cues** (expected road corners, adjacent substations, nearby landmarks to include or exclude)
- **Ready-to-apply JSON snippet** matching `GcpRegion`

### Step 5 — Visual Verification in Google Maps Satellite View
Delegate satellite checks to the `browser` subagent using direct satellite URLs:
- Built halls: `https://www.google.com/maps/@<lat>,<lng>,16z/data=!3m1!1e3`
- Active pads / intersections: `https://www.google.com/maps/@<lat>,<lng>,15z/data=!3m1!1e3`
- Wide corridors: `https://www.google.com/maps/@<lat>,<lng>,14z/data=!3m1!1e3`

What to verify on imagery:
- **Completed data halls:** Linear rooftops with flanking chiller/generator rows, cooling towers/tanks, adjacent high-voltage substation, perimeter fencing, and **no semi-truck loading docks** (distinguishes data centers from warehouses).
- **Active construction:** Large mass-graded rectangular building pads, haul roads, drainage/detention basins, or substation pads.
- **Disambiguation:** Explicitly check Google Maps POI labels so neighboring Microsoft, Meta, or utility facilities are excluded.

**Precision Promotion & Status Rules:**
- **Remove `"approximate": true`** *only* when a completed building roof or active construction pad is visually confirmed on satellite imagery (click center of main hall/pad for exact 6-decimal pin).
- **Keep `"approximate": true`** when imagery still shows ungraded farmland/prairie (imagery predates construction), even if the parcel pin is backed by a permit or `trackdatacenters.com`.
- **Status categorization:**
  - Omit `status` (`operational`, green) for live campuses, including campuses undergoing expansion.
  - Use `"status": "construction"` (amber) only when active groundwork, earthwork pads, steel framing, or commissioning is visible.
  - Use `"status": "planned"` (purple) for announced, permitted, delayed, or land-bank parcels with no visible groundwork yet.

**Human-in-the-loop fallback:** When matching a Google blog photo against satellite or Street View captures pasted by the user, compare chiller layouts, rooflines, road geometry, and fencing.

## Validation After Editing

Run after every edit to `public/static/data/gcp-regions.json`:

```bash
node -e '
const fs = require("fs");
const data = JSON.parse(fs.readFileSync("public/static/data/gcp-regions.json", "utf8"));
const ids = data.map(r => r.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
const sorted = [...ids].sort((a, b) => a.localeCompare(b));
console.log("TOTAL:", data.length, "| EXACT:", data.filter(r => !r.approximate).length, "| APPROX:", data.filter(r => r.approximate).length);
console.log("DUPES:", dupes, "| ALPHABETICAL:", ids.every((id, i) => id === sorted[i]));
' && git diff -- public/static/data/gcp-regions.json
```

Update [references/triage-backlog.md](references/triage-backlog.md) whenever a batch completes or entries are promoted to exact.

For ongoing drift monitoring against `trackdatacenters.com` (and optionally `gcloud compute regions list`), run:

```bash
npm run check:regions-drift
node scripts/check-gcp-regions-drift.mjs --with-gcloud --markdown
```
