[CmdletBinding()]
param([switch]$NoOpen, [ValidateRange(1,65535)][int]$Port = 4173)

$ErrorActionPreference = 'Stop'
if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 22.12+ for web mode or open the portable desktop edition.'
}
$options = @('--latest', '--port', "$Port")
if (!$NoOpen) { $options += '--open' }
& node.exe (Join-Path $PSScriptRoot 'scripts\launch.mjs') @options
if ($LASTEXITCODE) { throw 'Could not start JANUS. See the error above.' }
