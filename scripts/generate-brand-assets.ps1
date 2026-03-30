$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$assetDir = Join-Path $root "launcher\assets"
$pngPath = Join-Path $assetDir "helix-brand.png"
$icoPath = Join-Path $assetDir "helix-brand.ico"

if (-not (Test-Path $assetDir)) {
    New-Item -ItemType Directory -Path $assetDir -Force | Out-Null
}

$size = 256
$bitmap = [System.Drawing.Bitmap]::new($size, $size)

try {
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

        $backgroundRect = [System.Drawing.Rectangle]::new(0, 0, $size, $size)
        $backgroundBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
            $backgroundRect,
            [System.Drawing.Color]::FromArgb(8, 10, 16),
            [System.Drawing.Color]::FromArgb(26, 6, 12),
            [System.Drawing.Drawing2D.LinearGradientMode]::Vertical
        )
        try {
            $graphics.FillRectangle($backgroundBrush, $backgroundRect)
        } finally {
            $backgroundBrush.Dispose()
        }

        foreach ($glow in @(
            @{ X = 56; Y = -10; W = 144; H = 142; Color = [System.Drawing.Color]::FromArgb(74, 255, 80, 120) },
            @{ X = 20; Y = 112; W = 212; H = 118; Color = [System.Drawing.Color]::FromArgb(42, 255, 116, 154) },
            @{ X = 72; Y = 168; W = 124; H = 90; Color = [System.Drawing.Color]::FromArgb(30, 132, 40, 72) }
        )) {
            $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
            try {
                $path.AddEllipse([float]$glow.X, [float]$glow.Y, [float]$glow.W, [float]$glow.H)
                $brush = [System.Drawing.Drawing2D.PathGradientBrush]::new($path)
                try {
                    $brush.CenterColor = $glow.Color
                    $brush.SurroundColors = [System.Drawing.Color[]]@([System.Drawing.Color]::FromArgb(0, $glow.Color))
                    $graphics.FillPath($brush, $path)
                } finally {
                    $brush.Dispose()
                }
            } finally {
                $path.Dispose()
            }
        }

        $framePen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(74, 255, 102, 141), 2.6)
        try {
            $graphics.DrawArc($framePen, 18, 18, 84, 84, 180, 92)
            $graphics.DrawArc($framePen, 154, 154, 84, 84, 0, 92)
        } finally {
            $framePen.Dispose()
        }

        $gridPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(18, 255, 110, 146), 1)
        try {
            for ($x = 42; $x -lt $size; $x += 34) {
                $graphics.DrawLine($gridPen, $x, 0, $x, $size)
            }
        } finally {
            $gridPen.Dispose()
        }

        $frontPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 102, 145), 8.2)
        $frontPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $frontPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $backPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(112, 38, 62), 6.4)
        $backPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $backPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $bridgePen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(144, 255, 180, 196), 3.2)
        $bridgePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $bridgePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

        try {
            $segments = 56
            $previousA = $null
            $previousB = $null
            for ($i = 0; $i -le $segments; $i += 1) {
                $progress = $i / [double]$segments
                $y = 26 + $progress * 204
                $phase = $progress * [Math]::PI * 5.4
                $offset = [Math]::Sin($phase) * 50
                $depth = ([Math]::Cos($phase) + 1) * 0.5
                $stretch = 0.64 + $depth * 0.32

                $a = [System.Drawing.PointF]::new([float](128 + $offset * $stretch), [float]$y)
                $b = [System.Drawing.PointF]::new([float](128 - $offset * $stretch), [float]$y)

                if ($previousA) {
                    $graphics.DrawLine($frontPen, $previousA, $a)
                }

                if ($previousB) {
                    $graphics.DrawLine($backPen, $previousB, $b)
                }

                if ($i % 6 -eq 0) {
                    $graphics.DrawLine($bridgePen, $a, $b)
                    $nodeSize = [float](8 + $depth * 5)
                    $nodeBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(236, 255, 214, 224))
                    try {
                        $graphics.FillEllipse($nodeBrush, $a.X - $nodeSize / 2, $a.Y - $nodeSize / 2, $nodeSize, $nodeSize)
                        $graphics.FillEllipse($nodeBrush, $b.X - ($nodeSize - 1) / 2, $b.Y - ($nodeSize - 1) / 2, $nodeSize - 1, $nodeSize - 1)
                    } finally {
                        $nodeBrush.Dispose()
                    }
                }

                $previousA = $a
                $previousB = $b
            }
        } finally {
            $frontPen.Dispose()
            $backPen.Dispose()
            $bridgePen.Dispose()
        }

        $scanPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(88, 255, 132, 164), 2.2)
        try {
            $graphics.DrawLine($scanPen, 128, 24, 128, 232)
        } finally {
            $scanPen.Dispose()
        }
    } finally {
        $graphics.Dispose()
    }

    $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
    $bitmap.Dispose()
}

$pngBytes = [System.IO.File]::ReadAllBytes($pngPath)
$stream = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)

try {
    $writer = [System.IO.BinaryWriter]::new($stream)
    try {
        $writer.Write([UInt16]0)
        $writer.Write([UInt16]1)
        $writer.Write([UInt16]1)
        $writer.Write([byte]0)
        $writer.Write([byte]0)
        $writer.Write([byte]0)
        $writer.Write([byte]0)
        $writer.Write([UInt16]1)
        $writer.Write([UInt16]32)
        $writer.Write([UInt32]$pngBytes.Length)
        $writer.Write([UInt32]22)
        $writer.Write($pngBytes)
        $writer.Flush()
    } finally {
        $writer.Dispose()
    }
} finally {
    $stream.Dispose()
}

Write-Host "Generated brand assets: $icoPath" -ForegroundColor Green
