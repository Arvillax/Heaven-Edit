<#
.SYNOPSIS
  Installs the Heaven Edit panel into Premiere Pro (CEP) and takes over from MCP Bridge.

.DESCRIPTION
  - Copies ./panel to %APPDATA%\Adobe\CEP\extensions\com.heaven.edit (or links it with -Link).
  - Moves MCPBridgeCEP out of the extensions folder to
    %APPDATA%\Adobe\CEP\extensions-disabled\MCPBridgeCEP. CEP loads every folder that has
    CSXS\manifest.xml, so renaming it in place would not disable it. uninstall.ps1 moves it back.
  - Makes sure PlayerDebugMode=1 exists for CSXS 11-15 (needed for unsigned panels).
  Restart Premiere Pro afterwards and open Window > Extensions > Heaven Edit.

.PARAMETER Link
  Create a directory junction to ./panel instead of copying (for development).

.PARAMETER KeepMcpBridge
  Do not move MCPBridgeCEP (both panels would then compete for the same command files).
#>
param(
  [switch]$Link,
  [switch]$KeepMcpBridge
)
$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$source = Join-Path $repo 'panel'
$extensions = Join-Path $env:APPDATA 'Adobe\CEP\extensions'
$dest = Join-Path $extensions 'com.heaven.edit'
$disabledRoot = Join-Path $env:APPDATA 'Adobe\CEP\extensions-disabled'
$mcpBridge = Join-Path $extensions 'MCPBridgeCEP'

if (-not (Test-Path (Join-Path $source 'CSXS\manifest.xml'))) { throw "Panel not found at $source" }
# Premiere locks panel files; a half-done move would leave two bridges polling the same queue.
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) {
  throw 'Close Premiere Pro first, then run this script again.'
}
New-Item -ItemType Directory -Force -Path $extensions | Out-Null

if (Test-Path $dest) {
  $item = Get-Item $dest -Force
  if ($item.LinkType) { $item.Delete() } else { Remove-Item $dest -Recurse -Force }
}

if ($Link) {
  New-Item -ItemType Junction -Path $dest -Target $source | Out-Null
  Write-Host "Linked $dest -> $source"
} else {
  Copy-Item $source $dest -Recurse -Force
  Write-Host "Copied panel to $dest"
}

# Never move the working bridge aside unless its replacement is really in place.
foreach ($needed in 'CSXS/manifest.xml', 'index.html', 'js/ui/app.js', 'js/core/bridge.js', 'js/lib/CSInterface.js') {
  if (-not (Test-Path (Join-Path $dest $needed))) { throw "Install incomplete: $needed is missing in $dest. MCP Bridge was left untouched." }
}

if (-not $KeepMcpBridge -and (Test-Path $mcpBridge)) {
  New-Item -ItemType Directory -Force -Path $disabledRoot | Out-Null
  $target = Join-Path $disabledRoot 'MCPBridgeCEP'
  if (Test-Path $target) {
    $target = Join-Path $disabledRoot ('MCPBridgeCEP-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
  }
  Move-Item $mcpBridge $target
  Write-Host "Moved MCP Bridge to $target (run uninstall.ps1 to restore it)"
}

foreach ($v in 11..15) {
  $key = "HKCU:\Software\Adobe\CSXS.$v"
  if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
  $current = (Get-ItemProperty -Path $key -Name PlayerDebugMode -ErrorAction SilentlyContinue).PlayerDebugMode
  if ($current -ne '1') {
    Set-ItemProperty -Path $key -Name PlayerDebugMode -Value '1' -Type String
    Write-Host "Set PlayerDebugMode=1 for CSXS.$v"
  }
}

Write-Host ''
Write-Host "Installed in $dest"
Write-Host 'Done. Open Premiere Pro > Window > Extensions > Heaven Edit (not the Plugins menu).'
