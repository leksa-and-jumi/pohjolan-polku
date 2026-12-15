/* fires */
const fireLights=[0,1,2].map(()=>{const L=new T.PointLight(col('#ff9a45'),0,16,1.4);L.position.set(0,-200,0);scene.add(L);return L});
const fires=[];

/* particles, projectiles, shockwaves */
const parts=[];
for(let i=0;i<130;i++){const m=new T.Mesh(new T.BoxGeometry(.08,.08,.08),new T.MeshStandardMaterial({color:0xffffff,roughness:.8}));m.visible=false;scene.add(m);parts.push({m,vx:0,vy:0,vz:0,l:0})}
let pidx=0;
function bits(x,y,z,c,n,sp=5){const cc=col(c);for(let k=0;k<n;k++){const p=parts[pidx++%parts.length];p.m.position.set(x,y,z);p.m.material.color.copy(cc);p.vx=(rnd()-.5)*sp;p.vy=1.5+rnd()*4;p.vz=(rnd()-.5)*sp;p.l=.6+rnd()*.5;p.m.scale.setScalar(.6+rnd()*.8);p.m.visible=true}}
const projs=[],waves=[];
const boulderG=new T.DodecahedronGeometry(.6,1),boltG=new T.SphereGeometry(.28,12,8);
const iceBoltM=new T.MeshBasicMaterial({color:col('#bff4ff'),transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}),spitM=new T.MeshBasicMaterial({color:col('#8aff5a'),transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}),boulderM=M('#ffffff',{map:rockTex,flatShading:true}),fireBoltM=new T.MeshBasicMaterial({color:col('#ff8a2a'),transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}),crysBoltM=new T.MeshBasicMaterial({color:col('#c8a0ff'),transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}),voidBoltM=new T.MeshBasicMaterial({color:col('#1a0010'),transparent:true,opacity:.92}),boltM=new T.MeshBasicMaterial({color:col('#c890ff'),transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false});
function addProj(kind,x,y,z,vx,vy,vz,dmg,src){const m=new T.Mesh(kind==='rock'?boulderG:boltG,kind==='rock'?boulderM:kind==='spit'?spitM:kind==='ice'?iceBoltM:kind==='fire'?fireBoltM:kind==='crys'?crysBoltM:kind==='void'?voidBoltM:boltM);if(kind==='spit')m.scale.setScalar(.7);m.castShadow=kind==='rock';m.position.set(x,y,z);scene.add(m);projs.push({kind,m,x,y,z,vx,vy,vz,dmg,src,tgt:HIT_TO,l:5,r:kind==='rock'?.7:.35})}
const ringG=new T.RingGeometry(.86,1,56);ringG.rotateX(-PI/2);
const BLEED={elk:'#6a3aaa',wisp:'#8af0ff',warden:'#b08aff',boss6:'#c8a0ff',stalker:'#000000',crawler:'#3a0a0a',shade:'#000000',boss7:'#6a0010',hound:'#3a1004',imp:'#5a0a04',scorp:'#3a1004',boss5:'#ff8a2a',boss3:'#9fe8ff',slime:'#4a9a2a',slimes:'#4a9a2a',witch:'#6a0a0a',lizard:'#7a0e0e',boss4:'#4a3a12',yeti:'#7a0e0e',bat:'#5a0a1a',troll:'#7a0e0e',wolf:'#7a0e0e',boss1:'#7a0e0e',zombie:'#3f9a2a',spider:'#4a1a5a',btroll:'#7a0e0e',swolf:'#7a0e0e'};
const splatTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#fff';for(let k=0;k<16;k++){const a=rnd()*TAU,r=k<4?rnd()*12:12+rnd()*40,s=k<4?28+rnd()*14:4+rnd()*12;g.beginPath();g.arc(64+Math.cos(a)*r,64+Math.sin(a)*r,s,0,TAU);g.fill()}return new T.CanvasTexture(c)})();
const decalG=new T.PlaneGeometry(1,1);decalG.rotateX(-PI/2);const decals=[],UP=new T.Vector3(0,1,0);
function addDecal(x,z,size,color,grow){const m=new T.Mesh(decalG,new T.MeshStandardMaterial({color:col(color),alphaMap:splatTex,transparent:true,depthWrite:false,roughness:.25,polygonOffset:true,polygonOffsetFactor:-4}));
  const nv=new T.Vector3(H(x-.5,z)-H(x+.5,z),1,H(x,z-.5)-H(x,z+.5)).normalize();m.quaternion.setFromUnitVectors(UP,nv);m.rotateY(rnd()*TAU);m.position.set(x,groundAt(x,z,99)+.05,z);m.scale.setScalar(grow?.1:size);scene.add(m);
  decals.push({m,t:0,size,grow});if(decals.length>80){const o=decals.shift();scene.remove(o.m);o.m.material.dispose()}}
function addWave(x,z,maxR,dmg,c,src){const m=new T.Mesh(ringG,new T.MeshBasicMaterial({color:col(c),transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));m.position.set(x,groundAt(x,z,99)+.15,z);scene.add(m);waves.push({m,x,z,r:.5,maxR,dmg,hit:false,src})}

/* fireflies */
const ffG=new T.BufferGeometry(),ffP=new Float32Array(240);ffG.setAttribute('position',new T.BufferAttribute(ffP,3));
const ffM=new T.PointsMaterial({color:col('#fff27a'),size:.18,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
const ff=new T.Points(ffG,ffM);ff.frustumCulled=false;scene.add(ff);
const ffSeed=[...Array(80)].map(()=>[rnd()*60-30,rnd()*60-30,rnd()*6]);
const snG=new T.BufferGeometry(),snP=new Float32Array(1800*3);for(let i=0;i<1800;i++){snP[i*3]=(rnd()-.5)*60;snP[i*3+1]=rnd()*30;snP[i*3+2]=(rnd()-.5)*60}snG.setAttribute('position',new T.BufferAttribute(snP,3));
const snM=new T.PointsMaterial({color:0xffffff,size:.12,transparent:true,opacity:0,depthWrite:false});const snow=new T.Points(snG,snM);snow.frustumCulled=false;scene.add(snow);
