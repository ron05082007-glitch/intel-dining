/* Landing page background: one line of current follows the scroll - transformer, main board, dining hall,
   chapter cards, and a wall socket at the end. No libraries, decorative (aria-hidden).
   Nothing is redrawn while the page scrolls or while the current runs: every part is drawn once into a small
   element, and the browser moves the sparks itself (transform/opacity animations), so they keep running
   during scrolling on phones too. Script runs only while the line is still growing to a new place. */
(()=>{
const home=document.getElementById('v-home'),band=home.querySelector(':scope>.band:not(.gridbg)'),wrap=band.querySelector('.wrap');
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const C={r:'255,82,102',s:'255,194,71',t:'60,200,255',g:'57,230,160',w:'225,242,255',b:'70,130,255'},PH=['r','s','t'];
const root=document.createElement('div');root.id='homeFx';root.setAttribute('aria-hidden','true');root.hidden=true;band.prepend(root);
const spr={};for(const k in C){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.16,`rgba(${C[k]},.9)`);q.addColorStop(.45,`rgba(${C[k]},.24)`);q.addColorStop(1,`rgba(${C[k]},0)`);g.fillStyle=q;g.fillRect(0,0,64,64);spr[k]=c}
let x=null,T=0,mob=false,W=0,VH=0,D=1,O=1,WK=0;
const dot=(k,px,py,r,a)=>{if(a<=.01)return;x.globalAlpha=Math.min(1,a);x.drawImage(spr[k],px-r,py-r,r*2,r*2);x.globalAlpha=1};
const st=(p,c,a,w,glow)=>{if(a<=.004)return;if(glow){x.strokeStyle=`rgba(${c},${a*.16})`;x.lineWidth=w*glow;x.stroke(p)}x.strokeStyle=`rgba(${c},${a})`;x.lineWidth=w;x.stroke(p)};

/* ================= A: the line ================= */
let PRE,PA=[],BOX=[],HB=0,TX,BO,HA,SO;
function off(pts,k){// parallel copy of an axis-aligned polyline
 const n=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;n.push([-(b[1]-a[1])/l,(b[0]-a[0])/l])}
 return pts.map((p,i)=>{const a=n[Math.max(0,i-1)],b=n[Math.min(n.length-1,i)],d=1+a[0]*b[0]+a[1]*b[1];return[p[0]+k*(a[0]+b[0])/d,p[1]+k*(a[1]+b[1])/d]})}
