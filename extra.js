'use strict';
(()=>{
const pad=n=>String(n).padStart(2,'0');
const fmtT=s=>{const c=Math.round(Math.max(0,s)*100),m=Math.floor(c/6000);return pad(m)+':'+pad(Math.floor(c%6000/100))+'.'+pad(c%100)};
const parseT=v=>{v=String(v).trim().replace(',','.');if(!v)return null;const m=v.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);if(m)return +m[1]*60+ +m[2];return /^\d+(\.\d+)?$/.test(v)?+v:NaN};
const mmss=s=>Math.floor(s/60)+':'+pad(Math.floor(s%60));
const fmtDur=s=>s<60?Math.round(s)+' с':s<3600?Math.round(s/60)+' мин':(s/3600).toFixed(1).replace('.',',')+' ч';
const dayKey=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());

function toast(m){let t=document.getElementById('toast2');if(t)t.remove();t=el('div','',m);t.id='toast2';t.setAttribute('role','status');document.body.append(t);setTimeout(()=>t.remove(),3200)}
function panel(id,title,onClose){const old=document.getElementById(id);if(old)old.remove();const o=el('div','ovl');o.id=id;
const hd=el('div','phd'),b=el('button','pback','‹');b.setAttribute('aria-label','Назад');
const close=()=>{o.remove();if(onClose)onClose()};b.onclick=close;hd.append(b);o.append(hd,el('h1','ptitle',title));document.body.append(o);return {o,close}}
function emptyBox(i,t,x){const e=el('div','empty');e.append(el('div','eic',i),el('b','',t));if(x)e.append(el('p','',x));return e}
function twoTap(btn,label,fn){const t0=btn.textContent;btn.onclick=()=>{if(btn.dataset.s){delete btn.dataset.s;btn.textContent=t0;fn()}else{btn.dataset.s='1';btn.textContent=label;setTimeout(()=>{delete btn.dataset.s;btn.textContent=t0},3000)}}}

