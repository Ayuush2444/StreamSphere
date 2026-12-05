import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from './db.mjs';
import { requireValue } from './errors.mjs';
import { cachedCategories } from './cache.mjs';

export const contentId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
const content = z.object({id:contentId,title:z.string().trim().min(1).max(120),description:z.string().trim().min(1).max(2000),
  genre:z.string().trim().min(1).max(60),kind:z.enum(['Movie','Series']),year:z.number().int().min(1888).max(2100),
  art:z.enum(['rift','current','peak','night','golden','wild','red']),published:z.boolean(),premium:z.boolean(),
  metadata:z.record(z.string().max(60),z.string().max(500)).default({})});
export function catalogRoutes(auth,permit,cache) {
  const router = Router();
  router.get('/catalog', async(req,res) => {
    const input = z.object({q:z.string().max(120).default(''),genre:z.string().max(60).default(''),
      kind:z.enum(['','Movie','Series']).default(''),sort:z.enum(['popular','recent','title']).default('popular'),
      page:z.coerce.number().int().min(1).max(10000).default(1),limit:z.coerce.number().int().min(1).max(50).default(24)}).parse(req.query);
    const sorts = {popular:'popularity DESC,id',recent:'year DESC,id',title:'title,id'};
    const filters = "published AND ($1='' OR strpos(lower(title||' '||description),lower($1))>0) AND ($2='' OR genre=$2) AND ($3='' OR kind=$3)";
    const args = [input.q,input.genre,input.kind];
    const {rows} = await query(`SELECT * FROM content WHERE ${filters} ORDER BY ${sorts[input.sort]} LIMIT $4 OFFSET $5`,
      [...args,input.limit,(input.page-1)*input.limit]);
    const {rows:[{total}]} = await query(`SELECT count(*)::int total FROM content WHERE ${filters}`,args);
    res.json({data:rows,meta:{total,page:input.page,limit:input.limit}});
  });
  router.get('/categories',async(req,res) => res.json({data:await cachedCategories(cache,
    async()=> (await query('SELECT name FROM categories ORDER BY name')).rows.map(x=>x.name))}));
  router.get('/catalog/:id',async(req,res) => {
    const {rows:[row]} = await query(`SELECT c.*,m.data metadata, EXISTS(SELECT 1 FROM media_assets WHERE content_id=c.id AND state='ready') playable
      FROM content c LEFT JOIN content_metadata m ON c.id=m.content_id WHERE c.id=$1 AND c.published`,[contentId.parse(req.params.id)]);
    requireValue(row,404,'CONTENT_NOT_FOUND');
    res.json({data:row});
  });
  router.get('/admin/catalog',auth,permit('catalog:write'),async(req,res) =>
    res.json({data:(await query('SELECT c.*,m.data metadata FROM content c LEFT JOIN content_metadata m ON c.id=m.content_id ORDER BY c.created_at DESC LIMIT 100')).rows}));
  router.put('/admin/catalog/:id',auth,permit('catalog:write'),async(req,res) => {
    const input = content.parse({...req.body,id:req.params.id});
    const row = await transaction(async q => {
      await q('INSERT INTO categories VALUES($1) ON CONFLICT DO NOTHING',[input.genre]);
      const {rows:[saved]} = await q(`INSERT INTO content(id,title,description,genre,kind,year,art,published,premium)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,
        genre=excluded.genre,kind=excluded.kind,year=excluded.year,art=excluded.art,published=excluded.published,premium=excluded.premium RETURNING *`,
      [input.id,input.title,input.description,input.genre,input.kind,input.year,input.art,input.published,input.premium]);
      await q('INSERT INTO content_metadata VALUES($1,$2) ON CONFLICT(content_id) DO UPDATE SET data=excluded.data',[input.id,input.metadata]);
      await q("INSERT INTO audit_logs(actor_id,action,target) VALUES($1,'catalog.save',$2)",[req.user.id,input.id]);
      return saved;
    });
    if(cache?.status==='ready')await cache.del('streamsphere:categories').catch(()=>{});
    res.json({data:row});
  });
  return router;
}