function mk(pts,col,from,gap){const P={pts,from,col,on:0,wires:[-1,0,1].map(k=>off(pts,k*gap))};P.L=[0];for(let i=1;i<pts.length;i++)P.L.push(P.L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));P.len=P.L[P.L.length-1];return P}
function layout(){// layout boxes, not painted ones: the page's reveal animation moves elements while they fade in
 const R=e=>{const w=e.offsetWidth,h=e.offsetHeight;let X=0,y=0,o=e;while(o&&o!==band){X+=o.offsetLeft;y+=o.offsetTop;o=o.offsetParent}return{x:X,y,w,h,b:y+h}},q=s=>R(home.querySelector(s));
 W=band.offsetWidth;HB=band.offsetHeight;mob=W<760;VH=innerHeight;const sts=q('.stats'),hc=q('#home-control'),lb=q('#hLd'),d3=q('#hD3'),ld={...lb,x:d3.x,w:d3.w},cta=q('#home-control>.cta'),ron=q('.ron-profile'),ph=q('#photos'),h2=[...wrap.children].filter(e=>e.tagName==='H2').map(R),cel=[...home.querySelectorAll('#cards .card')],cards=cel.map(R);
 const g=mob?3:5,xl=ld.x-(mob?7:Math.min(30,ld.x*.55)),xr=ld.x+ld.w+(mob?7:Math.min(30,ld.x*.55));
 const k=mob?.62:1;TX={x:ld.x+(mob?58:Math.min(250,W*.17)),y:mix(hc.y,ld.y,mob?.42:.5),s:k*Math.min(1,(ld.y-hc.y)/150)};BO={x:ld.x+(mob?70:ld.w*.33),y:cta.y+cta.h/2,s:k};
 {const p=q('#home-control>p');TX.lab=p.x-(TX.x+76*TX.s)>112;BO.lab=cta.x-(BO.x+74*BO.s)>100}
 const ab=h2[0],tx=R([...wrap.children].find(e=>e.tagName==='H2').nextElementSibling),room=tx.x-ld.x;HA=mob||room<200?{x:ld.x+ld.w*.5,y:mix(ab.y,ph.y,.62),w:Math.min(230,ld.w*.42),dim:.55}:{x:ld.x+room/2-6,y:mix(ab.y,ph.y,.6),w:Math.min(230,room/2-34)};
 const yg=ron.y-(mob?12:16),rows=[];cards.forEach(c=>{const r=rows.find(e=>Math.abs(e.y-c.y)<9);r?r.b=Math.max(r.b,c.b):rows.push({y:c.y,b:c.b})});
 PA=[];const add=(p,c,f)=>PA.push(mk(p,c,f,g))&&PA.length-1;
 const a0=add([[xl,0],[xl,TX.y],[TX.x-52*TX.s,TX.y]],'hv',-1);
 const a1=add([[TX.x,TX.y+44*TX.s],[TX.x,TX.y+64*TX.s],[xl,TX.y+64*TX.s],[xl,BO.y],[BO.x-62*BO.s,BO.y]],'lv',a0);
 const a2=add([[BO.x-20,BO.y+20*BO.s],[BO.x-20,yg],[xl,yg],[xl,HA.y],[HA.x-HA.w,HA.y]],'lv',a1);
 const a3=add([[BO.x+20,BO.y+20*BO.s],[BO.x+20,yg],[xr,yg],[xr,rows.length?rows[0].y-14:HB]],'lv',a1);
 const last=rows[rows.length-1];if(last){const inRow=cards.filter(c=>Math.abs(c.y-last.y)<9),free=Math.min(...inRow.map(c=>c.x))-ld.x,h=last.b-last.y;
  // the line ends in a socket: in the empty place beside the last cards, or under them
  SO=free>150?{x:ld.x+free/2-6,y:last.y+h/2,R:Math.min(46,h*.32)}:{x:W/2,y:last.b+(HB-last.b)/2,R:Math.min(24,(HB-last.b)/2-3)};
  const side=free>150,yb=side?last.b+14:SO.y;SO.p=add(side?[[HA.x-HA.w,HA.y+12],[xl,HA.y+12],[xl,SO.y],[SO.x-SO.R*1.25,SO.y]]:[[HA.x-HA.w,HA.y+12],[xl,HA.y+12],[xl,yb],[SO.x-SO.R*1.25,yb]],'lv',a2);
  add(side?[[xr,rows[0].y-14],[xr,yb],[SO.x,yb],[SO.x,SO.y+SO.R*1.25]]:[[xr,rows[0].y-14],[xr,yb],[SO.x+SO.R*1.25,yb]],'lv',a3);
  rows.forEach((r,i)=>{if(!mob)add([[xr,r.y-9],[i===rows.length-1&&free>150?ld.x+free+4:xl,r.y-9]],'lv',a3)})}
 BOX=[[sts,16,a0],[lb,16,a1],[d3,16,a1],[ron,24,a2],...cards.map(c=>[c,16,a3])].map(([r,rad,p],i)=>{const card=i>3,ty=r.y+Math.min(40,r.h/2);return{r,rad,p,on:0,el:cel[i-4],tap:card&&!mob?[r.x+r.w/2,r.y-9,r.x+r.w/2,r.y]:card||i===3&&0?[xr,ty,r.x+r.w,ty]:[xl,ty,r.x,ty]}});
 PA.forEach(P=>{P.pts=P.pts.map(p=>p.map(Math.round));Object.assign(P,mk(P.pts,P.col,P.from,g))});D=Math.min(devicePixelRatio||1,2);O=mob?.66:.8;PRE();build()}
const vTop=()=>-band.getBoundingClientRect().top;
const at=(P,w,s)=>{let i=1;while(i<P.L.length-1&&P.L[i]<s)i++;const k=clamp((s-P.L[i-1])/(P.L[i]-P.L[i-1]||1));return[mix(w[i-1][0],w[i][0],k),mix(w[i-1][1],w[i][1],k),i]};
function trace(w){const p=new Path2D(),r=mob?6:12;p.moveTo(...w[0]);for(let i=1;i<w.length-1;i++){const a=w[i-1],b=w[i],c=w[i+1],l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),q=Math.min(r,l1/2,l2/2);p.lineTo(b[0]-(b[0]-a[0])/l1*q,b[1]-(b[1]-a[1])/l1*q);p.lineTo(b[0]+(c[0]-b[0])/l2*q,b[1]+(c[1]-b[1])/l2*q)}p.lineTo(...w[w.length-1]);return p}

