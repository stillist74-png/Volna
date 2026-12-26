const $=id=>document.getElementById(id),a=$('a');
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
let dbReady=false,enter=true,db,tracks=[],lists=[],cur=null,queue=[],onlyFav=false,shuffle=false,repeat=false,url,timer,lines=[],active=-1,openPl=null;
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return''}};
const APPV='2026.12.26-10';
let LOG=[];try{LOG=JSON.parse(pref('vlog')||'[]')}catch(e){}
function log(k,m,d){try{const e={t:Date.now(),k,m:String(m).slice(0,300)};if(d)e.d=d;LOG.push(e);if(LOG.length>300)LOG=LOG.slice(-300);pref('vlog',JSON.stringify(LOG))}catch(e){}}
const pend=[];const put=(s,o)=>{if(!db){pend.push([s,o]);return}try{db.transaction(s,'readwrite').objectStore(s).put(o).onerror=()=>{log('db','Не удалось сохранить в базу (возможно, кончилось место)');$('msg').textContent='Не удалось сохранить: возможно, кончилось место.'}}catch(e){log('db','Ошибка записи в базу: '+(e&&e.message));$('msg').textContent='Не удалось сохранить.'}};
const del=(s,id)=>{if(db)try{db.transaction(s,'readwrite').objectStore(s).delete(id)}catch(e){}};
try{
const r=indexedDB.open('volna',2);
r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('t'))d.createObjectStore('t',{keyPath:'id'});if(!d.objectStoreNames.contains('p'))d.createObjectStore('p',{keyPath:'id'})};
r.onsuccess=()=>{db=r.result;for(const p of pend.splice(0))put(...p);let n=0;const done=()=>{if(++n===2){dbReady=true;render();renderPl()}};db.transaction('t').objectStore('t').getAll().onsuccess=e=>{tracks=e.target.result.filter(x=>!tracks.some(y=>y.id===x.id)).concat(tracks);done()};db.transaction('p').objectStore('p').getAll().onsuccess=e=>{lists=e.target.result.filter(x=>!lists.some(y=>y.id===x.id)).concat(lists);done()}};
r.onerror=()=>{dbReady=true;render();$('msg').textContent='Браузер не даёт сохранять: треки пропадут после закрытия.'};
}catch(e){dbReady=true;$('msg').textContent='Треки пропадут после закрытия страницы.'}
setTimeout(()=>{if(!dbReady){dbReady=true;render()}},4000);

