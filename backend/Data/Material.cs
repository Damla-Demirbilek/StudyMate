namespace StudyMate.Api.Data;

/// <summary>A lecture file or pasted notes, stored with its extracted text.</summary>
public class Material
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Course { get; set; } = "";
    public int Pages { get; set; }
    public string Text { get; set; } = "";
    public DateTime AddedUtc { get; set; }
}
