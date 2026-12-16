import React,{useState} from 'react';
import {OFFLINE_MODE,importBrowserUsers} from './offline-client.js';
export function saveJson(value,filename){
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json;charset=utf-8'}));
 const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function UsersBackupImport({onImported}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!OFFLINE_MODE)return null;
 async function apply(file){
  setBusy(true);setError('');
  try{if(file.size>16000000)throw new Error('Бэкап слишком большой.');const result=await importBrowserUsers(JSON.parse(await file.text()));onImported?.(result);}
  catch(error){setError(error.message);}finally{setBusy(false);}
 }
 return <div className="users-backup-import"><label className="file-button">{busy?'Загружаем…':'Загрузить пользователей из JSON'}<input type="file" accept=".json,application/json" disabled={busy} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)apply(file);}}/></label>{error&&<p role="alert" className="notice error">{error}</p>}</div>;
}
export function UsersBackupExport({api}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function download(){setBusy(true);setError('');try{saveJson(await api('/admin/users-backup'),'users.json');}catch(error){setError(error.message);}finally{setBusy(false);}}
 return <div><button type="button" className="secondary" disabled={busy} onClick={download}>{busy?'Готовим бэкап…':'↓ Скачать бэкап пользователей'}</button>{error&&<p className="notice error" role="alert">{error}</p>}</div>;
}
