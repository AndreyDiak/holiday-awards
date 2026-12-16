import {COMMENT_LIMIT} from '../shared/ballot-comments.js';
import {RANK_LIMIT,RANK_POINTS,canVote} from '../shared/voting-rules.js';
import React,{useEffect,useRef,useState} from 'react';
import {DndContext,MouseSensor,TouchSensor,KeyboardSensor,DragOverlay,useDraggable,useDroppable,useSensor,useSensors,pointerWithin,rectIntersection} from '@dnd-kit/core';
import {restoreDraft,placeParticipant,shuffledParticipants} from './ballot-model.js';
import './ballot-page.css';
import './ballot-festive.css';

function Portrait({person}) {
 return <span className="ballot-portrait" style={{'--portrait-hue':person.id*57%360}}>{person.avatar?<img src={person.avatar} alt="" draggable={false}/>:person.name.slice(0,1).toUpperCase()}</span>;
}
function Person({person,disabled,selected,onSelect,compact=false}) {
 const {attributes,listeners,setNodeRef,isDragging}=useDraggable({id:'person:'+person.id,data:{userId:person.id},disabled});
 return <button type="button" ref={setNodeRef} {...attributes} {...listeners} disabled={disabled} onClick={()=>onSelect(person.id)} onContextMenu={event=>event.preventDefault()} aria-pressed={selected} className={'ballot-person '+(compact?'compact ':'')+(selected?'selected ':'')+(isDragging?'in-flight':'')} aria-label={person.name+' — выбрать или перетащить'}><Portrait key={person.id} person={person}/><strong>{person.name}</strong><span className="person-grip" aria-hidden="true">⠿</span></button>;
}
function RankSlot({total,index,person,disabled,selected,onSelect,onPlace,onRemove}) {
 const {setNodeRef,isOver}=useDroppable({id:'slot:'+index,data:{index},disabled});
 return <li className={'ballot-slot '+(isOver?'drop-hover ':'')+(person?'occupied':'empty')}>
  <div className="slot-line"><span className="slot-number"><b>{index+1}</b><small>место</small></span>
  <div ref={setNodeRef} className="slot-content">
   {person?<Person person={person} disabled={disabled} selected={selected===person.id} onSelect={id=>selected!==null&&selected!==id?onPlace(index):onSelect(id)}/>:<button type="button" className="empty-slot" disabled={disabled||selected===null} onClick={()=>onPlace(index)} aria-label={'Поставить выбранного участника на место '+(index+1)}><span aria-hidden="true">+</span></button>}
  </div>

  <span className="slot-points"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.8 6.1 6.7.7-5 4.5 1.4 6.7-5.9-3.4-5.9 3.4 1.4-6.7-5-4.5 6.7-.7Z"/></svg><b>{RANK_POINTS[index]}</b><small>балл{RANK_POINTS[index]===1?'':RANK_POINTS[index]<5?'а':'ов'}</small></span>
  <button type="button" disabled={!person||disabled} style={{visibility:person&&!disabled?'visible':'hidden'}} className="slot-remove" onClick={()=>onRemove(person.id)} aria-label={person?'Вернуть '+person.name+' в список':undefined}>×</button></div>
 </li>;
}
function ParticipantPool({children,disabled,actions}) {
 const {setNodeRef,isOver}=useDroppable({id:'pool',disabled});
 return <div className="ballot-casting-column"><div className="casting-heading"><span className="ballot-kicker">Звёзды этого вечера</span><h2>Все свои</h2></div><aside ref={setNodeRef} className={'ballot-casting '+(isOver?'drop-hover':'')}>{children}</aside>{actions}</div>;
}
export function BallotPage({nomination,state,onClose,refresh,api,send}) {
 const candidates=state.participants.filter(p=>p.id!==state.user.id);
 const total=RANK_LIMIT;
 const saved=state.ballots.find(b=>b.nominationId===nomination.id);
 const storageKey='awards-draft:'+(state.eventId?state.eventId+':':'')+state.user.id+':'+nomination.id;
 const editable=!saved&&!state.closed&&canVote(state.user)&&state.participants.length===8;
 const [draft,setDraft]=useState(()=>{let raw=null;if(editable)try{raw=localStorage.getItem(storageKey);}catch{}return restoreDraft(raw,state.participants,saved?.ranking,state.user.id,saved?.comment);});
 const [selected,setSelected]=useState(null),[active,setActive]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [dragSize,setDragSize]=useState(null);
 const heading=useRef(null);
 const sensors=useSensors(useSensor(MouseSensor,{activationConstraint:{distance:7}}),useSensor(TouchSensor,{activationConstraint:{delay:200,tolerance:8}}),useSensor(KeyboardSensor));
 const count=draft.slots.filter(id=>id!==null).length,disabled=!editable||busy;
 useEffect(()=>{heading.current?.focus();window.scrollTo?.(0,0);},[]);
 useEffect(()=>{if(editable)try{localStorage.setItem(storageKey,JSON.stringify(draft));}catch{}},[draft,editable,storageKey]);
 const person=id=>candidates.find(p=>p.id===id);
 function place(id,index){if(disabled||!person(id))return;setDraft(old=>({...old,slots:placeParticipant(old.slots,id,index)}));setSelected(null);setMessage(index===null?'Участник вернулся в список.':person(id).name+' — место '+(index+1));}
 async function save(){
  if(disabled||count!==total||total!==RANK_LIMIT)return;
  setBusy(true);setError('');
  try{await api('/ballots/'+nomination.id,send('PUT',{ranking:draft.slots.map(userId=>({userId})),comment:draft.comment}));await refresh();try{localStorage.removeItem(storageKey);}catch{}onClose();}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <section className="ballot-page">
 <div className="ballot-topline"><button className="ballot-back" onClick={onClose}>← Все номинации</button><span className="ballot-kicker">{nomination.category||'Новогодняя номинация'}</span></div>
 <div className="ballot-page-head"><div><h1 ref={heading} tabIndex={-1}>{nomination.title}</h1><p className="ballot-description">{nomination.description}</p></div></div>
 {!editable&&<p className="ballot-notice" role="status">{saved?'Голос учтён. Этот топ-3 сохранён и больше не меняется.':state.closed?'Голосование закрыто. Здесь можно посмотреть свой рейтинг.':state.user.role==='root'?'Предпросмотр для организатора. Голосуют аккаунты участников.':'Организатор собирает всех восьмерых. Скоро можно будет голосовать.'}</p>}
 <DndContext sensors={sensors} collisionDetection={args=>{const hits=pointerWithin(args);return hits.length?hits:rectIntersection(args);}} onDragStart={({active})=>{setActive(active.data.current.userId);const rect=active.rect.current.initial;setDragSize(rect?{width:rect.width,height:rect.height}:null);setSelected(null);}} onDragCancel={()=>setActive(null)} onDragEnd={({active,over})=>{setActive(null);if(over)place(active.data.current.userId,over.id==='pool'?null:over.data.current.index);}}>
 <div className="ballot-workspace"><div className="ballot-ranking"><div className="ranking-heading"><h2>Твой личный топ-3</h2></div><ol className="ballot-slots">{draft.slots.map((id,index)=><RankSlot total={total} key={index} index={index} person={person(id)} disabled={disabled} selected={selected} onSelect={id=>setSelected(selected===id?null:id)} onPlace={index=>place(selected,index)} onRemove={id=>place(id,null)}/>)}</ol><label className="ballot-thoughts">Мысли о своём выборе <span>необязательно</span><textarea value={draft.comment} onChange={event=>{if(!disabled)setDraft(old=>({...old,comment:event.target.value}));}} readOnly={disabled} rows={3} maxLength={COMMENT_LIMIT} placeholder="Почему именно эта тройка? Можно оставить историю или пару слов."/></label></div>
 <ParticipantPool disabled={disabled} actions={<div className="santa-lottery"><button type="button" disabled={disabled} onClick={()=>{setDraft(old=>({...old,slots:shuffledParticipants(candidates).slice(0,total)}));setSelected(null);setMessage('Дед Мороз всё решил. Но последнее слово за тобой.');}}>Пусть решит Дед Мороз</button></div>}><div className="ballot-people">{candidates.map(p=>{const rank=draft.slots.indexOf(p.id);return <div className="ballot-pool-cell" key={p.id} data-person-id={p.id}>{rank===-1?<Person person={p} disabled={disabled} selected={selected===p.id} onSelect={id=>setSelected(selected===id?null:id)}/>:<div className="ballot-pool-placeholder"><Portrait person={p}/><span className="pool-assigned-check" aria-hidden="true">✓</span><strong>{p.name}</strong><small>В топе · место {rank+1}</small></div>}</div>;})}</div></ParticipantPool></div>
 <DragOverlay dropAnimation={null}>{active!==null&&person(active)?<div className="ballot-drag-preview" style={dragSize}><Portrait person={person(active)}/><strong>{person(active).name}</strong></div>:null}</DragOverlay>
 </DndContext>
 <p className="ballot-live" role="status" aria-live="polite">{message}</p>{error&&<p className="notice error" role="alert">{error}</p>}
 <div className="ballot-save-bar"><p>{saved?'Твой голос учтён. Спасибо, бро!':!editable?'':count<total?'Выбери свою тройку — и можно сохранять.':'Всё на местах. Готов отправить голос?'}{editable&&<small>Черновик остаётся на этом устройстве. За себя голосовать нельзя.</small>}</p>{saved?<button className="secondary" onClick={onClose}>К номинациям</button>:<button className="primary" disabled={disabled||count!==total||total!==RANK_LIMIT} onClick={save}>{busy?'Сохраняем…':'Готово, это мой топ'}</button>}</div>
 </section>;
}
