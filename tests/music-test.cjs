const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const documentEvents={},events={},instances=[],messages=[];
const child={postMessage(message){messages.push(message)}};
let button,autoplayBlocked=true;
class Audio {
  constructor(source){this.src=source;this.paused=true;this.currentTime=0;instances.push(this)}
  play(){
    if(autoplayBlocked)return Promise.reject(Error('NotAllowedError'));
    this.paused=false;return Promise.resolve();
  }
  pause(){this.paused=true}
}
const document={
  hidden:false,
  body:{append(value){button=value}},
  createElement(){return {setAttribute(){}}},
  querySelector(){return {contentWindow:child}},
  addEventListener(name,fn){documentEvents[name]=fn}
};
const location={hash:'',search:''};
const scope=vm.createContext({
  Audio,document,location,URLSearchParams,StarHopMusicSource:'test-song',
  localStorage:{getItem(){return null},setItem(){}},
  addEventListener(name,fn){events[name]=fn}
});
const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve()};
const send=request=>events.message({source:child,data:{starHopSound:request}});
(async()=>{
  vm.runInContext(fs.readFileSync('src/music.js','utf8'),scope);
  await flush();
  assert.equal(instances.length,1);
  const music=instances[0];
  assert(music.paused);
  autoplayBlocked=false;
  documentEvents.pointerdown();
  await flush();assert(!music.paused);
  music.currentTime=13.5;
  for(const mode of ['levels','home','planet','levels']){
    location.hash='#'+mode;events.hashchange();
    send({type:'ready'});send({type:'unlock'});
    await flush();
    assert.equal(instances.length,1);
    assert(!music.paused);
    assert.equal(music.currentTime,13.5);
  }
  send({type:'mute',muted:true});assert(music.paused);
  send({type:'mute',muted:false});await flush();assert(!music.paused);
  assert.equal(music.currentTime,13.5);
  document.hidden=true;documentEvents.visibilitychange();assert(music.paused);
  document.hidden=false;documentEvents.visibilitychange();await flush();assert(!music.paused);
  assert.equal(music.currentTime,13.5);
  events.message({source:{},data:{starHopSound:{type:'mute',muted:true}}});
  assert(!music.paused,'only the active game frame can change sound preferences');
  events.pagehide();assert(music.paused);
  assert(messages.length>0);
  console.log('PASS one continuous home soundtrack, blocked-autoplay retry, mode changes, shared mute and background pause without rewinding');
})().catch(error=>{console.error(error);process.exitCode=1});
