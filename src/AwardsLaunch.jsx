import React,{useEffect,useState} from 'react';
import {REQUIRED_VOTE_FILES} from '../shared/ceremony-rules.js';
export function AwardsLaunch({api,refresh,onStart}){
 const [status,setStatus]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;api('/admin/ceremony-status').then(data=>{if(active)setStatus(data);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api]);
 async function start(){
  setBusy(true);setError('');
  try{await api('/admin/ceremony/start',{method:'POST',body:'{}'});await refresh();onStart('live');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <div className="show-settings"><span className="show-trophy" aria-hidden="true">✦</span><h2>Пора зажигать ёлку.</h2><p className="muted">Восемь наград, восемь своих историй.</p><div className="awards-launch-actions"><button className="secondary" onClick={()=>onStart('rehearsal')}>Репетиция</button><button className="primary" disabled={!status?.ready||busy} onClick={start}>{busy?'Готовим награждение…':'Награждение'}</button></div><p className="small muted">Файлы голосов: <strong>{status?.importedFiles??'—'} / {REQUIRED_VOTE_FILES}</strong></p><p className="small muted">Репетиция использует случайные голоса. Награждение откроется после импорта файлов от всех {REQUIRED_VOTE_FILES} голосующих.</p>{error&&<p className="notice error" role="alert">{error}</p>}</div>;
}