/* ===================== РЕДАКТОР .LRC ===================== */
function parseLrc(src){const rows=[],meta=[];
for(const line of String(src||'').split(/\r?\n/)){const tags=[...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],text=line.replace(/\[(\d+):(\d+(?:\.\d+)?)\]/g,'').trim();
if(tags.length){for(const m of tags)rows.push({t:+m[1]*60+ +m[2],x:text})}
else if(/^\[[a-z]{2,}:.*\]$/i.test(line.trim()))meta.push(line.trim());
else if(line.trim())rows.push({t:null,x:line.trim()})}
return {rows,meta}}
function openEditor(t,plain){
if(!t||!t.blob)return;
const st=parseLrc(plain!=null?plain:t.lrc),meta=st.meta;let rows=st.rows,sel=0,tmr=0;
const upd=()=>{pp.textContent=(cur===t&&!a.paused)?'❚❚':'▶'};
const iv=setInterval(()=>{tm.textContent=(cur===t?fmtT(a.currentTime):'--:--.--')},100);
const P=panel('ed','Редактор текста',()=>{if(tmr)save();clearInterval(iv);a.removeEventListener('play',upd);a.removeEventListener('pause',upd)});
const o=P.o;
const info=el('div','');info.append(el('b','',t.name),el('br'),el('small','',t.artist||'Исполнитель не указан'));info.className='pinfo';
const bar=el('div','row'),pp=el('button','fill','▶'),tm=el('b','','--:--.--'),m2=el('button','','−2 с'),p2=el('button','','+2 с');
pp.style.cssText='min-width:68px;min-height:60px';bar.style.flexWrap='nowrap';pp.setAttribute('aria-label','Играть или пауза');tm.style.cssText='font:800 1.6rem Onest,sans-serif;font-variant-numeric:tabular-nums;flex:1;text-align:center';
m2.style.cssText=p2.style.cssText='padding:8px 12px;min-width:0;white-space:nowrap;font-size:.9rem';bar.append(pp,tm,m2,p2);
const hint=el('small','hint','Включи трек, и в нужный момент нажимай «Поставить метку»: время запишется на выбранную строку, и выберется следующая. Всё сохраняется само.');
const stamp=el('button','fill','Поставить метку');stamp.style.cssText='width:100%;margin:12px 0 6px;min-height:58px;font-size:1.1rem';
const tools=el('div','tgrid'),add=el('button','','Новая строка'),pst=el('button','','Вставить текст'),sm=el('button','','−0,5 с'),sp=el('button','','+0,5 с'),even=el('button','','Равномерно'),clr=el('button','','Снять метки');
tools.append(add,pst,sm,sp,even,clr);
const pa=el('div','');pa.hidden=true;const ta=document.createElement('textarea');ta.placeholder='Вставь текст песни: одна строка на строку';
const pb=el('div','row'),pok=el('button','fill','Добавить строки'),pcl=el('button','','Отмена');pb.append(pok,pcl);pa.append(ta,pb);
const stt=el('small','','Готово к работе');stt.className='stpill';stt.id='edst';
const list=el('div','');list.id='edlist';
const cc=el('div','glass');cc.style.padding='14px';cc.append(bar);const lw=el('div','glass');lw.style.padding='10px';lw.append(list);
o.append(info,cc,hint,stamp,tools,pa,stt,lw);
const status=m=>{stt.textContent=m};
const serialize=()=>meta.concat(rows.filter(r=>r.t!=null||r.x.trim()).map(r=>r.t==null?r.x.trim():'['+fmtT(r.t)+']'+r.x.trim())).join('\n');
function save(){clearTimeout(tmr);tmr=0;const nx=serialize();if(nx!==t.lrc)delete t.off;t.lrc=nx;put('t',t);if(cur===t)lyrics(t.lrc);status('Сохранено в '+new Date().toLocaleTimeString('ru-RU'));if(window.checkAch)window.checkAch()}
function dirty(){status('Сохраняю…');clearTimeout(tmr);tmr=setTimeout(save,600)}
function pick(i){sel=i;[...list.children].forEach((c,k)=>c.classList.toggle('sel',k===i))}
function rowEl(r,i){const d=el('div','erow'+(i===sel?' sel':'')),pl=el('button','','▶'),ti=el('input','et'),tx=el('input','ex'),de=el('button','','✕');
pl.setAttribute('aria-label','Перейти к этой строке');de.setAttribute('aria-label','Удалить строку');ti.value=r.t==null?'':fmtT(r.t);ti.placeholder='--:--.--';ti.inputMode='decimal';tx.value=r.x;tx.placeholder='Текст строки';
pl.onclick=e=>{e.stopPropagation();pick(i);if(r.t!=null&&cur===t)a.currentTime=r.t};
ti.onchange=()=>{const v=parseT(ti.value);if(Number.isNaN(v)){ti.value=r.t==null?'':fmtT(r.t);status('Время вводи так: 1:23.45');return}r.t=v;ti.value=v==null?'':fmtT(v);dirty()};
tx.oninput=()=>{r.x=tx.value;dirty()};
de.onclick=e=>{e.stopPropagation();rows.splice(i,1);sel=Math.max(0,Math.min(sel,rows.length-1));rebuild();dirty()};
ti.onfocus=tx.onfocus=()=>pick(i);d.onclick=()=>pick(i);d.append(pl,ti,tx,de);return d}
function rebuild(){list.textContent='';if(!rows.length){list.append(emptyBox('✎','Строк пока нет','Нажми «Новая строка» или «Вставить текст».'));return}rows.forEach((r,i)=>list.append(rowEl(r,i)))}
pp.onclick=()=>{if(cur!==t){play(t,queue.includes(t)?queue:[t])}else toggle()};
m2.onclick=()=>{if(cur===t)a.currentTime=Math.max(0,a.currentTime-2)};p2.onclick=()=>{if(cur===t)a.currentTime=Math.min(a.duration||0,a.currentTime+2)};
stamp.onclick=()=>{if(cur!==t){status('Сначала включи этот трек кнопкой ▶');return}if(!rows.length){status('Сначала добавь строки');return}
rows[sel].t=Math.round(a.currentTime*100)/100;if(sel<rows.length-1)sel++;rebuild();dirty();const c=list.children[sel];if(c&&c.scrollIntoView)c.scrollIntoView({block:'center'})};
add.onclick=()=>{rows.splice(rows.length?sel+1:0,0,{t:null,x:''});sel=rows.length>1?sel+1:0;rebuild();dirty();const c=list.children[sel];if(c){c.scrollIntoView({block:'center'});const x=c.querySelector('.ex');if(x)x.focus()}};
pst.onclick=()=>{pa.hidden=!pa.hidden;if(!pa.hidden)ta.focus()};pcl.onclick=()=>{pa.hidden=true};
pok.onclick=()=>{const ls=ta.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!ls.length)return;rows.splice(rows.length?sel+1:0,0,...ls.map(x=>({t:null,x})));ta.value='';pa.hidden=true;rebuild();dirty()};
const shift=d=>{for(const r of rows)if(r.t!=null)r.t=Math.max(0,Math.round((r.t+d)*100)/100);rebuild();dirty()};
sm.onclick=()=>shift(-.5);sp.onclick=()=>shift(.5);
twoTap(even,'Точно? Нажми ещё раз',()=>{const d=isFinite(a.duration)&&cur===t?a.duration:0;if(!d){status('Включи трек, чтобы узнать его длину');return}const n=rows.length;rows.forEach((r,i)=>{r.t=Math.round(i*d/n*100)/100});rebuild();dirty()});
twoTap(clr,'Точно? Нажми ещё раз',()=>{for(const r of rows)r.t=null;rebuild();dirty()});
a.addEventListener('play',upd);a.addEventListener('pause',upd);upd();rebuild();
window.__ed={rows:()=>rows,sel:()=>sel,save}}

