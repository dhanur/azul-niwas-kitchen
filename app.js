/* Room studio. Everything about the room lives in site.json (built from catalog.json). This file knows no kitchen words. */
(async()=>{
const S=await(await fetch('site.json')).json(),W=S.views,P=S.pics;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],stage=$('#stage');
const MODES={night:false,messy:false,today:false};
const v={...S.defaults,...MODES};
let wi=0,ti=0,lean=false;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const wall=()=>W[wi],thing=()=>wall().things[ti];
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
  const params=new URLSearchParams(location.hash.slice(1));
  wi=Math.max(0,W.findIndex(w=>w.id===params.get('see')));
  for(const[k,x]of params){
    if(k==='see')continue
    else if(k==='part'){const i=wall().things.findIndex(t=>t.key===x);if(i>=0){ti=i;lean=true}}
    else if(Object.hasOwn(v,k)){if(typeof base(k)==='boolean')v[k]=x==='1';else if((S.values[k]||[]).includes(x)){v[k]=x;settle(k)}}
  }}
function write(){
  const q=new URLSearchParams();if(wi)q.set('see',wall().id);if(lean)q.set('part',thing().key);
  for(const k in v)if(v[k]!==base(k))q.set(k,typeof v[k]==='boolean'?+v[k]:v[k]);
  const h=q.toString();history.replaceState({at:[wi,ti,lean]},'',h?'#'+h:location.pathname+location.search)}

function pic(){
  if(!lean)return wall().id;
  const t=thing(),s=sub();
  return s?.pic?.[v[s.key]] || t.pictures?.[v[t.key]] || t.pic || wall().id;
}
const can=p=>{const r=P[p];return{
  night:r.layers.some(l=>l.src.includes('{light}')),
  messy:r.layers.some(l=>l.when?.messy),today:!!r.today
}};
function want(p){
  const r=P[p];
  if(v.today&&r.today)return [{src:r.today,size:[r.w,r.h]}];
  return r.layers.filter(l=>hit(l.when)).map(l=>({...l,
    src:l.src.replace(/\{(\w+)\}/g,(_,k)=>k==='light'?(v.night?'night':'morning'):v[k])
  }));
}

