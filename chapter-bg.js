/* A moving, subject-matched background per chapter. Canvas 2D, no libraries. Runs only while a chapter is on screen. */
(()=>{
const mk=(t,id)=>{const e=document.createElement(t);e.id=id;e.hidden=true;e.setAttribute('aria-hidden','true');return e},cv=mk('canvas','live'),veil=mk('div','veil');document.querySelector('header.top').before(cv,veil);
let x=cv.getContext('2d');const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,TOUCH=matchMedia('(pointer:coarse)').matches;
const TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const C={c:'60,200,255',s:'255,194,71',g:'57,230,160',r:'255,82,102',b:'70,130,255',w:'225,242,255'};
let W=0,H=0,D=1,mob=false,cx=0,cy=0,U=1; // cx,cy: optical centre; U: world scale
let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

/* ---- drawing helpers ---- */
const spr={};for(const k in C){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.16,`rgba(${C[k]},.9)`);q.addColorStop(.45,`rgba(${C[k]},.24)`);q.addColorStop(1,`rgba(${C[k]},0)`);g.fillStyle=q;g.fillRect(0,0,64,64);spr[k]=c}
const pool=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,236,200,.95)');q.addColorStop(.35,'rgba(255,214,150,.5)');q.addColorStop(.7,'rgba(255,190,110,.13)');q.addColorStop(1,'rgba(255,180,90,0)');g.fillStyle=q;g.fillRect(0,0,128,128);return c})();
const dot=(k,px,py,r,a)=>{if(a<=.01||r<.3)return;x.globalAlpha=Math.min(1,a);x.drawImage(spr[k],px-r,py-r,r*2,r*2);x.globalAlpha=1};
const st=(p,c,a,w,glow)=>{if(a<=.004)return;if(glow){x.strokeStyle=`rgba(${c},${a*.17})`;x.lineWidth=w*glow;x.stroke(p)}x.strokeStyle=`rgba(${c},${a})`;x.lineWidth=w;x.stroke(p)};
/* camera: yaw/pitch orbit around a target */
let E=[0,0,0],R=[1,0,0],Up=[0,1,0],F=[0,0,1],K=1;
function cam(tx,ty,tz,dist,yaw,pitch,zoom=1){E=[tx+dist*sin(yaw)*cos(pitch),ty+dist*sin(pitch),tz+dist*cos(yaw)*cos(pitch)];F=[(tx-E[0])/dist,(ty-E[1])/dist,(tz-E[2])/dist];const l=Math.hypot(F[0],F[2]);R=[-F[2]/l,0,F[0]/l];Up=[-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]];K=U*zoom}
const P=[0,0,0];function pr(X,Y,Z){const a=X-E[0],b=Y-E[1],c=Z-E[2];let z=a*F[0]+b*F[1]+c*F[2];P[2]=z;if(z<.15)return false;const k=K/z;P[0]=cx+(a*R[0]+c*R[2])*k;P[1]=cy-(a*Up[0]+b*Up[1]+c*Up[2])*k;return true}
function seg(p,a,b,c,d,e,f){if(!pr(a,b,c))return;const u=P[0],v=P[1];if(!pr(d,e,f))return;p.moveTo(u,v);p.lineTo(P[0],P[1])}
function poly(p,pts){let on=false;for(const q of pts){if(!pr(q[0],q[1],q[2])){on=false;continue}on?p.lineTo(P[0],P[1]):p.moveTo(P[0],P[1]);on=true}}
const P2=()=>new Path2D();
const plen=pts=>{let L=0;const a=[0];for(let i=1;i<pts.length;i++){L+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);a.push(L)}return a};
function along(pts,L,s){let i=1;while(i<L.length-1&&L[i]<s)i++;const k=clamp((s-L[i-1])/(L[i]-L[i-1]||1));return[0,1,2].map(j=>mix(pts[i-1][j],pts[i][j],k))}