function art(e,s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;e.style.background=`repeating-radial-gradient(circle at 12% 112%,rgba(8,6,20,.32) 0 7%,transparent 7% 14%),linear-gradient(135deg,hsl(${h} 78% 64%),hsl(${(h+70)%360} 72% 48%))`}
function setHeart(on){for(const id of ['like','mh']){$(id).textContent=on?'♥':'♡';$(id).classList.toggle('liked',on)}}
const cvu=new Map();
function setCover(e,t){if(t.cover){if(!cvu.has(t))cvu.set(t,URL.createObjectURL(t.cover));e.style.background='center/cover url('+cvu.get(t)+')'}else art(e,t.name)}
const dec=d=>{const k=d[0],b=d.subarray(1);let l=k===0?'windows-1251':k===3?'utf-8':'utf-16le';if(k===1&&b[0]===0xFE&&b[1]===0xFF)l='utf-16be';if(k===2)l='utf-16be';try{return new TextDecoder(l).decode(b).replace(/\0/g,'').trim()}catch(e){return''}};
const utf8=b=>new TextDecoder('utf-8').decode(b);
async function tagsFlac(f){const o={};let pos=4;
for(let n=0;n<64;n++){const h=new Uint8Array(await f.slice(pos,pos+4).arrayBuffer());if(h.length<4)break;
const last=h[0]&128,type=h[0]&127,len=(h[1]<<16)|(h[2]<<8)|h[3];pos+=4;
if((type===4||type===6)&&len<6e6){const d=new Uint8Array(await f.slice(pos,pos+len).arrayBuffer()),dv=new DataView(d.buffer);
if(type===4){let p=4+dv.getUint32(0,true);const c=dv.getUint32(p,true);p+=4;
for(let i=0;i<c&&p+4<=d.length;i++){const l=dv.getUint32(p,true);p+=4;const kv=utf8(d.subarray(p,p+l));p+=l;const e=kv.indexOf('=');
if(e>0){const k=kv.slice(0,e).toUpperCase(),v=kv.slice(e+1);if(k==='TITLE')o.TIT2=v;else if(k==='ARTIST'&&!o.TPE1)o.TPE1=v;else if(k==='ALBUM')o.TALB=v;else if(k==='GENRE'&&!o.TCON)o.TCON=v}}}
else if(!o.cover){let p=4;const ml=dv.getUint32(p);p+=4;const mime=String.fromCharCode(...d.subarray(p,p+ml));p+=ml;const dl=dv.getUint32(p);p+=4+dl+16;const il=dv.getUint32(p);p+=4;
if(il&&p+il<=d.length)o.cover=new Blob([d.slice(p,p+il)],{type:mime.includes('/')?mime:'image/jpeg'})}}
pos+=len;if(last)break}
return o}
function mp4kids(d,s,e){const out=[];let p=s;while(p+8<=e){const sz=new DataView(d.buffer,d.byteOffset+p,4).getUint32(0),t=String.fromCharCode(d[p+4],d[p+5],d[p+6],d[p+7]);if(sz<8||p+sz>e)break;out.push([t,p+8,p+sz]);p+=sz}return out}
function mp4tags(d,o){const f1=(s,e,n)=>mp4kids(d,s,e).find(k=>k[0]===n);
const u=f1(0,d.length,'udta'),m=u&&f1(u[1],u[2],'meta'),il=m&&f1(m[1]+4,m[2],'ilst');if(!il)return;
for(const [t,s,e] of mp4kids(d,il[1],il[2])){const dt=f1(s,e,'data');if(!dt)continue;
const fl=(d[dt[1]+1]<<16)|(d[dt[1]+2]<<8)|d[dt[1]+3],pl=d.subarray(dt[1]+8,dt[2]);
if(t==='covr'){if(!o.cover&&pl.length)o.cover=new Blob([pl.slice()],{type:fl===14?'image/png':'image/jpeg'})}
else if(t==='\xa9nam')o.TIT2=utf8(pl);else if(t==='\xa9ART')o.TPE1=utf8(pl);else if(t==='aART'){if(!o.TPE1)o.AA=utf8(pl)}else if(t==='\xa9alb')o.TALB=utf8(pl);else if(t==='\xa9gen')o.TCON=utf8(pl)}
if(!o.TPE1&&o.AA)o.TPE1=o.AA}
async function tagsMp4(f){const o={};let pos=0;
for(let n=0;n<40;n++){const h=new Uint8Array(await f.slice(pos,pos+16).arrayBuffer());if(h.length<8)break;const dv=new DataView(h.buffer);let sz=dv.getUint32(0),hl=8;const t=String.fromCharCode(h[4],h[5],h[6],h[7]);
if(sz===1&&h.length>=16){sz=Number(dv.getBigUint64(8));hl=16}else if(sz===0)sz=f.size-pos;if(sz<hl)break;
if(t==='moov'&&sz<2e7){mp4tags(new Uint8Array(await f.slice(pos+hl,pos+sz).arrayBuffer()),o);break}
pos+=sz}
return o}
const cleanGenre=g=>{g=(g||'').replace(/^\(\d+\)/,'').trim();return /^\d*$/.test(g)?'':g.slice(0,40)};
async function tags(f){try{
const h=new Uint8Array(await f.slice(0,10).arrayBuffer());
if(String.fromCharCode(h[0],h[1],h[2],h[3])==='fLaC')return await tagsFlac(f);
if(String.fromCharCode(h[4],h[5],h[6],h[7])==='ftyp')return await tagsMp4(f);
if(String.fromCharCode(h[0],h[1],h[2])!=='ID3'){if(f.size<128)return{};const v=new Uint8Array(await f.slice(f.size-128).arrayBuffer());if(String.fromCharCode(v[0],v[1],v[2])!=='TAG')return{};const s=(i,n)=>new TextDecoder('windows-1251').decode(v.subarray(i,i+n)).split('\0')[0].trim();return{TIT2:s(3,30),TPE1:s(33,30),TALB:s(63,30)}}
if(h[3]===2){const u=new Uint8Array(await f.slice(10,10+Math.min((h[6]<<21)|(h[7]<<14)|(h[8]<<7)|h[9],6e6)).arrayBuffer()),o={},map={TT2:'TIT2',TP1:'TPE1',TAL:'TALB',TCO:'TCON'};
for(let p=0;p+6<=u.length;){const id=String.fromCharCode(u[p],u[p+1],u[p+2]),n=(u[p+3]<<16)|(u[p+4]<<8)|u[p+5];if(!/^[A-Z0-9]{3}$/.test(id))break;const d=u.subarray(p+6,p+6+n);p+=6+n;
if(map[id])o[map[id]]=dec(d);else if(id==='PIC'&&d.length>20){let i=5;if(d[0]===1){while(i+1<d.length&&(d[i]||d[i+1]))i+=2;i+=2}else{while(i<d.length&&d[i])i++;i++}o.cover=new Blob([d.slice(i)],{type:String.fromCharCode(d[1],d[2],d[3])==='PNG'?'image/png':'image/jpeg'})}}
return o}
const ver=h[3],size=(h[6]<<21)|(h[7]<<14)|(h[8]<<7)|h[9];
const u=new Uint8Array(await f.slice(10,10+Math.min(size,6e6)).arrayBuffer()),dv=new DataView(u.buffer),o={};
let p=0;
while(p+10<=u.length){
const id=String.fromCharCode(u[p],u[p+1],u[p+2],u[p+3]);if(!/^[A-Z0-9]{4}$/.test(id))break;
const n=ver===4?((u[p+4]<<21)|(u[p+5]<<14)|(u[p+6]<<7)|u[p+7]):dv.getUint32(p+4);
const d=u.subarray(p+10,p+10+n);p+=10+n;
if(id==='TIT2'||id==='TPE1'||id==='TALB'||id==='TCON')o[id]=dec(d);
else if(id==='APIC'&&!o.cover&&d.length>20){const k=d[0];let i=1;while(i<d.length&&d[i]!==0)i++;const mime=String.fromCharCode(...d.subarray(1,i));i+=2;
if(k===0||k===3){while(i<d.length&&d[i]!==0)i++;i++}else{while(i+1<d.length&&!(d[i]===0&&d[i+1]===0))i+=2;i+=2}
if(i<d.length)o.cover=new Blob([d.slice(i)],{type:mime.includes('/')?mime:'image/jpeg'})}}
return o}catch(e){log('tags','Не удалось прочитать теги: '+(e&&e.message||e),{file:f&&f.name});return{}}}
function showQueue(){const s=$('sheet');s.textContent='';s.hidden=false;const box=el('div');box.style.cssText='max-height:80vh;overflow:auto';s.append(box);box.append(el('h2','','Очередь'));
const q=queue.length?queue:tracks,i0=q.indexOf(cur);
q.forEach((t,i)=>{const r=el('div','track'),c=el('div','cover'),d=el('div'),u=el('button','','▲');setCover(c,t);c.style.width='44px';d.append(el('b','',t.name),el('small','',i===i0?'Сейчас играет':(t.artist||'')));d.onclick=()=>{s.hidden=true;play(t,q)};u.setAttribute('aria-label','Выше');u.onclick=()=>{if(i>0){[q[i-1],q[i]]=[q[i],q[i-1]];showQueue()}};r.append(c,d,u);box.append(r)});
const x=el('button','fill','Закрыть');x.onclick=()=>s.hidden=true;box.append(x)}
const view=()=>pref('view')||'list';
function emptyCard(i,t,x,b,fn){const c=el('div','empty'),k=el('button','fill',b);k.onclick=fn;c.append(el('div','eic',i),el('b','',t),el('p','',x),k);return c}
function trackRow(t,q){
const row=el('div','track'+(cur===t?' now':'')),c=el('div','cover'),d=el('div'),m=el('button','','⋯');setCover(c,t);
d.append(el('b','',t.name),el('small','',[t.artist,cur===t?'играет':'',t.fav?'♥':''].filter(Boolean).join(' · ')));
d.onclick=c.onclick=()=>play(t,q);m.setAttribute('aria-label','Меню трека');m.onclick=()=>sheet(t);
row.tr=t;row.append(c,d,m);return row}
function markNow(){for(const r of document.querySelectorAll('#list .track,#pltr .track')){const t=r.tr;if(!t)continue;r.classList.toggle('now',cur===t);const s=r.querySelector('small');if(s)s.textContent=[t.artist,cur===t?'играет':'',t.fav?'♥':''].filter(Boolean).join(' · ')}}
const NC=new WeakMap(),nrm=x=>String(x||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s]+/gu,' ').replace(/\s+/g,' ').trim();
function nkey(t){const k=t.name+'|'+(t.artist||'')+'|'+(t.album||'')+'|'+(t.genre||''),c=NC.get(t);if(c&&c.k===k)return c;
const n={k,n:nrm(t.name),a:nrm(t.artist),b:nrm(t.album),g:nrm(t.genre)};n.nw=n.n.split(' ');n.aw=n.a.split(' ');NC.set(t,n);return n}
function score(t,q,tk){const n=nkey(t);let s=0;
if(n.n===q)s=1000;else if(n.n.startsWith(q))s=800;else if(n.nw.some(w=>w.startsWith(q)))s=600;else if(n.n.includes(q))s=450;
let sc=0;for(const w of tk){let v=0;
if(n.nw.includes(w))v=120;else if(n.nw.some(x=>x.startsWith(w)))v=90;else if(n.n.includes(w))v=60;
else if(n.aw.some(x=>x.startsWith(w)))v=50;else if(n.a.includes(w))v=35;else if(n.b.includes(w))v=25;else if(n.g.includes(w))v=20;
if(!v)return 0;sc+=v}
return Math.max(s,sc)+1}
function shown(){const q=nrm($('q').value),k=$('sort').value;let s=tracks.filter(t=>!onlyFav||t.fav);
const by=(x,y)=>k==='name'?x.name.localeCompare(y.name,'ru'):k==='artist'?(x.artist||'я').localeCompare(y.artist||'я','ru')||x.name.localeCompare(y.name,'ru'):0;
if(q.length>=2){const tk=q.split(' '),sc=new Map();s=s.filter(t=>{const v=score(t,q,tk);if(v)sc.set(t,v);return v>0});s.sort((x,y)=>sc.get(y)-sc.get(x)||by(x,y));return s}
if(k!=='add')s.sort(by);return s}
function skelRow(){const r=el('div','skrow'),t=el('div','skl');t.append(el('div','skel'),el('div','skel'));r.append(el('div','skel'),t);return r}
function render(){
const l=$('list');if(!dbReady){l.className='';l.textContent='';for(let k=0;k<5;k++)l.append(skelRow());return}
const s=shown();l.textContent='';l.className=(view()==='grid'?'grid':'')+(enter?' enter':'');enter=false;
s.forEach((t,i)=>{const r=trackRow(t,s);r.style.setProperty('--i',Math.min(i,14));l.append(r)});
const qn=nrm($('q').value);
if(!s.length)l.append(tracks.length?(qn.length>=2?emptyCard('🔍','Ничего не найдено','По запросу «'+$('q').value.trim()+'» нет совпадений. Проверь написание или сбрось поиск.','Сбросить поиск',()=>{$('q').value='';render()}):onlyFav?emptyCard('♡','В избранном пока пусто','Нажми сердечко в плеере, и трек появится здесь.','Показать все',()=>$('all').click()):el('p','','Ничего не нашлось.')):emptyCard('♫','Музыки пока нет','Добавь файлы со своего телефона. Они останутся только на этом устройстве.','Добавить музыку',()=>$('files').click()));
if(!$('v-pl').hidden)renderPl()}
const plTracks=p=>p.ids.map(i=>tracks.find(t=>t.id===i)).filter(Boolean);
let plDraft=null;
function renderPl(){
const g=$('pllist'),box=$('pltr');$('pldel').textContent='Удалить плейлист';g.textContent=box.textContent='';
$('plback').hidden=$('pldel').hidden=box.hidden=!openPl;g.hidden=!!openPl;$('pladd').hidden=!!openPl;
$('plt').textContent=openPl?openPl.name:'Плейлисты';
if(openPl){openPl.ids=openPl.ids.filter(i=>tracks.some(t=>t.id===i));const s=plTracks(openPl);box.className='';
const top=el('div','row'),ni=el('input','q'),sv=el('button','','Сохранить название'),pm=el('small','');
ni.value=plDraft&&plDraft.p===openPl?plDraft.v:openPl.name;ni.oninput=()=>plDraft={p:openPl,v:ni.value};ni.maxLength=40;ni.style.cssText='flex:1;min-width:0';
sv.onclick=()=>{const n=ni.value.trim();if(!n)return;if(lists.some(l=>l!==openPl&&l.name===n)){pm.textContent='Плейлист с таким названием уже есть.';return}openPl.name=n;plDraft=null;put('p',openPl);renderPl()};
top.append(ni,sv);box.append(top,pm);
if(s.length){const pb=el('button','fill','▶ Слушать');pb.style.cssText='width:100%;margin:8px 0';pb.onclick=()=>play(s[0],s.slice());box.append(pb)}
s.forEach((t,i)=>{const r=trackRow(t,s),u=el('button','','▲'),dn=el('button','','▼');
u.setAttribute('aria-label','Выше');dn.setAttribute('aria-label','Ниже');u.style.cssText=dn.style.cssText='padding:8px;min-width:40px';
u.disabled=i===0;dn.disabled=i===s.length-1;
u.onclick=()=>{const x=openPl.ids;[x[i-1],x[i]]=[x[i],x[i-1]];put('p',openPl);renderPl()};
dn.onclick=()=>{const x=openPl.ids;[x[i+1],x[i]]=[x[i],x[i+1]];put('p',openPl);renderPl()};
r.append(u,dn);box.append(r)});
if(!s.length)box.append(el('p','','Пусто. Добавь треки через ⋯ в библиотеке.'));return}
for(const p of lists){const c=el('div','track'),cv=el('div','cover'),d=el('div'),f=plTracks(p)[0];f?setCover(cv,f):art(cv,p.name);
d.append(el('b','',p.name),el('small','',plTracks(p).length+' тр.'));c.append(cv,d);c.onclick=()=>{openPl=p;renderPl()};c.style.cursor='pointer';c.style.setProperty('--i',Math.min(lists.indexOf(p),14));g.append(c)}
if(!lists.length)g.append(emptyCard('♫','Плейлистов пока нет','Собери свой первый плейлист: нажми на «+» сверху, чтобы начать.','Создать плейлист',()=>$('pladd').click()))}
function sheet(t){
const s=$('sheet');s.textContent='';s.hidden=false;const box=el('div');s.append(box);
box.append(el('h2','',t.name));
const b=(txt,fn,cls)=>{const x=el('button',cls||'',txt);x.onclick=fn;box.append(x);return x};
b(t.fav?'♥ Убрать из «Мне нравится»':'♡ В «Мне нравится»',()=>{t.fav=!t.fav;put('t',t);if(cur===t)setHeart(!!t.fav);s.hidden=true;render()});
for(const p of lists){const has=p.ids.includes(t.id);b((has?'✓ В плейлисте «':'В плейлист «')+p.name+'»',()=>{p.ids=has?p.ids.filter(i=>i!==t.id):p.ids.concat(t.id);put('p',p);s.hidden=true;renderPl()})}
if(!lists.length)box.append(el('p','','Сначала создай плейлист во вкладке «Плейлисты».'));
const x=b('Удалить трек',()=>{if(x.textContent!=='Удалить трек'){tracks=tracks.filter(n=>n!==t);queue=queue.filter(n=>n!==t);del('t',t.id);for(const p of lists)if(p.ids.includes(t.id)){p.ids=p.ids.filter(i=>i!==t.id);put('p',p)}if(cur===t){stopX();userPause('удаление трека');log('src','main: источник убран, причина: удаление трека');a.removeAttribute('src');cur=null;$('mini').hidden=true;closeFull()}s.hidden=true;render();renderPl()}else x.textContent='Точно удалить? Нажми ещё раз'});
b('Закрыть',()=>s.hidden=true,'fill')}
$('sheet').onclick=e=>{if(e.target===$('sheet'))$('sheet').hidden=true};
const hist=[],heard=new Set();let back=false;
function play(t,q){
if(!xfSkip)stopX();if(cur&&cur!==t&&!back){hist.push(cur);if(hist.length>200)hist.shift()}heard.add(t);cur=t;$('msg').textContent='';if(q)queue=q;plays[t.id]=(plays[t.id]||0)+1;pref('plays',JSON.stringify(plays));const old=url;url=URL.createObjectURL(t.blob);setSrc(url,srcWhy);URL.revokeObjectURL(old);eqApply();safePlay('новый трек');
$('mini').hidden=false;$('mt').textContent=$('ft').textContent=t.name;setCover($('mc'),t);setCover($('big'),t);if(dyn)dynColor(t);$('where').textContent=t.artist||'Сейчас играет';
setHeart(!!t.fav);lyrics(t.lrc);markNow();if(smoothOK())for(const id of ['big','ft'])if($(id).animate)$(id).animate([{opacity:0,translate:'28px 0'},{opacity:1,translate:'0 0'}],{duration:380,easing:'ease-out'});
mediaMeta(t)}
function step(d){const q=queue.length?queue:tracks;if(!q.length)return;let i=q.indexOf(cur)+d;
if(shuffle&&q.length>1){if(d<0){let p;while((p=hist.pop())&&!q.includes(p));if(p){back=true;play(p);back=false;return}}else{let pool=q.filter(t=>t!==cur&&!heard.has(t));if(!pool.length){heard.clear();pool=q.filter(t=>t!==cur)}i=q.indexOf(pool[Math.floor(Math.random()*pool.length)])}}
play(q[(i+q.length)%q.length])}
let lp=[],lpOk=false,lyrTouch=0;
const smoothOK=()=>!(matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.contains('rm'));
function lyrPos(){lp=[...$('lyr').children].map(p=>p.offsetTop+p.offsetHeight/2);lpOk=true}
function lyrScroll(i,smooth=true){const b=$('lyr');if(b.hidden||!b.clientHeight||i<0)return;if(!lpOk||lp.length!==b.children.length)lyrPos();
b.scrollTo({top:Math.max(0,lp[i]-b.clientHeight/2),behavior:smooth&&smoothOK()?'smooth':'auto'})}
addEventListener('resize',()=>{lpOk=false});
$('lyr').addEventListener('touchstart',()=>{lyrTouch=Date.now()},{passive:true});$('lyr').addEventListener('wheel',()=>{lyrTouch=Date.now()},{passive:true});
function lyrics(src=''){
lines=[];active=-1;lpOk=false;est=false;const o=(cur&&cur.off)||0;$('lyv').textContent=(o>0?'+':'')+String(o).replace('.',',')+' с';
for(const s of src.split('\n')){const marks=[...s.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],text=s.replace(/\[[^\]]*\]/g,'').trim();for(const m of marks)lines.push({t:+m[1]*60+ +m[2],text:text||'♪'})}
lines.sort((x,y)=>x.t-y.t);const box=$('lyr');box.textContent='';
for(const n of lines){const p=el('p','',n.text);p.onclick=()=>a.currentTime=n.t;box.append(p)}
if(!lines.length){const pl=src.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!/^\[[a-z]{2,}:.*\]$/i.test(x));
if(pl.length){for(const x of pl){const n={t:Infinity,text:x},p=el('p','',x);p.onclick=()=>{if(isFinite(n.t))a.currentTime=n.t};lines.push(n);box.append(p)}est=true}else box.textContent='Для этого трека нет текста. Нажми «Найти текст» или «Править текст».'}lyBar()}
let est=false;
function lyBar(){const on=!$('lyr').hidden&&lines.length>0;$('lyoff').hidden=!on||est;$('lyest').hidden=!on||!est}
function estimate(){const d=a.duration;if(!est||!isFinite(d)||!d)return;const w=lines.map(n=>n.text.length+12),sum=w.reduce((x,y)=>x+y,0);let s=d*.07;lines.forEach((n,i)=>{n.t=s;s+=d*.88*w[i]/sum})}
function syncLyr(){if(!lines.length)return;estimate();const now=a.currentTime+.25+(est?0:(cur&&cur.off)||0);let i=-1;while(i+1<lines.length&&lines[i+1].t<=now)i++;
if(i===active)return;const p=$('lyr').children;if(p[active])p[active].classList.remove('now');active=i;if(p[i]){p[i].classList.add('now');if(Date.now()-lyrTouch>3000)lyrScroll(i)}}
let raf=0;function lyLoop(){if(a.paused)return;syncLyr();raf=requestAnimationFrame(lyLoop)}
a.addEventListener('playing',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(lyLoop)});
function nudge(d){if(!cur)return;cur.off=Math.round(((cur.off||0)+d)*10)/10;put('t',cur);$('lyv').textContent=(cur.off>0?'+':'')+String(cur.off).replace('.',',')+' с';syncLyr()}
$('lyl').onclick=()=>nudge(-.5);$('lye').onclick=()=>nudge(.5);
const fmt=s=>isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
a.ontimeupdate=()=>{if(xfT&&canVol&&!document.hidden&&!xfOn&&!repeat&&!a.paused&&a.duration>xfT*2+1&&a.duration-a.currentTime<=xfT)startX();
posState();
$('seek').max=a.duration||0;$('seek').value=a.currentTime;$('seek').style.setProperty('--p',(a.duration?a.currentTime/a.duration*100:0)+'%');$('time').textContent=fmt(a.currentTime)+' из '+fmt(a.duration);
syncLyr()};
a.onplay=a.onpause=()=>{if(!a.paused&&ctx&&ctx.state!=='running')ctx.resume();if(xfOn&&a.paused&&performance.now()-xfT0>600)stopX();if('mediaSession'in navigator)navigator.mediaSession.playbackState=a.paused&&!(wantStop===null&&(switching||a.ended))?'paused':'playing';$('play').textContent=$('mp').textContent=a.paused?'▶':'❚❚';$('full').classList.toggle('playing',!a.paused)};
a.onended=()=>{if(repeat){a.currentTime=0;safePlay('повтор')}else{srcWhy='конец трека';step(1)}};
a.onerror=()=>{if(!cur)return;const er=a.error,c=er?er.code:0,why=({1:'загрузка прервана',2:'ошибка чтения файла',3:'файл повреждён или не декодируется',4:'формат не поддерживается этим браузером'})[c]||'неизвестная ошибка',ty=(cur.blob&&cur.blob.type)||'';
$('msg').textContent='Не получилось открыть «'+cur.name+'»: '+why+'.';
log('play','Ошибка воспроизведения: '+why,{code:c,msg:er&&er.message,track:cur.name,type:ty,size:cur.blob&&cur.blob.size,canPlay:ty?a.canPlayType(ty):''})};
const toggle=()=>{if(a.paused)safePlay('кнопка');else userPause('кнопка')};
$('play').onclick=$('mp').onclick=toggle;$('next').onclick=$('mn').onclick=()=>step(1);$('prev').onclick=()=>step(-1);
$('seek').oninput=e=>a.currentTime=e.target.value;
let pushed=false;
function openFull(){$('full').hidden=false}
function closeFull(){$('full').hidden=true}
let skip=0;const anyOpen=()=>!$('full').hidden||!$('sheet').hidden||!!document.querySelector('.ovl');
function syncBack(){const o=anyOpen();if(o&&!pushed){pushed=true;history.pushState({o:1},'')}else if(!o&&pushed){pushed=false;skip++;history.back()}}
addEventListener('popstate',()=>{if(skip){skip--;return}pushed=false;const p=[...document.querySelectorAll('.ovl .pback')].pop();if(p)p.click();else if(!$('sheet').hidden)$('sheet').hidden=true;else $('full').hidden=true;syncBack()});
const mo=new MutationObserver(syncBack);mo.observe(document.body,{childList:true});for(const id of ['full','sheet'])mo.observe($(id),{attributes:true,attributeFilter:['hidden']});
$('open').onclick=openFull;$('close').onclick=closeFull;
$('txt').onclick=()=>{const on=$('lyr').hidden;$('lyr').hidden=!on;$('big').hidden=on;$('txt').textContent=on?'Обложка':'Текст';lyBar();if(on){lpOk=false;requestAnimationFrame(()=>lyrScroll(Math.max(active,0),false))}};
$('sh').onclick=e=>{shuffle=!shuffle;e.target.classList.toggle('on',shuffle)};
$('rep').onclick=e=>{repeat=!repeat;e.target.classList.toggle('on',repeat)};
$('like').onclick=$('mh').onclick=()=>{if(!cur)return;cur.fav=!cur.fav;setHeart(!!cur.fav);put('t',cur);render()};
$('sleep').onchange=e=>{clearTimeout(timer);const m=+e.target.value;if(m)timer=setTimeout(()=>{userPause('таймер сна');e.target.value='0'},m*60000)};
$('files').onchange=async e=>{const fl=[...e.target.files];e.target.value='';$('msg').textContent='Читаю теги…';if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});let dup=0;const full=queue.length&&queue.length>=tracks.length;for(const f of fl){const g=await tags(f),t={id:Date.now()+Math.random(),name:g.TIT2||f.name.replace(/\.[^.]+$/,''),artist:g.TPE1||'',album:g.TALB||'',genre:cleanGenre(g.TCON),cover:g.cover,blob:f};if(tracks.some(x=>x.name===t.name&&x.artist===t.artist&&x.blob&&x.blob.size===f.size)){dup++;continue}tracks.push(t);if(full)queue.push(t);put('t',t)}const probe=document.createElement('audio'),bad=fl.filter(f=>f.type&&!probe.canPlayType(f.type)).map(f=>f.name);$('msg').textContent=bad.length?'Возможно, не проиграются (формат не поддерживается браузером): '+bad.slice(0,3).join(', '):dup?'Уже были в библиотеке, пропущено: '+dup:'';if(bad.length)log('format','Формат может не поддерживаться',{files:bad.slice(0,10)});render()};
$('lrc').onchange=async e=>{const f=e.target.files[0],t=cur;if(!f||!t)return;const buf=await f.arrayBuffer(),b=new Uint8Array(buf);let enc=b[0]===255&&b[1]===254?'utf-16le':b[0]===254&&b[1]===255?'utf-16be':'utf-8',txt;try{txt=new TextDecoder(enc,{fatal:true}).decode(buf)}catch(x){txt=new TextDecoder('windows-1251').decode(buf)}t.lrc=txt;delete t.off;put('t',t);if(cur===t)lyrics(t.lrc);e.target.value=''};
let qt=0;$('q').oninput=()=>{clearTimeout(qt);qt=setTimeout(render,260)};$('q').onkeydown=e=>{if(e.key==='Enter'){clearTimeout(qt);render();e.target.blur()}};
for(const [id,v] of [['all',false],['fav',true]])$(id).onclick=()=>{onlyFav=v;$('all').classList.toggle('on',!v);$('fav').classList.toggle('on',v);render()};
$('pladd').onclick=()=>{$('plnew').hidden=false;$('plname').focus()};
$('plok').onclick=()=>{const n=$('plname').value.trim();if(!n)return;if(lists.some(l=>l.name===n)){$('plname').value='';$('plname').placeholder='Такое название уже есть';return}const p={id:Date.now()+Math.random(),name:n,ids:[]};lists.push(p);put('p',p);$('plname').value='';$('plnew').hidden=true;renderPl()};
$('plback').onclick=()=>{openPl=null;renderPl()};
$('pldel').onclick=e=>{if(e.target.textContent==='Удалить плейлист'){e.target.textContent='Точно удалить? Нажми ещё раз';return}
lists=lists.filter(p=>p!==openPl);del('p',openPl.id);openPl=null;e.target.textContent='Удалить плейлист';renderPl()};
const TO=['lib','pl','prof','set'];let curTab='lib';
function tabDir(t){const d=TO.indexOf(t)-TO.indexOf(curTab);curTab=t;const sec=$('v-'+t);sec.classList.remove('in-l','in-r');if(d){void sec.offsetWidth;sec.classList.add(d>0?'in-r':'in-l')}}
for(const b of document.querySelectorAll('#tabs button'))b.onclick=()=>{
for(const x of document.querySelectorAll('#tabs button'))x.classList.toggle('on',x===b);
for(const k of ['lib','pl','prof','set'])$('v-'+k).hidden=k!==b.dataset.t;if(b.dataset.t==='pl')renderPl();if(b.dataset.t==='prof'){editing=false;renderProf()}if(b.dataset.t==='lib'){enter=true;render()}tabDir(b.dataset.t)};
let x0=null;$('big').ontouchstart=e=>x0=e.touches[0].clientX;
$('big').ontouchend=e=>{const d=e.changedTouches[0].clientX-x0;if(Math.abs(d)>60)step(d<0?1:-1)};
if('mediaSession'in navigator){const m=navigator.mediaSession,H=(k,f)=>{try{m.setActionHandler(k,f)}catch(e){}};
H('play',()=>safePlay('уведомление'));H('pause',()=>userPause('уведомление'));H('stop',()=>userPause('уведомление: стоп'));H('nexttrack',()=>{srcWhy='уведомление: вперёд';step(1)});H('previoustrack',()=>{srcWhy='уведомление: назад';step(-1)});
H('seekto',e=>{if(e.seekTime!=null)a.currentTime=e.seekTime});
H('seekbackward',e=>{a.currentTime=Math.max(0,a.currentTime-(e.seekOffset||10))});
H('seekforward',e=>{a.currentTime=Math.min(a.duration||0,a.currentTime+(e.seekOffset||10))})}
function seg(host,opts,val,fn){host.textContent='';for(const [v,t] of opts){const b=el('button','chip'+(v===val?' on':''),t);b.onclick=()=>{fn(v);seg(host,opts,v,fn)};host.append(b)}}
function theme(v){document.documentElement.dataset.theme=v}
const color=c=>{const r=document.documentElement.style,a=ACS.find(x=>x[0]===c);r.setProperty('--ac',c);r.setProperty('--ac2',a?a[2]:'#7c3aed')};
const ACS=[['#60a5fa','голубой','#2563eb'],['#6ee7b7','мятный','#059669'],['#a78bfa','фиолетовый','#7c3aed'],['#f472b6','розовый','#db2777'],['#e5c07b','песочный','#d97706']];
function acs(cur){const h=$('s-ac');h.textContent='';for(const [c,n] of ACS){const b=el('button','dot'+(c===cur?' on':''));b.style.background=c;b.setAttribute('aria-label','Цвет: '+n);b.onclick=()=>{pref('ac',c);dyn=false;pref('dyn','');applyDyn();acs(c)};h.append(b)}}
const th=pref('theme')||'dark';theme(th);
seg($('s-theme'),[['auto','Как в системе'],['light','Светлая'],['dark','Тёмная']],th,v=>{theme(v);pref('theme',v)});
seg($('s-view'),[['grid','Сетка'],['list','Список']],view(),v=>{pref('view',v);render()});
const BANDS=[60,230,910,3600,14000],PRE={flat:[0,0,0,0,0],bass:[7,5,0,-1,0],vocal:[-2,-1,4,3,0],rock:[5,3,-2,3,5],elec:[5,2,0,2,5]};
let ctx,filt=[],eq;
try{eq=JSON.parse(pref('eq')||'null')}catch(e){}
if(!eq||!Array.isArray(eq.g)||eq.g.length!==5)eq={p:'flat',g:PRE.flat.slice()};
if(eq.on===undefined)eq.on=true;let srcNode=null;
function eqRoute(){if(!srcNode)return;try{srcNode.disconnect();srcNode.connect(eq.on?filt[0]:ctx.destination)}catch(e){log('eq','Не удалось переключить эквалайзер: '+e.message)}}
const eqSave=()=>pref('eq',JSON.stringify(eq));
function eqInit(){if(ctx)return true;try{const C=window.AudioContext||window.webkitAudioContext;ctx=new C();watchCtx();srcNode=ctx.createMediaElementSource(a);let n=null;filt=BANDS.map((f,i)=>{const b=ctx.createBiquadFilter();b.type=i===0?'lowshelf':i===4?'highshelf':'peaking';b.frequency.value=f;b.Q.value=1;if(n)n.connect(b);n=b;return b});n.connect(ctx.destination);eqRoute();return true}catch(e){log('eq','Эквалайзер не запустился: '+(e&&e.message));ctx=null;$('eqn').textContent='Эквалайзер не поддерживается этим браузером.';return false}}
function eqApply(){if(!ctx&&(!eq.on||!eq.g.some(x=>x)))return;if(!eqInit())return;if(ctx.state==='suspended')ctx.resume();filt.forEach((b,i)=>b.gain.value=eq.g[i])}
function eqSliders(){const h=$('eqs');h.textContent='';BANDS.forEach((f,i)=>{const r=el('div','row'),t=f>=1000?f/1000+' кГц':f+' Гц',l=el('small','',t),s=el('input'),v=el('small','',eq.g[i]+' дБ');s.type='range';s.min=-12;s.max=12;s.step=1;s.value=eq.g[i];s.style.cssText='flex:1;accent-color:var(--ac);padding:0;background:none;min-width:0';s.setAttribute('aria-label',t);l.style.width='58px';v.style.width='52px';v.style.textAlign='right';
s.oninput=()=>{eq.g[i]=+s.value;eq.p='own';v.textContent=s.value+' дБ';eqSave();eqApply()};s.onchange=eqUI;r.append(l,s,v);h.append(r)})}
function eqUI(){seg($('s-eqon'),[['1','Эквалайзер: Вкл'],['0','Выкл']],eq.on?'1':'0',v=>{eq.on=v==='1';eqSave();eqApply();eqRoute();log('eq','Эквалайзер '+(eq.on?'включён':'выключен'))});seg($('s-eq'),[['flat','Ровный'],['bass','Бас'],['vocal','Вокал'],['rock','Рок'],['elec','Электроника'],['own','Свой']],eq.p,v=>{eq.p=v;if(v!=='own')eq.g=PRE[v].slice();eqSave();eqApply();eqSliders()});eqSliders()}
eqUI();
const AVC=['#8fb8e8','#86c5b8','#b7a6e0','#d9a9b8','#c9bd8f'];
let prof,plays={},editing=false,draft=null,secs=+pref('secs')||0;
try{prof=JSON.parse(pref('prof')||'null')}catch(e){}
prof=Object.assign({name:'',bio:'',av:0,st:true},prof);
try{plays=JSON.parse(pref('plays')||'{}')}catch(e){}
setInterval(()=>{if(!a.paused&&!a.ended){secs++;if(secs%15===0)pref('secs',secs)}},1000);
const hrs=s=>s<3600?Math.floor(s/60)+' мин':(s/3600).toFixed(1).replace('.',',')+' ч';
function avEl(p,size){const d=el('div','av'),i=el('div'),own=pref('avatar'),pic=p.photo||own,ph=p.av===-1&&pic;d.style.width=size+'px';
i.style.cssText='width:100%;aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;background:'+(ph?'center/cover url("'+pic+'")':'linear-gradient(rgba(10,8,24,.5),rgba(10,8,24,.5)),repeating-radial-gradient(circle at 20% 110%,'+AVC[Math.max(p.av,0)]+' 0 9%,#151a33 9% 18%)');
const n=(p.name||'').trim();if(!ph&&n){const l=el('span','',n[0].toUpperCase());l.style.cssText='font:800 '+Math.round(size*.42)+'px Onest,sans-serif;color:var(--act)';i.append(l)}
d.append(i);return d}
function photo(f){if(!f)return;const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;const s=Math.min(i.width,i.height);c.getContext('2d').drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,256,256);draft.photo=c.toDataURL('image/jpeg',.8);URL.revokeObjectURL(u);draft.av=-1;renderProf()};i.onerror=()=>URL.revokeObjectURL(u);i.src=u}
function renderProf(){const h=$('pf');h.textContent='';
if(editing){const hd=el('div','head'),b=el('button','','‹'),sp2=el('span');b.setAttribute('aria-label','Назад');b.onclick=()=>{editing=false;renderProf()};sp2.style.width='44px';hd.append(b,el('b','','Профиль'),sp2);h.append(hd);
const top=el('div');top.style.cssText='display:flex;flex-direction:column;align-items:center;gap:12px';top.append(avEl(draft,112));
const lb=el('label','btn','Своё фото'),fi=el('input');fi.type='file';fi.accept='image/*';fi.hidden=true;fi.onchange=()=>photo(fi.files[0]);lb.append(fi);top.append(lb);h.append(top);
h.append(el('h2','','Или выбери из набора'));const r=el('div','row');r.style.justifyContent='space-between';
AVC.forEach((c,i)=>{const d=el('button','dot'+(draft.av===i?' on':''));d.style.cssText='width:48px;height:48px;background:repeating-radial-gradient(circle at 20% 110%,'+c+' 0 9%,var(--cov) 9% 18%)';d.setAttribute('aria-label','Аватарка '+(i+1));d.onclick=()=>{draft.av=i;renderProf()};r.append(d)});h.append(r);
h.append(el('h2','','Имя'));const ni=el('input','q');ni.maxLength=30;ni.value=draft.name;ni.oninput=()=>draft.name=ni.value;h.append(ni);
h.append(el('h2','','О себе'));const bi=el('input','q'),cn=el('small','',draft.bio.length+' из 100');bi.maxLength=100;bi.value=draft.bio;bi.oninput=()=>{draft.bio=bi.value;cn.textContent=bi.value.length+' из 100'};h.append(bi);const cw=el('div');cw.style.textAlign='right';cw.append(cn);h.append(cw);
const sr=el('div','head'),sw=el('button','sw'+(draft.st?' on':''));sw.setAttribute('aria-label','Показывать статистику');sw.onclick=()=>{draft.st=!draft.st;sw.classList.toggle('on',draft.st)};sr.append(el('span','','Показывать статистику'),sw);h.append(sr);
const sv=el('button','fill','Сохранить');sv.style.cssText='width:100%;margin-top:12px';sv.onclick=()=>{if(draft.photo)pref('avatar',draft.photo);delete draft.photo;prof=Object.assign({},draft,{name:draft.name.trim(),ts:Date.now()});pref('prof',JSON.stringify(prof));editing=false;renderProf()};h.append(sv);return}
const hd=el('div','head'),g=el('button','','⚙');g.setAttribute('aria-label','Настройки');g.onclick=()=>document.querySelector('#tabs [data-t=set]').click();hd.append(el('h1','','Профиль'),g);h.append(hd);
const top=el('div'),nm=el('div','',prof.name||'Твоё имя'),bio=el('div','',prof.bio||'Расскажи о себе');top.style.cssText='display:flex;flex-direction:column;align-items:center;gap:6px';nm.style.cssText='font:800 1.9rem/1.1 Onest,sans-serif;margin-top:10px;text-align:center';bio.style.cssText='color:var(--mut);text-align:center';top.append(avEl(prof,112),nm,bio);const gl=el('div','glass');gl.append(top);h.append(gl);
if(prof.st){const c=el('div','cards');for(const [n,l] of [[tracks.length,'треков'],[lists.length,'плейлистов'],[hrs(secs),'в плеере']]){const d=el('div');d.append(el('b','',String(n)),el('small','',l));c.append(d)}c.style.marginTop='22px';gl.append(c)}
const fv=tracks.filter(t=>t.fav).slice(0,4);
{h.append(el('h2','','Любимое'));const r=el('div','row');for(const t of fv){const c=el('div','cover');setCover(c,t);c.style.width='72px';r.append(c)}if(!fv.length){for(let k=0;k<4;k++){const c=el('div','cover ph');c.style.width='72px';r.append(c)}r.append(el('small','','Отметь треки сердечком'))}h.append(r)}
const tp=tracks.filter(t=>plays[t.id]).sort((x,y)=>plays[y.id]-plays[x.id]).slice(0,3);
if(tp.length){h.append(el('h2','','Чаще всего слушаешь'));for(const t of tp){const r=el('div','track lc'),c=el('div','cover'),d=el('div');setCover(c,t);c.style.width='56px';d.append(el('b','',t.name));r.append(c,d,el('small','',plays[t.id]+' раз'));d.onclick=()=>play(t,tp);h.append(r)}}
const e=el('button','fill','Изменить профиль');e.style.cssText='width:100%;margin-top:20px';e.onclick=()=>{draft=Object.assign({},prof);editing=true;renderProf()};h.append(e);if(window.extraProf)window.extraProf(h);cloudUI(h)}
$('bk').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(buildBackup())],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download='volna-backup.json';document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);$('bkm').textContent='Файл volna-backup.json сохранён в загрузки.'};
$('bkf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text());if(d.app!=='volna')throw 0;const miss=applyBackup(d,false);$('bkm').textContent='Готово. Не нашлось треков: '+miss+(miss?'. Добавь их и загрузи файл ещё раз.':'.')+' Тема и цвета применятся после перезапуска.'}catch(x){$('bkm').textContent='Не получилось прочитать файл: нужен volna-backup.json.'}};
const SB='https://atjsusagmmbyoiymsklo.supabase.co',KEY='sb_publishable_6ng_v3UZTeiEo6VwHSN38Q_pb0rxiIB';
let ses=null,authOpen=false,cmsg='';
try{ses=JSON.parse(pref('sb')||'null')}catch(e){}
function setSes(j){ses=j&&j.access_token?{a:j.access_token,r:j.refresh_token,exp:Date.now()/1000+(j.expires_in||3600),email:(j.user&&j.user.email)||'',uid:j.user&&j.user.id}:null;pref('sb',ses?JSON.stringify(ses):'')}
function ru(m){m=String(m||'');if(/Invalid login/i.test(m))return 'Неверная почта или пароль.';if(/already registered/i.test(m))return 'Такая почта уже зарегистрирована, нажми «Войти».';if(/at least/i.test(m))return 'Пароль должен быть не короче 6 символов.';if(/valid email|invalid format|Unable to validate/i.test(m))return 'Проверь, правильно ли написана почта.';if(/rate limit/i.test(m))return 'Слишком много попыток, подожди немного.';if(/Failed to fetch|NetworkError/i.test(m))return 'Нет связи с интернетом.';return m}
async function fresh(){if(ses&&ses.exp<Date.now()/1000+60){try{const r=await fetch(SB+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:ses.r})}),j=await r.json();if(r.ok&&j.access_token)setSes(j);else if(r.status>=400&&r.status<500)setSes(null)}catch(e){}}}
async function sbAuth(kind,email,pw){const r=await fetch(SB+(kind==='signup'?'/auth/v1/signup':'/auth/v1/token?grant_type=password'),{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})}),j=await r.json().catch(()=>({}));
if(!r.ok)throw new Error(j.msg||j.error_description||j.message||'Ошибка '+r.status);
if(!j.access_token)throw new Error('Supabase просит подтвердить почту. Выключи Confirm email в настройках Supabase.');setSes(j)}
async function rest(path,opt){await fresh();if(!ses)throw new Error('Нужно войти заново.');const r=await fetch(SB+path,Object.assign({},opt,{headers:Object.assign({apikey:KEY,Authorization:'Bearer '+ses.a,'Content-Type':'application/json'},opt&&opt.headers)}));if(!r.ok)throw new Error('Облако ответило ошибкой '+r.status+'. Проверь, что SQL для таблицы выполнен.');return r}
const bkey=t=>tracks.some(x=>x!==t&&x.name===t.name)?t.name+'\t'+(t.artist||''):t.name;
function buildBackup(withSet=true){const d={app:'volna',v:1,
playlists:lists.map(p=>({n:p.name,t:plTracks(p).map(bkey)})),
fav:tracks.filter(t=>t.fav).map(bkey),
off:Object.fromEntries(tracks.filter(t=>t.off).map(t=>[bkey(t),t.off])),
plays:Object.fromEntries(tracks.filter(t=>plays[t.id]).map(t=>[bkey(t),plays[t.id]])),
lrc:Object.fromEntries(tracks.filter(t=>t.lrc).map(t=>[bkey(t),t.lrc])),
prof,avatar:pref('avatar'),secs,icon:pref('icon'),stats:window.statsGet?window.statsGet():undefined};
if(withSet)d.set={theme:pref('theme'),ac:pref('ac'),view:pref('view'),eq:pref('eq'),spd:pref('spd'),xf:pref('xf'),rm:pref('rm'),dyn:pref('dyn'),ls:pref('ls'),src:pref('src'),srcUrl:pref('srcUrl')};return d}
function applyBackup(d,rep){let miss=0;const by=n=>tracks.find(t=>bkey(t)===n)||tracks.find(t=>t.name===n.split('\t')[0]),keep=new Set(),A=Array.isArray,S=x=>typeof x==='string',O=x=>x&&typeof x==='object'&&!A(x);
for(const p of (A(d.playlists)?d.playlists:[])){if(!p||!S(p.n))continue;const ids=[];for(const n of (A(p.t)?p.t:[])){const t=S(n)&&by(n);t?ids.push(t.id):miss++}
let l=lists.find(x=>x.name===p.n);if(!l){l={id:Date.now()+Math.random(),name:p.n.slice(0,60),ids:[]};lists.push(l)}
l.ids=rep?ids:[...new Set(l.ids.concat(ids))];keep.add(l);put('p',l)}
if(rep){for(const l of lists.filter(x=>!keep.has(x)))del('p',l.id);lists=lists.filter(x=>keep.has(x));openPl=null}
const fs=new Set((A(d.fav)?d.fav:[]).filter(S));
const fv=new Set([...fs].map(by));for(const t of tracks){const f=fv.has(t);if(rep?!!t.fav!==f:f&&!t.fav){t.fav=f;put('t',t)}}
for(const n of fs)if(!by(n))miss++;
if(rep)plays={};
for(const [n,c] of Object.entries(O(d.plays)?d.plays:{})){const t=by(n);if(t&&Number.isFinite(c))plays[t.id]=rep?c:Math.max(plays[t.id]||0,c)}pref('plays',JSON.stringify(plays));
for(const [n,x] of Object.entries(O(d.lrc)?d.lrc:{})){const t=by(n);if(t&&!t.lrc&&S(x)){t.lrc=x;put('t',t)}}
for(const [n,v] of Object.entries(O(d.off)?d.off:{})){const t=by(n);if(t&&Number.isFinite(v)){t.off=v;put('t',t)}}
const q=d.prof;if(O(q)&&(rep||(+q.ts||0)>(prof.ts||0))){prof={name:S(q.name)?q.name.slice(0,30):'',bio:S(q.bio)?q.bio.slice(0,100):'',av:Number.isInteger(q.av)&&q.av>=-1&&q.av<AVC.length?q.av:0,st:q.st!==false,ts:+q.ts||0};pref('prof',JSON.stringify(prof));if(S(d.avatar)&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(d.avatar))pref('avatar',d.avatar)}
if(Number.isFinite(d.secs)&&d.secs>secs){secs=d.secs;pref('secs',secs)}
if(d.icon!=null&&d.icon!==''&&[0,1,2,3].includes(+d.icon)&&+d.icon!==icon)setIcon(+d.icon,true);
if(O(d.stats)&&window.statsMerge)window.statsMerge(d.stats);
if(O(d.set))for(const k of ['theme','ac','view','eq','spd','xf','rm','dyn','ls','src','srcUrl']){const v=d.set[k];if(S(v)&&v&&v.length<300)pref(k,v)}
render();renderPl();if(!$('v-prof').hidden)renderProf();return miss}
async function cloudUp(){await rest('/rest/v1/user_data?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:ses.uid,data:buildBackup(false),updated_at:new Date().toISOString()})})}
async function cloudDown(){const r=await rest('/rest/v1/user_data?select=data&limit=1'),a=await r.json();if(!a.length)throw new Error('В облаке пока пусто: сначала отправь данные с другого устройства.');return applyBackup(a[0].data,true)}
function cloudUI(h){h.append(el('h2','','Облако (по желанию)'));const box=el('div'),msg=el('small','',cmsg);msg.style.cssText='display:block;margin:8px 0';
if(ses){box.append(el('div','','Аккаунт: '+ses.email));const nt=el('small','','В облако уходят плейлисты, избранное, профиль с фото, тексты песен, статистика прослушиваний и выбранная иконка. Сами треки не передаются, в том числе те, что не в избранном. На другом устройстве сначала добавь те же файлы через «+ Музыка», потом нажми «Получить из облака».');nt.style.cssText='display:block;margin:8px 0';box.append(nt);
const r=el('div','row'),up=el('button','','Отправить в облако'),dn=el('button','','Получить из облака'),out=el('button','','Выйти');
const run=(fn,ok)=>async()=>{msg.textContent='Подожди…';try{msg.textContent=ok(await fn())}catch(e){log('cloud',e&&e.message);msg.textContent=ru(e.message)}cmsg=msg.textContent};
const sure=(b,q,fn)=>{const t=b.textContent;b.onclick=()=>{if(b.dataset.s){delete b.dataset.s;b.textContent=t;fn()}else{b.dataset.s=1;b.textContent=q;setTimeout(()=>{delete b.dataset.s;b.textContent=t},4000)}}};
sure(up,'Заменить копию в облаке?',run(async()=>{if(!tracks.length)throw new Error('Библиотека пуста, поэтому копия в облаке не тронута.');await cloudUp()},()=>'Отправлено: плейлисты, избранное, профиль и тексты. Саму музыку добавь на другом устройстве заранее.'));
sure(dn,'Заменить данные на телефоне?',run(cloudDown,m=>'Готово. Не нашлось треков: '+m+(m?'. Добавь их и получи данные ещё раз.':'.')));
out.onclick=()=>{setSes(null);cmsg='';authOpen=false;renderProf()};
r.append(up,dn,out);box.append(r)}
else if(!authOpen){const b=el('button','','Войти или создать аккаунт');b.onclick=()=>{authOpen=true;renderProf()};const n=el('small','','Нужен только чтобы связать несколько устройств. Без него всё работает. Музыка между устройствами не передаётся: только плейлисты, избранное, профиль и тексты.');n.style.cssText='display:block;margin-bottom:10px';box.append(n,b)}
else{const em=el('input','q'),pw=el('input','q');em.type='email';em.placeholder='Почта';em.autocomplete='email';pw.type='password';pw.placeholder='Пароль (от 6 символов)';pw.autocomplete='current-password';pw.style.marginTop='8px';
const r=el('div','row'),a=el('button','fill','Войти'),b=el('button','','Создать аккаунт');
const go=k=>async()=>{msg.textContent='Подожди…';try{await sbAuth(k,em.value.trim(),pw.value);cmsg='';renderProf()}catch(e){log('cloud','Вход: '+(e&&e.message));msg.textContent=ru(e.message);cmsg=msg.textContent}};
a.onclick=go('login');b.onclick=go('signup');r.append(a,b);box.append(em,pw,r)}
box.append(msg);h.append(box)}
const ICN=['Волны','Буква «В»','Круги и play','Эквалайзер'];
const L0={i:document.querySelector('link[rel=icon]').href,a:document.querySelector('link[rel=apple-touch-icon]').href},logo0=$('logo')?$('logo').outerHTML:'';
let icon=+pref('icon')||0;
function icSvg(k,r,sc){const bg=['#141a2b','url(#g)','#1e2640','#eef1fb'][k];let c='';
if(k===0)c=[[76,1],[104,.65],[132,.35]].map(([y,o])=>`<path d="M36 ${y}q15-21 30 0t30 0t30 0t30 0" fill="none" stroke="#8fb8e8" stroke-width="11" stroke-linecap="round" opacity="${o}"/>`).join('');
else if(k===1)c='<text x="96" y="110" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="86" fill="#141a2b">В</text><path d="M66 142q10-12 20 0t20 0t20 0" fill="none" stroke="#141a2b" stroke-width="6" stroke-linecap="round"/>';
else if(k===2)c=[[74,.25],[58,.45],[42,.7]].map(([x,o])=>`<circle cx="96" cy="96" r="${x}" fill="none" stroke="#8fb8e8" stroke-width="7" opacity="${o}"/>`).join('')+'<polygon points="85,76 85,116 119,96" fill="#8fb8e8"/>';
else c=[[36,40],[62,80],[88,110],[114,70],[140,50]].map(([x,h],i)=>`<rect x="${x}" y="${96-h/2}" width="16" height="${h}" rx="8" fill="${i===2?'#5b7fd6':'#141a2b'}"/>`).join('');
return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fb8e8"/><stop offset="1" stop-color="#b7a6e0"/></linearGradient></defs><rect width="192" height="192" rx="${r?44:0}" fill="${bg}"/><g transform="translate(96 96) scale(${sc}) translate(-96 -96)">${c}</g></svg>`}
const svgUrl=(k,r,sc)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(icSvg(k,r,sc));
const rast=(svg,n)=>new Promise(res=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d').drawImage(im,0,0,n,n);res(c.toDataURL('image/png'))};im.onerror=()=>res('');im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
function renderIc(){const h=$('s-ic');if(!h)return;h.textContent='';
ICN.forEach((n,i)=>{const b=el('button',''),im=document.createElement('img'),t=el('small','',n);
im.src=svgUrl(i,true,1);im.width=im.height=64;im.alt='';im.style.cssText='border-radius:16px;display:block';
b.className='icc'+(icon===i?' on':'');
b.setAttribute('aria-label','Иконка: '+n);b.onclick=()=>setIcon(i,true);b.append(im,t);h.append(b)})}
async function setIcon(k,save){icon=k;if(save)pref('icon',k);renderIc();
const li=document.querySelector('link[rel=icon]'),la=document.querySelector('link[rel=apple-touch-icon]'),ml=document.querySelector('link[rel=manifest]'),lg=$('logo');
if(k===0){li.type='image/png';li.href=L0.i;la.href=L0.a;ml.href='manifest.webmanifest';if(lg&&lg.tagName.toLowerCase()!=='svg')lg.outerHTML=logo0;return}
li.type='image/svg+xml';li.href=svgUrl(k,true,1);
if(lg){const im=document.createElement('img');im.id='logo';im.src=svgUrl(k,true,1);im.width=im.height=128;im.alt='';lg.replaceWith(im)}
const [p1,p2,p3]=await Promise.all([rast(icSvg(k,true,1),192),rast(icSvg(k,true,1),512),rast(icSvg(k,false,.7),512)]);
if(icon!==k||!p1||!p2||!p3)return;
la.href=p3;
const b=location.href.split('#')[0].split('?')[0].replace(/[^/]*$/,''),m={name:'Волна',short_name:'Волна',description:'Музыкальный плеер для своих файлов',lang:'ru',id:b,start_url:b,scope:b,display:'standalone',orientation:'portrait',background_color:'#141a2b',theme_color:'#141a2b',icons:[{src:p1,sizes:'192x192',type:'image/png',purpose:'any'},{src:p2,sizes:'512x512',type:'image/png',purpose:'any'},{src:p3,sizes:'512x512',type:'image/png',purpose:'maskable'}]};
ml.href=URL.createObjectURL(new Blob([JSON.stringify(m)],{type:'application/manifest+json'}))}
setIcon(icon,false);
for(const b of document.querySelectorAll('#set-seg button'))b.onclick=()=>{for(const x of document.querySelectorAll('#set-seg button'))x.classList.toggle('on',x===b);$('set-a').hidden=b.dataset.p!=='a';$('set-b').hidden=b.dataset.p!=='b'};
$('rt').onclick=async()=>{let n=0;$('rtm').textContent='Читаю…';
for(const t of tracks){if(t.artist&&t.album&&t.cover&&t.genre!==undefined)continue;const g=await tags(t.blob);let ch=false;
if(!t.artist&&g.TPE1){t.artist=g.TPE1;ch=true}if(!t.album&&g.TALB){t.album=g.TALB;ch=true}if(!t.cover&&g.cover){t.cover=g.cover;ch=true}if(t.genre===undefined){t.genre=cleanGenre(g.TCON);ch=true}
if(ch){put('t',t);n++}}
render();renderPl();if(!$('v-prof').hidden)renderProf();$('rtm').textContent='Обновлено треков: '+n+'. Названия не менялись.'};
let xfT=+pref('xf')||0,xfOn=false,xfSkip=false,xfId=0,xfG=null,xfU='',xfT0=0;
const canVol=(()=>{try{a.volume=.5;const ok=a.volume===.5;a.volume=1;return ok}catch(e){return false}})();
function stopX(){clearInterval(xfId);if(xfG){try{xfG.pause()}catch(e){}log('src',xfG.dataset.id+': источник убран, причина: конец плавного перехода');xfG.removeAttribute('src');xfG.load();xfG=null}if(xfU){URL.revokeObjectURL(xfU);xfU=''}if(xfOn){xfOn=false;a.volume=1}}
function startX(){const q=queue.length?queue:tracks;if(q.length<2||!cur||!cur.blob)return;
const from=cur,pos=a.currentTime,T=xfT*1000;xfOn=true;xfT0=performance.now();
const g=new Audio();g.dataset.id='xf'+(++xfN);log('src',g.dataset.id+': копия уходящего трека для плавного перехода');for(const ev of ['emptied','abort','error','pause'])g.addEventListener(ev,()=>log('stream',g.dataset.id+': '+ev));g.defaultPlaybackRate=a.playbackRate;xfU=URL.createObjectURL(from.blob);g.src=xfU;xfG=g;
g.onloadedmetadata=()=>{g.currentTime=Math.max(0,Math.min(pos+.15,(g.duration||pos)-.05));g.volume=1;
if(ctx&&filt.length&&eq.on){try{ctx.createMediaElementSource(g).connect(filt[0])}catch(e){}}
g.play().catch(e=>log('play','Плавный переход не запустился: '+e.name))};
a.volume=0;xfSkip=true;srcWhy='плавный переход';try{step(1)}finally{xfSkip=false}
const t0=performance.now();xfId=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/T);
if(xfG)xfG.volume=Math.cos(k*Math.PI/2);a.volume=Math.sin(k*Math.PI/2);if(k>=1)stopX()},50)}
seg($('s-xf'),[['0','Выкл'],['2','2 с'],['4','4 с'],['6','6 с'],['10','10 с']],String(xfT),v=>{xfT=+v;pref('xf',v);if(!+v)stopX()});
if(!canVol){$('xfn').textContent='На этом устройстве (iPhone) плавный переход недоступен: система не даёт менять громкость.';xfT=0;for(const b of $('s-xf').querySelectorAll('button'))b.disabled=true}
let rm=pref('rm')==='1',dyn=pref('dyn')==='1',dynTok=0,lastPos=0;
const ART=new Map(),userAcc=()=>ACS.some(a=>a[0]===pref('ac'))?pref('ac'):ACS[2][0];
function nameHue(s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;return h}
function applyRm(){document.documentElement.classList.toggle('rm',rm);$('rm').classList.toggle('on',rm)}
function applyDyn(){$('dyn').classList.toggle('on',dyn);if(dyn&&cur)dynColor(cur);else color(userAcc())}
function setDyn(h,s,l){const r=document.documentElement.style;r.setProperty('--ac',`hsl(${h} ${s}% ${l}%)`);r.setProperty('--ac2',`hsl(${h} ${s}% ${Math.max(l-20,30)}%)`)}
async function dynColor(t){const my=++dynTok;
if(t.cover&&window.createImageBitmap){try{const bm=await createImageBitmap(t.cover),c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d');x.drawImage(bm,0,0,24,24);const d=x.getImageData(0,0,24,24).data;
let sx=0,sy=0,w=0,ss=0;
for(let i=0;i<d.length;i+=4){const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,df=mx-mn;if(df<.08)continue;
const s=df/(1-Math.abs(2*l-1)||1);let h=mx===r?((g-b)/df+6)%6:mx===g?(b-r)/df+2:(r-g)/df+4;h*=60;
const wt=s*(1-Math.abs(2*l-1))+.01;sx+=Math.cos(h*Math.PI/180)*wt;sy+=Math.sin(h*Math.PI/180)*wt;w+=wt;ss+=s*wt}
if(my!==dynTok)return;
if(w>1)setDyn(Math.round((Math.atan2(sy,sx)*180/Math.PI+360)%360),Math.round(Math.min(90,Math.max(55,ss/w*100))),66);else color(userAcc());
return}catch(e){}}
if(my===dynTok)setDyn(nameHue(t.name),78,66)}
function artPng(name){if(ART.has(name))return ART.get(name);const h=nameHue(name),c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,512,512);
g.addColorStop(0,`hsl(${h} 78% 64%)`);g.addColorStop(1,`hsl(${(h+70)%360} 72% 48%)`);x.fillStyle=g;x.fillRect(0,0,512,512);
x.strokeStyle='rgba(8,6,20,.32)';x.lineWidth=36;for(let r=40;r<800;r+=72){x.beginPath();x.arc(61,573,r,0,Math.PI*2);x.stroke()}
const u=c.toDataURL('image/png');ART.set(name,u);return u}
function mediaMeta(t){if(!('mediaSession'in navigator))return;let src;
if(t.cover){if(!cvu.has(t))cvu.set(t,URL.createObjectURL(t.cover));src=cvu.get(t)}else src=artPng(t.name);
try{navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:t.artist||'',album:t.album||'Волна',artwork:[{src,sizes:'512x512',type:t.cover?(t.cover.type||'image/jpeg'):'image/png'}]})}catch(e){}}
function posState(){if(!('mediaSession'in navigator)||!navigator.mediaSession.setPositionState)return;const n=Date.now();if(n-lastPos<1000)return;lastPos=n;
if(isFinite(a.duration)&&a.duration>0)try{navigator.mediaSession.setPositionState({duration:a.duration,position:Math.min(a.currentTime,a.duration),playbackRate:a.playbackRate||1})}catch(e){}}
$('rm').onclick=()=>{rm=!rm;pref('rm',rm?'1':'');applyRm()};
$('dyn').onclick=()=>{dyn=!dyn;pref('dyn',dyn?'1':'');applyDyn()};
applyRm();applyDyn();$('ver').textContent='Версия '+APPV+(matchMedia('(prefers-reduced-motion: reduce)').matches?'. В телефоне отключены анимации, поэтому часть из них не показывается.':'');
addEventListener('error',e=>log('js',(e.message||'Ошибка')+(e.filename?' ('+String(e.filename).split('/').pop()+':'+e.lineno+')':'')));
addEventListener('unhandledrejection',e=>log('js','Необработанная ошибка: '+((e.reason&&e.reason.message)||e.reason)));
$('sort').onchange=render;$('qbtn').onclick=showQueue;
const sv=pref('spd')||'1';a.defaultPlaybackRate=a.playbackRate=+sv;$('spd').value=sv;$('spd').onchange=e=>{a.defaultPlaybackRate=a.playbackRate=+e.target.value;pref('spd',e.target.value)};
const sp=$('splash');setTimeout(()=>sp.classList.add('out'),rm?500:2200);sp.onclick=()=>sp.classList.add('out');
const ac0=ACS.some(a=>a[0]===pref('ac'))?pref('ac'):ACS[2][0];color(ac0);acs(ac0);render();renderPl();
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));


