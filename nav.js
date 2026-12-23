/* Chapter navigation: numbered tabs with a sliding marker, a picture preview on hover, and a picture menu on phones. Works on the links that are already in #nav; the router keeps setting aria-current on them. */
(()=>{
const nav=document.getElementById('nav'),bar=nav.parentElement,I=p=>`<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const PIC={vdrop:'vdrop-7',control:'control-8'},pic=id=>'nav/'+(PIC[id]||id)+'.webp';   // new names, so browsers do not show the old cached pictures
const info={};document.querySelectorAll('#cards .card').forEach((c,i)=>{const id=c.hash.slice(1);info[id]={n:String(i+1).padStart(2,'0'),t:c.querySelector('h3').textContent,d:c.querySelector('p').textContent};c.insertAdjacentHTML('afterbegin',`<img class="ch-pic" loading="lazy" decoding="async" src="${pic(id)}" alt="" width="640" height="280">`)});
const brand=bar.querySelector('.brand'),bt=brand.lastChild,cut=bt.nodeValue.indexOf(' · ');if(cut>0){const x=document.createElement('span');x.className='nv-x';x.style.whiteSpace='pre';x.textContent=bt.nodeValue.slice(cut);bt.nodeValue=bt.nodeValue.slice(0,cut);brand.style.gap='0';brand.firstElementChild.style.marginLeft='10px';brand.append(x)}
const mk=(t,c)=>{const e=document.createElement(t);e.className=c;return e},tabs=mk('div','nv-tabs'),tools=mk('div','nv-tools'),pill=mk('span','nv-pill'),prev=mk('div','nv-prev');
pill.setAttribute('aria-hidden','true');prev.setAttribute('aria-hidden','true');prev.innerHTML='<img alt="" width="640" height="280"><div><b><i></i><span></span></b><p></p></div>';
const links=[...nav.querySelectorAll('a')];
links.forEach(a=>{const id=a.getAttribute('href').slice(1),f=info[id];
 if(f){a.innerHTML=`<img class="nv-pic" loading="lazy" decoding="async" src="${pic(id)}" alt="" width="640" height="280"><span class="nv-n">${f.n}</span><span class="nv-t">${a.textContent}</span>`;tabs.append(a)}
 else if(id==='home'){a.classList.add('nv-home');a.innerHTML=`<span class="nv-n"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style="stroke-width:2.6"><path d="M3 11.5 12 4l9 7.5M6 10v10h12V10"/></svg></span><span class="nv-t">ראשי</span>`;tabs.append(a)}
 else{const k=id==='book'?['<path d="M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14c-3.5 0-6.5.5-8.5 2zM12 6.5v14"/>','החוברת']:a.classList.contains('qrb')?['<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM20 14v2.5M17.5 20H20M14 20v0"/>','QR']:['<path d="M3 4h18M4.5 4v11.5h15V4M12 15.500V18M8.5 21 12 18l3.5 3"/>','מצגת'];
  if(!a.title)a.title=a.textContent;a.setAttribute('aria-label',a.title);a.innerHTML=I(k[0])+`<span>${k[1]}</span>`;tools.append(a)}});
tabs.prepend(pill);nav.replaceChildren(tabs,tools);bar.append(prev);
const menu=mk('button','nv-menu');menu.type='button';menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-controls','nav');menu.innerHTML='<i></i><span></span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="m2 5 5 5 5-5"/></svg>';nav.before(menu);
const WIDE=matchMedia('(min-width:1080px)'),HOVER=matchMedia('(hover:hover)').matches;
const cur=()=>nav.querySelector('[aria-current=page]');
function sync(){const a=cur(),t=a&&tabs.contains(a)?a:null,f=a&&info[a.getAttribute('href').slice(1)];
 menu.children[0].textContent=f?f.n:'';menu.children[1].textContent=f?a.querySelector('.nv-t').textContent:a&&!t?'החוברת':'פרקים';menu.setAttribute('aria-label','תפריט הפרקים, עכשיו: '+(f?f.t:a&&!t?'החוברת':'עמוד ראשי'));
 pill.style.opacity=t?1:0;if(t&&WIDE.matches){pill.style.width=t.offsetWidth+'px';pill.style.transform=`translateX(${t.offsetLeft}px)`}}
const open=v=>{nav.classList.toggle('open',v);menu.setAttribute('aria-expanded',v)};
menu.addEventListener('click',()=>open(!nav.classList.contains('open')));
nav.addEventListener('click',e=>{if(e.target.closest('a')){open(false);hide()}});
document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))open(false)});
/* preview */
let tm=0;const hide=()=>{clearTimeout(tm);prev.classList.remove('on')};
const show=a=>{const id=a.getAttribute('href').slice(1),f=info[id];if(!f||!WIDE.matches)return hide();const im=prev.firstChild,src=pic(id);if(im.getAttribute('src')!==src)im.src=src;
 prev.querySelector('i').textContent=f.n;prev.querySelector('b span').textContent=f.t;prev.querySelector('p').textContent=f.d;
 const r=a.getBoundingClientRect(),p=prev.offsetParent.getBoundingClientRect(),w=prev.offsetWidth;prev.style.setProperty('--x',Math.max(12,Math.min(p.width-w-12,r.left-p.left+r.width/2-w/2))+'px');prev.classList.add('on')};
if(HOVER){tabs.addEventListener('pointerover',e=>{const a=e.target.closest('a');if(!a)return;clearTimeout(tm);tm=setTimeout(()=>show(a),prev.classList.contains('on')?40:160)});tabs.addEventListener('pointerleave',hide)}
tabs.addEventListener('focusin',e=>{const a=e.target.closest('a');if(a&&a.matches(':focus-visible'))show(a)});tabs.addEventListener('focusout',hide);
addEventListener('keydown',e=>{if(e.key!=='Escape')return;hide();if(nav.classList.contains('open')){open(false);menu.focus()}});
let q=0;new MutationObserver(()=>{cancelAnimationFrame(q);q=requestAnimationFrame(sync)}).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
addEventListener('resize',()=>{if(WIDE.matches)open(false);sync()});document.fonts?.ready.then(sync);sync();
})();
