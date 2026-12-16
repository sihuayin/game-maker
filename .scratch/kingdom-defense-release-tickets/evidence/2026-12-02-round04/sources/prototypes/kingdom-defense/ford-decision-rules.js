'use strict';
// Pure snapshot rules for the independent ford decision page.
function fordDecisionSnapshot(state){
 const gate=state?.routeGate;
 if(!gate||state.done||!['wave','build'].includes(state.phase))return null;
 const preparing=state.phase==='build';
 const wave=preparing?state.levelConfig?.waves?.[state.wave]:null;
 if(preparing&&!wave)return null;
 const route=preparing?wave.gateRoute:gate.route;
 const next=gate.routes.find(id=>id!==route);
 const locked={north:0,south:0},fixed={north:0,south:0};
 let movable=0;
 for(const spawn of preparing?wave.spawns:state.queue){
  if(spawn.route===undefined)movable++;
  else if(Object.hasOwn(fixed,spawn.route))fixed[spawn.route]++;
 }
 if(!preparing)for(const enemy of state.enemies){
  if(enemy.remove||enemy.removed||enemy.hp!==undefined&&enemy.hp<=0)continue;
  if(!enemy.gateControlled){if(Object.hasOwn(fixed,enemy.route))fixed[enemy.route]++;}
  else if(enemyBeforeDefenseFork(enemy,gate))movable++;
  else if(Object.hasOwn(locked,enemy.route))locked[enemy.route]++;
 }
 return {preparing,route,next,movable,locked,fixed,wave:state.wave,used:!!gate.used};
}
function openFordDecision(state){
 const snapshot=fordDecisionSnapshot(state);
 return snapshot?{state,snapshot,queue:[...(state.queue??[])],enemies:[...(state.enemies??[])],signature:fordDecisionSignature(state),active:true}:null;
}
function fordDecisionSignature(state){
 return JSON.stringify({queue:(state.queue??[]).map(({id,route})=>[id,route]),
  enemies:(state.enemies??[]).map(enemy=>[enemy.d,enemy.route,enemy.gateControlled,enemy.remove,enemy.removed,enemy.hp,enemy.a?.sprite])});
}
function closeFordDecision(ticket){
 if(ticket)ticket.active=false;
}
function validFordDecision(ticket,state){
 if(!ticket?.active||ticket.state!==state||state.done||state.phase!=='wave'||state.routeGate?.used)return false;
 if(ticket.queue.length!==state.queue.length||ticket.enemies.length!==state.enemies.length||
  ticket.queue.some((spawn,index)=>spawn!==state.queue[index])||ticket.enemies.some((enemy,index)=>enemy!==state.enemies[index]))return false;
 const current=fordDecisionSnapshot(state);
 return !!current&&current.movable>0&&JSON.stringify(current)===JSON.stringify(ticket.snapshot)&&fordDecisionSignature(state)===ticket.signature;
}
// A decision can be committed while the player remains paused, without changing pause state.
function commitFordDecision(ticket,state,{waitingForHeavy=false}={}){
 if(waitingForHeavy||!validFordDecision(ticket,state))return false;
 const gate=state.routeGate;
 gate.route=ticket.snapshot.next;gate.used=true;
 for(const enemy of state.enemies)if(enemyBeforeDefenseFork(enemy,gate))enemy.route=gate.route;
 closeFordDecision(ticket);
 return true;
}
// The teaching prompt must not wait forever for a front enemy defeated before the fork.
function fordDecisionTeachingStatus(state){
 const snapshot=fordDecisionSnapshot(state);
 if(!snapshot||snapshot.preparing)return null;
 if(!snapshot.movable||snapshot.used)return 'closed';
 const front=state.levelConfig?.waves?.[state.wave-1]?.timing?.front;
 if(!front)return null;
 const pending=state.queue.some(spawn=>spawn.route===undefined&&spawn.id===front)||
  state.enemies.some(enemy=>enemy.a?.sprite===front&&enemyBeforeDefenseFork(enemy,state.routeGate));
 return pending?'waiting':'ready';
}
