/* רון's hologram over the opening film. Loaded by film() in index.html: RonHolo(introElement, filmVideo, isLeaving).
   The film is the clock: the voice follows it, and the figure folds only after the film has ended.
   img/ron-opening.mp4 holds the real footage: colour in the top half, its cut-out (alpha) in the bottom half.
   Source and notes: project files hologram-demo/. */
(()=>{
 const T_BEAM=.5,T_REV=1.2,T_ON=3.2,T0=2.6;   // T0: film second at which the clip starts, while the figure is still forming
 const SRC='img/ron-opening.mp4',GLOW=.8;
 // the spoken text, by film seconds
 const CAPS=[[2.6,'שלום, אני רון קפלן, וזה הפרויקט שלי:'],[6.2,'תכנון מערכת החשמל לחדר האוכל של אינטל ירושלים.'],[11.4,'כ־600 סועדים ביום, מטבח תעשייתי, חדרי קירור ומדיח.'],[15.6,'הכול צריך חשמל, בלי הפסקה.'],[18.4,'בואו נראה מאיפה הוא מגיע.'],[20.6,'']];
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=x=>x*x*(3-2*x);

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
 // Reads the packed clip. The room light left the face darker than the shirt, so the top is lifted a little.
 const SRCF=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D s;
 void main(){vec2 c=vec2(uv.x,1.-uv.y);float y=clamp(c.y*.5,.001,.498),m=smoothstep(.06,.94,texture(s,vec2(c.x,y+.5)).g);vec3 q=texture(s,vec2(c.x,y)).rgb;
  q=mix(q,(pow(q,vec3(.8))-.42)*1.35+.56,smoothstep(.66,.74,uv.y));o=vec4(clamp(q,0.,1.)*m,m);}`;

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

 const CSS=`#intro video.rhv{position:absolute;inset:0 auto auto 0;width:2px;height:2px;opacity:.01;z-index:0;pointer-events:none}
#intro canvas.rh{position:absolute;inset:0 auto auto 0;z-index:7;pointer-events:none;transition:opacity .3s}
#intro .rhs{position:absolute;z-index:8;height:34px;padding:0 12px;display:flex;align-items:center;gap:7px;border-radius:999px;border:1px solid #3cc8ff;background:rgba(4,14,26,.82);color:#fff;font:600 15px Heebo,sans-serif;direction:rtl;white-space:nowrap;cursor:pointer}
#intro .rhs::after{content:"";position:absolute;inset:-6px}#intro .rhs:focus-visible{outline:3px solid #3cc8ff;outline-offset:2px}
#intro .rhs svg{width:19px;height:19px;color:#3cc8ff;direction:ltr;flex:none}#intro .rhs.heard{width:34px;padding:0;justify-content:center}#intro .rhs.heard span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#intro .rhs .w,#intro .rhs[aria-pressed=true] .x{display:none}#intro .rhs[aria-pressed=true] .w{display:inline}
#intro .rhc{position:absolute;z-index:7;margin:0;padding:5px 12px;border-radius:10px;background:rgba(4,10,20,.84);color:#fff;font:500 17px/1.4 Heebo,sans-serif;direction:rtl;text-align:start;text-wrap:balance;pointer-events:none}
#intro .rhc:empty,#intro.diving .rhc,#intro.diving .rhs{display:none}#intro.diving .rh{opacity:0}
#intro.band .rhc{font-size:15px}#intro.side .rhc{font-size:15px;text-align:center}
#intro.rh-on .h-tl{opacity:0!important}
#intro.rh-fold.band .ttl,#intro.rh-fold.side .ttl,#intro.rh-fold.side .hubs{opacity:0}#intro.band .ttl,#intro.side .ttl,#intro.side .hubs{transition:opacity .5s}`;

 window.RonHolo=(el,film,leaving)=>{
  if(!document.getElementById('rhCss')){const s=document.createElement('style');s.id='rhCss';s.textContent=CSS;document.head.appendChild(s)}
  const cv=document.createElement('canvas'),cap=document.createElement('p'),btn=document.createElement('button'),RS=window.RonSound||{on:false,take:()=>document.createElement('video'),set(){},later(){},forget(){}},clip=RS.take('film');
  cv.className='rh';cv.setAttribute('aria-hidden','true');cap.className='rhc';btn.className='rhs';btn.type='button';btn.setAttribute('aria-pressed','false');btn.hidden=true;btn.style.display='none';
  btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/><path class="w" d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="x" d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>הפעל קול</span>';
  // in the page and with the attributes, because Safari is strict about both
  clip.className='rhv';clip.muted=true;clip.playsInline=true;clip.preload='auto';for(const a of['muted','playsinline','webkit-playsinline','disablepictureinpicture','disableremoteplayback'])clip.setAttribute(a,'');clip.setAttribute('aria-hidden','true');clip.tabIndex=-1;
  let h;try{h=new Holo(cv,480,640)}catch(e){return}   // no WebGL2: the film simply plays without the figure
  el.append(clip,cv,cap,btn);
  const small=matchMedia('(pointer:coarse)').matches||innerWidth<700,FOLD=small?1.8:2.8;
  let raf=0,last=0,on=RS.on,heard=false,r0=0,endAt=0,capT='',url='',W=0,H=0,M='',gone=false,t=0;
  function layout(){W=el.clientWidth;H=el.clientHeight;const c=el.classList;M=c.contains('band')?'band':c.contains('side')?'side':'';const bt=parseFloat(el.style.getPropertyValue('--bt'))||0;
   const top=M==='band'?10:M==='side'?8:14,fh=M==='band'?clamp(bt+34,120,230):M==='side'?clamp(H*.42,120,190):clamp(H*.35,190,320),px=fh*.4+(M?6:20);
   const w=Math.min(W,px+fh*.8),bh=fh*1.2+top;cv.style.width=w+'px';cv.style.height=bh+'px';h.size({w,h:bh,px,py:bh-top-fh*1.03,fh});
   const side=px+fh*.38,s=btn.style,q=cap.style;s.left=side+(M?6:12)+'px';s.top=(M==='band'?bt-44:top+fh-14)+'px';
   for(const k of['left','right','top','bottom','maxWidth','transform'])q[k]='';
   if(M==='band'){q.left=side+6+'px';q.right='12px';q.top='12px'}
   else if(M==='side'){q.left='50%';q.transform='translateX(-50%)';q.bottom='14px';q.maxWidth='62vw'}
   else{q.left='20px';q.top=top+fh*1.13+16+'px';q.maxWidth=Math.min(360,W-40)+'px'}}
  function state(T,F,now){const rev=Math.max(T_REV,r0),a=T-Math.max(T_BEAM,r0-.7),flick=a<0?0:a<.7?(Math.sin(a*70)>-.2?a/.7:.12):1,k=clamp((T-rev)/(T_ON-T_REV)),ds=endAt?clamp((now-endAt)/1000/FOLD)*1.6:0;
   return{pw:flick*(1-clamp(ds-1)/.6),beam:1-.75*clamp(ds-.3),rv:ease(k),ds,gl:k>0&&k<1?.55*(1-k)+.12:k>=1&&!endAt&&(T%4.3)<.22?.7:0}}
  function sound(v){on=v;clip.muted=!v;btn.setAttribute('aria-pressed',v);btn.querySelector('span').textContent=v?'השתק':'הפעל קול'}
  btn.onkeydown=e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation()};   // Space on the page itself means "skip"
  sound(on);clip.muted=true;                                  // silent until its turn comes, see frame()
  // the browser wants a touch first: go on silently, and speak at the first touch
  const refused=e=>{if(e.name!=='NotAllowedError'||!on||gone)return;sound(false);RS.later(()=>{if(!gone&&!film.ended){sound(true);clip.play().catch(refused)}})};
  btn.onclick=e=>{e.stopPropagation();btn.classList.add('heard');sound(!on);RS.set(on);if(!on)return;
   clip.play().catch(()=>{});                                // an iPhone lets a clip speak only if the press itself started it; frame() pauses it again if needed
   if(!heard){heard=true;if(film.currentTime>T0&&!film.ended){r0=0;film.currentTime=.1;clip.currentTime=0}}};   // first press: from the beginning, so no word is missed
  let tried=0;const wakeClip=now=>{tried=now;clip.play().catch(()=>{})};
  // where the phone refuses to start videos by itself (Low Power Mode), the first touch starts both
  const touch=()=>{if(gone||leaving()||el.classList.contains('gated'))return;if(!film.ended&&film.paused)film.play().catch(()=>{});if(!r0&&url!=='wait')wakeClip(performance.now())};
  el.addEventListener('touchend',touch,true);el.addEventListener('click',touch,true);
  function frame(now){raf=requestAnimationFrame(frame);
   if(!el.isConnected||!film.isConnected){destroy();return}
   if(now-last<30)return;last=now;                           // the clip has 30 pictures a second
   const T=film.currentTime,F=film.duration||24.2,out=leaving();
   if(out){clip.pause();return}
   if(film.ended&&!r0){destroy();return}
   if(film.ended&&!endAt){endAt=now;clip.pause();el.classList.add('rh-fold')}
   // an iPhone loads no picture of a video before it is told to play, so start it (silent) and pause it again below
   if(!r0){if(clip.readyState<2){if(url!=='wait'&&clip.paused&&now-tried>700)wakeClip(now);return}r0=Math.max(.01,T)}
   if(btn.hidden&&T>T_REV){btn.hidden=false;btn.style.display='';el.classList.add('rh-on')}
   const at=T-T0,run=!film.paused&&!film.seeking&&film.readyState>2&&at>=0&&!film.ended&&at<clip.duration-.1;
   if(!clip.seeking&&at>0&&at<clip.duration-.1&&Math.abs(clip.currentTime-at)>.5)clip.currentTime=at;
   if(run){if(clip.muted===on)clip.muted=!on;if(clip.paused){const v=on;clip.play().then(()=>{if(v&&on)heard=true},refused)}}if(!run&&!clip.paused&&clip.readyState>1){clip.pause();if(at<0&&clip.currentTime>.05)clip.currentTime=0}
   let c='';if(!film.ended)for(const x of CAPS)if(T>=x[0])c=x[1];if(c!==capT)cap.textContent=capT=c;
   const m=el.classList.contains('band')?'band':el.classList.contains('side')?'side':'';if(m!==M||el.clientWidth!==W||el.clientHeight!==H)layout();
   t+=.033;const s=state(T,F,now);try{h.draw(t,s,clip)}catch(e){viaBlob();return}
   if(endAt&&s.ds>=1.6)destroy()}
  // the iPhone's own full-screen player shows only the film: the voice, if it is on, goes on with it and stops when it is paused
  const hold=()=>clip.pause(),away=()=>{if(document.hidden)clip.pause()};film.addEventListener('pause',hold);document.addEventListener('visibilitychange',away);
  function destroy(){if(gone)return;gone=true;RS.forget();document.removeEventListener('visibilitychange',away);cancelAnimationFrame(raf);clip.pause();clip.removeAttribute('src');clip.load();if(url.startsWith('blob:'))URL.revokeObjectURL(url);film.removeEventListener('pause',hold);el.removeEventListener('touchend',touch,true);el.removeEventListener('click',touch,true);for(const x of[clip,cv,cap,btn])x.remove();el.classList.remove('rh-on','rh-fold');h.gl.getExtension('WEBGL_lose_context')?.loseContext()}
  // Straight from the file: Safari's engine may refuse a video held in a blob. The blob is only for a host
  // where WebGL is not allowed to read the pictures of the file itself.
  const viaBlob=()=>{if(url||gone){destroy();return}url='wait';r0=0;clip.pause();fetch(SRC).then(r=>r.ok?r.blob():Promise.reject(r.status)).then(b=>{if(!gone)clip.src=url=URL.createObjectURL(b)}).catch(destroy)};
  clip.onerror=viaBlob;clip.src=SRC;
  layout();raf=requestAnimationFrame(frame)}
})();
