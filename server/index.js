import {ceremonyReadiness} from './ceremony-status.js';
import {generateRehearsal} from './rehearsal.js';
import {exportUsersBackup} from './users-backup.js';
import {importVoteFiles,exportParticipantVotes,getOfflineEvent} from './offline-votes.js';
import {applyCeremonyChoice} from '../shared/ceremony-choice.js';
import {readVoteFolder,voteFolder} from './vote-folder.js';
import {COMMENT_LIMIT} from '../shared/ballot-comments.js';
import {RANK_LIMIT,canVote} from '../shared/voting-rules.js';
import express from 'express';
import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, dataDir, hashPassword, setting, putSetting } from './db.js';
import { assignAwards } from './assignment.js';
import { isAllowedOrigin } from './origin.js';

const avatarDirectory=fileURLToPath(new URL('../images/avatars/',import.meta.url));
function avatarOptions(){
 if(!existsSync(avatarDirectory))return [];
 return readdirSync(avatarDirectory,{withFileTypes:true}).filter(entry=>entry.isFile()&&/\.(jpe?g|png|webp)$/i.test(entry.name)).map(entry=>({filename:entry.name,url:'/media/avatars/'+encodeURIComponent(entry.name)})).sort((a,b)=>a.filename.localeCompare(b.filename,'ru'));
}
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '22mb' }));
app.use((req, res, next) => {
 res.setHeader('X-Content-Type-Options', 'nosniff');
 res.setHeader('Referrer-Policy', 'same-origin');
 if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
 if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
   const origin = req.get('origin');
   if (!isAllowedOrigin(origin, req.get('host'), process.env.APP_ORIGINS)) return res.status(403).json({error:'Запрос с другого сайта запрещён.'});
 }
 next();
});
const fail = (res, message, code=400) => res.status(code).json({ error: message });
const publicUser = u => u && ({ id:u.id, login:u.login, name:u.name, role:u.role, avatar:u.avatar });
const people = () => db.prepare("SELECT id,login,name,role,avatar FROM users WHERE role='participant' ORDER BY id").all();
const voters = () => db.prepare("SELECT id,login,name,role,avatar FROM users WHERE role IN ('participant','voter') ORDER BY id").all();
const nominations = () => db.prepare('SELECT * FROM nominations ORDER BY id').all();
const ballots = () => db.prepare('SELECT voter_id,nomination_id,ranking_json,updated_at,comment FROM ballots').all().map(b => ({
 voterId:b.voter_id, nominationId:b.nomination_id, ranking:JSON.parse(b.ranking_json), comment:b.comment, updatedAt:b.updated_at,
}));
const hashToken = token => createHash('sha256').update(token).digest('hex');
function cookie(req) {
 const raw = req.headers.cookie?.split(';').map(c=>c.trim()).find(c=>c.startsWith('awards_session='))?.slice(15);
 return raw && /^[a-f0-9]{64}$/.test(raw) ? raw : null;
}
app.use((req, _res, next) => {
 const token = cookie(req);
 if (token) req.user = db.prepare('SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires>?').get(hashToken(token), Date.now());
 next();
});
function auth(req,res,next) { if (!req.user) return fail(res,'Сначала войди в аккаунт.',401); next(); }
function root(req,res,next) { if (req.user?.role !== 'root') return fail(res,'Доступ только организатору.',403); next(); }
function open(res) { if (setting('closed') === 'true') { fail(res,'Голосование закрыто.',409); return false; } return true; }
const limits = new Map();
app.get('/api/health', (_req,res) => res.json({status:'ok'}));
app.post('/api/login', (req,res) => {
 const ip=req.ip, now=Date.now();
 for (const [key,value] of limits) if (now-value.since>15*60*1000) limits.delete(key);
 const attempt=limits.get(ip) || {since:now,count:0};
 if (attempt.count>=30) return fail(res,'Слишком много попыток. Попробуй через 15 минут.',429);
 attempt.count++; limits.set(ip,attempt);
 const { login, password }=req.body;
 if (typeof login!=='string' || typeof password!=='string' || password.length>128) return fail(res,'Проверь логин и пароль.');
 const user=db.prepare('SELECT * FROM users WHERE login=?').get(login.trim());
 const [salt,hash]=(user?.password_hash || 'invalid:'+'0'.repeat(128)).split(':');
 const valid=timingSafeEqual(scryptSync(password,salt,64),Buffer.from(hash,'hex'));
 if (!user || !valid) return fail(res,'Неверный логин или пароль.',401);
 limits.delete(ip);
 db.prepare('DELETE FROM sessions WHERE expires<?').run(now);
 const token=randomBytes(32).toString('hex');
 db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hashToken(token),user.id,now+7*86400000);
 res.cookie('awards_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.SECURE_COOKIES==='true',maxAge:7*86400000,path:'/'});
 res.json(publicUser(user));
});
app.post('/api/logout', (req,res) => {
 const token=cookie(req);
 if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(token));
 res.clearCookie('awards_session',{path:'/'}).json({ok:true});
});
app.get('/api/me', auth, (req,res)=>res.json(publicUser(req.user)));
app.get('/api/state', auth, (req,res)=>{
 res.json({
  user:publicUser(req.user), participants:people(), nominations:nominations(), closed:setting('closed')==='true',
  seed:setting('seed'), music:setting('music') || null,
  ...(req.user.role==='root'?{avatarOptions:avatarOptions(),voters:voters()}:{}),
  ballots:ballots().filter(b=>b.voterId===req.user.id),
 });
});
app.put('/api/ballots/:id', auth, (req,res)=>{
 if(!canVote(req.user)) return fail(res,'Организатор не участвует в голосовании.',403);
 if(!open(res)) return;
 const id=Number(req.params.id), ranking=req.body.ranking, comment=req.body.comment??'', participants=people();
 if(!nominations().some(n=>n.id===id)) return fail(res,'Номинация не найдена.',404);
 if(participants.length!==8) return fail(res,'Организатор должен сначала добавить всех восьмерых.',409);
 if(typeof comment!=='string'||comment.length>COMMENT_LIMIT)return fail(res,'Комментарий — до '+COMMENT_LIMIT+' символов.');
 if(Array.isArray(ranking)&&ranking.some(r=>r?.userId===req.user.id))return fail(res,'За себя голосовать нельзя. Выбери троих других участников.');
 if(!Array.isArray(ranking) || ranking.length!==RANK_LIMIT || new Set(ranking.map(r=>r?.userId)).size!==RANK_LIMIT ||
 ranking.some(r=>!r || !participants.some(p=>p.id===r.userId)))
 return fail(res,'Нужен топ из трёх других участников без повторов. ');
 const inserted=db.prepare('INSERT INTO ballots(voter_id,nomination_id,ranking_json,comment) VALUES (?,?,?,?) ON CONFLICT(voter_id,nomination_id) DO NOTHING')
 .run(req.user.id,id,JSON.stringify(ranking.map(r=>({userId:r.userId}))),comment.trim());
 if(!inserted.changes)return fail(res,'Голос уже учтён. Изменить его нельзя.',409);
 res.json({ok:true});
});
app.get('/api/export',auth,(req,res)=>{
 if(!canVote(req.user))return fail(res,'Скачивание доступно участникам.',403);
 try{res.json(exportParticipantVotes(db,req.user.id));}catch(error){fail(res,error.message);}
});
app.use('/api/admin', auth, root);
app.get('/api/admin/avatars',(_req,res)=>res.json({avatars:avatarOptions()}));
app.get('/api/admin/users-backup',(_req,res)=>{
 try{res.json(exportUsersBackup(db,dataDir));}catch(error){fail(res,error.message);}
});
app.post('/api/admin/import-votes',(req,res)=>{
 if(!open(res))return;
 try{res.json(importVoteFiles(db,req.body.files));}catch(error){fail(res,error.message,409);}
});

