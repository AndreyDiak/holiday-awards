import {AwardsLaunch} from './AwardsLaunch.jsx';
import {AvatarPicker} from './AvatarPicker.jsx';
import {CeremonyTree} from './CeremonyTree.jsx';
import {OFFLINE_MODE,offlineApi,currentVoteId} from './offline-client.js';
import {UsersBackupImport,UsersBackupExport} from './UsersBackup.jsx';
import {BrowserUsersAdmin} from './BrowserUsersAdmin.jsx';
import {VoteDownload} from './VoteDownload.jsx';
import {OfflineTools} from './OfflineTools.jsx';
import {allVotesComplete} from '../shared/vote-file.js';
import { CompletionThanks } from './CompletionThanks.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BallotPage } from './BallotPage.jsx';
import './styles.css';
import './voting.css';
import './card-fonts.css';
import './card-depth.css';
import './card-ornaments.css';
import './card-volume.css';
import './login.css';
import './garland-lights.css';
import './avatar-picker.css';
import './completed-vote.css';
import { useBackgroundMusic } from './music-controller.js';
import { MusicPlayer } from './BackgroundMusic.jsx';
import { RowGarlands } from './RowGarlands.jsx';
import { usePhotoMemories, MemoryBackdrop, FestiveGarland, PhotoGarland } from './PhotoMemories.jsx';