const S={};
/* 1. intro: along the supply line to the dining hall, whose windows light up */
const STAR=[];for(let i=0;i<90;i++)STAR.push([rnd(),rnd()*.5,rnd()*1.3+.4,rnd()*6]);
S.intro=t=>{const G=13,N=6,HX=[-7.5,7.5],off=(t*1.5)%G,BZ=-82;cam(0,3.1,-10,10,0,-.075,1);E[0]=.5*sin(t*.16);
 STAR.forEach(q=>{x.fillStyle=`rgba(200,228,255,${.28+.25*sin(t*1.2+q[3])})`;x.fillRect(q[0]*W,q[1]*H,q[2],q[2])});
 // the hall
 const BW=27,BH=11,pulse=t%14,fr=P2(),box=(a,b,c,d)=>{const q=[];for(const e of [[a,b],[c,b],[c,d],[a,d]]){pr(e[0],e[1],BZ);q.push(P[0],P[1])}return q};
 if(pr(0,1,BZ)){const k=K/P[2];x.globalAlpha=.5;x.drawImage(spr.s,P[0]-k*42,P[1]-k*15,k*84,k*30);x.globalAlpha=1}
 poly(fr,[[-BW,0,BZ],[-BW,BH,BZ],[BW,BH,BZ],[BW,0,BZ],[-BW,0,BZ]]);poly(fr,[[-BW-1.5,BH+1.2,BZ],[BW+1.5,BH+1.2,BZ],[BW+1.5,BH,BZ],[-BW-1.5,BH,BZ],[-BW-1.5,BH+1.2,BZ]]);st(fr,C.c,.9,1.5,5);
 for(let r=0;r<2;r++)for(let i=0;i<14;i++){if(r===0&&(i===6||i===7))continue;const on=ss(0,.35,pulse-.5-Math.abs(i-6.5)*.32-r*.5)*(1-ss(13.2,14,pulse)),X0=-BW+1.6+i*3.6,y=1.2+r*4.8,q=box(X0,y,X0+2.8,y+3.6);x.fillStyle=`rgba(255,214,140,${.07+.78*on})`;x.fillRect(q[0],q[5],q[2]-q[0],q[1]-q[5])}
 {const q=box(-2.8,0,2.8,4.9);x.fillStyle='rgba(255,238,205,.85)';x.fillRect(q[0],q[5],q[2]-q[0],q[1]-q[5])}
 // ground
 const g=P2();for(let i=-6;i<=6;i++)seg(g,i*5,0,-1.5,i*5,0,BZ);for(let i=0;i<20;i++){const z=-i*G/3+off%(G/3)-1.5;seg(g,-30,0,z,30,0,z)}st(g,C.b,.2,1);
 // pylons and wires
 const arms=[[6.1,2.1],[7.5,2.7],[8.9,1.9]];
 for(let i=N;i>=0;i--){const z=-i*G+off,fade=ss(N+.4,N-1.4,i-off/G);if(z<-1)for(const hx of HX){const p=P2(),lv=[0,2.4,4.4,6,7.4,8.8,10],w=y=>y<6?mix(1.25,.42,y/6):mix(.42,.06,(y-6)/4);
   for(let k=0;k<lv.length-1;k++){const a=lv[k],b=lv[k+1],u=w(a),v=w(b);for(const d of (mob?[1]:[-1,1])){seg(p,hx-u,a,z+d*u,hx-v,b,z+d*v);seg(p,hx+u,a,z+d*u,hx+v,b,z+d*v);seg(p,hx-u,a,z+d*u,hx+v,b,z+d*v);seg(p,hx+u,a,z+d*u,hx-v,b,z+d*v)}seg(p,hx-v,b,z+v,hx+v,b,z+v)}
   for(const [y,l] of arms){seg(p,hx-l,y,z,hx+l,y,z);seg(p,hx-l,y,z,hx,y+.75,z);seg(p,hx+l,y,z,hx,y+.75,z);for(const m of [-l,l])seg(p,hx+m,y,z,hx+m,y-.5,z)}
   st(p,C.c,.72*fade,1.2,3.4)}
  // spans towards the hall
  const z2=z-G,wr=P2();if(i<N)for(const hx of HX)arms.forEach(([y,l],ai)=>{for(const m of [-l,l]){const f=u=>[hx+m,y-.5-1.5*4*u*(1-u),z+(z2-z)*u],pt=[];for(let k=0;k<=10;k++){const q=f(k/10);if(q[2]<-1)pt.push(q)}poly(wr,pt);
    const u=(t*.42+ai*.31+(m>0?.5:0)+(hx>0?.17:0))%1,q=f(u);if(q[2]<-1.6&&pr(...q))dot('s',P[0],P[1],clamp(K/P[2]*.2,3,20),.95*fade)}});st(wr,C.s,.5*fade,1.1,3)}
 {const p=P2();for(const hx of HX){seg(p,hx,6.8,-(N-.2)*G,hx*.5,BH,BZ)}st(p,C.s,.4,1)}};

/* 2. lighting: flying under a ceiling whose luminaires switch on row by row */
S.lighting=t=>{const v=t*1.15,GX=2.7,GZ=3,HH=3.2,N=mob?9:12;cam(0,1.9,-10,10,0,.012+.02*sin(t*.2),.95);const sway=.7*sin(t*.17);E[0]+=sway;
 const off=v%GZ,row0=Math.floor(v/GZ),g=P2(),ce=P2();
 for(let i=-5;i<=5;i++){seg(g,i*GX-GX/2,0,-1.2,i*GX-GX/2,0,-GZ*N);seg(ce,i*GX-GX/2,HH,-1.2,i*GX-GX/2,HH,-GZ*N)}
 for(let r=0;r<=N;r++){const z=-GZ*r+off;if(z>-1)continue;seg(g,-13.5,0,z,13.5,0,z);seg(ce,-13.5,HH,z,13.5,HH,z)}
 st(g,C.b,.16,1);st(ce,C.b,.12,1);
 for(let r=N;r>=0;r--){const z=-GZ*(r+.5)+off;if(z>-1.1)continue;const id=r+row0,fade=ss(N,N-3.5,r-off/GZ);
  for(let i=-3;i<=3;i++){const X0=i*GX,cyc=(t*.11+id*.09+Math.abs(i)*.035)%1,on=cyc<.1?((sin(t*70+i)>0||cyc>.05)?ss(0,.1,cyc):.15):cyc<.8?1:1-ss(.8,.88,cyc),a=on*fade,s=.42;
   // panel
   const q=[];let ok=true;for(const [m,n] of [[-s,-s],[s,-s],[s,s],[-s,s]]){if(!pr(X0+m,HH,z+n)){ok=false;break}q.push([P[0],P[1]])}if(!ok)continue;
   x.beginPath();q.forEach((e,k)=>k?x.lineTo(e[0],e[1]):x.moveTo(e[0],e[1]));x.closePath();x.fillStyle=`rgba(255,244,222,${.05*fade+.9*a})`;x.fill();x.strokeStyle=`rgba(${C.c},${.3*fade})`;x.lineWidth=1;x.stroke();
   if(a<.03)continue;
   pr(X0,HH,z);const px=P[0],py=P[1],kk=K/P[2];pr(X0,0,z);const fx=P[0],fy=P[1];
   // cone
   const cg=x.createLinearGradient(0,py,0,fy);cg.addColorStop(0,`rgba(255,226,170,${.17*a})`);cg.addColorStop(1,'rgba(255,214,150,0)');x.fillStyle=cg;x.beginPath();x.moveTo(px-kk*.4,py);x.lineTo(px+kk*.4,py);x.lineTo(fx+kk*1.5,fy);x.lineTo(fx-kk*1.5,fy);x.fill();
   // pool on the floor, squashed by the real perspective
   pr(X0,0,z+1.7);const y1=P[1];pr(X0,0,z-1.7);const ry=Math.min(Math.abs(y1-P[1])/2,H*.5);x.globalAlpha=.62*a;x.drawImage(pool,fx-kk*1.9,fy-ry,kk*3.8,ry*2);x.globalAlpha=1;
   dot('s',px,py,Math.min(kk*.95,H*.35),.5*a);
   // isolux rings around the middle luminaire of some rows
   if(i===0&&((id%3)+3)%3===0){for(let k=1;k<4;k++){x.beginPath();x.ellipse(fx,fy,kk*.62*k,ry*.37*k,0,0,TAU);x.strokeStyle=`rgba(255,220,150,${(.42-.1*k)*a})`;x.stroke()}}}}};

