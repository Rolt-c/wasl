# Contributing to Wasl

Thanks for helping. Issues and pull requests in English or Arabic are both welcome.

## Quick start

```bash
python tools/serve.py                    # site at http://localhost:8765
node --test tests/js/routing.test.mjs    # JavaScript engine tests
dotnet test Wasl.sln                     # C# engine tests (needs .NET 8)
```

## Changing the network

1. Edit `data/network.source.json` (places, corridors, costs, scenarios).
2. Run `node tools/build-network.mjs` to regenerate `web/data/network.json`.
3. Run both test suites. CI fails if `network.json` is out of date.

## Adding a number

Every cost, speed or emissions value should say where it came from. If you replace an assumption, add an entry under `sources` in `data/network.source.json` with a short note and a link, and update `docs/sources.md`.

## Good first issues

- Add a port, dry port or logistics zone, with its coordinates and corridors
- Replace an assumption with a sourced figure
- Real road distances with `node tools/build-network.mjs --osrm`
- Improve an Arabic string in `web/js/i18n.js`
- A new scenario: a strike, a sandstorm, a closed border crossing

## Keeping the two engines in step

`web/js/routing.js` and `src/Wasl.Routing/Planner.cs` implement the same rules. A change to one needs the same change and a test in the other.