/* ---------- the elements ---------- */
const add=(tag,css,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.style.cssText=css;root.appendChild(e);return e};
const pen=(c,X,Y)=>{x=c.getContext('2d');x.setTransform(D,0,0,D,0,0);x.translate(-X,-Y);x.lineCap=x.lineJoin='round';x.globalCompositeOperation='lighter'};
function sprite(a,b,c,d,draw,op=O){a=Math.floor(a);b=Math.floor(b);const w=Math.ceil(c)-a,h=Math.ceil(d)-b,e=add('canvas',`left:${a}px;top:${b}px;width:${w}px;height:${h}px;opacity:${op}`);e.width=w*D;e.height=h*D;e.again=()=>{pen(e,a,b);x.clearRect(a,b,w,h);draw()};e.again();return e}
const tile=(w,h,X,Y,draw)=>{const c=document.createElement('canvas');c.width=Math.round(w*D);c.height=Math.round(h*D);pen(c,X,Y);draw();return`url(${c.toDataURL()}) 0 0/${w}px ${h}px`};
const move=(e,kf,ms,t0=0)=>{const a=e.animate(kf,{duration:ms,iterations:Infinity});a.startTime=t0;ANI.push([a,t0]);return a};
let ANI=[];
const G0=()=>mob?230:300;
function sheath(P){const g=mob?3:5,t=P.body||(P.body=trace(P.pts));x.globalCompositeOperation='source-over';x.strokeStyle='rgba(74,116,178,.5)';x.lineWidth=g*2+(mob?6:10);x.stroke(t);x.strokeStyle='#070f1c';x.lineWidth=g*2+(mob?4.4:7.6);x.stroke(t);x.globalCompositeOperation='lighter';wires(P,0)}
function wires(P,on){P.wires.forEach((w,j)=>{const c=P.col==='hv'?'s':PH[j],t=P.tr?.[j]||((P.tr=P.tr||[])[j]=trace(w));on?st(t,C[c],.86,mob?1.2:1.7,mob?3:4):st(t,C.b,.3,1)})}
function build(){root.textContent='';ANI=[];const g=mob?3:5,c=(mob?6:12)+g+2,hw=g+(mob?4:6),G=G0(),lit=[],spark=[];
 // panels lit from behind: the same four strokes as rings of a box shadow
 BOX.forEach(b=>{const r=b.r,sh=[[17,.045],[10,.07],[4.5,.12],[.7,.6]].map(([w,o])=>`0 0 0 ${w}px rgba(${C.s},${o}),inset 0 0 0 ${w}px rgba(${C.s},${o})`).join();b.fx=add('div',`left:${r.x-1}px;top:${r.y-1}px;width:${r.w+2}px;height:${r.h+2}px;border-radius:${b.rad+1}px;box-shadow:${sh};opacity:0`)});
 PA.forEach(P=>{const n=P.pts.length,at0=[];P.seg=[];P.cor=[];
  // corners (close ones share one picture), straight parts between them
  for(let i=1;i<n-1;i++){const p=P.pts[i],q=at0[at0.length-1];if(q&&P.L[i]-P.L[q.j]<c*2+4){q.j=i;q.b=[Math.min(q.b[0],p[0]-c),Math.min(q.b[1],p[1]-c),Math.max(q.b[2],p[0]+c),Math.max(q.b[3],p[1]+c)]}else at0.push({i,j:i,b:[p[0]-c,p[1]-c,p[0]+c,p[1]+c]})}
  at0.forEach(q=>{sprite(...q.b,()=>sheath(P));lit.push(()=>P.cor.push([P.L[q.i],sprite(...q.b,()=>wires(P,1),0)]))});
  for(let i=1;i<n;i++){const a=P.pts[i-1],b=P.pts[i],V=a[0]===b[0],k=V?1:0,len=P.L[i]-P.L[i-1],dir=Math.sign(b[k]-a[k])||1,s0=i>1?c:0,s1=i<n-1?c:0,l=len-s0-s1,mid=a[1-k];
   // where this straight part lies on the page, from u0 to u1 along the way of the current
   const css=(u0,u1,h)=>{const p=a[k]+dir*u0,q=a[k]+dir*u1,m=Math.min(p,q),L=Math.abs(q-p);return V?`left:${mid-h}px;width:${h*2}px;top:${m}px;height:${L}px;`:`top:${mid-h}px;height:${h*2}px;left:${m}px;width:${L}px;`};
   if(l>0){const cut=on=>{const p=a[k]+dir*(s0+Math.min(l/2,2)),X=V?mid-hw:p,Y=V?p:mid-hw,far=1e3;return tile(V?hw*2:4,V?4:hw*2,X,Y,()=>{const line=o=>{const t=new Path2D();V?(t.moveTo(mid+o,p-far),t.lineTo(mid+o,p+far)):(t.moveTo(p-far,mid+o),t.lineTo(p+far,mid+o));return t};
      const w=P.wires.map(q=>q[i][1-k]-mid);if(on)w.forEach((o,j)=>st(line(o),C[P.col==='hv'?'s':PH[j]],.86,mob?1.2:1.7,mob?3:4));else{x.globalCompositeOperation='source-over';for(const[q,z]of[['rgba(74,116,178,.5)',mob?6:10],['#070f1c',mob?4.4:7.6]]){x.strokeStyle=q;x.lineWidth=g*2+z;x.stroke(line(0))}x.globalCompositeOperation='lighter';w.forEach(o=>st(line(o),C.b,.3,1))}})};
    add('div',css(s0,len-s1,hw)+`background:${cut(0)};opacity:${O}`);
    lit.push(()=>{const e=add('div',css(s0,len-s1,hw)+`background:${cut(1)};opacity:${O};transform-origin:${V?(dir>0?'top':'bottom'):dir>0?'left':'right'};transform:scale${V?'Y':'X'}(0)`);P.seg.push({e,V,a:P.L[i-1]+s0,l})})}
   // clamps
   if(V&&len>=150){const m=Math.floor(len/(mob?240:190)),w=g*2+(mob?9:15);for(let q=1;q<=m;q++)add('div',`left:${mid-w/2}px;top:${mix(a[1],b[1],q/(m+1))-2.5}px;width:${w}px;height:5px;border-radius:2px;background:#22344f;opacity:${O}`)}
   // the sparks of this part: one repeating picture that slides by one period, for ever
   if(!RM)spark.push(()=>{const R=mob?7:10,h=g+R,e=add('div',css(0,0,h),'sp'),i2=document.createElement('i'),lo=-P.L[i-1],ps=P.wires.map(q=>q[i][1-k]-mid);
    const bg=tile(V?h*2:G,V?G:h*2,0,0,()=>ps.forEach((o,j)=>{const cl=P.col==='hv'?'s':PH[j],u=(((lo+j*G/3)%G)+G)%G,put=(d,r,al)=>{for(const z of[-G,0,G]){let v=u-d+z;if(dir<0)v=G-v;V?dot(cl,h+o,v,r,al):dot(cl,v,h+o,r,al)}};for(let q=3;q>0;q--)put(q*7,(mob?5:7)-q,.5-q*.12);put(0,mob?6.5:10,1)}));
    // the picture starts one period before the part and is anchored to where the current enters it
    const L=Math.ceil(len/G+1)*G,side=V?(dir>0?'top':'bottom'):dir>0?'left':'right';i2.style.cssText=`${side}:${-G}px;${V?'left:0;width:100%;height':'top:0;height:100%;width'}:${L}px;background:${bg};opacity:${O}`;
    e.appendChild(i2);move(i2,{transform:['none',`translate${V?'Y':'X'}(${dir*G}px)`]},G/(P.col==='hv'?170:130)*1e3);P.sp=P.sp||[];P.sp.push({e,V,a:P.L[i-1],l:len,o:a[k],dir,was:0})})}
  });
 // taps to the panels
 BOX.forEach(b=>{const t=b.tap,q=[Math.min(t[0],t[2])-12,Math.min(t[1],t[3])-12,Math.max(t[0],t[2])+12,Math.max(t[1],t[3])+12],p=new Path2D();p.moveTo(t[0],t[1]);p.lineTo(t[2],t[3]);sprite(...q,()=>{st(p,C.b,.5,1.4);dot('s',t[0],t[1],mob?5:7,.25)});lit.push(()=>b.ft=sprite(...q,()=>{st(p,C.s,1,1.8,5);dot('s',t[2],t[3],mob?7:11,1);dot('s',t[0],t[1],mob?5:7,.7)},0))});
 lit.forEach(f=>f());
 DEV.forEach(([get,dep,box,draw])=>{const o=get();if(o)o.cv=sprite(...box(o),()=>draw(o.on||0))});
 spark.forEach(f=>f());
 if(!RM){const s=TX.s,q=(X,Y)=>`translate(${X*s}px,${Y*s}px)`;TX.fx=[];
  for(let k=0;k<3;k++){const e=sprite(TX.x+(-50+k*32)*s,TX.y-34*s,TX.x+(-14+k*32)*s,TX.y+34*s,()=>{x.translate(TX.x,TX.y);x.scale(s,s);winding(k,.5)},0);e.style.visibility='hidden';TX.fx.push([e,0]);move(e,{opacity:Array.from({length:13},(_,i)=>O*sin(i/12*Math.PI))},Math.PI/2.2*1e3,-k*2.09/2.2*1e3)}
  const r=6*s,bg=tile(r*2,r*2,-r,-r,()=>dot('g',0,0,r,.8));
  for(let i=0;i<10;i++){const e=add('div',`left:${TX.x-r}px;top:${TX.y-r}px;width:${r*2}px;height:${r*2}px;background:${bg};opacity:0`);TX.fx.push([e,O]);move(e,{transform:[q(-42,-33),q(42,-33),q(45,-33),q(45,33),q(42,33),q(-42,33),q(-45,33),q(-45,-33),q(-42,-33)],offset:[0,.249,.25,.499,.5,.749,.75,.999,1]},1e4,-i*1e3)}
  if(SO){const R=SO.R*1.5;SO.fx=add('div',`left:${SO.x-R}px;top:${SO.y-R}px;width:${R*2}px;height:${R*2}px;border-radius:50%;border:1.2px solid rgba(${C.g},1);opacity:0`)}}
 PA.forEach(P=>{const r=mob?16:26;P.hd=add('div',`left:${-r}px;top:${-r}px;width:${r*2}px;height:${r*2}px;opacity:0;background:${tile(r*2,r*2,-r,-r,()=>dot('w',0,0,r,.9))}`)});
 BOX.forEach(b=>b.on>=1&&boxOn(b,true));paint(true)}
