/* Диагностика основного плеера. Только записывает: на воспроизведение не влияет. */
(()=>{'use strict';
const el=document.getElementById('a'),P=HTMLMediaElement.prototype,KEY='vdiag',SKEY='vdiag_stop',MAX=1000;
const read=k=>{try{const x=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(x)?x:[]}catch(e){return[]}};
let buf=read(KEY),stop=read(SKEY),n=0,expect=null,after=0,timer=0,sec=0,count=0,lost=0,lastBody='';
const flush=()=>{clearTimeout(timer);timer=0;try{localStorage.setItem(KEY,JSON.stringify(buf));localStorage.setItem(SKEY,JSON.stringify(stop))}catch(e){buf=buf.slice(-Math.floor(MAX/2))}};
const get=f=>{try{return f()}catch(e){return'?'}};
const short=u=>!u?'пусто':String(u).startsWith('blob:')?'blob:…'+String(u).slice(-8):String(u).startsWith('data:')?'data:':'…/'+String(u).split(/[?#]/)[0].split('/').pop().slice(-30);
const snap=()=>'vis='+document.visibilityState+' disc='+(document.wasDiscarded===undefined?'?':+document.wasDiscarded)+' paused='+ +el.paused+' ended='+ +el.ended+' t='+(el.currentTime||0).toFixed(3)+'/'+(isFinite(el.duration)?el.duration.toFixed(1):'?')+' ready='+el.readyState+' net='+el.networkState+' vol='+el.volume.toFixed(2)+' muted='+ +el.muted+' dom='+ +el.isConnected+' src='+short(el.getAttribute('src'))+' sw='+get(()=>+switching)+' seq='+get(()=>seq)+' stopWhy='+get(()=>wantStop||'-')+' трек="'+get(()=>cur?String(cur.name).slice(0,40):'-')+'"';
const stack=()=>String(new Error().stack||'').split('\n').slice(1).filter(l=>!l.includes('diag.js')).slice(0,6).map(l=>l.trim().replace(/^at /,'').replace(/\(?(?:https?|blob):\S*\/([^\/\s)]*:\d+:\d+)\)?/,'$1')).join(' < ')||'вне JS приложения';
function add(body,important){const now=Date.now(),s=Math.floor(now/1000);if(s!==sec){sec=s;count=0}
if(++count>(important?150:50)){lost++;return}
const d=new Date(now),tm=d.toLocaleTimeString('ru-RU')+'.'+String(now%1000).padStart(3,'0');
if(body===lastBody&&buf.length){buf[buf.length-1]=buf[buf.length-1].replace(/( ×(\d+))?$/,(m,x,k)=>' ×'+((+k||1)+1));return}
lastBody=body;const line=d.toLocaleDateString('ru-RU')+' '+tm+' '+body+(lost?' [пропущено записей: '+lost+']':'');lost=0;
buf.push(line);if(buf.length>MAX)buf.splice(0,buf.length-MAX);if(after>0){after--;stop.push(line)}
if(!timer)timer=setTimeout(flush,1000)}
/* вызовы из JavaScript */
function call(what,fn){const id=++n,before=el.paused,st=stack();add('ВЫЗОВ #'+id+' '+what+' | '+snap()+' | стек: '+st,true);
const r=fn();if(!before&&el.paused)expect={id,what,at:performance.now()};return{id,r}}
el.play=function(){const c=call('play()',()=>P.play.call(el));if(c.r&&c.r.then)c.r.then(()=>add('play() #'+c.id+' выполнен'),e=>add('play() #'+c.id+' отклонён: '+e.name+' '+e.message,true));return c.r};
el.pause=function(){call('pause()',()=>P.pause.call(el))};
el.load=function(){call('load()',()=>P.load.call(el))};
for(const prop of ['src','srcObject']){const d=Object.getOwnPropertyDescriptor(P,prop);if(d&&d.set)Object.defineProperty(el,prop,{configurable:true,get(){return d.get.call(el)},set(v){call(prop+' = '+(prop==='src'?short(v):v?'объект':'null'),()=>d.set.call(el,v))}})}
const isSrc=x=>String(x).toLowerCase()==='src';
for(const m of ['setAttribute','removeAttribute','toggleAttribute','setAttributeNS','removeAttributeNS','setAttributeNode','removeAttributeNode']){const f=Element.prototype[m];el[m]=function(...args){
const name=m.endsWith('NS')?args[1]:m.endsWith('Node')?args[0]&&args[0].name:args[0];if(!isSrc(name))return f.apply(el,args);
return call(m+'(src)',()=>f.apply(el,args)).r}}
el.remove=function(){call('remove()',()=>Element.prototype.remove.call(el))};
/* страховка: изменения src и удаление элемента любым другим путём */
new MutationObserver(()=>add('DOM: атрибут src изменён | '+snap())).observe(el,{attributes:true,attributeFilter:['src']});
new MutationObserver(l=>{if(l.some(x=>[...x.removedNodes].some(k=>k===el||k.contains&&k.contains(el))))add('DOM: audio удалён из страницы | '+snap(),true)}).observe(document.documentElement,{childList:true,subtree:true});
/* события (подписка раньше обработчиков приложения) */
for(const ev of ['play','playing','pause','ended','emptied','abort','loadstart','loadedmetadata','waiting','stalled','suspend','error','volumechange','ratechange'])el.addEventListener(ev,()=>{
if(ev==='playing'){expect=null;add('СОБЫТИЕ playing | '+snap(),true);return}
if(ev!=='pause'){add('СОБЫТИЕ '+ev+(ev==='volumechange'?'':' | '+snap()),ev==='ended');return}
const e=expect&&performance.now()-expect.at<2000?expect:null;expect=null;
const why=e?'после вызова из JS #'+e.id+' '+e.what:el.ended?'конец трека':'БЕЗ ПЕРЕХВАЧЕННОГО ВЫЗОВА JS';
if(!e&&!el.ended){add('!!! СОБЫТИЕ pause: '+why+' | '+snap(),true);stop=buf.slice(-150);after=60;flush()}else{add('СОБЫТИЕ pause: '+why+' | '+snap(),true);flush()}});
/* уведомление */
const ms=navigator.mediaSession;if(ms){const set=ms.setActionHandler.bind(ms);try{ms.setActionHandler=(k,f)=>set(k,f&&(x=>{add('УВЕДОМЛЕНИЕ: команда '+k+' | '+snap(),true);return f(x)}))}catch(e){}
const d=window.MediaSession&&Object.getOwnPropertyDescriptor(MediaSession.prototype,'playbackState');if(d&&d.set)Object.defineProperty(ms,'playbackState',{configurable:true,get(){return d.get.call(ms)},set(v){add('mediaSession.playbackState = '+v);d.set.call(ms,v)}})}
/* страница */
document.addEventListener('visibilitychange',()=>{add('СТРАНИЦА visibility | '+snap(),true);flush()});
for(const ev of ['freeze','resume'])document.addEventListener(ev,()=>{add('СТРАНИЦА '+ev+' | '+snap(),true);flush()});
for(const ev of ['pagehide','pageshow'])addEventListener(ev,()=>{add('СТРАНИЦА '+ev+' | '+snap(),true);flush()});
add('===== запуск приложения | '+snap(),true);
window.DIAG={text:()=>(stop.length?'--- Вокруг последней паузы без вызова JS ---\n'+stop.join('\n')+'\n\n':'--- Пауз без вызова JS не записано ---\n\n')+'--- Подробная диагностика (до '+MAX+' записей) ---\n'+buf.join('\n'),clear:()=>{buf=[];stop=[];after=0;lastBody='';flush()}};
})();
