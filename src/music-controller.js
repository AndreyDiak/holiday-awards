import { useEffect, useRef, useState } from 'react';

const volumeKey='chekhov-slay-music-volume';
function savedVolume(){
 try{
  const saved=localStorage.getItem(volumeKey);
  if(saved===null)return 14;
  const number=Number(saved);
  return Number.isFinite(number)?Math.max(0,Math.min(100,number)):14;
 }catch{return 14;}
}
export function useBackgroundMusic(enabled){
 const audioRef=useRef(null), enabledRef=useRef(enabled);
 const attempted=useRef(false), manualPause=useRef(false), starting=useRef(false);
 const requestId=useRef(0), unlockCleanup=useRef(null);
 enabledRef.current=enabled;
 const [playing,setPlaying]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [volume,setVolume]=useState(savedVolume);

 function clearUnlock(){
  unlockCleanup.current?.();
  unlockCleanup.current=null;
 }
 function waitForGesture(){
  if(unlockCleanup.current||manualPause.current||!enabledRef.current)return;
  const resume=()=>{if(enabledRef.current&&!manualPause.current)void start(true);};
  window.addEventListener('pointerdown',resume,true);
  window.addEventListener('keydown',resume,true);
  unlockCleanup.current=()=>{
   window.removeEventListener('pointerdown',resume,true);
   window.removeEventListener('keydown',resume,true);
  };
 }
 async function start(automatic){
  const audio=audioRef.current;
  if(!audio||starting.current||!enabledRef.current||manualPause.current)return;
  const id=++requestId.current;
  starting.current=true;setBusy(true);setError('');
  try{
   if(audio.error)audio.load();
   await audio.play();
   if(id!==requestId.current||audio!==audioRef.current||!enabledRef.current||manualPause.current){audio.pause();return;}
   clearUnlock();
  }catch(failure){
   if(id!==requestId.current||audio!==audioRef.current)return;
   if(failure.name==='NotAllowedError'&&automatic)waitForGesture();
   else if(failure.name!=='AbortError')setError('Не удалось включить музыку. Нажми ещё раз.');
  }finally{
   if(id===requestId.current){starting.current=false;setBusy(false);}
  }
 }
 useEffect(()=>{
  const audio=new Audio();
  audio.preload='auto';audio.loop=true;audio.volume=volume/100;
  audio.src=(import.meta.env?.BASE_URL||'/')+'audio/winter-evening.wav';
  audioRef.current=audio;attempted.current=false;starting.current=false;
  const started=()=>{
   if(!enabledRef.current||manualPause.current){audio.pause();return;}
   if(audio===audioRef.current)setPlaying(true);
  };
  const paused=()=>{if(audio===audioRef.current)setPlaying(false);};
  const failed=()=>{
   if(audio!==audioRef.current)return;
   setPlaying(false);setBusy(false);starting.current=false;
   setError('Не удалось загрузить музыку. Попробуй ещё раз.');
  };
  audio.addEventListener('playing',started);
  audio.addEventListener('pause',paused);
  audio.addEventListener('error',failed);
  return ()=>{
   requestId.current++;starting.current=false;clearUnlock();
   audio.removeEventListener('playing',started);
   audio.removeEventListener('pause',paused);
   audio.removeEventListener('error',failed);
   audio.pause();audio.removeAttribute('src');audio.load();audioRef.current=null;
  };
 },[]);
 useEffect(()=>{
  if(audioRef.current)audioRef.current.volume=volume/100;
  try{localStorage.setItem(volumeKey,String(volume));}catch{}
 },[volume]);
 useEffect(()=>{
  if(!enabled){
   requestId.current++;starting.current=false;clearUnlock();
   audioRef.current?.pause();setPlaying(false);setBusy(false);
  }else if(!attempted.current){
   attempted.current=true;
   void start(true);
  }
 },[enabled]);
 function toggle(){
  const audio=audioRef.current;
  if(!audio||!enabledRef.current)return;
  setError('');
  if(!audio.paused||starting.current){
   manualPause.current=true;requestId.current++;starting.current=false;
   clearUnlock();audio.pause();setPlaying(false);setBusy(false);
   return;
  }
  manualPause.current=false;attempted.current=true;
  return start(false);
 }
 return {playing,busy,error,volume,toggle,setVolume:value=>setVolume(Math.max(0,Math.min(100,Number(value)||0)))};
}
