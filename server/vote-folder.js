import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {dataDir} from './db.js';
import {REQUIRED_VOTE_FILES} from '../shared/ceremony-rules.js';

export const voteFolder=join(dataDir,'votes');

export function readVoteFolder(){
 let names;
 try{names=readdirSync(voteFolder).filter(name=>name.toLowerCase().endsWith('.json')).sort();}
 catch(error){if(error.code==='ENOENT')throw new Error('Создай папку data/votes и положи туда 13 файлов голосов JSON.');throw error;}
 if(names.length!==REQUIRED_VOTE_FILES)throw new Error(`В папке data/votes должно быть ${REQUIRED_VOTE_FILES} файлов JSON. Сейчас: ${names.length}.`);
 const files=names.map(name=>{
  const path=join(voteFolder,name);
  if(!statSync(path).isFile())throw new Error(`${name}: ожидается файл JSON.`);
  try{return JSON.parse(readFileSync(path,'utf8'));}
  catch(error){throw new Error(`${name}: не удалось прочитать JSON: ${error.message}`);}
 });
 if(new Set(files.map(file=>file?.voter?.id)).size!==REQUIRED_VOTE_FILES)throw new Error('В папке data/votes нужны файлы от 13 разных голосующих.');
 return files;
}
