import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Original, gently paced holiday instrumental. No external recordings or samples.
const sampleRate=22050, bpm=88, beat=60/bpm, bars=32;
const duration=bars*4*beat, length=Math.floor(duration*sampleRate);
const mix=new Float64Array(length);
const tau=2*Math.PI;
const hz=midi=>440*2**((midi-69)/12);
function add(start,seconds,voice,gain,pan=0){
 const offset=Math.round(start*sampleRate), count=Math.floor(seconds*sampleRate);
 for(let i=0;i<count&&offset+i<length;i++){
  if(offset+i<0)continue;
  const t=i/sampleRate;
  mix[offset+i]+=voice(t,seconds)*gain;
 }
}
function chime(midi,start,seconds=1.5,gain=.085){
 const f=hz(midi);
 add(start,seconds,t=>(1-Math.exp(-90*t))*(
  .72*Math.sin(tau*f*t)*Math.exp(-2.8*t)+
  .24*Math.sin(tau*f*2.004*t)*Math.exp(-4.2*t)+
  .10*Math.sin(tau*f*3.012*t)*Math.exp(-6.5*t)+
  .025*Math.sin(tau*f*5.4*t)*Math.exp(-12*t)),gain);
}
function pad(midi,start,seconds,gain){
 const f=hz(midi);
 add(start,seconds,(t,d)=>{
  const envelope=Math.min(1,t/.35)*Math.min(1,(d-t)/.8);
  return envelope*(.62*Math.sin(tau*f*t)+.24*Math.sin(tau*f*1.002*t)+.08*Math.sin(tau*2*f*t))*(.96+.04*Math.sin(tau*.23*t));
 },gain);
}
function bass(midi,start){
 const f=hz(midi);
 add(start,1.3,t=>(1-Math.exp(-40*t))*Math.exp(-3.2*t)*(.8*Math.sin(tau*f*t)+.2*Math.sin(tau*2*f*t)),.06);
}
let seed=20261211;
function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;}
function sleigh(start,gain){
 const samples=Array.from({length:Math.floor(.12*sampleRate)},()=>noise());
 add(start,.12,t=>{
  const i=Math.min(samples.length-1,Math.floor(t*sampleRate));
  return (samples[i]-(samples[i-1]||0))*.35*Math.exp(-42*t)*(1-Math.exp(-500*t));
 },gain);
}
const chords=[
 [55,59,62,69], [52,55,59,66], [48,55,60,64], [50,57,60,66],
 [55,59,62,67], [52,55,59,64], [48,55,60,67], [50,57,62,66],
];
const phrases=[
 [[0,79],[1,83],[2,86],[3,83],[3.5,81]],
 [[0,83],[1.5,79],[2.5,76],[3.5,79]],
 [[0,84],[1,83],[2,79],[3,76]],
 [[0,81],[1,78],[2,74]],
 [[0,79],[.5,81],[1.5,83],[2.5,86],[3.5,83]],
 [[0,88],[1,86],[2,83],[3,79]],
 [[0,84],[1.5,83],[2.5,79],[3.5,76]],
 [[0,81],[1,78],[2,79]],
];
for(let bar=0;bar<bars;bar++){
 const start=bar*4*beat, chord=chords[bar%8];
 chord.forEach((note,i)=>pad(note+12,start,4*beat+.25,.014/(1+i*.12)));
 bass(chord[0]-12,start);bass(chord[0]-12,start+2*beat);
 [0,1.5,2.5].forEach((time,i)=>chime(chord[1+i%3]+12,start+time*beat,1.5,.018));
 const phrase=phrases[bar%8];
 phrase.forEach(([time,note],i)=>chime(note,start+time*beat,1.8,bar>=16?.065:.075));
 [0.5,1.5,2.5,3.5].forEach((time,i)=>sleigh(start+time*beat,i%2?.009:.013));
 if(bar%4===0)chime(chord[2]+24,start+.03,2.3,.018);
}
const dry=Float64Array.from(mix);
for(const [delay,gain] of [[.113,.16],[.179,.12],[.269,.09],[.401,.06],[.617,.035]]){
 const shift=Math.round(delay*sampleRate);
 for(let i=shift;i<length;i++)mix[i]+=dry[i-shift]*gain;
}
let peak=0;
for(let i=0;i<length;i++){
 const t=i/sampleRate;
 mix[i]*=Math.min(1,t/.2)*Math.min(1,(duration-t)/1.1);
 peak=Math.max(peak,Math.abs(mix[i]));
}
const level=.78/Math.max(peak,1e-12);
const wav=Buffer.alloc(44+length*2);
wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVE',8);
wav.write('fmt ',12);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
wav.write('data',36);wav.writeUInt32LE(length*2,40);
for(let i=0;i<length;i++)wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,mix[i]*level))*32767),44+i*2);
const directory=fileURLToPath(new URL('../public/audio/',import.meta.url));
mkdirSync(directory,{recursive:true});
writeFileSync(directory+'winter-evening.wav',wav);
console.log(JSON.stringify({file:'public/audio/winter-evening.wav',seconds:Number(duration.toFixed(1)),bytes:wav.length,peak:Number((peak*level).toFixed(3))}));