app.post('/api/admin/participants', (req,res)=>{
 if(!open(res))return;
 const {login,name,password,role='participant'}=req.body;
 if(!['participant','voter'].includes(role))return fail(res,'Выбери тип пользователя.');
 if(role==='participant'&&people().length>=8)return fail(res,'Уже добавлены восемь номинантов. Можно добавить пользователя, который только голосует.');
 if(role==='participant'&&db.prepare('SELECT 1 FROM ballots LIMIT 1').get())return fail(res,'Состав номинантов нельзя менять после начала голосования.',409);
 if(typeof login!=='string'|| !/^[a-zA-Z0-9_-]{2,32}$/.test(login) || typeof name!=='string'||!name.trim()||name.trim().length>60 || typeof password!=='string'||password.length<8||password.length>128)
 return fail(res,'Имя до 60 символов, логин 2–32 латинских символа, пароль 8–128 символов.');
 if(db.prepare('SELECT id FROM users WHERE login=?').get(login))return fail(res,'Логин уже занят.');
 const result=db.prepare('INSERT INTO users(login,name,password_hash,role) VALUES (?,?,?,?)').run(login,name.trim(),hashPassword(password),role);
 res.status(201).json(publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(result.lastInsertRowid)));
});
app.patch('/api/admin/participants/:id', (req,res)=>{
 if(!open(res))return;
 const id=Number(req.params.id);
 if(!voters().some(p=>p.id===id))return fail(res,'Участник не найден.',404);
 const {name,password}=req.body;
 if(typeof name!=='string'||!name.trim()||name.length>60)return fail(res,'Имя обязательно, до 60 символов.');
 if(password && (typeof password!=='string'||password.length<8||password.length>128))return fail(res,'Пароль должен содержать 8–128 символов.');
 db.prepare('UPDATE users SET name=? WHERE id=?').run(name.trim(),id);
 if(password){db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(password),id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);}
 res.json({ok:true});
});
function media(data){
 if(typeof data!=='string')throw new Error('Выбери файл.');
 const match=data.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
 const types={'audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg'};
 if(!match || !types[match[1]])throw new Error('Нужен MP3, WAV или OGG.');
 const buffer=Buffer.from(match[2],'base64'), max=15;
 if(!buffer.length||buffer.length>max*1024*1024)throw new Error('Максимальный размер — '+max+' МБ.');
 const ext=types[match[1]];
 const filename=randomBytes(16).toString('hex')+'.'+ext;
 writeFileSync(dataDir+'/media/'+filename,buffer);
 return '/media/'+filename;
}
app.put('/api/admin/participants/:id/avatar',(req,res)=>{
 if(!open(res))return;
 const id=Number(req.params.id);
 if(!voters().some(p=>p.id===id))return fail(res,'Участник не найден.',404);
 const filename=req.body.filename;
 const selected=avatarOptions().find(option=>option.filename===filename);
 if(filename!==null&&!selected)return fail(res,'Выбери фотографию из списка аватарок.');
 const avatar=selected?.url||null;
 db.prepare('UPDATE users SET avatar=? WHERE id=?').run(avatar,id);
 res.json({avatar});
});
app.put('/api/admin/nominations/:id',(req,res)=>{
 if(!open(res))return;
 if(db.prepare('SELECT 1 FROM ballots LIMIT 1').get())return fail(res,'Номинации нельзя менять после начала голосования.',409);
 const current=db.prepare('SELECT * FROM nominations WHERE id=?').get(Number(req.params.id));
 if(!current)return fail(res,'Номинация не найдена.',404);
 const {title,description,emoji,category=current.category,categoryDescription=current.category_description}=req.body;
 if(typeof title!=='string'||!title.trim()||title.length>80||typeof description!=='string'||description.length>300||typeof emoji!=='string'||!emoji.trim()||emoji.length>12||typeof category!=='string'||category.length>80||typeof categoryDescription!=='string'||categoryDescription.length>300)
 return fail(res,'Проверь название, описание и значок.');
 const result=db.prepare('UPDATE nominations SET title=?,description=?,emoji=?,category=?,category_description=? WHERE id=?').run(title.trim(),description.trim(),emoji,category.trim(),categoryDescription.trim(),Number(req.params.id));
 if(!result.changes)return fail(res,'Номинация не найдена.',404);
 res.json({ok:true});
});
app.put('/api/admin/music',(req,res)=>{const music=media(req.body.data);putSetting('music',music);res.json({music});});
app.get('/api/admin/ceremony-status',(_req,res)=>res.json({...ceremonyReadiness(db),folderMode:true}));
app.post('/api/admin/ceremony/start',(_req,res)=>{
 try{
 const hasVoteFiles=existsSync(voteFolder);
 if(hasVoteFiles)importVoteFiles(db,readVoteFolder(),{replaceAll:true});
 else if(!ceremonyReadiness(db).ready)readVoteFolder();
 if(!ceremonyReadiness(db).ready)return fail(res,'Для награждения нужны полные файлы от всех 13 голосующих.',409);
 if(hasVoteFiles||setting('closed')!=='true'){
  const result=applyCeremonyChoice(assignAwards(nominations(),people(),ballots(),setting('seed')),getOfflineEvent(db).manifest);
  db.exec('BEGIN IMMEDIATE');
  try{putSetting('result',JSON.stringify(result));putSetting('closed','true');db.exec('COMMIT');}
  catch(error){db.exec('ROLLBACK');throw error;}
 }
 res.json({ok:true});
 }catch(error){fail(res,error.message,409);}
});
app.post('/api/admin/rehearsal',(_req,res)=>{
 try{res.json(generateRehearsal(nominations(),people(),voters()));}
 catch(error){fail(res,error.message);}
});
app.get('/api/admin/results',(_req,res)=>{
 const all=ballots(), participants=people(), ns=nominations(), saved=setting('result'),electorate=voters(),expectedBallots=electorate.length*ns.length;
 res.json({
  ballots:all,expectedBallots,voterCount:electorate.length, progress:electorate.map(p=>({userId:p.id,completed:all.filter(b=>b.voterId===p.id).length})),
  result:saved?applyCeremonyChoice(JSON.parse(saved),getOfflineEvent(db).manifest):participants.length===8?assignAwards(ns,participants,all,setting('seed')):null,
  provisional:setting('closed')!=='true', complete:participants.length===8&&all.length===expectedBallots&&electorate.every(voter=>all.filter(b=>b.voterId===voter.id).length===ns.length),
 });
});
app.post('/api/admin/close',(_req,res)=>{
 if(setting('closed')==='true')return res.json({ok:true});
 const all=ballots(), participants=people(),expectedBallots=voters().length*nominations().length;
 if(participants.length!==8||all.length!==expectedBallots)return fail(res,'Для финала нужны восемь номинантов и все '+expectedBallots+' рейтингов.',409);
 const result=applyCeremonyChoice(assignAwards(nominations(),participants,all,setting('seed')),getOfflineEvent(db).manifest);
 db.exec('BEGIN');
 try{putSetting('result',JSON.stringify(result));putSetting('closed','true');db.exec('COMMIT');}
 catch(error){db.exec('ROLLBACK');throw error;}
 res.json({ok:true});
});
app.post('/api/admin/reopen',(_req,res)=>{putSetting('closed','false');db.prepare("DELETE FROM settings WHERE key='result'").run();res.json({ok:true});});
app.use('/media/avatars',express.static(avatarDirectory,{dotfiles:'deny',maxAge:0,index:false}));
app.use('/media',express.static(dataDir+'/media',{dotfiles:'deny',maxAge:'1d'}));
app.use('/api',(_req,res)=>fail(res,'Маршрут не найден.',404));
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
if(existsSync(dist)) { app.use(express.static(dist)); app.get('/vote/:id',(_req,res)=>res.sendFile(dist+'index.html')); }
app.use((error,_req,res,_next)=>{
 console.error(error.message);
 fail(res,error.type==='entity.too.large'?'Слишком большой файл.':error.message==='Выбери файл.'||error.message.startsWith('Нужен ')||error.message.startsWith('Максимальный ')||error.message.startsWith('Файл не является')?error.message:'Не удалось выполнить запрос.',error.type==='entity.too.large'?413:400);
});
const port=Number(process.env.PORT||3001);
app.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('API: http://127.0.0.1:'+port));
