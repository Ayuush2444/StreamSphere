import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from './db.mjs';
import { contentId } from './catalog.mjs';
import { requireValue } from './errors.mjs';

export function libraryRoutes(auth) {
  const router = Router();
  router.get('/library',auth,async(req,res) => {
    const args = [req.user.id];
    const [progress,history,playlists] = await Promise.all([
      query(`SELECT c.*,p.seconds,p.duration FROM watch_progress p JOIN content c ON c.id=p.content_id
        WHERE p.user_id=$1 AND c.published ORDER BY p.updated_at DESC LIMIT 100`,args),
      query(`SELECT c.id,c.title,max(h.created_at) watched_at FROM watch_history h JOIN content c ON c.id=h.content_id
        WHERE h.user_id=$1 AND c.published GROUP BY c.id ORDER BY watched_at DESC LIMIT 100`,args),
      query(`SELECT p.id,p.name,COALESCE(jsonb_agg(to_jsonb(c) ORDER BY c.title) FILTER (WHERE c.id IS NOT NULL),'[]') items
        FROM playlists p LEFT JOIN playlist_items i ON i.playlist_id=p.id LEFT JOIN content c ON c.id=i.content_id AND c.published
        WHERE p.user_id=$1 GROUP BY p.id ORDER BY p.name`,args)
    ]);
    res.json({data:{progress:progress.rows,history:history.rows,playlists:playlists.rows}});
  });
  router.post('/playlists',auth,async(req,res) => {
    const {name} = z.object({name:z.string().trim().min(1).max(60)}).parse(req.body);
    const {rows:[row]} = await query('INSERT INTO playlists(user_id,name) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id,name',[req.user.id,name]);
    requireValue(row,409,'PLAYLIST_EXISTS');
    res.status(201).json({data:row});
  });
  router.put('/playlists/:id/items/:content',auth,async(req,res) => {
    const id = z.uuid().parse(req.params.id);
    const content = contentId.parse(req.params.content);
    await transaction(async q => {
      requireValue((await q('SELECT 1 FROM playlists WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,req.user.id])).rowCount,404,'PLAYLIST_NOT_FOUND');
      requireValue((await q('SELECT 1 FROM content WHERE id=$1 AND published',[content])).rowCount,404,'CONTENT_NOT_FOUND');
      await q('INSERT INTO playlist_items VALUES($1,$2) ON CONFLICT DO NOTHING',[id,content]);
    });
    res.sendStatus(204);
  });
  router.delete('/playlists/:id/items/:content',auth,async(req,res) => {
    await query(`DELETE FROM playlist_items i USING playlists p WHERE i.playlist_id=p.id AND p.id=$1 AND p.user_id=$2 AND i.content_id=$3`,
      [z.uuid().parse(req.params.id),req.user.id,contentId.parse(req.params.content)]);
    res.sendStatus(204);
  });
  router.delete('/playlists/:id',auth,async(req,res) => {
    await query("DELETE FROM playlists WHERE id=$1 AND user_id=$2 AND name<>'Watchlist'",[z.uuid().parse(req.params.id),req.user.id]);
    res.sendStatus(204);
  });
  router.get('/notifications',auth,async(req,res) =>
    res.json({data:(await query('SELECT id,message,created_at,read_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.id])).rows}));
  router.patch('/notifications/:id',auth,async(req,res) => {
    await query('UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2',[z.uuid().parse(req.params.id),req.user.id]);
    res.sendStatus(204);
  });
  router.get('/devices',auth,async(req,res) =>
    res.json({data:(await query('SELECT id,seen_at FROM devices WHERE user_id=$1 ORDER BY seen_at DESC',[req.user.id])).rows}));
  router.delete('/devices/:id',auth,async(req,res) => {
    const id = z.uuid().parse(req.params.id);
    await transaction(async q => {
      await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
      await q('DELETE FROM devices WHERE user_id=$1 AND id=$2',[req.user.id,id]);
    });
    res.sendStatus(204);
  });
  return router;
}
