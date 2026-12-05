export class RequestError extends Error {
  constructor(public status:number, public code:string, message:string) {super(message);}
}
type Envelope<T> = {data:T,meta?:{total?:number;strategy?:string}};
let refresh:Promise<Response> | undefined;
export async function request<T>(path:string, options:RequestInit={}, retried=false):Promise<Envelope<T>> {
  const headers=new Headers(options.headers);
  if (typeof options.body==='string' && !headers.has('Content-Type')) headers.set('Content-Type','application/json');
  const response=await fetch('/api/v1'+path,{...options,headers,cache:'no-store'});
  if (response.status===401 && !retried && !path.startsWith('/auth/')) {
    refresh ??= fetch('/api/v1/auth/refresh',{method:'POST'}).finally(()=>{refresh=undefined;});
    if ((await refresh).ok) return request(path,options,true);
  }
  if (response.status===204) return {data:undefined as T};
  const result=await response.json().catch(()=>({}));
  if (!response.ok) throw new RequestError(response.status,result.error?.code??'UNAVAILABLE',result.error?.message??'Service unavailable');
  return result;
}
export const body=(value:unknown,method='POST'):RequestInit=>({method,body:JSON.stringify(value)});
export type Title={id:string;title:string;genre:string;kind:'Movie'|'Series';year:number;description:string;art:string;
  premium:boolean;published:boolean;playable?:boolean;metadata?:Record<string,string>;seconds?:number;duration?:number};
export type User={id:string;name:string;email:string;roles:string[];permissions:string[]};
export type Library={progress:Title[];history:{id:string;title:string;watched_at:string}[];
  playlists:{id:string;name:string;items:Title[]}[]};
export type Plan={id:string;name:string;cents:number;device_limit:number};
