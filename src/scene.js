/* renderer */
// Grafiikka-asetus (grafiikka.js): MSAA, tarkkuus ja varjot. Dynaaminen resoluutio säätää pixelRatiota ajon aikana.
const renderer=new T.WebGLRenderer({antialias:GFX_MSAA,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,GFX.prMax));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=GFX.pehmea?T.PCFSoftShadowMap:T.PCFShadowMap;
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
$('game').appendChild(renderer.domElement);
const cv=renderer.domElement,ANI=Math.min(8,renderer.capabilities.getMaxAnisotropy());

/* procedural textures */
function tex(w,h,fn,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');const id=g.createImageData(w,h),d=id.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=fn(x,y),i=(y*w+x)*4;d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];d[i+3]=v.length>3?v[3]:255}
  g.putImageData(id,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=ANI;return t}
const grain=(x,y)=>(hash(x*7+1,y*13+5)-.5);
const detailTex=tex(256,256,(x,y)=>{const n=tfbm(x/32,y/32,8,5),v=150+n*105+grain(x,y)*40;return[v,v,v]});
const barkTex=tex(128,256,(x,y)=>{const n=tfbm(x/16,y/64,8,4),s=tvn(x/5,y/36,26),k=(.55+.7*n)*(s<.3?.55:1)+grain(x,y)*.12;return[96*k,70*k,48*k]});
const birchTex=tex(128,256,(x,y)=>{const n=tfbm(x/32,y/32,4,3),dash=tvn(x/14,y/4,10)>.72&&tvn(x/40,y/9,4)>.4,k=dash?.18:.82+n*.22+grain(x,y)*.06;return[232*k,226*k,212*k]});
const logTex=tex(128,256,(x,y)=>{const n=tvn(x/2.6,y/70,50),m=tfbm(x/16,y/32,8,3),k=.6+.35*n+.25*m+grain(x,y)*.1;return[132*k,92*k,58*k]});
const plankTex=tex(256,256,(x,y)=>{const p=Math.floor(x/64),gap=x%64<2,n=tvn(x/2.2,y/50+p*7,120),k=gap?.3:(.72+.28*n)*(.85+hash(p,3)*.3)+grain(x,y)*.06;return[150*k,108*k,70*k]});
const needleTex=tex(128,128,(x,y)=>{const n=tfbm(x/16,y/16,8,4),s=hash(x,y)>.82?1.35:1,k=(.55+.8*n)*s;return[150*k,175*k,150*k]});
const leafTex=tex(128,128,(x,y)=>{const n=tfbm(x/16,y/16,8,4),s=hash(x+3,y)>.8?1.3:1,k=(.6+.7*n)*s;return[200*k,215*k,170*k]});
const rockTex=tex(256,256,(x,y)=>{const n=tfbm(x/32,y/32,8,5),cr=Math.abs(tvn(x/18,y/18,14)-.5)<.025,k=(.5+.6*n)*(cr?.55:1)+grain(x,y)*.1;return[205*k,200*k,192*k]});
const veinTex=tex(256,256,(x,y)=>{const a=Math.abs(tvn(x/22,y/22,12)-.5),b=Math.abs(tvn(x/9+5,y/9,28)-.5),v=(a<.03?1-a/.03:0)+(b<.02?(1-b/.02)*.7:0),k=clamp(v)*255;return[k,k,k]});
const furTex=tex(64,128,(x,y)=>{const n=tvn(x/1.5,y/12,43),k=.65+.45*n+grain(x,y)*.15;return[255*k,255*k,255*k]});
const clothTex=tex(64,64,(x,y)=>{const k=.85+((x+y)%4<2?.08:-.04)+grain(x,y)*.12;return[255*k,255*k,255*k]});
const cloudTex=tex(256,256,(x,y)=>{const n=tfbm(x/32,y/32,8,5);return[255,255,255,smooth(.48,.78,n)*255]},false);
const waterN=(()=>{const S=128,hh=(x,y)=>tfbm(x/16,y/16,8,4);return tex(S,S,(x,y)=>{const dx=(hh(x+1,y)-hh(x-1,y))*6,dy=(hh(x,y+1)-hh(x,y-1))*6,l=Math.hypot(dx,dy,1);return[(-dx/l*.5+.5)*255,(-dy/l*.5+.5)*255,(1/l*.5+.5)*255]},false)})();
const thatchTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#6e5a32';g.fillRect(0,0,256,256);
  for(let i=0;i<3200;i++){const x=rnd()*256,y=rnd()*256,l=10+rnd()*18,a=PI/2+(rnd()-.5)*.35,v=120+rnd()*90;g.strokeStyle=`rgb(${v},${v*.82|0},${v*.45|0})`;g.lineWidth=1+rnd()*1.2;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  for(let y=0;y<256;y+=64){g.fillStyle='rgba(20,14,6,.35)';g.fillRect(0,y,256,5)}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=ANI;return t})();