/* ===================== ПОИСК ТЕКСТОВ ===================== */
const srcBase=()=>pref('src')==='custom'?(pref('srcUrl')||'').trim().replace(/\/+$/,''):'https://lrclib.net';
async function explain(e,base,T0){const ms=Math.round(performance.now()-T0);
if(e&&e.name==='AbortError')return Object.assign(new Error('Сервер не ответил за 20 секунд. Попробуй ещё раз позже.'),{_d:{ms,type:'timeout'}});
if(e instanceof SyntaxError)return Object.assign(new Error('Сервер прислал непонятный ответ'),{_d:{ms,type:'json'}});
if(/Failed to fetch|NetworkError|Load failed/i.test(e&&e.message)){let probe='unreachable';
try{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),8000);await fetch(base+'/api/search?track_name=ping',{mode:'no-cors',signal:ac.signal});clearTimeout(tm);probe='reachable'}catch(e2){}
const msg=probe==='reachable'?'Сервер доступен, но браузер не разрешает приложению читать его ответ (CORS). Этот источник из приложения не работает.':(navigator.onLine?'Сервер недоступен из этой сети.':'Нет связи с интернетом.');
return Object.assign(new Error(msg),{_d:{ms,type:'network',probe,host:base.replace(/^https?:\/\//,'')}})}
return Object.assign(e,{_d:{ms,type:'http'}})}
const SCACHE=new Map(),SCTTL=10*60*1000;
window.lsCacheClear=()=>SCACHE.clear();
const nrmC=x=>String(x||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s]+/gu,' ').replace(/\s+/g,' ').trim();
function cleanQ(x){return String(x||'').replace(/\.(mp3|m4a|flac|wav|ogg|opus)$/i,'').replace(/_+/g,' ').replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g,' ')
.replace(/(https?:\/\/)?(www\.)?[\p{L}\d-]+\.(ru|net|com|org|me|fm|su|ua|kz|by|cc|io|pro)(?![\p{L}\d])/giu,' ')
.replace(/^\s*\d{1,3}\s*[.)_-]\s*/,'').replace(/\b\d{2,3}\s?kbps\b/gi,' ').replace(/\s(feat|ft|prod)\.?\s.*$/i,' ')
.replace(/\s*[–—|-]\s*(official|lyrics?|audio|video|music video|клип|официальный|премьера|текст).*$/i,' ').replace(/\s+/g,' ').replace(/^[\s–—-]+|[\s–—-]+$/g,'')}
function splitQ(title,artist){let t=cleanQ(title),a=cleanQ(artist);if(/unknown|неизвест/i.test(a))a='';const m=t.match(/^(.+?)\s+[–—-]\s+(.+)$/);
if(m){if(!a||nrmC(m[1])===nrmC(a)){a=m[1].trim();t=m[2].trim()}else if(nrmC(m[2])===nrmC(a))t=m[1].trim()}return {t:t||String(title||'').trim(),a}}
function rank(res,t,a,dur){const T=nrmC(t),A=nrmC(a);
for(const r of res){const rt=nrmC(r.trackName||r.name),ra=nrmC(r.artistName);let s=0;
if(T){if(rt===T)s+=100;else if(rt.startsWith(T)||T.startsWith(rt))s+=70;else if(rt.includes(T)||T.includes(rt))s+=45}
if(A){if(ra===A)s+=60;else if(ra.includes(A)||A.includes(ra))s+=35}
if(dur&&r.duration){const d=Math.abs(r.duration-dur);if(d<=2)s+=40;else if(d<=5)s+=20;else if(d<=10)s+=5}
if(r.syncedLyrics)s+=15;else if(r.plainLyrics)s+=5;if(r.instrumental)s-=10;r._s=s}
return res.sort((x,y)=>y._s-x._s)}
async function lrcSearch(title,artist,dur){
const base=srcBase();if(!/^https:\/\//i.test(base)&&!/^http:\/\/localhost/i.test(base))throw new Error('Адрес сервера должен начинаться с https://');
const {t,a}=splitQ(title,artist),key=base+'|'+nrmC(t)+'|'+nrmC(a),hit=SCACHE.get(key);
if(hit&&Date.now()-hit.at<SCTTL)return rank(hit.v.map(x=>Object.assign({},x)),t,a,dur).slice(0,20);
const T0=performance.now();
const one=async q=>{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),20000);
try{const r=await fetch(base+'/api/search?'+new URLSearchParams(q),{signal:ac.signal});if(!r.ok)throw new Error('Сервер ответил ошибкой '+r.status);const j=await r.json();return Array.isArray(j)?j:[]}finally{clearTimeout(tm)}};
const a1=a.split(/\s*(?:,|;|&|\/|\sx\s|\sи\s)\s*/i)[0],qs=[];
if(t){if(a){qs.push({track_name:t,artist_name:a1},{q:a1+' '+t},{track_name:a,artist_name:t})}qs.push({track_name:t},{q:t})}else qs.push({q:a});
const res=await Promise.allSettled(qs.map(one)),ok=res.filter(x=>x.status==='fulfilled');
if(!ok.length)throw await explain(res[0].reason,base,T0);
const seen=new Map();for(const x of ok)for(const r of x.value)seen.set(r.id!=null?r.id:r.trackName+'|'+r.artistName+'|'+r.duration,r);
const j=[...seen.values()],words=nrmC(t).split(' '),near=j.filter(r=>{const n=nrmC(r.trackName||r.name);return words.some(w=>w.length>1&&n.includes(w))});
const list=near.length?near:j;
if(list.length){SCACHE.set(key,{at:Date.now(),v:list});if(SCACHE.size>30)SCACHE.delete(SCACHE.keys().next().value)}
return rank(list,t,a,dur).slice(0,20)}
function openSearch(){
if(!cur){return}
const t=cur,P=panel('ls','Найти текст');const o=P.o;
if(pref('ls')!=='1'){
const c=el('div','empty');c.append(el('div','eic','🌐'),el('b','','Поиск в интернете выключен'),el('p','','Когда он включён, название и исполнитель трека отправляются выбранному серверу текстов, и только в момент нажатия «Искать».'));
const b=el('button','fill','Включить поиск');b.onclick=()=>{pref('ls','1');if(window.syncLs)window.syncLs();P.o.remove();openSearch()};c.append(b);o.append(c);return}
const f1=el('input','q'),f2=el('input','q');const g0=splitQ(t.name,t.artist);f1.value=g0.t;f2.value=g0.a;f1.placeholder='Название';f2.placeholder='Исполнитель';f2.style.marginTop='8px';
const srcl=el('small','','Источник: '+(pref('src')==='custom'?(srcBase()||'свой сервер (адрес не указан)'):'LRCLIB (lrclib.net)')+'. Сменить: Настройки → Бэкап и EQ.');srcl.className='hint';
const go=el('button','fill','Искать');go.style.cssText='width:100%;margin:4px 0 10px';
const out=el('div','');out.id='lsout';const note=el('small','','Тексты принадлежат правообладателям. Используй их для личного прослушивания.');note.className='hint';
const alt=el('div','row'),web=el('button','','Найти в Google'),own=el('button','','Вставить свой текст');alt.append(web,own);
web.onclick=()=>window.open('https://www.google.com/search?q='+encodeURIComponent((f2.value+' '+f1.value+' текст песни').trim()),'_blank','noopener');
own.onclick=()=>{P.o.remove();openEditor(t);const b=[...document.querySelectorAll('#ed button')].find(x=>x.textContent==='Вставить текст');if(b)b.click()};
o.append(f1,f2,srcl,go,out,alt,note);
async function run(){out.textContent='';for(let k=0;k<3;k++){const c=el('div','res sk');c.append(el('div','skel'),el('div','skel'),el('div','skel'));out.append(c)}out.append(el('small','hint','Ищу… Сервер иногда отвечает медленно, подожди до 20 секунд.'));go.disabled=true;
try{const d=isFinite(a.duration)?a.duration:0,res=await lrcSearch(f1.value.trim(),f2.value.trim(),d);out.textContent='';
if(!res.length){out.append(el('div','note','Ничего не нашлось. Проверь название и исполнителя. Или найди текст в Google, скопируй его и нажми «Вставить свой текст».'));return}
for(const r of res)out.append(card(r,d))}
catch(e){log('lyrics','Поиск текста: '+(e&&e.message),e&&e._d);out.textContent='';const nt=el('div','note','Не получилось: '+String((e&&e.message)||'ошибка').replace(/\.+$/,'')+'.'),rb=el('button','','Повторить');rb.style.marginTop='12px';rb.onclick=run;nt.append(el('br'),rb);out.append(nt)}
finally{go.disabled=false}}
function card(r,d){const c=el('div','res'),syn=r.syncedLyrics&&String(r.syncedLyrics).trim(),pl=r.plainLyrics&&String(r.plainLyrics).trim();
const head=el('div','');head.append(el('b','',r.trackName||r.name||'Без названия'),el('br'),el('small','',[r.artistName,r.albumName,r.duration?mmss(r.duration):''].filter(Boolean).join(' · ')));
const bd=el('div','');bd.style.marginTop='8px';
if(syn)bd.append(el('span','badge','с таймкодами'));else if(pl)bd.append(el('span','badge','без таймкодов'));if(r.instrumental)bd.append(el('span','badge','инструментал'));
if(d&&r.duration&&Math.abs(r.duration-d)<=3)bd.append(el('span','badge','совпадает по длине'));
c.append(head,bd);
if(!syn&&!pl){bd.append(el('small','','текста нет'));return c}
let open=false;c.onclick=ev=>{if(ev.target.tagName==='BUTTON')return;if(open)return;open=true;
const body=(syn||pl).split(/\r?\n/).map(x=>x.replace(/\[[^\]]*\]/g,'').trim()).filter(Boolean);
const pv=el('small','',body.slice(0,3).join(' / ')+(body.length>3?' …':''));pv.style.cssText='display:block;margin:10px 0';
const row=el('div','row'),ok=el('button','fill',t.lrc?'Заменить текст трека':'Использовать');row.append(ok);
const apply=(txt,ed)=>{t.lrc=txt;delete t.off;put('t',t);if(cur===t)lyrics(t.lrc);log('lyrics','Текст применён',{track:t.name,synced:!!syn,src:pref('src')||'lrclib'});if(window.checkAch)window.checkAch();P.o.remove();if(ed)openEditor(t);else toast('Текст добавлен')};
ok.onclick=()=>apply(syn||pl,false);
if(!syn){const e2=el('button','','Использовать и расставить метки');e2.onclick=()=>apply(pl,true);row.append(e2)}
c.append(pv,row)};
return c}
go.onclick=run;setTimeout(run,0);[f1,f2].forEach(x=>x.addEventListener('keydown',e=>{if(e.key==='Enter')run()}))}

