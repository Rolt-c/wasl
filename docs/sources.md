# Data sources and assumptions

Every number in `data/network.source.json`, with where it came from. **A** = assumption (illustrative, needs a real source before anyone relies on it).

## Nodes
| Item | Value | Source | Flag |
|---|---|---|---|
| Port, dry port, zone and city coordinates | lon/lat to ~0.05° | Approximate positions read from public maps (OpenStreetMap) | A — replace with exact OSM node coordinates |
| Riyadh Integrated Logistics Zone | 46.70, 24.96 | Approximate, near King Khalid International Airport | A |
| Sudair and Al-Kharj dry ports; Al-Khumrah, Dammam Logistics Park, SPARK, Oxagon | Approximate positions from public maps | A |
| Node list | 8 seaports, 3 dry ports, 5 logistics zones, 10 cities | Chosen for coverage, not a complete list of Saudi facilities | A |

## Corridors (edges)
| Item | Source | Flag |
|---|---|---|
| Road links | Main intercity highways, simplified to straight segments with a few waypoints | A |
| Rail: Dammam–Hofuf–Al-Kharj–Riyadh (east line), Riyadh–Sudair–Qassim–Hail–Al Jouf and Ras Al-Khair–Sudair (north line) | Public route maps of the Saudi rail network, simplified | A — replace with OSM `railway=rail` geometry |
| Landbridge (Jeddah–Al-Khumrah–Riyadh, Dammam–Jubail) | Marked **planned**; only used when the Landbridge scenario is on | A — planned alignment is not public in detail |
| Sea lanes | Coastal shipping plus the route around the peninsula via Bab el-Mandeb and Hormuz | A |
| `distanceKm` | Great-circle length along waypoints × detour factor (road 1.22, rail 1.12, sea 1.08), computed by `tools/build-network.mjs`. Run with `--osrm` to replace road distances with OSRM driving distances | A (detour factors) |

## Mode parameters (per TEU), December 2026
| Mode | Speed | Cost / TEU-km | Mode-switch handling | Switch time | CO₂ / TEU-km |
|---|---|---|---|---|---|
| Road | 62 km/h × 1.2 rest factor (A) | SAR 2.30 — calibrated to ~SAR 2,500 per container Jeddah→Riyadh, Oct 2026 ([Buzyb](https://buzyb.biz/lcl-shipment-saudi-arabia/)) | SAR 250 (A) | 1 h (A) | 0.95 kg — GLEC v3.0, 0.095 kg/t-km × 10 t ([Climatiq](https://www.climatiq.io/data/emission-factor/3e0ca9a2-9ad3-4634-b241-6b484e7bf040)) |
| Rail | 55 km/h (A) | SAR 1.18 — SR 666 per 20 ft round trip Dammam–Riyadh Dry Port, ~566 km ([SGP Intermodal tariff, 1 Mar 2026](https://www.saudiglobalports.com.sa/PDFS/SGP%20Intermodal%20-Announcement%20on%20Dry%20Port%20Tariff%20wef%2001Mar2026%20(Final).pdf)) | SAR 128 — 2 × SR 64 lifts (same tariff) | 8 h (A) | 0.30 kg — GLEC v3.0, 0.0302 kg/t-km × 10 t ([Climatiq](https://climatiq.io/data/emission-factor/be43e9e9-3239-4537-a6da-23fa31ab611e)) |
| Sea | 28 km/h, ~15 kn (A) | SAR 0.42 (A) | SAR 700 (A) | 18 h (A) | 0.076 kg — GLEC, container ship global average ([Climatiq](https://www.climatiq.io/data/emission-factor/465b6943-a184-4d63-9d85-e80ef30c246d)) |

(A) = assumption. The 10 t cargo per TEU used to convert per-tonne factors is also an assumption. Default port dwell is 72 h, Mawani's long-standing 3-day target.

## Cargo rules
| Cargo | Cost factor | Road speed | Extra at sea ports | Rail | Flag |
|---|---|---|---|---|---|
| Dry | ×1.00 | ×1.00 | 0 h | yes | A |
| Reefer | ×1.22 | ×1.00 | 0 h, warn over 72 h dwell | yes | A |
| Dangerous goods | ×1.35 | ×0.85 | +6 h | yes | A |
| Out of gauge | ×1.50 | ×0.70 | +8 h | no | A |

## Scenarios
| Scenario | Effect | Flag |
|---|---|---|
| Landbridge | Opens edges tagged `landbridge` | A |
| Strait of Hormuz closed | Closes edges tagged `hormuz`. Closed since 28 Feb 2026 ([MDPI](https://www.mdpi.com/2071-1050/18/18/9534)) | Sourced event |
| Bab el-Mandeb closed | Closes edges tagged `bab-el-mandeb`. Shut to Saudi cargo since Sept 2026 ([Fastmarkets](https://www.fastmarkets.com/insights/regional-conflict-realigned-gulf-commodity-shipping-in-2026-what-comes-next/)) | Sourced event |
| East rail outage | Closes edges tagged `east-line` | A |
| Jeddah congestion | +48 h at JED | A |
| Dammam congestion | +28 h at DMM | A |

## Basemap
`web/data/basemap.json` holds hand-traced, simplified outlines for display only. They are not survey-accurate and are not a statement about any border.

## Map tiles
The optional real map uses OpenFreeMap vector tiles (© OpenMapTiles, data © OpenStreetMap contributors) via MapLibre GL JS 4.7.1 from unpkg.
