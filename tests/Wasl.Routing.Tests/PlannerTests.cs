using Microsoft.VisualStudio.TestTools.UnitTesting;
using Wasl.Routing;

namespace Wasl.Routing.Tests;

[TestClass]
public class PlannerTests
{
    private static Planner _planner = null!;
    private static readonly PlanInput Base = new() { From = "JED", To = "DMM", Cargo = "dry", Teu = 20, DwellHours = 36 };

    [ClassInitialize]
    public static void Load(TestContext _)
    {
        var json = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "network.json"));
        _planner = new Planner(NetworkData.FromJson(json));
    }

    private static PlanResult Plan(PlanInput i) => _planner.Plan(i);
    private static RouteOption By(PlanResult r, string label) => r.Options.First(o => o.Labels.Contains(label));
    private static bool UsesTag(RouteOption o, string tag) =>
        o.Steps.Any(s => _planner.Network.Edges.First(e => e.Id == s.EdgeId).Tags.Contains(tag));

    [TestMethod]
    public void NoRoute_WhenOriginIsClosed()
    {
        var r = Plan(Base with { ClosedNodes = ["JED"] });
        Assert.AreEqual("closed-endpoint", r.Error);
        Assert.AreEqual(0, r.Options.Count);
    }

    [TestMethod]
    public void SameOriginAndDestination_IsRejected() =>
        Assert.AreEqual("same-node", Plan(Base with { To = "JED" }).Error);

    [TestMethod]
    public void Landbridge_CutsJeddahToDammamCostAndTime()
    {
        var off = By(Plan(Base), "cheapest");
        var on = By(Plan(Base with { Scenarios = ["landbridge"] }), "cheapest");
        Assert.IsTrue(on.TotalCostSar < off.TotalCostSar);
        Assert.IsTrue(on.TotalHours < off.TotalHours);
        Assert.IsTrue(UsesTag(on, "landbridge"));
    }

    [TestMethod]
    public void PlannedEdges_StayClosedWithoutLandbridge()
    {
        foreach (var o in Plan(Base).Options) Assert.IsFalse(UsesTag(o, "landbridge"));
    }

    [TestMethod]
    public void RedSea_RemovesThePeninsulaSeaRoute()
    {
        Assert.IsTrue(Plan(Base).Options.Any(o => UsesTag(o, "bab-el-mandeb")));
        var after = Plan(Base with { Scenarios = ["red-sea"] });
        foreach (var o in after.Options.Concat(after.Pareto)) Assert.IsFalse(UsesTag(o, "bab-el-mandeb"));
    }

    [TestMethod]
    public void Hormuz_RemovesTheSeaRouteIntoTheGulf()
    {
        var r = Plan(Base with { Scenarios = ["hormuz"] });
        Assert.IsTrue(r.Options.Count > 0);
        foreach (var o in r.Options.Concat(r.Pareto)) Assert.IsFalse(UsesTag(o, "hormuz"));
    }

    [TestMethod]
    public void Legs_AddUpToTotals()
    {
        var r = Plan(Base with { Scenarios = ["landbridge"] });
        foreach (var o in r.Options)
        {
            Assert.AreEqual(o.TotalHours, o.Legs.Sum(l => l.Hours) + r.DwellHours, 1e-6);
            Assert.AreEqual(o.TotalCostSar, o.Legs.Sum(l => l.CostSar), 1e-6);
            Assert.AreEqual(o.DistanceKm, o.Legs.Sum(l => l.DistanceKm));
        }
    }

    [TestMethod]
    public void TruckOnly_IsRoadOnly_AndFastestIsNeverSlower()
    {
        var r = Plan(Base);
        Assert.IsNotNull(r.TruckOnly);
        Assert.IsTrue(r.TruckOnly!.Legs.All(l => l.Mode == "road"));
        Assert.IsTrue(By(r, "fastest").TotalHours <= r.TruckOnly.TotalHours + 1e-9);
    }

    [TestMethod]
    public void OutOfGauge_NeverUsesRail()
    {
        var r = Plan(Base with { Cargo = "oog", Scenarios = ["landbridge"] });
        Assert.IsTrue(r.Options.All(o => o.Legs.All(l => l.Mode != "rail")));
        CollectionAssert.Contains(r.Warnings, "no-rail-for-cargo");
    }

    [TestMethod]
    public void Reefer_WarnsWhenDwellIsOver72Hours()
    {
        CollectionAssert.Contains(Plan(Base with { Cargo = "reefer", DwellHours = 96 }).Warnings, "reefer-dwell");
        CollectionAssert.DoesNotContain(Plan(Base with { Cargo = "reefer", DwellHours = 36 }).Warnings, "reefer-dwell");
    }

    [TestMethod]
    public void JeddahCongestion_Adds48HoursAtJeddah() =>
        Assert.AreEqual(48, Plan(Base with { Scenarios = ["jeddah-congestion"] }).DwellHours - Plan(Base).DwellHours, 1e-9);

    [TestMethod]
    public void Pareto_HasNoDominatedRoutes()
    {
        var p = Plan(Base with { Scenarios = ["landbridge"] }).Pareto;
        Assert.IsTrue(p.Count >= 1);
        foreach (var a in p)
        foreach (var b in p)
        {
            if (ReferenceEquals(a, b)) continue;
            var dominates = b.TotalHours <= a.TotalHours && b.TotalCostSar <= a.TotalCostSar &&
                            (b.TotalHours < a.TotalHours || b.TotalCostSar < a.TotalCostSar);
            Assert.IsFalse(dominates);
        }
    }

    [TestMethod]
    public void IdenticalRoutes_ShareOneOptionWithCombinedLabels()
    {
        var r = Plan(Base);
        Assert.AreEqual(r.Options.Count, r.Options.Select(o => o.Signature).Distinct().Count());
        Assert.AreEqual(3, r.Options.Sum(o => o.Labels.Count));
    }

    [TestMethod]
    public void ModeOverrides_ChangeTheAnswer()
    {
        var cheapRoad = Plan(Base with { ModeOverrides = new() { ["road"] = new() { ["costPerTeuKm"] = 0.1 } } });
        Assert.IsTrue(By(cheapRoad, "cheapest").Legs.All(l => l.Mode == "road"));
    }

    [TestMethod]
    public void Distances_MatchTheWebsiteFile()
    {
        // network.json already carries distanceKm from tools/build-network.mjs; recomputing must agree within 1 km.
        var raw = NetworkData.FromJson(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "network.json")));
        var recomputed = (raw with { Edges = raw.Edges.Select(e => e with { DistanceKm = 0 }).ToList() }).WithDistances();
        foreach (var (a, b) in raw.Edges.Zip(recomputed.Edges)) Assert.AreEqual((double)a.DistanceKm, b.DistanceKm, 1.0, a.Id);
    }
}
