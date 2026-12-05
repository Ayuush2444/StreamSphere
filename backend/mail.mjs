import { mkdir,rename,writeFile,unlink } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { transaction } from './db.mjs';

const root=resolve(process.env.MAIL_ROOT??fileURLToPath(new URL('../logs/mail/',import.meta.url)));
async function spool({notification_id,email,message,created_at}) {
  await mkdir(root,{recursive:true});
  const lineBreak='\r\n';
  const bytes=['From: StreamSphere <notifications@streamsphere.test>','To: '+email,
    'Message-ID: <'+notification_id+'@streamsphere.test>','Date: '+new Date(created_at).toUTCString(),
    'Subject: StreamSphere account update','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit','',message,''].join(lineBreak);
  const final=join(root,notification_id+'.eml');
  const tmp=join(root,notification_id+'.'+randomUUID()+'.tmp');
  try {await writeFile(tmp,bytes,{flag:'wx'});await rename(tmp,final);}
  finally {await unlink(tmp).catch(error=>{if(error.code!=='ENOENT')throw error;});}
}
export async function dispatchMail() {
  await transaction(async q=>{
    const {rows:[row]}=await q(`SELECT e.notification_id,n.message,n.created_at,u.email FROM email_outbox e
      JOIN notifications n ON n.id=e.notification_id JOIN users u ON u.id=n.user_id
      WHERE e.sent_at IS NULL AND e.available_at<=now()
      ORDER BY e.available_at FOR UPDATE OF e SKIP LOCKED LIMIT 1`);
    if(!row)return;
    try {await spool(row);}
    catch(error){
      await q(`UPDATE email_outbox SET attempts=attempts+1,last_error='SPOOL_UNAVAILABLE',
        available_at=now()+interval '30 seconds' WHERE notification_id=$1`,[row.notification_id]);
      console.error(JSON.stringify({event:'email_spool_error',code:error.code}));
      return;
    }
    await q('UPDATE email_outbox SET sent_at=now(),attempts=attempts+1,last_error=NULL WHERE notification_id=$1',[row.notification_id]);
  });
}
