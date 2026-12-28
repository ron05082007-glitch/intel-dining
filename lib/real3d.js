/* Shared look for every live 3D view of the site (three.js r128, window.THREE must be loaded first).
   R3.renderer(canvas, opts)          -> new renderer: sRGB output, ACES film curve, physical lights, soft shadows, pixel ratio up to 2
   R3.studio(ren, opts)               -> {env, sh, dispose()}: environment map of the studio of the Blender films (large soft lamps), and its diffuse light (pass sh to R3.material)
   R3.rig(scene, opts)                -> {key, fill, rim, dispose()}: warm key with soft shadow, weak cool fill, rim from behind
   R3.material(name, opts)            -> physical material by name (R3.list), roughness always varied, bump, optional wear; cached per name
   R3.wear(material, opts)            -> adds roughness variation, bump and occlusion attribute to any Standard/Physical material
   R3.shadow(shader)                  -> for onBeforeCompile: soft shadow edge with 9 reads instead of 17
   R3.sharp(object, ren)              -> maximum anisotropy on every texture below object
   R3.pacer(ren, resize, opts)        -> pace(ms): lowers the pixel ratio step by step while pictures take longer than opts.limit (20 ms)
   R3.dispose(object)                 -> frees geometry, materials and textures below object
   zUp:true in opts turns the studio and the rig for scenes with z up. Nothing here changes THREE itself or a renderer it is given. */
