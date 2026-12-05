import express from 'express';
import cookieParser from 'cookie-parser';
import swagger from 'swagger-ui-express';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { ZodError } from 'zod';
import { query } from './db.mjs';
import { authentication } from './auth.mjs';
import { catalogRoutes } from './catalog.mjs';
import { libraryRoutes } from './library.mjs';
import { playbackRoutes } from './playback.mjs';
import { subscriptionRoutes } from './subscriptions.mjs';
import { mediaRoutes } from './media.mjs';
import { insightRoutes } from './insights.mjs';
import { incidentRoutes } from './incidents.mjs';
import { ApiError } from './errors.mjs';
import { optionalCache } from './cache.mjs';

export function createApp(secret=process.env.APP_SECRET) {
  if (!secret || secret.length<32) throw new Error('Set APP_SECRET to at least 32 random characters');
  const app = express();
  const cache=optionalCache();
  app.locals.disconnectCache=()=>cache?.disconnect();
  const metrics={requests:0,errors:0};
  const limits=new Map();
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    req.requestId=randomUUID();
    res.set({'X-Request-ID':req.requestId,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'X-Frame-Options':'DENY'});
    const start=performance.now();
    res.on('finish',()=>{
      metrics.requests++;
      if (res.statusCode>=500) metrics.errors++;
      if (process.env.QUIET_LOGS!=='1') console.log(JSON.stringify({event:'http',requestId:req.requestId,
        method:req.method,route:req.route?.path ?? 'unmatched',status:res.statusCode,ms:Math.round(performance.now()-start)}));
    });
    next();
  });
  app.use('/api/v1',(req,res,next)=>{
    res.set('Cache-Control','no-store');
    if (['POST','PUT','PATCH','DELETE'].includes(req.method) && req.get('Sec-Fetch-Site')==='cross-site')
      return next(new ApiError(403,'CROSS_SITE_REQUEST'));
    const group = ['/auth/login','/auth/register'].includes(req.path)?'credentials':'api';
    const key=req.ip+group;
    const now=Date.now();
    if (limits.size>256) for (const [id,entry] of limits) if (entry.until<=now) limits.delete(id);
    const previous=limits.get(key);
    const entry=previous?.until>now?previous:{count:0,until:now+60_000};
    if (!previous && limits.size>=4096) return next(new ApiError(429,'RATE_LIMIT'));
    entry.count++;
    limits.set(key,entry);
    if (entry.count>(group==='credentials'?25:450)) return next(new ApiError(429,'RATE_LIMIT'));
    next();
  });
  app.use(cookieParser());
  app.use(express.json({limit:'128kb',verify(req,res,bytes){ if(req.path.endsWith('/payment/webhook')) req.rawBody=bytes; }}));
  app.get('/health/live',(req,res)=>res.json({ok:true}));
  app.get('/health/ready',async(req,res)=>{
    try {
      if(!(await query('SELECT 1 FROM schema_migrations WHERE version=2')).rowCount)throw new Error('Migration required');
    } catch { throw new ApiError(503,'DATABASE_UNAVAILABLE'); }
    res.json({ok:true});
  });
  app.get('/metrics',(req,res)=>res.type('text/plain').send('# TYPE streamsphere_http_requests_total counter\nstreamsphere_http_requests_total '+metrics.requests+
    '\n# TYPE streamsphere_http_errors_total counter\nstreamsphere_http_errors_total '+metrics.errors+'\n'));
  const spec=JSON.parse(readFileSync(new URL('../documentation/openapi.json',import.meta.url)));
  app.get('/api/openapi.json',(req,res)=>res.json(spec));
  app.use('/api/docs',swagger.serve,swagger.setup(spec));
  const {routes,auth,permit}=authentication(secret);
  app.use('/api/v1',routes,catalogRoutes(auth,permit,cache),libraryRoutes(auth),playbackRoutes(auth,secret),
    subscriptionRoutes(auth,permit,secret),mediaRoutes(auth,permit),insightRoutes(auth,permit),incidentRoutes(auth,permit));
  app.use((req,res,next)=>next(new ApiError(404,'NOT_FOUND')));
  app.use((error,req,res,next)=>{
    if (res.headersSent) return next(error);
    let status=error instanceof ApiError?error.status:500;
    let code=error instanceof ApiError?error.code:'INTERNAL_ERROR';
    if (error instanceof ZodError || error.name==='MulterError' || [400,413,416].includes(error.status)) {
      status=error.code==='LIMIT_FILE_SIZE'?413:(error.status??400);
      code=status===416?'RANGE_NOT_SATISFIABLE':status===413?'PAYLOAD_TOO_LARGE':'INVALID_INPUT';
    } else if (/^08|^57P01|^ECONN|^ETIMEDOUT|^ENOTFOUND|^EAI_AGAIN/.test(error.code??'') ||
      /Connection terminated|timeout exceeded when trying to connect/.test(error.message??'')) {
      status=503; code='DATABASE_UNAVAILABLE';
    }
    if (status>=500) console.error(JSON.stringify({event:'error',requestId:req.requestId,code,dependencyCode:error.code}));
    res.status(status).json({error:{code,message:code.replaceAll('_',' ').toLowerCase(),requestId:req.requestId,
      ...(error instanceof ZodError?{fields:error.issues.map(issue=>({path:issue.path,message:issue.message}))}:{})}});
  });
  return app;
}