/* a panel lights up with a short flash and stays lit */
function boxOn(b,now){const f=k=>k*.62+.5*sin(Math.PI*k),end=O*.62;if(b.el)b.el.classList.add('lit');b.ft.style.opacity=O;b.fx.style.opacity=end;if(now||RM)return;b.fx.animate({opacity:Array.from({length:13},(_,i)=>O*f(i/12))},770);b.ft.animate({opacity:[0,O]},770)}
/* put the elements where the current has reached */
function paint(all){PA.forEach(P=>{if(!all&&P.was===P.on)return;P.was=P.on;const live=P.on>0&&P.on<P.len;
  P.seg.forEach(q=>{const k=clamp((P.on-q.a)/q.l);if(q.k===k)return;q.k=k;q.e.style.willChange=k>0&&k<1?'transform':'';q.e.style.transform=k>=1?'none':`scale${q.V?'Y':'X'}(${k})`});
  P.cor.forEach(q=>{const o=P.on>=q[0]?O:0;if(q[2]!==o){q[2]=o;q[1].style.opacity=o}});
  (P.sp||[]).forEach(q=>{const l=Math.round(clamp(P.on-q.a,0,q.l)+(P.on>q.a?4:0));if(q.was===l)return;q.was=l;const s=q.e.style;if(q.V){s.height=l+'px';if(q.dir<0)s.top=q.o-l+'px'}else{s.width=l+'px';if(q.dir<0)s.left=q.o-l+'px'}});
  if(live&&!RM){const e=at(P,P.pts,P.on);P.hd.style.transform=`translate(${e[0]}px,${e[1]}px)`}P.hd.style.opacity=live&&!RM?O:0});
 if(all)DEV.forEach(([get])=>{const o=get();o&&o.on>=1&&devOn(o)})}
