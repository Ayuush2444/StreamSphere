$ErrorActionPreference='Stop'
$ProjectRoot=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $ProjectRoot
$env:NEXT_TELEMETRY_DISABLED='1'
$env:PLAYWRIGHT_BROWSERS_PATH=Join-Path $ProjectRoot '.tools/playwright'
$env:npm_config_cache=Join-Path $ProjectRoot '.tools/npm-cache'
$env:PIP_CACHE_DIR=Join-Path $ProjectRoot '.tools/pip-cache'

function Invoke-Native {
    param([Parameter(Mandatory=$true)][string]$Program,[string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with code $LASTEXITCODE" }
}
function Initialize-LocalEnvironment {
    foreach ($folder in @('.tools','logs/mail','reports/runtime','uploads','media-storage','config/runtime')) {
        New-Item -ItemType Directory -Force -Path $folder | Out-Null
    }
    if (!(Test-Path -LiteralPath .env)) {
        $settings=@(
            'POSTGRES_PASSWORD='+(node -p "require('node:crypto').randomBytes(24).toString('hex')")
            'APP_SECRET='+(node -p "require('node:crypto').randomBytes(32).toString('hex')")
            'DEMO_PASSWORD='+(node -p "require('node:crypto').randomBytes(16).toString('hex')")
        )
        Set-Content -LiteralPath .env -Value $settings -Encoding ascii
    }
    foreach ($line in Get-Content -LiteralPath .env) {
        if ($line -match '^(POSTGRES_PASSWORD|APP_SECRET|DEMO_PASSWORD)=([A-Za-z0-9_-]{12,})$') {
            [Environment]::SetEnvironmentVariable($Matches[1],$Matches[2],'Process')
        }
    }
    if (!$env:POSTGRES_PASSWORD -or $env:APP_SECRET.Length -lt 32) { throw 'Invalid .env configuration.' }
}

