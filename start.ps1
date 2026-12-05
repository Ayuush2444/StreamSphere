. "$PSScriptRoot/scripts/environment.ps1"
Initialize-LocalEnvironment
Invoke-Native docker @('compose','up','-d','--build','--wait','--wait-timeout','120')
Write-Output 'Website: https://localhost:18443'
Write-Output 'Swagger: https://localhost:18443/api/docs/'
Write-Output 'Monitoring: http://127.0.0.1:9094'
Write-Output 'Development CA: config/runtime/caddy-data/caddy/pki/authorities/local/root.crt'

