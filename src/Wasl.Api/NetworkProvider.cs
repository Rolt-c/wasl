using Wasl.Api.Data;
using Wasl.Routing;

namespace Wasl.Api;

/// <summary>Loads the network from SQL Server once and keeps a ready Planner in memory.</summary>
public sealed class NetworkProvider(IServiceScopeFactory scopes)
{
    private readonly SemaphoreSlim _lock = new(1, 1);
    private Planner? _planner;

    public async Task<Planner> GetAsync()
    {
        if (_planner is not null) return _planner;
        await _lock.WaitAsync();
        try
        {
            if (_planner is null)
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<WaslDbContext>();
                _planner = new Planner(NetworkMapper.Load(db));
            }
            return _planner;
        }
        finally { _lock.Release(); }
    }

    /// <summary>Call after editing network tables so the next request reloads them.</summary>
    public void Invalidate() => _planner = null;
}