/* 3. loads: the kitchen's consumers around the board, each lighting up as it draws current */
const APP=[
 {n:'oven',c:'r',w:3},{n:'fridge',c:'c',w:1.4},{n:'hob',c:'s',w:3.4},{n:'ac',c:'c',w:2.2},{n:'dish',c:'g',w:2.8},{n:'pump',c:'g',w:1.6}];
S.loads=t=>{cam(0,1.5,0,21.5,0,.24,mob?1.12:1.02);const RR=6.7,L=[];
 const fl=P2();for(const r of [2.2,RR,9.3]){const p=[];for(let k=0;k<=56;k++)p.push([r*sin(k/56*TAU),0,r*cos(k/56*TAU)]);poly(fl,p)}st(fl,C.b,.3,1);
 // the board in the middle
 const bd=P2(),bx=(p,q,x0,y0,z0,x1,y1,z1)=>{const a=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];for(const y of [y0,y1])poly(p,[...a,a[0]].map(e=>q(e[0],y,e[1])));a.forEach(e=>seg(p,...q(e[0],y0,e[1]),...q(e[0],y1,e[1])))},id=(a,b,c)=>[a,b,c];
 bx(bd,id,-1.1,0,-.5,1.1,4.6,.5);for(let r=0;r<3;r++)for(let i=0;i<6;i++){const X0=-.85+i*.3,y=1+r*1.05;poly(bd,[[X0,y,.5],[X0+.2,y,.5],[X0+.2,y+.6,.5],[X0,y+.6,.5],[X0,y,.5]])}
 st(bd,C.s,.85,1.4,4);if(pr(0,2.4,0))dot('s',P[0],P[1],K/P[2]*3,.3);
 APP.forEach((a,i)=>{const an=t*.16+i*TAU/6;L.push([cos(an),an,a,i])});L.sort((a,b)=>a[0]-b[0]);
 for(const [dz,an,a,i] of L){const o=.5+.5*sin(t*.55+i*2.2),on=ss(.22,.5,o),sa=sin(an),ca=cos(an),f=mix(.38,1,(dz+1)/2),ox=RR*sa,oz=RR*ca;
  const q=(X0,Y0,Z0)=>[ox+X0*ca+Z0*sa,Y0,oz-X0*sa+Z0*ca],p=P2(),h=P2(),B=(...e)=>bx(p,q,...e),ln=(pp,...e)=>poly(pp,e.map(v=>q(...v))),ci=(pp,cx0,cy0,r,z,n=22,fl2)=>{const e=[];for(let k=0;k<=n;k++){const u=k/n*TAU;e.push(fl2?q(cx0+r*cos(u),z,cy0+r*sin(u)):q(cx0+r*cos(u),cy0+r*sin(u),z))}poly(pp,e)};
  // cable and pulses
  const cb=P2();seg(cb,1.2*sa,.02,1.2*ca,(RR-1)*sa,.02,(RR-1)*ca);st(cb,C[a.c],(.2+.7*on)*f,1.2+on*a.w*.55,4);
  if(on>.05)for(let k=0;k<4;k++){const r=mix(1.2,RR-1,(t*(.35+a.w*.13)+k/4)%1);if(pr(r*sa,.05,r*ca))dot(a.c,P[0],P[1],K/P[2]*(.12+.09*a.w),on*f)}
  // power arc on the floor
  const arc=P2(),e=[];for(let k=0;k<=30;k++){const u=k/30*TAU*(.12+.88*on*a.w/3.4);e.push(q(2*sin(u),.02,2*cos(u)))}poly(arc,e);st(arc,C[a.c],(.3+.65*on)*f,2.4,4);
  if(a.n==='oven'){B(-1.25,0,-.9,1.25,3.1,.9);ln(p,[-1,.45,.9],[1,.45,.9],[1,2.15,.9],[-1,2.15,.9],[-1,.45,.9]);ln(p,[-.9,2.35,1.02],[.9,2.35,1.02]);for(let k=0;k<4;k++)ci(p,-.8+k*.53,2.75,.13,.9,10);for(const y of [.7,1.9]){const z=[];for(let k=0;k<=16;k++)z.push([-.8+k*.1,y+(k%2?.09:-.09),.3]);ln(h,...z)}}
  if(a.n==='fridge'){B(-1.05,0,-.85,1.05,4.3,.85);ln(p,[-1.05,2.75,.85],[1.05,2.75,.85]);ln(p,[-.8,3,.98],[-.8,3.8,.98]);ln(p,[-.8,1.4,.98],[-.8,2.5,.98]);for(let k=0;k<3;k++){const u=k*TAU/6+t*.3;ln(h,[.25-.5*cos(u),1.7-.5*sin(u),.9],[.25+.5*cos(u),1.7+.5*sin(u),.9]);for(const m of [-1,1]){const X0=.25+m*.33*cos(u),Y0=1.7+m*.33*sin(u);ln(h,[X0+.17*cos(u+m*1.57+.8*m),Y0+.17*sin(u+m*1.57+.8*m),.9],[X0,Y0,.9])}}}
  if(a.n==='hob'){B(-1.6,0,-1,1.6,1.9,1);for(const [m,n] of [[-.8,-.45],[.8,-.45],[-.8,.45],[.8,.45]])for(const r of [.18,.3,.42])ci(h,m,n,r,1.93,18,true);for(let k=0;k<4;k++)ci(p,-1.1+k*.73,1.5,.14,1,10);for(let k=0;k<3;k++){const w=[];for(let j=0;j<=10;j++)w.push([-.8+k*.8+.13*sin(j*.8+t*3+k),2.2+j*.16,0]);ln(h,...w)}}
  if(a.n==='ac'){B(-1.2,0,-.6,1.2,3.5,.6);for(const y of [.95,2.5]){ci(p,0,y,.68,.6);ci(p,0,y,.12,.6,10);for(let k=0;k<5;k++){const u=k/5*TAU+(t*5);ln(h,[.12*cos(u),y+.12*sin(u),.62],[.42*cos(u+.35),y+.42*sin(u+.35),.62],[.62*cos(u+.3),y+.62*sin(u+.3),.62])}}}
  if(a.n==='dish'){B(-1.7,0,-.8,1.7,1.2,.8);B(-1,1.2,-.8,1,3.1,.8);for(let k=0;k<5;k++){const X0=-1.9+((t*.45+k*.8)%4)-.1;ci(p,X0,1.6,.32,0,14)}for(let k=0;k<7;k++){const X0=-.75+k*.25,y=2.9-((t*2.4+k*.37)%1.2);ln(h,[X0,y,.3],[X0,y-.32,.3])}}
  if(a.n==='pump'){for(let k=0;k<7;k++){const e=[];for(let j=0;j<=20;j++){const u=j/20*TAU;e.push([-1.2+k*.33,1.2+.75*sin(u),.75*cos(u)])}ln(p,...e)}for(let k=0;k<8;k++){const u=k/8*TAU;ln(p,[-1.2,1.2+.75*sin(u),.75*cos(u)],[.78,1.2+.75*sin(u),.75*cos(u)])}for(let k=0;k<3;k++){const u=k/3*Math.PI+t*4;ln(h,[1.25,1.2+.7*sin(u),.7*cos(u)],[1.25,1.2-.7*sin(u),-.7*cos(u)])}ln(h,[.78,1.2,0],[1.25,1.2,0]);B(-1.2,0,-.7,.8,.35,.7)}
  st(p,C.w,(.25+.4*on)*f,1.2);st(p,C[a.c],(.2+.5*on)*f,1.2,4);st(h,C[a.c],(.12+.88*on)*f,1.8,5);
  if(pr(...q(0,1.6,.4)))dot(a.c,P[0],P[1],K/P[2]*2.5,.42*on*f)}};

