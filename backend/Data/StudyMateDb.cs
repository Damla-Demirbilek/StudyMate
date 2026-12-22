using Microsoft.EntityFrameworkCore;

namespace StudyMate.Api.Data;

public class StudyMateDb(DbContextOptions<StudyMateDb> options) : DbContext(options)
{
    public DbSet<Material> Materials => Set<Material>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Material>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32);
            e.Property(x => x.Name).HasMaxLength(MaterialLimits.Name).IsRequired();
            e.Property(x => x.Course).HasMaxLength(MaterialLimits.Course);
            e.Property(x => x.AddedUtc).HasConversion(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
            e.HasIndex(x => x.AddedUtc);
        });
    }
}

public static class MaterialLimits
{
    public const int Name = 200;
    public const int Course = 100;
    public const int MaxPages = 5000;
    public const int MinText = 40;
    public const int MaxText = 3_000_000; // about 450,000 words; far more than one lecture
}