/* ===== фоновое воспроизведение и диагностика ===== */
var wantStop=null;
const state=()=>({экран:document.hidden?'фон':'открыт',поз:Math.round(a.currentTime||0),ready:a.readyState,net:a.networkState,ctx:ctx?ctx.state:'нет',ms:'mediaSession'in navigator?navigator.mediaSession.playbackState:'нет'});
function safePlay(why){wantStop=null;const p=a.play();if(p)p.catch(e=>{if(e.name==='AbortError'){log('play','Запуск прерван ('+why+'): '+e.message,state());return}switching=false;log('play','Не запустилось ('+why+'): '+e.name+' '+e.message,state());$('msg').textContent='Не удалось запустить музыку. Нажми ▶ ещё раз.';if('mediaSession'in navigator)navigator.mediaSession.playbackState='paused'})}
function userPause(why){wantStop=why;switching=false;stopX();a.pause();if('mediaSession'in navigator)navigator.mediaSession.playbackState='paused'}
let ctxTry=[];
function ctxResume(why){if(!ctx||ctx.state==='running'||ctx.state==='closed'||a.paused)return;const n=Date.now();ctxTry=ctxTry.filter(t=>n-t<30000);if(ctxTry.length>=3)return;ctxTry.push(n);ctx.resume().catch(e=>log('ctx','Не удалось восстановить ('+why+'): '+e.message,state()))}
function watchCtx(){ctx.onstatechange=()=>{log('ctx','AudioContext: '+ctx.state,state());ctxResume('смена состояния')}}
const shortSrc=el=>{const u=el.getAttribute('src');return u?(u.startsWith('blob:')?'blob:…'+u.slice(-8):'не blob'):'пусто'};
const info=()=>Object.assign(state(),{el:'main',src:shortSrc(a),трек:cur&&cur.name,пауза:a.paused});
let srcWhy='выбор трека',switching=false,seq=0,xfN=0;
function setSrc(u,why){switching=true;wantStop=null;const n=++seq;a.src=u;srcWhy='выбор трека';log('src','main: новый источник, причина: '+why,info());
setTimeout(()=>{if(n===seq&&switching&&!wantStop){switching=false;log('play','Трек не заиграл за 8 секунд',info());if(a.paused&&'mediaSession'in navigator)navigator.mediaSession.playbackState='paused'}},8000)}
let again=0;
a.addEventListener('pause',()=>{if(a.ended){log('stop','Трек закончился',info());return}
if(!a.paused){log('stream','Пауза из-за смены источника (норма)',info());return}
const why=wantStop;log('stop',why?'Пауза: '+why:'Пауза без нажатия в приложении',Object.assign(info(),{'мс после старта':playedAt?Date.now()-playedAt:null}));pref('alive','');
if(why){switching=false;return}
if(switching&&again!==seq){const n=again=seq;setTimeout(()=>{if(n===seq&&a.paused&&!wantStop)safePlay('одна повторная попытка после паузы при смене трека')},300)}
else if(switching){switching=false;if('mediaSession'in navigator)navigator.mediaSession.playbackState='paused'}});
let playedAt=0;a.addEventListener('playing',()=>{switching=false;playedAt=Date.now();log('stream','Играет',info())});
/* при выключенном экране переключаемся до конца трека, чтобы плеер не останавливался на стыке */
a.addEventListener('timeupdate',()=>{if(!document.hidden||repeat||switching||a.paused||!(a.duration>5))return;const left=a.duration-a.currentTime;if(left>0&&left<=.6){srcWhy='конец трека, заранее (экран выключен)';step(1)}});
$('rep').addEventListener('click',()=>{a.loop=repeat});
for(const ev of ['loadstart','emptied','abort','error'])a.addEventListener(ev,()=>log('stream',ev+(ev==='error'?' (код '+(a.error&&a.error.code)+')':''),info()));
for(const ev of ['stalled','waiting'])a.addEventListener(ev,()=>{if(cur&&document.hidden)log('stream',ev,info())});
let retried=null;a.addEventListener('error',()=>{const t=cur;if(!t||!a.error||a.error.code!==2||retried===t)return;retried=t;const at=a.currentTime,old=url;url=URL.createObjectURL(t.blob);setSrc(url,'повторное открытие после ошибки чтения');URL.revokeObjectURL(old);a.addEventListener('loadedmetadata',()=>{a.currentTime=at},{once:true});safePlay('повторное открытие файла')});
let beat=0,saved=0;a.addEventListener('timeupdate',()=>{if(a.paused)return;const n=Date.now();if(document.hidden&&beat&&n-beat>8000)log('bg','Приложение было заморожено около '+Math.round((n-beat)/1000)+' с',state());beat=n;if(n-saved>5000){saved=n;pref('alive',JSON.stringify({t:n,track:cur&&cur.name,hidden:document.hidden}))}});
a.addEventListener('playing',()=>{beat=Date.now();saved=0});
try{const x=JSON.parse(pref('alive')||'null');if(x)log('bg','Прошлый раз приложение выгрузили во время игры (уведомление при этом пропадает)',{когда:new Date(x.t).toLocaleString('ru-RU'),трек:x.track,фон:x.hidden,discarded:!!document.wasDiscarded})}catch(e){}pref('alive','');
document.addEventListener('visibilitychange',()=>{beat=Date.now();if(document.hidden&&xfOn)stopX();if(cur)log('bg',document.hidden?'Ушло в фон или экран выключен':'Вернулось на экран',Object.assign(state(),{пауза:a.paused}));if(!document.hidden)ctxResume('возврат')});
document.addEventListener('freeze',()=>log('bg','Браузер замораживает приложение',state()));
document.addEventListener('resume',()=>log('bg','Заморозка снята',state()));
addEventListener('pagehide',()=>{if(cur)log('bg','Страница закрывается',state());pref('alive','')});
