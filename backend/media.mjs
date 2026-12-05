import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { transaction, query } from './db.mjs';
import { digest } from './security.mjs';
import { contentId } from './catalog.mjs';
import { putSource, locate } from './storage.mjs';
import { requireValue } from './errors.mjs';

const upload = multer({storage:multer.memoryStorage(),limits:{fileSize:25*1024*1024,files:1,fields:0}});
export function mediaRoutes(auth,permit) {
  const router = Router();
  const allowed = [auth,permit('media:write')];
  router.get('/media/assets',...allowed,async(req,res) =>
    res.json({data:(await query('SELECT id,content_id,state,metadata FROM media_assets ORDER BY id LIMIT 100')).rows}));
  router.get('/media/assets/:id/thumbnail',async(req,res) => {
    const {rows:[row]} = await query(`SELECT a.metadata->>'thumbnail' thumbnail FROM media_assets a JOIN content c ON c.id=a.content_id
      WHERE a.id=$1 AND c.published AND a.state='ready'`,[z.uuid().parse(req.params.id)]);
    requireValue(row?.thumbnail,404,'THUMBNAIL_NOT_FOUND');
    res.type('image/jpeg').sendFile(locate(row.thumbnail));
  });
  router.post('/media/uploads/:content',...allowed,upload.single('file'),async(req,res) => {
    const content = contentId.parse(req.params.content);
    const bytes = req.file?.buffer;
    requireValue(bytes?.length>=12 && bytes.subarray(4,8).toString()==='ftyp',422,'INVALID_MP4');
    const hash = digest(bytes);
    const original = hash+'.source.mp4';
    const result = await transaction(async q => {
      requireValue((await q('SELECT id FROM content WHERE id=$1 FOR UPDATE',[content])).rowCount,404,'CONTENT_NOT_FOUND');
      const {rows:[existing]} = await q(`SELECT j.id,j.status FROM media_assets a JOIN processing_jobs j ON j.asset_id=a.id
        WHERE a.content_id=$1 AND a.metadata->>'source'=$2`,[content,original]);
      if (existing) return {...existing,duplicate:true};
      await putSource(original,bytes);
      const {rows:[asset]} = await q("INSERT INTO media_assets(content_id,storage_key,state,metadata) VALUES($1,$2,'pending',$3) RETURNING id",
        [content,original,{source:original}]);
      await q('INSERT INTO uploads(asset_id,owner_id,digest,bytes) VALUES($1,$2,$3,$4)',[asset.id,req.user.id,hash,bytes.length]);
      const {rows:[job]} = await q('INSERT INTO processing_jobs(asset_id) VALUES($1) RETURNING id,status',[asset.id]);
      return {...job,duplicate:false};
    });
    res.status(202).json({data:result});
  });
  router.get('/media/jobs',...allowed,async(req,res) =>
    res.json({data:(await query(`SELECT j.*,a.content_id FROM processing_jobs j JOIN media_assets a ON a.id=j.asset_id
      ORDER BY updated_at DESC LIMIT 100`)).rows}));
  router.post('/media/jobs/:id/retry',...allowed,async(req,res) => {
    const id = z.uuid().parse(req.params.id);
    await transaction(async q => {
      const {rows:[job]} = await q("UPDATE processing_jobs SET status='queued',attempts=0,error=NULL,updated_at=now() WHERE id=$1 AND status='failed' RETURNING asset_id",[id]);
      requireValue(job,409,'JOB_NOT_FAILED');
      await q("UPDATE media_assets SET state='pending' WHERE id=$1",[job.asset_id]);
      await q("INSERT INTO audit_logs(actor_id,action,target) VALUES($1,'media.retry',$2)",[req.user.id,id]);
    });
    res.sendStatus(204);
  });
  return router;
}
