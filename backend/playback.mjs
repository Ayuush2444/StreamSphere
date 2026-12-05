import { Router } from 'express';
import { z } from 'zod';
import { locate } from './storage.mjs';
import { stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { transaction, query } from './db.mjs';
import { playbackDecision, sign, verify } from './security.mjs';
import { ApiError, requireValue } from './errors.mjs';

const device = z.uuid();
const cookie = {httpOnly:true, secure:process.env.SECURE_COOKIES==='1', sameSite:'strict'};
const sessionTtl = 30 * 60_000;
const ticketTtl = 45_000;

async function entitlement(q, user, content) {
  const {rows:[row]} = await q(`SELECT c.id,c.published,c.premium,a.id AS asset,a.storage_key,
    a.id IS NOT NULL AS ready,s.status,s.expires_at AS "expiresAt",COALESCE(p.device_limit,1) AS limit,
    EXISTS(SELECT 1 FROM entitlements e WHERE e.plan_id=s.plan_id AND e.capability='premium') AS entitled
    FROM content c LEFT JOIN LATERAL (SELECT * FROM media_assets WHERE content_id=c.id AND state='ready'
    ORDER BY (storage_key='demo.mp4'),id DESC LIMIT 1) a ON true
    LEFT JOIN subscriptions s ON s.user_id=$1 LEFT JOIN plans p ON p.id=s.plan_id WHERE c.id=$2`,[user,content]);
  requireValue(row,404,'CONTENT_NOT_FOUND');
  const denial = playbackDecision(row);
  if (denial) throw new ApiError(denial==='MEDIA_UNAVAILABLE'?404:403,denial);
  return row;
}

async function current(q, id, user) {
  const {rows:[row]} = await q(`SELECT ps.*,a.content_id,a.storage_key,a.state FROM playback_sessions ps
    JOIN media_assets a ON ps.asset_id=a.id WHERE ps.id=$1 AND ps.user_id=$2 AND ps.revoked_at IS NULL AND ps.expires_at>now()`,[id,user]);
  requireValue(row,403,'SESSION_INACTIVE');
  await entitlement(q,user,row.content_id);
  requireValue(row.state==='ready',404,'MEDIA_UNAVAILABLE');
  return row;
}

export function playbackRoutes(auth, secret) {
  const routes = Router();
  routes.post('/playback',auth,async (req,res) => {
    const input = z.object({contentId:z.string().max(80),deviceId:device}).parse(req.body);
    const user = req.user.id;
    const data = await transaction(async q => {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
      const media = await entitlement(q,user,input.contentId);
      const {rows:[count]} = await q(`SELECT count(DISTINCT device_id)::int count FROM playback_sessions WHERE user_id=$1
        AND device_id<>$2 AND revoked_at IS NULL AND expires_at>now()`,[user,input.deviceId]);
      requireValue(count.count < media.limit,409,'DEVICE_LIMIT');
      await q(`INSERT INTO devices(user_id,id) VALUES($1,$2)
        ON CONFLICT(user_id,id) DO UPDATE SET seen_at=now()`,[user,input.deviceId]);
      await q('UPDATE playback_sessions SET revoked_at=now() WHERE user_id=$1 AND device_id=$2 AND revoked_at IS NULL',[user,input.deviceId]);
      const sid = randomUUID();
      const tid = randomUUID();
      await q('INSERT INTO playback_sessions(id,user_id,device_id,asset_id,expires_at) VALUES($1,$2,$3,$4,$5)',
        [sid,user,input.deviceId,media.asset,new Date(Date.now()+sessionTtl)]);
      await q('INSERT INTO playback_tokens(id,session_id,expires_at) VALUES($1,$2,$3)',[tid,sid,new Date(Date.now()+ticketTtl)]);
      return {sessionId:sid,ticket:sign({sid,tid,sub:user},'playback-ticket',secret,ticketTtl)};
    });
    res.status(201).json({data});
  });
  routes.post('/playback/redeem',auth,async (req,res) => {
    const {ticket} = z.object({ticket:z.string().max(2048)}).parse(req.body);
    const claims = verify(ticket,'playback-ticket',secret);
    requireValue(claims?.sub===req.user.id,403,'INVALID_TICKET');
    const {sid,tid} = claims;
    const session = await transaction(async q => {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
      const live = await current(q,sid,req.user.id);
      const update = await q(`UPDATE playback_tokens SET consumed_at=now() WHERE id=$1 AND session_id=$2
        AND consumed_at IS NULL AND expires_at>now()`,[tid,sid]);
      requireValue(update.rowCount,403,'TICKET_USED_OR_EXPIRED');
      return live;
    });
    const streamPath = '/api/v1/playback/'+sid+'/stream';
    res.cookie('ss_play',sign({sid,sub:req.user.id,device:session.device_id},'playback-stream',secret,sessionTtl),
      {...cookie,path:streamPath,maxAge:sessionTtl});
    res.json({data:{streamPath}});
  });
  routes.get('/playback/:id/stream',auth,async (req,res,next) => {
    const id = z.uuid().parse(req.params.id);
    const grant = verify(req.cookies.ss_play,'playback-stream',secret);
    requireValue(grant?.sid===id && grant.sub===req.user.id,403,'STREAM_GRANT_REQUIRED');
    const session = await current(query,id,req.user.id);
    requireValue(grant.device===session.device_id,403,'DEVICE_MISMATCH');
    const filename = locate(session.storage_key);
    await stat(filename).catch(() => {throw new ApiError(503,'STORAGE_UNAVAILABLE');});
    res.set('Cache-Control','private, no-store');
    res.type('video/mp4');
    let checking = false;
    const recheck = setInterval(async () => {
      if (checking) return;
      checking = true;
      try { await current(query,id,req.user.id); } catch { res.destroy(); } finally { checking=false; }
    },1000);
    res.once('close',() => clearInterval(recheck));
    res.sendFile(filename,{cacheControl:false},error => {
      clearInterval(recheck);
      if (error && !res.destroyed) next(error);
    });
  });
  routes.patch('/playback/:id/progress',auth,async (req,res) => {
    const id = z.uuid().parse(req.params.id);
    const input = z.object({eventId:z.uuid(),seconds:z.number().min(0),duration:z.number().positive().max(86400)})
      .refine(value => value.seconds<=value.duration).parse(req.body);
    await transaction(async q => {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
      const session = await current(q,id,req.user.id);
      const args = [req.user.id,input.eventId,session.content_id,input.seconds];
      const inserted = await q('INSERT INTO watch_history(user_id,event_id,content_id,seconds) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',args);
      if (inserted.rowCount) await q(`INSERT INTO watch_progress(user_id,content_id,seconds,duration) VALUES($1,$2,$3,$4)
        ON CONFLICT(user_id,content_id) DO UPDATE SET seconds=excluded.seconds,duration=excluded.duration,updated_at=now()`,
      [req.user.id,session.content_id,input.seconds,input.duration]);
    });
    res.sendStatus(204);
  });
  routes.delete('/playback/:id',auth,async (req,res) => {
    await query('UPDATE playback_sessions SET revoked_at=now() WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL',
      [z.uuid().parse(req.params.id),req.user.id]);
    res.sendStatus(204);
  });
  return routes;
}
