import { Router } from 'express';
import { z } from 'zod';
import { query } from './db.mjs';
import { requireValue } from './errors.mjs';

const scenarios={
  'failed-transcoding':['Media contains an MP4 header but no decodable track.','Check failed job logs, upload a valid file, and retry only after correcting transient errors.'],
  'playback-interruption':['Playback session was revoked while the player was open.','Reauthorize playback and resume from the last synchronized position.'],
  'entitlement-mismatch':['Playback grant was issued before expiry, then the entitlement ended.','Confirm the old grant fails. Renew through sandbox checkout and start a new session.'],
  'high-latency':['Recommendation service exceeds its two-second response budget.','Check request times and service health. Restore processor connectivity and verify personalized ranking.'],
  'storage-outage':['An available media record points to a missing storage object.','Restore the private object and confirm range delivery after fresh authorization.']
};
export function incidentRoutes(auth,permit) {
  const router=Router();
  const guards=[auth,permit('incident:write')];
  router.get('/admin/incidents',...guards,async(req,res)=>{
    res.json({data:{scenarios,incidents:(await query('SELECT * FROM incidents ORDER BY created_at DESC LIMIT 100')).rows}});
  });
  router.post('/admin/incidents',...guards,async(req,res)=>{
    const {scenario}=z.object({scenario:z.enum(Object.keys(scenarios))}).parse(req.body);
    const {rows:[record]}=await query("INSERT INTO incidents(scenario,state,details) VALUES($1,'open',$2) RETURNING *",
      [scenario,scenarios[scenario][0]]);
    console.log(JSON.stringify({event:'drill_opened',scenario,incidentId:record.id,requestId:req.requestId}));
    res.status(201).json({data:record});
  });
  router.patch('/admin/incidents/:id',...guards,async(req,res)=>{
    const id=z.uuid().parse(req.params.id);
    const {notes}=z.object({notes:z.string().trim().min(5).max(1000)}).parse(req.body);
    const result=await query("UPDATE incidents SET state='resolved',details=details||E'\\n'||$2,resolved_at=now() WHERE id=$1 AND state='open'",[id,notes]);
    requireValue(result.rowCount,404,'OPEN_INCIDENT_NOT_FOUND');
    console.log(JSON.stringify({event:'drill_resolved',incidentId:id,requestId:req.requestId}));
    res.sendStatus(204);
  });
  return router;
}
