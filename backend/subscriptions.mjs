import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { query, transaction } from './db.mjs';
import { digest, signature, equal } from './security.mjs';
import { requireValue } from './errors.mjs';

const event = z.object({id:z.uuid(),userId:z.uuid(),planId:z.string().max(50)});
async function payment(q, input) {
  const hash = digest(JSON.stringify(input));
  const inserted = await q('INSERT INTO webhook_events(id,digest) VALUES($1,$2) ON CONFLICT DO NOTHING',[input.id,hash]);
  if (!inserted.rowCount) {
    const {rows:[previous]} = await q('SELECT digest FROM webhook_events WHERE id=$1',[input.id]);
    requireValue(previous.digest===hash,409,'IDEMPOTENCY_CONFLICT');
    return 'duplicate';
  }
  requireValue((await q('SELECT 1 FROM users WHERE id=$1 FOR UPDATE',[input.userId])).rowCount,404,'USER_NOT_FOUND');
  requireValue((await q('SELECT 1 FROM plans WHERE id=$1',[input.planId])).rowCount,404,'PLAN_NOT_FOUND');
  await q(`INSERT INTO subscriptions VALUES($1,$2,'active',now()+interval '30 days') ON CONFLICT(user_id)
    DO UPDATE SET plan_id=excluded.plan_id,status='active',expires_at=excluded.expires_at`,[input.userId,input.planId]);
  await q("UPDATE playback_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL",[input.userId]);
  await q("INSERT INTO notifications(user_id,message) VALUES($1,'Your sandbox subscription is active for 30 days.')",[input.userId]);
  return 'applied';
}

export function subscriptionRoutes(auth,permit,secret) {
  const router = Router();
  router.get('/plans',async(req,res) => res.json({data:(await query('SELECT * FROM plans ORDER BY cents')).rows}));
  router.get('/subscription',auth,async(req,res) =>
    res.json({data:(await query('SELECT plan_id,status,expires_at FROM subscriptions WHERE user_id=$1',[req.user.id])).rows[0] ?? null}));
  router.get('/entitlements',auth,async(req,res)=>{
    const {rows:[row]}=await query(`SELECT s.plan_id,s.expires_at,p.device_limit,
      ARRAY(SELECT e.capability FROM entitlements e WHERE e.plan_id=s.plan_id ORDER BY e.capability) capabilities
      FROM subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.expires_at>now()`,[req.user.id]);
    res.json({data:row??{plan_id:null,expires_at:null,device_limit:1,capabilities:[]}});
  });
  router.post('/subscription',auth,async(req,res) => {
    const input = event.parse({...req.body,id:req.get('Idempotency-Key'),userId:req.user.id});
    res.json({data:{result:await transaction(q=>payment(q,input))}});
  });
  router.delete('/subscription',auth,async(req,res) => {
    await transaction(async q => {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
      const changed = await q("UPDATE subscriptions SET status='cancelled',expires_at=now() WHERE user_id=$1 AND status<>'cancelled'",[req.user.id]);
      if (changed.rowCount) await q("INSERT INTO notifications(user_id,message) VALUES($1,'Your sandbox subscription was cancelled.')",[req.user.id]);
    });
    res.sendStatus(204);
  });
  router.post('/integrations/payment/webhook',async(req,res) => {
    const timestamp = req.get('X-Webhook-Time') ?? '';
    const received = req.get('X-Webhook-Signature') ?? '';
    requireValue(/^\d{13}$/.test(timestamp) && Math.abs(Date.now()-Number(timestamp))<300_000 && req.rawBody &&
      equal(signature(timestamp+'.'+req.rawBody.toString('utf8'),secret),received),401,'INVALID_WEBHOOK_SIGNATURE');
    const input = event.parse(req.body);
    res.json({data:{result:await transaction(q=>payment(q,input))}});
  });
  router.get('/support/subscriptions',auth,permit('subscription:write'),async(req,res) =>
    res.json({data:(await query('SELECT s.*,u.email FROM subscriptions s JOIN users u ON u.id=s.user_id ORDER BY u.email LIMIT 100')).rows}));
  router.patch('/support/subscriptions/:id',auth,permit('subscription:write'),async(req,res) => {
    const id = z.uuid().parse(req.params.id);
    const {status} = z.object({status:z.enum(['expired','cancelled'])}).parse(req.body);
    await transaction(async q => {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[id]);
      requireValue((await q('UPDATE subscriptions SET status=$2,expires_at=now() WHERE user_id=$1',[id,status])).rowCount,404,'SUBSCRIPTION_NOT_FOUND');
      await q('INSERT INTO audit_logs(actor_id,action,target) VALUES($1,$2,$3)',[req.user.id,'subscription.'+status,id]);
      await q('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[id,'Your sandbox subscription is '+status+'.']);
    });
    res.sendStatus(204);
  });
  router.get('/admin/users',auth,permit('users:write'),async(req,res) =>
    res.json({data:(await query(`SELECT u.id,email,name,ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) roles
       FROM users u ORDER BY email LIMIT 100`)).rows}));
  router.get('/admin/roles',auth,permit('users:write'),async(req,res)=>
    res.json({data:(await query(`SELECT r.key,ARRAY(SELECT permission FROM role_permissions rp
      WHERE rp.role=r.key ORDER BY permission) permissions FROM roles r ORDER BY r.key`)).rows}));
  router.put('/admin/users/:id/role',auth,permit('users:write'),async(req,res) => {
    const id = z.uuid().parse(req.params.id);
    const {role} = z.object({role:z.enum(['viewer','editor','media','support','admin'])}).parse(req.body);
    requireValue(id!==req.user.id,409,'SELF_ROLE_CHANGE');
    await transaction(async q => {
      requireValue((await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[id])).rowCount,404,'USER_NOT_FOUND');
      await q('DELETE FROM user_roles WHERE user_id=$1',[id]);
      await q('INSERT INTO user_roles VALUES($1,$2)',[id,role]);
      await q("INSERT INTO audit_logs(actor_id,action,target) VALUES($1,'role.assign',$2)",[req.user.id,id]);
    });
    res.sendStatus(204);
  });
  return router;
}
