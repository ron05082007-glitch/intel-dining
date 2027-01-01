/* Chapter 5: the live transformer. Same model as the scroll film (Blender, exported by export.py), same studio light, drawn with lib/real3d.js.
   Loaded by initT3D() in index.html after three.js and real3d.js. */
window.buildT3D=function(t3){
 const THREE=window.THREE,$=q=>document.querySelector(q),v=$('#t3v'),cv=$('#t3c'),lab=$('#t3l'),msg=$('#t3msg'),DIR='img/t3b/';
 const PH=!matchMedia('(hover:hover) and (pointer:fine)').matches&&Math.min(screen.width,screen.height)<700,RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
 let ren;try{ren=R3.renderer(cv,{exposure:.92,maxRatio:2})}catch(e){msg.textContent='הדפדפן לא תומך בתלת־ממד (WebGL).';return}
 // fog and background are written after the film curve, so this is the colour on the screen
 const BG=0x20252c,scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(36,1,.1,60);scene.background=new THREE.Color(BG);
 const S=R3.studio(ren);scene.environment=S.env;const L=R3.rig(scene,{center:[0,1.05,0],radius:2,shadow:PH?1024:2048});
 const aoMix={value:0},ao={ao:true,aoMix,sh:S.sh};
 // core sheets are far thinner than a pixel: stripes across the stack (u), faded out before they shimmer
 const lam=`float r3l=r3v.x*330.,r3w=fwidth(r3l);diffuseColor.rgb*=1.+.55*(texture2D(r3n,vec2(r3l/32.,.3)).r-.5)*.7*clamp(1.4-r3w*.6,0.,1.)+.35*(texture2D(r3n,vec2(r3v.x*9.,r3v.y*.12)).r-.5);`;
 const foil=`float r3t=fract(r3v.x/.0022),r3w=clamp(1.3-fwidth(r3v.x/.0022)*1.2,0.,1.);float r3c=mix(.3,1.-smoothstep(.22,.32,r3t)+smoothstep(.94,1.,r3t),r3w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.12,.05),r3c);`;
 const print=n=>{const t=new THREE.TextureLoader().load(DIR+n+'.png?v=2',()=>{wake=2});t.encoding=THREE.sRGBEncoding;t.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());return new THREE.MeshPhysicalMaterial({map:t,roughness:.38,polygonOffset:true,polygonOffsetFactor:-1})};
 const M=(n,o)=>R3.material(n,Object.assign({fresh:true},ao,o)),MAT={
  resin:M('resin',{color:[.255,.036,.017]}),resincut:M('resin',{color:[.36,.10,.045],roughness:.58,wear:{scale:24,grain:60,vary:.12,tint:.3,bump:.6}}),mesh:M('resin',{color:[.52,.21,.085],roughness:.48}),
  alu:M('aluminium'),alubar:M('aluminium'),aluv:M('aluminium',{wear:{stretch:[3,.25]}}),foil:M('foil'),hvfoil:M('foil',{wear:{extra:foil}}),bolt:M('steel',{color:[.62,.62,.60]}),galv:M('galvanised'),black:M('blackpaint'),rubber:M('rubber'),
  core:M('lamination',{color:[.13,.13,.135],roughness:.55,wear:{extra:lam,scratch:0}}),corebk:M('blackpaint',{color:[.02,.021,.023],wear:{extra:lam}}),tape:M('tape'),nomex:M('paper'),redins:M('insulator'),sleeve:M('sleeve',{color:[.235,.030,.016]}),grey:M('plastic'),
  varnish:M('paper',{color:[.66,.60,.47],roughness:.34,wear:{scale:3,tint:.12,bump:.2,stretch:[1,3]}}),steelp:M('paint',{color:[.30,.32,.33]}),
  sticker:print('warn'),label:print('label'),plate:print('plate')};
 MAT.steelp.side=THREE.DoubleSide;
 const INFO={core:['ליבה','פחי פלדה סיליקונית דקים ומבודדים זה מזה (למינציה). הליבה מובילה את השטף המגנטי בין הליפופים, והפחים הדקים מקטינים את זרמי המערבולת ואת הפסדי הליבה.'],
  lv:['ליפוף מתח נמוך (400 V)','צמוד לרגל הליבה, מרדיד אלומיניום. מעט כריכות וזרם גבוה, כ־1,804 A בעומס מלא.'],
  hv:['ליפוף מתח גבוה (22 kV)','מאלומיניום, עטוף מסביב לליפוף הנמוך ויצוק בשרף אפוקסי, שמשמש כבידוד ומגן מפני לחות ואבק. הרבה כריכות וזרם נמוך, כ־32.8 A.'],
  hvc:['חיבורי המתח הגבוה','מחברים את שלושת ליפופי המ״ג במשולש, ומשם לכבל הזנה מהרשת 22 kV.'],lvb:['פסי צבירה של המתח הנמוך','שלוש פאזות ואפס (חיבור כוכב), שמזינים את הלוח הראשי C.'],
  frame:['מסגרת הידוק','קורות פלדה שמהדקות את הליבה ואת הליפופים, ומחזיקות את השנאי בזמן קצר חשמלי ובהובלה.'],base:['בסיס וגלגלים','מאפשרים להזיז את השנאי לתוך חדר השנאים ולמקם אותו. בשנאי יבש אין מיכל שמן, והקירור הוא באוויר טבעי (AN).'],
  enc:['מעטפת','מעטפת מתכת עם תריסי אוורור: מגינה מפני מגע בחלקים חיים ומאפשרת זרימת אוויר לקירור. המעטפת כאן טיפוסית, לא מדף היצרן, והדופן הקדמית הוסרה כדי שאפשר יהיה לראות את השנאי.'],
  ins:['מבודדים ותומכים','מחזיקים את הליפופים במקומם ומבודדים אותם מהליבה ומהמסגרת.']};
 /* ---- geometry */
 const g=new THREE.Group();scene.add(g);const parts=[],G={},LX=[-.57,0,.57];
 const grp=n=>{const o=new THREE.Group();g.add(o);return G[n]=o};['low','top','conn','bus','hv0','hv1','hv2','lv0','lv1','lv2','cut0','cut2','enc'].forEach(grp);
 let list=null,wake=2;
 async function bin(n){const get=async f=>{const r=await fetch(DIR+f+'?v=2');if(!r.ok)throw Error(f+' '+r.status);return r.arrayBuffer()};
  if(self.DecompressionStream)try{const a=await get(n+'.bin.gz'),b=new Uint8Array(a);if(b[0]!==31||b[1]!==139)return a;return await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}catch(e){}
  return get(n+'.bin')}
 async function load(n){if(!list)list=await(await fetch(DIR+'t3.json?v=2')).json();const buf=await bin(n),made=[];
  for(const j of list[n]){const q=new THREE.BufferGeometry(),A=(t,o,c,s,nr)=>new THREE.BufferAttribute(new t(buf,o,j.n*s),s,nr);
   const P=new Uint16Array(buf,j.P,j.n*3),p=new Float32Array(j.n*3),U=new Uint16Array(buf,j.U,j.n*2),u=new Float32Array(j.n*2);
   for(let i=0;i<p.length;i++)p[i]=j.lo[i%3]+P[i]/65535*j.sz[i%3];for(let i=0;i<u.length;i++)u[i]=j.ul[i%2]+U[i]/65535*j.us[i%2];
   q.setAttribute('position',new THREE.BufferAttribute(p,3));q.setAttribute('uv',new THREE.BufferAttribute(u,2));q.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(buf,j.N,j.n*3),3,true));q.setAttribute('ao2',new THREE.BufferAttribute(new Uint8Array(buf,j.A,j.n*2),2,true));
   q.setIndex(new THREE.BufferAttribute(new(j.i4?Uint32Array:Uint16Array)(buf,j.I,j.t),1));q.computeBoundingSphere();made.push([j,q])}
  for(const[j,q]of made)for(const to of j.g==='hv'||j.g==='lv'?[0,1,2]:['']){const m=new THREE.Mesh(q,MAT[j.m]);m.castShadow=!(j.m==='sticker'||j.m==='label'||j.m==='plate'||j.m==='bolt'||j.m==='tape'||j.g==='lv'&&j.m==='nomex');m.receiveShadow=true;m.userData.p=j.p;if(j.g==='enc')m.renderOrder=1;G[j.g+to].add(m);parts.push(m)}
  R3.sharp(g,ren);wake=2}
 // floor of the studio: a finished picture (1024 px on 24 m), because a lit material on this many pixels cost a quarter of the drawing time
 const floorTx=()=>{const S=1024,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),n=document.createElement('canvas');n.width=n.height=256;const I=n.getContext('2d').createImageData(256,256),N=R3.noise().image.data;
  for(let i=0;i<65536;i++){const v=N[i*4];I.data[i*4]=I.data[i*4+1]=I.data[i*4+2]=v;I.data[i*4+3]=255}n.getContext('2d').putImageData(I,0,0);
  const g=x.createRadialGradient(S*.44,S*.56,0,S/2,S/2,S/2);g.addColorStop(0,'#7e8185');g.addColorStop(.22,'#8b8e92');g.addColorStop(.5,'#8d9094');g.addColorStop(1,'#707479');x.fillStyle=g;x.fillRect(0,0,S,S);
  x.globalCompositeOperation='soft-light';x.imageSmoothingQuality='high';for(const[z,a]of[[430,.15],[170,.07],[61,.06]]){x.globalAlpha=a;for(let i=0;i<S;i+=z)for(let k=0;k<S;k+=z)x.drawImage(n,i,k,z,z)}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());return t};
 const floor=new THREE.Mesh(new THREE.CircleGeometry(12,64),new THREE.MeshBasicMaterial({map:floorTx(),toneMapped:false}));floor.rotation.x=-Math.PI/2;floor.renderOrder=2;scene.add(floor);scene.fog=new THREE.Fog(scene.background,7,13);
 // the shadow on the floor fades out with distance, as under a large soft lamp
 const sh=new THREE.Mesh(new THREE.CircleGeometry(2.7,48),new THREE.ShadowMaterial({opacity:.55,depthWrite:false}));sh.material.onBeforeCompile=s=>{R3.shadow(s);s.vertexShader=s.vertexShader.replace('void main() {','varying vec2 r3p;void main() {r3p=position.xy;');s.fragmentShader='varying vec2 r3p;'+s.fragmentShader.replace('opacity * (','smoothstep(2.7,.5,length(r3p)) * opacity * (')};
 sh.rotation.x=-Math.PI/2;sh.position.y=.001;sh.receiveShadow=true;scene.add(sh);scene.fog=new THREE.Fog(scene.background,7,13);
 const soft=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return new THREE.CanvasTexture(c)};
 const patch=new THREE.Mesh(new THREE.PlaneGeometry(3,2.1),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,color:0,map:soft(128,96,x=>{x.filter='blur(9px)';x.fillStyle='rgba(0,0,0,.8)';x.fillRect(30,28,68,40)})}));patch.rotation.x=-Math.PI/2;patch.position.y=.002;scene.add(patch);
 /* ---- flux in the core and current in the low voltage windings */
 const dot=soft(64,64,x=>{const q=x.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(.3,'rgba(255,255,255,.75)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,64,64)});
 const pts=(n,c,s)=>{const q=new THREE.BufferGeometry(),a=new Float32Array(n*3);q.setAttribute('position',new THREE.BufferAttribute(a,3));const o=new THREE.Points(q,new THREE.PointsMaterial({map:dot,color:c,size:s,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false}));o.frustumCulled=false;o.renderOrder=5;g.add(o);return o};
 const NF=60,NC=36,ZB=.3575,ZT=1.7925,flux=pts(NF*2,0x2b9dff,.085),cur=pts(NC*3,0xffc93a,.055);cur.material.depthTest=true;
 const loops=[[-.57,0],[0,.57]].map(([a,b])=>{const q=[[a,ZB],[b,ZB],[b,ZT],[a,ZT]].map(p=>new THREE.Vector3(p[0],p[1],0)),c=new THREE.CurvePath();for(let i=0;i<4;i++)c.add(new THREE.LineCurve3(q[i],q[(i+1)%4]));return Array.from({length:1200},(_,i)=>c.getPointAt(i/1200))});
 /* ---- labels: text, place in the assembled unit, group it moves with */
 const labels=[];LX.forEach((x,i)=>labels.push({t:['1U','1V','1W'][i]+' · 22 kV',p:[x,1.44,.36],g:'hv'+i}));
 LX.forEach((x,i)=>labels.push({t:['2U','2V','2W'][i]+' · 400 V',p:[x-.06,2.13,-.21],g:'bus'}));labels.push({t:'2N',p:[.87,2.10,-.23],g:'bus'},{t:'ליבה',p:[-.66,1.83,.12],g:'top'},{t:'ליפוף מ״ג 22 kV',p:[.57,.95,.30],g:'hv2'},{t:'ליפוף מ״נ 400 V',p:[0,1.35,.20],g:'lv1',ex:.5});
 lab.innerHTML=labels.map(l=>`<span style="left:0;top:0">${l.t.replace(/(\d[A-Z] · )?[\d,]+ k?V/i,'<bdi dir="ltr">$&</bdi>')}</span>`).join('');const lel=[...lab.children];
 // label widths are read once, and again when the size or the font changes, never while drawing
 let lw=[];const widths=()=>{lw=lel.map(s=>s.offsetWidth||70);wake=2};if(document.fonts)document.fonts.ready.then(widths);
 /* ---- readout and controls */
 const KVA=1250,f=(x,d)=>x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}),Ih=KVA/(Math.sqrt(3)*22),Il=KVA/(Math.sqrt(3)*.4);
 $('#t3r').innerHTML=[['1,250 kVA','הספק נקוב'],['22 kV → 400 V','מתח ראשוני / משני'],[Ih.toFixed(1)+' A','זרם צד מ״ג'],[f(Il,0)+' A','זרם צד מ״נ'],['≈ 95 : 1','יחס כריכות (22,000 / 231)']].map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
 let ex=0,exT=0,cut=false,fl=true,rot=!RM,th=-.62,ph=.20,dist=4.5,distT=4.5;const got={};
 const need=async(n,b)=>{if(got[n])return got[n];b.setAttribute('aria-busy','true');try{return await(got[n]=load(n))}catch(e){got[n]=null;throw e}finally{b.removeAttribute('aria-busy')}};
 const showCut=()=>{G.cut0.visible=G.cut2.visible=cut;G.hv0.visible=G.hv2.visible=!cut;wake=2};G.cut0.visible=G.cut2.visible=G.enc.visible=false;
 const pr=(id,x)=>$(id).setAttribute('aria-pressed',x);pr('#t3rot',rot);
 $('#t3x').oninput=e=>{exT=e.target.value/100;wake=2};
 $('#t3cut').onclick=e=>{const b=e.currentTarget;cut=!cut;pr('#t3cut',cut);if(cut)need('cut',b).then(showCut,()=>{cut=false;pr('#t3cut',false)});else showCut()};
 $('#t3flux').onclick=()=>{fl=!fl;pr('#t3flux',fl);flux.visible=cur.visible=fl;wake=2};
 $('#t3enc').onclick=e=>{const on=!(e.currentTarget.getAttribute('aria-pressed')==='true'),b=e.currentTarget;pr('#t3enc',on);if(on)need('enc',b).then(()=>{G.enc.visible=b.getAttribute('aria-pressed')==='true';wake=2},()=>pr('#t3enc',false));else{G.enc.visible=false;wake=2}};
 $('#t3rot').onclick=()=>{rot=!rot;pr('#t3rot',rot);wake=2};
 /* ---- pointer: turn, pinch, tap */
 const ptr=new Map();let pinch=0,moved=false;const zoom=k=>{distT=Math.min(9,Math.max(1.7,distT*k));wake=2};
 v.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;v.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=false});
 v.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const q=ptr.get(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(Math.abs(e.clientX-q[0])+Math.abs(e.clientY-q[1])>2){moved=true;rot=false;pr('#t3rot',false)}
  if(ptr.size===1){th-=(e.clientX-q[0])*.008;ph=Math.min(1.35,Math.max(-.02,ph+(e.clientY-q[1])*.006))}else if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d}wake=2});
 const rc=new THREE.Raycaster(),mp=new THREE.Vector2(),shown=o=>{while(o){if(!o.visible)return false;o=o.parent}return true};
 const up=e=>{if(!ptr.delete(e.pointerId))return;if(ptr.size<2)pinch=0;if(moved||e.type==='pointercancel')return;const r=v.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);rc.setFromCamera(mp,cam);
  const h=rc.intersectObjects(parts.filter(shown),false)[0];if(h){const q=INFO[h.object.userData.p];$('#t3i').innerHTML=`<b>${q[0]}:</b> ${q[1]}`}};
 v.addEventListener('pointerup',up);v.addEventListener('pointercancel',up);v.addEventListener('wheel',e=>{e.preventDefault();zoom(1+e.deltaY*.001)},{passive:false});
 let vw=1,vh=1;function resize(){const w=v.clientWidth,h=v.clientHeight;if(!w)return;vw=w;vh=h;ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();widths()}t3.resize=resize;const pace=R3.pacer(ren,resize);new ResizeObserver(resize).observe(v);resize();
 /* ---- taking apart: leads out, top yoke up, HV coils off, LV coils part way, in this order */
 const seg=(a,b)=>{const u=Math.min(1,Math.max(0,(ex-a)/(b-a)));return u*u*(3-2*u)};
 function pose(){const a=seg(0,.28),t=seg(.16,.5),h=seg(.38,.86),l=seg(.66,1);
  G.conn.position.set(0,0,a*.75);G.bus.position.set(0,a*.12+t*1.55,-a*.75);G.top.position.y=t*.95+h*1.05;
  for(let i=0;i<3;i++){G['hv'+i].position.set(LX[i],h*1.42,0);G['lv'+i].position.set(LX[i],l*.42,0)}G.cut0.position.y=G.cut2.position.y=h*1.42;aoMix.value=Math.min(1,ex*1.6);return[a,t,h,l]}
 const tmp=new THREE.Vector3();let last=0,off=0,tC=0,seen=true,ready=false,rf=0;
 function go(){if(!rf&&seen&&!document.hidden){last=0;rf=requestAnimationFrame(loop)}}
 new IntersectionObserver(e=>{seen=e[e.length-1].isIntersecting;go()},{rootMargin:'60px'}).observe(v);document.addEventListener('visibilitychange',go);
 function loop(now){rf=0;if(!v.offsetParent||!seen||document.hidden)return;rf=requestAnimationFrame(loop);const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(!ready)return;
  if(rot&&!ptr.size){th+=dt*.22;wake=1}if(Math.abs(exT-ex)>.0005){ex+=(exT-ex)*(RM?1:1-Math.exp(-dt*7));wake=2}else ex=exT;if(Math.abs(distT-dist)>.001){dist+=(distT-dist)*(1-Math.exp(-dt*10));wake=1}
  if(fl&&!RM)wake=Math.max(wake,1);if(!wake)return;pace(dt*1000);frame(dt)}
 function frame(dt){
  const[,t,h,l]=pose();ren.shadowMap.autoUpdate=false;if(wake>1)ren.shadowMap.needsUpdate=true;wake=0;
  const e=Math.max(G.top.position.y,G.bus.position.y)/2,cy=1.05+e*.92,d=dist*(1+e*.62)*Math.max(1,1.25/cam.aspect);cam.position.set(Math.sin(th)*Math.cos(ph)*d,Math.max(.12,cy+Math.sin(ph)*d),Math.cos(th)*Math.cos(ph)*d);cam.lookAt(0,cy,0);scene.fog.near=d+.2;scene.fog.far=d+6.5;
  if(fl){off=(off+dt*.22)%1;tC+=dt*2.2;const a=flux.geometry.attributes.position,b=cur.geometry.attributes.position,open=G.top.position.y;
   for(let k=0;k<2;k++)for(let i=0;i<NF;i++){const q=loops[k][Math.floor((i/NF+off*(k?-1:1)+1)%1*1200)%1200];a.setXYZ(k*NF+i,q.x,q.y>ZT-.02?q.y+open:q.y,q.z)}a.needsUpdate=true;
   for(let c=0;c<3;c++)for(let i=0;i<NC;i++){const q=i/NC*Math.PI*2+tC*(c%2?1:-1);b.setXYZ(c*NC+i,LX[c]+Math.cos(q)*.196,.56+((i*7)%NC)/NC*1.02+l*.42,Math.sin(q)*.196)}b.needsUpdate=true;
   flux.material.opacity=.75+.2*t;cur.material.opacity=.95}
  ren.render(scene,cam);
  const w=vw,H=vh,box=[];labels.forEach((q,i)=>{const s=lel[i],o=G[q.g];tmp.set(...q.p);tmp.x+=o.position.x-(/^(hv|lv)/.test(q.g)?LX[+q.g[2]]:0);tmp.y+=o.position.y;tmp.z+=o.position.z;tmp.project(cam);const x=(tmp.x+1)/2*w,y=(1-tmp.y)/2*H,W=lw[i];
   const hide=tmp.z>1||q.ex&&h<q.ex&&!cut||x<W/2||x>w-W/2||y<24||y>H||box.some(r=>Math.abs(r[0]-x)<(r[2]+W)/2+3&&Math.abs(r[1]-y)<25);if(s._h!==hide)s.style.visibility=(s._h=hide)?'hidden':'';if(hide)return;box.push([x,y,W]);s.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`})}
 v.t3d=t3.dbg={get ready(){return ready},set(o){if(o.th!=null)th=o.th;if(o.ph!=null)ph=o.ph;if(o.ex!=null)ex=exT=o.ex;if(o.dist)dist=distT=o.dist;if(o.rot!=null)rot=o.rot;wake=2},frame:()=>frame(0),ren,scene,cam,L};
 got.main=load('main').then(()=>{msg.remove();ready=true;wake=2;go()},()=>{msg.textContent='לא הצלחתי לטעון את המודל. נסה לרענן את הדף.'})};
