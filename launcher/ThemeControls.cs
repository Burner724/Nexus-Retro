using System.ComponentModel;
using System.Drawing.Drawing2D;

namespace HelixLauncher;

internal static class ThemePalette
{
    public static readonly Color CanvasTop = Color.FromArgb(5, 7, 13);
    public static readonly Color CanvasBottom = Color.FromArgb(2, 3, 8);
    public static readonly Color Accent = Color.FromArgb(255, 74, 116);
    public static readonly Color AccentBright = Color.FromArgb(255, 104, 143);
    public static readonly Color AccentSoft = Color.FromArgb(255, 150, 176);
    public static readonly Color TextPrimary = Color.FromArgb(244, 246, 250);
    public static readonly Color TextSecondary = Color.FromArgb(224, 228, 234);
    public static readonly Color TextMuted = Color.FromArgb(156, 164, 178);

    public static Color Blend(Color from, Color to, float amount)
    {
        var clamped = Math.Clamp(amount, 0F, 1F);
        var inverse = 1F - clamped;
        return Color.FromArgb(
            (int)(from.A * inverse + to.A * clamped),
            (int)(from.R * inverse + to.R * clamped),
            (int)(from.G * inverse + to.G * clamped),
            (int)(from.B * inverse + to.B * clamped));
    }
}

internal sealed class BackdropPanel : Panel
{
    private readonly (float X, float Y, float Size, float Speed, int Alpha)[] _stars;
    private readonly System.Windows.Forms.Timer _timer;
    private float _drift;

    public BackdropPanel()
    {
        DoubleBuffered = true;
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint, true);

        var random = new Random(17);
        _stars = Enumerable.Range(0, 58)
            .Select(_ => (
                X: (float)random.NextDouble(),
                Y: (float)random.NextDouble(),
                Size: 1F + (float)random.NextDouble() * 2.1F,
                Speed: 0.08F + (float)random.NextDouble() * 0.25F,
                Alpha: 60 + random.Next(120)))
            .ToArray();

        _timer = new System.Windows.Forms.Timer { Interval = 40 };
        _timer.Tick += (_, _) =>
        {
            _drift += 0.0028F;
            if (_drift > 1F)
            {
                _drift -= 1F;
            }

            Invalidate();
        };
        _timer.Start();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _timer.Stop();
            _timer.Dispose();
        }

        base.Dispose(disposing);
    }

    protected override void OnPaintBackground(PaintEventArgs e)
    {
        var rect = ClientRectangle;
        if (rect.Width <= 0 || rect.Height <= 0)
        {
            return;
        }

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

        using var gradient = new LinearGradientBrush(rect, ThemePalette.CanvasTop, ThemePalette.CanvasBottom, LinearGradientMode.Vertical);
        e.Graphics.FillRectangle(gradient, rect);

        DrawGlow(e.Graphics, new RectangleF(-140, -120, 700, 420), Color.FromArgb(92, 120, 18, 44));
        DrawGlow(e.Graphics, new RectangleF(rect.Width - 420, -80, 520, 320), Color.FromArgb(48, 80, 26, 70));
        DrawGlow(e.Graphics, new RectangleF(rect.Width - 520, rect.Height - 300, 620, 320), Color.FromArgb(40, 58, 14, 38));

        using var diagonalPen = new Pen(Color.FromArgb(20, 255, 92, 128), 1F);
        for (var i = -rect.Height; i < rect.Width + rect.Height; i += 38)
        {
            e.Graphics.DrawLine(diagonalPen, i, 0, i - rect.Height, rect.Height);
        }

        using var gridPen = new Pen(Color.FromArgb(12, 122, 142, 170), 1F);
        for (var y = 0; y < rect.Height; y += 42)
        {
            e.Graphics.DrawLine(gridPen, 0, y, rect.Width, y);
        }

        foreach (var star in _stars)
        {
            var x = ((star.X + _drift * star.Speed) % 1F) * rect.Width;
            var y = star.Y * rect.Height;
            using var brush = new SolidBrush(Color.FromArgb(star.Alpha, 255, 255, 255));
            e.Graphics.FillEllipse(brush, x, y, star.Size, star.Size);
        }

        var scanY = (int)(rect.Height * (0.18F + (MathF.Sin(_drift * MathF.Tau * 1.4F) + 1F) * 0.32F));
        using var scanBrush = new LinearGradientBrush(
            new Rectangle(0, scanY, rect.Width, 36),
            Color.FromArgb(0, 255, 120, 150),
            Color.FromArgb(32, 255, 120, 150),
            LinearGradientMode.Vertical);
        e.Graphics.FillRectangle(scanBrush, 0, scanY, rect.Width, 36);
    }

    private static void DrawGlow(Graphics graphics, RectangleF bounds, Color glowColor)
    {
        using var path = new GraphicsPath();
        path.AddEllipse(bounds);
        using var brush = new PathGradientBrush(path)
        {
            CenterColor = glowColor,
            SurroundColors = [Color.FromArgb(0, glowColor)]
        };
        graphics.FillPath(brush, path);
    }
}

