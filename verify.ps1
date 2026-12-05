. "$PSScriptRoot/scripts/environment.ps1"
Initialize-LocalEnvironment
Invoke-Native docker @('compose','config','--quiet')
& "$PSScriptRoot/test.ps1" -Full
& "$PSScriptRoot/capture-evidence.ps1"