(()=>{
 if(window.R3)return;
 const T=()=>window.THREE;
 /* ---- small repeating noise pictures, made once and shared. R: broad stains, G and B: slope of the fine grain along u and v, A: scratches */
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 function lattice(n){const a=new Float32Array(n*n);for(let i=0;i<a.length;i++)a[i]=rnd();return(x,y)=>{const i=Math.floor(x),j=Math.floor(y),q=t=>t*t*(3-2*t),u=q(x-i),v=q(y-j),g=(p,r)=>a[((r%n+n)%n)*n+(p%n+n)%n];return(g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v}}
 let noiseTx=null;
 function noise(){if(noiseTx)return noiseTx;const S=256,gr=new Float32Array(S*S),d=new Uint8Array(S*S*4),oc=[4,8,16,32].map(n=>[n,lattice(n)]),fi=[64,128].map(n=>[n,lattice(n)]),sc=new Float32Array(S*S);
  for(let k=0;k<150;k++){let x=rnd()*S,y=rnd()*S,a=rnd()*6.283,L=12+rnd()*70,w=.2+rnd()*.8;for(let i=0;i<L;i++){sc[(((y|0)%S+S)%S)*S+((x|0)%S+S)%S]=w*Math.sin(Math.PI*i/L);x+=Math.cos(a);y+=Math.sin(a);a+=(rnd()-.5)*.02}}
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let b=0,w=0,f=0;oc.forEach(([n,l],i)=>{const a=1/(1+i*.7);b+=a*l(x/S*n,y/S*n);w+=a});fi.forEach(([n,l])=>{f+=.35*l(x/S*n,y/S*n)});f+=.3*rnd();const o=(y*S+x)*4;d[o]=Math.max(0,Math.min(1,(b/w-.5)*1.9+.5))*255;gr[y*S+x]=f;d[o+3]=sc[y*S+x]*255}
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const g=(i,j)=>gr[((j+S)%S)*S+(i+S)%S],o=(y*S+x)*4;d[o+1]=((g(x+1,y)-g(x-1,y))*.5+.5)*255;d[o+2]=((g(x,y+1)-g(x,y-1))*.5+.5)*255}
  const t=new(T().DataTexture)(d,S,S,T().RGBAFormat);t.wrapS=t.wrapT=T().RepeatWrapping;t.magFilter=T().LinearFilter;t.minFilter=T().LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;t.userData={shared:true};return noiseTx=t}

 function renderer(canvas,o={}){const THREE=T(),r=new THREE.WebGLRenderer(Object.assign({canvas,antialias:true,alpha:!!o.alpha,powerPreference:'high-performance'},o.gl));
  r.setPixelRatio(Math.min(o.maxRatio||2,devicePixelRatio||1));r.outputEncoding=THREE.sRGBEncoding;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=o.exposure||1;r.physicallyCorrectLights=true;r.shadowMap.enabled=o.shadows!==false;r.shadowMap.type=THREE.PCFSoftShadowMap;return r}

 /* the lamps of the Blender studio: place, target, size and strength follow build.py of the transformer film */
 const LAMPS=[[[-3.4,4.2,3.2],[0,1,0],[2.2,2.6],58,0xfff6ea],[[3.8,2.6,2.2],[0,1.1,0],[1.0,3.2],47,0xdbedff],[[.6,4.2,-2.6],[0,1.4,0],[3.6,1.0],64,0xebf5ff],[[-3.6,1.6,-1],[0,1,0],[.7,2.6],33,0xffffff],[[0,5.2,.4],[0,1,0],[4,.8],41,0xffffff]];
 function studio(ren,o={}){const THREE=T(),s=new THREE.Scene(),k=o.strength==null?1:o.strength,G=[],M=[],keep=(g,m)=>{G.push(g);M.push(m);return new THREE.Mesh(g,m)};
  const dome=new THREE.SphereGeometry(14,48,24),c=new Float32Array(dome.attributes.position.count*3),p=dome.attributes.position;
  for(let i=0;i<p.count;i++){const h=p.getY(i)/14,u=Math.max(0,Math.min(1,(h+.32)/.95)),v=(.05+.50*u*u*(3-2*u))*k;c.set([v*.99,v,v*1.02],i*3)}dome.setAttribute('color',new THREE.BufferAttribute(c,3));
  s.add(keep(dome,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,toneMapped:false})));
  const fl=keep(new THREE.CircleGeometry(13,40),new THREE.MeshBasicMaterial({color:new THREE.Color(.032*k,.033*k,.036*k),toneMapped:false}));fl.rotation.x=-Math.PI/2;s.add(fl);
  (o.lamps||LAMPS).forEach(([a,b,z,pw,col])=>{const m=new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(pw/4*k),side:THREE.DoubleSide,toneMapped:false}),q=keep(new THREE.PlaneGeometry(z[0],z[1]),m);q.position.set(...a);q.lookAt(...b);s.add(q)});
  // the light from all sides as nine numbers (spherical harmonics) for the diffuse part, which would cost eight texture reads per pixel
  s.updateMatrixWorld(true);const sh=Array.from({length:9},()=>new THREE.Vector3()),lp=s.children.filter(q=>q.geometry.type==='PlaneGeometry'),rc=new THREE.Raycaster(),O=new THREE.Vector3(),D=new THREE.Vector3(),B=[],NS=3000;
  for(let i=0;i<NS;i++){const y=1-(i+.5)*2/NS,q=Math.sqrt(1-y*y),a=i*2.399963;D.set(Math.cos(a)*q,y,Math.sin(a)*q);rc.set(O,D);const hit=rc.intersectObjects(lp,false)[0];let l;if(hit)l=hit.object.material.color;else{const u=Math.max(0,Math.min(1,(y+.32)/.95)),v=(.05+.50*u*u*(3-2*u))*k;l={r:v*.99,g:v,b:v*1.02}}
   if(o.zUp)D.set(D.x,-D.z,D.y);THREE.SphericalHarmonics3.getBasisAt(D,B);sh.forEach((h,j)=>{const w=B[j]*12.566371/NS;h.x+=l.r*w;h.y+=l.g*w;h.z+=l.b*w})}
  if(o.zUp){const g=new THREE.Group();while(s.children.length)g.add(s.children[0]);g.rotation.x=Math.PI/2;s.add(g)}
  // PMREM draws with the renderer: put back everything it touches
  const old=[ren.toneMapping,ren.outputEncoding,ren.getRenderTarget(),ren.autoClear,ren.shadowMap.autoUpdate];ren.shadowMap.autoUpdate=false;const pm=new THREE.PMREMGenerator(ren),rt=pm.fromScene(s,o.blur==null?.015:o.blur,.1,60);pm.dispose();[ren.toneMapping,ren.outputEncoding]=old;ren.setRenderTarget(old[2]);ren.autoClear=old[3];ren.shadowMap.autoUpdate=old[4];G.forEach(g=>g.dispose());M.forEach(m=>m.dispose());
  return{env:rt.texture,sh,dispose(){rt.dispose()}}}

 function rig(scene,o={}){const THREE=T(),k=o.strength==null?1:o.strength,R=o.radius||2,c=o.center||[0,1,0],ax=v=>o.zUp?[v[0],-v[2],v[1]]:v,at=v=>ax(v).map((x,i)=>x*R/2+c[i]);
  const mk=(col,i,p)=>{const l=new THREE.DirectionalLight(col,i*k);l.position.set(...at(p));l.target.position.set(...c);scene.add(l,l.target);return l};
  const key=mk(0xfff0dd,o.key==null?2.6:o.key,[-3.2,3.6,3.2]),fill=mk(0xcfe2ff,o.fill==null?.35:o.fill,[3.8,1.6,2.2]),rim=mk(0xe8f1ff,o.rim==null?1.3:o.rim,[1.2,3.4,-3.4]);
  if(o.shadow!==0){const s=key.shadow,z=R*1.45;key.castShadow=true;s.mapSize.set(o.shadow||2048,o.shadow||2048);Object.assign(s.camera,{left:-z,right:z,top:z,bottom:-z,near:.1,far:R*8});s.camera.updateProjectionMatrix();s.bias=-.0003;s.normalBias=o.normalBias||.012;s.radius=o.soft||4}
  return{key,fill,rim,dispose(){[key,fill,rim].forEach(l=>{scene.remove(l,l.target);l.shadow&&l.shadow.map&&l.shadow.map.dispose()})}}}

 /* roughness, colour and bump vary in metres of the surface, from the uv attribute (uv = metres).
    o: scale (1/m of the broad stains), grain (1/m), vary (± roughness), bump (0..1), tint (± colour), scratch (0..1), stretch [u,v], ao (attribute ao2, uniform R3ao) */
 function shadow(s){s.fragmentShader=s.fragmentShader.replace('#include <shadowmap_pars_fragment>',T().ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )',`#if 1
  vec2 r3t=shadowCoord.xy*shadowMapSize+.5,r3f=fract(r3t);r3t=(floor(r3t)-.5)/shadowMapSize;vec2 r3u=1./shadowMapSize;shadow=0.;
  #define R3C(x,y) texture2DCompare(shadowMap,r3t+vec2(x,y)*r3u,shadowCoord.z)
  shadow=(((1.-r3f.x)*R3C(-1.,-1.)+R3C(0.,-1.)+r3f.x*R3C(1.,-1.))*(1.-r3f.y)+(1.-r3f.x)*R3C(-1.,0.)+R3C(0.,0.)+r3f.x*R3C(1.,0.)+((1.-r3f.x)*R3C(-1.,1.)+R3C(0.,1.)+r3f.x*R3C(1.,1.))*r3f.y)*.25;
 #elif defined( SHADOWMAP_TYPE_PCF )`))}
 function wear(m,o={}){const THREE=T(),w=Object.assign({scale:2,grain:22,vary:.1,bump:.12,tint:.05,scratch:.15,stretch:[1,1],ao:false,extra:''},o),U={r3n:{value:noise()},r3a:{value:new THREE.Vector4(w.scale/4,w.grain/8,w.vary,w.bump)},r3b:{value:new THREE.Vector4(w.tint,w.scratch,w.stretch[0],w.stretch[1])},r3e:w.aoMix||{value:0},r3sh:{value:w.sh||[]}};
  m.userData.r3=U;m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
   s.vertexShader='varying vec2 r3v;'+(w.ao?'attribute vec2 ao2;varying vec2 r3o;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n r3v=uv;'+(w.ao?'r3o=ao2;':''));
   shadow(s);let f=s.fragmentShader;
   f='varying vec2 r3v;'+(w.ao?'varying vec2 r3o;uniform float r3e;':'')+'uniform sampler2D r3n;uniform vec4 r3a,r3b;\n'+(w.sh?'uniform vec3 r3sh[9];\n':'')+f;
   f=f.replace('#include <map_fragment>','#include <map_fragment>\n vec2 r3q=r3v*r3b.zw;vec4 r3s=texture2D(r3n,r3q*r3a.x);vec2 r3g=texture2D(r3n,r3q*r3a.y).gb-.5;float r3k='+(w.scratch?'texture2D(r3n,r3v*r3a.x*2.3).a':'0.')+';diffuseColor.rgb*=1.+r3b.x*2.*(r3s.r-.5);'+w.extra);
   f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+r3a.z*(2.*(r3s.r-.5)+1.6*r3g.x)+.25*r3b.y*r3k,.05,1.);');
   // bump from the stored slope: 256 = pixels of the picture, the packing (half the difference) is already the slope
   f=f.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {vec2 ax=dFdx(r3v),ay=dFdy(r3v);float px=max(length(ax),length(ay)),fade=clamp(1.6-px*r3a.y*48.,0.,1.);
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),c1=cross(dy,normal),c2=cross(normal,dx);vec2 sl=r3g*256.*r3a.y*r3b.zw;float dt=dot(dx,c1);
  normal=normalize(max(abs(dt),1e-9)*normal-fade*r3a.w*.0016*sign(dt)*(dot(sl,ax)*c1+dot(sl,ay)*c2));}`);
   if(w.sh)f=f.replace('#include <lights_fragment_maps>',THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getLightProbeIndirectIrradiance( geometry, maxMipLevel );','iblIrradiance+=envMapIntensity*max(vec3(0.),shGetIrradianceAt(inverseTransformDirection(geometry.normal,viewMatrix),r3sh));'));
   if(w.ao)f=f.replace('#include <aomap_fragment>','float r3A=mix(r3o.x,r3o.y,r3e);reflectedLight.indirectDiffuse*=r3A;reflectedLight.indirectSpecular*=mix(1.,r3A,.85)*clamp(r3A*1.4,0.,1.);reflectedLight.directDiffuse*=mix(1.,r3A,.35);reflectedLight.directSpecular*=mix(1.,r3A,.5);');
   s.fragmentShader=f};
  m.extensions=Object.assign({},m.extensions,{derivatives:true});m.customProgramCacheKey=()=>'r3'+(w.ao?1:0)+(w.sh?1:0)+(w.scratch?1:0)+w.extra;return m}

 /* name: [colour (linear), roughness, metal, wear, physical extras] */
 const L={
  steel:[[.58,.585,.59],.32,1,{scale:3,vary:.10,scratch:.35}],galvanised:[[.52,.53,.54],.44,1,{scale:9,grain:14,vary:.14,tint:.16,bump:.1}],aluminium:[[.79,.80,.81],.33,1,{scale:5,vary:.09,scratch:.3,stretch:[.25,3]}],foil:[[.86,.86,.87],.22,1,{scale:3,vary:.07}],
  copper:[[.86,.42,.22],.30,1,{scale:5,vary:.10,tint:.08}],brass:[[.78,.56,.26],.30,1,{scale:5,vary:.08}],inox:[[.60,.605,.61],.28,1,{scale:2,vary:.06,stretch:[.1,5]}],lamination:[[.10,.10,.105],.46,1,{scale:4,vary:.10}],
  paint:[[.36,.38,.39],.42,0,{scale:1.5,vary:.09,bump:.3,grain:60,scratch:.2}],blackpaint:[[.022,.023,.026],.42,0,{scale:2,vary:.10,bump:.3,grain:60,scratch:.4}],
  plastic:[[.42,.44,.45],.44,0,{scale:4,vary:.08,bump:.18,grain:90}],rubber:[[.022,.022,.024],.68,0,{scale:5,vary:.10,bump:.35,grain:50}],resin:[[.33,.056,.009],.33,0,{scale:3,vary:.07,tint:.07,bump:.13,grain:7}],
  sleeve:[[.46,.028,.012],.34,0,{scale:5,vary:.07},{clearcoat:.3,clearcoatRoughness:.2}],insulator:[[.55,.012,.012],.24,0,{scale:5,vary:.05},{clearcoat:.5,clearcoatRoughness:.12}],paper:[[.72,.66,.52],.74,0,{scale:5,vary:.08,bump:.4,grain:70}],tape:[[.80,.76,.64],.66,0,{scale:6,vary:.08,bump:.5,grain:80}],
  wood:[[.42,.24,.11],.48,0,{scale:2,vary:.12,tint:.2,stretch:[.15,3]},{clearcoat:.2,clearcoatRoughness:.3}],concrete:[[.42,.41,.39],.88,0,{scale:.8,vary:.08,tint:.12,bump:.8,grain:14}],ceramic:[[.80,.79,.76],.12,0,{scale:3,vary:.05,bump:.03},{clearcoat:.6,clearcoatRoughness:.05}],
  fabric:[[.10,.14,.22],.92,0,{scale:3,vary:.06,bump:.9,grain:120},{sheen:[.25,.28,.34]}],glass:[[1,1,1],.05,0,{scale:2,vary:.04,bump:0},{transparent:true,opacity:.16}],floor:[[.052,.054,.058],.62,0,{scale:.7,vary:.10,tint:.14,bump:.5,grain:10}]};
 const cache={};
 function material(name,o={}){const key=name+JSON.stringify(o,(k,v)=>k==='aoMix'||k==='sh'?undefined:v);if(cache[key]&&!o.fresh)return cache[key];const THREE=T(),d=L[name];if(!d)throw Error('R3: no material '+name);
  const x=Object.assign({},d[4],o.physical);if(x.sheen)x.sheen=new THREE.Color(...x.sheen);
  const m=new THREE.MeshPhysicalMaterial(Object.assign({roughness:o.roughness==null?d[1]:o.roughness,metalness:d[2]},x));m.color.setRGB(...(o.color||d[0]));m.name=name;m.envMapIntensity=o.env==null?1:o.env;if(o.map)m.map=o.map;
  wear(m,Object.assign({},d[3],o.wear,{ao:!!o.ao,aoMix:o.aoMix,sh:o.sh}));if(!o.fresh)cache[key]=m;return m}

 const texs=(m,f)=>{for(const k in m)if(m[k]&&m[k].isTexture)f(m[k])};
 function sharp(ob,ren){const a=ren.capabilities.getMaxAnisotropy();noise().anisotropy=a;ob.traverse(q=>{[].concat(q.material||[]).forEach(m=>texs(m,t=>{t.anisotropy=a;t.needsUpdate=!!t.image}))})}
 function dispose(ob){ob.traverse(q=>{q.geometry&&q.geometry.dispose();[].concat(q.material||[]).forEach(m=>{texs(m,t=>{if(!(t.userData&&t.userData.shared))t.dispose()});m.dispose();for(const k in cache)if(cache[k]===m)delete cache[k]})})}
 /* call pace(ms) with the time between drawn pictures. When they stay slow, the pixel ratio goes down a step, then again */
 function pacer(ren,resize,o={}){const lim=o.limit||20,st=[1.5,1.15,1,.8];let n=0,a=0,prev=0,back=0;
  const to=q=>{ren.setPixelRatio(q);resize()};
  return ms=>{if(ms<=0||ms>200||prev<0)return;a+=ms;if(++n<(o.frames||40))return;const m=a/n;n=a=0;
   if(prev&&m>prev*.9){to(back);prev=-1;return} // no faster with fewer pixels (a phone that saves power draws 30 a second): sharp again, and stop
   prev=0;if(m>lim){const p=ren.getPixelRatio(),q=st.find(x=>x<p-.05);if(q){back=p;prev=m;to(q)}}}}
 window.R3={renderer,pacer,studio,rig,material,wear,shadow,sharp,dispose,noise,list:Object.keys(L)};
})();