internal sealed class SurfacePanel : Panel
{
    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color FillStartColor { get; set; } = Color.FromArgb(18, 18, 22);

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color FillEndColor { get; set; } = Color.FromArgb(10, 10, 14);

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color BorderColor { get; set; } = Color.FromArgb(74, 30, 40);

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color HighlightColor { get; set; } = ThemePalette.AccentBright;

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color GlowColor { get; set; } = Color.FromArgb(72, 16, 30);

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public int CornerRadius { get; set; } = 24;

    public SurfacePanel()
    {
        DoubleBuffered = true;
        SetStyle(ControlStyles.SupportsTransparentBackColor, true);
        BackColor = Color.Transparent;
        Resize += (_, _) => UpdateClip();
    }

    protected override void OnCreateControl()
    {
        base.OnCreateControl();
        UpdateClip();
    }

    protected override void OnPaintBackground(PaintEventArgs e)
    {
        var rect = ClientRectangle;
        if (rect.Width <= 1 || rect.Height <= 1)
        {
            return;
        }

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        rect.Width -= 1;
        rect.Height -= 1;

        using var path = BuildPath(rect, CornerRadius);
        using var fill = new LinearGradientBrush(rect, FillStartColor, FillEndColor, LinearGradientMode.Vertical);
        using var border = new Pen(BorderColor, 1.1F);
        using var innerBorder = new Pen(Color.FromArgb(76, ThemePalette.Blend(BorderColor, HighlightColor, 0.35F)), 1F);

        e.Graphics.FillPath(fill, path);

        var sheenRect = new Rectangle(rect.X, rect.Y, rect.Width, Math.Max(10, rect.Height / 2));
        e.Graphics.SetClip(path);
        using (var sheen = new LinearGradientBrush(
                   sheenRect,
                   Color.FromArgb(54, HighlightColor),
                   Color.FromArgb(0, HighlightColor),
                   LinearGradientMode.Vertical))
        {
            e.Graphics.FillRectangle(sheen, sheenRect);
        }

        using (var glow = new SolidBrush(Color.FromArgb(22, GlowColor)))
        {
            e.Graphics.FillEllipse(glow, rect.X - 80, rect.Y - 40, rect.Width * 0.85F, rect.Height * 0.65F);
        }

        e.Graphics.ResetClip();
        e.Graphics.DrawPath(border, path);

        var innerRect = Rectangle.Inflate(rect, -1, -1);
        using var innerPath = BuildPath(innerRect, Math.Max(4, CornerRadius - 1));
        e.Graphics.DrawPath(innerBorder, innerPath);

        using var accentPen = new Pen(Color.FromArgb(110, HighlightColor), 2.2F);
        e.Graphics.DrawArc(accentPen, rect.X + 10, rect.Y + 10, 44, 44, 180, 92);
    }

    private void UpdateClip()
    {
        if (Width <= 0 || Height <= 0)
        {
            return;
        }

        using var path = BuildPath(ClientRectangle, CornerRadius);
        Region = new Region(path);
    }

    internal static GraphicsPath BuildPath(Rectangle rect, int radius)
    {
        var safeRadius = Math.Max(2, radius * 2);
        var path = new GraphicsPath();
        var arc = new Rectangle(rect.Location, new Size(safeRadius, safeRadius));

        path.AddArc(arc, 180, 90);
        arc.X = rect.Right - safeRadius;
        path.AddArc(arc, 270, 90);
        arc.Y = rect.Bottom - safeRadius;
        path.AddArc(arc, 0, 90);
        arc.X = rect.Left;
        path.AddArc(arc, 90, 90);
        path.CloseFigure();
        return path;
    }
}

internal sealed class StatusPill : Label
{
    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color FillColor { get; set; } = Color.FromArgb(38, 18, 22);

    public StatusPill()
    {
        AutoSize = false;
        SetStyle(ControlStyles.SupportsTransparentBackColor, true);
        Height = 32;
        Width = 124;
        Padding = new Padding(18, 6, 14, 6);
        Font = new Font("Segoe UI Semibold", 8.8F, FontStyle.Bold);
        TextAlign = ContentAlignment.MiddleCenter;
        BackColor = Color.Transparent;
    }