function devOn(o){if(o===TX&&o.fx)o.fx.forEach(([e,v],i)=>{if(i>2)e.style.opacity=v;else e.style.visibility='visible'});if(o===SO&&o.fx&&!o.ring){o.ring=1;move(o.fx,{transform:['scale(1)','scale(1.733)'],opacity:[.4*O,0]},2222)}}
/* the current grows towards the lower part of the screen; returns true while something still moves */
function step(dt){const vt=vTop(),head=vt+VH>=HB-8?1e9:vt+VH*.86;let busy=false;
 PA.forEach(P=>{if(P.from>=0&&PA[P.from].on<PA[P.from].len)return;if(P.on>=P.len)return;let s=P.on;const sp=Math.max(900,(head-at(P,P.pts,s)[1])*3.2)*dt,e=Math.min(P.len,s+sp);while(s<e){const n=Math.min(e,s+12);if(at(P,P.pts,n)[1]>head)break;s=n}if(s>P.on)busy=true;P.on=s});
 BOX.forEach(b=>{if(b.on)return;const lit=PA[b.p],y=b.r.y+Math.min(40,b.r.h/2);if((lit.on>=lit.len||(lit.on>0&&at(lit,lit.pts,lit.on)[1]>=y))&&head>y){b.on=1;boxOn(b)}});
 DEV.forEach(([get,dep])=>{const o=get();if(!o||o.on>=1)return;const P=PA[dep(o)];if(P&&P.on>=P.len){o.on=clamp((o.on||0)+dt*1.4);o.cv.again();busy=true;if(o.on>=1)devOn(o)}});
 paint();return busy}
