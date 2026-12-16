import {RANK_POINTS} from '../shared/voting-rules.js';
import React, {useEffect, useRef, useState} from 'react';
import './ceremony-tree.css';

const POSITIONS=[
 {x:46,y:20,side:'left'}, {x:57,y:30,side:'right'},
 {x:37,y:40,side:'left'}, {x:65,y:49,side:'right'},
 {x:31,y:59,side:'left'}, {x:70,y:68,side:'right'},
 {x:41,y:77,side:'left'}, {x:59,y:85,side:'right'},
];
const COLORS=['#ad4760','#cbaa59','#4b8c83','#9c729c','#6d899c','#b36a4e','#708a58','#c19d50'];
function Portrait({person}){
 return person?.avatar?<img src={person.avatar} alt={person.name}/>:<span className="show-initial">{person?.name?.slice(0,1)||'✦'}</span>;
}
function WinterTree(){
 return <svg className="show-tree-art" viewBox="0 0 1000 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
 <defs>
  <linearGradient id="pine" x1="300" y1="100" x2="670" y2="800" gradientUnits="userSpaceOnUse"><stop stopColor="#527b60"/><stop offset=".48" stopColor="#1d493a"/><stop offset="1" stopColor="#0b2825"/></linearGradient>
  <linearGradient id="pine-front"><stop stopColor="#668c63"/><stop offset=".5" stopColor="#315b43"/><stop offset="1" stopColor="#173b31"/></linearGradient>
  <linearGradient id="star-gold" x2="1" y2="1"><stop stopColor="#fff5bd"/><stop offset=".5" stopColor="#d6ae5b"/><stop offset="1" stopColor="#8c6637"/></linearGradient>
  <radialGradient id="tree-halo"><stop stopColor="#c8a55a" stopOpacity=".18"/><stop offset="1" stopColor="#c8a55a" stopOpacity="0"/></radialGradient>
  <filter id="tree-shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="18" stdDeviation="15" floodColor="#000" floodOpacity=".5"/></filter>
 </defs>
 <ellipse cx="500" cy="470" rx="380" ry="410" fill="url(#tree-halo)"/>
 <ellipse cx="500" cy="865" rx="270" ry="22" fill="#000" opacity=".28"/>
 <path d="M480 760H520L531 859H467Z" fill="#5f4531"/>
 <g filter="url(#tree-shadow)">
 {[0,1,2,3,4,5].map(i=>{const y=104+i*102,w=72+i*42;return <g key={i}>
  <path d={`M500 ${y} Q${500-w*.38} ${y+83} ${500-w} ${y+175} Q${500-w*.65} ${y+169} ${500-w*.66} ${y+183} Q500 ${y+215} ${500+w*.68} ${y+184} L${500+w} ${y+175} Q${500+w*.35} ${y+74} 500 ${y}Z`} fill="url(#pine)"/>
  <path d={`M500 ${y+12} Q${500-w*.35} ${y+95} ${500-w+8} ${y+171} Q500 ${y+202} ${500+w-12} ${y+173} Q${500+w*.4} ${y+132} 500 ${y+12}Z`} fill="url(#pine-front)" opacity=".75"/>
  <path d={`M${500-w+12} ${y+169} Q500 ${y+199} ${500+w-12} ${y+172}`} stroke="#a8b48a" strokeOpacity=".3" strokeWidth="2"/>
 </g>;})}
 </g>
 <g stroke="#91ac7d" strokeOpacity=".21" strokeWidth="1.5">{Array.from({length:110},(_,i)=>{const y=160+(i*53%600),spread=(y-80)*.38,x=500+(((i*97)%201)-100)/100*spread;return <path key={i} d={`M${x} ${y}l-9 18m9-18 8 19`}/>;})}</g>
 <g stroke="#d7b76c" strokeOpacity=".6" strokeWidth="2">{[0,1,2,3,4].map(i=><path key={i} d={`M${440-i*39} ${210+i*126} Q500 ${285+i*126} ${558+i*40} ${210+i*126}`}/>)}</g>
 {Array.from({length:54},(_,i)=>{const row=i%5,j=Math.floor(i/5),t=j/10,x=440-row*39+(118+row*79)*t,y=210+row*126+Math.sin(t*Math.PI)*37;return <g key={i} className="show-light" style={{'--twinkle':(i%7)*.4+'s'}}><circle cx={x} cy={y} r="12" fill={['#ffe2a0','#dfa6a3','#c8dba4'][i%3]} opacity=".09"/><circle cx={x} cy={y} r="3" fill={['#ffe4a8','#e9b9a2','#dfebb4'][i%3]}/></g>;})}
 <path className="show-tree-star" d="m500 36 13 30 33 3-25 23 7 33-28-17-28 17 7-33-25-23 33-3Z" fill="url(#star-gold)"/>
 <path d="m500 49 1 36 30-12-28 18 17 22-21-19-20 19 17-25-28-15 29 10Z" fill="#fff7cf" opacity=".55"/>
 </svg>;
}

