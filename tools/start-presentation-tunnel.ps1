# Starts Cloudflare quick tunnel to localhost:3000, prints the public URL large,
# and copies it to the clipboard. Free — no Cloudflare account required.
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$outLog = Join-Path $env:TEMP "krissdent-cloudflared-out.log"
$errLog = Join-Path $env:TEMP "krissdent-cloudflared-err.log"
foreach ($path in @($outLog, $errLog)) {
  if (Test-Path $path) { Remove-Item $path -Force }
}

$npx = (Get-Command npx.cmd -ErrorAction Stop).Source
$proc = Start-Process -FilePath $npx `
  -ArgumentList @("--yes", "cloudflared", "tunnel", "--url", "http://localhost:3000") `
  -WorkingDirectory $root `
  -RedirectStandardOutput $outLog `
  -RedirectStandardError $errLog `
  -PassThru `
  -NoNewWindow `
  -WindowStyle Hidden

$rx = [regex]"https://[a-zA-Z0-9-]+\.trycloudflare\.com"
$url = $null
$deadline = (Get-Date).AddMinutes(3)
$printed = 0

function Read-TunnelLogs {
  $chunks = @()
  foreach ($path in @($errLog, $outLog)) {
    if (Test-Path $path) {
      $chunks += (Get-Content -LiteralPath $path -Raw -ErrorAction SilentlyContinue)
    }
  }
  return ($chunks -join "`n")
}

while (-not $url -and -not $proc.HasExited -and (Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 600
  $text = Read-TunnelLogs
  if (-not $text) { continue }

  $lines = $text -split "`r?`n"
  while ($printed -lt $lines.Count) {
    $line = $lines[$printed]
    if ($line) { Write-Host $line }
    $printed++
  }

  $match = $rx.Match($text)
  if ($match.Success) { $url = $match.Value }
}

if ($url) {
  Set-Clipboard -Value $url
  Write-Host ""
  Write-Host "============================================================"
  Write-Host ""
  Write-Host "  LINK PUBLIC (copiat in clipboard):"
  Write-Host ""
  Write-Host "    $url"
  Write-Host ""
  Write-Host "  Ctrl+V pe WhatsApp -> deschide pe telefon."
  Write-Host "  Site:  $url"
  Write-Host "  Admin: $url/admin"
  Write-Host "  Joc:   $url/gura-zanei-maseluta"
  Write-Host ""
  Write-Host "============================================================"
  Write-Host ""
  Write-Host "Lasa aceasta fereastra deschisa cat tine prezentarea."
  Write-Host "Inchide fereastra (sau Ctrl+C) pentru a opri tunelul."
  Write-Host ""
} else {
  Write-Host ""
  Write-Host "Nu am gasit inca linkul trycloudflare.com in output."
  Write-Host "Uita-te mai sus / in log dupa https://....trycloudflare.com"
  Write-Host "Log stderr: $errLog"
  Write-Host "Log stdout: $outLog"
  Write-Host ""
}

try {
  while (-not $proc.HasExited) {
    Start-Sleep -Seconds 1
    $text = Read-TunnelLogs
    $lines = $text -split "`r?`n"
    while ($printed -lt $lines.Count) {
      $line = $lines[$printed]
      if ($line) { Write-Host $line }
      $printed++
      if (-not $url) {
        $match = $rx.Match($line)
        if ($match.Success) {
          $url = $match.Value
          Set-Clipboard -Value $url
          Write-Host ""
          Write-Host "  LINK PUBLIC: $url"
          Write-Host ""
        }
      }
    }
  }
} finally {
  if (-not $proc.HasExited) {
    try { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } catch {}
  }
}

exit $(if ($null -ne $proc.ExitCode) { $proc.ExitCode } else { 0 })
