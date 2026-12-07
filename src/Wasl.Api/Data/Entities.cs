using System.ComponentModel.DataAnnotations;

namespace Wasl.Api.Data;

public class NodeEntity
{
    [Key, MaxLength(10)] public string Id { get; set; } = "";
    [MaxLength(120)] public string NameEn { get; set; } = "";
    [MaxLength(120)] public string NameAr { get; set; } = "";
    [MaxLength(60)] public string ShortEn { get; set; } = "";
    [MaxLength(60)] public string ShortAr { get; set; } = "";
    /// <summary>seaport | dryport | logistics_zone | city</summary>
    [MaxLength(20)] public string Type { get; set; } = "city";
    public double Lon { get; set; }
    public double Lat { get; set; }
    [MaxLength(1)] public string Label { get; set; } = "r";
}

public class EdgeEntity
{
    [Key, MaxLength(40)] public string Id { get; set; } = "";
    [MaxLength(10)] public string FromNodeId { get; set; } = "";
    [MaxLength(10)] public string ToNodeId { get; set; } = "";
    public NodeEntity? FromNode { get; set; }
    public NodeEntity? ToNode { get; set; }
    /// <summary>road | rail | sea</summary>
    [MaxLength(10)] public string Mode { get; set; } = "road";
    /// <summary>open | planned</summary>
    [MaxLength(10)] public string Status { get; set; } = "open";
    public int DistanceKm { get; set; }
    /// <summary>JSON array of [lon, lat] pairs.</summary>
    public string WaypointsJson { get; set; } = "[]";
    /// <summary>JSON array of strings, e.g. ["landbridge"].</summary>
    [MaxLength(400)] public string TagsJson { get; set; } = "[]";
}

public class ModeParameterEntity
{
    [Key, MaxLength(10)] public string Mode { get; set; } = "";
    public double SpeedKmh { get; set; }
    public double CostPerTeuKm { get; set; }
    public double SwitchHandlingSar { get; set; }
    public double SwitchHours { get; set; }
    public double Co2KgPerTeuKm { get; set; }
    public double DetourFactor { get; set; }
    public double RestFactor { get; set; }
}

public class CargoTypeEntity
{
    [Key, MaxLength(20)] public string Id { get; set; } = "";
    [MaxLength(80)] public string NameEn { get; set; } = "";
    [MaxLength(80)] public string NameAr { get; set; } = "";
    public double CostFactor { get; set; }
    public double RoadSpeedFactor { get; set; }
    public double SeaExtraHours { get; set; }
    public bool AllowRail { get; set; }
    public double? MaxDwellHours { get; set; }
}

public class ScenarioEntity
{
    [Key, MaxLength(40)] public string Id { get; set; } = "";
    [MaxLength(120)] public string LabelEn { get; set; } = "";
    [MaxLength(120)] public string LabelAr { get; set; } = "";
    [MaxLength(300)] public string DescriptionEn { get; set; } = "";
    [MaxLength(300)] public string DescriptionAr { get; set; } = "";
    [MaxLength(400)] public string OpenPlannedTagsJson { get; set; } = "[]";
    [MaxLength(400)] public string CloseEdgeTagsJson { get; set; } = "[]";
    [MaxLength(400)] public string NodeDelayHoursJson { get; set; } = "{}";
}

public class SavedPlanEntity
{
    [Key, MaxLength(8)] public string Code { get; set; } = "";
    public string InputJson { get; set; } = "";
    public DateTime CreatedUtc { get; set; }
}
