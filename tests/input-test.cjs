const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {OrbitGame}=require('../src/levels-engine');
const stages=require('../src/review-data');
const source=fs.readFileSync('src/input.js','utf8');
function setup(mode='click',level=stages[0]){
  const listeners={},docListeners={},events={},parent={};
  let game=new OrbitGame(level),allowed=true,pointOnCanvas=true,shots=0;
  const captured=new Set();
  const canvas={
    addEventListener(name,fn){listeners[name]=fn},
    setPointerCapture(id){captured.add(id)},
    hasPointerCapture(id){return captured.has(id)},
    releasePointerCapture(id){captured.delete(id)}
  };
  const document={
    hidden:false,
    elementFromPoint(){return pointOnCanvas?canvas:null},
    addEventListener(name,fn){docListeners[name]=fn}
  };
  const scope=vm.createContext({
    document,parent,StarHopInputMode:mode,
    addEventListener(name,fn){events[name]=fn}
  });
  vm.runInContext(source+';globalThis.input=StarHopInput;',scope);
  scope.input.bind(canvas,{
    getGame:()=>game,
    enabled:()=>allowed,
    action(){shots++;game.action()}
  });
  function event(name,extra={}){
    listeners[name]({pointerId:1,isPrimary:true,button:0,clientX:120,clientY:200,
      preventDefault(){},target:canvas,...extra});
  }
  function step(frames){for(let f=0;f<frames;f++)scope.input.step(game,1/120)}
  return {input:scope.input,event,step,canvas,document,events,docListeners,
    get game(){return game},get shots(){return shots},
    setGame(value){game=value},setEnabled(value){allowed=value},
    setPointOnCanvas(value){pointOnCanvas=value},
    setMode(value){events.message({source:parent,data:{starHopInputMode:value}})}
  };
}

const click=setup();
click.event('pointerdown');assert.equal(click.shots,1);
click.event('pointerup');assert.equal(click.shots,1);
click.event('pointerdown');assert.equal(click.shots,1,'airborne inputs cannot launch again');

const held=setup('release'),reference=new OrbitGame(stages[0]);
const startingAngle=held.game.angle;
held.step(40);for(let f=0;f<40;f++)reference.step(1/120,false);
assert.equal(held.game.angle,startingAngle,'release mode waits at its starting angle');
assert(held.game.time>0,'world time still advances before holding');
held.event('pointerdown');
assert.equal(held.shots,0);
for(let frame=0;frame<63;frame++){
  held.step(1);reference.step(1/120);
  assert(held.input.holding());
}
assert.equal(JSON.stringify(held.game),JSON.stringify(reference),'hold cannot change orbit speed, time or position');
held.event('pointerup');reference.action();
assert.equal(JSON.stringify(held.game),JSON.stringify(reference),'release launches at the exact current angle');
assert.equal(held.shots,1);
held.event('pointerup');assert.equal(held.shots,1);

for(const type of ['pointercancel','lostpointercapture']){
  const test=setup('release');test.event('pointerdown');test.event(type);test.event('pointerup');
  assert.equal(test.shots,0,type);
}
for(const reason of ['outside','pause','new game','hidden','blur','pagehide','button','mode change']){
  const test=setup('release');test.event('pointerdown');
  if(reason==='outside')test.setPointOnCanvas(false);
  if(reason==='pause')test.setEnabled(false);
  if(reason==='new game')test.setGame(new OrbitGame(stages[0]));
  if(reason==='hidden'){test.document.hidden=true;test.docListeners.visibilitychange()}
  if(reason==='blur'||reason==='pagehide')test.events[reason]();
  if(reason==='button')test.docListeners.pointerdown({target:{}});
  if(reason==='mode change')test.setMode('click');
  test.event('pointerup');
  assert.equal(test.shots,0,reason);
}
const timeout=setup('release',{nodes:[{x:100,y:300,r:60,launchSeconds:.2},{x:400,y:300,r:50,goal:true}]});
timeout.event('pointerdown');timeout.step(26);
assert.equal(timeout.game.state,'dead');
assert.equal(timeout.input.holding(),false);
timeout.event('pointerup');assert.equal(timeout.shots,0);
const idleTimeout=setup('release',{nodes:[{x:100,y:300,r:60,launchSeconds:.2},{x:400,y:300,r:50,goal:true}]});
idleTimeout.step(26);
assert.equal(idleTimeout.game.state,'dead','idle orbit does not freeze the departure timer');

const moving=setup('release',{nodes:[{x:160,y:250,r:50,move:{axis:'x',amp:30,rate:1}},{x:400,y:350,r:50,goal:true}]});
const initial=moving.game.ball.x,angle=moving.game.angle;
moving.step(60);
assert.equal(moving.game.angle,angle);
assert.notEqual(moving.game.ball.x,initial,'a stationary orbiter follows the moving planet');

const twinProof=require('./star-proofs.json')[29].route[0];
const twins=setup('release',stages[29]);
twins.event('pointerdown');twins.step(Math.round(twinProof.wait*120));twins.event('pointerup');
for(let f=0;f<1100&&(twins.game.flight||twins.game.inTransit)&&twins.game.state==='playing';f++)twins.step(1);
assert.equal(twins.game.state,'playing');
assert.equal(twins.game.current,twinProof.target);
{
  const frozen=twins.game.angle,gap=twins.game.twinGap();
  twins.step(30);
  assert.equal(twins.game.angle,frozen);
  assert(Math.abs(twins.game.twin.angle-twins.game.angle-gap)<1e-8);
}

const fingers=setup('release');
fingers.event('pointerdown');
fingers.event('pointerdown',{pointerId:2,isPrimary:false});
fingers.event('pointerup',{pointerId:2,isPrimary:false});
assert(fingers.input.holding());
fingers.event('pointerup');assert.equal(fingers.shots,1);
const right=setup('release');right.event('pointerdown',{button:2});right.event('pointerup',{button:2});
assert.equal(right.shots,0);
console.log('PASS idle orbit hold, original rotation speed while pressed, running clocks and moving planets, preserved click/twin physics and pointer cancellation');

for(const type of ['touchstart','selectstart','dragstart','contextmenu']){
  const mobile=setup('release');let prevented=false;
  mobile.event('pointerdown');
  mobile.event(type,{preventDefault(){prevented=true}});
  assert(prevented,type+' must suppress browser defaults');
  assert(mobile.input.holding(),type+' must preserve the hold');
  mobile.step(20);mobile.event('pointerup');
  assert.equal(mobile.shots,1,type+' must still release exactly once');
}
const css=fs.readFileSync('src/style.css','utf8');
assert(css.includes('html,body,body *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'));
console.log('PASS mobile native selection/callout prevention preserves hold and release');
