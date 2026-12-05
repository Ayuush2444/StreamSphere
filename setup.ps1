param([switch]$SkipBrowsers)
. "$PSScriptRoot/scripts/environment.ps1"
Get-Command node,npm.cmd,python | Out-Null
Initialize-LocalEnvironment
Start-Transcript -Path reports/runtime/setup.log -Force | Out-Null
try {
    Invoke-Native node @('--version')
    Invoke-Native python @('--version')
    if (!(Test-Path .venv/Scripts/python.exe)) { Invoke-Native python @('-m','venv','.venv') }
    Invoke-Native ./.venv/Scripts/python.exe @('-m','pip','install','-r','processing-service/requirements.txt')
    Invoke-Native npm.cmd @('ci','--no-audit')
    if (!$SkipBrowsers) { Invoke-Native npm.cmd @('exec','--','playwright','install','chromium') }
    if (Get-Command docker -ErrorAction SilentlyContinue) {
        Invoke-Native docker @('compose','config','--quiet')
    } else { Write-Warning 'Docker with Compose is required to start PostgreSQL, Redis, and HTTPS services.' }
} finally { Stop-Transcript | Out-Null }
