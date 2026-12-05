import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { request } from 'playwright';
import { readFile } from 'node:fs/promises';

const compose=(...args)=>execFileSync('docker',['compose',...args],{stdio:'inherit'});
const context=await request.newContext({baseURL:'https://localhost:18443',ignoreHTTPSErrors:true});
const fixture='resilience-local';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function status(path,expected) {
  const response=await context.get('/api/v1'+path);
  assert.equal(response.status(),expected,await response.text());
  return response;
}
async function eventually(operation) {
  for(let attempt=0;attempt<25;attempt++) {
    if(await operation())return;
    await pause(1000);
  }
  assert.fail('Service did not return to expected state');
}
async function login(role) {
  const response=await context.post('/api/v1/auth/login',{data:{email:role+'@streamsphere.test',password:process.env.DEMO_PASSWORD}});
  assert.equal(response.status(),200);
}
try {
  await login('editor');
  const saved=await context.put('/api/v1/admin/catalog/'+fixture,{data:{title:'Resilience test fixture',description:'Synthetic queue recovery media.',
    genre:'Sci-Fi',kind:'Movie',year:2026,art:'rift',published:false,premium:true}});
  assert.equal(saved.status(),200);
  await login('media');
  await status('/categories',200);
  compose('stop','redis');
  let job;
  try {
    await status('/categories',200);
    const bytes=await readFile(new URL('../media-storage/demo.mp4',import.meta.url));
    const upload=await context.post('/api/v1/media/uploads/'+fixture,{multipart:{file:{name:'sample.mp4',mimeType:'video/mp4',buffer:bytes}}});
    assert.equal(upload.status(),202,await upload.text());
    job=(await upload.json()).data;
    if(!job.duplicate) assert.equal(job.status,'queued');
    console.log(JSON.stringify({check:'redis-outage',categories:200,upload:202,persistedState:job.status,reusedFixture:job.duplicate}));
  } finally {compose('up','-d','--wait','redis');}
  await eventually(async()=>{
    const response=await status('/media/jobs',200);
    return (await response.json()).data.some(record=>record.id===job.id&&record.status==='ready');
  });
  console.log(JSON.stringify({check:'redis-recovery',job:job.id,status:'ready'}));
  compose('stop','postgres');
  try {
    const failed=await context.get('/api/v1/catalog');
    assert.ok([502,503].includes(failed.status()),await failed.text());
    console.log(JSON.stringify({check:'database-outage',catalog:failed.status()}));
  } finally {compose('up','-d','--wait','postgres');}
  await eventually(async()=>(await context.get('/api/v1/catalog')).ok());
  console.log(JSON.stringify({check:'database-recovery',catalog:200}));
} finally {await context.dispose();}
