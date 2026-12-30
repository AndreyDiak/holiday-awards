import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {scryptSync,webcrypto} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {accountProof,verifyBrowserPassword,catalogFingerprint} from '../shared/users-backup.js';

test('static password login, guest voting, immutable ballots and user imports work under a Pages subpath',async()=>{
 const project=fileURLToPath(new URL('../',import.meta.url));
 const directory=await mkdtemp(resolve(project,'.cache/offline-test-'));
 const password='зимний-пароль-2026',salt='a'.repeat(32),hash=salt+':'+scryptSync(password,salt,64).toString('hex');
 const event={format:'chekhov-slay-event',version:1,eventId:'test-event',points:[5,2,1],nominations:Array.from({length:8},(_,i)=>({id:i+1,title:'Номинация '+(i+1)}))};
 const backup={format:'chekhov-slay-users',version:1,eventId:event.eventId,users:[...Array.from({length:8},(_,i)=>({id:i+1,login:'person'+(i+1),name:'Бро '+(i+1),role:'participant',avatar:null,passwordHash:hash})),{id:99,login:'guest',name:'Гость',role:'voter',avatar:null,passwordHash:hash},{id:100,login:'root',name:'Организатор',role:'root',avatar:null,passwordHash:hash}]};
 const dom=new JSDOM('',{url:'https://example.github.io/holiday-awards/#/'}),prior=new Map(),requests=[];
 const install=(key,value)=>{prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});};
 install('window',dom.window);install('localStorage',dom.window.localStorage);install('crypto',webcrypto);
 install('fetch',async url=>{requests.push(String(url));return {ok:true,json:async()=>structuredClone(String(url).endsWith('users.json')?backup:event)};});
 try{
  const source=(await readFile(resolve(project,'src/offline-client.js'),'utf8')).replaceAll('import.meta.env.VITE_OFFLINE',"'true'").replaceAll('import.meta.env.BASE_URL',"'/holiday-awards/'").replaceAll(/'\.\.\/shared\/([^']+)'/g,(_match,name)=>JSON.stringify(pathToFileURL(resolve(project,'shared',name)).href));
  await writeFile(resolve(directory,'client.mjs'),source.replace("'./browser-admin.js'",JSON.stringify(pathToFileURL(resolve(project,'src/browser-admin.js')).href)));
  const {offlineApi,currentVoteId,importBrowserUsers}=await import(pathToFileURL(resolve(directory,'client.mjs')).href);
  assert.equal(await verifyBrowserPassword(password,hash),true);assert.equal(await verifyBrowserPassword('wrong',hash),false);
  const login=(name,pass=password)=>offlineApi('/login',{body:JSON.stringify({login:name,password:pass})});
  await assert.rejects(offlineApi('/me'),/Сначала/);
  await assert.rejects(login('person1','wrong'),/Неверный/);
  assert.equal((await login('PERSON1')).id,1);
  await assert.rejects(offlineApi('/admin/ceremony-status'),/организатору/);
  await assert.rejects(offlineApi('/export'),/восемь/);
  const put=(id,ranking)=>offlineApi('/ballots/'+id,{method:'PUT',body:JSON.stringify({ranking,comment:'Мои мысли'})});
  await assert.rejects(put(1,[{userId:1},{userId:2},{userId:3}]),/кроме себя/);
  const ranking=[{userId:2},{userId:3},{userId:4}];
  for(let id=1;id<=8;id++)await put(id,ranking);
  await assert.rejects(put(1,[...ranking].reverse()),/уже учтён/);
  const file=await offlineApi('/export');
  assert.equal(file.ballots.length,8);assert.equal(file.voter.id,1);assert.equal(file.version,2);
  assert.equal(file.identityProof,accountProof(event.eventId,hash));assert.equal(file.catalogHash,catalogFingerprint(event.eventId,backup.users.filter(p=>p.role==='participant'),event.nominations,[5,2,1]));
  assert.equal(file.ballots[0].comment,'Мои мысли');assert.equal('passwordHash' in file,false);
  assert.equal(JSON.stringify([...Array(dom.window.sessionStorage.length)].map((_,i)=>dom.window.sessionStorage.getItem(dom.window.sessionStorage.key(i)))).includes(password),false);
  dom.window.history.pushState({},'','#/vote/3');assert.equal(currentVoteId(),3);
  await offlineApi('/logout');await login('person2');assert.equal((await offlineApi('/state')).ballots.length,0);
  await login('guest');const guestState=await offlineApi('/state');
  assert.equal(guestState.user.role,'voter');assert.equal(guestState.participants.length,8);
  assert.ok(!guestState.participants.some(person=>person.id===99));
  for(let id=1;id<=8;id++)await put(id,[{userId:1},{userId:2},{userId:3}]);
  assert.equal((await offlineApi('/export')).voter.id,99);
  await login('root');await assert.rejects(put(1,ranking),/Организатор/);
  assert.equal((await offlineApi('/admin/ceremony-status')).importedFiles,0);
  assert.equal((await offlineApi('/admin/import-votes',{method:'POST',body:JSON.stringify({files:[file]})})).added,8);
  assert.equal((await offlineApi('/admin/ceremony-status')).importedFiles,1);
  await assert.rejects(offlineApi('/admin/ceremony/start',{method:'POST',body:'{}'}),/13/);
  assert.equal((await offlineApi('/admin/users-backup')).users.length,10);
  const replacement=structuredClone(backup);replacement.users[0].name='Новое имя';
  assert.equal((await importBrowserUsers(replacement)).users,10);await assert.rejects(offlineApi('/me'),/Сначала/);
  await login('person1');assert.equal((await offlineApi('/state')).ballots.length,8);assert.equal((await offlineApi('/me')).name,'Новое имя');
  await assert.rejects(importBrowserUsers({...replacement,eventId:'another'}),/другому/);
  assert.deepEqual(requests,['https://example.github.io/holiday-awards/offline/event.json','https://example.github.io/holiday-awards/users.json','https://example.github.io/holiday-awards/offline/votes/index.json']);
 }finally{
  dom.window.close();for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  await rm(directory,{recursive:true,force:true});
 }
});