/* 4. power factor: voltage and current sheets; the lag opens, capacitor steps close it */
S.pf=t=>{cam(0,0,0,20,-.55+.12*sin(t*.11),.3,1.05);
 const c=(t%18)/18,lag=c<.28?mix(.2,1.05,ss(.04,.26,c)):1.05-.95*[.4,.52,.64,.76].reduce((s,k)=>s+ss(k,k+.045,c)/4,0)+(c>.94?.1*ss(.94,1,c):0);
 const n=mob?46:84,Lh=13,k=.62,w=t*1.5,A=2.5,B=2.1;const sheets=mob?7:11;
 const red=[];for(let i=0;i<=n;i++){const q=mix(-Lh,Lh,i/n),u=A*sin(q*k-w),v=B*sin(q*k-w-lag);red.push([q,u,v])}
 for(let j=0;j<sheets;j++){const z=-j*.55+1,a=1-j/sheets,pv=P2(),pi=P2();poly(pv,red.map(q=>[q[0],q[1],z]));poly(pi,red.map(q=>[q[0],q[2],z+.0]));st(pv,C.c,j?.3*a:.95,j?1:2.2,j?0:6);st(pi,C.s,j?.28*a:.95,j?1:2.2,j?0:6)}
 // reactive exchange: where voltage and current have opposite signs
 x.fillStyle=`rgba(${C.r},.26)`;for(let i=1;i<=n;i++){const a=red[i-1],b=red[i];if(b[1]*b[2]<0){const q=[];for(const e of [[a[0],a[1]],[b[0],b[1]],[b[0],b[2]],[a[0],a[2]]]){pr(e[0],e[1],1);q.push([P[0],P[1]])}x.beginPath();q.forEach((e,m)=>m?x.lineTo(e[0],e[1]):x.moveTo(e[0],e[1]));x.fill()}}
 const ax=P2();seg(ax,-Lh,0,1,Lh,0,1);for(let q=-12;q<=12;q+=2)seg(ax,q,-.15,1,q,.15,1);st(ax,C.w,.35,1);
 // capacitor steps
 for(let i=0;i<4;i++){const on=ss([.4,.52,.64,.76][i],[.4,.52,.64,.76][i]+.045,c)*(1-ss(.96,1,c)),X0=-3.6+i*2.4,p=P2();seg(p,X0,-3.6,1,X0,-4.5,1);seg(p,X0-.6,-4.5,1,X0+.6,-4.5,1);seg(p,X0-.6,-4.85,1,X0+.6,-4.85,1);seg(p,X0,-4.85,1,X0,-5.6,1);st(p,on>.5?C.g:C.b,.35+.6*on,1.6,on>.5?5:0);if(pr(X0,-4.68,1))dot('g',P[0],P[1],22,.55*on)}
 const bus=P2();seg(bus,-3.6,-3.6,1,3.6,-3.6,1);st(bus,C.c,.5,1.4)};