/* ===================== СТАТИСТИКА ===================== */
const SK='vstats';let ST={d:{},art:{},gen:{},ach:{},st:{cur:0,best:0,last:0},night:0},cnt=0;
try{const x=JSON.parse(pref(SK)||'null');if(x&&typeof x==='object')ST=Object.assign(ST,x)}catch(e){}
for(const k of ['d','art','gen','ach'])if(!ST[k]||typeof ST[k]!=='object')ST[k]={};if(!ST.st||typeof ST.st!=='object')ST.st={cur:0,best:0,last:0};
function prune(){const ks=Object.keys(ST.d).sort();for(const k of ks.slice(0,Math.max(0,ks.length-400)))delete ST.d[k];
for(const [m,n] of [['art',300],['gen',100]]){const e=Object.entries(ST[m]).sort((x,y)=>y[1]-x[1]);for(const [k] of e.slice(n))delete ST[m][k]}}
function flush(){prune();pref(SK,JSON.stringify(ST))}
function tick(){if(a.paused||a.ended||!cur)return;const n=Date.now(),k=dayKey();
ST.d[k]=(ST.d[k]||0)+1;const ar=cur.artist||'Без исполнителя';ST.art[ar]=(ST.art[ar]||0)+1;if(cur.genre)ST.gen[cur.genre]=(ST.gen[cur.genre]||0)+1;
if(n-ST.st.last>300000)ST.st.cur=0;ST.st.cur++;if(ST.st.cur>ST.st.best)ST.st.best=ST.st.cur;ST.st.last=n;
if(new Date().getHours()<5)ST.night=1;
if(++cnt%10===0){flush();checkAch()}}
setInterval(tick,1000);addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
window.statsGet=()=>ST;
window.statsMerge=x=>{try{const num=v=>Number.isFinite(v)&&v>=0&&v<1e9;
for(const m of ['d','art','gen']){if(x[m]&&typeof x[m]==='object'){let n=0;for(const [k,v] of Object.entries(x[m])){if(++n>800)break;if(num(v)&&String(k).length<80)ST[m][k]=Math.max(ST[m][k]||0,Math.round(v))}}}
if(x.ach&&typeof x.ach==='object'){for(const [k,v] of Object.entries(x.ach))if(ACH.some(a=>a.id===k)&&Number.isFinite(v)&&(!ST.ach[k]||v<ST.ach[k]))ST.ach[k]=v}
if(x.st&&num(x.st.best))ST.st.best=Math.max(ST.st.best,Math.round(x.st.best));
if(x.night)ST.night=1;flush()}catch(e){log('stats','Не удалось объединить статистику: '+(e&&e.message))}};
const totalPlays=()=>Object.values(plays).reduce((p,q)=>p+(+q||0),0);
function bestDays(){const ks=Object.keys(ST.d).filter(k=>ST.d[k]>0).sort();let best=0,run=0,prev=null;
for(const k of ks){const d=new Date(k+'T00:00:00');run=prev&&Math.round((d-prev)/864e5)===1?run+1:1;if(run>best)best=run;prev=d}return best}
function heardLists(){return lists.filter(l=>l.ids.length&&l.ids.every(i=>plays[i]>0)).length}
const ACH=[
{id:'first',i:'🎵',n:'Первый трек',d:'Добавь первый трек',v:()=>tracks.length,m:()=>1},
{id:'pl1',i:'📋',n:'Первый плейлист',d:'Создай плейлист',v:()=>lists.length,m:()=>1},
{id:'fav10',i:'💜',n:'Любимчики',d:'10 треков в «Мне нравится»',v:()=>tracks.filter(t=>t.fav).length,m:()=>10},
{id:'lib100',i:'📚',n:'Коллекционер',d:'100 треков в библиотеке',v:()=>tracks.length,m:()=>100},
{id:'lrc',i:'🎤',n:'Караоке',d:'Добавь текст к треку',v:()=>tracks.filter(t=>t.lrc).length,m:()=>1},
{id:'p100',i:'💯',n:'Сотня',d:'100 прослушиваний',v:totalPlays,m:()=>100},
{id:'p1000',i:'🏆',n:'1000 треков',d:'1000 прослушиваний',v:totalPlays,m:()=>1000},
{id:'h10',i:'⏱',n:'10 часов',d:'Суммарно 10 часов в плеере',u:'t',v:()=>secs,m:()=>36000},
{id:'mar',i:'🏃',n:'Марафон',d:'10 часов подряд (паузы до 5 минут)',u:'t',v:()=>ST.st.best,m:()=>36000},
{id:'week',i:'📅',n:'Неделя с Волной',d:'Слушай музыку 7 дней подряд',v:bestDays,m:()=>7},
{id:'allpl',i:'✅',n:'Все плейлисты',d:'Прослушай все треки всех плейлистов',v:heardLists,m:()=>Math.max(1,lists.filter(l=>l.ids.length).length)},
{id:'night',i:'🦉',n:'Ночная сова',d:'Послушай музыку между 00:00 и 05:00',v:()=>ST.night,m:()=>1}];
let firstCheck=true;
window.checkAch=()=>{let n=0;for(const x of ACH){if(!ST.ach[x.id]&&x.v()>=x.m()){ST.ach[x.id]=Date.now();n++;if(!firstCheck)toast('🏆 Достижение: '+x.n)}}firstCheck=false;if(n)flush();return n};
setTimeout(()=>window.checkAch(),1500);setInterval(()=>window.checkAch(),8000);

