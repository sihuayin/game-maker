import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

// Render the existing original tones once at build time. Native iOS playback
// then needs only packaged files, without oscillator/resume compatibility.
export async function buildKingdomAudio(output){
 const world=vm.createContext({});
 vm.runInContext(await readFile(new URL('../audio-cues.js',import.meta.url),'utf8'),world);
 const {profiles,notes}=vm.runInContext('({profiles:KINGDOM_SOUND_PROFILES,notes:KINGDOM_MUSIC_NOTES})',world);
 const rate=22050,files=[];
 const directory=path.join(output,'resources/audio');
 await mkdir(directory,{recursive:true});
 function tone(from,to,type,duration,music=false){
  const data=new Float32Array(Math.ceil((duration+.01)*rate));
  let phase=0;
  for(let i=0;i<data.length;i++){
   const time=i/rate;
   phase+=from*Math.pow(to/from,Math.min(time/duration,1))/rate;
   const wave=type==='sine'?Math.sin(phase*2*Math.PI):2/Math.PI*Math.asin(Math.sin(phase*2*Math.PI));
   const gain=music?(time<.05?.001*Math.pow(12,time/.05):.012*Math.pow(.001/.012,Math.min((time-.05)/.43,1)))
    :.03*Math.pow(.001/.03,Math.min(time/duration,1));
   const fade=Math.min(1,time/.003,Math.max(0,(duration+.01-time)/.01));
   data[i]=wave*gain*fade;
  }
  return data;
 }
 async function save(name,samples){
  const file=`resources/audio/${name}.wav`,bytes=Buffer.alloc(44+samples.length*2);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVE',8);
  bytes.write('fmt ',12);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);
  bytes.write('data',36);bytes.writeUInt32LE(samples.length*2,40);
  for(let i=0;i<samples.length;i++)bytes.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),44+i*2);
  await writeFile(path.join(output,file),bytes);files.push(file);
 }
 for(const [name,profile] of Object.entries(profiles))await save(name,tone(...profile));
 const beat=Math.round(.56*rate),music=new Float32Array(beat*notes.length);
 notes.forEach((note,index)=>music.set(tone(note,note,'sine',.5,true),index*beat));
 await save('music',music);
 return files;
}
