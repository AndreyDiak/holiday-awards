import React,{useState} from 'react';
export function OfflineTools({api,send,refresh}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function upload(files){
  setBusy(true);setError('');setMessage('');
  try{
   if(files.length>16)throw new Error('Выбери не больше 16 файлов за раз.');
   const parsed=await Promise.all(files.map(async file=>{if(file.size>256000)throw new Error('Слишком большой файл '+file.name);try{return JSON.parse(await file.text());}catch{throw new Error('Не удалось прочитать '+file.name);}}));
   const result=await api('/admin/import-votes',send('POST',{files:parsed}));
   await refresh();setMessage('Добавлено голосов: '+result.added+'. Уже были загружены: '+result.unchanged+'. Голосующих в файлах: '+result.participants+'.');
  }catch(error){setError(error.message);}finally{setBusy(false);}
 }
 return <div className="offline-tools"><h2>Полученные голоса</h2><p className="muted small">Загрузи JSON-файлы, которые прислали голосующие. Совпадающие повторы пропускаются, конфликтующие данные не перезаписываются.</p><label className="file-button">{busy?'Импортируем…':'Импортировать файлы голосов'}<input type="file" accept=".json,application/json" multiple disabled={busy} onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';if(files.length)upload(files);}}/></label>{message&&<p className="notice" role="status">{message}</p>}{error&&<p className="notice error" role="alert">{error}</p>}</div>;
}
