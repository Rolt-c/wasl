# Wasl — multimodal freight route planner for Saudi Arabia

**Wasl** (وصل, "connection") compares truck, rail and sea routes between Saudi seaports, dry ports, logistics zones and major cities, and ranks them by **time, cost and CO₂**. You can switch on disruption scenarios (Red Sea closure, rail outage, port congestion) or the planned **Saudi Landbridge** and watch every route re-plan.

**Live:** https://rolt-c.github.io/wasl/

> Independent prototype — not affiliated with any government entity. Costs and emissions are sourced where marked and assumed elsewhere; see [docs/sources.md](docs/sources.md).

## The problem

Saudi Arabia is joining its seaports, dry ports, rail and logistics zones into one network. For a shipper, the useful question is concrete: *for this cargo, from this port to that city, which combination of truck, rail and sea is fastest, cheapest or cleanest, and what happens when something breaks?* Wasl answers that in one screen.

## Features

- Custom survey-chart map of the network (works offline), with the chosen route animated in magenta, plus an optional **Real map** view on OpenFreeMap tiles (MapLibre GL JS)
- 26 places: 8 seaports, 3 dry ports (Riyadh, Sudair, Al-Kharj), 5 logistics zones (incl. Al-Khumrah, SPARK, Oxagon) and 10 cities, with a search box
- **Sourced data (December 2026):** road and rail costs from published Saudi tariffs and quotes, CO₂ from GLEC Framework defaults, and the 2026 sea closures. Every model value shows whether it is sourced or assumed, with its link, in the Data & sources tab. Full write-up: `docs/sources.md`
- Opens on today's conditions: Strait of Hormuz closed (since Feb 2026) and Bab el-Mandeb closed (since Sept 2026); one tap returns to normal
- A calm layout: the map, the answer and three route cards up front; details, comparisons and sources one click away in tabs and expandable rows
- Fastest, cheapest and lowest-CO₂ routes, merged into one card when they are the same route
- Comparison with trucking the whole way, plus a one-sentence finding ("Rail saves SAR 56,917 and 67% CO₂…")
- Route ledger: port dwell, every leg, totals; tap a leg on the map for its details
- **Time against cost scatter** of the Pareto set; tap a point to select that route
- **Scenario compare**: the same trip with and without any scenario, side by side
- Cargo rules: reefer (dwell warning), dangerous goods, out-of-gauge (no rail)
- Close any node from the map; editable model assumptions with live re-planning
- **Arabic / English** with full right-to-left layout, and a light / dark / auto theme switch
- Shareable URL (`#from=JED&to=DMM&teu=20&sc=landbridge`), copy summary, PNG export, print to PDF
- Works offline from the in-browser engine; uses the ASP.NET Core API when one is configured

## Architecture

```
web/                    Static site (GitHub Pages)
  index.html, css/, js/
    routing.js          In-browser routing engine (same rules as Wasl.Routing)
    map.js, realmap.js, ui.js, i18n.js, api.js
  data/network.json     Generated network (nodes, edges, modes, cargo, scenarios)
  data/basemap.json     Simplified outlines for the map
data/network.source.json  Hand-edited source of the network
tools/build-network.mjs   Fills edge distances (great-circle × detour, or OSRM with --osrm)
src/Wasl.Routing        C# class library: the routing engine
src/Wasl.Api            ASP.NET Core 8 minimal API + EF Core + SQL Server
tests/Wasl.Routing.Tests  MSTest
tests/js                Node tests for routing.js
```

The website calls the API if `<meta name="wasl-api" content="https://…">` in `web/index.html` points to a running instance and `/api/health` answers; otherwise it plans in the browser. Both engines read the same `network.json` and are tested against the same rules.

## Algorithm

Dijkstra's shortest path over **states** `(node, arrival mode)` rather than plain nodes. That lets a change of mode (truck → rail, sea → truck) add handling time and cost, which a node-only graph cannot express.

- Step time = distance ÷ speed (× rest factor for trucks) + switch time when the mode changes + any scenario delay at the node
- Step cost = distance × cost per TEU-km × cargo factor + handling charge when the mode changes
- Step CO₂ = distance × CO₂ per TEU-km
- Run once per objective (time, cost, CO₂), plus a road-only run for the baseline
- **Pareto set**: 21 runs on a weighted sum of normalised time and cost, then remove any route that another beats on both
- Consecutive steps in the same mode are merged into legs; identical routes share one card

C#: `PriorityQueue<string, double>`. JavaScript: a small binary heap. Both are O((V + E) log V) per run on a graph of 26 nodes and 57 corridors.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check used by the website |
| GET | `/api/network` | The network as stored in SQL Server |
| GET | `/api/scenarios` | Scenario list |
| POST | `/api/routes/plan` | Plan a trip (body: `PlanInput`), rate limited |
| POST | `/api/plans` | Save a plan, returns an 8-character share code |
| GET | `/api/plans/{code}` | Load a saved plan |

Tables: `Nodes`, `Edges`, `ModeParameters`, `CargoTypes`, `Scenarios`, `SavedPlans`. On first run the API creates the schema and seeds it from `network.json`.

## Run it

**Website only**

```bash
cd web
python tools/serve.py           # then open http://localhost:8765
```

**API** (needs the .NET 8 SDK and SQL Server LocalDB, which comes with Visual Studio)

```bash
dotnet run --project src/Wasl.Api       # Swagger at http://localhost:5080/swagger
```

Then set `<meta name="wasl-api" content="http://localhost:5080">` in `web/index.html`. The badge in the header changes to "Engine: Wasl API".

**Tests**

```bash
dotnet test Wasl.sln
node --test tests/js/routing.test.mjs
```

**Change the network**: edit `data/network.source.json`, then run `node tools/build-network.mjs`.

## Deploy

- **Website**: push to `main`. `.github/workflows/pages.yml` publishes `web/` to GitHub Pages (in the repo, set Settings → Pages → Source to "GitHub Actions").
- **API**: any host that runs .NET 8 with a SQL Server database, e.g. Azure App Service with Azure SQL (both have free tiers). Set `ConnectionStrings__Wasl` and add your site to `AllowedOrigins`.

## Limitations

- Coordinates, corridor shapes, speeds, coastal shipping costs and most handling charges are assumptions. Road and rail costs and all CO₂ factors are sourced (see the Data & sources tab).
- No timetables, capacity limits, vessel schedules or customs rules: a leg is available whenever it is open.
- The schema is created with `EnsureCreated`. For real schema changes, switch to EF migrations (`dotnet ef migrations add InitialCreate -p src/Wasl.Api`).

## Roadmap

- Real rail geometry from OpenStreetMap and OSRM road distances (`tools/build-network.mjs --osrm`)
- More dry ports and logistics zones
- Live vessel positions and a port congestion index from a free AIS feed
- ETA estimate from historical dwell times, with uncertainty
- "Where should the next dry port go?" mode

Built by [Alwaleed](https://rolt-c.github.io/).
