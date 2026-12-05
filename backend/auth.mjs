import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { query, transaction } from './db.mjs';
import { opaque, digest, passwordHash, matchesPassword, sign, verify } from './security.mjs';
import { ApiError, requireValue } from './errors.mjs';

const email = z.email().max(254).transform(value => value.toLowerCase());
const password = z.string().min(12).max(128);
const credentials = z.object({email,password});
const ttl = 15*60_000;
const refreshTtl = 7*86400_000;
const cookie = {httpOnly:true,secure:process.env.SECURE_COOKIES==='1',sameSite:'strict',path:'/api/v1'};
const timingHash = passwordHash('synthetic timing credential');

export function authentication(secret) {
  const routes = Router();
  async function profile(id) {
    const {rows:[user]} = await query(`SELECT id,email,name,ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) roles,
      ARRAY(SELECT DISTINCT rp.permission FROM user_roles ur JOIN role_permissions rp ON ur.role=rp.role WHERE ur.user_id=u.id ORDER BY rp.permission) permissions
      FROM users u WHERE id=$1`,[id]);
    return user;
  }
  async function auth(req,res,next) {
    const claims = verify(req.cookies.ss_access,'access',secret);
    requireValue(claims,401,'AUTH_REQUIRED');
    const alive = await query('SELECT 1 FROM refresh_tokens WHERE hash=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at>now()',
      [claims.refresh,claims.sub]);
    requireValue(alive.rowCount,401,'AUTH_REQUIRED');
    req.user = await profile(claims.sub);
    requireValue(req.user,401,'AUTH_REQUIRED');
    next();
  }
  const permit = capability => (req,res,next) => {
    requireValue(req.user.permissions.includes(capability),403,'FORBIDDEN');
    next();
  };
  const tokens = async (q,user,family=randomUUID()) => {
    const refresh = opaque();
    const hash = digest(refresh);
    await q('INSERT INTO refresh_tokens(hash,user_id,family,expires_at) VALUES($1,$2,$3,$4)',[hash,user,family,new Date(Date.now()+refreshTtl)]);
    return {refresh,access:sign({sub:user,refresh:hash},'access',secret,ttl)};
  };
  async function respond(res,user,issued,status=200) {
    res.cookie('ss_access',issued.access,{...cookie,maxAge:ttl});
    res.cookie('ss_refresh',issued.refresh,{...cookie,path:'/api/v1/auth',maxAge:refreshTtl});
    res.status(status).json({data:await profile(user)});
  }
  routes.post('/auth/register',async(req,res) => {
    const {name,email,password} = credentials.extend({name:z.string().trim().min(1).max(80)}).parse(req.body);
    const hashed = passwordHash(password);
    const {id,issued} = await transaction(async q => {
      const {rows:[user]} = await q('INSERT INTO users(email,name,password) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[email,name,hashed]);
      requireValue(user,409,'ACCOUNT_EXISTS');
      await q("INSERT INTO user_roles VALUES($1,'viewer')",[user.id]);
      await q("INSERT INTO playlists(user_id,name) VALUES($1,'Watchlist')",[user.id]);
      return {id:user.id,issued:await tokens(q,user.id)};
    });
    await respond(res,id,issued,201);
  });
  routes.post('/auth/login',async(req,res) => {
    const input = credentials.parse(req.body);
    const {rows:[user]} = await query('SELECT id,password FROM users WHERE email=$1',[input.email]);
    requireValue(matchesPassword(input.password,user?.password ?? timingHash) && user,401,'INVALID_CREDENTIALS');
    await respond(res,user.id,await tokens(query,user.id));
  });
  routes.post('/auth/refresh',async(req,res) => {
    requireValue(req.cookies.ss_refresh,401,'AUTH_REQUIRED');
    const hash = digest(req.cookies.ss_refresh);
    const result = await transaction(async q => {
      const {rows:[token]} = await q('SELECT * FROM refresh_tokens WHERE hash=$1',[hash]);
      if (!token) return null;
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[token.user_id]);
      const {rows:[locked]} = await q('SELECT revoked_at,expires_at FROM refresh_tokens WHERE hash=$1',[hash]);
      if (locked.revoked_at) {
        await q('UPDATE refresh_tokens SET revoked_at=now() WHERE family=$1 AND revoked_at IS NULL',[token.family]);
        return null;
      }
      if (locked.expires_at.getTime()<=Date.now()) return null;
      await q('UPDATE refresh_tokens SET revoked_at=now() WHERE hash=$1',[hash]);
      return {id:token.user_id,issued:await tokens(q,token.user_id,token.family)};
    });
    if (!result) throw new ApiError(401,'INVALID_REFRESH');
    await respond(res,result.id,result.issued);
  });
  routes.post('/auth/logout',async(req,res) => {
    if (req.cookies.ss_refresh) await transaction(async q => {
      const {rows:[token]} = await q('SELECT user_id,family FROM refresh_tokens WHERE hash=$1',[digest(req.cookies.ss_refresh)]);
      if (!token) return;
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[token.user_id]);
      await q('UPDATE refresh_tokens SET revoked_at=now() WHERE family=$1 AND revoked_at IS NULL',[token.family]);
    });
    res.clearCookie('ss_access',cookie);
    res.clearCookie('ss_refresh',{...cookie,path:'/api/v1/auth'});
    res.sendStatus(204);
  });
  routes.get('/me',auth,(req,res) => res.json({data:req.user}));
  routes.patch('/me',auth,async(req,res) => {
    const {name} = z.object({name:z.string().trim().min(1).max(80)}).parse(req.body);
    await query('UPDATE users SET name=$2 WHERE id=$1',[req.user.id,name]);
    res.json({data:{...req.user,name}});
  });
  return {routes,auth,permit};
}
