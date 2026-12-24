/* Short explanations of terms. The first time a term appears in a chapter it gets a quiet dotted line;
   a click, a tap, Enter or Space opens one simple explanation next to it.
   A new term is one more line in TERMS: [title, pattern, explanation, chapters it must not be marked in]. New chapters are covered by themselves. */
(()=>{'use strict';
const TERMS=[
 ['מקדם הספק (cosφ)','מקדם ה?הספק|cosφ','החלק מההספק הכולל שבאמת הופך לעבודה או לחום. ככל שהוא קרוב יותר ל־1, צריך פחות זרם לאותה עבודה.'],
 ['kVA, קילו־וולט־אמפר','קו״א|kVA(?!r)','יחידה להספק הכולל שהשנאי והכבלים צריכים לשאת. קילו־וואט (kW) מודד רק את החלק שעושה עבודה.'],
 ['הספק היגבי (kVAr)','ההספק הפעיל וההיגבי|kVAr','הספק שנע הלוך ושוב בין הרשת לבין מנועים ושנאים. הוא בונה את השדה המגנטי שלהם, אבל לא עושה עבודה בעצמו.'],
 ['לוקס','לוקס','מידה לכמות האור שמגיעה למשטח. לוקס אחד הוא לומן אחד של אור על מטר רבוע.'],
 ['תלת־מופעי','תלת־מופעי(?:ת|ים)?','הזנה בשלושה מוליכים, שהמתחים שלהם מגיעים לשיא בזה אחר זה. היא מתאימה לצרכנים גדולים, ושקע ביתי רגיל מקבל רק מופע אחד.'],
 ['בו־זמניות','מקדמי? בו־זמניות|הבו־זמניות','מקדם שמביא בחשבון שלא כל המכשירים עובדים יחד. כשהוא 1, מחשבים כאילו כולם עובדים באותו זמן.'],
 ['שנאי','שנאי','מכשיר שמשנה את גובה המתח בעזרת שדה מגנטי. כאן הוא מוריד 22,000 וולט ל־400 וולט.'],
 ['סוללת קבלים','סוללת ה?קבלים','קבלים שמספקים את ההספק ההיגבי קרוב לצרכנים. כך פחות זרם מגיע מהרשת ומקדם ההספק עולה.'],
 ['קצר','זרם הקצר|קצר בין|בקצר','חיבור לא רצוי בין מוליכים, כמעט בלי התנגדות. הזרם קופץ בבת אחת לערך גבוה מאוד, ולכן חייבים לנתק מיד.',['lighting']],
 ['עומס יתר','עומס יתר','זרם גבוה ממה שהכבל מתוכנן לשאת, במעגל תקין. הכבל מתחמם בהדרגה, וההגנה מנתקת לפני שהוא ניזוק.'],
 ['כושר ניתוק','כושר ה?ניתוק','זרם הקצר הגדול ביותר שהמפסק מסוגל לנתק בבטחה.'],
 ['מפל מתח','מפל ה?מתח','המתח שהולך לאיבוד לאורך הכבל, בדרך אל הצרכן. בפרויקט הגבול הוא 3%.'],
 ['מגען','מגענים|מגען','מתג חשמלי שמופעל מרחוק. פקודה קטנה מהבקר סוגרת אותו, והוא מחבר זרם גדול, למשל למנוע.'],
 ['דיאגרמת סולם','דיאגרמת ה?סולם','דרך לכתוב תוכנית לבקר בצורה של סולם. כל שלב קובע אילו תנאים צריכים להתקיים כדי שפעולה תתחיל.']
];
const RX=TERMS.map(t=>new RegExp('(^|[^א-ת״־A-Za-z])([והבלמשכ]{0,3}(?:'+t[1]+'))(?![א-ת״A-Za-z])'));
const SKIP='a,button,label,summary,h1,h2,h3,h4,table,math,svg,.katex,[role=button],[role=status],[aria-live],[aria-hidden=true],[contenteditable],dialog,.toc,.pager,.m3k,.jr';

/* ---------- marks ---------- */
function markView(v){
 const chap=v.id.slice(2),done=new Set(TERMS.flatMap((t,i)=>t[3]?.includes(chap)?[i]:[]));
 const all=[...v.querySelectorAll('p,li,figcaption')],rank=p=>p.closest('details:not([open])')?2:p.closest('figcaption')?1:0;
 for(const p of [0,1,2].flatMap(k=>all.filter(p=>rank(p)===k))){ // body text first, then captions, and folded text only for terms that are nowhere else
  if(done.size===TERMS.length)return;if(p.id||p.closest(SKIP)||p.querySelector('p,li'))continue;
  const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode()){const e=w.currentNode.parentElement;if(e===p||(!e.id&&!e.closest(SKIP)))nodes.push(w.currentNode)}
  for(let n of nodes)for(;;){ // the earliest new term in what is left of this text
   let at=null;RX.forEach((r,i)=>{if(done.has(i))return;const m=r.exec(n.data),x=m&&m.index+m[1].length;if(m&&(!at||x<at.x))at={i,x,n:m[2].length}});if(!at)break;
   done.add(at.i);const word=n.splitText(at.x);n=word.splitText(at.n);
   const s=document.createElement('span');s.className='tm';s.tabIndex=0;s.dataset.t=at.i;s.setAttribute('role','button');s.setAttribute('aria-expanded','false');s.title='מה זה?';word.before(s);s.append(word)}}}
document.querySelectorAll('.view').forEach(v=>{if(v.id!=='v-book')markView(v)});

/* ---------- explanation ---------- */
const box=document.createElement('div');box.className='tm-b';box.id='tmb';box.hidden=true;box.setAttribute('role','status');box.innerHTML='<b></b><p></p>';document.body.append(box);
let cur=null;
function place(){const r=cur.getBoundingClientRect(),end=cur.getClientRects()[0].right,W=document.documentElement.clientWidth,w=box.offsetWidth,h=box.offsetHeight;
 const x=Math.max(16,Math.min(W-w-16,end-w+14)),top=document.querySelector('.top')?.getBoundingClientRect().bottom||0,up=r.bottom+h+22>innerHeight&&r.top-h-12>top;
 box.style.left=x+scrollX+'px';box.style.top=(up?r.top-h-10:r.bottom+10)+scrollY+'px'}
function close(){if(!cur)return;cur.setAttribute('aria-expanded','false');cur=null;box.hidden=true}
function open(s){const t=TERMS[s.dataset.t];close();cur=s;s.setAttribute('aria-expanded','true');box.hidden=false;box.firstChild.textContent=t[0];box.lastChild.textContent=t[2];place()}
const tap=s=>s===cur?close():open(s);
document.addEventListener('click',e=>{const s=e.target.closest?.('.tm');if(s){e.stopPropagation();tap(s)}else if(!box.contains(e.target))close()},true);
document.addEventListener('keydown',e=>{const s=e.target.closest?.('.tm');
 if(s&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();if(!e.repeat)tap(s)}
 else if(cur&&e.key==='Escape'){e.stopPropagation();close()}},true);
document.addEventListener('focusin',e=>{if(cur&&e.target!==cur&&!box.contains(e.target))close()});
addEventListener('hashchange',close);let W=innerWidth;addEventListener('resize',()=>{if(innerWidth!==W){W=innerWidth;close()}});
window.siteTerms=TERMS})();
