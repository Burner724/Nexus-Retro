using System.Text.Json;

namespace HelixLauncher;

internal sealed class LauncherProfile
{
    public bool StartOnline { get; private init; }
    public bool StartExecute { get; private init; }
    public string StartMode { get; private init; } = "vps";
    public string RemoteHost { get; private init; } = "http://127.0.0.1:11435";
    public string Port { get; private init; } = "2222";

    public static LauncherProfile Load(string root)
    {
        using var baseDoc = OpenJson(Path.Combine(root, "helix.config.json"));
        using var userDoc = OpenJson(Path.Combine(root, "helix.user.json"));

        return new LauncherProfile
        {
            StartOnline = ReadBool(userDoc, "startup", "startOnline")
                ?? ReadBool(baseDoc, "startup", "startOnline")
                ?? true,
            StartExecute = ReadBool(userDoc, "startup", "startExecute")
                ?? ReadBool(baseDoc, "startup", "startExecute")
                ?? false,
            StartMode = ReadString(userDoc, "startup", "startMode")
                ?? ReadString(baseDoc, "startup", "startMode")
                ?? "vps",
            RemoteHost = Environment.GetEnvironmentVariable("HELIX_REMOTE_OLLAMA_HOST")
                ?? ReadString(userDoc, "inference", "defaultRemoteHost")
                ?? ReadString(baseDoc, "inference", "defaultRemoteHost")
                ?? "http://127.0.0.1:11435",
            Port = Environment.GetEnvironmentVariable("HELIX_VPS_PORT")
                ?? ReadNumber(userDoc, "execution", "vps", "defaultPort")
                ?? ReadNumber(baseDoc, "execution", "vps", "defaultPort")
                ?? "2222"
        };
    }

    private static JsonDocument? OpenJson(string path)
    {
        return File.Exists(path) ? JsonDocument.Parse(File.ReadAllText(path)) : null;
    }

    private static bool? ReadBool(JsonDocument? document, params string[] path)
    {
        return TryResolve(document, out var element, path) &&
               (element.ValueKind == JsonValueKind.True || element.ValueKind == JsonValueKind.False)
            ? element.GetBoolean()
            : null;
    }

    private static string? ReadString(JsonDocument? document, params string[] path)
    {
        return TryResolve(document, out var element, path) && element.ValueKind == JsonValueKind.String
            ? element.GetString()
            : null;
    }

    private static string? ReadNumber(JsonDocument? document, params string[] path)
    {
        return TryResolve(document, out var element, path) && element.ValueKind == JsonValueKind.Number
            ? element.GetRawText()
            : null;
    }

    private static bool TryResolve(JsonDocument? document, out JsonElement result, params string[] path)
    {
        result = default;
        if (document is null)
        {
            return false;
        }

        var current = document.RootElement;
        foreach (var key in path)
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(key, out current))
            {
                return false;
            }
        }

        result = current;
        return true;
    }
}
