/* Frame-rate check, loaded only when the address ends in #perf. Changes nothing for visitors. */
(async()=>{
const o=window.requestAnimationFrame.bind(window),w=ms=>new Promise(r=>setTimeout(r,ms));let hold=false,held=[],js=0;
window.requestAnimationFrame=f=>o(t=>{if(hold){held.push(f);return}const a=performance.now();f(t);js+=performance.now()-a});
const css=document.head.appendChild(document.createElement('style')),box=document.body.appendChild(document.createElement('pre'));
box.style.cssText='position:fixed;left:0;bottom:0;z-index:99999;margin:0;padding:4px 8px;background:#000;color:#fff;font:12px/1.35 monospace;direction:ltr;text-align:left;pointer-events:none';box.textContent='perf…';
await w(9000);
const V={base:'',noblur:'*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}',nojs:'',all:'*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;animation:none!important}'};
const run=async(ms,scroll)=>{const d=[];let l=0,y=scrollY;js=0;const t0=performance.now();await new Promise(r=>{const f=t=>{if(l)d.push(t-l);l=t;if(scroll){y+=9;scrollTo(0,y)}t-t0<ms?o(f):r()};o(f)});const s=d.reduce((a,b)=>a+b,0);d.sort((a,b)=>a-b);return Math.round(1000*d.length/s)+'/'+Math.round(d[Math.floor(d.length*.95)])+'/'+(js/d.length).toFixed(1)};
const top=s=>()=>{const e=document.querySelector(s);return e?e.getBoundingClientRect().top+scrollY-60:0};
const S=[['home',()=>0],['home',top('.stats')],['home',top('#hLd')],['home',top('#hD3')],['home',top('.ron-profile')],['home',top('#cards')],...['lighting','loads','transformer','protection'].map(v=>[v,()=>0])];
const out=['fps / slowest 5% ms / script ms per frame   '+innerWidth+'x'+innerHeight+' @'+devicePixelRatio,'place'.padEnd(18)+Object.keys(V).map(k=>k.padEnd(13)).join('')+'scrolling'];
let i=0;for(const [v,pos] of S){i++;box.textContent='perf '+i+'/'+S.length;if(!document.querySelector('#v-'+v+'.on')){location.hash='#'+v;await w(2200)}const y=pos();scrollTo({top:y,behavior:'instant'});await w(900);
 let r=(v+'@'+Math.round(scrollY)).padEnd(18);for(const k in V){css.textContent=V[k];hold=k==='nojs'||k==='all';await w(250);r+=(await run(900,false)).padEnd(13);if(hold){hold=false;held.splice(0).forEach(f=>requestAnimationFrame(f))}}
 css.textContent='';await w(150);r+=await run(1100,true);out.push(r)}
location.hash='#home';await w(2500);scrollTo(0,0);await w(800);{const d=[];let l=0;await new Promise(r=>{const f=t=>{if(l)d.push(t-l);l=t;scrollBy({top:14,behavior:'instant'});scrollY+innerHeight<document.documentElement.scrollHeight-4?o(f):r()};o(f)});const s=d.reduce((a,b)=>a+b,0);out.push('home, scrolled top to bottom: '+Math.round(1000*d.length/s)+' fps, frames over 34 ms: '+d.filter(v=>v>34).length+' of '+d.length+', worst '+Math.round(Math.max(...d))+' ms, pace '+window.bgPace.lv)}
box.textContent=out.join('\n');window.__perf=out.join('\n')})();
