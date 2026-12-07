namespace Wasl.Routing;

public sealed record PlanInput
{
    public string From { get; init; } = "";
    public string To { get; init; } = "";
    public string Cargo { get; init; } = "dry";
    public int Teu { get; init; } = 1;
    public double DwellHours { get; init; } = 36;
    public List<string> Scenarios { get; init; } = [];
    public List<string> ClosedNodes { get; init; } = [];
    /// <summary>Per-mode overrides, e.g. { "road": { "costPerTeuKm": 2.5 } }.</summary>
    public Dictionary<string, Dictionary<string, double>> ModeOverrides { get; init; } = new();
}

public sealed record Leg(string Mode, string From, string To, List<string> Via, int DistanceKm, double Hours, double CostSar, double Co2Kg);
public sealed record Step(string EdgeId, string From, string To, string Mode);

public sealed record RouteOption
{
    public string Signature { get; init; } = "";
    public List<string> Labels { get; init; } = [];
    public double TotalHours { get; init; }
    public double TotalCostSar { get; init; }
    public double TotalCo2Kg { get; init; }
    public int DistanceKm { get; init; }
    public List<Leg> Legs { get; init; } = [];
    public List<Step> Steps { get; init; } = [];
}

public sealed record PlanResult
{
    public PlanInput Input { get; init; } = new();
    public List<RouteOption> Options { get; init; } = [];
    public RouteOption? TruckOnly { get; init; }
    public List<RouteOption> Pareto { get; init; } = [];
    public List<string> Warnings { get; init; } = [];
    public double DwellHours { get; init; }
    /// <summary>null, or unknown-node | same-node | closed-endpoint | no-route</summary>
    public string? Error { get; init; }
}

/// <summary>
/// Multimodal router. Dijkstra over states (node, arrival mode) so changing mode can cost handling time and money.
/// Mirrors web/js/routing.js — keep the two in step (the tests in both projects check the same rules).
/// </summary>
public sealed class Planner
{
    private readonly NetworkData _net;
    private readonly Dictionary<string, NetworkNode> _nodes;
    private readonly Dictionary<string, List<NetworkEdge>> _adj;

    public Planner(NetworkData network)
    {
        _net = network.WithDistances();
        _nodes = _net.Nodes.ToDictionary(n => n.Id);
        _adj = _net.Nodes.ToDictionary(n => n.Id, _ => new List<NetworkEdge>());
        foreach (var e in _net.Edges)
        {
            if (!_adj.ContainsKey(e.A) || !_adj.ContainsKey(e.B)) throw new InvalidDataException($"Edge {e.Id} references a missing node.");
            _adj[e.A].Add(e);
            _adj[e.B].Add(e);
        }
    }

    public NetworkData Network => _net;

    private sealed record Ctx(HashSet<string> OpenTags, HashSet<string> CloseTags, Dictionary<string, double> Delays,
        Dictionary<string, ModeParams> Modes, HashSet<string> Closed, CargoRules Cargo);

    private sealed record StepCost(double Hours, double Cost, double Co2);

    private sealed record Prev(string U, NetworkEdge E, string From, string To, string Mode, StepCost S);

    private sealed record Acc(double H, double C, double Co);

    public PlanInput Normalize(PlanInput i) => i with
    {
        Cargo = _net.Cargo.ContainsKey(i.Cargo) ? i.Cargo : "dry",
        Teu = Math.Max(1, i.Teu),
        DwellHours = Math.Max(0, i.DwellHours),
        Scenarios = i.Scenarios.Where(id => _net.Scenarios.Any(s => s.Id == id)).ToList(),
    };

    private Ctx Context(PlanInput i)
    {
        var active = _net.Scenarios.Where(s => i.Scenarios.Contains(s.Id)).ToList();
        var delays = new Dictionary<string, double>();
        foreach (var s in active)
            foreach (var (k, v) in s.NodeDelayHours)
                delays[k] = delays.GetValueOrDefault(k) + v;
        var modes = _net.Modes.ToDictionary(m => m.Key, m => m.Value.With(i.ModeOverrides.GetValueOrDefault(m.Key)));
        return new Ctx(
            active.SelectMany(s => s.OpenPlannedTags).ToHashSet(),
            active.SelectMany(s => s.CloseEdgeTags).ToHashSet(),
            delays, modes, i.ClosedNodes.ToHashSet(), _net.Cargo[i.Cargo]);
    }