/* 5. transformer: three wound limbs and the flux circulating in the core */
S.transformer=t=>{cam(0,0,0,21,.5*sin(t*.12)+.3,.16+.05*sin(t*.19),1.22);
 const w=t*2.1,LX=[-3.4,0,3.4],HY=3.1,ph=[0,-TAU/3,TAU/3],pc=['r','s','c'],core=P2();
 for(const z of [-.55,.55]){poly(core,[[-4.1,-4,z],[4.1,-4,z],[4.1,4,z],[-4.1,4,z],[-4.1,-4,z]]);for(const q of [-1.7,1.7])poly(core,[[q-1,-2.95,z],[q+1,-2.95,z],[q+1,2.95,z],[q-1,2.95,z],[q-1,-2.95,z]])}
 for(const [a,b] of [[-4.1,-4],[4.1,-4],[4.1,4],[-4.1,4]])seg(core,a,b,-.55,a,b,.55);st(core,C.b,.55,1.2,4);
 const n=mob?18:26;
 LX.forEach((lx,i)=>{const cur=sin(w+ph[i]),a=.3+.62*Math.abs(cur);
  const hv=[P2(),P2()],lv=[P2(),P2()];const turns=mob?13:19;
  for(let k=0;k<turns;k++){const y=mix(-2.6,2.6,k/(turns-1));for(let s=0;s<n;s++){const u=s/n*TAU,v=(s+1)/n*TAU,near=cos((u+v)/2-Math.atan2(E[0]-lx,E[2]))>0?1:0;seg(hv[near],lx+1.5*sin(u),y+u*.02,1.5*cos(u),lx+1.5*sin(v),y+v*.02,1.5*cos(v))}}
  for(let k=0;k<6;k++){const y=mix(-2.7,2.7,k/5);for(let s=0;s<n;s++){const u=s/n*TAU,v=(s+1)/n*TAU;seg(lv[0],lx+1.02*sin(u),y,1.02*cos(u),lx+1.02*sin(v),y,1.02*cos(v))}}
  st(lv[0],C.w,.16+.3*Math.abs(cur),1.8);st(hv[0],C[pc[i]],a*.28,1);st(hv[1],C[pc[i]],a*.85,1.25,3.4);
  // terminals
  const tm=P2();seg(tm,lx,2.7,1.5,lx,5.2,1.5);seg(tm,lx,-2.7,1.1,lx,-5.4,1.1);st(tm,C[pc[i]],.7,1.6,4);
  for(let k=0;k<3;k++){const q=(t*.5+k/3+i*.11)%1;if(pr(lx,mix(5.2,2.7,q),1.5))dot(pc[i],P[0],P[1],7,.95*sin(q*3.14));if(pr(lx,mix(-2.7,-5.4,q),1.1))dot(pc[i],P[0],P[1],11,.95*sin(q*3.14))}
  // flux up/down the limb, closing through the yokes
  const m=mob?5:9;for(let k=0;k<m;k++){const y=((k/m+t*.02)%1)*2-1;if(pr(lx+.25*sin(k*2.3),y*3.3+cur*.6,.25*cos(k*1.7)))dot('g',P[0],P[1],5+7*Math.abs(cur),.35+.6*Math.abs(cur))}});
 for(const y of [-3.5,3.5]){const m=mob?10:18;for(let k=0;k<m;k++){const q=((k/m+(t*.045)*(y>0?1:-1))%1+1)%1,X0=mix(-3.6,3.6,q),f=Math.abs(X0<0?sin(w+ph[0]):sin(w+ph[2]));if(pr(X0,y,0))dot('g',P[0],P[1],4+6*f,.25+.65*f)}}
 // stray field lines
 const fl=P2();for(let k=0;k<4;k++){for(const s of [-1,1]){const pts=[];for(let i=0;i<=26;i++){const u=i/26*Math.PI;pts.push([s*(4.2+sin(u)*(1.2+k*1.1)),cos(u)*(3.4+k*.5),0])}poly(fl,pts)}}
 x.setLineDash([5,13]);x.lineDashOffset=-t*26;st(fl,C.g,.1+.24*Math.abs(sin(w)),1);x.setLineDash([])};

