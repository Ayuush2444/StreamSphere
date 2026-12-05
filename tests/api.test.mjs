import { after,before,test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { copyFile,readFile,unlink } from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../backend/app.mjs';
import { initialize,pool,query } from '../backend/db.mjs';
import { signature,sign } from '../backend/security.mjs';

const secret=process.env.APP_SECRET ?? 'a-test-only-secret-at-least-thirty-two-characters';
const app=createApp(secret);
const api='/api/v1';
const title='beyond-the-rift';
const password='Synthetic assessment password 14';
const fixtureUsers=[];
const fixtureTitles=[];
const demo=new URL('../media-storage/demo.mp4',import.meta.url);
before(async()=>{await initialize();});
after(async()=>{
  try {
    await query("DELETE FROM incidents WHERE details LIKE '%Automated drill verification%'");
    for (const id of fixtureUsers) {
      await query('DELETE FROM audit_logs WHERE actor_id=$1 OR target=$1::text',[id]);
      await query('DELETE FROM notifications WHERE user_id=$1',[id]);
      await query('DELETE FROM uploads WHERE owner_id=$1',[id]);
      await query('DELETE FROM playback_sessions WHERE user_id=$1',[id]);
      await query('DELETE FROM users WHERE id=$1',[id]);
    }
    for (const id of fixtureTitles) {
      await query('DELETE FROM processing_jobs WHERE asset_id IN (SELECT id FROM media_assets WHERE content_id=$1)',[id]);
      await query('DELETE FROM media_assets WHERE content_id=$1',[id]);
      await query('DELETE FROM content WHERE id=$1',[id]);
    }
    await query("DELETE FROM audit_logs WHERE target LIKE 'qa-%'");
  } finally {await pool.end();}
});
async function account(role='viewer') {
  const agent=request.agent(app);
  const email='qa-'+randomUUID()+'@example.test';
  const response=await agent.post(api+'/auth/register').send({email,password,name:'QA '+role}).expect(201);
  const id=response.body.data.id;
  fixtureUsers.push(id);
  if(role!=='viewer') await query('UPDATE user_roles SET role=$2 WHERE user_id=$1',[id,role]);
  return {agent,id,email,cookies:response.headers['set-cookie']};
}
async function subscribe(agent, planId='essential') {
  return agent.post(api+'/subscription').set('Idempotency-Key',randomUUID()).send({planId}).expect(200);
}
function play(agent,contentId=title,deviceId=randomUUID()) {
  return agent.post(api+'/playback').send({contentId,deviceId});
}
async function redeem(agent,ticket,status=200) {
  return agent.post(api+'/playback/redeem').send({ticket}).expect(status);
}
async function makeTitle(ready=false, published=true) {
  const id='qa-'+randomUUID();
  fixtureTitles.push(id);
  await query(`INSERT INTO content(id,title,description,genre,kind,year,art,published,premium)
    VALUES($1,'QA fixture','Synthetic test fixture','Sci-Fi','Movie',2026,'rift',$2,true)`,[id,published]);
  if(ready) await query("INSERT INTO media_assets(content_id,storage_key,state) VALUES($1,$2,'ready')",[id,id+'.mp4']);
  return id;
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitJob(agent,id,status) {
  for(let attempt=0;attempt<45;attempt++) {
    const {body:{data}}=await agent.get(api+'/media/jobs').expect(200);
    const job=data.find(row=>row.id===id);
    if(job?.status===status) return job;
    if(job?.status==='failed'&&status!=='failed') throw Error(job.error);
    await wait(1000);
  }
  assert.fail('Job did not reach '+status+' before timeout');
}

test('catalog pagination, validation, hidden content, and server-side role permissions',async()=>{
  const viewer=await account();
  const editor=await account('editor');
  const admin=await account('admin');
  const id=await makeTitle(false,false);
  await request(app).get(api+'/catalog?limit=0').expect(400);
  const response=await request(app).get(api+'/catalog?genre=Sci-Fi&limit=1').expect(200);
  assert.equal(response.body.data.length,1);
  assert.match(response.headers['x-request-id'],/^[0-9a-f-]{36}$/);
  await request(app).get(api+'/catalog/'+id).expect(404);
  await request(app).get(api+'/admin/catalog').expect(401);
  await viewer.agent.get(api+'/admin/catalog').expect(403);
  await viewer.agent.get(api+'/admin/roles').expect(403);
  const roles=await admin.agent.get(api+'/admin/roles').expect(200);
  assert.ok(roles.body.data.find(value=>value.key==='media').permissions.includes('media:write'));
  await editor.agent.get(api+'/admin/catalog').expect(200);
  await editor.agent.put(api+'/admin/catalog/'+id).send({title:'A public test title',description:'Synthetic',
    genre:'Sci-Fi',kind:'Movie',year:2026,art:'rift',published:true,premium:true}).expect(200);
  await request(app).get(api+'/catalog/'+id).expect(200);
});

test('refresh rotation invalidates the predecessor and revokes a replayed family',async()=>{
  const {cookies}=await account();
  const refresh=cookies.find(cookie=>cookie.startsWith('ss_refresh=')).split(';')[0];
  const rotated=await request(app).post(api+'/auth/refresh').set('Cookie',refresh).expect(200);
  await request(app).post(api+'/auth/refresh').set('Cookie',refresh).expect(401);
  const rotatedAccess=rotated.headers['set-cookie'].find(cookie=>cookie.startsWith('ss_access=')).split(';')[0];
  await request(app).get(api+'/me').set('Cookie',rotatedAccess).expect(401);
  await request(app).post(api+'/auth/login').send({email:'nobody@example.test',password}).expect(401);
});

test('capstone: an expired subscriber cannot redeem a prior ticket or read a prior stream',async()=>{
  const {agent,id}=await account();
  const support=await account('support');
  await play(agent).expect(403);
  assert.deepEqual((await agent.get(api+'/entitlements').expect(200)).body.data.capabilities,[]);
  await subscribe(agent,'studio');
  assert.deepEqual((await agent.get(api+'/entitlements').expect(200)).body.data.capabilities,['premium']);
  const earlier=(await play(agent).expect(201)).body.data;
  const stream=(await redeem(agent,earlier.ticket)).body.data.streamPath;
  const range=await agent.get(stream).set('Range','bytes=0-63').expect(206);
  assert.match(range.headers['content-range'],/^bytes 0-63\//);
  assert.equal(range.headers['cache-control'],'private, no-store');
  await redeem(agent,earlier.ticket,403);
  const unused=(await play(agent).expect(201)).body.data.ticket;
  await agent.get(stream).set('Range','bytes=0-63').expect(206);
  await support.agent.patch(api+'/support/subscriptions/'+id).send({status:'expired'}).expect(204);
  assert.deepEqual((await agent.get(api+'/entitlements').expect(200)).body.data.capabilities,[]);
  const failed=await redeem(agent,unused,403);
  assert.equal(failed.body.error.code,'ENTITLEMENT_REQUIRED');
  const deniedStream=await agent.get(stream).set('Range','bytes=0-63').expect(403);
  assert.equal(deniedStream.body.error.code,'ENTITLEMENT_REQUIRED');
  await play(agent).expect(403);
  await subscribe(agent);
  const renewed=(await play(agent).expect(201)).body.data;
  const recovered=(await redeem(agent,renewed.ticket)).body.data.streamPath;
  await agent.get(recovered).set('Range','bytes=0-63').expect(206);
  console.log(JSON.stringify({scenario:'entitlement-mismatch',activeRange:206,afterExpiry:403,ticketAfterExpiry:403,afterRenewal:206}));
});

test('concurrent device limit, expired ticket, session expiry, and revocation',async()=>{
  const {agent,id}=await account();
  await subscribe(agent);
  const outcomes=await Promise.all([play(agent),play(agent)]);
  assert.deepEqual(outcomes.map(x=>x.status).sort(),[201,409]);
  const issued=outcomes.find(x=>x.status===201).body.data;
  const decoded=JSON.parse(Buffer.from(issued.ticket.split('.')[0],'base64url'));
  const expired=sign({sid:issued.sessionId,tid:decoded.tid,sub:id},'playback-ticket',secret,-1);
  const invalid=await redeem(agent,expired,403);
  assert.equal(invalid.body.error.code,'INVALID_TICKET');
  const {body:{data:{streamPath}}}=await redeem(agent,issued.ticket);
  await query("UPDATE playback_sessions SET expires_at=now()-interval '1 second' WHERE id=$1",[issued.sessionId]);
  await agent.get(streamPath).set('Range','bytes=0-63').expect(403);
  const newer=(await play(agent).expect(201)).body.data;
  const recovered=(await redeem(agent,newer.ticket)).body.data.streamPath;
  await agent.get(recovered).set('Range','bytes=0-63').expect(206);
  await agent.delete(api+'/playback/'+newer.sessionId).expect(204);
  await agent.get(recovered).set('Range','bytes=0-63').expect(403);
  console.log(JSON.stringify({scenario:'playback-interruption',expiredRange:403,recoveredRange:206,revokedRange:403}));
});

test('watch progress is synchronized and duplicate progress events are ignored',async()=>{
  const {agent,id}=await account();
  await subscribe(agent);
  const body=(await play(agent).expect(201)).body.data;
  const eventId=randomUUID();
  const path=api+'/playback/'+body.sessionId+'/progress';
  await agent.patch(path).send({eventId,seconds:4,duration:12}).expect(204);
  await agent.patch(path).send({eventId,seconds:10,duration:12}).expect(204);
  await agent.patch(path).send({eventId:randomUUID(),seconds:15,duration:12}).expect(400);
  const result=await agent.get(api+'/library').expect(200);
  assert.equal(result.body.data.progress[0].seconds,4);
  assert.equal((await query('SELECT count(*)::int n FROM watch_history WHERE user_id=$1',[id])).rows[0].n,1);
});
test('playlists are scoped to their owner',async()=>{
  const owner=await account();
  const other=await account();
  const list=(await owner.agent.post(api+'/playlists').send({name:'QA playlist'}).expect(201)).body.data.id;
  const item=api+'/playlists/'+list+'/items/'+title;
  await other.agent.put(item).expect(404);
  await owner.agent.put(item).expect(204);
  await other.agent.delete(item).expect(204);
  const library=await owner.agent.get(api+'/library').expect(200);
  assert.equal(library.body.data.playlists.find(p=>p.id===list).items[0].id,title);
});
test('signed payment notifications are idempotent and reject bad signatures',async()=>{
  const {id,agent}=await account();
  const event={id:randomUUID(),userId:id,planId:'studio'};
  const raw=JSON.stringify(event);
  const endpoint=api+'/integrations/payment/webhook';
  const at=String(Date.now());
  await request(app).post(endpoint).set('X-Webhook-Time',at).set('X-Webhook-Signature','bad').send(event).expect(401);
  const deliver=()=>request(app).post(endpoint).set('Content-Type','application/json').set('X-Webhook-Time',at)
    .set('X-Webhook-Signature',signature(at+'.'+raw,secret)).send(raw).expect(200);
  const results=await Promise.all([deliver(),deliver()]);
  assert.deepEqual(results.map(result=>result.body.data.result).sort(),['applied','duplicate']);
  const notifications=await agent.get(api+'/notifications').expect(200);
  assert.equal(notifications.body.data.length,1);
  const notification=notifications.body.data[0].id;
  const mail=new URL('../logs/mail/'+notification+'.eml',import.meta.url);
  if (process.env.PROCESSING_URL) {
    let message;
    for(let attempt=0;attempt<20&&!message;attempt++){
      message=await readFile(mail,'utf8').catch(()=>null);
      if(!message)await wait(700);
    }
    assert.match(message??'',/Your sandbox subscription is active for 30 days/);
    assert.match(message??'',new RegExp('Message-ID: <'+notification+'@streamsphere.test>'));
  }
  await query('DELETE FROM webhook_events WHERE id=$1',[event.id]);
});
test('failed upload and duplicate media jobs are handled by the real queue and processor',async()=>{
  const id=await makeTitle();
  const viewer=await account();
  const media=await account('media');
  const path=api+'/media/uploads/'+id;
  await viewer.agent.post(path).attach('file',Buffer.from('invalid'), 'invalid.mp4').expect(403);
  await media.agent.post(path).attach('file',Buffer.from('invalid'), 'invalid.mp4').expect(422);
  const rejected=await media.agent.post(path).attach('file',Buffer.from('0000ftyp0000'), 'invalid.mp4').expect(202);
  const failed=await waitJob(media.agent,rejected.body.data.id,'failed');
  assert.equal(failed.error,'MEDIA_REJECTED');
  await media.agent.post(api+'/media/jobs/'+failed.id+'/retry').expect(204);
  assert.equal((await waitJob(media.agent,failed.id,'failed')).attempts,1);
  const bytes=await readFile(demo);
  const deliveries=await Promise.all([1,2].map(()=>media.agent.post(path).attach('file',bytes,'sample.mp4').expect(202)));
  assert.equal(deliveries[0].body.data.id,deliveries[1].body.data.id);
  assert.deepEqual(deliveries.map(result=>result.body.data.duplicate).sort(),[false,true]);
  const completed=await waitJob(media.agent,deliveries[0].body.data.id,'ready');
  const assets=await media.agent.get(api+'/media/assets').expect(200);
  const asset=assets.body.data.find(value=>value.id===completed.asset_id);
  assert.equal(asset.metadata.mode,'ffmpeg');
  assert.ok(asset.metadata.duration>0);
  await request(app).get(api+'/media/assets/'+asset.id+'/thumbnail').expect(200);
  console.log(JSON.stringify({scenario:'failed-transcoding',rejected:'MEDIA_REJECTED',retried:1,replacement:'ready',duplicateJobId:completed.id}));
});
test('storage outage returns a controlled error without leaking the object path',async()=>{
  const {agent}=await account();
  const id=await makeTitle(true);
  await subscribe(agent);
  const record=(await play(agent,id).expect(201)).body.data;
  const {body:{data:{streamPath}}}=await redeem(agent,record.ticket);
  const unavailable=await agent.get(streamPath).set('Range','bytes=0-20').expect(503);
  assert.equal(unavailable.body.error.code,'STORAGE_UNAVAILABLE');
  assert.ok(!JSON.stringify(unavailable.body).includes(id+'.mp4'));
  const restored=new URL('../media-storage/'+id+'.mp4',import.meta.url);
  try {
    await copyFile(demo,restored);
    await agent.get(streamPath).set('Range','bytes=0-20').expect(206);
  } finally {await unlink(restored).catch(error=>{if(error.code!=='ENOENT')throw error;});}
  console.log(JSON.stringify({scenario:'storage-outage',status:503,code:'STORAGE_UNAVAILABLE',afterRestore:206}));
});
test('high recommendation latency uses popularity fallback and leaves a diagnostic strategy',async()=>{
  const {agent}=await account();
  const original=process.env.PROCESSING_URL;
  const slow=createServer((_req,res)=>{const timer=setTimeout(()=>res.end('{}'),5000);res.once('close',()=>clearTimeout(timer));});
  await new Promise(resolve=>slow.listen(0,'127.0.0.1',resolve));
  process.env.PROCESSING_URL='http://127.0.0.1:'+slow.address().port;
  try {
    const response=await agent.get(api+'/recommendations').expect(200);
    assert.equal(response.body.meta.strategy,'popularity-fallback');
    assert.ok(response.body.data.some(item=>item.id===title));
    console.log(JSON.stringify({scenario:'high-latency',strategy:response.body.meta.strategy}));
  } finally {process.env.PROCESSING_URL=original;slow.closeAllConnections();await new Promise(resolve=>slow.close(resolve));}
  if(original) {
    const recovered=await agent.get(api+'/recommendations').expect(200);
    assert.equal(recovered.body.meta.strategy,'popularity');
    console.log(JSON.stringify({scenario:'high-latency-recovery',strategy:recovered.body.meta.strategy}));
  }
});
test('admin can record and resolve a drill; viewers cannot open the dashboard',async()=>{
  const admin=await account('admin');
  const viewer=await account();
  await viewer.agent.get(api+'/admin/incidents').expect(403);
  const result=await admin.agent.post(api+'/admin/incidents').send({scenario:'entitlement-mismatch'}).expect(201);
  await admin.agent.patch(api+'/admin/incidents/'+result.body.data.id).send({notes:'Automated drill verification'}).expect(204);
  const listing=await admin.agent.get(api+'/admin/incidents').expect(200);
  assert.equal(listing.body.data.incidents.find(item=>item.id===result.body.data.id).state,'resolved');
});
