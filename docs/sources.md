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

## Mode parameters (per TEU)
| Mode | Speed | Cost / TEU-km | Mode-switch handling | Switch time | CO₂ / TEU-km | Flag |
|---|---|---|---|---|---|---|
| Road | 62 km/h × 1.2 rest factor | SAR 3.10 | SAR 250 | 1 h | 0.85 kg | A |
| Rail | 55 km/h | SAR 1.25 | SAR 450 | 8 h | 0.30 kg | A |
| Sea | 28 km/h (~15 kn) | SAR 0.42 | SAR 700 | 18 h | 0.16 kg | A |

CO₂ factors are in the range of published well-to-wheel averages per tonne-km (road highest, sea lowest), converted to a ~14 t loaded TEU. Treat them as order-of-magnitude.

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
| Red Sea disruption | Closes edges tagged `bab-el-mandeb` | A |
| East rail outage | Closes edges tagged `east-line` | A |
| Jeddah congestion | +48 h at JED | A |
| Dammam congestion | +28 h at DMM | A |

## Basemap
`web/data/basemap.json` holds hand-traced, simplified outlines for display only. They are not survey-accurate and are not a statement about any border.

## Map tiles
The optional real map uses OpenFreeMap vector tiles (© OpenMapTiles, data © OpenStreetMap contributors) via MapLibre GL JS 4.7.1 from unpkg.