function chartDays(n){const out=[],now=new Date();for(let i=n-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);out.push({l:['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][d.getDay()],s:ST.d[dayKey(d)]||0})}return out}
function chartWeeks(n){const out=[],now=new Date(),dow=(now.getDay()+6)%7,mon=new Date(now.getFullYear(),now.getMonth(),now.getDate()-dow);
for(let w=n-1;w>=0;w--){let s=0;const st=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()-w*7);for(let k=0;k<7;k++)s+=ST.d[dayKey(new Date(st.getFullYear(),st.getMonth(),st.getDate()+k))]||0;out.push({l:pad(st.getDate())+'.'+pad(st.getMonth()+1),s})}return out}
let mode='d';
window.extraProf=h=>{
const sec=el('div','');h.append(el('h2','','Статистика'));
const box=el('div','glass');const seg=el('div','row');
const bd=el('button','chip'+(mode==='d'?' on':''),'Дни'),bw=el('button','chip'+(mode==='w'?' on':''),'Недели');seg.append(bd,bw);
bd.onclick=()=>{mode='d';rerender()};bw.onclick=()=>{mode='w';rerender()};
const cd=mode==='d'?chartDays(7):chartWeeks(8),mx=Math.max(1,...cd.map(x=>x.s)),tot=cd.reduce((p,q)=>p+q.s,0);
const ch=el('div','chart');ch.id='chart';ch.setAttribute('role','img');ch.setAttribute('aria-label','График прослушиваний');
for(const x of cd){const c=el('div','col'),b=el('div','bar'),v=el('small','',x.s?fmtDur(x.s):''),l=el('small','',x.l);b.style.height=Math.max(3,x.s/mx*100)+'%';c.append(v,b,l);ch.append(c)}
const sm=el('small','',(mode==='d'?'За 7 дней: ':'За 8 недель: ')+fmtDur(tot));sm.style.display='block';
box.append(seg,ch,sm);
const top=(title,obj,empty)=>{const e=Object.entries(obj).sort((p,q)=>q[1]-p[1]).slice(0,5),m=e.length?e[0][1]:1;box.append(el('h2','',title));
if(!e.length){box.append(el('small','',empty));return}
for(const [k,v] of e){const r=el('div','trow'),n=el('span','tn',k),tb=el('div','tb'),i=el('i'),t=el('small','',fmtDur(v));i.style.width=Math.max(4,v/m*100)+'%';tb.append(i);r.append(n,tb,t);box.append(r)}};
top('Топ исполнителей',ST.art,'Послушай музыку, и здесь появятся исполнители.');
top('Топ жанров',ST.gen,'Жанры берутся из тегов файлов. Если их нет, обнови теги в Настройках.');
h.append(box);
const n=ACH.filter(x=>ST.ach[x.id]).length;h.append(el('h2','','Достижения: '+n+' из '+ACH.length));
const g=el('div','achg');g.id='achg';
for(const x of ACH){const done=!!ST.ach[x.id],v=Math.min(x.v(),x.m()),c=el('div','achv '+(done?'done':'lock'));
c.append(el('div','aic',x.i),el('b','',x.n),el('small','',x.d));if(!done){const pb=el('div','pb'),i=el('i');i.style.width=Math.max(2,v/x.m()*100)+'%';pb.append(i);c.append(pb,el('small','pt',x.u==='t'?fmtDur(v)+' из '+fmtDur(x.m()):v+' из '+x.m()))}else c.append(el('small','','Получено '+new Date(ST.ach[x.id]).toLocaleDateString('ru-RU')));g.append(c)}
h.append(g)};
function rerender(){if(typeof renderProf==='function')renderProf()}

/* ===================== ЖУРНАЛ ===================== */
function report(){const L=[],n=new Date(),pr=document.createElement('audio');
L.push('Волна: отчёт об ошибках','Дата: '+n.toLocaleString('ru-RU'),'Версия: '+APPV,'Браузер: '+navigator.userAgent,
'Экран: '+screen.width+'x'+screen.height+', окно '+innerWidth+'x'+innerHeight+', DPR '+devicePixelRatio,
'Язык: '+navigator.language+'; онлайн: '+navigator.onLine+'; как приложение: '+(matchMedia('(display-mode: standalone)').matches?'да':'нет'),
'Треков: '+tracks.length+'; плейлистов: '+lists.length,
'Форматы: '+[['mp3','audio/mpeg'],['m4a','audio/mp4; codecs="mp4a.40.2"'],['flac','audio/flac'],['ogg','audio/ogg; codecs="vorbis"'],['opus','audio/ogg; codecs="opus"'],['wav','audio/wav']].map(([k,m])=>k+': '+(pr.canPlayType(m)||'нет')).join(', '));
if(cur)L.push('Текущий трек: '+cur.name+' ('+((cur.blob&&cur.blob.type)||'тип неизвестен')+', '+Math.round(((cur.blob&&cur.blob.size)||0)/1024)+' КБ, длительность '+(isFinite(a.duration)?Math.round(a.duration)+' с':'неизвестна')+')');
L.push('Настройки: переход '+xfT+' с, эквалайзер '+(eq.on?'вкл':'выкл')+' ('+eq.p+')','Сейчас: '+JSON.stringify(Object.assign(state(),{пауза:a.paused})),'','Журнал (последние 150):');
for(const e of LOG.slice(-150))L.push(new Date(e.t).toLocaleString('ru-RU')+' ['+e.k+'] '+e.m+(e.d?' '+JSON.stringify(e.d):''));
if(!LOG.length)L.push('(пусто)');
if(window.DIAG)L.push('',DIAG.text());
return L.join('\n')}
async function copyText(s){try{await navigator.clipboard.writeText(s);return true}catch(e){try{const t=document.createElement('textarea');t.value=s;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();return ok}catch(e2){return false}}}
function saveText(s,name){const u=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download=name;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
function openLog(){const P=panel('lg','Журнал');const o=P.o,bar=el('div','tgrid'),cp=el('button','fill','Скопировать'),sv=el('button','','В файл'),cl=el('button','','Очистить');bar.append(cp,sv,cl);
const msg=el('small','','Отчёт содержит названия файлов и сведения об устройстве. Музыка и тексты в него не попадают.');msg.className='hint';
const list=el('div','');list.id='lglist';
const draw=()=>{list.textContent='';if(!LOG.length){list.append(emptyBox('✓','Журнал пуст','Ошибок не было.'));return}
for(const e of LOG.slice().reverse()){const d=el('div','lg lgc'),sev=['play','js','db'].includes(e.k)?'err':'warn';d.append(el('span','badge '+sev,e.k),el('small','',new Date(e.t).toLocaleString('ru-RU')),el('br'),el('span','',e.m));if(e.d)d.append(el('br'),el('small','',JSON.stringify(e.d)));list.append(d)}};
cp.onclick=async()=>{msg.textContent=(await copyText(report()))?'Отчёт скопирован. Вставь его в сообщение.':'Не получилось скопировать. Сохрани отчёт в файл.'};
sv.onclick=()=>{saveText(report(),'volna-report.txt');msg.textContent='Файл volna-report.txt сохранён в загрузки.'};
twoTap(cl,'Точно очистить? Нажми ещё раз',()=>{LOG=[];pref('vlog','[]');if(window.DIAG)DIAG.clear();draw();msg.textContent='Журнал очищен.'});
o.append(bar,msg,list);draw()}

/* ===================== НАСТРОЙКИ И КНОПКИ ===================== */
window.syncLs=()=>{const b=$('lsOn');if(b)b.classList.toggle('on',pref('ls')==='1')};
async function dlIcons(){const m=$('icDlm');m.textContent='Готовлю файлы…';
const items=[['favicon-32.png',32,true,1],['icon-192.png',192,true,1],['icon-512.png',512,true,1],['icon-512-maskable.png',512,false,.7],['apple-touch-icon.png',180,false,.85]];
try{for(const [name,n,round,sc] of items){const u=await rast(icSvg(icon,round,sc),n);if(!u)throw new Error('не удалось нарисовать '+name);const l=document.createElement('a');l.href=u;l.download=name;document.body.append(l);l.click();l.remove();await new Promise(r=>setTimeout(r,600))}
m.textContent='Готово: 5 файлов в загрузках. Если Chrome спросит про несколько скачиваний, разреши. Загрузи файлы на GitHub рядом с index.html.'}
catch(e){log('icons','Скачивание иконок: '+(e&&e.message));m.textContent='Не получилось: '+((e&&e.message)||'ошибка')}}
function wire(){
if($('icDl'))$('icDl').onclick=dlIcons;
window.syncLs();
if($('lsOn'))$('lsOn').onclick=()=>{pref('ls',pref('ls')==='1'?'':'1');window.syncLs()};
if($('s-src')){const uv=pref('src')==='custom'?'custom':'lrclib';
const sh=()=>{if($('srcUrl'))$('srcUrl').hidden=pref('src')!=='custom'};
seg($('s-src'),[['lrclib','LRCLIB'],['custom','Свой сервер']],uv,v=>{pref('src',v);sh()});sh()}
if($('srcUrl')){$('srcUrl').value=pref('srcUrl')||'';$('srcUrl').oninput=e=>pref('srcUrl',e.target.value.trim())}
if($('logOpen'))$('logOpen').onclick=openLog;
if($('logCopy'))$('logCopy').onclick=async()=>{$('logm').textContent=(await copyText(report()))?'Отчёт скопирован.':'Не получилось скопировать. Сохрани отчёт в файл.'};
if($('logSave'))$('logSave').onclick=()=>{saveText(report(),'volna-report.txt');$('logm').textContent='Файл volna-report.txt сохранён в загрузки.'};
if($('lsb'))$('lsb').onclick=openSearch;
if($('edb'))$('edb').onclick=()=>openEditor(cur)}
wire();
window.lsTools={splitQ,cleanQ,rank};window.openEditor=openEditor;window.openSearch=openSearch;window.openLog=openLog;window.volnaReport=report;
})();
