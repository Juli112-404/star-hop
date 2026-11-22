/* One soundtrack lives in the outer page for the entire visit. */
(()=>{
  const key='star-hop-audio-muted-v1';
  const frame=document.querySelector('#game');
  const music=new Audio(globalThis.StarHopMusicSource);
  music.preload='auto';
  music.loop=true;
  music.volume=.17;
  let muted=false,starting=false;
  try{muted=localStorage.getItem(key)==='true'}catch{}
  const button=document.createElement('button');
  button.type='button';
  button.className='audio-toggle home-audio';
  document.body.append(button);

  function broadcast(){
    frame.contentWindow.postMessage({starHopSound:{type:'state',muted}},'*');
  }
  function updateButton(){
    button.textContent=muted?'♪×':'♪';
    button.setAttribute('aria-label',muted?'开启声音':'静音');
    button.setAttribute('aria-pressed',String(!muted));
  }
  function sync(){
    if(muted||document.hidden){
      music.pause();
      return;
    }
    if(starting||!music.paused)return;
    starting=true;
    music.play().catch(()=>{}).finally(()=>{
      starting=false;
      if(muted||document.hidden)music.pause();
    });
  }
  function applyMuted(value){
    muted=!!value;
    try{localStorage.setItem(key,String(muted))}catch{}
    updateButton();broadcast();sync();
  }
  button.onclick=()=>applyMuted(!muted);
  function visibility(){
    button.hidden=Object.hasOwn({levels:1,planet:1},location.hash.slice(1))||
      (location.hash===''&&new URLSearchParams(location.search).has('level'));
  }
  document.addEventListener('pointerdown',sync,{capture:true});
  document.addEventListener('keydown',sync,{capture:true});
  document.addEventListener('visibilitychange',sync);
  addEventListener('pagehide',()=>music.pause());
  addEventListener('pageshow',sync);
  addEventListener('hashchange',visibility);
  addEventListener('message',event=>{
    if(event.source!==frame.contentWindow)return;
    const request=event.data?.starHopSound;
    if(!request)return;
    if(request.type==='mute')applyMuted(request.muted);
    else if(request.type==='ready')broadcast();
    else if(request.type==='unlock')sync();
  });
  updateButton();visibility();sync();
})();
