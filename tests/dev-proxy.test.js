import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer as createHttpServer,request} from 'node:http';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createServer as createViteServer} from 'vite';
import config from '../vite.config.js';
import {isAllowedOrigin} from '../server/origin.js';

test('dev proxy preserves LAN Host for same-origin phone requests and still rejects other sites',async()=>{
 const backend=createHttpServer((req,res)=>{
  res.setHeader('Content-Type','application/json');
  res.statusCode=isAllowedOrigin(req.headers.origin,req.headers.host)?200:403;
  res.end(JSON.stringify({host:req.headers.host}));
 });
 let vite;
 try{
  backend.listen(0,'127.0.0.1');await once(backend,'listening');
  const settings=config({mode:'development'}),apiProxy=settings.server.proxy['/api'];
  vite=await createViteServer({configFile:false,root:fileURLToPath(new URL('../',import.meta.url)),publicDir:false,server:{host:'127.0.0.1',port:0,proxy:{'/api':{...apiProxy,target:'http://127.0.0.1:'+backend.address().port}}},logLevel:'silent'});
  await vite.listen();
  const address='http://127.0.0.1:'+vite.httpServer.address().port+'/api/probe';
  const lan='192.168.1.226:5173';
  const post=(host,origin)=>new Promise((resolve,reject)=>{
   const req=request(address,{method:'POST',headers:{Host:host,Origin:origin}},res=>{let body='';res.on('data',chunk=>body+=chunk);res.on('end',()=>resolve({status:res.statusCode,body}));});
   req.on('error',reject);req.end();
  });
  const phone=await post(lan,'http://'+lan);
  assert.equal(phone.status,200,phone.body);assert.equal(JSON.parse(phone.body).host,lan);
  assert.equal((await post(lan,'https://untrusted.example')).status,403);
  assert.equal((await post('localhost:5173','http://localhost:5173')).status,200);
 }finally{
  await vite?.close();backend.closeAllConnections();await new Promise(resolve=>backend.close(resolve));
 }
});