export function CeremonyTree({state,onClose,api,mode='rehearsal',fanfare=()=>{}}){
 const [results,setResults]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [selected,setSelected]=useState(null),[phase,setPhase]=useState('tree'),[opened,setOpened]=useState(()=>new Set()),[sound,setSound]=useState(true);
 const stage=useRef(null),audio=useRef(null),action=useRef(null),lastBall=useRef(null);
 useEffect(()=>{stage.current?.focus();},[]);
 function fetchResults(){return mode==='live'?api('/admin/results'):api('/admin/rehearsal',{method:'POST',body:'{}'});}
 useEffect(()=>{let active=true;fetchResults().then(data=>{if(active)setResults(data);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[api,mode]);
 useEffect(()=>{const player=audio.current;return()=>player?.pause();},[]);
 const nomination=state.nominations.find(n=>n.id===selected);
 const award=results?.result?.awards.find(a=>a.nominationId===selected);
 const winner=state.participants.find(p=>p.id===award?.userId);
 const provisional=mode!=='live'||results?.provisional;
 const total=state.nominations.length,finished=opened.size===total&&total>0;
 function back(){audio.current?.pause();setPhase('tree');setSelected(null);requestAnimationFrame(()=>lastBall.current?.focus());}
 function reveal(){if(!award||!winner)return;setPhase('opening');if(sound){if(audio.current){audio.current.currentTime=0;audio.current.play().catch(()=>fanfare());}else fanfare();}}
 useEffect(()=>{if(phase!=='opening')return;const timer=setTimeout(()=>{setOpened(previous=>new Set([...previous,selected]));setPhase('winner');},1400);return()=>clearTimeout(timer);},[phase,selected]);
 useEffect(()=>{if(phase!=='tree')action.current?.focus();},[phase]);
 useEffect(()=>{const onKey=e=>{if(e.key==='Escape'){e.preventDefault();if(phase==='tree')onClose();else back();}else if(e.code==='Space'&&e.target===stage.current){e.preventDefault();if(phase==='envelope')reveal();else if(phase==='winner')setPhase('stats');else if(phase==='stats')back();}};const node=stage.current;node?.addEventListener('keydown',onKey);return()=>node?.removeEventListener('keydown',onKey);});
 function choose(n,e){lastBall.current=e.currentTarget;setSelected(n.id);setPhase(opened.has(n.id)?'winner':'envelope');}
 function finishFullscreen(){if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});else stage.current?.requestFullscreen?.().catch(()=>setError('Не удалось включить полный экран.'));}
 const support=(award?.places||[]).reduce((sum,n)=>sum+n,0);
 const voterDirectory=new Map([...state.participants,...(state.voters||[])].map(person=>[person.id,person]));
 const supporters=RANK_POINTS.map((points,place)=>(results?.ballots||[])
  .filter(ballot=>ballot.nominationId===selected&&ballot.voterId!==winner?.id&&ballot.ranking?.findIndex(row=>row.userId===winner?.id)===place)
  .map(ballot=>voterDirectory.get(ballot.voterId)||{id:ballot.voterId,name:'Участник #'+ballot.voterId}));
 const comments=(results?.ballots||[]).filter(b=>b.nominationId===selected&&b.comment?.trim()).map(b=>b.comment.trim());
 return <div className={'award-show phase-'+phase} ref={stage} tabIndex={-1} aria-label="Церемония Чехов SLAY">
  <div className="show-snow" aria-hidden="true">{Array.from({length:25},(_,i)=><i key={i} style={{'--left':(i*41%100)+'%','--delay':-(i%13)+'s','--duration':(12+i%9)+'s'}}/>)}</div>
  <header className="show-toolbar"><button onClick={onClose} className="show-quiet">← В панель</button><span className="show-wordmark">Чехов <em>SLAY</em></span><div><button className="show-quiet" onClick={()=>{setSound(!sound);if(sound)audio.current?.pause();}} aria-pressed={sound}>{sound?'♫ Звук':'♫ Без звука'}</button><button className="show-quiet" onClick={finishFullscreen} aria-label="Переключить полный экран">⛶</button></div></header>
  <div className="show-status">{results?.simulation?'РЕПЕТИЦИЯ · СЛУЧАЙНЫЕ ГОЛОСА':provisional?'РЕПЕТИЦИЯ · ПРЕДВАРИТЕЛЬНЫЕ ИТОГИ':'НОВОГОДНЯЯ ПРЕМИЯ · 2026'}</div>
  {phase==='tree'?<main className="show-tree-view">
   <div className="show-intro"><span className="show-kicker">ВОСЕМЬ НАГРАД. ОДНА КОМПАНИЯ.</span><h1>{finished?'Вот это состав.':'У каждого — свой момент.'}</h1><p>{finished?'Все награды нашли своих. Этот год был бы другим без каждого из вас.':'Выбирай шар. За каждым — чья-то история этого года.'}</p></div>
   {error&&<div className="show-error" role="alert">{error}<button onClick={()=>{setLoading(true);setError('');fetchResults().then(setResults).catch(e=>setError(e.message)).finally(()=>setLoading(false));}}>Повторить</button></div>}
   {!loading&&!results?.result&&!error&&<p className="show-error">Для репетиции нужны восемь номинантов. Добавь их в панели организатора.</p>}
   <div className={'show-tree-canvas '+(finished?'is-finished':'')} aria-busy={loading}>
    <WinterTree/>
    {state.nominations.map((n,i)=>{const position=POSITIONS[i%8],given=opened.has(n.id),person=given?state.participants.find(p=>p.id===results?.result?.awards.find(a=>a.nominationId===n.id)?.userId):null;return <button key={n.id} className={'show-bauble side-'+position.side+(given?' is-awarded':'')} style={{'--x':position.x+'%','--mobile-x':(50+(position.x-50)*.65)+'%','--y':position.y+'%','--ball-color':COLORS[i%8],'--sway-delay':-(i*.6)+'s'}} onClick={e=>choose(n,e)} disabled={loading||!results?.result?.awards.some(a=>a.nominationId===n.id&&state.participants.some(p=>p.id===a.userId))} aria-label={given?`${n.title} — ${person?.name}. Открыть награду`:`Открыть номинацию ${n.title}`}>
     <span className="show-bauble-string"/><span className="show-bauble-cap"/><span className="show-bauble-sphere">{given?<Portrait person={person}/>:<span className="show-bauble-engraving" aria-hidden="true">✦</span>}</span>
     <span className="show-bauble-label"><small>{given?'НАГРАДА ВРУЧЕНА':String(i+1).padStart(2,'0')+' / НОМИНАЦИЯ'}</small><strong>{n.title}</strong>{given&&<em>{person?.name}</em>}</span>
    </button>;})}
   </div>
   <footer className="show-tree-footer"><span>{loading?'Готовим вечер…':finished?'Вся компания — на одной ёлке':`Вручено ${opened.size} из ${total}`}</span><div className="show-progress" aria-hidden="true">{state.nominations.map(n=><i key={n.id} className={opened.has(n.id)?'done':''}/>)}</div><span className="show-footer-note">{results?.simulation?('Смоделировано '+results.ballots.length+' рейтингов · реальные голоса не меняются'):provisional?'Можно попробовать до финала':'В любом порядке, без спешки'}</span></footer>
  </main>:<main className="show-reveal-view" key={selected}>
   <button className="show-back show-quiet" onClick={back}>← К ёлке</button>
   <span className="show-kicker">{nomination?.category||'НОМИНАЦИЯ ВЕЧЕРА'}</span><h1 className="show-award-title">{nomination?.title}</h1><p className="show-award-description">{nomination?.description}</p>
   {(phase==='envelope'||phase==='opening')?<div className={'show-envelope-scene '+(phase==='opening'?'is-opening':'')}>
    <div className="show-envelope" aria-hidden="true"><div className="show-envelope-letter">Чехов SLAY<span>Твой момент славы</span></div><div className="show-envelope-front"/><div className="show-envelope-flap"/><span className="show-envelope-seal">SL</span></div>
    <p className="show-suspense">{phase==='opening'?'Этот момент настал…':'Одна награда. Одна легенда.'}</p><button className="show-gold-button" ref={action} onClick={reveal} disabled={phase==='opening'}>{phase==='opening'?'Открываем конверт…':'И награду забирает…'}</button>
   </div>:<>
    <div className="show-winner-layout"><div className="show-winner-photo"><div className="show-photo-mount"><Portrait person={winner}/></div><span className="show-photo-seal">✦</span></div><div className="show-winner-copy"><span className="show-kicker">{provisional?'ПОБЕДИТЕЛЬ РЕПЕТИЦИИ':'НАГРАДУ ЗАБИРАЕТ'}</span><h2>{winner?.name}</h2><p>Этот шар на ёлке — твой.</p>{phase==='winner'&&<button className="show-gold-button" ref={action} onClick={()=>setPhase('stats')}>Как голосовали ребята ↗</button>}</div></div>
    {phase==='stats'&&<section className="show-statistics" aria-label="Поддержка победителя"><div className="show-stat-tiles"><div><strong>{award?.score??0}</strong><span>баллов поддержки</span></div><div><strong>{award?.places?.[0]??0}<small> ★</small></strong><span>первых мест</span></div><div><strong>{support}</strong><span>попаданий в топ-3</span></div></div><div className="show-rank-bars">{[0,1,2].map(i=><div key={i}><span>{i+1} место</span><div><i style={{'--bar-width':((award?.places?.[i]||0)/Math.max(1,...(award?.places||[]))*100)+'%'}}/></div><b>{award?.places?.[i]??0}</b></div>)}</div><section className="show-supporters" aria-label="Кто поддержал победителя"><h3>Кто был за тебя</h3><div className="show-supporter-groups">{supporters.map((people,place)=><section className={'show-supporter-group rank-'+(place+1)} key={place} aria-labelledby={'show-support-rank-'+place}><div className="show-supporter-heading"><h4 id={'show-support-rank-'+place}>{place+1} место</h4><span>+{RANK_POINTS[place]} {place===0?'баллов':place===1?'балла':'балл'}</span></div>{people.length?<ul>{people.map((person,i)=><li className="show-supporter" key={person.id} style={{'--support-delay':(i*.06)+'s'}}><div className="show-supporter-photo"><Portrait person={person}/></div><span>{person.name}</span></li>)}</ul>:<p className="show-no-supporters">Без голосов на этом месте</p>}</section>)}</div></section>{comments.length>0&&<details className="show-comments"><summary>Слова ребят об этой номинации · {comments.length}</summary>{comments.map((comment,i)=><blockquote key={i}>{comment}</blockquote>)}</details>}<button ref={action} className="show-gold-button" onClick={back}>Повесить на ёлку ↗</button></section>}
    <div className="show-confetti" aria-hidden="true">{Array.from({length:48},(_,i)=><i key={i} style={{'--left':(i*37%100)+'%','--delay':(i%11*.09)+'s','--confetti-color':COLORS[i%8]}}/>)}</div>
   </>}
  </main>}
  {state.music&&<audio ref={audio} src={state.music} preload="auto"/>}
 </div>;
}
