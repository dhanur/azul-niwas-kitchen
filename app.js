/* Room studio. Everything about the room lives in site.json (built from catalog.json). This file knows no kitchen words. */
(async()=>{
const S=await(await fetch('site.json')).json(),W=S.views,P=S.pics;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],stage=$('#stage');
const MODES={night:false,messy:false,today:false};
const v={...S.defaults,...MODES};
let wi=0,ti=0,lean=false;const seen=W.map(()=>0);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const wall=()=>W[wi],thing=()=>wall().things[ti],tall=()=>stage.clientWidth<stage.clientHeight;
const list=x=>Array.isArray(x)?x:[x],hit=w=>Object.entries(w||{}).every(([k,x])=>list(x).includes(k==='part'?lean?thing().key:'':v[k])); /* part: something shown open only while you look at it */
const sub=()=>(thing().sub||[]).find(s=>hit(s.when))||null;

/* ---- the address remembers the picks ---- */
/* some choices rule each other out: the one you touch wins, the other follows to what you last had there */
const had={};
function settle(k){for(const[a,b,ok]of S.pairs||[]){if(k!==a&&k!==b||ok[v[a]].includes(v[b]))continue;
  const o=k===a?b:a,fits=k===a?ok[v[a]]:Object.keys(ok).filter(x=>ok[x].includes(v[b]));v[o]=(had[o]||[]).find(x=>fits.includes(x))||fits[0]}
  for(const p of S.pairs||[])for(const x of p.slice(0,2))had[x]=[v[x],...(had[x]||[]).filter(y=>y!==v[x])]}
const base=k=>k in S.defaults?S.defaults[k]:false;
function read(){
  for(const[k,x]of new URLSearchParams(location.hash.slice(1))){
    if(k==='see'){const i=W.findIndex(w=>w.id===x);if(i>=0)wi=i}
    else if(k==='part'){const i=wall().things.findIndex(t=>t.key===x);if(i>=0){ti=seen[wi]=i;lean=true}}
    else if(k in v){if(typeof base(k)==='boolean')v[k]=x==='1';else if((S.values[k]||[]).includes(x)){v[k]=x;settle(k)}}
  }}
function write(){
  const q=new URLSearchParams();if(wi)q.set('see',wall().id);if(lean)q.set('part',thing().key);
  for(const k in v)if(v[k]!==base(k))q.set(k,typeof v[k]==='boolean'?+v[k]:v[k]);
  const h=q.toString();history.replaceState({at:[wi,ti,lean]},'',h?'#'+h:location.pathname+location.search)}

/* ---- which picture, seen from where ---- */
function pic(){if(!lean)return wall().id;const t=thing(),s=sub();return(s&&s.pic&&s.pic[v[s.key]])||(tall()&&t.tall)||t.pic||wall().id}
function cam(p){
  const F=[stage.clientWidth,stage.clientHeight],r=P[p],ph=tall(),b=Math.max(F[0]/r.w,F[1]/r.h);let c,s;
  if(r.close){c=(ph&&r.phone)||r.close;s=Math.max(b,Math.min(F[0]/c[2],F[1]/c[3]))}
  else{c=(lean&&(ph&&thing().phone||thing().at))||(ph&&r.phone)||[r.w/2,r.h/2,1];s=b*(ph?1+(c[2]-1)*.35:c[2])}
  return{s,x:Math.min(0,Math.max(F[0]-r.w*s,F[0]/2-c[0]*s)),y:Math.min(0,Math.max(F[1]-r.h*s,F[1]/2-c[1]*s))}}
const name=s=>s.replace(/\{(\w+)\}/g,(_,k)=>k==='light'?(v.night?'night':'day'):v[k]);
function want(p){const r=P[p];if(v.today&&r.today)return[r.today];return r.layers.filter(l=>hit(l.when)).map(l=>name(l.src)).filter(n=>S.files[n])}
const can=p=>{const r=P[p];return{night:r.layers.some(l=>l.src.includes('{light}')),messy:r.layers.some(l=>l.when&&'messy'in l.when),today:!!r.today}};

/* ---- loading ---- */
const cache=new Map();
const isBig=c=>c.s*devicePixelRatio>.62;
function load(n,big){
  const u=`pics/${big?'':'s/'}${n}.webp?${S.files[n][4]}`;
  if(!cache.has(u)){const p=(async()=>{for(let k=0;;k++){const i=new Image();i.src=u;try{await i.decode();return i}catch(e){if(k>2){cache.delete(u);throw e}await rest(300*2**k)}}})();p.catch(()=>{});cache.set(u,p)}
  return cache.get(u)}
const rest=ms=>new Promise(r=>setTimeout(r,ms));
let warm=0;
function preload(){clearTimeout(warm);warm=setTimeout(async()=>{
  const t=thing(),keep={...v},names=new Set(),big=isBig(cam(pic())),add=()=>want(pic()).forEach(n=>names.add(n));
  for(const o of t.options){v[t.key]=o.v;add()}Object.assign(v,keep);
  for(const k in MODES){v[k]=!keep[k];add();v[k]=keep[k]}
  for(const n of names)await load(n,big).catch(()=>{})},300)}

/* ---- one rule: a new picture is laid over the old one and revealed. The camera never swings.
   Only a small move inside the same photo may glide. ---- */
let now=null,run=0;
const tf=c=>`matrix(${c.s},0,0,${c.s},${c.x},${c.y})`,ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
async function build(p,c,ls){
  const e=document.createElement('div'),q=document.createElement('div'),big=isBig(c);e.className='scene';q.className='pic';
  q.style.cssText=`width:${P[p].w}px;height:${P[p].h}px;transform:${tf(c)}`;
  (await Promise.all(ls.map(n=>load(n,big)))).forEach((i,j)=>{const g=i.cloneNode(),[x,y,w,h]=S.files[ls[j]];g.alt='';g.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;q.append(g)});
  await Promise.all([...q.children].map(i=>i.decode().catch(e=>{if(!i.naturalWidth)throw e})));e.append(q);return{el:e,q,p,c,ls,big}}
const clean=n=>$$('.scene').forEach(e=>e!==n.el&&e.remove());
function anim(ms,f,done){f(0);const t0=performance.now(),fr=n=>{const t=Math.max(0,Math.min(1,(n-t0)/ms));f(t);t<1?requestAnimationFrame(fr):done()};requestAnimationFrame(fr)}
const mask=(e,m)=>{e.style.maskImage=m;e.style.webkitMaskImage=m};
function wipe(e,dir,a,b){const soft=9;return t=>{const g=a*100-soft+(b*100-a*100+soft*2)*ease(t);mask(e,`linear-gradient(${dir>0?96:264}deg,#000 ${g-soft}%,#0000 ${g+soft}%)`)}}
/* slow network: the new wall shows softly at once and sharpens when it arrives; a thin line says something is on its way */
let pend=0;
function soon(id,p,c,old){pend=id;return setTimeout(()=>{
  if(id!==run)return;stage.classList.add('wait');const t=(S.tiny||{})[p];if(!t||old&&old.p===p)return;
  const e=document.createElement('div'),q=document.createElement('div'),i=new Image();e.className='scene soft'+(v.night?' dim':'');q.className='pic';q.style.cssText=`width:${P[p].w}px;height:${P[p].h}px;transform:${tf(c)}`;i.alt='';i.src=t;i.style.cssText='left:0;top:0;width:100%;height:100%';
  q.append(i);e.append(q);stage.insertBefore(e,$('#sub'));now={el:e,q,p,c,ls:[],big:null};clean(now)},220)}
async function show(how,dir=1){
  const id=++run,p=pic(),c=cam(p),ls=want(p);let old=now;stage.classList.remove('wait');pend=0;
  if(old&&how!=='still'&&old.p===p&&ls.join()===old.ls.join()&&isBig(c)===old.big){
    const k=c.s/old.c.s,dx=Math.abs(c.x-old.c.x)/stage.clientWidth,dy=Math.abs(c.y-old.c.y)/stage.clientHeight;
    if(k===1&&!dx&&!dy)return;
    if(!calm&&k<1.4&&k>.7&&dx<.4&&dy<.4){old.q.style.transition='transform .5s cubic-bezier(.3,0,.15,1)';old.q.style.transform=tf(c);old.c=c;return}}
  let n;const slow=soon(id,p,c,old);while(!n){try{n=await build(p,c,ls)}catch(e){await rest(1500)}if(id!==run){clearTimeout(slow);return}}clearTimeout(slow);pend=0;stage.classList.remove('wait');if(now!==old){old=now;how='light'} /* a dropped picture is tried again, the last one stays up meanwhile */
  const same=old&&old.p===p&&old.c.s===c.s&&old.c.x===c.x&&old.c.y===c.y,F=stage.clientWidth;
  stage.insertBefore(n.el,$('#sub'));now=n;
  if(!old||how==='still')return clean(n);
  const done=()=>{mask(n.el,'');n.el.style.opacity='';if(now===n)clean(n)};
  if(calm||how==='light')return anim(calm?1:420,t=>n.el.style.opacity=ease(t),done);
  if(same){/* a choice repaints only the piece that changed */
    let a=1,b=0;[...ls.filter(k=>!old.ls.includes(k)),...old.ls.filter(k=>!ls.includes(k))].forEach(k=>{const[x,,w]=S.files[k];a=Math.min(a,(x*c.s+c.x)/F);b=Math.max(b,((x+w)*c.s+c.x)/F)});
    a=Math.max(0,a);b=Math.min(1,Math.max(a,b));return anim(260+260*(b-a),wipe(n.el,1,a,b),done)}
  anim(520,wipe(n.el,dir||-1,0,1),done)}

/* ---- controls ---- */
function btn(t,f,cl){const b=document.createElement('button');b.type='button';b.textContent=b.dataset.t=t;if(cl)b.className=cl;b.onclick=f;return b}
const press=(b,on)=>b.setAttribute('aria-pressed',!!on);
const more=el=>{const m=el.scrollWidth-el.clientWidth;el.classList.toggle('l',el.scrollLeft>6);el.classList.toggle('r',m-el.scrollLeft>6)};
$$('.row,#sub').forEach(el=>el.addEventListener('scroll',()=>more(el),{passive:true}));
function centre(el,still){const a=el.querySelector('[aria-pressed=true]');if(a&&el.scrollWidth>el.clientWidth)el.scrollTo({left:a.offsetLeft-el.offsetLeft-(el.clientWidth-a.offsetWidth)/2,behavior:calm||still?'auto':'smooth'})}
function ui(how){
  const full=how===true;
  const t=thing(),f=document.activeElement&&document.activeElement.dataset.t;
  if(full){
    $('.walls').replaceChildren(...W.map((w,i)=>btn(w.name,()=>go(i,seen[i],false))));
    $('.things').replaceChildren(...wall().things.map((x,i)=>btn(x.name,()=>go(wi,i,true))));
    $('.opts').replaceChildren(...t.options.map(o=>{const b=btn(o.n,()=>pick(o.v)),i=new Image();i.alt='';i.width=108;i.height=81;i.src=`pics/t/${t.key}-${o.v}.webp?${S.stamp}`;i.onerror=()=>setTimeout(()=>{if(i.isConnected)i.src=i.src},1500);b.prepend(i);b.dataset.o=o.v;return b}));
    $('.opts').setAttribute('aria-label',t.name);
    if(f){const b=$$('.walls button,.things button').find(b=>b.dataset.t===f);if(b)b.focus({preventScroll:true})}}
  $$('.walls button').forEach((b,i)=>press(b,i===wi));$$('.things button').forEach((b,i)=>press(b,i===ti));
  $$('.opts button').forEach(b=>press(b,b.dataset.o===String(v[t.key])));
  if(full){centre($('.walls'));centre($('.things'))}if(how!=='stay')centre($('.opts'));
  const s=!v.today&&(lean||t.always)&&sub(),e=$('#sub');e.classList.toggle('on',!!s);
  if(s){
    e.classList.toggle('multi',!!s.multi);const os=s.multi||s.options,id=JSON.stringify(os);
    if(e.dataset.id!==id){e.dataset.id=id;e.replaceChildren(...os.map((o,i)=>btn(o.n,()=>{
      if(s.multi)v[o.k]=!v[o.k];
      const d=s.multi?1:i-os.findIndex(z=>z.v===v[s.key]);if(!s.multi)v[s.key]=o.v;ui();show('pick',d<0?-1:1)},'chip')))}
    [...e.children].forEach((b,i)=>press(b,s.multi?v[os[i].k]:v[s.key]===os[i].v));if(!s.multi)centre(e)}
  const has=can(pic());for(const k in has){const b=$('#'+k);b.disabled=!has[k];press(b,v[k]&&has[k])}
  const o=t.options.find(o=>o.v===v[t.key]),i=$('#info');i.textContent='';
  if(o&&o.d&&(lean||t.always)&&!v.today){i.append(o.d);if(o.url){const a=document.createElement('a');a.href=o.url;a.target='_blank';a.rel='noopener';a.textContent='See It';i.append(' \u00a0',a)}}
  $$('.row,#sub').forEach(more);write();preload()}
/* open doors and drawers close again when you move on */
function go(w,t,l,back){if(w!==wi&&!back)history.pushState(null,'',location.href);const d=w!==wi?(w>wi?1:-1):l&&t<ti?-1:l&&t>ti?1:0;wi=w;ti=t;seen[w]=t;lean=l;v.today=false;Object.assign(v,S.rest);ui(true);show('go',d)}
function pick(o){const t=thing();v.today=false;if(v[t.key]!==o){const s=sub(),k=s&&s.key,x=v[k];v[t.key]=o;settle(t.key);const n=sub();Object.assign(v,S.rest,{[t.key]:o});if(k&&n&&n.key===k&&n.keep)v[k]=x}lean=true;ui();show('pick')}
for(const k of['night','messy'])$('#'+k).onclick=()=>{v.today=false;v[k]=!v[k];ui('stay');show('light')};
/* Today: tap to switch, or press and hold to peek */
{const td=$('#today'),flip=()=>{v.today=!v.today;ui('stay');show('pick')};let at=0;
 td.onpointerdown=e=>{if(!e.button&&!td.disabled){at=performance.now();flip()}};
 td.onpointerup=td.onpointercancel=()=>{if(at&&performance.now()-at>450)flip()};
 td.onclick=()=>{if(!at)flip();at=0};td.oncontextmenu=e=>e.preventDefault()}
/* arrow keys flip through the choices */
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||!/^Arrow(Left|Right)$/.test(e.key))return;
  const a=document.activeElement,row=a&&a.closest('.walls,.things,.tog,#sub'),d=e.key==='ArrowRight'?1:-1;
  if(row){const l=[...row.querySelectorAll('button:not(:disabled)')],n=l[l.indexOf(a)+d];e.preventDefault();if(n){n.focus({preventScroll:true});if(row.matches('.txt'))n.click();else n.scrollIntoView({block:'nearest',inline:'nearest'})}return}
  const o=thing().options,j=o.findIndex(x=>x.v===v[thing().key])+d;if(o[j]){e.preventDefault();pick(o[j].v);if(a&&a.closest('.opts'))$('.opts [aria-pressed=true]').focus({preventScroll:true})}});
addEventListener('popstate',e=>{if(e.state&&e.state.at)return go(...e.state.at,true);Object.assign(v,S.defaults,MODES);wi=ti=0;lean=false;read();ui(true);show('go',1)});
const fit=new ResizeObserver(q=>q.forEach(e=>more(e.target)));$$('.row,#sub').forEach(e=>fit.observe(e));
let lw='';new ResizeObserver(()=>{const k=stage.clientWidth+'x'+stage.clientHeight;if(k!==lw){lw=k;ui();$$('.row').forEach(e=>centre(e,true));show('still')}}).observe(stage);
read();ui(true);
window.studio={S,v,go,pick,pic,want,W,busy:()=>!!pend||$$('.scene').length!==1};
})();