const DEV=[[()=>TX,()=>0,o=>[o.x-125*o.s,o.y-105*o.s,o.x+126*o.s+(o.lab?170:0),o.y+105*o.s],o=>trafo(o)],[()=>BO,()=>1,o=>[o.x-125*o.s,o.y-75*o.s,o.x+126*o.s+(o.lab?120:0),o.y+65*o.s],o=>board(o)],[()=>HA,()=>2,o=>[Math.max(0,o.x-o.w*1.52),o.y-o.w*.82,Math.min(W,o.x+o.w*1.52),o.y+o.w*.5],o=>hall(o)],[()=>SO,o=>o.p,o=>[o.x-o.R*3.1,o.y-o.R*3.1,o.x+o.R*3.1,o.y+o.R*3.1],o=>sock(o)]];
const label=(t,px,py,a,al='center')=>{if(mob||a<=0)return;x.font='600 13px "Chakra Petch",Heebo,sans-serif';x.textAlign=al;x.direction=/[֐-׿]/.test(t)?'rtl':'ltr';x.textBaseline='middle';x.fillStyle=`rgba(${C.w},${a})`;x.fillText(t,px,py)};
function winding(k,a,o=1){const X=-32+k*32,c=C[PH[k]],g=x.createLinearGradient(X-14,0,X+14,0);g.addColorStop(0,`rgba(${c},.03)`);g.addColorStop(.35,`rgba(${c},${.34*a})`);g.addColorStop(1,`rgba(${c},.03)`);x.fillStyle=g;x.fillRect(X-14,-27,28,54);
  const p=new Path2D();for(let i=0;i<11;i++){const y=-25+i*5;p.moveTo(X-14,y);p.quadraticCurveTo(X,y+6,X+14,y)}st(p,c,.28+.6*a,1.1,o?3:0);const q=new Path2D();q.ellipse(X,-27,14,3.4,0,0,TAU);st(q,c,.4+.5*a,1.1)}
function trafo(o){const s=TX.s;x.save();x.translate(TX.x,TX.y);x.scale(s,s);
 if(o>0){x.globalAlpha=.32*o;x.drawImage(spr.s,-120,-100,240,200);x.globalAlpha=1}
 // enclosure with a little depth
 const e=new Path2D();e.rect(-52,-44,104,88);e.moveTo(-52,-44);e.lineTo(-44,-52);e.lineTo(60,-52);e.lineTo(52,-44);e.moveTo(60,-52);e.lineTo(60,36);e.lineTo(52,44);st(e,C.t,.4+.4*o,1.2,o?3:0);
 const c0=new Path2D();c0.rect(-46,-38,92,10);c0.rect(-46,28,92,10);st(c0,C.b,.5+.2*o,1);x.fillStyle=`rgba(${C.b},${.1+.1*o})`;x.fill(c0);
 for(let k=0;k<3;k++)winding(k,.25+.375*o,o);
 // high-voltage insulators on the incoming side, low-voltage bars below
 for(const y of [-6,0,6]){const p=new Path2D();p.moveTo(-60,y);p.lineTo(-52,y);st(p,C.s,.5+.5*o,1.4);dot('s',-52,y,5,.3+.6*o)}for(let k=0;k<3;k++){const p=new Path2D();p.moveTo(-32+k*32,38);p.lineTo(-32+k*32,48);p.lineTo((k-1)*5,56);p.lineTo((k-1)*5,64);st(p,C[PH[k]],.3+.65*o,1.5,o?4:0)}
 x.restore();if(TX.lab)label('22 kV → 400 V',TX.x+76*s,TX.y-6,.3+.6*o,'left')}
