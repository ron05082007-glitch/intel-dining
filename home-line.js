/* Landing page background: one line of current follows the scroll - transformer, main board, dining hall,
   chapter cards, and a wall socket at the end. Canvas 2D, no libraries, decorative (aria-hidden).
   It draws only while the lower part of the landing page is on screen, never over the films.
   Two layers, so it stays smooth on weak graphics: #homeLine holds the drawing and repaints only the small
   rectangles that changed; #homePulse on top holds just the moving sparks and is redrawn every frame. */
(()=>{
const home=document.getElementById('v-home'),band=home.querySelector(':scope>.band:not(.gridbg)'),wrap=band.querySelector('.wrap');
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,TOUCH=matchMedia('(pointer:coarse)').matches,TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const C={r:'255,82,102',s:'255,194,71',t:'60,200,255',g:'57,230,160',w:'225,242,255',b:'70,130,255'},PH=['r','s','t'];
const el=id=>{const c=document.createElement('canvas');c.id=id;c.setAttribute('aria-hidden','true');c.hidden=true;return c},ca=el('homeLine'),cp=el('homePulse');
band.prepend(ca,cp);
const spr={};for(const k in C){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.16,`rgba(${C[k]},.9)`);q.addColorStop(.45,`rgba(${C[k]},.24)`);q.addColorStop(1,`rgba(${C[k]},0)`);g.fillStyle=q;g.fillRect(0,0,64,64);spr[k]=c}
const xa=ca.getContext('2d'),xp=cp.getContext('2d');let x=xa,A=0,B=0,LX=0,RX=0,dirty=[],full=true,T=0,mob=false,W=0,VH=0,D=1;
const dot=(k,px,py,r,a)=>{if(a<=.01)return;x.globalAlpha=Math.min(1,a);x.drawImage(spr[k],px-r,py-r,r*2,r*2);x.globalAlpha=1};
const st=(p,c,a,w,glow)=>{if(a<=.004)return;if(glow){x.strokeStyle=`rgba(${c},${a*.16})`;x.lineWidth=w*glow;x.stroke(p)}x.strokeStyle=`rgba(${c},${a})`;x.lineWidth=w;x.stroke(p)};

/* ================= A: the line ================= */
let PA=[],BOX=[],HB=0,TX,BO,HA,SO,winTop=0,CH=0;
function off(pts,k){// parallel copy of an axis-aligned polyline
 const n=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;n.push([-(b[1]-a[1])/l,(b[0]-a[0])/l])}
 return pts.map((p,i)=>{const a=n[Math.max(0,i-1)],b=n[Math.min(n.length-1,i)],d=1+a[0]*b[0]+a[1]*b[1];return[p[0]+k*(a[0]+b[0])/d,p[1]+k*(a[1]+b[1])/d]})}
function mk(pts,col,from,gap){const P={pts,from,col,on:0,wires:[-1,0,1].map(k=>off(pts,k*gap))};P.L=[0];for(let i=1;i<pts.length;i++)P.L.push(P.L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));P.len=P.L[P.L.length-1];return P}
function layout(){// layout boxes, not painted ones: the page's reveal animation moves elements while they fade in
 const R=e=>{const w=e.offsetWidth,h=e.offsetHeight;let X=0,y=0,o=e;while(o&&o!==band){X+=o.offsetLeft;y+=o.offsetTop;o=o.offsetParent}return{x:X,y,w,h,b:y+h}},q=s=>R(home.querySelector(s));
 W=band.offsetWidth;HB=band.offsetHeight;mob=W<760;VH=innerHeight;const me=q('.me'),sts=q('.stats'),hc=q('#home-control'),ld=q('#hLd'),d3=q('#hD3'),cta=q('#home-control>.cta'),ron=q('.ron-profile'),ph=q('#photos'),h2=[...wrap.children].filter(e=>e.tagName==='H2').map(R),cel=[...home.querySelectorAll('#cards .card')],cards=cel.map(R);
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
 BOX=[[me,16,a0],[sts,16,a0],[ld,16,a1],[d3,16,a1],[ron,24,a2],...cards.map(c=>[c,16,a3])].map(([r,rad,p],i)=>{const card=i>4,ty=r.y+Math.min(40,r.h/2);return{r,rad,p,on:0,el:cel[i-5],tap:card&&!mob?[r.x+r.w/2,r.y-9,r.x+r.w/2,r.y]:card||i===4&&0?[xr,ty,r.x+r.w,ty]:[xl,ty,r.x,ty]}});
 D=Math.min(devicePixelRatio||1,1.5);CH=Math.ceil(Math.min(HB,VH*1.9));ca.width=Math.round(W*D);ca.height=Math.round(CH*D);ca.style.height=cp.style.height=CH+'px';cp.width=W;cp.height=CH;place(true)}
