using System.Security.Cryptography;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Wasl.Api;
using Wasl.Api.Data;
using Wasl.Routing;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<WaslDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("Wasl")
        ?? throw new InvalidOperationException("Missing ConnectionStrings:Wasl")));
builder.Services.AddSingleton<NetworkProvider>();
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var origins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddPolicy("site", p => p.WithOrigins(origins).AllowAnyHeader().WithMethods("GET", "POST")));

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddFixedWindowLimiter("plan", l => { l.PermitLimit = 60; l.Window = TimeSpan.FromMinutes(1); });
    o.AddFixedWindowLimiter("save", l => { l.PermitLimit = 10; l.Window = TimeSpan.FromMinutes(1); });
});

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors("site");
app.UseRateLimiter();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Create the schema and seed it from network.json on first run.
// For production schema changes, switch to migrations: dotnet ef migrations add InitialCreate -p src/Wasl.Api
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<WaslDbContext>();
    db.Database.EnsureCreated();
    if (!db.Nodes.Any())
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Data", "network.json");
        NetworkMapper.Seed(db, NetworkData.FromJson(await File.ReadAllTextAsync(path)));
        await db.SaveChangesAsync();
    }
}

var api = app.MapGroup("/api");

api.MapGet("/health", () => Results.Ok(new { status = "ok", time = DateTime.UtcNow }));

api.MapGet("/network", async (NetworkProvider p) => Results.Ok((await p.GetAsync()).Network));

api.MapGet("/scenarios", async (NetworkProvider p) => Results.Ok((await p.GetAsync()).Network.Scenarios));

api.MapPost("/routes/plan", async (PlanInput input, NetworkProvider p) =>
{
    if (Validate(input) is { } problems) return Results.ValidationProblem(problems);
    return Results.Ok((await p.GetAsync()).Plan(input));
}).RequireRateLimiting("plan");

api.MapPost("/plans", async (SavePlanRequest req, WaslDbContext db, NetworkProvider p) =>
{
    if (Validate(req.Input) is { } problems) return Results.ValidationProblem(problems);
    var planner = await p.GetAsync();
    var input = planner.Normalize(req.Input);
    var code = NewCode();
    while (await db.SavedPlans.AnyAsync(x => x.Code == code)) code = NewCode();
    db.SavedPlans.Add(new SavedPlanEntity { Code = code, InputJson = JsonSerializer.Serialize(input, NetworkData.Json), CreatedUtc = DateTime.UtcNow });
    await db.SaveChangesAsync();
    return Results.Created($"/api/plans/{code}", new { code });
}).RequireRateLimiting("save");

api.MapGet("/plans/{code}", async (string code, WaslDbContext db) =>
{
    var plan = await db.SavedPlans.AsNoTracking().FirstOrDefaultAsync(x => x.Code == code.ToUpperInvariant());
    return plan is null
        ? Results.NotFound()
        : Results.Ok(new { plan.Code, Input = JsonSerializer.Deserialize<PlanInput>(plan.InputJson, NetworkData.Json), plan.CreatedUtc });
});

app.Run();

static Dictionary<string, string[]>? Validate(PlanInput? i)
{
    var e = new Dictionary<string, string[]>();
    if (i is null) return new() { ["input"] = ["Body is required."] };
    if (string.IsNullOrWhiteSpace(i.From)) e["from"] = ["Required."];
    if (string.IsNullOrWhiteSpace(i.To)) e["to"] = ["Required."];
    if (i.Teu is < 1 or > 5000) e["teu"] = ["Must be between 1 and 5000."];
    if (i.DwellHours is < 0 or > 720) e["dwellHours"] = ["Must be between 0 and 720."];
    if (i.ClosedNodes.Count > 50 || i.Scenarios.Count > 20) e["input"] = ["Too many closed nodes or scenarios."];
    foreach (var (mode, values) in i.ModeOverrides)
        foreach (var (k, v) in values)
            if (double.IsNaN(v) || v < 0 || (k is "speedKmh" && v == 0)) e[$"modeOverrides.{mode}.{k}"] = ["Must be a positive number."];
    return e.Count == 0 ? null : e;
}

static string NewCode()
{
    const string alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0, 1
    return string.Create(8, 0, (span, _) => { for (var k = 0; k < span.Length; k++) span[k] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)]; });
}

public sealed record SavePlanRequest(PlanInput Input);

// Lets integration tests use WebApplicationFactory<Program>.
public partial class Program { }
