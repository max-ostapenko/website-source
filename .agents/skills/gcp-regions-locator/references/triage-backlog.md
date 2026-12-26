# Approximate Regions Triage Backlog

Current dataset snapshot: **116 total** (**63 Exact**, **53 Approximate** — includes `europe-west15` restricted/geofeed anchor and Thales S3NS Germany/France sovereign cloud regions).  
**All 7 initial triage batches are complete!** Remaining `approximate: true` entries are either:
- **Multi-zone colocation metro regions** (anchored to a verified primary host/partner campus), or
- **Imagery-gated `planned` / `construction` parcels** (re-check periodically as newer satellite imagery lands).

## Batch 1 — Completed / Imagery-Gated
Promoted to Exact:
- `us-west8` (`33.35326, -111.673903`, operational)
- `us-kansas-city` (`39.174524, -94.461885`, `construction`)
- `us-stillwater` (`36.171469, -97.039187`, `construction`)

Kept Approximate pending newer satellite imagery (re-check periodically):
- `us-west-memphis` (`35.108877, -90.216323` — USACE permit inside TDC polygon; ungraded farmland on imagery)
- `us-cheyenne` (`41.031694, -104.7964` — Switchgrass / Tallgrass parcel west of US-85; ungraded rangeland on imagery, TDC status `delayed`)

## Batch 2 — Completed / Imagery-Gated
Promoted to Exact:
- `us-project-thelma` (`32.992113, -99.578608`, `construction` — canonical `GCTHM` / `10357 Loop Rd` site; **`us-southX-lueders` merged into this entry**)
- `us-meitner-energy-center` (`35.589576, -100.717894`, `construction` — Google Maps `PKN Data Center` POI at `8830 Co Rd 21, Miami, TX`)
- `us-project-goodnight` (`35.018445, -101.311516`, `construction` — active 4-hall Crusoe/Google campus at `10001 Lima Rd, Claude, TX`)

Kept Approximate pending newer satellite imagery / parcel confirmation:
- `us-pine-island` (`44.22483, -92.6442` — TDC `#10923 Project Skyway` parcel; ungraded farmland on imagery)
- `us-columbia-county` (`33.51421, -82.34112` — TDC `#10597 White Oak Technology Park` parcel; ungraded timberland on imagery; exclude Amazon AGS1/AGS5 SE)
- `us-project-rise` (`34.0735, -99.1494` — active DC hall E of Oklaunion power plant on FM 2897; no Google Maps POI label yet, confirm owner via Wilbarger CAD/TDLR)

## Batch 3 — Completed / Imagery-Gated
Promoted to Exact:
- `europe-north2-horndal` (`60.316, 16.405`, `construction` — active mass-graded pad N of Svenska Kraftnät `Horndal 1/2` 220 kV substations)
- `europe-west1-farciennes` (`50.4372, 4.573`, `construction` — Google Maps `Charleroi SAM 3A` campus at Ecopôle; Hall 1 structurally complete + expanding SE)

Kept Approximate pending newer satellite imagery:
- `europe-north1-kajaani` (`64.111, 27.105` — Otanmäki/Humpinsuo area; imagery predates 2026 forest clearing)
- `europe-north1-muhos` (`64.835695, 26.128382` — OSM `relation/21420045` `Googlen Muhoksen datakeskus` center; imagery predates 2026 clearing)
- `europe-north1-vaala` (`64.5795, 26.693` — Fingrid `Nuojua` substation area; ungraded forest/farmland on imagery)
- `europe-west3-dietzenbach` (`50.008, 8.792` — Gewerbegebiet Dietzenbach; **excluded** EdgeConneX `EDCFRA01` at `Waldstraße 43`)

---

## Batch 4 — Completed / Imagery-Gated
Promoted to Exact:
- `asia-east1` (`24.139163, 120.424861`, operational — 3+1 halls, cooling towers, HV substation at Zhangbin West 2nd Rd)
- `asia-malaysia` (`3.222513, 101.517405`, `construction` — `EBP1A Data Center Site Office`, topped-out hall, dual cooling towers, 2 substations)

Kept Approximate & reclassified to `planned` pending newer satellite imagery:
- `asia-east1-tainan` (`23.032005, 120.13697` — TTIP `No. 600, Keji 5th Rd`; undeveloped brush parcel)
- `asia-east1-yunlin` (`23.723163, 120.504071` — Yunlin Tech Park `No. 6, Kegong 6th Rd`; no DC hall visible)
- `asia-southeast3-chonburi` (`13.0948, 101.1081` — WHA Bo Win / `Quartz Computing`; **excluded** `Data Zone` at `13.098292, 101.110596`)
- `asia-visakhapatnam` (`17.897742, 83.322064` — `Tarluvada IT Hub & Data Center Hub`; ungraded hillside ridge)
- `southamerica-west1` (`-33.520556, -70.721667` — Cerrillos ~23 ha plot; vacant dirt/grass, air-cooled redesign cleared by SEA Oct 2026)

---