function board(o){const s=BO.s;x.save();x.translate(BO.x,BO.y);x.scale(s,s);if(o>0){x.globalAlpha=.26*o;x.drawImage(spr.s,-120,-70,240,130);x.globalAlpha=1}
 const f=new Path2D();f.roundRect(-64,-36,128,57,5);x.fillStyle=`rgba(${C.b},.07)`;x.fill(f);st(f,o>.5?C.s:C.b,.5+.45*o,1.5,o?4:0);const f2=new Path2D();f2.roundRect(-59,-31,118,47,3);st(f2,C.b,.4,1);
 PH.forEach((c,i)=>{const p=new Path2D();p.moveTo(-54,-26+i*3.4);p.lineTo(54,-26+i*3.4);st(p,C[c],.25+.65*o,1.5,o?3:0)});
 for(let i=0;i<8;i++){const X=-49+i*14,on=ss(i/10,i/10+.2,o),p=new Path2D();p.roundRect(X-5,-13,10,25,1.5);x.fillStyle=`rgba(${C.w},${.05+.07*on})`;x.fill(p);st(p,on>.5?C.g:C.b,.45+.45*on,1);const q=new Path2D();q.moveTo(X-2.5,mix(5,-5,on));q.lineTo(X+2.5,mix(5,-5,on));st(q,on>.5?C.g:C.r,.95,3.6);const w=new Path2D();w.moveTo(X,-16);w.lineTo(X,-13);st(w,C.s,.3+.6*on,1);if(on>.1)dot('g',X,16.5,4,on)}x.restore();if(BO.lab)label('לוח ראשי C',BO.x+(74)*s,BO.y-8,.3+.6*o,'left')}
function hall(o){const w=HA.w,h=w*.42,y0=HA.y+6,x0=HA.x-w,dim=HA.dim||1,n=9,cw=w*2/n,k=w/200;
 if(o>0){x.globalAlpha=.42*o*dim;x.drawImage(spr.s,HA.x-w*1.5,y0-h*1.9,w*3,h*3);x.globalAlpha=1}
 // ground light in front of the windows
 if(o>0)for(let i=0;i<n;i++){const X=x0+i*cw+cw*.5,g=x.createLinearGradient(0,y0,0,y0+h*.5);g.addColorStop(0,`rgba(255,206,130,${.2*o*dim})`);g.addColorStop(1,'rgba(255,206,130,0)');x.fillStyle=g;x.beginPath();x.moveTo(X-cw*.3,y0);x.lineTo(X+cw*.3,y0);x.lineTo(HA.x+(X-HA.x)*1.16+cw*.5,y0+h*.5);x.lineTo(HA.x+(X-HA.x)*1.16-cw*.5,y0+h*.5);x.fill()}
 const p=new Path2D();p.rect(x0,y0-h,w*2,h);p.rect(x0-9*k,y0-h-9*k,w*2+18*k,9*k);p.moveTo(x0+w*.3,y0-h-9*k);p.lineTo(x0+w*.3,y0-h-20*k);p.lineTo(x0+w*.62,y0-h-20*k);p.lineTo(x0+w*.62,y0-h-9*k);st(p,C.t,.45+.45*o,1.4,o?4:0);
 const sl=new Path2D();for(let i=1;i<4;i++){sl.moveTo(x0,y0-h*.5-(i-2)*2.4*k);sl.lineTo(x0+w*2,y0-h*.5-(i-2)*2.4*k)}st(sl,C.t,.1+.14*o,.8);
 for(let r=0;r<2;r++)for(let i=0;i<n;i++){if(r&&i===4)continue;const on=ss(0,.12,o*1.25-Math.hypot(i-4,1-r)*.16),X=x0+i*cw+cw*.13,Y=y0-h+h*(.12+r*.45),ww=cw*.74,wh=h*.32,g=x.createLinearGradient(0,Y,0,Y+wh),a=dim*(.62+.05*sin(i*2+r))*on;g.addColorStop(0,`rgba(255,232,178,${.05+a})`);g.addColorStop(1,`rgba(255,186,96,${.04+a*.62})`);x.fillStyle=g;x.fillRect(X,Y,ww,wh);
  const m=new Path2D();m.rect(X,Y,ww,wh);m.moveTo(X+ww/2,Y);m.lineTo(X+ww/2,Y+wh);st(m,C.t,.2+.2*o,.8);
  if(on>.05&&dim===1){x.globalCompositeOperation='source-over';x.fillStyle=`rgba(40,24,8,${.62*on})`;const b=Y+wh,q=X+ww*(.28+.44*((i+r)%2));x.fillRect(q-ww*.17,b-wh*.3,ww*.34,1.6);x.fillRect(q-.8,b-wh*.3,1.6,wh*.3);x.beginPath();x.arc(q-ww*.2,b-wh*.46,wh*.085,0,TAU);x.fill();x.fillRect(q-ww*.25,b-wh*.38,ww*.1,wh*.38);x.globalCompositeOperation='lighter';dot('s',X+ww*.5,Y+wh*.14,wh*.34,.8*on)}}
 // entrance
 x.fillStyle=`rgba(255,240,210,${dim*(.06+.8*o)})`;x.fillRect(HA.x-cw*.36,y0-h*.42,cw*.72,h*.42);const d=new Path2D();d.rect(HA.x-cw*.36,y0-h*.42,cw*.72,h*.42);d.moveTo(HA.x,y0-h*.42);d.lineTo(HA.x,y0);d.rect(HA.x-cw*.62,y0-h*.49,cw*1.24,h*.05);st(d,C.t,.5+.4*o,1.1,o?3:0);
 const g=new Path2D();g.moveTo(x0-22*k,y0);g.lineTo(HA.x+w+22*k,y0);st(g,C.t,.4+.3*o,1.2)}