const vTop=()=>-band.getBoundingClientRect().top;
function place(force){const want=clamp(vTop()-(CH-VH)/2,0,Math.max(0,HB-CH));const v=vTop(),max=Math.max(0,HB-CH),m=VH*.12;if(force||(v<winTop+m&&winTop>0)||(v+VH>winTop+CH-m&&winTop<max)){winTop=Math.round(want);ca.style.top=cp.style.top=winTop+'px';full=true;return true}return false}
const at=(P,w,s)=>{let i=1;while(i<P.L.length-1&&P.L[i]<s)i++;const k=clamp((s-P.L[i-1])/(P.L[i]-P.L[i-1]||1));return[mix(w[i-1][0],w[i][0],k),mix(w[i-1][1],w[i][1],k),i]};
function trace(w){const p=new Path2D(),r=mob?6:12;p.moveTo(...w[0]);for(let i=1;i<w.length-1;i++){const a=w[i-1],b=w[i],c=w[i+1],l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),q=Math.min(r,l1/2,l2/2);p.lineTo(b[0]-(b[0]-a[0])/l1*q,b[1]-(b[1]-a[1])/l1*q);p.lineTo(b[0]+(c[0]-b[0])/l2*q,b[1]+(c[1]-b[1])/l2*q)}p.lineTo(...w[w.length-1]);return p}
function step(dt){const vt=vTop(),head=vt+VH>=HB-8?1e9:vt+VH*.86;PA.forEach((P,i)=>{if(P.from>=0&&PA[P.from].on<PA[P.from].len)return;if(P.on>=P.len)return;let s=P.on;const sp=Math.max(900,(head-at(P,P.pts,s)[1])*3.2)*dt,e=Math.min(P.len,s+sp);while(s<e){const n=Math.min(e,s+12);if(at(P,P.pts,n)[1]>head&&P.pts.length)break;s=n}if(s>P.on){const a=at(P,P.pts,P.on),b=at(P,P.pts,s),q=[a,b,...P.pts.slice(a[2],b[2])],X=q.map(e=>e[0]),Y=q.map(e=>e[1]);mark(Math.min(...X)-14,Math.min(...Y)-14,Math.max(...X)+14,Math.max(...Y)+14)}P.on=s});
 BOX.forEach(b=>{const lit=PA[b.p],y=b.r.y+Math.min(40,b.r.h/2),reached=lit.on>=lit.len||(lit.on>0&&at(lit,lit.pts,lit.on)[1]>=y);if(reached&&head>y&&b.on<1){b.on=clamp(b.on+dt*1.3);const t=b.tap;mark(Math.min(b.r.x,t[0])-19,Math.min(b.r.y,t[1])-19,b.r.x+b.r.w+19,b.r.b+19)}if(b.el&&b.on>.25)b.el.classList.add('lit')});
 DEV.forEach(([get,dep,box])=>{const o=get();if(!o)return;const P=PA[dep(o)],to=P&&P.on>=P.len?1:0,was=o.on||0;if(was!==to){o.on=clamp(was+(to?1:-1)*dt*1.4);mark(...box(o))}});
 // the windings of the transformer glow in turn
 if((wind+=dt)>1/20){wind=0;if(TX.on)mark(TX.x-50*TX.s,TX.y-34*TX.s,TX.x+50*TX.s,TX.y+34*TX.s)}}
