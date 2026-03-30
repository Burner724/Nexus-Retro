using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace HelixLauncher;

public sealed class MainForm : Form
{
    private readonly string _root;
    private readonly string _cliPath;
    private readonly string _updateScript;
    private readonly string _buildScript;
    private readonly string _tunnelScript;
    private readonly string _setupScript;
    private readonly string _deployScript;
    private readonly string _uiPath;
    private readonly LauncherProfile _profile;
    private readonly WebView2 _browser;
    private readonly List<(string Role, string Text)> _conversation = new();
    private bool _busy;
    private bool _uiReady;

    public MainForm()
    {
        _root = FindRoot(AppContext.BaseDirectory);
        _cliPath = Path.Combine(_root, "src", "cli.js");
        _updateScript = Path.Combine(_root, "scripts", "update-helix.ps1");
        _buildScript = Path.Combine(_root, "scripts", "build-launcher.ps1");
        _tunnelScript = Path.Combine(_root, "scripts", "connect-vps-ollama.ps1");
        _setupScript = Path.Combine(_root, "scripts", "setup-vps-ollama.ps1");
        _deployScript = Path.Combine(_root, "scripts", "deploy-desktop.ps1");
        _uiPath = Path.Combine(_root, "launcher", "ui", "index.html");
        _profile = LauncherProfile.Load(_root);

        Text = "Helix AI Control Panel";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(1380, 860);
        Size = new Size(1520, 930);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.Black;

        var icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        if (icon is not null) Icon = icon;

        _browser = new WebView2
        {
            Dock = DockStyle.Fill,
            AllowExternalDrop = false,
            DefaultBackgroundColor = Color.FromArgb(5, 7, 12),
            CreationProperties = new CoreWebView2CreationProperties
            {
                UserDataFolder = Path.Combine(_root, "data", "webview2")
            }
        };
        Controls.Add(_browser);
        Shown += async (_, _) => await InitAsync();
    }

