<#
.SYNOPSIS
  Removes the Heaven Edit panel and restores MCP Bridge (CEP).
  Restart Premiere Pro afterwards.
#>
$ErrorActionPreference = 'Stop'
if (Get-Process -Name 'Adobe Premiere Pro' -ErrorAction SilentlyContinue) {
  throw 'Close Premiere Pro first, then run this script again.'
}

$extensions = Join-Path $env:APPDATA 'Adobe\CEP\extensions'
$dest = Join-Path $extensions 'com.heaven.edit'
$disabled = Join-Path $env:APPDATA 'Adobe\CEP\extensions-disabled\MCPBridgeCEP'
$mcpBridge = Join-Path $extensions 'MCPBridgeCEP'

if (Test-Path $dest) {
  $item = Get-Item $dest -Force
  if ($item.LinkType) { $item.Delete() } else { Remove-Item $dest -Recurse -Force }
  Write-Host "Removed $dest"
}

if ((Test-Path $disabled) -and -not (Test-Path $mcpBridge)) {
  Move-Item $disabled $mcpBridge
  Write-Host "Restored MCP Bridge to $mcpBridge"
} elseif (Test-Path $mcpBridge) {
  Write-Host 'MCP Bridge is already in place.'
} else {
  Write-Host 'MCP Bridge backup not found; reinstall it with: premiere-pro-mcp --install-cep'
}

Write-Host 'Done. Restart Premiere Pro.'
