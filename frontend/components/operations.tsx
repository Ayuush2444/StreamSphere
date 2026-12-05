'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Feedback,useAction,useData } from './application';
import { body,request } from './client';
import type { Title,User } from './client';

const modules=[
  ['catalog','Catalog management','catalog:write'],
  ['media','Media & processing','media:write'],
  ['support','Subscription support','subscription:write'],
  ['analytics','Viewing analytics','analytics:read'],
  ['users','User roles','users:write'],
  ['incidents','Incident drills','incident:write']
] as const;
export function Operations({user,page}:{user:User;page:string|undefined}) {
  const accessible=modules.filter(module=>user.permissions.includes(module[2]));
  const chosen=accessible.find(module=>module[0]===page);
  return <section><h1>StreamSphere Studio</h1><nav className="row wrap tabs" aria-label="Studio modules">
    {accessible.map(([id,label])=><Link className="button" aria-current={id===page?'page':undefined} key={id} href={'/studio/'+id}>{label}</Link>)}</nav>
    {chosen?<><h2>{chosen[1]}</h2>{{catalog:<CatalogEditor/>,media:<MediaDesk/>,support:<SupportDesk/>,analytics:<Analytics/>,users:<Users/>,incidents:<Incidents/>}[chosen[0]]}</>:
      <p className="feedback">{page||!accessible.length?'This role has no access to the requested module.':'Choose a Studio module.'}</p>}
  </section>;
}
function CatalogEditor() {
  const titles=useData<Title[]>('/admin/catalog');
  const [id,setId]=useState('');
  const selected=titles.data?.data.find(item=>item.id===id);
  const action=useAction();
  return <Feedback pending={titles.isPending} error={titles.error}><div className="panel"><label>Title to edit
    <select value={id} onChange={event=>setId(event.target.value)}><option value="">New title</option>
      {titles.data?.data.map(item=><option key={item.id} value={item.id}>{item.title}{item.published?'':' (draft)'}</option>)}</select></label>
    <form className="stack edit-form" key={id} onSubmit={event=>{
      event.preventDefault();
      const data=new FormData(event.currentTarget);
      const contentId=String(data.get('id'));
      const fields={...Object.fromEntries(data),year:Number(data.get('year')),published:data.has('published'),premium:data.has('premium'),
        metadata:{credits:String(data.get('credits')??'')}};
      delete (fields as Record<string,unknown>).credits;
      void action.run(()=>request('/admin/catalog/'+encodeURIComponent(contentId),body(fields,'PUT')),'Catalog entry saved.').then(ok=>{if(ok)setId(contentId);});
    }}>
      <div className="form-grid"><label>Slug<input name="id" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} required defaultValue={selected?.id} readOnly={!!selected}/></label>
        <label>Title<input name="title" maxLength={120} required defaultValue={selected?.title}/></label>
        <label>Genre<input name="genre" maxLength={60} required defaultValue={selected?.genre}/></label>
        <label>Format<select name="kind" defaultValue={selected?.kind??'Movie'}><option>Movie</option><option>Series</option></select></label>
        <label>Year<input name="year" type="number" min={1888} max={2100} defaultValue={selected?.year??2026} required/></label>
        <label>Artwork<select name="art" defaultValue={selected?.art??'rift'}>{['rift','current','peak','night','golden','wild','red'].map(art=><option key={art}>{art}</option>)}</select></label></div>
      <label>Description<textarea name="description" maxLength={2000} required defaultValue={selected?.description}/></label>
      <label>Credits<input name="credits" maxLength={500} defaultValue={selected?.metadata?.credits}/></label>
      <div className="row wrap"><label className="check"><input type="checkbox" name="published" defaultChecked={selected?.published}/>Published</label>
        <label className="check"><input type="checkbox" name="premium" defaultChecked={selected?.premium??true}/>Premium entitlement</label></div>
      <button className="button primary" disabled={action.busy}>Save title</button>{action.feedback}
    </form></div></Feedback>;
}
function MediaDesk() {
  const assets=useData<{id:string;content_id:string;state:string;metadata:{thumbnail?:string;mode?:string}}[]>('/media/assets');
  const jobs=useData<{id:string;content_id:string;status:string;attempts:number;error:string|null}[]>('/media/jobs');
  const action=useAction();
  return <><div className="panel"><form className="row wrap filter" onSubmit={event=>{
    event.preventDefault();const form=event.currentTarget;const data=new FormData(form);const id=String(data.get('content'));data.delete('content');
    void action.run(()=>request('/media/uploads/'+encodeURIComponent(id),{method:'POST',body:data}),'Upload accepted. Check the processing queue.').then(ok=>{if(ok)form.reset();});
  }}><label>Content slug<input name="content" required/></label><label>MP4 file<input name="file" type="file" accept="video/mp4" required/></label>
    <button className="button primary" disabled={action.busy}>Upload source</button></form>{action.feedback}</div>
    <div className="section-heading"><h2>Processing jobs</h2><button className="button" onClick={()=>{void jobs.refetch();void assets.refetch();}}>Refresh status</button></div>
    <Feedback pending={jobs.isPending} error={jobs.error}>
      {jobs.data?.data.length?<ul className="records">{jobs.data.data.map(job=><li key={job.id}><span>{job.content_id}<small>{job.status} · {job.attempts} attempts {job.error??''}</small></span>
        {job.status==='failed'&&<button className="button" disabled={action.busy}
          onClick={()=>void action.run(()=>request('/media/jobs/'+job.id+'/retry',{method:'POST'}),'Job queued again.')}>Retry job</button>}</li>)}</ul>:<p className="feedback">No processing jobs yet.</p>}
    </Feedback>
    <h2>Assets</h2><Feedback pending={assets.isPending} error={assets.error}><ul className="records">{assets.data?.data.map(asset=><li key={asset.id}>
      <span>{asset.content_id}<small>{asset.state} {asset.metadata.mode??''}</small></span>{asset.metadata.thumbnail&&<a href={'/api/v1/media/assets/'+asset.id+'/thumbnail'}>Thumbnail</a>}</li>)}</ul></Feedback></>;
}
function SupportDesk() {
  const records=useData<{user_id:string;email:string;status:string;plan_id:string;expires_at:string}[]>('/support/subscriptions');
  const action=useAction();
  return <Feedback pending={records.isPending} error={records.error}>{action.feedback}
    <ul className="records">{records.data?.data.map(item=><li key={item.user_id}><span>{item.email}<small>
      {item.plan_id} · {item.status} · {new Date(item.expires_at).toLocaleString()}</small></span>
      <button className="button danger" disabled={action.busy||item.status!=='active'} onClick={()=>void action.run(()=>request('/support/subscriptions/'+item.user_id,
        body({status:'expired'},'PATCH')),'Subscription expired.')}>Expire now</button></li>)}</ul></Feedback>;
}
function Analytics() {
  const report=useData<{accounts:number;subscriptions:number;sessions:number;failed_jobs:number;
    titles:{title:string;viewers:number;seconds:number}[];summary:{minutes_at_last_reported_position:number}|null}>('/admin/analytics');
  const data=report.data?.data;
  return <Feedback pending={report.isPending} error={report.error}>{data&&<>
    <div className="stats">{[['Accounts',data.accounts],['Active subscriptions',data.subscriptions],['Open sessions',data.sessions],['Failed jobs',data.failed_jobs]].map(([key,value])=>
      <div className="panel" key={key}><strong>{value}</strong><p>{key}</p></div>)}</div>
    <h2>Viewing positions by title</h2>
    {data.summary&&<p className="subtle">Total last reported positions across these titles · {data.summary.minutes_at_last_reported_position} minutes</p>}
    {data.titles.length?<ul className="records">{data.titles.map(item=><li key={item.title}>{item.title}<span>{item.viewers} viewers · {Math.round(item.seconds)} seconds</span></li>)}</ul>:
      <p className="feedback">No watch progress has been reported.</p>}</>}</Feedback>;
}
function Users() {
  const users=useData<User[]>('/admin/users');
  const action=useAction();
  return <Feedback pending={users.isPending} error={users.error}>{action.feedback}
    <ul className="records">{users.data?.data.map(person=><li key={person.id}><span>{person.name}<small>{person.email}</small></span>
      <form className="row wrap" onSubmit={event=>{event.preventDefault();const role=new FormData(event.currentTarget).get('role');
        void action.run(()=>request('/admin/users/'+person.id+'/role',body({role},'PUT')),'Role updated.');}}>
        <select aria-label={'Role for '+person.name} name="role" defaultValue={person.roles[0]}>{['viewer','editor','media','support','admin'].map(role=><option key={role}>{role}</option>)}</select>
        <button className="button" disabled={action.busy}>Save role</button></form></li>)}</ul></Feedback>;
}
function Incidents() {
  const drills=useData<{scenarios:Record<string,[string,string]>;incidents:{id:string;scenario:string;state:string;details:string}[]}>('/admin/incidents');
  const action=useAction();
  const data=drills.data?.data;
  return <Feedback pending={drills.isPending} error={drills.error}>{data&&<>
    <form className="row wrap filter" onSubmit={event=>{event.preventDefault();const scenario=new FormData(event.currentTarget).get('scenario');
      void action.run(()=>request('/admin/incidents',body({scenario})),'Drill recorded. Follow the recovery notes.');}}>
      <label>Scenario<select name="scenario">{Object.keys(data.scenarios).map(scenario=><option key={scenario} value={scenario}>{scenario.replaceAll('-',' ')}</option>)}</select></label>
      <button className="button primary" disabled={action.busy}>Open drill record</button></form>{action.feedback}
    {!data.incidents.length&&<p className="feedback">No drills have been recorded.</p>}
    {data.incidents.map(incident=><article className="panel incident" key={incident.id}><h3>{incident.scenario.replaceAll('-',' ')} · {incident.state}</h3>
      <p className="incident-details">{incident.details}</p><p>{data.scenarios[incident.scenario]?.[1]}</p>
      {incident.state==='open'&&<form className="row wrap filter" onSubmit={event=>{event.preventDefault();const notes=new FormData(event.currentTarget).get('notes');
        void action.run(()=>request('/admin/incidents/'+incident.id,body({notes},'PATCH')),'Recovery notes saved.');}}>
        <label>Recovery notes<input name="notes" required minLength={5} maxLength={1000}/></label><button className="button" disabled={action.busy}>Resolve drill</button></form>}</article>)}
  </>}</Feedback>;
}