async function api(path, options = {}) {
 if(OFFLINE_MODE)return offlineApi(path,options);
 const response = await fetch('/api' + path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
 const body = await response.json();
 if (!response.ok) throw new Error(body.error || 'Не удалось выполнить запрос.');
 return body;
}
const send = (method, body) => ({ method, body: JSON.stringify(body) });
function Avatar({ person, className = '' }) {
 return <span className={'avatar ' + className} style={{'--hue': ((person?.id || 1)*57)%360}}>{person?.avatar ? <img src={person.avatar} alt="" /> : <span>{person?.name?.slice(0,1).toUpperCase() || '✦'}</span>}</span>;
}
function Notice({ children, error = false }) { return children ? <div className={'notice ' + (error ? 'error' : '')} role={error ? 'alert' : 'status'}>{children}</div> : null; }
function Modal({ title, children, onClose, wide=false }) {
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return ()=>{if(dialog.open)dialog.close();};},[]);
 return <dialog ref={ref} className={'modal '+(wide?'wide':'')} onCancel={e=>{e.preventDefault();onClose();}} aria-labelledby="modal-title">
  <div className="modal-head"><h2 id="modal-title">{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Закрыть окно">×</button></div>{children}
 </dialog>;
}
function Login({ onLogin,onUsersImported }) {
 const [error,setError]=useState(''), [busy,setBusy]=useState(false),[showPassword,setShowPassword]=useState(false);
 async function submit(e){
  e.preventDefault();setBusy(true);setError('');
  const data=new FormData(e.currentTarget);
  try{onLogin(await api('/login',send('POST',{login:data.get('login'),password:data.get('password')})));}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <main className="login-page"><div className="login-art"><a className="brand" href="/">✳ Чехов SLAY</a><p className="eyebrow">НОВОГОДНЯЯ ПРЕМИЯ • 2026</p><h1>Чехов <em>SLAY</em></h1><div className="ornament">✳</div><p>Наш год. Наши герои.<br/>Каждому — свой момент славы.</p><span className="login-bottom">8 человек · 8 номинаций · одна большая тусовка</span></div>
 <section className="login-panel" aria-labelledby="login-title"><CardTinsel/><span className="card-ornament login-ornament" aria-hidden="true"><span className="ornament-string"/><span className="ornament-loop"/><span className="ornament-cap"/><span className="ornament-ball"><svg className="ornament-snowflake" viewBox="0 0 64 64" fill="none"><path d="M32 10v44M13 21l38 22M13 43l38-22M25 15l7 7 7-7M25 49l7-7 7 7M14 30l10-3-1-10M50 34l-10 3 1 10M14 34l10 3-1 10M50 30l-10-3 1-10"/></svg></span></span><div className="login-ticket-meta"><span>ЧЕХОВ SLAY · НОВОГОДНЯЯ ПРЕМИЯ</span></div><div className="login-form-heading"><h2 id="login-title">Ты в списке.</h2></div><form onSubmit={submit} aria-busy={busy}><label>Логин<input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={32} placeholder="Твой логин" disabled={busy}/></label><div className="login-password-field"><label htmlFor="login-password">Пароль</label><div className="login-password-input"><input id="login-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" required maxLength={128} placeholder="Твой секретный код" disabled={busy}/><button type="button" className="login-reveal" onClick={()=>setShowPassword(value=>!value)} aria-pressed={showPassword} aria-label={showPassword?'Скрыть пароль':'Показать пароль'} disabled={busy}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{showPassword&&<path d="m3 3 18 18"/>}</svg></button></div></div><Notice error>{error}</Notice><button className="primary full login-submit" disabled={busy}><span>{busy?'Входим…':'Войти в тусовку'}</span><span aria-hidden="true">↗</span></button></form><UsersBackupImport onImported={onUsersImported}/></section></main>;
}
function CardTinsel() {
 return <span className="card-tinsel" aria-hidden="true"><svg viewBox="0 0 300 36" preserveAspectRatio="none" fill="none">
  <path className="tinsel-core" d="M0 12Q75 18 150 12T300 12"/>
  {Array.from({length:72},(_,i)=>{
   const x=4+i*4.1, y=12+3*Math.sin(i*.22), lean=i%2?3:-3;
   const upper=6+(i*11)%8, lower=6+(i*5)%9;
   return <path key={i} className={'tinsel-strand '+(i%5===0?'tinsel-gold':i%3===0?'tinsel-light':'tinsel-green')} d={'M'+x+' '+y+'l'+lean+' -'+upper+'M'+x+' '+y+'l'+(-lean)+' '+lower}/>;
  })}
  {[22,72,126,185,239,281].map((x,i)=><circle className="tinsel-glint" key={x} cx={x} cy={8+(i*7)%13} r={i%2?.8:1}/>) }
 </svg></span>;
}

function NominationCard({ nomination, voted, closed, onSelect, topChoice }) {
 const face=useRef(null), pointerFrame=useRef(0);
 useEffect(()=>()=>cancelAnimationFrame(pointerFrame.current),[]);
 function tilt(event){
  if(event.pointerType!=='mouse'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const rect=event.currentTarget.getBoundingClientRect();
  const x=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));
  const y=Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height));
  cancelAnimationFrame(pointerFrame.current);
  pointerFrame.current=requestAnimationFrame(()=>{
   if(!face.current)return;
   const style=face.current.parentElement.style;
   style.setProperty('--card-rx',((.5-y)*10+6).toFixed(2)+'deg');
   style.setProperty('--card-ry',((x-.5)*16).toFixed(2)+'deg');
   style.setProperty('--card-light-x',(x*100).toFixed(1)+'%');
   style.setProperty('--card-light-y',(y*100).toFixed(1)+'%');
   style.setProperty('--shadow-x',(.8+(x-.5)*.8).toFixed(2)+'rem');
   style.setProperty('--shadow-y',(1.2+(y-.5)*.6).toFixed(2)+'rem');
  });
 }
 function resetTilt(){
  cancelAnimationFrame(pointerFrame.current);
  for(const name of ['--card-rx','--card-ry','--card-light-x','--card-light-y','--shadow-x','--shadow-y'])face.current?.parentElement.style.removeProperty(name);
 }
 const action=voted?'Мой топ-3':closed?'Посмотреть рейтинг':'Проголосовать';
 return <div className="nomination-scene ticket-scene" onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt}>
  <span className="ticket-string-lights" aria-hidden="true"><i/><i/></span>
  <span className="card-cast-shadow" aria-hidden="true"/>
  <button ref={face} className={'nomination-card photo-ticket square-tag'+(voted?' is-voted':'')+(nomination.title.length>38?' long-title':'')+(nomination.title.length>58?' very-long-title':'')+(nomination.category?' has-category':'')} onClick={()=>onSelect(nomination)} aria-label={action+' — '+nomination.title}>
   <span className="card-solid" aria-hidden="true"><span className="solid-back"/><span className="solid-edge solid-left"/><span className="solid-edge solid-right"/><span className="solid-edge solid-top"/><span className="solid-edge solid-bottom"/></span>
   <CardTinsel/>
   <span className={'card-ornament ornament-'+['berry','gold','pine','pearl'][(nomination.id-1)%4]} data-ornament-slot={(nomination.id*5+3)%8} aria-hidden="true">
    <span className="ornament-string"/><span className="ornament-loop"/><span className="ornament-cap"/>
    <span className="ornament-ball"><svg className="ornament-snowflake" viewBox="0 0 64 64" fill="none"><path d="M32 10v44M13 21l38 22M13 43l38-22M25 15l7 7 7-7M25 49l7-7 7 7M14 30l10-3-1-10M50 34l-10 3 1 10M14 34l10 3-1 10M50 30l-10-3 1-10"/></svg></span>
   </span>
   {nomination.category&&<span className="ticket-category">{nomination.category}</span>}
   {voted&&<span className="ticket-complete"><span aria-hidden="true">✓</span> Голос учтён</span>}
   {voted&&topChoice&&<span className="ticket-first-choice" data-side={nomination.title.includes('Мне похуй')?'left':'right'} role="img" aria-label={'Твой №1 — '+topChoice.name}><Avatar person={topChoice}/></span>}
   <h3>{nomination.title}</h3>
   <span className="card-bottom">{action}</span>
  </button>
 </div>;
}

