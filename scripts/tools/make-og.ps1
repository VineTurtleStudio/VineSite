# 生成 OG 分享图（1200x630）：首页封面 + 每个项目一张。
# 仅依赖 Windows PowerShell 7 自带的 System.Drawing。
# 用法：pwsh -File scripts/tools/make-og.ps1
param(
  [string]$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

Add-Type -AssemblyName System.Drawing

$cfg = Get-Content -LiteralPath (Join-Path $Root 'site.config.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$projects = Get-ChildItem -LiteralPath (Join-Path $Root 'data\projects') -Filter '*.json' |
  ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8 | ConvertFrom-Json } |
  Sort-Object order

$outDir = Join-Path $Root 'assets\og'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$palette = @{
  reading  = @{ top = '#1F6B57'; bottom = '#061C17'; accent = '#C9A6DB' }
  tools    = @{ top = '#35488F'; bottom = '#080D24'; accent = '#E6C77D' }
  creative = @{ top = '#6B2F5F'; bottom = '#150818'; accent = '#F0A45E' }
}
$familyNames = @{
  reading  = '阅读 · 文档 · 计划'
  tools    = '协作 · 系统 · 文件工具'
  creative = '媒体 · 桌面 · 创作'
}

function Color([string]$hex) { return [System.Drawing.ColorTranslator]::FromHtml($hex) }

function New-RoundedRect([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Canvas() {
  $bmp = New-Object System.Drawing.Bitmap(1200, 630, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  return @{ Bitmap = $bmp; Graphics = $g }
}

function Draw-Background($g, [string]$topHex, [string]$bottomHex, [string]$accentHex) {
  $rect = New-Object System.Drawing.Rectangle(0, 0, 1200, 630)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, (Color $topHex), (Color $bottomHex), 38.0)
  $g.FillRectangle($brush, $rect)
  $brush.Dispose()
  # 右上角柔光
  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, (Color $accentHex)))
  $g.FillEllipse($glow, 820, -340, 760, 760)
  $glow.Dispose()
  # 大圆环装饰
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(36, 246, 241, 230), 2)
  $g.DrawEllipse($pen, 860, 110, 420, 420)
  $pen.Dispose()
}

function Draw-Icon($g, [string]$iconPath, [single]$x, [single]$y, [single]$size) {
  if (-not (Test-Path -LiteralPath $iconPath)) { return }
  $img = [System.Drawing.Image]::FromFile($iconPath)
  # 阴影（小图标用更轻的偏移，避免像一块底座）
  $off = [single][Math]::Max(2, $size * 0.055)
  $shadow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(54, 0, 0, 0))
  $sp = New-RoundedRect ($x + 1) ($y + $off) $size $size ($size * 0.22)
  $g.FillPath($shadow, $sp)
  $shadow.Dispose(); $sp.Dispose()
  $state = $g.Save()
  $clip = New-RoundedRect $x $y $size $size ($size * 0.22)
  $g.SetClip($clip, [System.Drawing.Drawing2D.CombineMode]::Replace)
  $g.DrawImage($img, $x, $y, $size, $size)
  $g.Restore($state)
  $clip.Dispose(); $img.Dispose()
}