    protected override void OnTextChanged(EventArgs e)
    {
        base.OnTextChanged(e);
        Width = TextRenderer.MeasureText(Text, Font).Width + 42;
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        var rect = ClientRectangle;
        rect.Width -= 1;
        rect.Height -= 1;

        using var path = new GraphicsPath();
        path.AddArc(rect.X, rect.Y, rect.Height, rect.Height, 90, 180);
        path.AddArc(rect.Right - rect.Height, rect.Y, rect.Height, rect.Height, 270, 180);
        path.CloseFigure();

        using var fill = new LinearGradientBrush(rect, ThemePalette.Blend(FillColor, Color.Black, 0.16F), FillColor, LinearGradientMode.Horizontal);
        using var border = new Pen(Color.FromArgb(120, ThemePalette.Blend(FillColor, ThemePalette.AccentSoft, 0.45F)), 1F);
        using var dot = new SolidBrush(Color.FromArgb(255, ThemePalette.Blend(FillColor, Color.White, 0.55F)));

        e.Graphics.FillPath(fill, path);
        e.Graphics.DrawPath(border, path);
        e.Graphics.FillEllipse(dot, rect.X + 9, rect.Y + rect.Height / 2F - 3F, 6F, 6F);

        var textRect = new Rectangle(rect.X + 10, rect.Y, rect.Width - 10, rect.Height);
        TextRenderer.DrawText(
            e.Graphics,
            Text,
            Font,
            textRect,
            ForeColor,
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine);
    }
}

internal sealed class AccentButton : Button
{
    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color BaseColor { get; set; } = Color.FromArgb(144, 19, 44);

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color HighlightColor { get; set; } = Color.FromArgb(233, 66, 99);

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Color BorderColor { get; set; } = Color.FromArgb(255, 99, 126);

    private bool _hovered;
    private bool _pressed;

    public AccentButton()
    {
        FlatStyle = FlatStyle.Flat;
        FlatAppearance.BorderSize = 0;
        Cursor = Cursors.Hand;
        Font = new Font("Segoe UI Semibold", 10F, FontStyle.Bold);
        ForeColor = Color.FromArgb(250, 250, 250);
        BackColor = Color.Transparent;
        SetStyle(
            ControlStyles.UserPaint |
            ControlStyles.OptimizedDoubleBuffer |
            ControlStyles.AllPaintingInWmPaint |
            ControlStyles.SupportsTransparentBackColor,
            true);
    }

    protected override void OnMouseEnter(EventArgs e)
    {
        base.OnMouseEnter(e);
        _hovered = true;
        Invalidate();
    }

    protected override void OnMouseLeave(EventArgs e)
    {
        base.OnMouseLeave(e);
        _hovered = false;
        _pressed = false;
        Invalidate();
    }

    protected override void OnMouseDown(MouseEventArgs mevent)
    {
        base.OnMouseDown(mevent);
        _pressed = true;
        Invalidate();
    }

    protected override void OnMouseUp(MouseEventArgs mevent)
    {
        base.OnMouseUp(mevent);
        _pressed = false;
        Invalidate();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        var rect = ClientRectangle;
        rect.Width -= 1;
        rect.Height -= 1;

        var start = _pressed ? ThemePalette.Blend(BaseColor, Color.Black, 0.18F) : _hovered ? HighlightColor : BaseColor;
        var end = _pressed ? ThemePalette.Blend(HighlightColor, Color.Black, 0.2F) : _hovered ? ThemePalette.Blend(HighlightColor, Color.White, 0.15F) : HighlightColor;

        using var path = SurfacePanel.BuildPath(rect, 16);
        using var fill = new LinearGradientBrush(rect, start, end, LinearGradientMode.Vertical);
        using var border = new Pen(BorderColor, 1.1F);

        e.Graphics.FillPath(fill, path);
        e.Graphics.SetClip(path);
        using (var sheen = new LinearGradientBrush(
                   new Rectangle(rect.X, rect.Y, rect.Width, rect.Height / 2),
                   Color.FromArgb(64, 255, 255, 255),
                   Color.FromArgb(0, 255, 255, 255),
                   LinearGradientMode.Vertical))
        {
            e.Graphics.FillRectangle(sheen, rect);
        }

        using (var glow = new SolidBrush(Color.FromArgb(_hovered ? 42 : 18, BorderColor)))
        {
            e.Graphics.FillEllipse(glow, rect.Width * 0.12F, -rect.Height * 0.2F, rect.Width * 0.78F, rect.Height * 0.9F);
        }

        e.Graphics.ResetClip();
        e.Graphics.DrawPath(border, path);
        TextRenderer.DrawText(
            e.Graphics,
            Text,
            Font,
            rect,
            ForeColor,
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine);
    }
}

