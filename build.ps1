. "$PSScriptRoot/scripts/environment.ps1"
Invoke-Native npm.cmd @('run','build','--workspace','@streamsphere/web')
Invoke-Native docker @('compose','build')
