'use strict';
const canvas=document.querySelector('#view'),ctx=canvas.getContext('2d'),boss=document.querySelector('#boss'),action=document.querySelector('#action'),speed=document.querySelector('#speed'),status=document.querySelector('#status');
const images={}; for(const b of ['siegeunique','royalunique'])for(const a of ['walk','attack','hit','death'])for(let i=1;i<=4;i++){const name=`${b}-${a}-${i}`,img=new Image();img.src=`/prototypes/kingdom-defense/assets/animation/${name}.png?v=ground-20261203`;images[name]=img;}
let playing=true,facing=1,elapsed=0,then=0;
const contactStorageKey='kingdom-boss-review-contacts-v1';
const contactPart=document.querySelector('#contact-part'),contactConfidence=document.querySelector('#contact-confidence');
let contacts={};
function validContacts(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).every(([key,item])=>/^(siegeunique|royalunique)-(walk|attack|hit|death)-[1-4]$/.test(key)&&item&&Number.isFinite(item.x)&&item.x>=0&&item.x<192&&Number.isFinite(item.y)&&item.y>=0&&item.y<192&&['boot','body','uncertain'].includes(item.part)&&['approximate','uncertain'].includes(item.confidence));
}
try{const saved=JSON.parse(localStorage.getItem(contactStorageKey)||'{}');if(validContacts(saved))contacts=saved;}catch{}
function saveContacts(){try{localStorage.setItem(contactStorageKey,JSON.stringify(contacts));return true;}catch{return false;}}
function contactKey(){const {kind,index}=current();return `${boss.value}-${kind}-${index}`;}
function contactStatus(){document.querySelector('#contact-status').textContent=`已记录 ${Object.keys(contacts).length}/32 帧（含未确认候选，不代表验收）`;}
canvas.addEventListener('click',event=>{
 if(playing){document.querySelector('#contact-status').textContent='请先暂停，再标记素材支撑部位';return;}
 const bounds=canvas.getBoundingClientRect(),x=(event.clientX-bounds.left)*960/bounds.width,y=(event.clientY-bounds.top)*560/bounds.height;
 const sourceX=(facing*(x-480)+192)/2,sourceY=(y-(443-384*176/192))/2;
 if(sourceX<0||sourceX>=192||sourceY<0||sourceY>=192){document.querySelector('#contact-status').textContent='请点击素材范围内的支撑部位';return;}
 contacts[contactKey()]={x:Math.min(191.9,Math.round(sourceX*10)/10),y:Math.min(191.9,Math.round(sourceY*10)/10),part:contactPart.value,confidence:contactConfidence.value};
 if(saveContacts())contactStatus();else document.querySelector('#contact-status').textContent='浏览器保存失败，请导出备份';render();
});
document.querySelector('#remove-contact').onclick=()=>{delete contacts[contactKey()];saveContacts();contactStatus();render();};
function importContacts(text){
 const data=JSON.parse(text);if(!validContacts(data.contacts))throw new Error('invalid contacts');
 const previous=contacts;contacts=data.contacts;if(!saveContacts()){contacts=previous;throw new Error('storage unavailable');}contactStatus();render();
}
function contactJson(){return JSON.stringify({status:'人工或候选素材标记，未证明实战接触或验收通过',sourceSize:[192,192],groundPixel:176,contacts},null,2)+'\n';}
document.querySelector('#import-contact').onchange=async event=>{
 const file=event.target.files?.[0];if(!file)return;
 try{importContacts(await file.text());}
 catch{document.querySelector('#contact-status').textContent='导入失败：文件格式或浏览器存储不可用';}
 event.target.value='';
};
document.querySelector('#import-text').onclick=()=>{try{importContacts(document.querySelector('#contact-json').value);}catch{document.querySelector('#contact-status').textContent='导入失败：文本格式或浏览器存储不可用';}};
document.querySelector('#export-text').onclick=()=>{document.querySelector('#contact-json').value=contactJson();};
document.querySelector('#export').onclick=()=>{
 const blob=new Blob([contactJson()],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='boss-manual-contact-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
contactStatus();
const oneShot=()=>action.value==='death'||action.value==='hitdeath';
// Match configured brute combat animation rates and the 0.7s death lifetime.
const fps={walk:6,attack:6,hit:8,death:6};
const groups={walk:['walk'],attack:['attack'],hit:['hit'],death:['death'],transition:['walk','attack','walk'],hitdeath:['hit','death']};
function timeline(mode){const result=[];for(const kind of groups[mode]){for(let i=1;i<=4;i++)result.push({kind,index:i,duration:kind==='death'&&i===4?.2:1/fps[kind]});}return result;}
function current(){const frames=timeline(action.value),total=frames.reduce((n,f)=>n+f.duration,0);let time=oneShot()?Math.min(elapsed,total-1e-7):elapsed%total;for(const frame of frames){if(time<frame.duration)return frame;time-=frame.duration;}return frames.at(-1);}
function render(){const {kind,index}=current(),img=images[`${boss.value}-${kind}-${index}`];ctx.clearRect(0,0,960,560);ctx.fillStyle='#667f56';ctx.fillRect(0,0,960,560);ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(480,440,110,28,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ef524e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,440);ctx.lineTo(960,440);ctx.stroke();ctx.save();ctx.translate(480,440);ctx.scale(facing,1);if(img.complete&&img.naturalWidth)ctx.drawImage(img,-192,3-384*176/192,384,384);const contact=contacts[contactKey()];if(contact){ctx.fillStyle='#00ffff';ctx.beginPath();ctx.arc(-192+contact.x*2,3-384*176/192+contact.y*2,5,0,Math.PI*2);ctx.fill();}ctx.restore();status.textContent=`${kind} ${index}/4 · ${facing===1?'右':'左'} · ${playing?'播放':'暂停'}`;}
function tick(t){if(then&&playing)elapsed+=Math.min((t-then)/1000,.05)*Number(speed.value);then=t;if(oneShot()&&elapsed>=timeline(action.value).reduce((n,f)=>n+f.duration,0)){playing=false;document.querySelector('#toggle').textContent='播放';}render();requestAnimationFrame(tick);}requestAnimationFrame(tick);
document.querySelector('#toggle').onclick=e=>{if(!playing&&oneShot()&&elapsed>=timeline(action.value).reduce((n,f)=>n+f.duration,0)-1e-6)elapsed=0;playing=!playing;e.target.textContent=playing?'暂停':'播放';};document.querySelector('#step').onclick=()=>{playing=false;document.querySelector('#toggle').textContent='播放';const frames=timeline(action.value),total=frames.reduce((n,f)=>n+f.duration,0);let time=elapsed%total,boundary=0;for(const frame of frames){boundary+=frame.duration;if(time<boundary-1e-8){elapsed+=boundary-time+1e-5;if(oneShot())elapsed=Math.min(elapsed,total-1e-7);break;}}render();};document.querySelector('#facing').onclick=e=>{facing=-facing;e.target.textContent=`朝向：${facing===1?'右':'左'}`;render();};document.querySelector('#restart').onclick=()=>{elapsed=0;render();};for(const el of [boss,action])el.onchange=()=>{elapsed=0;render();};
