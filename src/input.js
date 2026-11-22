/* Release mode advances the orbit only while the player holds the pointer. */
const StarHopInput=(()=>{
  let mode=globalThis.StarHopInputMode==='release'?'release':'click';
  let cancelHold=()=>{},isHolding=()=>false;

  function bind(canvas,{getGame,action,enabled=()=>true}){
    let pointer=null,gameAtPress=null,shotsAtPress=0;
    function canStart(){
      const game=getGame();
      return enabled()&&game?.state==='playing'&&!game.flight&&!game.inTransit;
    }
    function validHold(){
      return pointer!==null&&canStart()&&getGame()===gameAtPress&&gameAtPress.used===shotsAtPress;
    }
    function cancel(){
      const id=pointer;
      pointer=null;gameAtPress=null;
      if(id!==null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    }
    cancelHold=cancel;
    isHolding=()=>{
      if(!validHold()){cancel();return false}
      return true;
    };
    canvas.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      event.preventDefault();
      if(pointer!==null||!canStart())return;
      if(mode==='click'){action();return}
      pointer=event.pointerId;
      gameAtPress=getGame();
      shotsAtPress=gameAtPress.used;
      try{canvas.setPointerCapture(pointer)}catch{cancel()}
    });
    canvas.addEventListener('pointerup',event=>{
      if(event.pointerId!==pointer)return;
      event.preventDefault();
      const launch=validHold()&&event.isPrimary&&event.button===0&&
        document.elementFromPoint(event.clientX,event.clientY)===canvas;
      cancel();
      if(launch)action();
    });
    canvas.addEventListener('pointercancel',event=>{if(event.pointerId===pointer)cancel()});
    canvas.addEventListener('lostpointercapture',event=>{if(event.pointerId===pointer)cancel()});
    canvas.addEventListener('contextmenu',event=>event.preventDefault());
    // Cancel native long-press selection without consuming pointerup or launching twice.
    canvas.addEventListener('touchstart',event=>event.preventDefault(),{passive:false});
    canvas.addEventListener('selectstart',event=>event.preventDefault());
    canvas.addEventListener('dragstart',event=>event.preventDefault());
    document.addEventListener('pointerdown',event=>{if(event.target!==canvas)cancel()},{capture:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
    addEventListener('blur',cancel);
    addEventListener('pagehide',cancel);
  }
  addEventListener('message',event=>{
    const value=event.data?.starHopInputMode;
    if(event.source===parent&&(value==='click'||value==='release')){
      cancelHold();mode=value;
    }
  });
  function step(game,dt){
    const rotate=mode!=='release'||isHolding();
    game.step(dt,rotate);
  }
  return {bind,holding:()=>isHolding(),mode:()=>mode,step};
})();