const DEV=[[()=>TX,()=>0,o=>[o.x-125*o.s,o.y-105*o.s,o.x+126*o.s+170,o.y+105*o.s]],[()=>BO,()=>1,o=>[o.x-125*o.s,o.y-75*o.s,o.x+126*o.s+120,o.y+65*o.s]],[()=>HA,()=>2,o=>[o.x-o.w*1.52,o.y-o.w*.82,o.x+o.w*1.52,o.y+o.w*.5]],[()=>SO,o=>o.p,o=>[o.x-o.R*3.1,o.y-o.R*3.1,o.x+o.R*3.1,o.y+o.R*3.1]]];
let wind=0;
function mark(a,b,c,d){if(d>winTop&&b<winTop+CH)dirty.push([a,b,c,d])}
/* repaint the marked rectangles (or everything) of the still layer */
function line(){ca.width===0&&layout();if(full){full=false;dirty=[[0,winTop,W,winTop+CH]]}if(!dirty.length)return;const list=[];
 for(let r of dirty){for(let i=0;i<list.length;i++){const q=list[i];if(r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1]){r=[Math.min(r[0],q[0]),Math.min(r[1],q[1]),Math.max(r[2],q[2]),Math.max(r[3],q[3])];list.splice(i,1);i=-1}}list.push(r)}dirty=[];
 x=xa;for(const r of list){const a=Math.max(0,Math.floor(r[0]*D)),b=Math.max(0,Math.floor((r[1]-winTop)*D)),c=Math.min(ca.width,Math.ceil(r[2]*D)),d=Math.min(ca.height,Math.ceil((r[3]-winTop)*D));if(c<=a||d<=b)continue;
  x.save();x.setTransform(1,0,0,1,0,0);x.beginPath();x.rect(a,b,c-a,d-b);x.clip();x.clearRect(a,b,c-a,d-b);A=b/D+winTop-26;B=d/D+winTop+26;LX=a/D-26;RX=c/D+26;scene();x.restore()}}
const inX=(a,b)=>b>LX&&a<RX;
function scene(){const vis=(a,b)=>b>A&&a<B;x.setTransform(D,0,0,D,0,0);x.translate(0,-winTop);x.globalCompositeOperation='lighter';x.lineCap=x.lineJoin='round';
 // panels lit from behind
 BOX.forEach(b=>{const r=b.r;if(!b.on||!vis(r.y,r.b))return;const p=new Path2D(),a=b.on*.62+.5*sin(Math.PI*b.on);p.roundRect(r.x-1,r.y-1,r.w+2,r.h+2,b.rad+1);for(const [w,o] of [[34,.045],[20,.07],[9,.12]]){x.strokeStyle=`rgba(${C.s},${a*o})`;x.lineWidth=w;x.stroke(p)}st(p,C.s,a*.6,1.4)});
 // cable sheath, clamps, taps
 const see=P=>{const b=P.bb||(P.bb=[0,1].flatMap(k=>{const v=P.pts.map(p=>p[k]);return[Math.min(...v),Math.max(...v)]}));return vis(b[2],b[3])&&inX(b[0],b[1])},g=mob?3:5;
 x.globalCompositeOperation='source-over';PA.forEach(P=>{if(!see(P))return;const t=P.body||(P.body=trace(P.pts));x.strokeStyle='rgba(74,116,178,.5)';x.lineWidth=g*2+(mob?6:10);x.stroke(t);x.strokeStyle='#070f1c';x.lineWidth=g*2+(mob?4.4:7.6);x.stroke(t)});
 x.fillStyle='#22344f';PA.forEach(P=>{if(!see(P))return;for(let i=1;i<P.pts.length;i++){const a=P.pts[i-1],b=P.pts[i],v=Math.abs(b[1]-a[1]);if(v<150)continue;const n=Math.floor(v/(mob?240:190)),w=g*2+(mob?9:15);for(let k=1;k<=n;k++){const y=mix(a[1],b[1],k/(n+1));if(y>A&&y<B){x.beginPath();x.roundRect(a[0]-w/2,y-2.5,w,5,2);x.fill()}}}});
 x.globalCompositeOperation='lighter';
 BOX.forEach(b=>{const t=b.tap;if(!vis(t[1]-9,t[3]+9)||!inX(Math.min(t[0],t[2]),Math.max(t[0],t[2])))return;const p=new Path2D();p.moveTo(t[0],t[1]);p.lineTo(t[2],t[3]);st(p,C.b,.5,1.4);if(b.on>0){st(p,C.s,b.on,1.8,5);dot('s',t[2],t[3],mob?7:11,b.on)}dot('s',t[0],t[1],mob?5:7,.25+.6*b.on)});
 PA.forEach(P=>{if(!see(P))return;
  P.wires.forEach((w,j)=>{const c=P.col==='hv'?'s':PH[j],t=P.tr?.[j]||((P.tr=P.tr||[])[j]=trace(w));st(t,C.b,.3,1);
   if(P.on>0){x.setLineDash([Math.max(0,P.on),1e5]);st(t,C[c],.86,mob?1.2:1.7,mob?3:4);x.setLineDash([])}})});
 if(vis(TX.y-105,TX.y+105)&&inX(TX.x-125,TX.x+300))trafo(TX.on||0);if(vis(BO.y-75,BO.y+65)&&inX(BO.x-125,BO.x+250))board(BO.on||0);if(vis(HA.y-190,HA.y+120)&&inX(HA.x-HA.w*1.6,HA.x+HA.w*1.6))hall(HA.on||0);if(SO&&vis(SO.y-SO.R*3.1,SO.y+SO.R*3.1)&&inX(SO.x-SO.R*3.1,SO.x+SO.R*3.1))sock(SO.on||0)}
