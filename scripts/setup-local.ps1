$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $root
function Invoke-ArielCommand {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Falha em $Command (código $LASTEXITCODE)." }
}
foreach ($command in @('node', 'npm.cmd', 'git', 'cargo')) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "Instale $command antes de continuar." }
}
New-Item -ItemType Directory -Path '.runtime' -Force | Out-Null
if (-not (Test-Path '.runtime/evolution/package.json')) {
    Invoke-ArielCommand 'git' @('clone', '--depth', '1', '--branch', '2.3.8', 'https://github.com/evolution-foundation/evolution-api.git', '.runtime/evolution')
}
if (-not (Test-Path '.runtime/evolution/node_modules/tsx')) {
    Push-Location '.runtime/evolution'
    try { Invoke-ArielCommand 'npm.cmd' @('ci', '--no-audit', '--no-fund') } finally { Pop-Location }
}
if (-not (Test-Path '.runtime/postgres/node_modules/embedded-postgres')) {
    New-Item -ItemType Directory -Path '.runtime/postgres' -Force | Out-Null
    Invoke-ArielCommand 'npm.cmd' @('install', '--prefix', '.runtime/postgres', '--save-exact', '--no-audit', '--no-fund', 'embedded-postgres@17.12.0-beta.19')
}
Invoke-ArielCommand 'node' @('scripts/configure-evolution.mjs')
if (-not (Test-Path '.runtime/pgdata/PG_VERSION') -or -not (Test-Path '.runtime/evolution/node_modules/.prisma/client')) {
    Invoke-ArielCommand 'node' @('scripts/evolution-local.mjs', '--prepare')
}
Push-Location 'frontend'
try { if (-not (Test-Path 'node_modules/vite')) { Invoke-ArielCommand 'npm.cmd' @('ci', '--no-audit', '--no-fund') } } finally { Pop-Location }
Push-Location 'backend'
try { Invoke-ArielCommand 'cargo' @('build', '--locked') } finally { Pop-Location }
Invoke-ArielCommand 'node' @('scripts/start-ariel-local.mjs')
