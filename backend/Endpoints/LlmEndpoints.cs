using System.Net.Mime;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace StudyMate.Api.Endpoints;

/// <summary>
/// Body sent by the browser: the model name and the Gemini generateContent
/// request it already builds in js/llm.js. The server only adds the API key.
/// </summary>
public record GenerateDto(string? Model, JsonElement Request);

public static partial class LlmEndpoints
{
    public const int GeminiTimeoutSeconds = 300;

    [GeneratedRegex("^[a-z0-9][a-z0-9.\\-]{0,63}$")]
    private static partial Regex ModelName();

    public static void MapLlmEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/llm/generate", async (GenerateDto input, IConfiguration cfg,
                IHttpClientFactory http, ILogger<GenerateDto> log, CancellationToken ct) =>
            {
                var key = cfg["Gemini:ApiKey"];
                if (string.IsNullOrWhiteSpace(key))
                    return Results.Problem("No Gemini API key is set on the server.", statusCode: 503);

                var model = input.Model?.Trim() ?? "";
                if (!ModelName().IsMatch(model))
                    return Results.Problem("Invalid model name.", statusCode: 400);
                if (input.Request.ValueKind != JsonValueKind.Object || !input.Request.TryGetProperty("contents", out _))
                    return Results.Problem("The request must be a Gemini generateContent body.", statusCode: 400);

                var url = cfg["Gemini:BaseUrl"] + Uri.EscapeDataString(model) + ":generateContent";
                using var msg = new HttpRequestMessage(HttpMethod.Post, url)
                {
                    Content = new StringContent(input.Request.GetRawText(), Encoding.UTF8, MediaTypeNames.Application.Json)
                };
                msg.Headers.Add("x-goog-api-key", key);

                try
                {
                    using var res = await http.CreateClient("gemini").SendAsync(msg, ct);
                    var body = await res.Content.ReadAsStringAsync(ct);
                    // Pass Gemini's status and JSON through, so the browser keeps its
                    // existing retry, error messages and self-repair logic.
                    return Results.Content(body, MediaTypeNames.Application.Json, Encoding.UTF8, (int)res.StatusCode);
                }
                catch (TaskCanceledException) when (!ct.IsCancellationRequested)
                {
                    log.LogWarning("Gemini request timed out after {Seconds} s.", GeminiTimeoutSeconds);
                    return Results.Problem($"Gemini did not answer within {GeminiTimeoutSeconds} seconds. Try a shorter material or a lighter model.", statusCode: 504);
                }
                catch (HttpRequestException ex)
                {
                    // The message says why (DNS, proxy, firewall, TLS); it never contains the API key.
                    var reason = ex.InnerException?.Message ?? ex.Message;
                    log.LogWarning("Gemini request failed: {Reason}", reason);
                    return Results.Problem($"The server could not reach the Gemini API: {reason}", statusCode: 502);
                }
            })
            .RequireRateLimiting("llm");
    }
}
