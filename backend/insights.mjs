import { Router } from 'express';
import { query } from './db.mjs';
import { ApiError } from './errors.mjs';

export function insightRoutes(auth,permit) {
  const router = Router();
  router.get('/recommendations',auth,async(req,res) => {
    const [catalog,history] = await Promise.all([
      query('SELECT * FROM content WHERE published ORDER BY popularity DESC,id LIMIT 1000'),
      query(`SELECT p.content_id id,c.genre,p.seconds/p.duration completion FROM watch_progress p
        JOIN content c ON p.content_id=c.id WHERE p.user_id=$1 ORDER BY p.updated_at DESC LIMIT 100`,[req.user.id])
    ]);
    const fallback = () => res.json({data:catalog.rows.slice(0,8),meta:{strategy:'popularity-fallback'}});
    try {
      const endpoint = new URL('/recommendations',process.env.PROCESSING_URL);
      const result = await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({catalog:catalog.rows.map(({id,genre,popularity})=>({id,genre,popularity})),history:history.rows}),
        signal:AbortSignal.timeout(2000)});
      if (!result.ok) return fallback();
      const ranking = await result.json();
      const titles = new Map(catalog.rows.map(title=>[title.id,title]));
      res.json({data:ranking.ids.map(id=>titles.get(id)).filter(Boolean),meta:{strategy:ranking.strategy}});
    } catch { fallback(); }
  });
  router.get('/admin/analytics',auth,permit('analytics:read'),async(req,res) => {
    const totals = await query(`SELECT (SELECT count(*)::int FROM users) accounts,
      (SELECT count(*)::int FROM subscriptions WHERE status='active' AND expires_at>now()) subscriptions,
      (SELECT count(*)::int FROM playback_sessions WHERE revoked_at IS NULL AND expires_at>now()) sessions,
      (SELECT count(*)::int FROM processing_jobs WHERE status='failed') failed_jobs`);
    const titles = await query(`SELECT c.title,count(p.user_id)::int viewers,COALESCE(sum(p.seconds),0)::float seconds
      FROM content c JOIN watch_progress p ON c.id=p.content_id GROUP BY c.id ORDER BY viewers DESC,c.title LIMIT 20`);
    let summary = null;
    try {
      const response = await fetch(new URL('/analytics',process.env.PROCESSING_URL),{method:'POST',
        headers:{'content-type':'application/json'},body:JSON.stringify({titles:titles.rows}),signal:AbortSignal.timeout(2000)});
      if (response.ok) summary = await response.json();
    } catch { /* Raw database totals remain available. */ }
    res.json({data:{...totals.rows[0],titles:titles.rows,summary}});
  });
  return router;
}
