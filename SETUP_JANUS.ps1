[CmdletBinding()]
param([switch]$Build, [switch]$Test, [switch]$Browsers)

$ErrorActionPreference = 'Stop'
if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 22.12+ with npm, or open the portable desktop edition.'
}
$options = @()
if ($Browsers) { $options += '--browsers' }
if ($Test) { $options += '--test' }
if ($Build) { $options += '--build' }
& node.exe (Join-Path $PSScriptRoot 'scripts\launch-setup.mjs') @options
if ($LASTEXITCODE) { throw 'JANUS setup failed. See the error above.' }
