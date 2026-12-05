'use client';

import Link from 'next/link';
import { useRef,useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Artwork,Feedback,useAction,useData } from './application';
import { body,request } from './client';
import type { Title,User,Library } from './client';

export function Detail({id,user}:{id:string;user:User|null|undefined}) {
  const query=useData<Title>('/catalog/'+encodeURIComponent(id));
  const library=useData<Library>('/library',!!user);
  const search=useSearchParams();
  const [player,setPlayer]=useState(search.has('play'));
  const action=useAction();
  const title=query.data?.data;
  return <Feedback pending={query.isPending} error={query.error}>{title&&<>
    <section className="detail"><Artwork title={title}/><div className="detail-content">
      <Link className="accent" href="/catalog">← Browse</Link><p className="meta">{title.genre} · {title.kind} · {title.year}</p><h1>{title.title}</h1><p>{title.description}</p>
      {!!Object.keys(title.metadata??{}).length&&<dl>{Object.entries(title.metadata??{}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}
      <div className="row wrap">{user?<button className="button primary" disabled={!title.playable} onClick={()=>setPlayer(!player)}>{player?'Close player':'▶ Watch now'}</button>:
        <Link className="button primary" href="/login">Sign in to watch</Link>}
        {!title.playable&&<span className="subtle">Media is being prepared.</span>}
        {user&&<form className="row wrap" onSubmit={event=>{event.preventDefault();const list=new FormData(event.currentTarget).get('list');
          if(list)void action.run(()=>request('/playlists/'+list+'/items/'+id,{method:'PUT'}),'Saved to playlist.');}}>
          <select name="list" aria-label="Save to playlist" defaultValue="">
            <option value="" disabled>Select a playlist</option>{library.data?.data.playlists.map(list=><option key={list.id} value={list.id}>{list.name}</option>)}
          </select><button className="button" disabled={action.busy}>Add</button>
        </form>}</div>{action.feedback}
    </div></section>
    {player&&user&&title.playable&&<Player id={id} initial={library.data?.data.progress.find(item=>item.id===id)?.seconds??0}/>}
  </>}</Feedback>;
}

function Player({id,initial}:{id:string;initial:number}) {
  const [grant,setGrant]=useState<{sessionId:string;streamPath:string}|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const lastSent=useRef(-1);
  const cache=useQueryClient();
  async function authorize() {
    setError('');setBusy(true);
    try {
      const deviceId=localStorage.getItem('ss-device')??crypto.randomUUID();
      localStorage.setItem('ss-device',deviceId);
      const started=await request<{sessionId:string;ticket:string}>('/playback',body({contentId:id,deviceId}));
      const redeemed=await request<{streamPath:string}>('/playback/redeem',body({ticket:started.data.ticket}));
      lastSent.current=-1;
      setGrant({sessionId:started.data.sessionId,streamPath:redeemed.data.streamPath});
    } catch(reason) {setError(reason instanceof Error?reason.message:'Playback authorization failed.');}
    finally {setBusy(false);}
  }
  async function sync(video:HTMLVideoElement,force=false) {
    if(!grant||!Number.isFinite(video.duration)||video.duration<=0) return;
    const seconds=Math.min(video.currentTime,video.duration);
    if(seconds===lastSent.current||!force&&Math.abs(seconds-lastSent.current)<4) return;
    lastSent.current=seconds;
    try {
      await request('/playback/'+grant.sessionId+'/progress',body({seconds,duration:video.duration,eventId:crypto.randomUUID()},'PATCH'));
      if(force) await cache.invalidateQueries({queryKey:['/library']});
    } catch(reason){setError(reason instanceof Error?reason.message:'Progress could not be saved.');}
  }
  return <section className="panel player"><h2>Playback</h2>
    {grant&&<video key={grant.sessionId} controls preload="metadata" src={grant.streamPath} aria-label="StreamSphere video player"
      onLoadedMetadata={event=>{const video=event.currentTarget;if(initial>0&&initial+0.5<video.duration)video.currentTime=initial;}}
      onPause={event=>void sync(event.currentTarget,true)} onEnded={event=>void sync(event.currentTarget,true)}
      onTimeUpdate={event=>void sync(event.currentTarget)} onError={()=>setError('Playback was interrupted. Request a new session to continue.')}/>}
    {(!grant||error)&&<button className="button primary" disabled={busy} onClick={()=>void authorize()}>{busy?'Authorizing…':grant?'Request new session':'Start protected playback'}</button>}
    {error&&<p className="error" role="alert">{error} <Link href="/plans">View plans</Link></p>}
    {grant&&<button className="button" onClick={async()=>{try{await request('/playback/'+grant.sessionId,{method:'DELETE'});setGrant(null);setError('');}
      catch(reason){setError(reason instanceof Error?reason.message:'Could not end the session.');}}}>End session</button>}
  </section>;
}
