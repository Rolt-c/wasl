using System.Text.Json;

namespace Wasl.Routing;

/// <summary>Text in English and Arabic.</summary>
public sealed record LocalizedText(string En, string Ar);

public sealed record ModeParams
{
    public double SpeedKmh { get; init; }
    public double CostPerTeuKm { get; init; }
    public double SwitchHandlingSar { get; init; }
    public double SwitchHours { get; init; }
    public double Co2KgPerTeuKm { get; init; }
    public double DetourFactor { get; init; } = 1;
    public double RestFactor { get; init; } = 1;

    /// <summary>Returns a copy with any of the given values replaced (keys match the JSON names, e.g. "speedKmh").</summary>
    public ModeParams With(IReadOnlyDictionary<string, double>? o)
    {
        if (o is null || o.Count == 0) return this;
        double Get(string k, double v) => o.TryGetValue(k, out var x) ? x : v;
        return this with
        {
            SpeedKmh = Get("speedKmh", SpeedKmh),
            CostPerTeuKm = Get("costPerTeuKm", CostPerTeuKm),
            SwitchHandlingSar = Get("switchHandlingSar", SwitchHandlingSar),
            SwitchHours = Get("switchHours", SwitchHours),
            Co2KgPerTeuKm = Get("co2KgPerTeuKm", Co2KgPerTeuKm),
            DetourFactor = Get("detourFactor", DetourFactor),
            RestFactor = Get("restFactor", RestFactor),
        };
    }
}

public sealed record CargoRules
{
    public LocalizedText Name { get; init; } = new("", "");
    public double CostFactor { get; init; } = 1;
    public double RoadSpeedFactor { get; init; } = 1;
    public double SeaExtraHours { get; init; }
    public bool AllowRail { get; init; } = true;
    public double? MaxDwellHours { get; init; }
}

public sealed record NetworkNode
{
    public string Id { get; init; } = "";
    public LocalizedText Name { get; init; } = new("", "");
    public LocalizedText Short { get; init; } = new("", "");
    /// <summary>seaport | dryport | logistics_zone | city</summary>
    public string Type { get; init; } = "city";
    public double Lon { get; init; }
    public double Lat { get; init; }
    public string Label { get; init; } = "r";
}

public sealed record NetworkEdge
{
    public string Id { get; init; } = "";
    public string A { get; init; } = "";
    public string B { get; init; } = "";
    /// <summary>road | rail | sea</summary>
    public string Mode { get; init; } = "road";
    public List<double[]> Waypoints { get; init; } = [];
    /// <summary>open | planned</summary>
    public string Status { get; init; } = "open";
    public List<string> Tags { get; init; } = [];
    public int DistanceKm { get; init; }
}

public sealed record Scenario
{
    public string Id { get; init; } = "";
    public LocalizedText Label { get; init; } = new("", "");
    public LocalizedText Description { get; init; } = new("", "");
    public List<string> OpenPlannedTags { get; init; } = [];
    public List<string> CloseEdgeTags { get; init; } = [];
    public Dictionary<string, double> NodeDelayHours { get; init; } = new();
}

/// <summary>The whole network, in the same shape as web/data/network.json.</summary>
public sealed record NetworkData
{
    public string Version { get; init; } = "1.0.0";
    public string? Note { get; init; }
    public Dictionary<string, ModeParams> Modes { get; init; } = new();
    public Dictionary<string, CargoRules> Cargo { get; init; } = new();
    public List<NetworkNode> Nodes { get; init; } = [];
    public List<NetworkEdge> Edges { get; init; } = [];
    public List<Scenario> Scenarios { get; init; } = [];

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static NetworkData FromJson(string json) =>
        JsonSerializer.Deserialize<NetworkData>(json, Json) ?? throw new InvalidDataException("Empty network JSON.");

    /// <summary>Fills DistanceKm where missing: great-circle length along waypoints × the mode's detour factor.</summary>
    public NetworkData WithDistances()
    {
        var byId = Nodes.ToDictionary(n => n.Id);
        return this with
        {
            Edges = Edges.Select(e =>
            {
                if (e.DistanceKm > 0) return e;
                var pts = new List<double[]> { new[] { byId[e.A].Lon, byId[e.A].Lat } };
                pts.AddRange(e.Waypoints);
                pts.Add(new[] { byId[e.B].Lon, byId[e.B].Lat });
                double d = 0;
                for (var i = 1; i < pts.Count; i++) d += Geo.HaversineKm(pts[i - 1], pts[i]);
                return e with { DistanceKm = (int)Math.Round(d * Modes[e.Mode].DetourFactor, MidpointRounding.AwayFromZero) };
            }).ToList()
        };
    }
}

public static class Geo
{
    private static double Rad(double x) => x * Math.PI / 180;

    public static double HaversineKm(double[] p, double[] q)
    {
        var a = Math.Pow(Math.Sin(Rad(q[1] - p[1]) / 2), 2) +
                Math.Cos(Rad(p[1])) * Math.Cos(Rad(q[1])) * Math.Pow(Math.Sin(Rad(q[0] - p[0]) / 2), 2);
        return 2 * 6371 * Math.Asin(Math.Sqrt(a));
    }
}