function Board({state,memories,onSelect}){
 const sectionRef=useRef(null), gridRef=useRef(null);
 return <div className="voting-board"><CompletionThanks key={(state.eventId||'2026')+':'+state.user.id} state={state} api={api}/><section className="hero"><div><p className="eyebrow">НАШ ГОД. НАШИ ГЕРОИ.</p><h1>Чехов <em>SLAY</em></h1><p className="intro">Новогодняя премия для своих. Каждому — свой момент славы.</p><div className="hero-tags"><span>✦ Каждому по награде</span><span>♡ Комментарии приветствуются</span></div></div></section>
 <section className="nomination-section" ref={sectionRef}><RowGarlands sectionRef={sectionRef} gridRef={gridRef} memories={memories}/><div className="nomination-grid" ref={gridRef}>{state.nominations.map(n=>{
 const ballot=state.ballots.find(b=>b.nominationId===n.id), voted=Boolean(ballot);
 const topChoice=state.participants.find(p=>p.id===ballot?.ranking[0]?.userId);
 return <NominationCard key={n.id} nomination={n} voted={voted} closed={state.closed} topChoice={topChoice} onSelect={onSelect}/>;
 })}</div></section>
 {allVotesComplete(state)&&<section className="vote-export-panel"><VoteDownload state={state} api={api}/></section>}
 <PhotoGarland memories={memories} placement="bottom"/>
</div>;
}
function PersonEditor({person,run,closed}){
 const [name,setName]=useState(person.name),[password,setPassword]=useState(''),[choosing,setChoosing]=useState(false);
 const [avatarBusy,setAvatarBusy]=useState(false),[avatarError,setAvatarError]=useState('');
 async function choose(filename){
  setAvatarBusy(true);setAvatarError('');
  try{await api('/admin/participants/'+person.id+'/avatar',send('PUT',{filename}));setChoosing(false);await run(async()=>{});}
  catch(e){setAvatarError(e.message);}finally{setAvatarBusy(false);}
 }
 return <><form className="person-edit" onSubmit={e=>{e.preventDefault();run(async()=>{await api('/admin/participants/'+person.id,send('PATCH',{name,password}));setPassword('');});}}>
 <div className="person-editor-heading"><div className="person-editor-identity"><Avatar person={person}/><div><strong>{person.name}</strong><span>Логин: {person.login}</span></div></div><button type="button" className="secondary person-photo-action" disabled={closed} onClick={()=>{setAvatarError('');setChoosing(true);}}>Выбрать фото</button></div>
 <div className="person-editor-fields"><label>Имя<input value={name} onChange={e=>setName(e.target.value)} maxLength={60} required/></label><label>Новый пароль<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} maxLength={128} placeholder="Оставь пустым, чтобы не менять" autoComplete="new-password"/></label><button className="primary person-save-action">Сохранить</button></div></form>
 {choosing&&<Modal title={'Фото для '+person.name} onClose={()=>{if(!avatarBusy)setChoosing(false);}} wide><Notice error>{avatarError}</Notice><AvatarPicker person={person} api={api} onChoose={choose} disabled={avatarBusy}/>{person.avatar&&<button type="button" className="secondary avatar-clear" disabled={avatarBusy} onClick={()=>choose(null)}>Убрать аватарку</button>}</Modal>}</>;
}
function Admin({state,refresh,onCeremony}){
 const [tab,setTab]=useState('people'),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);


 async function run(action){
  setBusy(true);setError('');setMessage('');
  try{await action();await refresh();setMessage('Сохранено.');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const electorate=state.voters||state.participants;
 const guests=electorate.filter(person=>person.role==='voter');

 return <section className="admin"><div className="page-heading"><div><p className="eyebrow">ЗА КУЛИСАМИ</p><h1>Пульт праздника.</h1><p className="muted">Собери своих, настрой номинации и приготовь момент славы.</p></div><span className={'status-pill '+(state.closed?'closed':'')}>{state.closed?'Голосование закрыто':'Голосование открыто'}</span></div>
 <div className="admin-tabs">{[['people','Участники'],['files','Файлы голосов'],['show','Награждение']].map(([key,title])=><button key={key} className={tab===key?'active':''} onClick={()=>{setTab(key);setMessage('');setError('');}}>{title}</button>)}</div>
 <Notice error>{error}</Notice><Notice>{message}</Notice><fieldset className="admin-body" disabled={busy}>
 {tab==='people'&&<><div className="users-backup-toolbar"><UsersBackupExport api={api}/></div><div className="section-heading"><h2>Номинанты <span className="muted">{state.participants.length}/8</span></h2><span>Аватарки из общей коллекции</span></div><p className="muted small">Передай каждому его логин и пароль лично. Имена и аватарки можно менять до закрытия. Состав номинантов фиксируется с первым голосом. Пользователей, которые только голосуют, можно добавлять до закрытия.</p>
 {state.participants.map(p=><PersonEditor key={p.id} person={p} run={run} closed={state.closed}/>)}
 {guests.length>0&&<div className="guest-voters"><h2>Только голосуют <span className="muted">{guests.length}</span></h2>{guests.map(p=><PersonEditor key={p.id} person={p} run={run} closed={state.closed}/>)}</div>}
 {<form className="create-person" onSubmit={e=>{e.preventDefault();const form=e.currentTarget,d=new FormData(form);run(async()=>{await api('/admin/participants',send('POST',Object.fromEntries(d)));form.reset();});}}><h3>Добавить пользователя</h3><div className="form-grid"><label>Участие<select name="role" defaultValue={state.participants.length>=8?'voter':'participant'} key={state.participants.length>=8?'voter':'participant'}><option value="participant" disabled={state.participants.length>=8}>Номинант и голосующий</option><option value="voter">Только голосует</option></select></label><label>Имя<input name="name" required maxLength={60} placeholder="Как зовём в компании"/></label><label>Логин<input name="login" required pattern="[a-zA-Z0-9_-]{2,32}" minLength={2} maxLength={32} placeholder="Латиница, цифры, _ или -"/></label><label>Пароль<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Не короче 8 символов"/></label><button className="primary">Добавить в тусовку</button></div></form>}</>}
 {tab==='files'&&<OfflineTools api={api} send={send} refresh={refresh}/>}
 {tab==='show'&&<AwardsLaunch api={api} refresh={refresh} onStart={onCeremony}/>}
 </fieldset></section>;
}
function fanfare(){
 try{
 const Context=window.AudioContext||window.webkitAudioContext,ctx=new Context();
 ctx.resume();
 [523.25,659.25,783.99,1046.5,783.99,1046.5].forEach((freq,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.16;osc.type='triangle';osc.frequency.value=freq;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.13,t+.02);gain.gain.exponentialRampToValueAtTime(.001,t+.42);osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.45);});
 setTimeout(()=>ctx.close(),2200);
 }catch{}
}
function App(){
 const [voteId,setVoteId]=useState(currentVoteId);
 function navigateVote(id=null){const path=OFFLINE_MODE?window.location.pathname+window.location.search+(id?'#/vote/'+id:'#/'):(id?'/vote/'+id:'/');window.history.pushState({},'',path);setVoteId(id);setPage('vote');}
 useEffect(()=>{const back=()=>{setVoteId(currentVoteId());setPage('vote');};window.addEventListener('popstate',back);window.addEventListener('hashchange',back);return()=>{window.removeEventListener('popstate',back);window.removeEventListener('hashchange',back);};},[]);

 const [ceremonyMode,setCeremonyMode]=useState('rehearsal');
 const [user,setUser]=useState(null),[state,setState]=useState(null),[loading,setLoading]=useState(true),[page,setPage]=useState('vote'),[error,setError]=useState('');
 const memories=usePhotoMemories(!loading&&(!user||Boolean(state&&page==='vote')));
 const music=useBackgroundMusic(!loading&&page!=='ceremony');
 async function refresh(){
  try{const next=await api('/state');setState(next);setUser(next.user);}
  catch(e){setError(e.message);throw e;}
 }
 useEffect(()=>{api('/me').then(async u=>{setUser(u);await refresh();}).catch(e=>{if(e.message!=='Сначала войди в аккаунт.')setError(e.message);}).finally(()=>setLoading(false));},[]);
 async function login(u){setUser(u);setError('');try{await refresh();}catch{}}
 async function logout(){try{await api('/logout',send('POST',{}));setUser(null);setState(null);navigateVote();setError('');}catch(e){setError(e.message);}}
 if(loading)return <div className="loading" role="status">✳ Собираем своих…</div>;
 if(!user)return <div className="memory-layout login-film" data-effects-paused={memories.paused}><MemoryBackdrop memories={memories}/><Notice error>{error}</Notice><Login onLogin={login} onUsersImported={()=>{setUser(null);setState(null);setError('');navigateVote();}}/><MusicPlayer music={music}/></div>;
 if(!state)return <main className="shell"><Notice error>{error}</Notice><button className="primary" onClick={()=>refresh().catch(()=>{})}>Повторить загрузку</button><button className="secondary" onClick={logout}>Выйти</button><MusicPlayer music={music}/></main>;
 if(page==='ceremony'&&user.role==='root')return <CeremonyTree state={state} mode={ceremonyMode} api={api} fanfare={fanfare} onClose={()=>{if(document.fullscreenElement)document.exitFullscreen?.();setPage('admin');}}/>;
 return <div className={'memory-layout layout-'+memories.mode} data-effects-paused={memories.paused}>{page==='vote'&&<MemoryBackdrop memories={memories}/>}<main className={'shell '+(page==='vote'?(voteId?'ballot-shell':'board-shell'):'')}>{!(page==='vote'&&voteId)&&<header>{page==='vote'&&<><FestiveGarland/>{!voteId&&<PhotoGarland memories={memories} placement="top"/>}</>}<a className="brand" href="/" onClick={e=>{e.preventDefault();navigateVote();}}>✳ Чехов SLAY</a><nav aria-label="Основная навигация">{user.role==='root'&&<><button className={page==='vote'?'active':''} onClick={()=>navigateVote()}>Номинации</button><button className={page==='admin'?'active':''} onClick={()=>setPage('admin')}>Организатор</button></>}</nav><div className="user-menu"><Avatar person={user}/><span>{user.name}</span><button onClick={logout}>Выйти</button></div></header>}<Notice error>{error}</Notice>{page==='admin'&&user.role==='root'?(OFFLINE_MODE?<BrowserUsersAdmin state={state} api={api} onImported={logout}/>:<Admin state={state} refresh={refresh} onCeremony={mode=>{setCeremonyMode(mode);setPage('ceremony');}}/>):voteId?(state.nominations.some(n=>n.id===voteId)?<BallotPage key={voteId+':'+user.id} nomination={state.nominations.find(n=>n.id===voteId)} state={state} onClose={()=>navigateVote()} refresh={refresh} api={api} send={send}/>:<section className="ballot-page"><h1>Номинация не найдена</h1><button className="secondary" onClick={()=>navigateVote()}>Все номинации</button></section>):<Board state={state} memories={memories} onSelect={n=>navigateVote(n.id)}/>}</main><MusicPlayer music={music}/></div>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
