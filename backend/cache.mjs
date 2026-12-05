import Redis from 'ioredis';

export function optionalCache() {
  if (!process.env.REDIS_URL) return null;
  const redis=new Redis(process.env.REDIS_URL,{connectTimeout:500,commandTimeout:350,maxRetriesPerRequest:0,
    enableOfflineQueue:false,lazyConnect:true,retryStrategy:attempt=>Math.min(250*attempt,3000)});
  redis.on('error',()=>{});
  void redis.connect().catch(()=>{});
  return redis;
}
export async function cachedCategories(cache,load) {
  if(cache?.status!=='ready')return load();
  try {
    const stored=await cache.get('streamsphere:categories');
    if(stored) return JSON.parse(stored);
  } catch {return load();}
  const values=await load();
  await cache.set('streamsphere:categories',JSON.stringify(values),'EX',30).catch(()=>{});
  return values;
}