    private static bool Usable(NetworkEdge e, Ctx c, bool roadOnly)
    {
        if (roadOnly && e.Mode != "road") return false;
        if (e.Mode == "rail" && !c.Cargo.AllowRail) return false;
        if (e.Status == "planned" && !e.Tags.Any(c.OpenTags.Contains)) return false;
        if (e.Tags.Any(c.CloseTags.Contains)) return false;
        return !c.Closed.Contains(e.A) && !c.Closed.Contains(e.B);
    }

    private double OriginDwell(PlanInput i, Ctx c)
    {
        var type = _nodes[i.From].Type;
        var b = type == "seaport" ? i.DwellHours : type == "city" ? 2 : i.DwellHours / 2;
        return b + c.Delays.GetValueOrDefault(i.From);
    }

    private static StepCost Cost(NetworkEdge e, string arrivalMode, Ctx c)
    {
        var md = c.Modes[e.Mode];
        var sw = e.Mode != arrivalMode;
        var speed = md.SpeedKmh * (e.Mode == "road" ? c.Cargo.RoadSpeedFactor : 1);
        var hours = e.DistanceKm / speed * md.RestFactor + (sw ? md.SwitchHours + (e.Mode == "sea" ? c.Cargo.SeaExtraHours : 0) : 0);
        var cost = e.DistanceKm * md.CostPerTeuKm * c.Cargo.CostFactor + (sw ? md.SwitchHandlingSar : 0);
        return new StepCost(hours, cost, e.DistanceKm * md.Co2KgPerTeuKm);
    }

    private RouteOption? Shortest(PlanInput i, Ctx c, Func<StepCost, double> weight, bool roadOnly)
    {
        var start = $"{i.From}|";
        var best = new Dictionary<string, double> { [start] = 0 };
        var prev = new Dictionary<string, Prev>();
        var acc = new Dictionary<string, Acc> { [start] = new(OriginDwell(i, c), 0, 0) };
        var done = new HashSet<string>();
        var pq = new PriorityQueue<string, double>();
        pq.Enqueue(start, 0);

        while (pq.TryDequeue(out var u, out _))
        {
            if (!done.Add(u)) continue;
            var bar = u.IndexOf('|');
            var n = u[..bar];
            var m = u[(bar + 1)..];
            if (n == i.To) return Build(i, u, prev, acc[u]);
            var a = acc[u];
            foreach (var e in _adj[n])
            {
                if (!Usable(e, c, roadOnly)) continue;
                var v = e.A == n ? e.B : e.A;
                var key = $"{v}|{e.Mode}";
                if (done.Contains(key)) continue;
                var s = Cost(e, m, c);
                s = s with { Hours = s.Hours + c.Delays.GetValueOrDefault(v) };
                var nd = best[u] + weight(s) + s.Hours * 1e-4;
                if (!best.TryGetValue(key, out var old) || nd < old)
                {
                    best[key] = nd;
                    prev[key] = new Prev(u, e, n, v, e.Mode, s);
                    acc[key] = new Acc(a.H + s.Hours, a.C + s.Cost, a.Co + s.Co2);
                    pq.Enqueue(key, nd);
                }
            }
        }
        return null;
    }

