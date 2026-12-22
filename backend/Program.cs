using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using StudyMate.Api.Data;
using StudyMate.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);

// The Gemini key comes from user-secrets (development) or the Gemini__ApiKey
// environment variable. It is never written to appsettings.json or sent to the browser.
builder.Services.AddDbContext<StudyMateDb>(o =>
    o.UseSqlite(builder.Configuration.GetConnectionString("StudyMate")));
builder.Services.AddHttpClient("gemini", c => c.Timeout = TimeSpan.FromSeconds(LlmEndpoints.GeminiTimeoutSeconds));
builder.Services.AddProblemDetails();
builder.Services.Configure<FormOptions>(o => o.MultipartBodyLengthLimit = 8 * 1024 * 1024);
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 8 * 1024 * 1024);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddFixedWindowLimiter("llm", w => { w.PermitLimit = 30; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
});

var app = builder.Build();

// Create the database on first run (data/studymate.db next to the backend).
Directory.CreateDirectory(Path.Combine(app.Environment.ContentRootPath, "data"));
using (var scope = app.Services.CreateScope())
    scope.ServiceProvider.GetRequiredService<StudyMateDb>().Database.EnsureCreated();

app.UseExceptionHandler();
app.UseStatusCodePages();

app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";
    h["X-Frame-Options"] = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    // Never serve the backend's own files (source, database) as static content.
    if (ctx.Request.Path.StartsWithSegments("/backend", StringComparison.OrdinalIgnoreCase))
    {
        ctx.Response.StatusCode = StatusCodes.Status404NotFound;
        return;
    }
    await next();
});

// Serve the existing front end (the folder above /backend) from the same origin,
// so no CORS is needed and the browser can call /api/... directly.
var siteRoot = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, ".."));
var site = new PhysicalFileProvider(siteRoot);
app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = site });
app.UseStaticFiles(new StaticFileOptions { FileProvider = site, ServeUnknownFileTypes = false });

app.UseRateLimiter();

app.MapGet("/api/health", (IConfiguration cfg) =>
    Results.Ok(new { ok = true, geminiKey = !string.IsNullOrWhiteSpace(cfg["Gemini:ApiKey"]) }));
app.MapMaterialEndpoints();
app.MapLlmEndpoints();

app.Run();

public partial class Program;
