. "$PSScriptRoot/environment.ps1"
$ca=Join-Path $ProjectRoot 'config/runtime/caddy-data/caddy/pki/authorities/local/root.crt'
if (!(Test-Path -LiteralPath $ca)) { throw 'Start the local proxy to generate its CA first.' }
$env:NODE_EXTRA_CA_CERTS=$ca
Invoke-Native node @('--input-type=module','-e',@'
const url = 'https://localhost:18443/api/v1/catalog?limit=1';
const response = await fetch(url);
if (!response.ok) throw new Error('HTTPS request returned '+response.status);
const page = await response.json();
console.log(JSON.stringify({certificate:'trusted via project-local CA',url,status:response.status,titlesOnPage:page.data.length}));
'@)
