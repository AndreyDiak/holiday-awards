import React,{useEffect,useRef,useState} from 'react';

export function AvatarPicker({person,api,onChoose,disabled=false}){
 const [photos,setPhotos]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const requestId=useRef(0);
 async function reload(){
  const id=++requestId.current;setLoading(true);setError('');
  try{const data=await api('/admin/avatars');if(id===requestId.current)setPhotos(data.avatars);}
  catch(e){if(id===requestId.current)setError(e.message);}
  finally{if(id===requestId.current)setLoading(false);}
 }
 useEffect(()=>{reload();return()=>{requestId.current++;};},[api]);
 return <><div className="avatar-collection-heading"><p className="muted small">Портреты из общей коллекции</p><button className="secondary" type="button" onClick={reload} disabled={loading||disabled}>Обновить список</button></div>
 {loading&&<p className="muted" role="status">Загружаем фотографии…</p>}
 {error&&<p className="notice error" role="alert">{error}</p>}
 {!loading&&!error&&<><div className="avatar-choice-grid">{photos.map(photo=><button type="button" key={photo.filename} disabled={disabled} className={'avatar-choice '+(person.avatar===photo.url?'chosen':'')} aria-pressed={person.avatar===photo.url} aria-label={'Выбрать '+photo.filename} onClick={()=>onChoose(photo.filename)}><img src={photo.url} alt="" loading="lazy"/><span>{photo.filename}</span>{person.avatar===photo.url&&<b aria-hidden="true">✓</b>}</button>)}</div>{!photos.length&&<p className="muted">В коллекции пока нет фотографий.</p>}</>}
 </>;
}