// Decode the whole stack before revealing it. A later selection cancels pending work.
let run=0,pending=false;
async function show(how,dir=1){
  const id=++run,p=pic(),r=P[p],stack=want(p);
  const scene=document.createElement('div'),frame=document.createElement('div');
  scene.className='scene';frame.className='pic';scene.append(frame);
  scene.dataset.pic=p;
  frame.style.setProperty('--ratio',r.w/r.h);
  pending=true;
  const timer=setTimeout(()=>{if(run===id)stage.classList.add('wait')},220);
  try{
    if(!stack.length)throw Error('Missing picture for '+p);
    await Promise.all(stack.map(async ({src,at=[0,0],size:[w,h]})=>{
      const load=async (u)=>{const i=new Image();i.alt='';i.src=u;await i.decode();return i};
      let i;
      try{i=await load(src)}catch{await new Promise(r=>setTimeout(r,250));i=await load(src+(src.includes('?')?'&':'?')+'r=1')}
      i.style.cssText='left:'+100*at[0]/r.w+'%;top:'+100*at[1]/r.h+'%;width:'+100*w/r.w+'%;height:'+100*h/r.h+'%';
      frame.append(i);
    }));
    clearTimeout(timer);
    if(run===id)stage.classList.remove('wait');
    if(id!==run)return;
    const old=$$('.scene').at(-1);
    stage.style.setProperty('--aspect',r.w+'/'+r.h);
    stage.append(scene);
    if(old&&!calm){
      const from=dir<0?'inset(0 0 0 100%)':'inset(0 100% 0 0)';
      const frames=how==='light'?[{opacity:0},{opacity:1}]:[{clipPath:from},{clipPath:'inset(0 0 0 0)'}];
      await scene.animate(frames,{duration:380,easing:'ease-in-out'}).finished;
    }
    if(run===id)$$('.scene').forEach(el=>{if(el!==scene)el.remove()});
  }catch(error){
    if(run===id){console.error(error);$('#info').textContent='This photo could not be loaded.'}
  }finally{
    clearTimeout(timer);
    if(run===id){pending=false;stage.classList.remove('wait')}
  }
}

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
    $('.walls').replaceChildren(...W.map((w,i)=>btn(w.name,()=>go(i,0,false))));
    $('.things').replaceChildren(...wall().things.map((x,i)=>btn(x.name,()=>go(wi,i,true))));
    const useBlk=v.metal==='black'&&(t.key==='cook'||t.key==='trash');
    $('.opts').replaceChildren(...t.options.map(o=>{const b=btn(o.n,()=>pick(o.v)),i=new Image();i.alt='';i.width=108;i.height=81;i.src=`pics/t/${t.key}-${o.v}${useBlk?'-black':''}.webp?${S.stamp}`;b.prepend(i);b.dataset.o=o.v;return b}));
    $('.opts').setAttribute('aria-label',t.name);
    if(f){const b=$$('.walls button,.things button').find(b=>b.dataset.t===f);if(b)b.focus({preventScroll:true})}}
  $$('.walls button').forEach((b,i)=>press(b,i===wi));$$('.things button').forEach((b,i)=>press(b,i===ti));
  $$('.opts button').forEach(b=>press(b,b.dataset.o===String(v[t.key])));
  if(full){centre($('.walls'));centre($('.things'))}if(how!=='stay')centre($('.opts'));
  const s=!v.today&&sub(),e=$('#sub');e.classList.toggle('on',!!s);
  if(s){
    e.classList.toggle('multi',!!s.multi);const os=s.multi||s.options,id=JSON.stringify(s);
    if(e.dataset.id!==id){e.dataset.id=id;e.replaceChildren(...os.map((o,i)=>btn(o.n,()=>{
      lean=true;if(s.multi)v[o.k]=!v[o.k];
      const d=s.multi?1:i-os.findIndex(z=>z.v===v[s.key]);if(!s.multi)v[s.key]=o.v;ui();show('pick',d<0?-1:1)},'chip')))}
    [...e.children].forEach((b,i)=>press(b,s.multi?v[os[i].k]:v[s.key]===os[i].v));if(!s.multi)centre(e)}
  const has=can(pic());for(const k in has){const b=$('#'+k);b.disabled=!has[k];press(b,v[k]&&has[k])}
  const o=t.options.find(o=>o.v===v[t.key]),i=$('#info');i.textContent='';
  if(o&&o.d&&!v.today){i.append(o.d);if(o.url){const a=document.createElement('a');a.href=o.url;a.target='_blank';a.rel='noopener';a.textContent='See It';i.append(' \u00a0',a)}}
  $$('.row,#sub').forEach(more);if(!v.today){
    const r=P[pic()];
    const note=r.note || r.notes?.find(n=>hit(n.when))?.text;
    if(note)i.prepend(note+' ');
  }
  write()}
/* open doors and drawers close again when you move on */
function go(w,t,l,back){if(w!==wi&&!back)history.pushState(null,'',location.href);const d=w!==wi?(w>wi?1:-1):l&&t<ti?-1:l&&t>ti?1:0;wi=w;ti=t;lean=l;v.today=false;Object.assign(v,S.rest);ui(true);show('go',d)}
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
addEventListener('popstate',e=>{Object.assign(v,S.defaults,MODES);wi=ti=0;lean=false;read();ui(true);show('go',1)});
const fit=new ResizeObserver(q=>q.forEach(e=>more(e.target)));$$('.row,#sub').forEach(e=>fit.observe(e));
read();ui(true);show('go');
window.studio={S,v,go,pick,pic,want,W,busy:()=>pending};
})();
