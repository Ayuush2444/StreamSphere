. "$PSScriptRoot/environment.ps1"
Initialize-LocalEnvironment
Invoke-Native node @('scripts/resilience.mjs')
