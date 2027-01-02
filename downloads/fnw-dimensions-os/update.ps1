$ErrorActionPreference = "Stop"
$baseUrl   = "https://fnwdoc.github.io/radar-b2b-painel/downloads/fnw-dimensions-os"
$geminiCfg = Join-Path $env:USERPROFILE ".gemini\config"
$pluginDir = Join-Path $geminiCfg "plugins\fnw-dimensions-os"
$skillDir  = Join-Path $geminiCfg "skills\dimensions-os"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  FNW DIMENSIONS OS — ATUALIZACAO RAPIDA (SEM PERDER DADOS)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

$manifestUrl = "$baseUrl/manifest.json?t=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
Write-Host "[1/3] Consultando versao oficial..." -ForegroundColor Yellow
$manifest = Invoke-RestMethod -Uri $manifestUrl -UseBasicParsing
$ver = $manifest.version
Write-Host "      Versao disponivel: v$ver" -ForegroundColor Green

$allowed = @(
  "plugin.json",
  "mcp_config.json",
  "README.md",
  "assets/logo.png",
  "bin/run-node.cmd",
  "bin/server.cjs",
  "ui/app.html",
  "skills/dimensions-os/SKILL.md"
)

New-Item -ItemType Directory -Force -Path $pluginDir, $skillDir | Out-Null

Write-Host "[2/3] Baixando arquivos atualizados (preservando licenca e perfis)..." -ForegroundColor Yellow
foreach ($rel in $allowed) {
  $dest = Join-Path $pluginDir ($rel -replace "/", "\")
  $parent = Split-Path -Parent $dest
  New-Item -ItemType Directory -Force -Path $parent | Out-Null
  $tmp = "$dest.upd.tmp"
  Invoke-WebRequest -Uri "$baseUrl/${rel}?v=$ver" -OutFile $tmp -UseBasicParsing
  Move-Item -Path $tmp -Destination $dest -Force
  Write-Host "      + $rel" -ForegroundColor Gray
}

Copy-Item -Path (Join-Path $pluginDir "skills\dimensions-os\SKILL.md") -Destination (Join-Path $skillDir "SKILL.md") -Force

Write-Host "[3/3] Recarregando servidor MCP (se Antigravity estiver aberto)..." -ForegroundColor Yellow
try {
  $addr = if ($env:ANTIGRAVITY_LS_ADDRESS) { $env:ANTIGRAVITY_LS_ADDRESS } else { "localhost:5387" }
  $headers = @{}
  if ($env:ANTIGRAVITY_CSRF_TOKEN) { $headers["x-codeium-csrf-token"] = $env:ANTIGRAVITY_CSRF_TOKEN }
  Invoke-RestMethod -Method Post -Uri "http://$addr/exa.language_server_pb.LanguageServerService/RefreshMcpServers" -ContentType "application/json" -Headers $headers -Body '{"serverName":"fnw-dimensions-os_dimensions"}' -TimeoutSec 3 | Out-Null
} catch {
  # OK se rodando fora do terminal do Antigravity
}

Write-Host ""
Write-Host "[SUCESSO] FNW Dimensions OS atualizado para v$ver!" -ForegroundColor Green
Write-Host "Sua licenca, perfis e aparencia foram mantidos intactos." -ForegroundColor White
Write-Host "Feche e reabra o Antigravity (ou a aba FNW Dimensions OS) para usar o novo Visor Interno!" -ForegroundColor Cyan