/* the moving layer: sparks on the wires, the head of the current, the flux in the core, the ring of the socket */
function sparks(){x=xp;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,CH);x.translate(0,-winTop);x.globalCompositeOperation='lighter';const vt=vTop(),A=Math.max(winTop,vt)-14,B=Math.min(winTop+CH,vt+VH)+14,G=mob?230:300;
 for(const P of PA){if(P.on<=0||P.bb&&(P.bb[3]<A||P.bb[2]>B))continue;
  P.wires.forEach((w,j)=>{const c=P.col==='hv'?'s':PH[j];for(let s=(T*(P.col==='hv'?170:130)+j*G/3)%G;s<P.on;s+=G){const e=at(P,w,s);if(e[1]<A||e[1]>B)continue;for(let q=3;q>0;q--)if(s>q*7){const f=at(P,w,s-q*7);dot(c,f[0],f[1],(mob?5:7)-q,.5-q*.12)}dot(c,e[0],e[1],mob?6.5:10,1)}});
  if(P.on<P.len){const e=at(P,P.pts,P.on);dot('w',e[0],e[1],mob?16:26,.9)}}
 if(TX.on&&TX.y+60>A&&TX.y-60<B)for(let i=0;i<10;i++){const u=(i/10+T*.1)%1*4,q=u<1?[mix(-42,42,u),-33]:u<2?[45,mix(-33,33,u-1)]:u<3?[mix(42,-42,u-2),33]:[-45,mix(33,-33,u-3)];dot('g',TX.x+q[0]*TX.s,TX.y+q[1]*TX.s,6*TX.s,.8*TX.on)}
 if(SO&&SO.on>=1&&SO.y+130>A&&SO.y-130<B){const q=(T*.45)%1,z=new Path2D();z.arc(SO.x,SO.y,SO.R*(1.5+q*1.1),0,TAU);st(z,C.g,.4*(1-q),1.4)}}
