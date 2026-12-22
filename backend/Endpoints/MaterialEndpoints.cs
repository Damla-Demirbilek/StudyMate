using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using StudyMate.Api.Data;

namespace StudyMate.Api.Endpoints;

public record MaterialDto(string Id, string Name, string Course, int Pages, string Text, DateTime Added);
public record MaterialCreateDto(string? Name, string? Course, int Pages, string? Text);
public record MaterialCourseDto(string? Course);

public static class MaterialEndpoints
{
    public static void MapMaterialEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/materials");

        g.MapGet("/", async (StudyMateDb db) =>
            await db.Materials.AsNoTracking()
                .OrderByDescending(m => m.AddedUtc)
                .Select(m => new MaterialDto(m.Id, m.Name, m.Course, m.Pages, m.Text, m.AddedUtc))
                .ToListAsync());

        g.MapGet("/{id}", async (string id, StudyMateDb db) =>
            await db.Materials.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id) is { } m
                ? Results.Ok(ToDto(m))
                : Results.NotFound());

        g.MapPost("/", async (MaterialCreateDto input, StudyMateDb db) =>
        {
            var errors = Validate(input);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            var m = new Material
            {
                Id = NewId(),
                Name = input.Name!.Trim(),
                Course = (input.Course ?? "").Trim(),
                Pages = input.Pages,
                Text = input.Text!,
                AddedUtc = DateTime.UtcNow
            };
            db.Materials.Add(m);
            await db.SaveChangesAsync();
            return Results.Created($"/api/materials/{m.Id}", ToDto(m));
        });

        g.MapPatch("/{id}", async (string id, MaterialCourseDto input, StudyMateDb db) =>
        {
            var course = (input.Course ?? "").Trim();
            if (course.Length > MaterialLimits.Course)
                return Results.ValidationProblem(new Dictionary<string, string[]>
                    { ["course"] = [$"Course name can be at most {MaterialLimits.Course} characters."] });

            var m = await db.Materials.FirstOrDefaultAsync(x => x.Id == id);
            if (m is null) return Results.NotFound();
            m.Course = course;
            await db.SaveChangesAsync();
            return Results.Ok(ToDto(m));
        });

        g.MapDelete("/{id}", async (string id, StudyMateDb db) =>
        {
            var n = await db.Materials.Where(x => x.Id == id).ExecuteDeleteAsync();
            return n == 0 ? Results.NotFound() : Results.NoContent();
        });
    }

    static MaterialDto ToDto(Material m) => new(m.Id, m.Name, m.Course, m.Pages, m.Text, m.AddedUtc);

    // Random id, so ids cannot be guessed or enumerated.
    static string NewId() => Convert.ToHexString(RandomNumberGenerator.GetBytes(8)).ToLowerInvariant();

    static Dictionary<string, string[]> Validate(MaterialCreateDto d)
    {
        var e = new Dictionary<string, string[]>();
        var name = d.Name?.Trim() ?? "";
        if (name.Length is 0 or > MaterialLimits.Name)
            e["name"] = [$"Name is required and can be at most {MaterialLimits.Name} characters."];
        if ((d.Course?.Trim().Length ?? 0) > MaterialLimits.Course)
            e["course"] = [$"Course name can be at most {MaterialLimits.Course} characters."];
        if (d.Pages is < 0 or > MaterialLimits.MaxPages)
            e["pages"] = [$"Pages must be between 0 and {MaterialLimits.MaxPages}."];
        var len = d.Text?.Trim().Length ?? 0;
        if (len < MaterialLimits.MinText)
            e["text"] = ["The material has too little text. It may be a scanned PDF."];
        else if (d.Text!.Length > MaterialLimits.MaxText)
            e["text"] = [$"The material is too long (limit {MaterialLimits.MaxText:N0} characters)."];
        return e;
    }
}
