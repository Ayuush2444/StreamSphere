param([Parameter(Mandatory=$true)][string]$Backup)
. "$PSScriptRoot/environment.ps1"
$source=(Resolve-Path -LiteralPath $Backup).Path
$validation='restore_'+[Guid]::NewGuid().ToString('N')
$remote="/tmp/$validation.dump"
Invoke-Native docker @('compose','cp',$source,"postgres:$remote")
Invoke-Native docker @('compose','exec','-T','postgres','createdb','-U','streamsphere',$validation)
try {
    Invoke-Native docker @('compose','exec','-T','postgres','pg_restore','--exit-on-error','-U','streamsphere','-d',$validation,$remote)
    Invoke-Native docker @('compose','exec','-T','postgres','psql','-v','ON_ERROR_STOP=1','-U','streamsphere','-d',$validation,'-c','SELECT (SELECT count(*) FROM content) AS titles,(SELECT max(version) FROM schema_migrations) AS schema_version')
} finally {
    Invoke-Native docker @('compose','exec','-T','postgres','dropdb','-U','streamsphere',$validation)
    Invoke-Native docker @('compose','exec','-T','postgres','rm','-f',$remote)
}