    private static RouteOption Build(PlanInput i, string key, Dictionary<string, Prev> prev, Acc tot)
    {
        var steps = new List<Prev>();
        while (prev.TryGetValue(key, out var p)) { steps.Insert(0, p); key = p.U; }

        var legs = new List<Leg>();
        foreach (var s in steps)
        {
            if (legs.Count > 0 && legs[^1].Mode == s.Mode)
            {
                var l = legs[^1];
                l.Via.Add(s.From);
                legs[^1] = l with
                {
                    To = s.To, DistanceKm = l.DistanceKm + s.E.DistanceKm, Hours = l.Hours + s.S.Hours,
                    CostSar = l.CostSar + s.S.Cost * i.Teu, Co2Kg = l.Co2Kg + s.S.Co2 * i.Teu,
                };
            }
            else legs.Add(new Leg(s.Mode, s.From, s.To, [], s.E.DistanceKm, s.S.Hours, s.S.Cost * i.Teu, s.S.Co2 * i.Teu));
        }

        return new RouteOption
        {
            Signature = string.Join(',', steps.Select(s => $"{s.E.Id}>{s.To}")),
            TotalHours = tot.H,
            TotalCostSar = tot.C * i.Teu,
            TotalCo2Kg = tot.Co * i.Teu,
            DistanceKm = steps.Sum(s => s.E.DistanceKm),
            Legs = legs,
            Steps = steps.Select(s => new Step(s.E.Id, s.From, s.To, s.Mode)).ToList(),
        };
    }

    public PlanResult Plan(PlanInput raw)
    {
        var i = Normalize(raw);
        if (!_nodes.ContainsKey(i.From) || !_nodes.ContainsKey(i.To)) return new PlanResult { Input = i, Error = "unknown-node" };
        var c = Context(i);
        var dwell = OriginDwell(i, c);
        if (i.From == i.To) return new PlanResult { Input = i, DwellHours = dwell, Error = "same-node" };
        if (c.Closed.Contains(i.From) || c.Closed.Contains(i.To)) return new PlanResult { Input = i, DwellHours = dwell, Error = "closed-endpoint" };

        var objectives = new (string Label, Func<StepCost, double> W)[]
        {
            ("fastest", s => s.Hours), ("cheapest", s => s.Cost), ("greenest", s => s.Co2),
        };
        var options = new List<RouteOption>();
        foreach (var (label, w) in objectives)
        {
            var r = Shortest(i, c, w, false);
            if (r is null) continue;
            var ex = options.FindIndex(o => o.Signature == r.Signature);
            if (ex >= 0) options[ex].Labels.Add(label);
            else { r.Labels.Add(label); options.Add(r); }
        }
        if (options.Count == 0) return new PlanResult { Input = i, DwellHours = dwell, Error = "no-route" };

        var truckOnly = Shortest(i, c, s => s.Hours, true);

        // Pareto set (time vs cost): sweep a weighted sum of normalised time and cost, then drop dominated routes.
        var fastest = options.First(o => o.Labels.Contains("fastest"));
        var tRef = Math.Max(fastest.TotalHours, 1);
        var cRef = Math.Max(fastest.TotalCostSar / i.Teu, 1);
        var seen = new Dictionary<string, RouteOption>();
        for (var k = 0; k <= 20; k++)
        {
            var al = k / 20.0;
            var r = Shortest(i, c, s => al * s.Hours / tRef + (1 - al) * s.Cost / cRef, false);
            if (r is not null) seen.TryAdd(r.Signature, r);
        }
        foreach (var o in options) seen.TryAdd(o.Signature, o);
        if (truckOnly is not null) seen.TryAdd(truckOnly.Signature, truckOnly);
        var all = seen.Values.ToList();
        var pareto = all
            .Where(a => !all.Any(b => !ReferenceEquals(a, b) && b.TotalHours <= a.TotalHours && b.TotalCostSar <= a.TotalCostSar &&
                                      (b.TotalHours < a.TotalHours || b.TotalCostSar < a.TotalCostSar)))
            .OrderBy(o => o.TotalHours)
            .Select(o => options.FirstOrDefault(x => x.Signature == o.Signature) ?? o)
            .ToList();

        var warnings = new List<string>();
        var cg = _net.Cargo[i.Cargo];
        if (cg.MaxDwellHours is { } max && dwell > max) warnings.Add("reefer-dwell");
        if (!cg.AllowRail) warnings.Add("no-rail-for-cargo");

        return new PlanResult { Input = i, Options = options, TruckOnly = truckOnly, Pareto = pareto, Warnings = warnings, DwellHours = dwell };
    }
}