function sock(o){const R=SO.R,X=SO.x,Y=SO.y;if(o>0){x.globalAlpha=.5*o;x.drawImage(spr.g,X-R*3,Y-R*3,R*6,R*6);x.globalAlpha=1}
 const p=new Path2D();p.roundRect(X-R*1.25,Y-R*1.25,R*2.5,R*2.5,R*.32);x.globalCompositeOperation='source-over';x.fillStyle='rgba(9,17,30,.95)';x.fill(p);x.globalCompositeOperation='lighter';st(p,o>.5?C.g:C.b,.5+.5*o,1.6,o?5:0);const c=new Path2D();c.arc(X,Y,R*.86,0,TAU);st(c,o>.5?C.g:C.b,.45+.45*o,1.3,o?4:0);
 for(const [a,b] of [[-.36,-.2],[.36,-.2],[0,.38]]){const h=new Path2D();h.arc(X+a*R,Y+b*R,R*.13,0,TAU);st(h,C.w,.45+.5*o,1.3);if(o>.3)dot('g',X+a*R,Y+b*R,R*.34,o)}}

/* ================= running ================= */
let raf=0,last=0,seen=false,scAt=-1e9,play=null;
const isHome=()=>home.classList.contains('on');
new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;run()},{rootMargin:'80px'}).observe(band);
// all sparks share one clock, so they meet at the corners also after a pause
function clock(on){if(on===play)return;play=on;ANI.forEach(([a,t0])=>{if(on){a.play();a.startTime=t0}else a.pause()})}
function loop(now){raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;if(document.getElementById('intro')||step(dt)||now-scAt<200)raf=requestAnimationFrame(loop)}
function wake(){if(raf||!seen||RM||document.hidden||!isHome()||!PA.length)return;last=performance.now();raf=requestAnimationFrame(loop)}
function run(){const h=isHome();root.hidden=!h;document.body.classList.toggle('hbg',h);if(!h||document.hidden){cancelAnimationFrame(raf);raf=0;clock(false);return}
 if(!PA.length||Math.abs(band.offsetHeight-HB)>2||band.offsetWidth!==W)size();clock(seen);if(!seen){cancelAnimationFrame(raf);raf=0;return}wake()}
function size(){const keep=PA.map(P=>P.on/P.len),kb=BOX.map(b=>b.on),k3=[TX,BO,HA,SO].map(o=>o&&o.on);SO=null;PRE=()=>{PA.forEach((P,i)=>P.on=RM?P.len:(keep[i]||0)*P.len);BOX.forEach((b,i)=>b.on=RM?1:kb[i]||0);[TX,BO,HA,SO].forEach((o,i)=>o&&(o.on=RM?1:k3[i]||0))};layout();play=null;clock(seen)}
addEventListener('scroll',()=>{scAt=performance.now();wake()},{passive:true});document.addEventListener('visibilitychange',run);addEventListener('resize',()=>{VH=innerHeight;wake()});
new MutationObserver(run).observe(home,{attributes:true,attributeFilter:['class']});
// rebuild after the layout changed, never in the middle of a scroll
let rz;const later=()=>{clearTimeout(rz);rz=setTimeout(()=>{if(performance.now()-scAt<250)later();else run()},150)};new ResizeObserver(later).observe(band);
window.homeBg={fast(n){for(let i=0;i<n*20;i++)step(.05)},get n(){return ANI.length}};
run();
})();
