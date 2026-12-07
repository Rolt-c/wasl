<div align="center">

# Wasl · وصل

### Truck, rail or sea? Plan freight across Saudi Arabia, even when the sea routes close.

**شاحنة أم قطار أم سفينة؟ خطّط مسار شحنتك عبر المملكة، حتى عندما تُغلق الممرات البحرية.**

[**Try it live →**](https://rolt-c.github.io/wasl/) &nbsp;·&nbsp; [العربية](#بالعربية) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run it locally](#run-it-locally)

![Live demo](https://img.shields.io/badge/demo-live-d6127e) ![No build step](https://img.shields.io/badge/build-none-13242e) ![JavaScript](https://img.shields.io/badge/JavaScript-ES%20modules-f7df1e) ![.NET 8](https://img.shields.io/badge/.NET-8-512bd4) ![Arabic and English](https://img.shields.io/badge/UI-Arabic%20%2B%20English-2b7f9f) ![MIT](https://img.shields.io/badge/license-MIT-a8551b)

<img src="docs/img/demo.gif" alt="15-second demo: Hormuz closes, then Bab el-Mandeb, then the Landbridge opens, and the cheapest Jeddah to Dammam route changes from sea to truck and rail to rail" width="900">

<sub>15-second walkthrough, every number computed by the real engine · <a href="docs/img/demo.mp4">MP4 version</a></sub>

</div>

## Why Wasl exists

In 2026 both sea routes into Saudi Arabia broke at once. The **Strait of Hormuz** has been closed since 28 February, and **Bab el-Mandeb** has been shut to Saudi cargo since September. Dammam's ship calls fell by more than half, and Jeddah took on most of the load ([sources](docs/sources.md)).

So a shipper's question is now urgent: **a container lands in Jeddah and has to reach Dammam. Truck it 1,500 km, or truck it to Riyadh and put it on the train?**

Wasl answers in under a second, with time, cost and CO₂ for every option.

## What you can do

- **Plan any trip** between 26 places: 8 seaports, 3 dry ports, 5 logistics zones and 10 cities
- **See three answers at once:** fastest, cheapest and lowest CO₂, each compared with trucking all the way
- **Break the network** to see what happens: close Hormuz or Bab el-Mandeb, stop a rail line, congest a port, or close any node on the map
- **Open the future:** switch on the planned Saudi Landbridge (due 2034) and see how much it changes things
- **Check every number:** each cost and emissions value is marked *Sourced* (with its link) or *Assumption*, and you can edit it and re-plan
- **Use it your way:** Arabic or English, light or dark, phone or desktop, drawn chart map or real street map
- **Share a plan** with one link, or export it as an image or PDF

### Try these three things

1. Open the [live demo](https://rolt-c.github.io/wasl/). It starts with today's conditions: both straits closed.
2. Tap **Saudi Landbridge open**. Rail takes over, about half the cost of trucking and two-thirds less CO₂.
3. Tap **العربية**. The whole interface, map labels included, switches to right-to-left Arabic.

<p>
<img src="docs/img/screenshot-ar.png" alt="Wasl in Arabic" width="49%">
<img src="docs/img/screenshot-dark.png" alt="Wasl in dark mode" width="49%">
</p>

## How it works

**Routing.** Wasl runs Dijkstra's algorithm over *states*, not places: each state is `(place, how the cargo arrived)`. That is what lets a switch from ship to train cost real handling time and money, which a plain map of places cannot express. It runs once each for time, cost and CO₂, once more for a truck-only baseline, then sweeps a weighted mix of time and cost to draw the full trade-off curve (the Pareto set).

**One engine, two languages.** The same rules run in the browser (`web/js/routing.js`) and in C# (`src/Wasl.Routing`). Both read the same `network.json`, and both test suites check the same rules: closures, the Landbridge, cargo limits, and legs adding up to totals.

**No build step.** The site is plain HTML, CSS and ES modules. The map is hand-drawn SVG, and the optional real map loads MapLibre GL only when you ask for it.

```
web/                  The site (GitHub Pages): map, planner, Arabic/English
  js/routing.js       Routing engine (browser + Node)
  data/network.json   26 places, 57 corridors, costs, scenarios, sources
src/Wasl.Routing      The same engine in C#
src/Wasl.Api          ASP.NET Core 8 API + EF Core + SQL Server (optional)
tests/                MSTest and Node test suites
tools/                Distance builder, Windows-safe local server
docs/sources.md       Where every number comes from
```

## Data you can check

| Value | Status | Source |
| --- | --- | --- |
| Truck cost, SAR 2.30 per TEU-km | Sourced | Jeddah→Riyadh container quote, Oct 2026 |
| Rail cost, SAR 1.18 per TEU-km | Sourced | Riyadh Dry Port rail tariff, 1 Mar 2026 |
| CO₂ for truck, rail and ship | Sourced | GLEC Framework defaults |
| Hormuz and Bab el-Mandeb closures | Sourced | 2026 reporting |
| Speeds, sea costs, most handling charges | Assumption | Marked in the app |

Full list with links: [docs/sources.md](docs/sources.md). Wasl is an independent prototype for exploring trade-offs, not a quoting tool.

## Run it locally

**Just the site** (needs Python):

```bash
python tools/serve.py        # then open http://localhost:8765
```

On Windows you can double-click `start-website.bat`.

**With the API** (needs the .NET 8 SDK and SQL Server LocalDB):

```bash
dotnet run --project src/Wasl.Api     # Swagger at http://localhost:5080/swagger
```

The site finds the local API by itself and switches its engine badge to "Wasl API".

**Tests**

```bash
dotnet test Wasl.sln
node --test tests/js/routing.test.mjs
```

## Contributing

Ideas that would make a real difference, most of them a good first issue:

- Add a port, dry port or logistics zone to `data/network.source.json`
- Replace an *Assumption* with a sourced number (and add the link)
- Real road distances: run `node tools/build-network.mjs --osrm`
- Timetables and capacity, so a train is not always available
- A new scenario: a strike, a sandstorm, a closed border crossing

See [CONTRIBUTING.md](CONTRIBUTING.md).

---

## بالعربية

**وصل** أداة تفاعلية لتخطيط مسارات الشحن داخل المملكة العربية السعودية. اختر نقطة البداية والوجهة ونوع البضاعة، وستعرض لك الأداة أسرع مسار وأرخصه وأقلّه انبعاثاً بين الشاحنات والقطارات والسفن.

في عام ٢٠٢٦ أُغلق **مضيق هرمز** منذ فبراير، وأُغلق **باب المندب** أمام البضائع السعودية منذ سبتمبر، فأصبح ميناء جدة البوابة الرئيسية للمملكة. وصل يجيب عن سؤال الشاحن اليوم: هل أنقل الحاوية من جدة إلى الدمام بالشاحنة، أم إلى الرياض ثم بالقطار؟

- خطّط بين ٢٦ موقعاً: موانئ بحرية وموانئ جافة ومناطق لوجستية ومدن
- أغلق المضائق أو أوقف خط قطار أو أغلق أي نقطة، وشاهد المسارات تتغير
- شغّل **الجسر البري السعودي** المخطط له بحلول ٢٠٣٤ وقارن النتائج
- كل رقم في النموذج مُعلَّم «من مصدر» مع رابطه أو «افتراض»
- الواجهة كاملة بالعربية ومن اليمين إلى اليسار

[**جرّب وصل الآن ←**](https://rolt-c.github.io/wasl/)

---

## License and disclaimer

[MIT](LICENSE). Wasl is an independent project and is not affiliated with any government entity, port operator or railway. Map outlines are simplified for display and are not a statement about any border.

Built by [Alwaleed](https://rolt-c.github.io/).
