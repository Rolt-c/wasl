using Microsoft.EntityFrameworkCore;

namespace Wasl.Api.Data;

public class WaslDbContext(DbContextOptions<WaslDbContext> options) : DbContext(options)
{
    public DbSet<NodeEntity> Nodes => Set<NodeEntity>();
    public DbSet<EdgeEntity> Edges => Set<EdgeEntity>();
    public DbSet<ModeParameterEntity> ModeParameters => Set<ModeParameterEntity>();
    public DbSet<CargoTypeEntity> CargoTypes => Set<CargoTypeEntity>();
    public DbSet<ScenarioEntity> Scenarios => Set<ScenarioEntity>();
    public DbSet<SavedPlanEntity> SavedPlans => Set<SavedPlanEntity>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        // Two foreign keys to Nodes: SQL Server refuses multiple cascade paths, so restrict deletes.
        b.Entity<EdgeEntity>().HasOne(e => e.FromNode).WithMany().HasForeignKey(e => e.FromNodeId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<EdgeEntity>().HasOne(e => e.ToNode).WithMany().HasForeignKey(e => e.ToNodeId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<EdgeEntity>().HasIndex(e => e.Mode);
        b.Entity<SavedPlanEntity>().HasIndex(p => p.CreatedUtc);
    }
}
