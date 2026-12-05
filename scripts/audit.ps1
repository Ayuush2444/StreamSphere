. "$PSScriptRoot/environment.ps1"
New-Item -ItemType Directory -Force -Path reports/runtime | Out-Null
$failure=$false
npm.cmd audit --json | Set-Content -Path reports/runtime/npm-audit.json
if ($LASTEXITCODE) { $failure=$true }
Invoke-Native ./.venv/Scripts/python.exe @('-m','pip','install','--target','.tools/audit-python','pip-audit')
$env:PYTHONPATH=Join-Path $ProjectRoot '.tools/audit-python'
& ./.venv/Scripts/python.exe -m pip_audit --path .venv/Lib/site-packages -f json -o reports/runtime/pip-audit.json
if ($LASTEXITCODE -or $failure) { throw 'Review the advisory JSON reports under reports/runtime.' }
