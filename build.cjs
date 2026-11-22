/* Rebuild the self-contained HTML with Node.js. Playing the HTML does not require Node.js. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=__dirname,src=path.join(root,'src');
const audioFiles={launch:['Shoot.wav','audio/wav'],land:['Select.wav','audio/wav'],star:['Coin.wav','audio/wav'],perfect:['perfect-a.mp3','audio/mpeg'],fail:['Hit.wav','audio/wav']};
const assets=Object.fromEntries(Object.entries(audioFiles).map(([name,[file,mime]])=>[name,'data:'+mime+';base64,'+fs.readFileSync(path.join(root,'audio',file)).toString('base64')]));
const audioData='globalThis.StarHopAudioAssets='+JSON.stringify(assets)+';';
const musicData='globalThis.StarHopMusicSource='+JSON.stringify('data:audio/ogg;base64,'+fs.readFileSync(path.join(root,'audio','space-arp.ogg')).toString('base64'))+';';
function read(name){if(name==='audio-data.js')return audioData;return fs.readFileSync(path.join(src,name),'utf8')}
function inline(name){return read(name).replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>'+read(f)+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>{const js=read(f);new vm.Script(js,{filename:f});return '<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>'})}
const bridge=`<script>document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const href=a.getAttribute('href');if(['index.html','levels.html','review.html','planet.html'].includes(href)){e.preventDefault();parent.postMessage({starHopNavigate:href},'*')}});<\/script>`;
const games={levels:inline('review.html'),planet:inline('planet.html')};
function build(filename,judgeMode){
const config=judgeMode?'<script>globalThis.StarHopJudge=true;</script>':'';
const scenes=Object.fromEntries(Object.entries(games).map(([mode,game])=>[
  mode,game.replace('<script>',config+'<script>').replace('</body>',bridge+'</body>')
]));
let html=inline('index.html');
if(judgeMode)html=html.replace('<title>行星行</title>','<title>行星行 · 自由选关</title>');
html=html.replace('<body>','<body><iframe id="game" title="行星行游戏画面" style="display:none;position:fixed;inset:0;width:100%;height:100dvh;border:0;background:#0b1220;z-index:10"></iframe>');
html=html.replace('</body>',`<script type="application/json" id="game-data">${JSON.stringify(scenes).replace(/</g,'\\u003c')}</script><script>
${read('settings.js')}
const scenes=JSON.parse(document.getElementById('game-data').textContent),frame=document.getElementById('game');
const routes={'levels.html':'levels','review.html':'levels','planet.html':'planet','index.html':${JSON.stringify(judgeMode?'home':'')}};
const startScene=${judgeMode?"new URLSearchParams(location.search).has('level')?'levels':''":"''"};
function route(){const mode=location.hash.slice(1)||startScene;if(Object.hasOwn(scenes,mode)){frame.onload=()=>frame.contentWindow.focus();const level=Number(new URLSearchParams(location.search).get('level'));const scene=scenes[mode].replace('<script>','<script>globalThis.StarHopInputMode='+JSON.stringify(StarHopSettings.mode)+';');frame.srcdoc=mode==='levels'&&Number.isInteger(level)&&level>0?scene.replace('globalThis.StarHopJudge=true;','globalThis.StarHopJudge=true;globalThis.StarHopRequestedLevel='+level+';'):scene;frame.style.display='block';document.body.style.overflow='hidden'}else{frame.style.display='none';frame.removeAttribute('srcdoc');document.body.style.overflow=''}}
document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const href=a.getAttribute('href');if(Object.hasOwn(routes,href)){e.preventDefault();location.hash=routes[href]}});
addEventListener('message',e=>{if(e.source===frame.contentWindow&&Object.hasOwn(routes,e.data?.starHopNavigate))location.hash=routes[e.data.starHopNavigate]});
addEventListener('hashchange',route);route();
</script></body>`);
html=html.replace('</body>',()=>'<script>'+musicData+'<'+ '/script><script>'+read('music.js')+'<'+ '/script></body>');
fs.writeFileSync(path.join(root,filename),html);
console.log('Built',filename,Buffer.byteLength(html),'bytes');
}
build('index.html',false);
build('judge.html',true);

