. "$PSScriptRoot/environment.ps1"
Initialize-LocalEnvironment
$stamp=Get-Date -Format 'yyyyMMdd-HHmmss'
$backup="streamsphere-$stamp.dump"
Invoke-Native docker @('compose','exec','-T','postgres','pg_dump','-U','streamsphere','-Fc','-f',"/tmp/$backup",'streamsphere')
try {
    Invoke-Native docker @('compose','exec','-T','postgres','pg_restore','--list',"/tmp/$backup") | Out-Null
    Invoke-Native docker @('compose','cp',"postgres:/tmp/$backup","./reports/runtime/$backup")
    Get-FileHash -Algorithm SHA256 -LiteralPath "reports/runtime/$backup" | Format-List
} finally { Invoke-Native docker @('compose','exec','-T','postgres','rm','-f',"/tmp/$backup") }
