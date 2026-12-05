import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { z } from 'zod';
import { query, transaction, pool } from './db.mjs';
import { dispatchMail } from './mail.mjs';

const connection = new Redis(process.env.REDIS_URL,{maxRetriesPerRequest:null});
const queue = new Queue('media',{connection});
const endpoint = new URL('/process',process.env.PROCESSING_URL);
const resultSchema = z.object({rendition:z.string(),thumbnail:z.string().nullable(),duration:z.number().positive().nullable(),
  width:z.number().int().positive().nullable(),height:z.number().int().positive().nullable(),mode:z.enum(['ffmpeg','passthrough'])});

const worker = new Worker('media',async ({data:{id}}) => {
  const {rows:[job]} = await query(`UPDATE processing_jobs j SET status='processing',attempts=attempts+1,updated_at=now()
    FROM media_assets a WHERE j.id=$1 AND j.asset_id=a.id AND (j.status='queued' OR
    (j.status='processing' AND j.updated_at<now()-interval '3 minutes'))
    RETURNING j.asset_id,j.attempts,a.metadata->>'source' source`,[id]);
  if (!job) return;
  try {
    const response = await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json','x-service-key':process.env.APP_SECRET},
      body:JSON.stringify({job_id:id,source:job.source}),signal:AbortSignal.timeout(120_000)});
    if (!response.ok) throw new Error(response.status===422?'MEDIA_REJECTED':'PROCESSOR_UNAVAILABLE');
    const result = resultSchema.parse(await response.json());
    await transaction(async q => {
      await q("UPDATE processing_jobs SET status='ready',error=NULL,updated_at=now() WHERE id=$1",[id]);
      await q("UPDATE media_assets SET state='ready',storage_key=$2,metadata=metadata||$3::jsonb WHERE id=$1",[job.asset_id,result.rendition,JSON.stringify(result)]);
      await q("INSERT INTO media_renditions VALUES($1,'standard',$2) ON CONFLICT(asset_id,profile) DO UPDATE SET storage_key=excluded.storage_key",
        [job.asset_id,result.rendition]);
    });
    console.log(JSON.stringify({event:'media_ready',jobId:id}));
  } catch (error) {
    const rejected = error.message==='MEDIA_REJECTED';
    const failed = rejected || job.attempts>=3;
    const code = rejected?'MEDIA_REJECTED':'PROCESSOR_UNAVAILABLE';
    await transaction(async q => {
      await q('UPDATE processing_jobs SET status=$2,error=$3,updated_at=now() WHERE id=$1',[id,failed?'failed':'queued',code]);
      if (failed) await q("UPDATE media_assets SET state='failed' WHERE id=$1",[job.asset_id]);
    });
    console.error(JSON.stringify({event:'media_error',jobId:id,code,attempt:job.attempts,failed}));
  }
},{connection,concurrency:1});
worker.on('error',error=>console.error(JSON.stringify({event:'queue_error',code:error.code})));
queue.on('error',error=>console.error(JSON.stringify({event:'queue_error',code:error.code})));
let dispatching = false;
async function dispatch() {
  if (dispatching || connection.status!=='ready') return;
  dispatching=true;
  try {
    const {rows} = await query(`SELECT id FROM processing_jobs WHERE
      (status='queued' AND (attempts=0 OR updated_at<now()-(attempts*interval '5 seconds')))
      OR (status='processing' AND updated_at<now()-interval '3 minutes') ORDER BY updated_at LIMIT 50`);
    for (const {id} of rows) await queue.add('process',{id},{jobId:id,removeOnComplete:true,removeOnFail:true});
  } catch(error) {
    console.error(JSON.stringify({event:'dispatch_error',code:error.code}));
  } finally {dispatching=false;}
}
const timer=setInterval(dispatch,2000);
let mailing=false;
const mailTimer=setInterval(async()=>{
  if(mailing)return;
  mailing=true;
  try{await dispatchMail();}
  catch(error){console.error(JSON.stringify({event:'mail_dispatch_error',code:error.code}));}
  finally{mailing=false;}
},2000);
async function stop() {
  clearInterval(timer);
  clearInterval(mailTimer);
  await worker.close();
  await queue.close();
  connection.disconnect();
  await pool.end();
}
process.once('SIGTERM',stop);
process.once('SIGINT',stop);
