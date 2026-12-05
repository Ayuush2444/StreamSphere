import assert from 'node:assert/strict';
import { readdir,readFile,stat } from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const spec=JSON.parse(await readFile(new URL('documentation/openapi.json',root),'utf8'));
const collection=JSON.parse(await readFile(new URL('documentation/StreamSphere.postman_collection.json',root),'utf8'));
const documented=Object.values(spec.paths).reduce((total,path)=>total+Object.keys(path).length,0);
assert.equal(documented,collection.item.length,'Each documented operation should have a Postman entry');
for(let number=1;number<=15;number++){
  const id=String(number).padStart(2,'0');
  assert.ok((await stat(new URL('assessments/'+id+'/README.md',root))).size>0);
}
const captures=['01/landing-desktop.png','01/landing-mobile.png','01/account.png','04/viewer-studio-denial.png',
  '05/processing-console.png','06/viewing-analytics.png','07/protected-playback.png','08/subscription-support.png',
  '13/swagger.png','14/prometheus-target.png','15/incident-dashboard.png'];
for(const filename of captures){
  const bytes=await readFile(new URL('evidence/'+filename,root));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',filename);
  assert.ok(bytes.length>1000,filename);
}
const evidence=await readdir(new URL('evidence/',root),{recursive:true,withFileTypes:true});
console.log(JSON.stringify({documentedOperations:documented,assessmentGuides:15,verifiedScreenshotFiles:captures.length,
  evidenceFileCount:evidence.filter(item=>item.isFile()).length}));
