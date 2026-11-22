/* Audio is activated by a pointer or keyboard gesture, with embedded offline assets. */
const StarHopAudio=(()=>{
  const assets=globalThis.StarHopAudioAssets;
  const key='star-hop-audio-muted-v1';
  let muted=false;
  try{muted=localStorage.getItem(key)==='true'}catch{}
  const volumes={launch:.34,land:.30,star:.30,perfect:.38,fail:.29};
  let context,master,loading,unlocked=false;
  let watched=null,settledShots=0,lastPerfects=0,collected=0,dead=false;
  const buffers=new Map(),sources=new Set();
  let button;

  function notify(type){
    parent.postMessage({starHopSound:{type,muted}},'*');
  }
  function unlock(){
    unlocked=true;
    const AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!context&&AudioContext){
      context=new AudioContext();
      master=context.createGain();
      master.gain.value=muted?0:1;
      master.connect(context.destination);
      loading=Promise.all(Object.keys(volumes).map(async name=>{
        const encoded=assets[name].split(',')[1];
        const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
        try{buffers.set(name,await context.decodeAudioData(bytes.buffer))}catch{}
      }));
    }
    context?.resume().catch(()=>{});
    notify('unlock');
  }
  function play(name){
    if(muted||!unlocked||!context||document.hidden)return;
    const requested=performance.now();
    const start=()=>{
      const buffer=buffers.get(name);
      if(!buffer||muted||document.hidden||performance.now()-requested>300)return;
      const source=context.createBufferSource();
      const gain=context.createGain();
      gain.gain.value=volumes[name];
      source.buffer=buffer;
      source.connect(gain);gain.connect(master);
      sources.add(source);
      source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect()};
      source.start();
    };
    if(buffers.has(name))start();else loading?.then(start);
  }
  function updateButton(){
    if(!button)return;
    button.textContent=muted?'♪×':'♪';
    button.setAttribute('aria-label',muted?'开启声音':'静音');
    button.setAttribute('aria-pressed',String(!muted));
    button.title=muted?'开启声音':'静音';
  }
  function mount(parent){
    button=document.createElement('button');
    button.type='button';
    button.className='audio-toggle';
    button.onclick=()=>{
      applyMuted(!muted);
      unlock();notify('mute');
    };
    parent.append(button);
    updateButton();
  }
  function reset(game){
    watched=game;
    settledShots=game.used;
    lastPerfects=game.perfects;
    collected=game.collected.size;
    dead=game.state==='dead';
  }
  function watch(game){
    if(watched!==game){reset(game);return}
    const failed=game.state==='dead';
    if(failed&&!dead)play('fail');
    const star=game.collected.size>collected;
    const landed=game.used>settledShots&&!game.flight&&!game.inTransit&&!failed;
    if(landed){
      play(game.perfects>lastPerfects?'perfect':'land');
      settledShots=game.used;
      lastPerfects=game.perfects;
    }
    if(star)play('star');
    collected=game.collected.size;
    dead=failed;
  }
  function applyMuted(value){
    muted=!!value;
    try{localStorage.setItem(key,String(muted))}catch{}
    if(master)master.gain.setValueAtTime(muted?0:1,context.currentTime);
    if(muted)for(const source of sources)source.stop();
    updateButton();
  }
  addEventListener('message',event=>{
    if(event.source===parent&&event.data?.starHopSound?.type==='state'){
      applyMuted(event.data.starHopSound.muted);
    }
  });
  document.addEventListener('pointerdown',unlock,{capture:true});
  document.addEventListener('keydown',unlock,{capture:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      for(const source of sources)source.stop();
    }
  });
  addEventListener('pagehide',()=>{
    for(const source of sources)source.stop();
    context?.suspend().catch(()=>{});
  });
  notify('ready');
  return {mount,play,reset,watch};
})();
