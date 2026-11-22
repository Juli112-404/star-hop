const StarHopSettings=(()=>{
  const key='star-hop-input-mode-v1';
  let mode='click';
  try{if(localStorage.getItem(key)==='release')mode='release'}catch{}
  const frame=document.querySelector('#game');
  const button=document.createElement('button');
  button.type='button';
  button.className='settings-toggle';
  button.textContent='⚙';
  button.setAttribute('aria-label','操作设置');
  const dialog=document.createElement('dialog');
  dialog.className='input-settings';
  dialog.innerHTML='<form method="dialog"><h2>操作方式</h2>'+
    '<label><input type="radio" name="input-mode" value="click">点击起跳</label>'+
    '<label><input type="radio" name="input-mode" value="release">松手起跳</label>'+
    '<button type="submit">确定</button></form>';
  document.body.append(button,dialog);
  for(const radio of dialog.querySelectorAll('input'))radio.checked=radio.value===mode;
  button.onclick=()=>dialog.showModal();
  dialog.addEventListener('change',event=>{
    const value=event.target.value;
    if(value!=='click'&&value!=='release')return;
    mode=value;
    try{localStorage.setItem(key,mode)}catch{}
    frame.contentWindow.postMessage({starHopInputMode:mode},'*');
  });
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  function visibility(){
    const scene=location.hash.slice(1);
    button.hidden=scene==='levels'||scene==='planet'||
      (!scene&&new URLSearchParams(location.search).has('level'));
    if(button.hidden)dialog.close();
  }
  addEventListener('hashchange',visibility);
  visibility();
  return {get mode(){return mode}};
})();