    private async Task InitAsync()
    {
        if (!File.Exists(_uiPath))
        {
            MessageBox.Show($"Missing launcher UI:{Environment.NewLine}{_uiPath}", "Helix AI");
            Close();
            return;
        }

        try
        {
            var env = await CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(_root, "data", "webview2"));
            await _browser.EnsureCoreWebView2Async(env);
            _browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _browser.CoreWebView2.Settings.IsSwipeNavigationEnabled = false;
            _browser.CoreWebView2.WebMessageReceived += OnWebMessage;
            _browser.Source = new Uri(_uiPath);
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Helix UI failed to initialize.{Environment.NewLine}{Environment.NewLine}{ex.Message}", "Helix AI");
            Close();
        }
    }

    private async void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            var type = GetString(root, "type");
            var payload = root.TryGetProperty("payload", out var value) ? value : default;
            switch (type)
            {
                case "ui-ready":
                    _uiReady = true;
                    SendBootstrap();
                    break;
                case "send-chat":
                    await HandleChatAsync(payload);
                    break;
                case "run-action":
                    await HandleActionAsync(payload);
                    break;
            }
        }
        catch (Exception ex)
        {
            Log(ex.Message, "error");
            SetStatus(false, "Bridge error");
        }
    }

    private void SendBootstrap()
    {
        Post(new
        {
            type = "bootstrap",
            payload = new
            {
                projectName = "Helix AI",
                startup = new
                {
                    online = _profile.StartOnline,
                    execute = _profile.StartExecute,
                    mode = _profile.StartMode,
                    remoteHost = _profile.RemoteHost,
                    port = _profile.Port
                },
                route = RouteText(_profile.StartOnline, _profile.StartMode, _profile.RemoteHost),
                brains = BuildBrains(),
                services = BuildServices(),
                statusText = "VPS-first orchestration ready"
            }
        });
        Post(new
        {
            type = "assistant-message",
            payload = new
            {
                role = "helix",
                text = "Helix control panel is ready. Use the chat to talk to the AI or run live operations from the grid.",
                meta = "Launcher online"
            }
        });
        Log("Helix UI loaded.", "system");
        SetStatus(false, "Ready");
    }

    private async Task HandleChatAsync(JsonElement payload)
    {
        var message = (GetString(payload, "message") ?? "").Trim();
        if (string.IsNullOrWhiteSpace(message)) return;
        if (_busy)
        {
            Post(new { type = "assistant-message", payload = new { role = "helix", text = "Helix is already running a task. Let that finish first.", meta = "Busy" } });
            return;
        }

        var state = ReadState(payload);
        _conversation.Add(("User", message));
        SetStatus(true, "Thinking");
        var args = new List<string> { "ask", state.Online ? "--online" : "--offline", "--mode", state.Mode };
        if (state.Execute) args.Add("--execute");
        args.Add(ChatPrompt(message));

        try
        {
            var result = await RunNodeAsync(args, state, "chat");
            var answer = FinalAnswer(result.StdOut);
            if (string.IsNullOrWhiteSpace(answer))
                answer = result.ExitCode == 0 ? "Helix finished, but no final answer was parsed." : (result.StdErr.Trim().Length > 0 ? result.StdErr.Trim() : "Helix hit an error.");
            _conversation.Add(("Helix", answer));
            Post(new { type = "assistant-message", payload = new { role = "helix", text = answer, meta = AnswerMeta(result.StdOut) } });
        }
        catch (Exception ex)
        {
            Log(ex.Message, "error");
            Post(new { type = "assistant-message", payload = new { role = "helix", text = $"Helix could not complete that request: {ex.Message}", meta = "Execution error" } });
        }
        finally
        {
            SetStatus(false, "Ready");
        }
    }

    private async Task HandleActionAsync(JsonElement payload)
    {
        var action = GetString(payload, "action") ?? "";
        if (string.IsNullOrWhiteSpace(action)) return;
        var state = ReadState(payload);
        var topic = (GetString(payload, "topic") ?? "").Trim();

        try
        {
            switch (action)
            {
                case "check": await RunNodeAsync(new[] { "check" }, state, "system check"); break;
                case "score": await RunNodeAsync(new[] { "score" }, state, "scoreboard"); break;
                case "memory": await RunNodeAsync(new[] { "memory" }, state, "memory"); break;
                case "sync": await RunNodeAsync(new[] { "sync", string.IsNullOrWhiteSpace(topic) ? "AI control panel" : topic }, state, "public sync"); break;
                case "setup": await RunScriptAsync(_setupScript, state, "vps setup"); break;
                case "update": await RunScriptAsync(_updateScript, state, "update"); break;
                case "deploy": await RunScriptAsync(_deployScript, state, "desktop deploy"); break;
                case "rebuild": await RunScriptAsync(_buildScript, state, "rebuild"); break;
                case "tunnel": StartDetached(_tunnelScript, state, "Opened the tunnel in a separate window."); break;
            }
        }
        catch (Exception ex)
        {
            Log(ex.Message, "error");
            SetStatus(false, "Ready");
        }
    }

    private State ReadState(JsonElement payload)
    {
        var mode = ((GetString(payload, "mode") ?? _profile.StartMode).Trim().ToLowerInvariant());
        if (mode != "local" && mode != "vps") mode = "vps";
        return new State(GetBool(payload, "online") ?? _profile.StartOnline, GetBool(payload, "execute") ?? _profile.StartExecute, mode, GetString(payload, "remoteHost") ?? _profile.RemoteHost);
    }

    private async Task<Result> RunNodeAsync(IReadOnlyList<string> args, State state, string label)
    {
        if (!File.Exists(_cliPath)) throw new FileNotFoundException("Could not find src\\cli.js.", _cliPath);
        var info = new ProcessStartInfo("node") { WorkingDirectory = _root, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true };
        info.ArgumentList.Add(_cliPath);
        foreach (var arg in args) info.ArgumentList.Add(arg);
        ApplyEnv(info, state);
        return await RunProcessAsync(info, label, state);
    }

    private async Task<Result> RunScriptAsync(string path, State state, string label)
    {
        if (!File.Exists(path)) throw new FileNotFoundException($"Missing script: {path}", path);
        var info = new ProcessStartInfo("powershell.exe") { WorkingDirectory = _root, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true };
        info.ArgumentList.Add("-NoProfile");
        info.ArgumentList.Add("-ExecutionPolicy");
        info.ArgumentList.Add("Bypass");
        info.ArgumentList.Add("-File");
        info.ArgumentList.Add(path);
        ApplyEnv(info, state);
        return await RunProcessAsync(info, label, state);
    }

    private void StartDetached(string path, State state, string message)
    {
        if (!File.Exists(path)) { Log($"Missing script: {path}", "error"); return; }
        var info = new ProcessStartInfo("powershell.exe") { WorkingDirectory = _root, UseShellExecute = false, CreateNoWindow = false };
        info.ArgumentList.Add("-NoProfile");
        info.ArgumentList.Add("-ExecutionPolicy");
        info.ArgumentList.Add("Bypass");
        info.ArgumentList.Add("-File");
        info.ArgumentList.Add(path);
        ApplyEnv(info, state);
        Process.Start(info);
        Log(message, "system");
        SetStatus(false, "Ready");
    }

    private async Task<Result> RunProcessAsync(ProcessStartInfo info, string label, State state)
    {
        if (_busy) throw new InvalidOperationException("Helix is busy with another action.");
        _busy = true;
        SetStatus(true, $"Running {label}");
        Log($"> {label} [{RouteText(state.Online, state.Mode, state.RemoteHost)}]", "system");
        var stdout = new StringBuilder();
        var stderr = new StringBuilder();
        try
        {
            using var process = new Process { StartInfo = info };
            process.OutputDataReceived += (_, e) => { if (e.Data is not null) { stdout.AppendLine(e.Data); Log(e.Data, "stdout"); } };
            process.ErrorDataReceived += (_, e) => { if (e.Data is not null) { stderr.AppendLine(e.Data); Log(e.Data, "error"); } };
            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            await process.WaitForExitAsync();
            Log($"Exit code: {process.ExitCode}", process.ExitCode == 0 ? "system" : "error");
            return new Result(process.ExitCode, stdout.ToString(), stderr.ToString());
        }
        finally
        {
            _busy = false;
            SetStatus(false, "Ready");
        }
    }

    private void ApplyEnv(ProcessStartInfo info, State state)
    {
        info.Environment["HELIX_VPS_PORT"] = _profile.Port;
        if (!string.IsNullOrWhiteSpace(state.RemoteHost)) info.Environment["HELIX_REMOTE_OLLAMA_HOST"] = state.RemoteHost;
    }

    private string ChatPrompt(string latest)
    {
        var sb = new StringBuilder();
        sb.AppendLine("You are Helix AI inside a desktop control-panel chat.");
        sb.AppendLine("Continue the conversation naturally and stay practical.");
        if (_conversation.Count > 1)
        {
            sb.AppendLine("Recent chat:");
            foreach (var turn in _conversation.TakeLast(6)) sb.AppendLine($"{turn.Role}: {Trim(turn.Text, 220)}");
        }
        sb.AppendLine($"New user message: {latest}");
        sb.AppendLine("Respond as the assistant, not as a transcript.");
        return sb.ToString();
    }

    private static string FinalAnswer(string output)
    {
        var match = Regex.Match(output, @"Final answer:\s*(?<body>[\s\S]*?)(?:\r?\n\r?\n(?:Planned command|Execution target|Leaderboard):|\z)", RegexOptions.IgnoreCase);
        return match.Success ? match.Groups["body"].Value.Trim() : output.Trim();
    }

    private static string AnswerMeta(string output)
    {
        var parts = new List<string>();
        var winner = Regex.Match(output, @"Judge winner:\s*(?<body>[^\r\n]+)", RegexOptions.IgnoreCase);
        if (winner.Success) parts.Add($"Winner: {winner.Groups["body"].Value.Trim()}");
        var inference = Regex.Match(output, @"Inference:\s*(?<body>[^\r\n]+)", RegexOptions.IgnoreCase);
        if (inference.Success) parts.Add(inference.Groups["body"].Value.Trim());
        return string.Join("  •  ", parts);
    }

    private object[] BuildBrains()
    {
        var spark = Config("brains", "spark", "model") ?? "phi3:mini";
        var atlas = Config("brains", "atlas", "model") ?? "llama3.2:latest";
        var vanta = Config("brains", "vanta", "model") ?? "mistral:latest";
        var vision = Config("vision", "model") ?? "llava:7b";
        return new object[]
        {
            new { label = "Spark", model = spark, persona = "Creative contender" },
            new { label = "Atlas", model = atlas, persona = "Structured contender" },
            new { label = "Vanta", model = vanta, persona = "Biased judge" },
            new { label = "Vision", model = vision, persona = "Image analysis" }
        };
    }

    private object[] BuildServices()
    {
        var publicSync = ConfigBool("publicKnowledge", "enabled") != false;
        var background = ConfigBool("behaviorLearning", "backgroundObservation") == true;
        return new object[]
        {
            new { label = "Route", value = "Online starts on VPS" },
            new { label = "Memory", value = "Local SQLite memory ready" },
            new { label = "Public Sync", value = publicSync ? "Enabled for online runs" : "Disabled" },
            new { label = "Learning", value = background ? "Background enabled" : "Opt-in only" }
        };
    }

    private string? Config(params string[] path)
    {
        using var baseDoc = Open(Path.Combine(_root, "helix.config.json"));
        using var userDoc = Open(Path.Combine(_root, "helix.user.json"));
        return ReadString(userDoc, path) ?? ReadString(baseDoc, path);
    }

    private bool? ConfigBool(params string[] path)
    {
        using var baseDoc = Open(Path.Combine(_root, "helix.config.json"));
        using var userDoc = Open(Path.Combine(_root, "helix.user.json"));
        return ReadBool(userDoc, path) ?? ReadBool(baseDoc, path);
    }

    private void SetStatus(bool busy, string text) => Post(new { type = "status", payload = new { busy, text, route = RouteText(_profile.StartOnline, _profile.StartMode, _profile.RemoteHost) } });
    private void Log(string text, string level) => Post(new { type = "console-line", payload = new { level, text, timestamp = DateTime.Now.ToString("HH:mm:ss") } });
    private void Post(object message) { if (_uiReady && _browser.CoreWebView2 is not null) _browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message)); }
    private static string RouteText(bool online, string mode, string host) => online ? $"ONLINE · {mode.ToUpperInvariant()} · {Trim(host, 34)}" : $"OFFLINE · {mode.ToUpperInvariant()}";
    private static string Trim(string value, int max) => string.IsNullOrWhiteSpace(value) || value.Length <= max ? value : value[..(max - 3)] + "...";
    private static JsonDocument? Open(string path) => File.Exists(path) ? JsonDocument.Parse(File.ReadAllText(path)) : null;
    private static string? GetString(JsonElement element, string key) => element.ValueKind == JsonValueKind.Object && element.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
    private static bool? GetBool(JsonElement element, string key) => element.ValueKind == JsonValueKind.Object && element.TryGetProperty(key, out var v) && (v.ValueKind == JsonValueKind.True || v.ValueKind == JsonValueKind.False) ? v.GetBoolean() : null;
    private static string? ReadString(JsonDocument? doc, params string[] path) => TryResolve(doc, out var el, path) && el.ValueKind == JsonValueKind.String ? el.GetString() : null;
    private static bool? ReadBool(JsonDocument? doc, params string[] path) => TryResolve(doc, out var el, path) && (el.ValueKind == JsonValueKind.True || el.ValueKind == JsonValueKind.False) ? el.GetBoolean() : null;

    private static bool TryResolve(JsonDocument? doc, out JsonElement result, params string[] path)
    {
        result = default;
        if (doc is null) return false;
        var current = doc.RootElement;
        foreach (var key in path)
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(key, out current)) return false;
        }
        result = current;
        return true;
    }

    private static string FindRoot(string start)
    {
        var current = new DirectoryInfo(start);
        while (current is not null)
        {
            if (File.Exists(Path.Combine(current.FullName, "src", "cli.js")) && File.Exists(Path.Combine(current.FullName, "helix.config.json"))) return current.FullName;
            current = current.Parent;
        }
        return start;
    }

    private sealed record State(bool Online, bool Execute, string Mode, string RemoteHost);
    private sealed record Result(int ExitCode, string StdOut, string StdErr);
}
