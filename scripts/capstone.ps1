. "$PSScriptRoot/environment.ps1"
Initialize-LocalEnvironment
$env:DATABASE_URL="postgres://streamsphere:$($env:POSTGRES_PASSWORD)@127.0.0.1:55414/streamsphere"
$env:QUIET_LOGS='1'
Invoke-Native node @('--test','--test-name-pattern=capstone','tests/api.test.mjs')