/* 6. protection: parallel circuits; a fault rises on one, its breaker opens, the others keep running */
const TR={i:2,t0:0};
S.protection=t=>{cam(0,0,0,19,-.42+.05*sin(t*.15),.36,1.12);const N=7,T=5.2,cyc=t%T,ev=Math.floor(t/T),bad=[2,4,1,5,3,0][ev%6],BX=.4,L=15;
 const fault=ss(.9,1.5,cyc),open=ss(1.55,1.64,cyc)*(1-ss(4.3,4.5,cyc)),flash=cyc>1.55?Math.exp(-(cyc-1.55)*4.2):0;
 const bus=P2();seg(bus,-L,0,-6.4,-L,0,6.4);st(bus,C.s,.9,3,5);
 for(let i=0;i<N;i++){const z=(i-(N-1)/2)*2,b=i===bad,o=b?open:0,hot=b?fault*(1-open):0,dead=b&&open>.5,col=b&&fault>.3&&!dead?'r':'c';
  const a=P2(),d=P2(),n=mob?34:60,amp=.2+hot*1.3,sp=t*(6+hot*8);
  const wave=(x0,x1,p,off)=>{const q=[];for(let k=0;k<=n;k++){const X0=mix(x0,x1,k/n);q.push([X0,off?0:amp*sin(X0*2.2-sp+i)*(hot>.05?(.6+.4*sin(X0*7+t*30)):1),z])}poly(p,q)};
  wave(-L,BX-1,a);wave(BX+1,L,d,dead);st(a,C[dead?'c':col],.62+.38*hot,1.5+hot,5);st(d,C[dead?'b':col],dead?.2:.62+.38*hot,1.5+hot,dead?0:5);
  // breaker: box, fixed contact, moving blade
  const bx=P2();for(const y of [-.75,.75])poly(bx,[[BX-1.15,y,z-.6],[BX+1.15,y,z-.6],[BX+1.15,y,z+.6],[BX-1.15,y,z+.6],[BX-1.15,y,z-.6]]);for(const [m,k] of [[-1,-1],[1,-1],[1,1],[-1,1]])seg(bx,BX+m*1.15,-.75,z+k*.6,BX+m*1.15,.75,z+k*.6);
  st(bx,b&&open>.1?C.r:C.g,b&&open>.1?.9:.6,1.1,4);
  const bl=P2(),an=o*.75;seg(bl,BX-1,0,z,BX-1+2*cos(an),2*sin(an),z);st(bl,C.w,.95,2.4,3);if(pr(BX+1,0,z))dot(b&&open>.1?'r':'g',P[0],P[1],8,.9);
  if(b&&flash>.02&&pr(BX+1,.5,z)){const px=P[0],py=P[1];dot('w',px,py,150*flash+20,flash);dot('s',px,py,260*flash+20,.8*flash);const sp2=P2();for(let k=0;k<10;k++){const u=k*2.4+ev,r=(1-flash)*110+14;sp2.moveTo(px+cos(u)*r*.5,py+sin(u)*r*.5);sp2.lineTo(px+cos(u)*r,py+sin(u)*r)}st(sp2,C.s,flash,1.5)}
  for(let k=0;k<4;k++){const X0=-L+((t*(3+hot*8)+k*7.5+i*2.1)%(2*L));if(dead&&X0>BX-1)continue;if(pr(X0,0,z))dot(b&&hot>.3?'r':'s',P[0],P[1],6+hot*6,.85)}
  if(!dead&&pr(L,0,z))dot(b&&hot>.3?'r':'s',P[0],P[1],15,.7)}};

