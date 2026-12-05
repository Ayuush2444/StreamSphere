. "$PSScriptRoot/scripts/environment.ps1"
Initialize-LocalEnvironment
Invoke-Native docker @('compose','config','--quiet')
$env:CAPTURE_EVIDENCE='1'
& "$PSScriptRoot/test.ps1" -Full
& "$PSScriptRoot/capture-evidence.ps1" -SkipBrowser
& "$PSScriptRoot/scripts/check-https.ps1"
Invoke-Native node @('scripts/verify-evidence.mjs')