const label=(t,px,py,a,al='center')=>{if(mob||a<=0)return;x.font='600 13px "Chakra Petch",Heebo,sans-serif';x.textAlign=al;x.direction=/[֐-׿]/.test(t)?'rtl':'ltr';x.textBaseline='middle';x.fillStyle=`rgba(${C.w},${a})`;x.fillText(t,px,py)};
function trafo(o){const s=TX.s;x.save();x.translate(TX.x,TX.y);x.scale(s,s);
 if(o>0){x.globalAlpha=.32*o;x.drawImage(spr.s,-120,-100,240,200);x.globalAlpha=1}
 // enclosure with a little depth
 const e=new Path2D();e.rect(-52,-44,104,88);e.moveTo(-52,-44);e.lineTo(-44,-52);e.lineTo(60,-52);e.lineTo(52,-44);e.moveTo(60,-52);e.lineTo(60,36);e.lineTo(52,44);st(e,C.t,.4+.4*o,1.2,o?3:0);
 const c0=new Path2D();c0.rect(-46,-38,92,10);c0.rect(-46,28,92,10);st(c0,C.b,.5+.2*o,1);x.fillStyle=`rgba(${C.b},${.1+.1*o})`;x.fill(c0);
 for(let k=0;k<3;k++){const X=-32+k*32,c=C[PH[k]],a=.25+.75*o*(.5+.5*Math.abs(sin(T*2.2+k*2.09))),g=x.createLinearGradient(X-14,0,X+14,0);g.addColorStop(0,`rgba(${c},.03)`);g.addColorStop(.35,`rgba(${c},${.34*a})`);g.addColorStop(1,`rgba(${c},.03)`);x.fillStyle=g;x.fillRect(X-14,-27,28,54);
  const p=new Path2D();for(let i=0;i<11;i++){const y=-25+i*5;p.moveTo(X-14,y);p.quadraticCurveTo(X,y+6,X+14,y)}st(p,c,.28+.6*a,1.1,o?3:0);const q=new Path2D();q.ellipse(X,-27,14,3.4,0,0,TAU);st(q,c,.4+.5*a,1.1)}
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
let raf=0,last=0,acc=0,seen=false,scAt=-1e9;
const isHome=()=>home.classList.contains('on');
new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;run()}).observe(band);
function loop(now){raf=requestAnimationFrame(loop);const ms=now-last,dt=Math.min(.1,ms/1000);last=now;bgPace.tick(ms);if(document.getElementById('intro'))return;const mv=place(false);acc+=dt;if(!mv&&(TOUCH&&now-scAt<140||bgPace.lv>1&&acc<1/31))return;const d=acc;acc=0;T+=d;step(Math.min(d,.1));line();sparks()}
function run(){cancelAnimationFrame(raf);const go=isHome()&&!document.hidden;ca.hidden=cp.hidden=!isHome();document.body.classList.toggle('hbg',isHome());if(!go)return;if(ca.width<2||Math.abs(band.offsetHeight-HB)>2||band.offsetWidth!==W||VH!==innerHeight&&!TOUCH)size();if(!seen)return;if(RM){PA.forEach(P=>P.on=P.len);BOX.forEach(b=>{b.on=.8;b.el&&b.el.classList.add('lit')});[TX,BO,HA,SO].forEach(o=>o&&(o.on=1));place(true);line();sparks();return}last=performance.now();raf=requestAnimationFrame(loop)}
function size(){const keep=PA.map(P=>P.on/P.len),kb=BOX.map(b=>b.on),k3=[TX,BO,HA,SO].map(o=>o&&o.on);layout();PA.forEach((P,i)=>P.on=(keep[i]||0)*P.len);BOX.forEach((b,i)=>b.on=kb[i]||0);[TX,BO,HA,SO].forEach((o,i)=>o&&(o.on=k3[i]||0));if(isHome()){full=true;line();sparks()}}
addEventListener('scroll',()=>{scAt=performance.now();if(RM&&isHome()&&place(false)){line();sparks()}},{passive:true});document.addEventListener('visibilitychange',run);
new MutationObserver(run).observe(home,{attributes:true,attributeFilter:['class']});let rz;new ResizeObserver(()=>{clearTimeout(rz);rz=setTimeout(()=>{if(isHome()){size();run()}},120)}).observe(band);
window.homeBg={fast(n){for(let i=0;i<n*20;i++){T+=.05;place(false);step(.05)}full=true;line();sparks()},cost(){const t=performance.now();for(let i=0;i<20;i++){T+=.03;full=true;line()}ca.getContext('2d').getImageData(0,0,1,1);return(performance.now()-t)/20},set(){}};
run();
})();