/* 7. voltage drop: one cable, and a voltmeter at every station reading a little less */
S.vdrop=t=>{cam(mob?0:-.4,.6,0,22,-.4+.06*sin(t*.14),.17,mob?1:.88);const XA=-8.5,XB=8.5,cy0=-2.6,load=.62+.38*sin(t*.45),dV=u=>400-10.6*load*u;
 // cable: sheath cut open over three phase cores
 const R0=.95,sh=P2(),n=22;for(let i=0;i<=(mob?20:34);i++){const u=i/(mob?20:34),X0=mix(XA,XB,u),e=[];for(let k=0;k<=n;k++){const a=mix(.95,TAU-.95,k/n)+Math.PI/2;e.push([X0,cy0+R0*sin(a),R0*cos(a)])}poly(sh,e)}st(sh,C.b,.42,1);
 for(const a of [.95+Math.PI/2,TAU-.95+Math.PI/2,Math.PI*1.5]){const p=P2();seg(p,XA,cy0+R0*sin(a),R0*cos(a),XB,cy0+R0*sin(a),R0*cos(a));st(p,C.b,.6,1.2)}
 ['r','s','c'].forEach((c,i)=>{const y=cy0+[-.3,.28,-.3][i],z=[-.42,0,.42][i],m=mob?16:28;for(let k=0;k<m;k++){const u=k/m,p=P2();seg(p,mix(XA,XB,u),y,z,mix(XA,XB,u+1/m),y,z);st(p,C[c],mix(.95,.4,u),mix(3.2,1.6,u),3.6)}
  for(let k=0;k<7;k++){const u=(t*.13+k/7+i*.05)%1;if(pr(mix(XA,XB,u),y,z))dot(c,P[0],P[1],K/P[2]*mix(.62,.26,u),mix(1,.45,u))}});
 // the voltmeters: 380 to 404 V, red below 388 (3%)
 const GA=v=>mix(1.25*Math.PI,-.25*Math.PI,(v-380)/24),q=[0,1/3,2/3,1];x.textAlign='center';x.textBaseline='middle';
 q.forEach((u,i)=>{const X0=mix(XA+1.4,XB-1.2,u),Y=2.1,r=2,v=dV(u)+.12*sin(t*9+i),A=(a,rr)=>[X0+rr*cos(a),Y+rr*sin(a),0],arc=(a,b,rr)=>{const p=P2(),e=[];for(let k=0;k<=30;k++)e.push(A(mix(a,b,k/30),rr));poly(p,e);return p};
  const ld=P2();seg(ld,X0,cy0+.5,0,X0,Y-r,0);st(ld,C.s,.6,1.4,3);if(pr(X0,cy0+.4,0))dot('s',P[0],P[1],9,.9);
  if(pr(X0,Y,0)){const k=K/P[2];x.globalAlpha=.16;x.drawImage(spr.c,P[0]-k*3.4,P[1]-k*3.4,k*6.8,k*6.8);x.globalAlpha=1}
  st(arc(0,TAU,r),C.c,.85,1.8,5);st(arc(0,TAU,r*.93),C.b,.5,1);st(arc(GA(380),GA(388),r*.76),C.r,.95,4,2.4);st(arc(GA(388),GA(404),r*.76),C.g,.6,3,2);
  const tk=P2();for(let w=380;w<=404;w+=2){const a=GA(w),b=w%4?.68:.62;seg(tk,...A(a,r*.76),...A(a,r*b))}st(tk,C.w,.6,1.1);
  const nd=P2();seg(nd,...A(GA(v)+Math.PI,r*.14),...A(GA(v),r*.7));st(nd,C.s,1,2.6,4);if(pr(X0,Y,0)){dot('s',P[0],P[1],8,1);const k=K/P[2];x.font=`700 ${Math.round(clamp(k*.52,11,30))}px "Chakra Petch",Heebo,sans-serif`;x.fillStyle='rgba(255,255,255,.95)';x.fillText(v.toFixed(0)+' V',P[0],P[1]+k*1.12)}})};

/* 8. control: the dishwasher ladder, rung after rung is energised */
const RG=[[['S0',1],['S1',0],'K0'],[['K0',0],['B2',1],'Y1'],[['K0',0],['B1',0],['B3',1],'E1'],[['K0',0],['B1',0],['B4',1],'E3'],[['B2',0],['B3',0],['B4',0],'H2'],[['M0',0],['S2',0],['S4',0],'M1'],[['M1',0],['T2',0],'M5'],[['M5',0],['B6',0],'Y2']];
S.control=t=>{cam(mob?1.2:2,0,0,19,.42+.05*sin(t*.14),.1,mob?1.12:.82);const WX=6.2,G=1.75,n=RG.length,sc=t*.32,step=1.5;x.textAlign='center';x.textBaseline='middle';
 const rl=P2();seg(rl,-WX,-11,0,-WX,11,0);seg(rl,WX,-11,0,WX,11,0);st(rl,C.s,.8,2.4,5);
 for(let k=0;k<5;k++){const y=9-((t*3+k*3.6)%18);if(pr(-WX,y,0))dot('s',P[0],P[1],10,.9)}
 const first=Math.floor(sc/G);
 for(let j=-7;j<=7;j++){const id=j+first,r=RG[((id%n)+n)%n],y=-(id*G-sc);if(Math.abs(y)>9.6)continue;const fade=1-ss(7,9.6,Math.abs(y)),q=((t/step-id*1)%n+n)%n,prog=clamp(q/.9),on=q<n-1.6?1:1-ss(n-1.6,n-1.2,q),lit=prog*on,m=r.length-1;
  const xs=r.slice(0,m).map((e,i)=>mix(-WX,WX,(i+.75)/(m+1))),xc=WX*.72,head=-WX+2*WX*prog;
  const base=P2(),hot=P2();const wire=(a,b)=>{seg(base,a,y,0,b,y,0);if(lit>0&&a<head)seg(hot,a,y,0,Math.min(b,head),y,0)};let p0=-WX;
  xs.forEach(e=>{wire(p0,e-.28);p0=e+.28});wire(p0,xc-.55);wire(xc+.55,WX);
  st(base,C.b,.42*fade,1.2);st(hot,C.g,.95*fade*on,2,5);
  xs.forEach((e,i)=>{const c=P2(),L=head>e&&lit>0;seg(c,e-.28,y-.42,0,e-.28,y+.42,0);seg(c,e+.28,y-.42,0,e+.28,y+.42,0);if(r[i][1])seg(c,e-.42,y-.42,0,e+.42,y+.42,0);st(c,L?C.g:C.c,(L?.95*on+.05:.5)*fade,1.7,L?5:0);
   if(pr(e,y+.72,0)){x.font=`600 ${Math.round(clamp(K/P[2]*.36,10,20))}px "Exo 2",Heebo,sans-serif`;x.fillStyle=`rgba(${L?C.g:C.c},${(L?.9:.55)*fade})`;x.fillText(r[i][0],P[0],P[1])}});
  const co=P2(),pt=[];for(let k=0;k<=24;k++){const u=k/24*TAU;pt.push([xc+.55*cos(u),y+.55*sin(u),0])}poly(co,pt);const L=prog>=.86?on:0;st(co,L?C.s:C.c,(.5+.45*L)*fade,1.8,L?6:0);
  if(pr(xc,y,0)){if(L)dot('s',P[0],P[1],K/P[2]*1.25,.75*L*fade);x.font=`700 ${Math.round(clamp(K/P[2]*.42,11,22))}px "Exo 2",Heebo,sans-serif`;x.fillStyle=`rgba(255,255,255,${(.6+.4*L)*fade})`;x.fillText(r[m],P[0],P[1])}
  if(prog>0&&prog<1&&pr(head,y,0))dot('g',P[0],P[1],16,fade)}};

