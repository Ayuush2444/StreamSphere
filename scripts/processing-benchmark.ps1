. "$PSScriptRoot/environment.ps1"
Initialize-LocalEnvironment
Invoke-Native node @('scripts/processing-benchmark.mjs')
