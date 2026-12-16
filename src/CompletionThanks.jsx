import {VoteDownload} from './VoteDownload.jsx';
import {allVotesComplete} from '../shared/vote-file.js';
import React,{useEffect,useRef,useState} from 'react';
import './completion-thanks.css';

const dismissedInSession=new Set();
export function CompletionThanks({state,api}){
 const storageKey='awards-thanks:'+(state.eventId||'2026')+':'+state.user.id;
 const [dismissed,setDismissed]=useState(()=>{
  if(dismissedInSession.has(storageKey))return true;
  try{return localStorage.getItem(storageKey)==='1';}catch{return false;}
 });
 const dialog=useRef(null);
 const complete=allVotesComplete(state);
 const show=complete&&!dismissed;
 useEffect(()=>{
  if(!show)return;
  const element=dialog.current;
  element.showModal();
  return()=>{if(element.open)element.close();};
 },[show]);
 useEffect(()=>{
  const changed=event=>{if(event.key===storageKey&&event.newValue==='1')setDismissed(true);};
  window.addEventListener('storage',changed);
  return()=>window.removeEventListener('storage',changed);
 },[storageKey]);
 function dismiss(){
  dismissedInSession.add(storageKey);
  try{localStorage.setItem(storageKey,'1');}catch{}
  setDismissed(true);
 }
 if(!show)return null;
 return <dialog ref={dialog} className="completion-thanks" aria-labelledby="completion-thanks-title" aria-describedby="completion-thanks-description" onCancel={event=>{event.preventDefault();dismiss();}}>
  <button type="button" className="thanks-close" aria-label="Закрыть благодарность" onClick={dismiss}>×</button>
  <div className="thanks-seal" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><path d="m13 24 7 7 15-16"/></svg></div>
  <span className="thanks-kicker">ЧЕХОВ SLAY</span>
  <h2 id="completion-thanks-title">Спасибо, бро!</h2>
  <p id="completion-thanks-description">Все восемь голосов учтены.<br/>Увидимся на награждении!</p>
  <VoteDownload state={state} api={api}/>
  <button type="button" className="thanks-done" onClick={dismiss}>Кайф, жду награждения</button>
 </dialog>;
}