/* ---- loop: on screen only, never stops while a chapter is open: 30 fps (20 on a phone while it scrolls). A slow computer gets a softer picture, not a frozen one ---- */
/* shared by the chapter background, the landing line and the cards: 0 normal, 1 slow computer, 2 very slow. Only steps up, after 1.5 s of slow frames in a row. */
const pace=window.bgPace={lv:0,bad:0,tick(ms){if(ms>500)return;pace.bad=ms>26?pace.bad+ms:Math.max(0,pace.bad-ms*1.5);if(pace.bad>1500&&pace.lv<2){pace.lv++;pace.bad=-2000}}};
let ch='',T=6,last=0,acc=0,seen=true,scrollAt=-1e9,raf=0,gap=17,scale=1,scaleAt=0;
function size(){W=innerWidth;H=Math.max(innerHeight,TOUCH?screen.height*.8:0);mob=W<760;D=Math.min(devicePixelRatio||1,mob?1.5:1)*scale;cv.width=Math.round(W*D);cv.height=Math.round(H*D);cv.style.height=H+'px';
 cx=mob?W*.5:W*.31;cy=mob?H*.6:H*.56;U=mob?Math.max(W*1.12,H*.5):Math.min(W*.8,H*1.35)}
function draw(){x.direction='ltr';x.setTransform(D,0,0,D,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;x.clearRect(0,0,W,H);x.globalCompositeOperation='lighter';x.lineCap=x.lineJoin='round';
 const k=ch,ox=cx,oy=cy,u=U;if(k==='lighting'||k==='intro'){cx=mob?W*.5:W*.4;cy=mob?H*.55:H*.5}if(mob&&k==='control')U*=.95;S[k](T);cx=ox;cy=oy;U=u}
function loop(now){raf=requestAnimationFrame(loop);const ms=now-last,dt=Math.min(.1,ms/1000);last=now;pace.tick(ms);if(document.getElementById("intro")||document.body.classList.contains("txon"))return;gap+=(Math.min(ms,100)-gap)*.03;if(gap>27&&now-scaleAt>2500&&scale>.55){scale-=.2;scaleAt=now;gap=17;size()}acc+=dt;if(acc<(TOUCH&&now-scrollAt<140?1/21:1/31))return;T+=acc;acc=0;draw()}
function run(){cancelAnimationFrame(raf);raf=0;if(!ch)return;if(RM||document.hidden||!seen){draw();return}last=performance.now();raf=requestAnimationFrame(loop)}
new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;run()}).observe(cv);
document.addEventListener('visibilitychange',run);
let rz;addEventListener('resize',()=>{if(TOUCH&&innerWidth===W)return;clearTimeout(rz);rz=setTimeout(()=>{size();if(ch)draw()},120)});
addEventListener('scroll',()=>{scrollAt=performance.now();veil.style.setProperty('--d',clamp(scrollY/(H*.45)).toFixed(2))},{passive:true});

/* ---- one still of a chapter's scene, for the cards on the landing page ---- */
const FR={intro:[.42,.42,1.05],lighting:[.5,.4,.95],loads:[.5,.36,1.08],pf:[.5,.34,.95],transformer:[.5,.36,.72],protection:[.5,.33,.98],vdrop:[.52,.37,.9],control:[.5,.42,1]};
window.chapterScene=(id,c,t,w,h,d)=>{if(!S[id])return;const k=[x,W,H,D,mob,cx,cy,U],f=FR[id];x=c.getContext('2d');W=w;H=h;D=d;mob=true;cx=w*f[0];cy=h*f[1];U=Math.max(w,h*1.35)*f[2];
 x.setTransform(d,0,0,d,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;x.clearRect(0,0,w,h);x.globalCompositeOperation='lighter';x.lineCap=x.lineJoin='round';x.direction='ltr';S[id](t);[x,W,H,D,mob,cx,cy,U]=k};

/* ---- follow the site's own page switching ---- */
function sync(){const v=document.querySelector('.view.on'),id=v?v.id.slice(2):'',k=S[id]?id:'';if(k===ch)return;ch=k;T=6;gap=17;scaleAt=performance.now();if(scale<1){scale=1;size()}cv.hidden=veil.hidden=!k;document.body.classList.toggle('chbg',!!k);veil.style.setProperty('--d',clamp(scrollY/(H*.45)).toFixed(2));if(k)draw();run()}
const mo=new MutationObserver(sync);document.querySelectorAll('.view').forEach(v=>mo.observe(v,{attributes:true,attributeFilter:['class']}));
size();sync();
})();
