import React,{useState} from 'react';
import {OfflineTools} from './OfflineTools.jsx';
import {AwardsLaunch} from './AwardsLaunch.jsx';
export function BrowserUsersAdmin({state,api,send,refresh,onCeremony}){
 const [tab,setTab]=useState('people');
 return <section className="admin"><div className="page-heading"><div><p className="eyebrow">ЗА КУЛИСАМИ</p><h1>Пульт праздника.</h1></div><span className={'status-pill '+(state.closed?'closed':'')}>{state.closed?'Итоги зафиксированы':'Собираем голоса'}</span></div>
 <div className="admin-tabs">{[['people','Участники'],['files','Файлы голосов'],['show','Награждение']].map(([key,title])=><button type="button" key={key} className={tab===key?'active':''} onClick={()=>setTab(key)}>{title}</button>)}</div>
 {tab==='people'&&<div className="browser-user-list">{(state.users||[]).map(person=><div key={person.id}><span className="avatar">{person.avatar?<img src={person.avatar} alt=""/>:person.name.slice(0,1)}</span><strong>{person.name}</strong><span>{person.login}</span><small>{person.role==='root'?'Организатор':person.role==='voter'?'Только голосует':'Номинант и голосующий'}</small></div>)}</div>}
 {tab==='files'&&<><p className="muted small">Загруженные голоса остаются в этом браузере организатора.</p><OfflineTools api={api} send={send} refresh={refresh}/></>}
 {tab==='show'&&<AwardsLaunch api={api} refresh={refresh} onStart={onCeremony}/>}
 </section>;
}
