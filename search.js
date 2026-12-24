/* Site search. The index is read from the page itself the first time search opens: every chapter (.view), its headings and the text below them,
   and the consumers in the load tables. A new chapter is searchable as soon as it is in index.html, nothing has to be added here.
   Optional: data-search="more words" on a heading adds words that visitors may type and the text does not contain. */
(()=>{
const nav=document.getElementById('nav'),tools=nav&&nav.querySelector('.nv-tools');if(!tools||!window.HTMLDialogElement)return;
const $=(q,r=document)=>r.querySelector(q),esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ICON='<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
const TRY=['מפל מתח','מדיח','קצר','קבלים','תאורת חירום','קומביסטימר'];
// words that mean the same here; a search for one also finds the others
const SAME=[['מזגן','מזגנים','מיזוג'],['טרנספורמטור','שנאי'],['פחת','זליגה'],['נתיך','מאמת','מבטח','מפסק'],['נורה','מנורה','גוף תאורה','תאורה'],['לד','led'],['קוסינוס','cosφ','cos','מקדם הספק'],['משחק','משמרת חשמלאי'],['סימולציה','הדמיה','סימולטור'],['סולם','פיקוד'],['קצר','קצרים'],['אור','תאורה'],['תקן','תקנים','תקנות'],['קטלוג','קטלוגים','שניידר','schneider']];

/* ---------- words ---------- */
const FINAL={'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'},WORD=/\d[\d,.]*\d|[\p{L}\p{N}]+(?:["״”'׳’][\p{L}]+)*/gu;
const norm=s=>s.toLowerCase().replace(/[\u0591-\u05c7"״”'׳’]/g,'').replace(/(\d),(?=\d)/g,'$1').replace(/[ךםןףץ]/g,c=>FINAL[c]);
const words=s=>(s.match(WORD)||[]).map(norm);
const stem=w=>w.length>4?w.replace(/(ימ|ות|יות)$/,''):w;
/* how well a word of the page answers a typed word: 4 the same, 3 begins with it, less behind a prefix letter (ה, ב, ל, ו...) or in another form */
function hit(w,q){
 if(w===q)return 4;if(q.length<2||w==='מתחת')return 0;   // "under" is not a kind of voltage
 if(w.startsWith(q))return 3;
 if(q.length>2)for(let k=1;k<3&&'והבלמשכ'.includes(w[k-1]);k++){const r=w.slice(k);if(r===q)return 3;if(r.startsWith(q))return 2}
 const s=stem(q);return s!==q&&s.length>2&&w.startsWith(s)?1.5:0}
const best=(list,q)=>{let b=0;for(const w of list){const h=hit(w,q);if(h>b){b=h;if(b===4)break}}return b};

/* ---------- index ---------- */
let IX=null;
const SKIP='script,style,svg,canvas,button,input,select,output,annotation,.toc,.pager,.m3k,[aria-hidden=true]';
function textOf(root,stop){ // text after a heading, up to the next one
 const out=[];let on=false,n=0;
 const walk=e=>{for(const c of e.childNodes){if(n>6000)return true;
  if(c===root){on=true;continue}
  if(c.nodeType===3){if(on&&c.nodeValue.trim()){out.push(c.nodeValue);n+=c.nodeValue.length}}
  else if(c.nodeType===1){if(on&&stop.has(c))return true;if(c.matches(SKIP))continue;if(walk(c))return true;if(on)out.push(' ')}}
  return false};
 walk(root.closest('.view'));return out.join('').replace(/\s+/g,' ').trim()}
function build(){
 IX=[];const num={};document.querySelectorAll('#cards .card').forEach((c,i)=>num[c.hash.slice(1)]=String(i+1).padStart(2,'0'));
 const add=o=>{o.T=words(o.title);o.C=words(o.chap);o.X=words(o.text+' '+(o.more||''));o.nt=o.T.join(' ');o.nx=words(o.text).join(' ');IX.push(o)};
 document.querySelectorAll('.view').forEach(v=>{const id=v.id.slice(2);if(id==='book')return;
  const h1=$('h1',v),home=id==='home',chap=home?'עמוד ראשי':v.dataset.title||h1.textContent.trim();
  const hs=[...v.querySelectorAll(home?'h2[id]':'h2[id],h3')].filter(h=>h.textContent.trim()&&!h.closest('[aria-hidden=true],dialog')),stop=new Set(v.querySelectorAll('h1,h2,h3'));
  if(!home)add({id,el:null,n:num[id]||'',lv:1,title:h1.textContent.trim(),chap,text:$('.chead p',v)?.textContent.trim()||'',more:v.dataset.title});
  hs.forEach(h=>add({id,el:h,n:num[id]||'',lv:+h.tagName[1],title:h.textContent.replace(/\s+/g,' ').trim(),chap,text:textOf(h,stop),more:h.dataset.search,sim:/סימול|הדמיה|תלת.ממד|מתפרק|בפעולה/.test(h.textContent)}))});
 // consumers of the load tables: one result for each consumer and place in a board
 if(window.siteLoads&&$('#bt')&&$('#lt')){const G=new Map(),name=k=>$(`#bt [data-k="${k}"]`)?.textContent.trim()||k;
  for(const k in siteLoads)for(const r of siteLoads[k])if(r.t==='row'){const key=k+'|'+r.d+'|'+r.l,g=G.get(key);g?g.c.push(r.c):G.set(key,{k,d:r.d,l:r.l,c:[r.c],P:r.P,I:r.I})}
  G.forEach(g=>add({id:'loads',el:$('#lt'),n:num.loads||'',lv:4,row:g,title:g.d,chap:'טבלאות העומסים',text:[g.l,name(g.k),(g.c.length>1?'מעגלים ':'מעגל ')+(g.c.length>4?g.c.slice(0,3).join(', ')+' ועוד '+(g.c.length-3):g.c.join(', ')),g.c.length>1?'':g.P+' קילו־וואט'].filter(Boolean).join(' · '),more:g.c.map(c=>g.k+'-'+c+' '+g.k+c).join(' ')}))}
 // tools of the top bar
 [['.prs','מצגת','מצב הצגה להגנה','הגנה שקפים הרצאה'],['.qrb','קוד QR','פתיחת האתר בטלפון','ברקוד סריקה שיתוף'],['[href="#book"]','החוברת המלאה','כל הפרקים, החישובים והאיורים','ספר מסמך pdf']].forEach(([q,title,text,more])=>{const a=$(q,tools);if(a)add({act:a,n:'',lv:2,title,chap:'כלים',text,more})})}

/* ---------- search ---------- */
function variants(q){const o=new Set([q]);SAME.forEach(g=>{const n=g.map(norm);if(n.includes(q)||n.includes(stem(q)))n.forEach(x=>!x.includes(' ')&&o.add(x))});return[...o]}
function run(qs){
 const V=qs.map(variants),phrase=qs.join(' '),out=[];
 for(const e of IX){let s=0,own=false,ok=true;
  V.forEach((vs,i)=>{if(!ok)return;let b=0;vs.forEach((q,j)=>{const w=j?.6:1,t=best(e.T,q)*5*w,x=best(e.X,q)*w,c=best(e.C,q)*1.5*w;if(t||x)own=true;b=Math.max(b,t+Math.min(x,2),x,c)});if(!b)ok=false;s+=b});
  if(!ok||!own)continue;
  s/=qs.length;if(e.nt.includes(phrase))s+=e.nt.startsWith(phrase)?10:7;else if(e.nx.includes(phrase))s+=4;
  let f=0;for(const w of e.X)if(hit(w,qs[0])>=2)f++;s+=Math.min(f,8)*.35+[0,7,4,2,0][e.lv]+(e.sim?1.5:0);if(e.lv===1&&V.every(vs=>best(e.T,vs[0])))s+=14;
  if(e.row)s+=e.row.c.some(c=>norm(e.row.k+c)===qs.join(''))?25:-6;   // a circuit number such as A-52 leads to its row
  out.push([s,e])}
 return out.sort((a,b)=>b[0]-a[0]).map(x=>x[1])}
const near=(a,b)=>{ // one letter wrong, missing, extra or swapped
 if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;
 return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))};
const KEYS={q:'/',w:"'",e:'ק',r:'ר',t:'א',y:'ט',u:'ו',i:'ן',o:'ם',p:'פ',a:'ש',s:'ד',d:'ג',f:'כ',g:'ע',h:'י',j:'ח',k:'ל',l:'ך',';':'ף',z:'ז',x:'ס',c:'ב',v:'ה',b:'נ',n:'מ',m:'צ',',':'ת','.':'ץ'};
function find(raw){
 let qs=words(raw);if(!qs.length)return{list:[],qs};let list=run(qs),fixed='';
 if(!list.length&&/^[a-z;,. ]+$/i.test(raw)){const h=[...raw.toLowerCase()].map(c=>KEYS[c]||c).join(''),q2=words(h),l2=q2.length?run(q2):[];if(l2.length){list=l2;qs=q2;fixed=h}}   // Hebrew typed on an English keyboard
 let maybe='';
 if(!list.length){const C=new Map();IX.forEach(e=>e.T.concat(e.X).forEach(w=>C.set(w,(C.get(w)||0)+1)));   // perhaps a typing mistake: offered, not assumed
  const q2=qs.map(q=>{if(q.length<4||[...C.keys()].some(w=>hit(w,q)))return q;let b='',n=0;C.forEach((c,w)=>{if(c>n&&near(q,w)){b=w;n=c}});return b||q});
  if(q2.join()!==qs.join()&&run(q2).length)maybe=q2.join(' ').replace(/[כמנפצ](?= |$)/g,c=>({'כ':'ך','מ':'ם','נ':'ן','פ':'ף','צ':'ץ'}[c]))}
 return{list,qs,fixed,maybe}}
function mark(text,qs,max){
 const V=qs.flatMap(variants),T=[...text.matchAll(WORD)].map(m=>({i:m.index,w:m[0],h:V.some(q=>hit(norm(m[0]),q)>=1.5)}));let a=0,b=text.length;
 if(max&&b>max){const f=T.find(t=>t.h),at=f?f.i:0;if(at>max*.6){a=at-Math.round(max*.3);const s=text.indexOf(' ',a);a=s>0&&s<at?s+1:at}
  b=Math.min(text.length,a+max);if(b<text.length){const s=text.lastIndexOf(' ',b);if(s>a+20)b=s}}
 let o='',p=a;T.forEach(t=>{if(!t.h||t.i<a||t.i+t.w.length>b)return;o+=esc(text.slice(p,t.i))+'<mark>'+esc(t.w)+'</mark>';p=t.i+t.w.length});
 return(a?'… ':'')+o+esc(text.slice(p,b))+(b<text.length?' …':'')}

/* ---------- window ---------- */
const dlg=document.createElement('dialog');dlg.className='sr';dlg.setAttribute('aria-label','חיפוש באתר');
dlg.innerHTML=`<div class="sr-top">${ICON}<input type="search" id="srq" placeholder="מה לחפש?" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-expanded="false" aria-controls="srl" aria-label="חיפוש באתר"><button type="button" class="sr-x">סגור</button></div><p class="sr-msg" role="status"></p><div class="sr-l" id="srl" role="listbox" aria-label="תוצאות"></div>`;
document.body.append(dlg);
const inp=$('input',dlg),box=$('.sr-l',dlg),msg=$('.sr-msg',dlg);let res=[],sel=0;
function pick(i,scroll){const L=box.querySelectorAll('.sr-r');L[sel]?.setAttribute('aria-selected','false');sel=Math.max(0,Math.min(L.length-1,i));const a=L[sel];if(!a){inp.removeAttribute('aria-activedescendant');return}a.setAttribute('aria-selected','true');inp.setAttribute('aria-activedescendant',a.id);if(scroll)a.scrollIntoView({block:'nearest'})}
function draw(){
 const raw=inp.value.trim();
 if(!words(raw).length){res=[];msg.textContent='';inp.setAttribute('aria-expanded','false');box.innerHTML='<p class="sr-h">אפשר לנסות</p><div class="sr-try">'+TRY.map(t=>`<button type="button">${t}</button>`).join('')+'</div>';pick(0);return}
 const r=find(raw);res=r.list.slice(0,24);inp.setAttribute('aria-expanded',res.length>0);
 msg.textContent=!res.length?`לא מצאתי "${raw}". ${r.maybe?'אולי התכוונת לזה?':'אפשר לנסות מילה אחת, או מילה דומה.'}`:r.fixed?`תוצאות עבור "${r.fixed}"`:'';
 if(r.maybe){box.innerHTML=`<div class="sr-try"><button type="button">${esc(r.maybe)}</button></div>`;pick(0);return}
 box.innerHTML=res.map((e,i)=>`<a class="sr-r" id="sr${i}" role="option" aria-selected="false" tabindex="-1" href="#${e.id||''}" data-i="${i}"><span class="sr-n">${e.n||'·'}</span><span class="sr-b"><b>${mark(e.title,r.qs)}</b>${e.lv>1?`<small>${esc(e.chap)}${e.sim?' · סימולציה':''}</small>`:'<small>תחילת הפרק</small>'}${e.text?`<span class="sr-s">${mark(e.text,r.qs,110)}</span>`:''}</span></a>`).join('');
 box.scrollTop=0;sel=0;pick(0)}
function open(q){if(dlg.open)return;if(!IX)build();nav.classList.remove('open');$('.nv-menu')?.setAttribute('aria-expanded','false');if(q!=null)inp.value=q;draw();dlg.showModal();inp.focus();inp.select()}
const close=()=>dlg.open&&dlg.close();

/* ---------- going to a result ---------- */
let trip=0;
function go(e){
 close();if(e.act){e.act.click();return}
 const me=++trip,view=document.getElementById('v-'+e.id),jump=!view.classList.contains('on');if(jump)location.hash=e.id;
 const t0=performance.now();let landed=0,stop=false;const user=()=>{stop=true};
 (function step(){if(me!==trip)return;const now=performance.now();
  if(!landed){if(!view.classList.contains('on')){if(now-t0<4000)requestAnimationFrame(step);return}   // the chapter change is still playing
   landed=now;['wheel','touchstart','keydown'].forEach(k=>addEventListener(k,user,{once:true,passive:true}));
   if(e.row){$(`#bt [data-k="${e.row.k}"]`)?.click();const q=$('#q');q.value=(e.row.d+' '+e.row.l).trim();q.dispatchEvent(new Event('input'))}
   const m=e.row?$('#lt'):e.el||view.querySelector('h1');m.classList.remove('sr-hit');void m.offsetWidth;m.classList.add('sr-hit');setTimeout(()=>m.classList.remove('sr-hit'),3600)}
  // pictures above may still load and push the place down, so keep it in position for a moment
  if(!stop){if(!e.el)scrollTo({top:0,behavior:'instant'});else{const t=e.row?$('#bt'):e.el,pad=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||120,d=t.getBoundingClientRect().top-pad;if(Math.abs(d)>3)scrollBy({top:d,behavior:'instant'})}}
  if(!stop&&now-landed<1500)setTimeout(step,now-landed<200?50:150)})()}

/* ---------- controls ---------- */
const b1=document.createElement('a');b1.href='#';b1.className='sr-o';b1.title='חיפוש באתר (מקש /)';b1.setAttribute('role','button');b1.setAttribute('aria-label','חיפוש באתר');b1.innerHTML=ICON+'<span>חיפוש</span>';tools.prepend(b1);
const b2=document.createElement('button');b2.type='button';b2.className='sr-m';b2.setAttribute('aria-label','חיפוש באתר');b2.innerHTML=ICON;$('.nv-menu').before(b2);
[b1,b2].forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open()}));
inp.addEventListener('input',draw);
box.addEventListener('click',e=>{const t=e.target.closest('.sr-try button');if(t){inp.value=t.textContent;draw();inp.focus();return}const a=e.target.closest('.sr-r');if(a&&!(e.ctrlKey||e.metaKey)){e.preventDefault();go(res[a.dataset.i])}});
box.addEventListener('pointermove',e=>{const a=e.target.closest('.sr-r');if(a&&+a.dataset.i!==sel&&e.pointerType==='mouse')pick(+a.dataset.i)});
$('.sr-x',dlg).addEventListener('click',close);dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
// keys typed here must not reach the page: it has its own shortcuts (P, Escape, arrows)
dlg.addEventListener('keydown',e=>{e.stopPropagation();if(e.isComposing)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();pick(sel+(e.key==='ArrowDown'?1:-1),true)}
 else if(e.key==='Enter'&&e.target===inp){e.preventDefault();if(res[sel])go(res[sel])}
 else if(e.key==='Escape'){e.preventDefault();close()}});
addEventListener('keydown',e=>{const t=e.target,k=(e.ctrlKey||e.metaKey)&&!e.altKey&&e.code==='KeyK',s=e.code==='Slash'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
 if(!(k||s)||dlg.open||/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable||document.pointerLockElement||document.fullscreenElement||document.getElementById('intro')||document.getElementById('pres')?.offsetParent)return;e.preventDefault();open()});
// phones: keep the list above the on-screen keyboard
const vv=window.visualViewport;if(vv){const f=()=>{if(dlg.open){dlg.style.setProperty('--h',vv.height+'px');dlg.style.setProperty('--y',vv.offsetTop+'px')}};vv.addEventListener('resize',f);vv.addEventListener('scroll',f);inp.addEventListener('focus',f)}
window.siteSearch={open,find:q=>{if(!IX)build();return find(q).list}};
})();
