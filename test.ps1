param([switch]$Full)
. "$PSScriptRoot/scripts/environment.ps1"
Initialize-LocalEnvironment
Start-Transcript -Path reports/runtime/tests.log -Force | Out-Null
try {
    Invoke-Native npm.cmd @('run','test:core')
    Invoke-Native npm.cmd @('run','test','--workspace','@streamsphere/web')
    Invoke-Native ./.venv/Scripts/python.exe @('-m','pytest','-s','processing-service','--cov=app','--cov-report=term-missing')
    if ($Full) {
        $env:DATABASE_URL="postgres://streamsphere:$($env:POSTGRES_PASSWORD)@127.0.0.1:55414/streamsphere"
        $env:PROCESSING_URL='http://127.0.0.1:8044'
        $env:QUIET_LOGS='1'
        Invoke-Native node @('--test','--experimental-test-coverage','--test-coverage-include=backend/*.mjs','tests/api.test.mjs')
        Invoke-Native npm.cmd @('run','test:e2e')
    }
} finally { Stop-Transcript | Out-Null }
