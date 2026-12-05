'use client';

import Link from 'next/link';
import { usePathname,useRouter,useSearchParams } from 'next/navigation';
import { QueryClient,QueryClientProvider,useQuery,useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent,ReactNode } from 'react';
import { z } from 'zod';
import { body,request,RequestError } from './client';
import type { Title,User,Library,Plan } from './client';
import { Detail } from './detail';
import { Operations } from './operations';

export function Application() {
  const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}}));
  return <QueryClientProvider client={client}><Frame/></QueryClientProvider>;
}

export function useMe() {
  return useQuery({queryKey:['me'],queryFn:async()=>{
    try {return (await request<User>('/me')).data;}
    catch(error){if(error instanceof RequestError && error.status===401) return null; throw error;}
  }});
}
export function useData<T>(path:string,enabled=true) {
  return useQuery({queryKey:[path],queryFn:()=>request<T>(path),enabled});
}
export function useAction() {
  const [message,setMessage]=useState('');
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const cache=useQueryClient();
  async function run(action:()=>Promise<unknown>,success='') {
    setMessage('');setError(false);setBusy(true);
    try {await action();await cache.invalidateQueries();setMessage(success);return true;}
    catch(reason){setMessage(reason instanceof Error?reason.message:'Request failed');setError(true);return false;}
    finally{setBusy(false);}
  }
  return {run,busy,feedback:message?<p role={error?'alert':'status'} className={error?'error':'note'}>{message}</p>:null};
}
export function Feedback({pending,error,children}:{pending:boolean;error:Error|null;children:ReactNode}) {
  if(pending) return <p className="feedback" role="status">Loading…</p>;
  if(error) return <p className="feedback error" role="alert">{error.message}</p>;
  return <>{children}</>;
}
export function Artwork({title,children}:{title:Title;children?:ReactNode}) {
  return <div className={'art art-'+title.art} style={{backgroundImage:'url(/art/'+title.art+'.jpg)'}}>{children}</div>;
}
export function Cards({titles,removal}:{titles:Title[];removal?:(title:Title)=>void}) {
  if(!titles.length) return <p className="feedback subtle">No titles to show here yet.</p>;
  return <div className="cards">{titles.map(title=>
    <article key={title.id} className="card">
      <Link href={'/title/'+title.id}>
        <Artwork title={title}>{title.duration && title.seconds ? <progress value={title.seconds} max={title.duration} aria-label="Watch progress"/>:null}</Artwork>
        <strong>{title.title}</strong><span>{title.genre} <i>·</i> {title.year}</span>
      </Link>
      {removal && <button className="text-button" onClick={()=>removal(title)}>Remove</button>}
    </article>)}</div>;
}
function Frame() {
  const pathname=usePathname();
  const router=useRouter();
  const me=useMe();
  const action=useAction();
  let page:ReactNode;
  const privatePage=['library','account','notifications','studio'].includes(pathname.split('/')[1]);
  const user=me.data;
  if(privatePage && me.isPending) page=<p role="status">Loading account…</p>;
  else if(privatePage && !user) page=<section className="panel"><h1>{me.error?'Account unavailable':'Sign in to continue'}</h1>{me.error?
    <p role="alert">{me.error.message}</p>:<Link className="button primary" href="/login">Sign in</Link>}</section>;
  else if(pathname==='/') page=<Home user={user}/>;
  else if(pathname==='/catalog') page=<Catalog/>;
  else if(pathname.startsWith('/title/')) page=<Detail key={pathname} id={pathname.split('/')[2]} user={user}/>;
  else if(pathname==='/login'||pathname==='/register') page=<AuthForm key={pathname} register={pathname==='/register'}/>;
  else if(pathname==='/library') page=<LibraryPage/>;
  else if(pathname==='/plans') page=<Plans user={user}/>;
  else if(pathname==='/account'&&user) page=<Account user={user}/>;
  else if(pathname==='/notifications') page=<Notifications/>;
  else if(pathname.startsWith('/studio')&&user) page=<Operations user={user} page={pathname.split('/')[2]}/>;
  else page=<section className="panel"><h1>Page not found</h1><Link href="/">Return home</Link></section>;
  return <>
    <header className="top"><div className="top-inner">
      <Link className="brand" href="/"><span className="brand-icon" aria-hidden>▶</span>Stream<span>Sphere</span></Link>
      <nav aria-label="Main navigation"><Link aria-current={pathname==='/'?'page':undefined} href="/">Home</Link>
        <Link aria-current={pathname==='/catalog'?'page':undefined} href="/catalog">Browse</Link>
        {user&&<Link href="/library">My Library</Link>}{user?.permissions.length?<Link href="/studio">Studio</Link>:null}</nav>
      <div className="header-actions">
        <Link aria-label="Search titles" className="search-icon" href="/catalog?search=1">⌕</Link>
        {user?<><Link className="quiet" href="/notifications">Notifications</Link><Link className="avatar" href="/account" aria-label="Account">{user.name[0].toUpperCase()}</Link>
          <button className="text-button quiet" disabled={action.busy} onClick={async()=>{if(await action.run(()=>request('/auth/logout',{method:'POST'})))router.push('/');}}>Sign out</button></>
          :<Link className="button small" href="/login">Sign in</Link>}
      </div>
    </div></header>
    <main className={pathname==='/'?'home':'shell'}>{action.feedback}{page}</main>
    <footer><div className="shell footer-inner"><Link className="brand" href="/">Stream<span>Sphere</span></Link>
      <span>Independent stories. A local streaming demo.</span><Link href="/plans">Plans</Link></div></footer>
  </>;
}
function Home({user}:{user:User|null|undefined}) {
  const catalog=useData<Title[]>('/catalog?limit=20');
  const library=useData<Library>('/library',!!user);
  const ranked=useData<Title[]>('/recommendations',!!user);
  const [slide,setSlide]=useState(0);
  const titles=catalog.data?.data??[];
  const featured=titles[slide]??titles[0];
  return <Feedback pending={catalog.isPending} error={catalog.error}>
    {featured?<section className="hero" style={{backgroundImage:'linear-gradient(90deg,#0b0c12 3%,rgba(11,12,18,.91) 19%,rgba(11,12,18,.21) 62%,rgba(11,12,18,.04)),linear-gradient(0deg,#0b0c12 0%,transparent 42%),url(/art/'+featured.art+'.jpg)'}}>
      <div className="shell hero-inner">
        <span className="feature-tag"><span aria-hidden>✦</span> FEATURED</span>
        <h1>{featured.title}</h1>
        <p className="meta">{featured.year} <i>•</i> {featured.genre} <i>•</i> {featured.kind}</p>
        <p className="lede">{featured.description}</p>
        <div className="row"><Link className="button primary" href={'/title/'+featured.id+'?play=1'}><span aria-hidden>▶</span> Watch now</Link>
          <Link className="button glass" href={'/title/'+featured.id}>More info</Link></div>
        <div className="dots" aria-label="Featured titles">{titles.slice(0,4).map((title,index)=><button key={title.id} type="button"
          aria-label={'Feature '+title.title} aria-pressed={index===slide} onClick={()=>setSlide(index)}/>)}</div>
      </div>
    </section>:<div className="shell"><h1>StreamSphere</h1><p>The catalog is empty.</p></div>}
    <div className="shell home-shelves">
      {library.data?.data.progress.some(item=>item.seconds!>0&&item.seconds!<item.duration!)&&<section><h2>Continue watching</h2>
        <Cards titles={library.data.data.progress.filter(item=>item.seconds!>0&&item.seconds!<item.duration!)}/></section>}
      <section><div className="section-heading"><h2>Trending now</h2><Link href="/catalog">Browse catalog <span aria-hidden>→</span></Link></div>
        <Cards titles={titles.slice(1,6)}/></section>
      {ranked.data?.data.length?<section><h2>Recommended for you</h2><Cards titles={ranked.data.data}/></section>:null}
      <section><div className="section-heading"><h2>Browse by genre</h2></div>
        <div className="row wrap">{[...new Set(titles.map(item=>item.genre))].map(genre=><Link key={genre} className="button glass"
          href={'/catalog?genre='+encodeURIComponent(genre)}>{genre}</Link>)}</div></section>
    </div>
  </Feedback>;
}
function Catalog() {
  const params=useSearchParams();
  const router=useRouter();
  const q=params.get('q')??'';
  const genre=params.get('genre')??'';
  const kind=params.get('kind')??'';
  const sort=params.get('sort')??'popular';
  const page=Math.max(1,Number(params.get('page'))||1);
  const filters=new URLSearchParams({q,genre,kind,sort,page:String(page),limit:'20'});
  const titles=useData<Title[]>('/catalog?'+filters);
  const categories=useData<string[]>('/categories');
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=new URLSearchParams();
    for(const [key,value] of new FormData(event.currentTarget)) if(String(value)) data.set(key,String(value));
    router.push('/catalog?'+data);
  }
  return <section><h1>Browse</h1><form key={filters.toString()} className="filter row wrap" onSubmit={submit}>
    <label>Search titles<input name="q" type="search" autoFocus={params.has('search')} placeholder="Search movies and series" defaultValue={q}/></label>
    <label>Genre<select name="genre" defaultValue={genre}><option value="">All genres</option>{categories.data?.data.map(value=><option key={value}>{value}</option>)}</select></label>
    <label>Format<select name="kind" defaultValue={kind}><option value="">All formats</option><option>Movie</option><option>Series</option></select></label>
    <label>Sort<select name="sort" defaultValue={sort}><option value="popular">Popular</option><option value="recent">Newest</option><option value="title">Title</option></select></label>
    <button className="button primary">Apply</button></form>
    <Feedback pending={titles.isPending} error={titles.error}><Cards titles={titles.data?.data??[]}/>
      <div className="row pagination">{page>1&&<button className="button" onClick={()=>{filters.set('page',String(page-1));router.push('/catalog?'+filters);}}>Previous</button>}
        {(titles.data?.meta?.total??0)>page*20&&<button className="button" onClick={()=>{filters.set('page',String(page+1));router.push('/catalog?'+filters);}}>Next</button>}</div>
    </Feedback></section>;
}

