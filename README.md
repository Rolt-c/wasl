# Wasl · وصل

[![CI](https://github.com/Rolt-c/wasl/actions/workflows/ci.yml/badge.svg)](https://github.com/Rolt-c/wasl/actions/workflows/ci.yml)

A freight route planner for Saudi Arabia: truck, rail or sea, compared by time, cost and CO₂.

**[Try it live →](https://rolt-c.github.io/wasl/)** · Arabic and English

I'm a student. When Hormuz was closed, I asked myself: how does this affect my daily life? Does it affect food, or just oil? How will it affect me?

Those two questions are the main reason I built this app. Everything else came smoothly afterward. If Hormuz is closed, are the roads between Dammam and Riyadh busy? Are trucks overused?

Wasl can't answer that last one yet, because I don't have traffic or truck capacity data. What it does answer is: with the sea routes closed, which way does a container go now, and what does it cost in time, money and CO₂?

<img src="docs/img/demo.gif" alt="Hormuz closes, then Bab el-Mandeb, then the Landbridge opens, and the cheapest Jeddah to Dammam route changes from sea to truck and rail to rail" width="900">

## What it does

- Plans a trip between 26 Saudi ports, dry ports, logistics zones and cities
- Shows the fastest, cheapest and lowest-CO₂ route, each compared with trucking all the way
- Lets you close Hormuz, Bab el-Mandeb, a rail line or a port, or open the planned Landbridge, and re-plans
- Every cost and emissions value is marked as sourced (with a link) or as my guess, and you can edit it

## How it works

Dijkstra's shortest path, but over `(place, how the cargo arrived)` instead of just places. That's what lets switching from ship to train cost extra handling time and money. It runs once each for time, cost and CO₂, plus a truck-only baseline.

The same engine exists twice: in JavaScript for the website (`web/js/routing.js`) and in C# (`src/Wasl.Routing`), with an optional ASP.NET Core API and SQL Server behind it (`src/Wasl.Api`). The live site uses the JavaScript one.

## Run it locally

```bash
python tools/serve.py                    # site at http://localhost:8765
node --test tests/js/routing.test.mjs    # JavaScript tests
dotnet test Wasl.sln                     # C# tests (needs .NET 8)
dotnet run --project src/Wasl.Api        # optional API (needs SQL Server LocalDB)
```

On Windows there are double-click versions in `scripts/`.

## Limitations

- Road, rail and sea lines are simplified, and distances are estimates
- No timetables, truck or train capacity, or traffic
- Truck speed, sea costs and most handling fees are my guesses. Road and rail costs and CO₂ factors come from published sources, listed in [docs/sources.md](docs/sources.md)

If you work in logistics and something here is wrong, please [open an issue](https://github.com/Rolt-c/wasl/issues). I'd really like to know.

---

Built with help from AI tools. The idea, the questions and the decisions are mine.

Not affiliated with any government entity or port operator. [MIT license](LICENSE).
