import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

test('holiday audio is valid PCM, has a useful loop length and no clipping',async()=>{
 const wav=await readFile(new URL('../public/audio/winter-evening.wav',import.meta.url));
 assert.equal(wav.toString('ascii',0,4),'RIFF');
 assert.equal(wav.toString('ascii',8,12),'WAVE');
 assert.equal(wav.readUInt32LE(4),wav.length-8);
 assert.equal(wav.readUInt16LE(20),1);
 assert.equal(wav.readUInt16LE(22),1);
 assert.equal(wav.readUInt16LE(34),16);
 const seconds=wav.readUInt32LE(40)/wav.readUInt32LE(28);
 assert.ok(seconds>60&&seconds<120);
 let peak=0;
 for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));
 assert.ok(peak>.3*32767&&peak<.8*32767);
 assert.equal(wav.readInt16LE(44),0);
 assert.ok(Math.abs(wav.readInt16LE(wav.length-2))<=1);
});


async function musicFixture({denyFirst=false},check){
 const dom=new JSDOM('<div id="test-root"></div>',{url:'http://localhost'});
 const old=new Map(),instances=[];
 let denials=denyFirst?1:0;
 function install(key,value){
  old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 class FakeAudio extends dom.window.EventTarget{
  constructor(){super();this.paused=true;this.playCalls=0;instances.push(this);}
  async play(){
   this.playCalls++;
   if(denials>0){denials--;throw new dom.window.DOMException('Autoplay blocked','NotAllowedError');}
   this.paused=false;this.dispatchEvent(new dom.window.Event('playing'));
  }
  pause(){if(!this.paused){this.paused=true;this.dispatchEvent(new dom.window.Event('pause'));}}
  removeAttribute(name){if(name==='src')this.src='';}
  load(){}
 }
 install('window',dom.window);install('document',dom.window.document);install('navigator',dom.window.navigator);
 install('localStorage',dom.window.localStorage);install('Audio',FakeAudio);install('IS_REACT_ACT_ENVIRONMENT',true);
 let root,controller;
 try{
  const React=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {useBackgroundMusic}=await import('../src/music-controller.js');
  function Harness({enabled}){controller=useBackgroundMusic(enabled);return null;}
  root=createRoot(document.getElementById('test-root'));
  await React.act(async()=>{root.render(React.createElement(Harness,{enabled:false}));});
  assert.equal(instances[0].playCalls,0,'loading must not start playback');
  await React.act(async()=>{root.render(React.createElement(Harness,{enabled:true}));});
  await check({
   audio:instances[0],getMusic:()=>controller,act:React.act,
   render:enabled=>root.render(React.createElement(Harness,{enabled})),
   gesture:type=>window.dispatchEvent(new dom.window.Event(type)),
  });
  await React.act(async()=>{root.unmount();});root=null;
  assert.equal(instances[0].paused,true,'leaving the app must stop playback');
 }finally{
  if(root){const React=await import('react');await React.act(async()=>root.unmount());}
  dom.window.close();
  for(const [key,descriptor]of old){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
 }
}

test('music autoplays once, remembers volume and pauses for the ceremony',async()=>{
 await musicFixture({},async({audio,getMusic,act,render,gesture})=>{
  assert.equal(audio.playCalls,1);
  assert.equal(audio.preload,'auto');
  assert.equal(audio.loop,true);
  assert.equal(audio.volume,.14);
  assert.equal(getMusic().playing,true);
  await act(async()=>{getMusic().toggle();});
  assert.equal(audio.paused,true);
  await act(async()=>{gesture('pointerdown');});
  assert.equal(audio.playCalls,1,'manual pause must survive further clicks');
  await act(async()=>{await getMusic().toggle();});
  assert.equal(audio.playCalls,2);
  await act(async()=>{getMusic().setVolume(27);});
  assert.equal(audio.volume,.27);
  assert.equal(localStorage.getItem('chekhov-slay-music-volume'),'27');
  await act(async()=>{render(false);});
  assert.equal(audio.paused,true);
  assert.equal(getMusic().playing,false);
  await act(async()=>{render(true);});
  assert.equal(audio.playCalls,2,'returning from the ceremony must not auto-resume');
  await act(async()=>{await getMusic().toggle();});
  assert.equal(audio.paused,false);
 });
});

test('blocked autoplay retries on the first gesture without repeated starts',async()=>{
 await musicFixture({denyFirst:true},async({audio,getMusic,act,gesture})=>{
  assert.equal(audio.playCalls,1);
  assert.equal(getMusic().playing,false);
  assert.equal(getMusic().error,'','browser autoplay policy is not a track error');
  await act(async()=>{gesture('pointerdown');});
  assert.equal(audio.playCalls,2);
  assert.equal(getMusic().playing,true);
  await act(async()=>{gesture('keydown');gesture('pointerdown');});
  assert.equal(audio.playCalls,2,'successful unlock must remove gesture listeners');
  await act(async()=>{getMusic().toggle();gesture('keydown');});
  assert.equal(audio.paused,true);
  assert.equal(audio.playCalls,2,'manual pause must not be overridden');
 });
});
