import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { readFile,writeFile,mkdir,copyFile,unlink } from 'node:fs/promises';
import { digest } from '../backend/security.mjs';
import assert from 'node:assert/strict';

const media=new URL('../media-storage/',import.meta.url);
const evidence=new URL('../evidence/05/',import.meta.url);
await mkdir(evidence,{recursive:true});
const original=await readFile(new URL('demo.mp4',media));
const key=digest(original)+'.source.mp4';
await writeFile(new URL(key,media),original);
for(let run=1;run<=3;run++){
  const id=randomUUID();
  const start=performance.now();
  const response=await fetch('http://127.0.0.1:8044/process',{
    method:'POST',headers:{'content-type':'application/json','x-service-key':process.env.APP_SECRET},
    body:JSON.stringify({job_id:id,source:key}),signal:AbortSignal.timeout(120_000)
  });
  assert.equal(response.status,200,await response.clone().text());
  const result=await response.json();
  assert.equal(result.mode,'ffmpeg');
  assert.equal(result.duration,12);
  assert.equal(result.width,960);
  assert.equal(result.height,540);
  assert.ok(result.thumbnail);
  if(run===1){
    await copyFile(new URL(result.thumbnail,media),new URL('generated-thumbnail.jpg',evidence));
    await writeFile(new URL('sample-output.json',evidence),JSON.stringify(result,null,2));
  }
  await Promise.all([unlink(new URL(result.rendition,media)),unlink(new URL(result.thumbnail,media))]);
  console.log(JSON.stringify({run,duration:result.duration,width:result.width,height:result.height,elapsedMs:Math.round(performance.now()-start)}));
}