const rep=(t,a,b)=>{const c=t.clone();c.needsUpdate=true;c.repeat.set(a,b);return c};
function runeTex(){const cvs=document.createElement('canvas');cvs.width=128;cvs.height=512;const g=cvs.getContext('2d');
  g.strokeStyle='#ffffff';g.lineWidth=7;g.lineCap='round';g.shadowColor='#ffffff';g.shadowBlur=14;
  for(let k=0;k<6;k++){const y=40+k*76,x=64;g.beginPath();g.moveTo(x,y);g.lineTo(x,y+56);const n=1+Math.floor(rnd()*2);
    for(let j=0;j<n;j++){const yy=y+8+rnd()*30,d=rnd()<.5?-1:1;g.moveTo(x,yy);g.lineTo(x+d*26,yy+(rnd()<.5?-16:18))}g.stroke()}
  return new T.CanvasTexture(cvs)}

const timeU={value:0};
function windify(mat,amp){mat.onBeforeCompile=s=>{s.uniforms.uTime=timeU;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
`#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 ip=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);
#else
vec3 ip=vec3(0.);
#endif
float wv=sin(uTime*1.5+ip.x*.31+ip.z*.23)+.45*sin(uTime*2.9+ip.z*.7+ip.x*.2);
float hh=max(position.y,0.);
transformed.x+=wv*${amp.toFixed(4)}*hh;transformed.z+=wv*${(amp*.6).toFixed(4)}*hh;`)};return mat}
const M=(c,o={})=>new T.MeshStandardMaterial(Object.assign({color:col(c),roughness:.88},o));

/* scene, lights */
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.1,1000);
scene.fog=new T.FogExp2(0xffffff,.008);
const hemi=new T.HemisphereLight(0xffffff,col('#3a2f1e'),.6);scene.add(hemi);
const sun=new T.DirectionalLight(0xffffff,2.4);sun.castShadow=true;sun.shadow.mapSize.set(GFX.varjo,GFX.varjo);
Object.assign(sun.shadow.camera,{left:-GFX.varjoAla,right:GFX.varjoAla,top:GFX.varjoAla,bottom:-GFX.varjoAla,near:1,far:260});
sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;scene.add(sun,sun.target);

