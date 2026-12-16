import React from 'react';
import './background-music.css';

export function MusicPlayer({music}){
 return <aside className={'background-music'+(music.playing?' is-playing':'')} aria-label="Фоновая музыка">
  <button type="button" className="music-toggle" onClick={music.toggle} disabled={music.busy} aria-pressed={music.playing} aria-label={music.playing?'Приостановить новогоднюю музыку':'Включить новогоднюю музыку'} title="Зимний вечер — инструментал с колокольчиками">
   <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{music.playing?<><path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></>:<path d="m8 5 11 7-11 7V5Z" fill="currentColor"/>}</svg>
   <span>{music.busy?'Включаем…':'Музыка'}</span>
   <span className="music-levels" aria-hidden="true"><i/><i/><i/></span>
  </button>
  <label className="music-volume">
   <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4ZM17 8c2 2 2 6 0 8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"/></svg>
   <input type="range" min="0" max="100" step="1" value={music.volume} onChange={event=>music.setVolume(event.target.value)} aria-label="Громкость музыки" aria-valuetext={music.volume+' процентов'} title={'Громкость: '+music.volume+'%'}/>
  </label>
  {music.error&&<span className="music-error" role="alert">{music.error}</span>}
 </aside>;
}
