/* רון at the opening of every chapter, in real colours: speaks once, then folds into a small button.
   Loaded by index.html. Clips: img/ch1.mp4 ... ch8.mp4, real footage, colour in the top half and its cut-out (alpha) in the bottom half.
   A clip is loaded only when its chapter opens, and nothing is drawn while the figure is folded or off screen.
   Sound is on unless the visitor muted it: see RonSound in index.html. */
(()=>{
 const RS=window.RonSound||{on:false,take:()=>document.createElement('video'),set(){},later(){},forget(){}};
 const GLOW=0,G_IN=1.1,G_OUT=1.4;
 // the spoken text of each chapter, by clip seconds
 const SAY={
  intro:[[0,'לפני שמתכננים חשמל, צריך להבין איך המקום עובד.'],[4.5,'בואו נעשה סיבוב.']],
  lighting:[[0,'238 גופי תאורה.'],[3.2,'היכנסו לאולם ותדליקו אותם בעצמכם.']],
  loads:[[0,'812 קילו־וואט מחוברים.'],[3.6,'לחצו על כל מעגל ותראו את החישוב.']],
  pf:[[0,'דווקא בלילה, כשרק הקירור עובד, מקדם ההספק יורד.'],[5.35,'הקבלים מתקנים את זה.']],
  transformer:[[0,'זה הלב של המערכת: 1,250 קילו־וולט־אמפר.'],[5.4,'אפשר לפרק אותו ולהציץ פנימה.']],
  protection:[[0,'מה קורה כשיש קצר?'],[2.5,'תיצרו אחד ותראו את המבטח קופץ.']],
  vdrop:[[0,'ככל שהכבל ארוך יותר, מגיע פחות מתח.'],[4.4,'כאן בודקים שלא עברנו שלושה אחוזים.']],
  control:[[0,'זה המוח של המדיח.'],[2.35,'הפעילו את הסולם ותראו את המכונה מגיבה.']]};
 const IDS=Object.keys(SAY),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=x=>x*x*(3-2*x),RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(!window.WebGL2RenderingContext)return;   // no WebGL2: the chapters stay as they were

 /* ---------- shaders ---------- */
 const HEAD=`#version 300 es
 precision highp float;precision highp int;
 float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
 // when each cell of the figure breaks away, 0..1. The shader and the particles must agree on it.
 const vec2 CELLS=vec2(120.,160.);
 float leave(vec2 c){return .3*h1(c+7.)+.35*vn(c/14.)+.35*(c.y/CELLS.y);}
 `;
 const VQ=HEAD+`in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0,1);}`;

 // Projector, light cone and floor.
 const BG=HEAD+`in vec2 uv;out vec4 o;uniform vec2 R,P;uniform float H,t,pw,fill,ds,fl;
 void main(){vec2 q=(uv*R-P)/H;float a=0.;vec3 c=vec3(0);
  float r=length(q*vec2(1.,3.6));
  float ring=smoothstep(.012,.0,abs(r-.2))+.6*smoothstep(.008,.0,abs(r-.25))*step(.3,fract(atan(q.y*3.6,q.x)*1.91+t*.12))+.35*smoothstep(.007,.0,abs(r-.32))*step(.5,fract(atan(q.y*3.6,q.x)*3.82-t*.08));
  float core=exp(-r*r*70.);
  c+=(ring*.8*vec3(.24,.78,1.)+core*vec3(.75,.95,1.)+exp(-r*4.2)*.3*vec3(.1,.5,.9));
  if(q.y>0.){float w=.05+q.y*.52,x=q.x/w;float e=smoothstep(1.,.35,abs(x));
   float st=.55+.45*vn(vec2(x*9.+sin(t*.3),t*.5));
   c+=vec3(.12,.55,.95)*e*st*exp(-q.y*1.9)*.55*fill;}
  else{float z=-q.y+.02;vec2 f=vec2(q.x/(z+.12),.16/(z+.0))*3.;vec2 g=abs(fract(f)-.5),fw=fwidth(f);
   float l=max(smoothstep(fw.x*1.3,0.,.5-g.x),smoothstep(fw.y*1.3,0.,.5-g.y));
   c+=vec3(.1,.45,.8)*l*.5*fl*smoothstep(0.,.07,-q.y)*exp(-length(q*vec2(1.2,2.2))*2.4);}
  c+=vec3(.5,.85,1.)*exp(-r*6.)*ds*.6;
  c*=pw;o=vec4(c,max(c.b,c.g)*.35);}`;

 const VH=HEAD+`in vec2 a;out vec2 uv;uniform vec2 R;uniform vec4 B;const float M=.22;
 void main(){vec2 q=a*.5+.5;uv=q*(1.+2.*M)-M;gl_Position=vec4((B.xy+uv*B.zw)/R*2.-1.,0,1);}`;
 const HOLO=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D s;uniform float t,rv,ds,k,gl,pxh;
 vec4 S(vec2 u,float l){return textureLod(s,clamp(u,0.,1.),l);}
 void main(){vec2 u=uv;
  float row=floor(u.y*46.),tk=floor(t*14.);
  float gg=step(1.-.1*gl,h1(vec2(row,tk)))*(h1(vec2(tk,row))-.5);u.x+=gg*.16*gl;
  u.x+=sin(u.y*40.+t*3.)*.0006;
  vec2 b=step(vec2(0),u)*step(u,vec2(1));float in1=b.x*b.y;
  vec2 cell=floor(u*CELLS);
  float ab=.0035+.012*gl;
  vec4 c=S(u,0.);float cr=S(u+vec2(ab,0),0.).r,cb=S(u-vec2(ab,0),0.).b;
  float wob=.04*vn(vec2(u.x*26.,t*4.));
  float d=rv*1.12-u.y-wob;float vis=step(0.,d);
  float gone=ds-leave(cell);vis*=step(gone,0.);
  float al=c.a*in1*vis*smoothstep(.0,.2,u.y);
  vec3 nat=c.a>0.?vec3(cr,c.g,cb)/max(c.a,.02):vec3(0);nat=min(nat,1.2);
  float L=dot(nat,vec3(.3,.59,.11));
  vec3 cy=mix(vec3(.01,.11,.23),vec3(.34,.90,1.12),pow(L,.72))+vec3(.75,.95,.95)*pow(L,2.4)*.75;
  vec3 col=mix(nat*vec3(.9,1.,1.08)+vec3(0,.02,.05),cy,k);
  float rim=clamp(1.-S(u,3.2).a,0.,1.);col+=vec3(.25,.8,1.)*rim*(.55+.5*k);
  float y=uv.y*pxh;float line=.5+.5*cos(y*6.2832/4.);
  col*=1.-(.12+.2*k)*(1.-line);
  float sweep=fract(uv.y*.7-t*.16);col*=1.+.45*smoothstep(.93,1.,sweep)*k;
  col*=1.+(h1(uv*pxh+tk)-.5)*.18*k;
  col*=.95+.05*sin(t*31.)*sin(t*7.3)-.25*gl*h1(vec2(tk,2.));
  float front=exp(-abs(d)*55.)*step(rv,.995)*c.a*in1;
  float ember=smoothstep(-.09,0.,gone)*step(gone,0.)*step(.001,ds);
  col+=vec3(.5,.9,1.)*ember*1.1;
  float den=al*mix(.96,.86,k);
  vec3 outc=col*den+vec3(.6,.95,1.)*front*1.2;
  float edge=smoothstep(-.22,.0,min(min(uv.x,1.-uv.x),min(uv.y+.05,1.-uv.y)));
  float hv=smoothstep(-.1,.1,d)*(1.-smoothstep(.1,.8,ds));
  outc+=vec3(.08,.42,.75)*(S(uv,5.).a*.6+S(uv,6.).a*.5)*(1.-al)*edge*hv*.6*smoothstep(-.05,.3,uv.y);
  o=vec4(outc,den);}`;

 // One point per cell: rises out of the projector, later streams down the traces to the chapter nodes.
 const VP=HEAD+`in vec2 g;uniform sampler2D s;uniform vec2 R,P;uniform vec4 B;uniform float t,rv,ds,dpr,bus,nn;uniform vec2 N[8];out vec4 v;
 void main(){vec2 c=(g+.5)/CELLS;vec4 q=textureLod(s,c,1.);float h=h1(g+3.),h2=h1(g+11.),h3=h1(g+29.);
  vec2 home=B.xy+c*B.zw,p=home;float a=0.,sz=1.5;
  vec3 col=mix(vec3(.2,.7,1.),vec3(.85,.97,1.),h);
  if(ds<=0.){float e=clamp((rv*1.12-c.y)/.3+.75+.25*h,0.,1.);
   if(rv<1.&&e>0.&&e<1.&&h2>.35){float f=e*e*(3.-2.*e);p=mix(P,home,vec2(pow(f,1.6),f));p.x+=sin(f*9.+h*6.28)*B.z*.06*(1.-f);a=.75*smoothstep(0.,.1,e);}}
  else{float e=(ds-leave(g))*(.85+.3*h);
   if(e>0.&&e<1.){
    float A=.46;
    if(e<A){float f=e/A;vec2 dr=vec2((h-.5)*.55+(c.x-.5)*.5,.16*h2+.05)*B.w;vec2 m=home+dr;m+=vec2(vn(vec2(h*40.,t))-.5,vn(vec2(t,h2*40.))-.5)*B.w*.1;
     p=mix(mix(home,m,f),mix(m,P,f),smoothstep(0.,1.,f));a=.95;sz=1.5+h3;}
    else if(nn>.5){float f=(e-A)/(1.-A);vec2 T=N[int(floor(h3*7.999))];float j=(h2-.5)*5.*dpr;
     float l1=P.y-bus,l2=abs(T.x-P.x),l3=bus-T.y,x=f*(l1+l2+l3);
     if(x<l1)p=vec2(P.x+j,P.y-x);else if(x<l1+l2)p=vec2(P.x+sign(T.x-P.x)*(x-l1),bus+j);else p=vec2(T.x+j,bus-(x-l1-l2));
     a=1.;sz=1.7;col=mix(col,vec3(1.,.8,.35),step(.86,h));}
   }}
  a*=step(.35,q.a);v=vec4(col*a,0.);
  gl_Position=a>0.?vec4(p/R*2.-1.,0,1):vec4(9,9,9,1);gl_PointSize=sz*dpr;}`;
 const FP=`#version 300 es
 precision highp float;in vec4 v;out vec4 o;void main(){float d=length(gl_PointCoord-.5);o=v*smoothstep(.5,.15,d);}`;
 // Reads the packed clip. The room light left the face darker than the shirt, so the top is lifted a little more (most of it is done in the clip).
 const SRCF=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D s;
 void main(){vec2 c=vec2(uv.x,1.-uv.y);float y=clamp(c.y*.5,.001,.498),m=smoothstep(.06,.94,texture(s,vec2(c.x,y+.5)).g);vec3 q=texture(s,vec2(c.x,y)).rgb;
  q=mix(q,(pow(q,vec3(.8))-.42)*1.35+.56,smoothstep(.66,.74,uv.y)*.35);o=vec4(clamp(q,0.,1.)*m,m);}`;

 class Holo{
  constructor(cv,w,h){this.cv=cv;this.w=w;this.h=h;
   const gl=this.gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});if(!gl)throw Error('no webgl2');
   this.pS=this.prog(VQ,SRCF,'a');this.pBg=this.prog(VQ,BG,'a');this.pH=this.prog(VH,HOLO,'a');this.pP=this.prog(VP,FP,'g');
   this.quad=this.buf([-1,-1,1,-1,-1,1,1,1]);const g=[];for(let y=0;y<160;y++)for(let x=0;x<120;x++)g.push(x,y);this.grid=this.buf(g);this.n=g.length/2;
   this.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,gl.RGBA8,w,h);this.par(gl.LINEAR_MIPMAP_LINEAR);
   this.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tex,0);
   this.vt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.vt);this.par(gl.LINEAR)}
  par(min){const gl=this.gl;for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,min],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
  buf(a){const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return b}
  prog(v,f,at){const gl=this.gl,p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
   gl.bindAttribLocation(p,0,at);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k]=gl.getUniformLocation(p,k)}return{p,u}}
  use(P,b){const gl=this.gl;gl.useProgram(P.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);return P.u}
  source(v){const gl=this.gl;if(v.readyState<2)return;
   gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.viewport(0,0,this.w,this.h);gl.disable(gl.BLEND);this.use(this.pS,this.quad);
   gl.bindTexture(gl.TEXTURE_2D,this.vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.generateMipmap(gl.TEXTURE_2D)}
  // css px, y from the bottom: px,py projector; fh figure height
  size(l){const c=this.cv,d=this.d=Math.min(devicePixelRatio||1,1.75);c.width=Math.round(l.w*d);c.height=Math.round(l.h*d);this.l=l}
  draw(t,s,v){const gl=this.gl,d=this.d,l=this.l;if(!l||!this.cv.width)return;const W=this.cv.width,H=this.cv.height,fh=l.fh*d,fw=fh*.75,P=[l.px*d,l.py*d],B=[P[0]-fw/2,P[1]+fh*.03,fw,fh];
   if(s.pw>0)this.source(v);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindTexture(gl.TEXTURE_2D,this.tex);
   let u=this.use(this.pBg,this.quad);gl.uniform2f(u.R,W,H);gl.uniform2fv(u.P,P);gl.uniform1f(u.H,fh);gl.uniform1f(u.t,t);gl.uniform1f(u.pw,s.pw);gl.uniform1f(u.fill,s.beam);gl.uniform1f(u.fl,0);gl.uniform1f(u.ds,clamp(s.ds)*clamp(1.6-s.ds));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   if(s.rv>0&&s.ds<1.05){u=this.use(this.pH,this.quad);gl.uniform2f(u.R,W,H);gl.uniform4fv(u.B,B);gl.uniform1f(u.t,t);gl.uniform1f(u.rv,s.rv);gl.uniform1f(u.ds,s.ds);gl.uniform1f(u.k,GLOW);gl.uniform1f(u.gl,s.gl);gl.uniform1f(u.pxh,l.fh);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
   if((s.rv>0&&s.rv<1)||(s.ds>0&&s.ds<2)){u=this.use(this.pP,this.grid);gl.uniform2f(u.R,W,H);gl.uniform2fv(u.P,P);gl.uniform4fv(u.B,B);gl.uniform1f(u.t,t);gl.uniform1f(u.rv,s.rv);gl.uniform1f(u.ds,s.ds);gl.uniform1f(u.dpr,d);gl.uniform1f(u.bus,0);gl.uniform1f(u.nn,0);gl.drawArrays(gl.POINTS,0,this.n)}}
 }

 // The room for the figure is always there, so the page never jumps when it appears or folds.
 const CSS=`.chead.hc>:is(.k,h1,p){max-width:calc(100% - var(--hw))}.chead.hc{--hw:150px;--hb:104px;padding-bottom:12px}
.chead.hc::after{transition:opacity .5s}.chead.hc-on::after{opacity:0}
.chead canvas.hgc{position:absolute;left:0;bottom:var(--hb);pointer-events:none;opacity:0;transform:none!important;transition:opacity .3s!important;--m:linear-gradient(90deg,#000 calc(100% - 34px),transparent);-webkit-mask:var(--m);mask:var(--m)}.chead.hc-on canvas.hgc{opacity:1}
.hgr{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:76px;margin-top:16px}
.hgr p.hgs{margin:0;padding:8px 14px;border-radius:14px 14px 14px 4px;background:rgba(9,28,42,.92);border:1px solid rgba(60,200,255,.45);color:#fff;font:500 17px/1.45 Heebo,sans-serif;text-wrap:balance}.hgr p.hgs:empty{display:none}
.hgr button{flex:none;margin-inline-start:auto;min-height:44px;display:flex;align-items:center;gap:8px;padding:0 16px;border-radius:999px;border:1px solid #3cc8ff;background:rgba(4,14,26,.82);color:#fff;font:600 16px Heebo,sans-serif;white-space:nowrap;cursor:pointer}
.hgr button:hover{background:rgba(60,200,255,.16)}.hgr button:focus-visible{outline:3px solid #3cc8ff;outline-offset:2px}
.hgr svg{width:20px;height:20px;color:#3cc8ff;direction:ltr;flex:none}.hgr button .w,.hgr button[aria-pressed=true] .x{display:none}.hgr button[aria-pressed=true] .w{display:inline}
.hgr .hga,.hc-on .hgr .hgp{display:none}.hc-on .hgr .hga{display:flex}
video.hgv{position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:0}
@media(min-width:900px){.chead.hc{--hw:270px;--hb:0px;min-height:330px}.hgr{margin-inline-end:var(--hw);justify-content:flex-start}.hgr button{margin-inline-start:0}}
@media(max-width:899px){.chead.hc p:not(.hgs){font-size:16.5px}}
@media(max-width:380px){.chead.hc{--hw:128px}}
@media print{.hgr,canvas.hgc{display:none!important}}`;
 document.head.appendChild(Object.assign(document.createElement('style'),{id:'hgCss',textContent:CSS}));
 const SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/><path class="w" d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="x" d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
 const ME='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.6" fill="currentColor"/><path d="M5 18c0-4 3-6 7-6s7 2 7 6z" fill="currentColor"/><path d="M3 21h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
 const box={};
 for(const id of IDS){const hd=document.querySelector('#v-'+id+' .chead');if(!hd)continue;hd.classList.add('hc');
  const r=document.createElement('div');r.className='hgr';r.innerHTML=`<p class="hgs"></p><button type="button" class="hga" aria-pressed="false">${SPK}<span>הפעל קול</span></button><button type="button" class="hgp">${ME}<span>הפעל את ההסבר של רון</span></button>`;hd.append(r);
  box[id]={hd,say:r.querySelector('.hgs'),snd:r.querySelector('.hga')};
  box[id].snd.onclick=()=>{sound(!on);RS.set(on);if(!on)return;if(!heard){heard=true;clip.currentTime=0}clip.play().catch(()=>{})};   // first press: from the beginning, so no word is missed
  r.querySelector('.hgp').onclick=()=>start(id,true)}
 let cv;const canvas=()=>{cv?.remove();cv=document.createElement('canvas');cv.className='hgc';cv.setAttribute('aria-hidden','true');
  // the graphics card dropped the picture: a new canvas, and the figure goes on
  cv.addEventListener('webglcontextlost',()=>{h=null;canvas();if(ph==='off'||lost++>3)return stop();try{h=new Holo(cv,480,640)}catch(e){return stop()}box[cur].hd.append(cv);layout()},{once:true})};
 // one video for all chapters: once a press has let it speak, an iPhone lets it speak in the next chapters too
 const clip=RS.take('chapters');clip.className='hgv';clip.muted=true;clip.playsInline=true;clip.preload='auto';for(const a of['muted','playsinline','webkit-playsinline','disablepictureinpicture','disableremoteplayback'])clip.setAttribute(a,'');clip.setAttribute('aria-hidden','true');clip.tabIndex=-1;
 let h=null,lost=0,bad=0,cur='',ph='off',t=0,out=0,last=0,raf=0,on=false,heard=false,vis=false,wait=0,tried=0,slow=0,W=0,H=0,file='',blob='',txt='';
 function sound(v){on=v;clip.muted=!v;for(const k in box){const b=box[k].snd;b.setAttribute('aria-pressed',v);b.querySelector('span').textContent=v?'השתק':'הפעל קול'}}
 function layout(){const hd=box[cur].hd;W=hd.clientWidth;H=hd.clientHeight;const wide=innerWidth>=900,hw=parseFloat(getComputedStyle(hd).getPropertyValue('--hw')),row=wide?0:hd.querySelector('.hgr').offsetHeight+6;
  hd.style.setProperty('--hb',row+'px');
  const w=hw+(wide?50:22),bh=H-row+(wide?0:4),fh=Math.min(bh-14,(hw-(wide?10:4))/.66,340);
  cv.style.width=w+'px';cv.style.height=bh+'px';h.size({w,h:bh,px:w/2-(wide?0:4),py:fh*.085,fh})}
 canvas();
 function start(id,pressed){stop();cur=id;try{h=h||new Holo(cv,480,640)}catch(e){if(++bad>2)fail();else canvas();return}
  box[id].hd.append(cv);if(!clip.isConnected)document.body.append(clip);
  file='img/ch'+(IDS.indexOf(id)+1)+'.mp4';drop();sound(RS.on);clip.src=file;ph='wait';t=out=slow=tried=0;vis=true;io.observe(box[id].hd);
  if(pressed)begin();else{clearTimeout(wait);wait=setTimeout(ready,250)}}
 // the opening film, the change of chapter and the presentation come first
 function ready(){if(ph!=='wait')return;if(document.getElementById('intro')||document.querySelector('#warp.on,#pres.on')||document.hidden){wait=setTimeout(ready,250);return}begin()}
 function begin(){ph='play';txt='';box[cur].hd.classList.add('hc-on');layout();play();last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}
 function play(){tried=performance.now();const v=on;clip.play().then(()=>{if(v&&on)heard=true},e=>{if(e.name!=='NotAllowedError'||!on)return;
  sound(false);clip.play().catch(()=>{});RS.later(()=>{if(ph!=='play')return;sound(true);if(!heard)clip.currentTime=0;play()})})}   // the browser wants a touch first: silent until then
 function drop(){if(blob){URL.revokeObjectURL(blob);blob=''}}
 function stop(){clearTimeout(wait);RS.forget();cancelAnimationFrame(raf);clip.pause();if(cur){io.unobserve(box[cur].hd);box[cur].hd.classList.remove('hc-on');box[cur].say.textContent=''}ph='off'}
 function fail(){stop();for(const k in box){box[k].hd.classList.remove('hc');box[k].hd.querySelector('.hgr').remove()}cv.remove();mo.disconnect()}
 const io=new IntersectionObserver(es=>{const e=es[es.length-1],old=vis,begun=clip.currentTime>1||ph==='out';
  // to begin, half of the header has to be on screen; once begun, any part of it is enough
  vis=e.isIntersecting&&(begun||e.intersectionRect.height>=Math.min(e.boundingClientRect.height*.5,innerHeight*.4));
  if(!vis){clip.pause();if(!begun&&clip.currentTime)clip.currentTime=0}else if(!old&&(ph==='play'||ph==='out')){last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}},{threshold:[0,.1,.2,.3,.4,.5,.6,.8,1]});
 function frame(now){if(!vis||document.hidden){clip.pause();return}
  raf=requestAnimationFrame(frame);if(now-last<30)return;const dt=last?Math.min(.1,(now-last)/1000):.03;last=now;t+=dt;
  if(document.querySelector('#pres.on')){stop();return}
  const hd=box[cur].hd;if(hd.clientWidth!==W||hd.clientHeight!==H)layout();
  const s={pw:1,beam:1,rv:1,ds:0,gl:t%5.7<.2?.6:0};
  if(ph==='play'){const T=clip.currentTime,ok=clip.readyState>1,q=clamp(T/G_IN);
   if(clip.paused&&!clip.ended&&now-tried>700)play();
   if(ok&&!clip.paused)slow=0;else if((slow+=dt)>12){if(blob)stop();else viaBlob();return}              // the phone or the network refused: the button stays
   s.pw=ok?1:.5+.1*Math.sin(t*9);s.rv=ok?ease(q):0;if(q<1)s.gl=.35*(1-q);
   let c='';for(const a of SAY[cur])if(T>=a[0])c=a[1];if(c!==txt)box[cur].say.textContent=txt=c;
   if(clip.ended||clip.duration&&T>clip.duration-.08){ph='out';clip.pause()}}
  else{out+=dt;const q=clamp(out/G_OUT);s.ds=q*1.6;s.pw=1-.8*q;s.beam=1-q;if(q>=1){stop();return}}
  try{h.draw(t+3,s,clip)}catch(e){viaBlob()}}
 // only where WebGL may not read the pictures of the file itself
 function viaBlob(){if(blob){fail();return}const f=file;cancelAnimationFrame(raf);clip.pause();
  fetch(f).then(r=>r.ok?r.blob():Promise.reject(r.status)).then(b=>{if(f!==file||ph==='off')return;slow=0;clip.src=blob=URL.createObjectURL(b);begin()}).catch(()=>{if(f===file)stop()})}
 clip.onerror=()=>{if(ph!=='off'&&!blob)viaBlob();else stop()};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&vis&&(ph==='play'||ph==='out')){cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}});
 // a chapter opens when its section gets the class "on"
 let open='';const look=()=>{const v=document.querySelector('.view.on'),id=v?v.id.slice(2):'';if(id===open)return;open=id;stop();if(box[id]&&!RM)start(id)};
 const mo=new MutationObserver(look);document.querySelectorAll('.view').forEach(v=>mo.observe(v,{attributes:true,attributeFilter:['class']}));look();
})();