function Draw-Text($g, [string]$text, [string]$family, [single]$sizePx, [System.Drawing.FontStyle]$style, [string]$hex, [single]$x, [single]$y, [single]$maxWidth = 0, [string]$align = 'Near') {
  $font = New-Object System.Drawing.Font($family, $sizePx, $style, [System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush((Color $hex))
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = [System.Drawing.StringAlignment]::$align
  $fmt.Trimming = [System.Drawing.StringTrimming]::EllipsisCharacter
  $fmt.FormatFlags = [System.Drawing.StringFormatFlags]::NoWrap
  if ($maxWidth -gt 0) {
    $rect = New-Object System.Drawing.RectangleF($x, $y, $maxWidth, ($sizePx * 1.6))
    $g.DrawString($text, $font, $brush, $rect, $fmt)
  } else {
    $g.DrawString($text, $font, $brush, $x, $y)
  }
  $fmt.Dispose(); $brush.Dispose(); $font.Dispose()
}

function Draw-Pill($g, [string]$text, [single]$x, [single]$y, [string]$fgHex, [string]$bgHex) {
  $font = New-Object System.Drawing.Font('Noto Sans SC Medium', 24, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  $measure = $g.MeasureString($text, $font)
  $w = [single]($measure.Width + 34)
  $h = [single]44
  $path = New-RoundedRect $x $y $w $h ($h / 2)
  $bg = New-Object System.Drawing.SolidBrush((Color $bgHex))
  $g.FillPath($bg, $path)
  $bg.Dispose(); $path.Dispose()
  $brush = New-Object System.Drawing.SolidBrush((Color $fgHex))
  $g.DrawString($text, $font, $brush, ($x + 17), ($y + 7))
  $brush.Dispose(); $font.Dispose()
  return $w
}

# ---------- 首页封面 ----------
$cv = New-Canvas
Draw-Background $cv.Graphics '#23614A' '#0A2015' '#D9B65A'
Draw-Text $cv.Graphics 'VINETURTLE STUDIO' 'Segoe UI' 22 ([System.Drawing.FontStyle]::Bold) '#BFD4C0' 86 96
Draw-Text $cv.Graphics 'Vine 系列' 'Noto Sans SC Black' 112 ([System.Drawing.FontStyle]::Regular) '#F6F1E6' 80 142
Draw-Text $cv.Graphics '本地优先的桌面、移动与自托管工具' 'Noto Sans SC Medium' 38 ([System.Drawing.FontStyle]::Regular) '#DDE7DA' 86 312
Draw-Text $cv.Graphics '阅读 · 沟通 · 文件 · 设备，都跑在自己的机器上' 'Noto Sans SC' 27 ([System.Drawing.FontStyle]::Regular) '#A9C2AF' 86 378
Draw-Text $cv.Graphics 'vine.grapeleafi.top' 'Consolas' 26 ([System.Drawing.FontStyle]::Regular) '#E6C77D' 86 540
$coverIcons = @('vinechat', 'vinereader', 'vinedeck', 'vinescore')
$positions = @(@(760, 120), @(950, 120), @(760, 310), @(950, 310))
for ($i = 0; $i -lt $coverIcons.Count; $i++) {
  Draw-Icon $cv.Graphics (Join-Path $Root ("assets/icons/{0}.png" -f $coverIcons[$i])) $positions[$i][0] $positions[$i][1] 156
}
$cv.Bitmap.Save((Join-Path $outDir 'og-cover.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$cv.Graphics.Dispose(); $cv.Bitmap.Dispose()
Write-Output 'OG  og-cover.png'

# ---------- 每个项目 ----------
foreach ($p in $projects) {
  $pal = $palette[$p.family]
  $cv = New-Canvas
  $g = $cv.Graphics
  Draw-Background $g $pal.top $pal.bottom $pal.accent

  Draw-Icon $g (Join-Path $Root ($p.icon.TrimStart('/') -replace '/', '\')) 78 78 124

  $kx = 228
  Draw-Text $g ("VINE 系列  /  " + $familyNames[$p.family]) 'Noto Sans SC Medium' 22 ([System.Drawing.FontStyle]::Regular) $pal.accent $kx 86 560
  Draw-Text $g $p.name 'Segoe UI' 76 ([System.Drawing.FontStyle]::Bold) '#FFF9EC' $kx 122 600

  $iconX = 850
  $iconY = 168
  Draw-Icon $g (Join-Path $Root ($p.icon.TrimStart('/') -replace '/', '\')) $iconX $iconY 250

  Draw-Text $g $p.subtitle 'Noto Sans SC Medium' 36 ([System.Drawing.FontStyle]::Regular) '#F1EDE0' 86 286 700
  Draw-Text $g $p.tagline 'Noto Sans SC' 28 ([System.Drawing.FontStyle]::Regular) '#D3DCD2' 86 346 720

  # 状态徽章
  Draw-Pill $g $p.statusLabel 86 452 '#F6F1E6' '#1E3227' | Out-Null

  # 底部地址
  Draw-Text $g (("vine.grapeleafi.top  ·  /projects/{0}/" -f $p.slug)) 'Consolas' 21 ([System.Drawing.FontStyle]::Regular) '#C8D3C8' 86 566

  $g.Dispose()
  $cv.Bitmap.Save((Join-Path $outDir ("{0}.png" -f $p.slug)), [System.Drawing.Imaging.ImageFormat]::Png)
  $cv.Bitmap.Dispose()
  Write-Output ("OG  {0}.png" -f $p.slug)
}
Write-Output 'OG 生成完成'