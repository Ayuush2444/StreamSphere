param([switch]$SkipBrowser)
. "$PSScriptRoot/scripts/environment.ps1"
Initialize-LocalEnvironment
if (!$SkipBrowser) {
    $env:CAPTURE_EVIDENCE='1'
    Invoke-Native npm.cmd @('run','test:e2e')
}
Invoke-Native docker @('compose','ps','--format','json') | Set-Content reports/runtime/containers.json
Invoke-Native docker @('compose','logs','--no-color','api','worker','processing') | Set-Content reports/runtime/services.log
