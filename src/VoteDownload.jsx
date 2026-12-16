import React,{useState} from 'react';
import {allVotesComplete} from '../shared/vote-file.js';
import './offline-votes.css';
export function downloadVoteFile(file){
 const blob=new Blob([JSON.stringify(file,null,2)],{type:'application/json;charset=utf-8'});
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download='chekhov-slay-'+file.voter.id+'.json';
 document.body.appendChild(anchor);anchor.click();anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function VoteDownload({state,api}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[downloaded,setDownloaded]=useState(false);
 if(!allVotesComplete(state))return null;
 async function download(){
  setBusy(true);setError('');
  try{const file=await api('/export');if(file.voter.id!==state.user.id)throw new Error('Аккаунт изменился. Обнови страницу перед скачиванием.');downloadVoteFile(file);setDownloaded(true);}catch(error){setError(error.message);}finally{setBusy(false);}
 }
 return <div className="vote-download"><button type="button" className="vote-download-button" onClick={download} disabled={busy}>{busy?'Готовим файл…':'↓ Скачать мои голоса'}</button><p>{downloaded?'Файл подготовлен. Отправь его организатору.':'Скачай файл с голосами и отправь организатору.'}</p>{error&&<p className="vote-download-error" role="alert">{error}</p>}</div>;
}
