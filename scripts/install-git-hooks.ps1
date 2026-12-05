. "$PSScriptRoot/environment.ps1"
Invoke-Native git @('rev-parse','--is-inside-work-tree')
Invoke-Native git @('config','--local','core.hooksPath','.githooks')
