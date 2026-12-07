using System.Text.Json;
using Wasl.Routing;

namespace Wasl.Api.Data;

/// <summary>Converts between the database rows and the routing engine's NetworkData.</summary>
public static class NetworkMapper
{
    private static string J<T>(T value) => JsonSerializer.Serialize(value, NetworkData.Json);
    private static T P<T>(string json) => JsonSerializer.Deserialize<T>(json, NetworkData.Json)!;

    public static void Seed(WaslDbContext db, NetworkData net)
    {
        net = net.WithDistances();
        db.Nodes.AddRange(net.Nodes.Select(n => new NodeEntity
        {
            Id = n.Id, NameEn = n.Name.En, NameAr = n.Name.Ar, ShortEn = n.Short.En, ShortAr = n.Short.Ar,
            Type = n.Type, Lon = n.Lon, Lat = n.Lat, Label = n.Label,
        }));
        db.Edges.AddRange(net.Edges.Select(e => new EdgeEntity
        {
            Id = e.Id, FromNodeId = e.A, ToNodeId = e.B, Mode = e.Mode, Status = e.Status, DistanceKm = e.DistanceKm,
            WaypointsJson = J(e.Waypoints), TagsJson = J(e.Tags),
        }));
        db.ModeParameters.AddRange(net.Modes.Select(m => new ModeParameterEntity
        {
            Mode = m.Key, SpeedKmh = m.Value.SpeedKmh, CostPerTeuKm = m.Value.CostPerTeuKm, SwitchHandlingSar = m.Value.SwitchHandlingSar,
            SwitchHours = m.Value.SwitchHours, Co2KgPerTeuKm = m.Value.Co2KgPerTeuKm, DetourFactor = m.Value.DetourFactor, RestFactor = m.Value.RestFactor,
        }));
        db.CargoTypes.AddRange(net.Cargo.Select(c => new CargoTypeEntity
        {
            Id = c.Key, NameEn = c.Value.Name.En, NameAr = c.Value.Name.Ar, CostFactor = c.Value.CostFactor,
            RoadSpeedFactor = c.Value.RoadSpeedFactor, SeaExtraHours = c.Value.SeaExtraHours, AllowRail = c.Value.AllowRail, MaxDwellHours = c.Value.MaxDwellHours,
        }));
        db.Scenarios.AddRange(net.Scenarios.Select(s => new ScenarioEntity
        {
            Id = s.Id, LabelEn = s.Label.En, LabelAr = s.Label.Ar, DescriptionEn = s.Description.En, DescriptionAr = s.Description.Ar,
            OpenPlannedTagsJson = J(s.OpenPlannedTags), CloseEdgeTagsJson = J(s.CloseEdgeTags), NodeDelayHoursJson = J(s.NodeDelayHours),
        }));
    }

    public static NetworkData Load(WaslDbContext db) => new()
    {
        Version = "db",
        Nodes = db.Nodes.AsEnumerable().OrderBy(n => n.Id).Select(n => new NetworkNode
        {
            Id = n.Id, Name = new(n.NameEn, n.NameAr), Short = new(n.ShortEn, n.ShortAr), Type = n.Type, Lon = n.Lon, Lat = n.Lat, Label = n.Label,
        }).ToList(),
        Edges = db.Edges.AsEnumerable().OrderBy(e => e.Id).Select(e => new NetworkEdge
        {
            Id = e.Id, A = e.FromNodeId, B = e.ToNodeId, Mode = e.Mode, Status = e.Status, DistanceKm = e.DistanceKm,
            Waypoints = P<List<double[]>>(e.WaypointsJson), Tags = P<List<string>>(e.TagsJson),
        }).ToList(),
        Modes = db.ModeParameters.AsEnumerable().ToDictionary(m => m.Mode, m => new ModeParams
        {
            SpeedKmh = m.SpeedKmh, CostPerTeuKm = m.CostPerTeuKm, SwitchHandlingSar = m.SwitchHandlingSar, SwitchHours = m.SwitchHours,
            Co2KgPerTeuKm = m.Co2KgPerTeuKm, DetourFactor = m.DetourFactor, RestFactor = m.RestFactor,
        }),
        Cargo = db.CargoTypes.AsEnumerable().ToDictionary(c => c.Id, c => new CargoRules
        {
            Name = new(c.NameEn, c.NameAr), CostFactor = c.CostFactor, RoadSpeedFactor = c.RoadSpeedFactor,
            SeaExtraHours = c.SeaExtraHours, AllowRail = c.AllowRail, MaxDwellHours = c.MaxDwellHours,
        }),
        Scenarios = db.Scenarios.AsEnumerable().OrderBy(s => s.Id).Select(s => new Scenario
        {
            Id = s.Id, Label = new(s.LabelEn, s.LabelAr), Description = new(s.DescriptionEn, s.DescriptionAr),
            OpenPlannedTags = P<List<string>>(s.OpenPlannedTagsJson), CloseEdgeTags = P<List<string>>(s.CloseEdgeTagsJson),
            NodeDelayHours = P<Dictionary<string, double>>(s.NodeDelayHoursJson),
        }).ToList(),
    };
}