## Batch 5 — Completed (Colocation / Hybrid, kept Approximate)
All 9 anchored to verified primary partner/colocation campuses (`approximate: true` retained since multi-zone metro regions span multiple AZ facilities):
- `europe-west2` (`51.522463, -0.62905`, operational — Equinix Slough LD5)
- `europe-west6` (`47.446408, 8.210975`, operational — Green Datacenter Lupfig)
- `europe-west8` (`45.504668, 9.349725`, operational — Noovle / TIM Cassina de' Pecchi; corrected ~320 m NW off DHL)
- `europe-west9` (`48.92759, 2.35165`, operational — Equinix PA2/PA3 Saint-Denis)
- `europe-west10` (`52.538207, 13.237968`, operational — NTT Berlin 1 `BER1`; **Mittenwalde build cancelled July 2025**)
- `europe-central2` (`52.236467, 21.116726`, operational — Atman Warsaw-1)
- `europe-north2` (`59.362826, 17.955618`, operational — Equinix SK1 Bromma; **fixed ~100 km off Sweden centroid**)
- `europe-athens` (`37.871147, 23.870759`, `planned` — Digital Realty ATH1–ATH3 Koropi; GCP region not yet GA)
- `europe-ankara` (`39.798156, 32.419173`, `planned` — Turkcell Ankara Veri Merkezi; GCP region targeted 2026–2028)

---

## Batch 6 — Completed (Colocation / Hybrid, kept Approximate)
All 12 anchored to verified primary partner/colocation campuses (`approximate: true` retained since multi-zone metro regions span multiple AZ facilities):
- `northamerica-northeast1` (`45.49744, -73.57111`, operational — Cologix MTL3)
- `northamerica-northeast2` (`43.650854, -79.361951`, operational — Equinix TR2, 45 Parliament St)
- `northamerica-south1` (`20.567105, -100.25618`, operational — KIO Networks QRO1, El Marqués)
- `southamerica-east1` (`-23.491855, -46.777544`, operational — Ascenty SP2/SP3 Osasco)
- `southamerica-east1-vinhedo` (`-23.071035, -47.011837`, operational — Ascenty VIN01/02)
- `us-west2` (`34.047941, -118.255659`, operational — CoreSite LA1 / One Wilshire)
- `us-west3` (`40.586041, -111.969912`, operational — Aligned SLC-01, West Jordan)
- `africa-south1` (`-26.137944, 28.197546`, operational — Teraco Isando JB1)
- `me-central1` (`25.310375, 51.503879`, operational — Ooredoo QDC1 POI; QDC5 unlabeled)
- `me-central2` (`26.243685, 49.984977`, operational — Gulf Data Hub Dammam 2nd Industrial City; center3 unlabeled)
- `me-west1` (`32.093126, 34.858683`, operational — MedOne Petah Tikva PT1)
- `me-kuwait` (`29.2856, 47.818`, `planned` — Al-Sulaibiya; ungraded desert/ag land)

---

## Batch 7 — Completed (Colocation / Hybrid, kept Approximate)
All 11 anchored to verified primary partner/colocation campuses (`approximate: true` retained since multi-zone metro regions span multiple AZ facilities):
- `asia-east2` (`22.266065, 114.246628`, operational — MEGA-i Chai Wan, Hong Kong)
- `asia-northeast1` (`35.688373, 139.765809`, operational — Equinix TY4 Otemachi, Tokyo)
- `asia-northeast2` (`34.694779, 135.492125`, operational — NTT Telepark Dojima Bldg 2, Osaka)
- `asia-northeast3` (`37.583063, 126.886938`, operational — Equinix SL1 Mapo-gu, Seoul)
- `asia-south1` (`19.113963, 72.892902`, operational — Equinix MB1 / Boomerang, Mumbai)
- `asia-south2` (`28.552504, 77.483199`, operational — Yotta D1 Greater Noida, Delhi NCR)
- `asia-southeast2` (`-6.304523, 107.097716`, operational — DCI Indonesia H1 / MM2100 Cibitung, Jakarta)
- `asia-southeast3` (`13.663224, 100.651703`, operational — TCC Technology BNDC, Bang Na, Bangkok)
- `australia-southeast1` (`-33.918205, 151.189362`, operational — Equinix SY4 Alexandria, Sydney)
- `australia-southeast2` (`-37.821708, 144.915592`, operational — Equinix ME1/ME2 Port Melbourne)
- `australia-auckland` (`-36.614482, 174.664079`, `planned` — CDC Silverdale; host campus built, GCP region not yet GA)

---

## TDC Bulk Diff Additions — Completed / Imagery-Gated
Added & Exact:
- `us-east4-mango-farms` (`38.776352, -77.585683`, operational — 2 completed halls + `Rollins Ford Substation`)
- `us-project-pegasus` (`32.985152, -85.055593`, `construction` — `Mustang/Pegasus` at `411 Pegasus Pkwy`)
- `us-project-maize` (`41.713526, -86.842885`, `construction` — `Project Maize Data Center` shell + HV substation pad)
- `us-project-journey` (`33.135277, -99.567624`, `construction` — active grading pad w/ `Clark Construction, LLC` POI)

Added & Kept Approximate pending newer satellite imagery:
- `us-project-clydesdale` (`36.273761, -95.90849` — SW of E 86th St N & N Sheridan Rd; ungraded pasture/forest)
- `us-project-louie` (`39.592748, -86.463433` — ungraded farmland; POI `Holder MNO campus` on NE parcel)
- `us-project-raspberry` (`37.44555, -79.9223` — ungraded pasture N of Munters Corp; same Botetourt park as `Greenfield`)

## Partner / Lease-Backstop Sites Added
- `europe-s3ns-france` (`48.8, 2.28`, approximate, operational — Thales S3NS sovereign cloud in Île-de-France; revisit in 2027 for exact host details)
- `europe-s3ns-germany` (`52.42, 13.45`, approximate, `construction` — Thales Secure Cloud Deutschland / S3NS across 3 isolated Berlin-Brandenburg facilities; early access Dec 2026, commercial launch targeted early 2027; revisit in 2027)
- `us-lake-mariner` (`43.3595, -78.605`, exact, operational — TeraWulf / Fluidstack / Google lease, 500 MW)
- `us-river-bend` (`30.757864, -91.330917`, approximate, `planned` — Hut 8 / Fluidstack lease backstop, 245 MW)