/* sky, stars, clouds */
const skyU={top:{value:new T.Color()},hor:{value:new T.Color()},sunD:{value:new T.Vector3()},sunC:{value:new T.Color()},moonC:{value:new T.Color()}};
const post='\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
const sky=new T.Mesh(new T.SphereGeometry(520,32,16),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 top,hor,sunC,moonC;uniform vec3 sunD;varying vec3 vP;void main(){float h=clamp(vP.y,0.,1.);vec3 c=mix(hor,top,pow(h,.45));float s=max(dot(vP,sunD),0.);c+=sunC*(pow(s,700.)*9.+pow(s,12.)*.4+pow(s,3.)*.08);float m=max(dot(vP,-sunD),0.);c+=moonC*(pow(m,1400.)*5.+pow(m,40.)*.1);gl_FragColor=vec4(c,1.);'+post}));
sky.renderOrder=-2;scene.add(sky);
const sg=new T.BufferGeometry(),spA=[];
for(let i=0;i<1600;i++){const u=rnd(),t=rnd()*TAU,r=Math.sqrt(1-u*u);spA.push(r*Math.cos(t)*470,u*470+10,r*Math.sin(t)*470)}
sg.setAttribute('position',new T.Float32BufferAttribute(spA,3));
const starM=new T.PointsMaterial({color:0xffffff,size:1.7,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false});
const stars=new T.Points(sg,starM);stars.renderOrder=-1;scene.add(stars);
const cloudU={map:{value:cloudTex},off:{value:new T.Vector2()},tint:{value:new T.Color()},op:{value:.8}};
const clouds=new T.Mesh(new T.PlaneGeometry(1700,1700),new T.ShaderMaterial({uniforms:cloudU,transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform sampler2D map;uniform vec2 off;uniform vec3 tint;uniform float op;varying vec2 vUv;void main(){float a=texture2D(map,vUv*3.+off).a*.8+texture2D(map,vUv*7.+off*1.7).a*.3;float e=1.-smoothstep(.18,.5,length(vUv-.5));gl_FragColor=vec4(tint*(.85+.15*a),clamp(a,0.,1.)*e*op);'+post}));
clouds.rotation.x=-PI/2;clouds.renderOrder=-1;scene.add(clouds);

/* terrain */
const SZ=2*R+80,SEG=260,tg=new T.PlaneGeometry(SZ,SZ,SEG,SEG);tg.rotateX(-PI/2);
const pos=tg.attributes.position;
for(let i=0;i<pos.count;i++)pos.setY(i,H(pos.getX(i),pos.getZ(i)));
tg.computeVertexNormals();
const C={sand:col('#c0ab7c'),wet:col('#5d5440'),g1:col('#5f8034'),g2:col('#3a5a24'),dirt:col('#6b5638'),rock:col('#7d7a74'),snow:col('#f2f5f8'),dark:col('#2c3326'),dark2:col('#3a3446')};
const nor=tg.attributes.normal,cols=new Float32Array(pos.count*3),c=new T.Color();
for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),ny=nor.getY(i);
  if(y<1.3){c.copy(C.sand);if(y<-.3)c.lerp(C.wet,clamp(-y/4))}
  else{c.copy(C.g1).lerp(C.g2,fbm(x*.06,z*.06,2));
    if(y<2.3)c.lerp(C.sand,(2.3-y));
    const f=fbm(x*.025-5,z*.025+2,2);if(f>.55)c.lerp(C.dirt,(f-.55)*2.5);
    if(ny<.86)c.lerp(C.rock,clamp((.86-ny)*5));
    if(y>24)c.lerp(C.rock,clamp((y-24)/10));
    if(y>40)c.lerp(C.snow,clamp((y-40)/5));}
  const zf=1-smooth(BR-6,BR+3,zoneD(x,z));if(zf>0&&y>-.5){c.lerp(C.dark,zf*.85);c.lerp(C.dark2,zf*fbm(x*.08,z*.08,2)*.5)}
  cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b;
}
tg.setAttribute('color',new T.BufferAttribute(cols,3));
const terrain=new T.Mesh(tg,new T.MeshStandardMaterial({vertexColors:true,map:rep(detailTex,70,70),roughness:.96}));
terrain.receiveShadow=true;scene.add(terrain);
const waterNm=rep(waterN,90,90),waterBase=col('#163c48');
const water=new T.Mesh(new T.PlaneGeometry(1500,1500),new T.MeshStandardMaterial({color:col('#1d4a58'),normalMap:waterNm,normalScale:new T.Vector2(.7,.7),transparent:true,opacity:.86,roughness:.06,metalness:.15}));
water.rotation.x=-PI/2;water.position.y=-.05;water.receiveShadow=true;scene.add(water);
const tg2=new T.PlaneGeometry(1000,1000,280,280);tg2.rotateX(-PI/2);{const p=tg2.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i)+OFF,p.getZ(i)));tg2.computeVertexNormals();
  const n=tg2.attributes.normal,cs=new Float32Array(p.count*3),SN=col('#eef3f7'),SN2=col('#cfdbe6'),RK=col('#5d636b'),FG=col('#7d8a70'),IC=col('#9fc0d8');
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ny=n.getY(i);c.copy(SN).lerp(SN2,fbm(x*.05,z*.05,2));if(y<4)c.lerp(FG,clamp((4-y)/3)*clamp(fbm(x*.08+3,z*.08,2)*1.4));if(y<.6)c.copy(IC);if(ny<.8)c.lerp(RK,clamp((.8-ny)*4));cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b}
  tg2.setAttribute('color',new T.BufferAttribute(cs,3))}
const terrain2=new T.Mesh(tg2,new T.MeshStandardMaterial({vertexColors:true,map:rep(detailTex,90,90),roughness:.9}));terrain2.position.x=OFF;terrain2.receiveShadow=true;scene.add(terrain2);
const ice=new T.Mesh(new T.PlaneGeometry(1000,1000),new T.MeshStandardMaterial({color:col('#bcd6e6'),normalMap:rep(waterN,60,60),normalScale:new T.Vector2(.15,.15),roughness:.2,metalness:.1}));ice.rotation.x=-PI/2;ice.position.set(OFF,.02,0);ice.receiveShadow=true;scene.add(ice);
const tg3=new T.PlaneGeometry(1000,1000,280,280);tg3.rotateX(-PI/2);{const p=tg3.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i)+OFF3,p.getZ(i)));tg3.computeVertexNormals();
  const n=tg3.attributes.normal,cs=new Float32Array(p.count*3),MU=col('#4a3d28'),MO=col('#556528'),PE=col('#2e2618'),GR=col('#6e7c3a'),RK=col('#5a5a52');
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ny=n.getY(i);c.copy(MU).lerp(MO,fbm(x*.04,z*.04,3));if(y>1.5)c.lerp(GR,clamp((y-1.5)/2)*.7);if(y<.2)c.lerp(PE,clamp((.2-y)*2));if(ny<.8)c.lerp(RK,clamp((.8-ny)*4));cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b}
  tg3.setAttribute('color',new T.BufferAttribute(cs,3))}
