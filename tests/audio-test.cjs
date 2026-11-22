const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const handlers={},windowHandlers={},played=[],media=[];
let audioContext,mutedValue;
class Music {
  constructor(){this.paused=true;this.currentTime=0;media.push(this)}
  play(){this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
}
class Context {
  constructor(){audioContext=this;this.currentTime=0;this.destination={};this.state='running'}
  resume(){this.state='running';return Promise.resolve()}
  suspend(){this.state='suspended';return Promise.resolve()}
  createGain(){return {gain:{value:1,setValueAtTime(value){this.value=value}},connect(){},disconnect(){}}}
  decodeAudioData(bytes){return Promise.resolve({name:new TextDecoder().decode(bytes)})}
  createBufferSource(){
    return {
      connect(){},disconnect(){},
      start(){played.push(this.buffer.name)},
      stop(){this.onended?.()}
    };
  }
}
const document={
  hidden:false,
  addEventListener(name,fn){handlers[name]=fn},
  createElement(){return {attributes:{},setAttribute(name,value){this.attributes[name]=value}}}
};
const assets=Object.fromEntries(['music','launch','land','star','perfect','fail'].map(name=>[
  name,'data:audio/wav;base64,'+Buffer.from(name).toString('base64')
]));
const scope=vm.createContext({
  document,Audio:Music,AudioContext:Context,TextDecoder,Uint8Array,atob,
  parent:{postMessage(){}},
  StarHopAudioAssets:assets,performance:{now:()=>0},
  addEventListener(name,fn){windowHandlers[name]=fn},
  localStorage:{getItem:()=>mutedValue,setItem:(name,value)=>{mutedValue=value}}
});
vm.runInContext(fs.readFileSync('src/audio.js','utf8')+';globalThis.sound=StarHopAudio;',scope);
const sound=scope.sound;
const tick=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve()};
const game=()=>({used:0,perfects:0,collected:new Set(),state:'playing',flight:false,inTransit:false});

(async()=>{
  let button;
  sound.mount({append(value){button=value}});
  const g=game();
  sound.reset(g);
  assert.equal(media.length,0,'game scene never creates background music');
  handlers.pointerdown();
  await tick();
  sound.play('launch');
  g.used=1;g.flight=true;sound.watch(g);
  for(let i=0;i<12;i++)sound.watch(g);
  g.flight=false;g.perfects=1;g.collected.add(0);
  sound.watch(g);sound.watch(g);
  assert.deepEqual(played,['launch','perfect','star']);
  g.used=2;g.inTransit=true;g.perfects=2;sound.watch(g);
  assert.equal(played.length,3,'wait for both balls');
  g.inTransit=false;sound.watch(g);sound.watch(g);
  assert.equal(played.at(-1),'perfect');
  g.used=3;g.flight=true;sound.watch(g);
  g.flight=false;sound.watch(g);
  assert.equal(played.at(-1),'land');
  button.onclick();await tick();
  assert.equal(button.attributes['aria-pressed'],'false');
  const count=played.length;
  sound.play('launch');assert.equal(played.length,count);
  button.onclick();await tick();
  g.state='dead';sound.watch(g);sound.watch(g);
  assert.equal(played.at(-1),'fail');
  sound.reset(game());await tick();
  document.hidden=true;handlers.visibilitychange();
  windowHandlers.pagehide();await tick();assert.equal(audioContext.state,'suspended');
  console.log('PASS gesture unlock, one cue per real landing, twin settlement, star banking, mute, pause, failure, restart and page leave');
})().catch(error=>{console.error(error);process.exitCode=1});