const signInSchema=z.object({email:z.email('Enter a valid email address.'),password:z.string().min(12,'Use at least 12 characters.').max(128)});
export function AuthForm({register}:{register:boolean}) {
  const action=useAction();
  const router=useRouter();
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    const schema=register?signInSchema.extend({name:z.string().trim().min(1,'Enter your name.').max(80)}):signInSchema;
    if(await action.run(()=>{const parsed=schema.safeParse(data);if(!parsed.success)throw new Error(parsed.error.issues[0].message);
      return request('/auth/'+(register?'register':'login'),body(parsed.data));})) router.push('/');
  }
  return <section className="auth panel"><h1>{register?'Create your account':'Welcome back'}</h1>
    <p className="subtle">{register?'Start building your watchlist.':'Sign in to continue watching.'}</p>
    <form className="stack" onSubmit={submit} noValidate>
      {register&&<label>Name<input name="name" autoComplete="name" maxLength={80}/></label>}
      <label>Email<input name="email" type="email" autoComplete="email"/></label>
      <label>Password<input name="password" type="password" autoComplete={register?'new-password':'current-password'} maxLength={128}/></label>
      <button className="button primary" disabled={action.busy}>{register?'Create account':'Sign in'}</button>
      {action.feedback}
    </form>
    <Link className="accent" href={register?'/login':'/register'}>{register?'Already have an account? Sign in':'New to StreamSphere? Create an account'}</Link>
  </section>;
}
function LibraryPage() {
  const library=useData<Library>('/library');
  const action=useAction();
  const [tab,setTab]=useState('Playlists');
  const data=library.data?.data;
  return <section><h1>My Library</h1><div className="row tabs">{['Playlists','Continue watching','History'].map(value=><button className="button"
    aria-pressed={tab===value} key={value} onClick={()=>setTab(value)}>{value}</button>)}</div>
    {action.feedback}
    <Feedback pending={library.isPending} error={library.error}>{data&&tab==='Playlists'&&<>
      <form className="row filter wrap" onSubmit={event=>{event.preventDefault();const form=event.currentTarget;
        void action.run(()=>request('/playlists',body({name:new FormData(form).get('name')})),'Playlist created.').then(ok=>{if(ok)form.reset();});}}>
        <label>Playlist name<input name="name" required maxLength={60}/></label><button className="button primary" disabled={action.busy}>Create playlist</button></form>
      {data.playlists.map(list=><section key={list.id} className="library-list"><div className="section-heading"><h2>{list.name}</h2>
        {list.name!=='Watchlist'&&<button className="text-button" onClick={()=>void action.run(()=>request('/playlists/'+list.id,{method:'DELETE'}),'Playlist removed.')}>Delete playlist</button>}</div>
        <Cards titles={list.items} removal={title=>void action.run(()=>request('/playlists/'+list.id+'/items/'+title.id,{method:'DELETE'}),'Title removed.')}/></section>)}
    </>}{data&&tab==='Continue watching'&&<Cards titles={data.progress.filter(item=>item.seconds!<item.duration!)}/>}
    {data&&tab==='History'&&(data.history.length?<ul className="records">{data.history.map(item=><li key={item.id}><Link href={'/title/'+item.id}>{item.title}</Link><time>{new Date(item.watched_at).toLocaleString()}</time></li>)}</ul>:<p className="feedback">Your watch history is empty.</p>)}</Feedback>
  </section>;
}
function Plans({user}:{user:User|null|undefined}) {
  const plans=useData<Plan[]>('/plans');
  const subscription=useData<{plan_id:string;status:string;expires_at:string}|null>('/subscription',!!user);
  const action=useAction();
  const current=subscription.data?.data;
  const active=current?.status==='active'&&new Date(current.expires_at)>new Date();
  return <section><h1>Find your plan</h1><p className="subtle">Sandbox subscriptions last 30 days. No payment details are required.</p>
    {current&&<p className="note">Current plan {current.plan_id} · {active?'active through '+new Date(current.expires_at).toLocaleDateString():current.status==='active'?'expired':current.status}</p>}
    {action.feedback}<Feedback pending={plans.isPending} error={plans.error}><div className="plan-grid">{plans.data?.data.map(plan=><article key={plan.id} className="panel">
      <h2>{plan.name}</h2><p className="price">{new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(plan.cents/100)}</p>
      <p>Premium catalog · {plan.device_limit} concurrent {plan.device_limit===1?'device':'devices'}</p>
      {user?<button className="button primary" disabled={action.busy||active&&current?.plan_id===plan.id} onClick={()=>void action.run(()=>request('/subscription',
        {...body({planId:plan.id}),headers:{'Idempotency-Key':crypto.randomUUID()}}),'Subscription updated.')}>{active&&current?.plan_id===plan.id?'Current plan':'Select '+plan.name}</button>:
      <Link className="button primary" href="/login">Sign in to select</Link>}</article>)}</div></Feedback>
    {active&&<button className="button danger" disabled={action.busy} onClick={()=>void action.run(()=>request('/subscription',{method:'DELETE'}),'Subscription cancelled.')}>Cancel subscription now</button>}</section>;
}
function Account({user}:{user:User}) {
  const devices=useData<{id:string;seen_at:string}[]>('/devices');
  const action=useAction();
  return <section><h1>Account</h1><div className="panel"><h2>Profile</h2><p>{user.email}</p><p className="subtle">{user.roles.join(', ')}</p>
    <form className="row wrap filter" onSubmit={event=>{event.preventDefault();const name=new FormData(event.currentTarget).get('name');
      void action.run(()=>request('/me',body({name},'PATCH')),'Profile updated.');}}>
      <label>Display name<input name="name" defaultValue={user.name} required maxLength={80}/></label><button className="button primary" disabled={action.busy}>Save profile</button></form>
    <Link className="accent" href="/plans">Manage subscription</Link></div>
    {action.feedback}<h2>Playback devices</h2><Feedback pending={devices.isPending} error={devices.error}>
      {!devices.data?.data.length?<p className="subtle">No playback devices yet.</p>:<ul className="records">{devices.data.data.map(device=><li key={device.id}>
        <span>Device {device.id.slice(0,8)} · {new Date(device.seen_at).toLocaleString()}</span><button className="button" disabled={action.busy}
          onClick={()=>void action.run(()=>request('/devices/'+device.id,{method:'DELETE'}),'Device removed.')}>Remove device</button></li>)}</ul>}</Feedback>
  </section>;
}
function Notifications() {
  const items=useData<{id:string;message:string;created_at:string;read_at:string|null}[]>('/notifications');
  const action=useAction();
  return <section><h1>Notifications</h1>{action.feedback}<Feedback pending={items.isPending} error={items.error}>
    {!items.data?.data.length?<p className="feedback">You’re all caught up.</p>:<ul className="records">{items.data.data.map(item=><li key={item.id}>
      <span>{item.message}<small>{new Date(item.created_at).toLocaleString()}</small></span>{!item.read_at&&<button className="button"
        onClick={()=>void action.run(()=>request('/notifications/'+item.id,{method:'PATCH'}),'Marked as read.')}>Mark as read</button>}</li>)}</ul>}</Feedback></section>;
}