const terrain3=new T.Mesh(tg3,new T.MeshStandardMaterial({vertexColors:true,map:rep(detailTex,90,90),roughness:.85}));terrain3.position.x=OFF3;terrain3.receiveShadow=true;scene.add(terrain3);
const bogWaterNm=rep(waterN,70,70);const bogWater=new T.Mesh(new T.PlaneGeometry(1000,1000),new T.MeshStandardMaterial({color:col('#2c3820'),normalMap:bogWaterNm,normalScale:new T.Vector2(.3,.3),transparent:true,opacity:.9,roughness:.12,metalness:.1}));
bogWater.rotation.x=-PI/2;bogWater.position.set(OFF3,-.05,0);bogWater.receiveShadow=true;scene.add(bogWater);
const tg4=new T.PlaneGeometry(1000,1000,280,280);tg4.rotateX(-PI/2);{const p=tg4.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i)+OFF4,p.getZ(i)));tg4.computeVertexNormals();
  const n=tg4.attributes.normal,cs=new Float32Array(p.count*3),BA=col('#1f1b1a'),AS=col('#4a4440'),RD=col('#5a2a1a'),EM=col('#9a3a10');
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ny=n.getY(i);c.copy(BA).lerp(AS,clamp(fbm(x*.03+5,z*.03,3)*1.3-.2));if(ny<.82)c.lerp(RD,clamp((.82-ny)*3));if(y<.9)c.lerp(EM,clamp((.9-y)*1.2));if(y>40)c.lerp(AS,.5);cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b}
  tg4.setAttribute('color',new T.BufferAttribute(cs,3))}
const terrain4=new T.Mesh(tg4,new T.MeshStandardMaterial({vertexColors:true,map:rep(detailTex,90,90),roughness:.9}));terrain4.position.x=OFF4;terrain4.receiveShadow=true;scene.add(terrain4);
const lavaEm=rep(veinTex,30,30);const lava=new T.Mesh(new T.PlaneGeometry(1000,1000),new T.MeshStandardMaterial({color:col('#ff6a1a'),emissive:col('#ff3a00'),emissiveMap:lavaEm,emissiveIntensity:2.2,roughness:.5,normalMap:rep(waterN,40,40),normalScale:new T.Vector2(.6,.6)}));
lava.rotation.x=-PI/2;lava.position.set(OFF4,-.25,0);scene.add(lava);
function worldTerrain(off,Hf,colf){const tg=new T.PlaneGeometry(1000,1000,280,280);tg.rotateX(-PI/2);const p=tg.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i)+off,p.getZ(i)));tg.computeVertexNormals();
  const n=tg.attributes.normal,cs=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){colf(p.getX(i),p.getY(i),p.getZ(i),n.getY(i));cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b}tg.setAttribute('color',new T.BufferAttribute(cs,3));
  const m=new T.Mesh(tg,new T.MeshStandardMaterial({vertexColors:true,map:rep(detailTex,90,90),roughness:.9}));m.position.x=off;m.receiveShadow=true;scene.add(m);return m}
{const G1=col('#5f8a7c'),G2=col('#9a8ac8'),RK=col('#6a6080'),WH=col('#e2dcf0');worldTerrain(OFF5,H5,(x,y,z,ny)=>{c.copy(G1).lerp(G2,clamp(fbm(x*.03+2,z*.03,3)*1.5-.3));if(y>18)c.lerp(WH,clamp((y-18)/6)*.8);if(ny<.8)c.lerp(RK,clamp((.8-ny)*4))})}
{const B1=col('#0b0a0d'),B2=col('#18151c'),RK=col('#221a26');worldTerrain(OFF6,H6,(x,y,z,ny)=>{c.copy(B1).lerp(B2,clamp(fbm(x*.04,z*.04,3)));if(ny<.85)c.lerp(RK,clamp((.85-ny)*3))})}
const crysDecoM=new T.MeshStandardMaterial({color:col('#d8c0ff'),emissive:col('#8a4aff'),emissiveIntensity:1.3,roughness:.1,metalness:.1,transparent:true,opacity:.9});
const crysDeco=new T.InstancedMesh(new T.OctahedronGeometry(1,0),crysDecoM,160);{let n=0;const d=new T.Object3D();for(let t=0;n<160&&t<4000;t++){const x=OFF5+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1||h>40||onPad(x,z))continue;const r=.4+rnd()*1.1;d.position.set(x,h+r*1.2,z);d.rotation.set((rnd()-.5)*.6,rnd()*TAU,(rnd()-.5)*.6);d.scale.set(r,r*2.6,r);d.updateMatrix();crysDeco.setMatrixAt(n++,d.matrix)}crysDeco.count=n}crysDeco.castShadow=true;scene.add(crysDeco);