internal sealed class HelixVisualizer : Control
{
    private readonly System.Windows.Forms.Timer _timer;
    private float _rotation;

    public HelixVisualizer()
    {
        DoubleBuffered = true;
        SetStyle(
            ControlStyles.UserPaint |
            ControlStyles.AllPaintingInWmPaint |
            ControlStyles.OptimizedDoubleBuffer |
            ControlStyles.SupportsTransparentBackColor,
            true);
        BackColor = Color.Transparent;
        _timer = new System.Windows.Forms.Timer { Interval = 24 };
        _timer.Tick += (_, _) =>
        {
            _rotation += 0.05F;
            Invalidate();
        };
        _timer.Start();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _timer.Stop();
            _timer.Dispose();
        }

        base.Dispose(disposing);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        var rect = ClientRectangle;
        if (rect.Width <= 0 || rect.Height <= 0)
        {
            return;
        }

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

        var centerX = rect.Width / 2F;
        var centerY = rect.Height / 2F;
        var span = rect.Width * 0.74F;
        var amplitude = rect.Height * 0.22F;

        using var coreGlow = new SolidBrush(Color.FromArgb(36, ThemePalette.AccentBright));
        e.Graphics.FillEllipse(coreGlow, centerX - span * 0.35F, centerY - amplitude * 1.9F, span * 0.7F, amplitude * 3.8F);

        var state = e.Graphics.Save();
        e.Graphics.TranslateTransform(centerX, centerY);
        e.Graphics.RotateTransform(_rotation * 26F);
        using var ringPen = new Pen(Color.FromArgb(48, 255, 96, 130), 1.3F);
        e.Graphics.DrawEllipse(ringPen, -span * 0.42F, -amplitude * 1.4F, span * 0.84F, amplitude * 2.8F);
        e.Graphics.RotateTransform(-_rotation * 44F - 22F);
        using var ringPen2 = new Pen(Color.FromArgb(28, 136, 158, 188), 1F);
        e.Graphics.DrawEllipse(ringPen2, -span * 0.34F, -amplitude * 1.85F, span * 0.68F, amplitude * 3.7F);
        e.Graphics.Restore(state);

        using var frontPen = new Pen(ThemePalette.AccentBright, 3.1F);
        using var backPen = new Pen(Color.FromArgb(112, 30, 52), 2.2F);
        using var bridgePen = new Pen(Color.FromArgb(120, 255, 110, 144), 1.15F);

        PointF? previousA = null;
        PointF? previousB = null;
        const int segments = 240;

        for (var i = 0; i <= segments; i++)
        {
            var progress = i / (float)segments;
            var x = rect.Width * 0.12F + progress * span;
            var phase = progress * MathF.PI * 8.2F + _rotation * 2.4F;
            var depth = (MathF.Cos(phase) + 1F) * 0.5F;
            var yOffset = MathF.Sin(phase) * amplitude;
            var stretch = 0.52F + depth * 0.55F;

            var a = new PointF(x, centerY + yOffset * stretch);
            var b = new PointF(x, centerY - yOffset * stretch);

            if (previousA is not null)
            {
                e.Graphics.DrawLine(frontPen, previousA.Value, a);
            }

            if (previousB is not null)
            {
                e.Graphics.DrawLine(backPen, previousB.Value, b);
            }

            if (i % 12 == 0)
            {
                e.Graphics.DrawLine(bridgePen, a, b);
                var nodeSize = 4.2F + depth * 2.5F;
                using var nodeBrush = new SolidBrush(Color.FromArgb(228, ThemePalette.Blend(ThemePalette.AccentBright, Color.White, depth * 0.25F)));
                e.Graphics.FillEllipse(nodeBrush, a.X - nodeSize / 2F, a.Y - nodeSize / 2F, nodeSize, nodeSize);
                e.Graphics.FillEllipse(nodeBrush, b.X - (nodeSize - 0.6F) / 2F, b.Y - (nodeSize - 0.6F) / 2F, nodeSize - 0.6F, nodeSize - 0.6F);
            }

            previousA = a;
            previousB = b;
        }

        using var scanPen = new Pen(Color.FromArgb(60, 255, 138, 164), 1.1F);
        e.Graphics.DrawLine(scanPen, rect.Width * 0.08F, centerY, rect.Width * 0.92F, centerY);
    }
}
