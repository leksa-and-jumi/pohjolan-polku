/* instancing */
const dummy=new T.Object3D();
function setI(mesh,i,x,y,z,s,ry,tilt=0){dummy.position.set(x,y,z);dummy.rotation.set(tilt,ry,0,'YXZ');if(typeof s==='number')dummy.scale.setScalar(s);else dummy.scale.set(s[0],s[1],s[2]);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}
function inst(geo,mat,n,cast=true,recv=true){const m=new T.InstancedMesh(geo,mat,Math.max(1,n));m.castShadow=cast;m.receiveShadow=recv;m.frustumCulled=false;scene.add(m);return m}

/* trees */
// Paikan hajautusluku 0..n-1 (puun väri ja GLB-muunnelma)
const glbHash=(x,z,n)=>((Math.imul(Math.round(x*64),73856093)^Math.imul(Math.round(z*64),19349663))>>>0)%n;
const trees=[];
for(let tries=0;trees.length<1050&&tries<50000;tries++){
  const x=(rnd()*2-1)*R*.95,z=(rnd()*2-1)*R*.95,h=H(x,z);
  if(h<1.9||h>33||near(x,z,12)||slope(x,z)>2.3)continue;
  const zn=inZone(x,z),dens=fbm(x*.018+9,z*.018-4,3);if(!zn&&dens<.38&&rnd()>.12)continue;if(zn&&rnd()>.75)continue;
  const type=zn?(rnd()<.7?0:1):(dens>.5||h>14)?0:(rnd()<.55?1:0);
  trees.push({x,z,y:h-.15,type,s:(.8+rnd()*.6)*(zn?1.25:1),ry:rnd()*TAU,hp:type?3:4,alive:true,fall:0,i:0,gi:trees.length,landed:false,zn});
}

for(let tries=0,n=0;n<700&&tries<20000;tries++){const x=OFF+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1.5||h>48||slope(x,z)>2.6||Math.hypot(x-W2SP.x,z-W2SP.z)<12||onPad(x,z))continue;if(fbm(x*.015,z*.015,3)<.4&&rnd()>.15)continue;trees.push({x,z,y:h-.15,type:0,s:.9+rnd()*.7,ry:rnd()*TAU,hp:5,alive:true,fall:0,i:0,gi:trees.length,landed:false,zn:false,w2:true});n++}

for(let tries=0,n=0;n<550&&tries<20000;tries++){const x=OFF3+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<.5||h>30||Math.hypot(x-W3SP.x,z-W3SP.z)<12||onPad(x,z))continue;trees.push({x,z,y:h-.15,type:rnd()<.55?1:0,s:.9+rnd()*.6,ry:rnd()*TAU,hp:5,alive:true,fall:0,i:0,gi:trees.length,landed:false,zn:true,w3:true});n++}
const pines=trees.filter(t=>t.type===0),birches=trees.filter(t=>t.type===1);
// Tuhkamaan, Kristallilaakson ja Tyhjyyden puut luodaan vasta kivien jälkeen (sama satunnaissarja kuin ennen, jotta maailmat pysyvät samoina).
// Niille varataan tilaa instansseihin tässä, ja lisaaMyohaisetPuut() piirtää ne.
const PUU_VARA={kuusi:230+170,koivu:330};
maastoPuidenAlus(trees);   // metsänpohja puiden alle (src/maasto.js)
pines.forEach((t,i)=>t.i=i);birches.forEach((t,i)=>t.i=i);
const trunkG=new T.CylinderGeometry(.17,.32,3,8);trunkG.translate(0,1.5,0);
const pineGs=[[1.9,2.6,2.4],[1.6,2.4,3.4],[1.3,2.2,4.4],[1,2,5.3],[.65,1.7,6.2],[.3,1.1,7]].map(([r,h,y],k)=>{const g=new T.ConeGeometry(r,h,9,1,true);g.rotateY(k*.7);g.translate(0,y,0);return g});
const foliM=windify(M('#ffffff',{map:rep(needleTex,3,2),flatShading:true,side:T.DoubleSide,roughness:.9}),.012);
const pineN=pines.length+PUU_VARA.kuusi,birchN=birches.length+PUU_VARA.koivu;
const pineMs=[inst(trunkG,M('#ffffff',{map:barkTex}),pineN),...pineGs.map(g=>inst(g,foliM,pineN))];
const bTrunkG=new T.CylinderGeometry(.11,.18,4.8,8);bTrunkG.translate(0,2.4,0);
const bCrownG=new T.IcosahedronGeometry(1.5,1);{const p=bCrownG.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.8+fbm(x*1.3+5,z*1.3+y)*.5;p.setXYZ(i,x*k,y*k*1.35,z*k)}bCrownG.computeVertexNormals();bCrownG.translate(0,5,0)}
const bCrown2=bCrownG.clone();bCrown2.scale(.7,.7,.7);bCrown2.translate(.6,1.4,.3);
const leafM=windify(M('#ffffff',{map:rep(leafTex,2,2),flatShading:true,roughness:.85}),.014);
const birchMs=[inst(bTrunkG,M('#ffffff',{map:birchTex,roughness:.7}),birchN),inst(bCrownG,leafM,birchN),inst(bCrown2,leafM,birchN)];
// lehva = latvusosa, joka piilotetaan Mustan metsän kuolleista koivuista (GLB-malleilla osien määrä vaihtelee)
pineMs.forEach((m,k)=>m.lehva=k>0);birchMs.forEach((m,k)=>m.lehva=k>0);
const pineCols=['#3e6a42','#486f44','#355f3c','#52783f'].map(col),birchCols=['#7f9a3c','#8fa440','#c49a34','#6f8d36'].map(col),darkCols=['#16241c','#1b2a24','#202a2a','#141d18'].map(col),snowCols=['#c4d2d6','#aebfbb','#d6e0e4','#9aaea6'].map(col);
const stumpM=inst((()=>{const g=new T.CylinderGeometry(.27,.33,.5,9);g.translate(0,.2,0);return g})(),M('#ffffff',{map:barkTex}),trees.length+PUU_VARA.kuusi+PUU_VARA.koivu);
trees.forEach(t=>setI(stumpM,t.gi,0,-80,0,0,0));
// Kanto näkyviin kaatuneelle puulle: stumpM indeksillä t.gi, tai GLB-kannot (kanto-a kuuselle, kanto-b koivulle) ruudun ryhmässä t.kr.
// GLB-kannoissa instanssi varataan vasta kaatuessa (t.ki), joten piilossa olevia kantoja ei piirretä lainkaan.
function setStump(t){const r=t.kr;if(r){if(t.ki===undefined){t.ki=r.n++;for(const m of r.ms)m.count=r.n;lodNayta(r.s,r.ruutu.taso<0?2:r.ruutu.taso)}
    for(const m of r.ms){setI(m,t.ki,t.x,t.y,t.z,t.s,t.ry);m.instanceMatrix.needsUpdate=true}return}
  setI(stumpM,t.gi,t.x,t.y,t.z,t.s,t.ry);stumpM.instanceMatrix.needsUpdate=true}
// Puun instanssit: GLB-muunnelman sarjat t.ms (lähi- ja LOD1-taso) indeksillä t.mi, kun mallit on ladattu, muuten proseduraalinen indeksillä t.i.
// Kaatuva puu pakottaa ruutunsa (t.ruutu) täyteen malliin, vaikka ruutu olisi kaukana (esim. toisen pelaajan kaatama).
function setTree(t,s,ry,tilt){const ms=t.ms||(t.type===0?pineMs:birchMs),i=t.ms?t.mi:t.i;
  ms.forEach(m=>{setI(m,i,t.x,t.y,t.z,(t.zn&&t.type===1&&m.lehva)?0:s,ry,tilt);m.instanceMatrix.needsUpdate=true});
  if(t.ruutu&&t.fall&&t.alive){t.ruutu.kaatuu=performance.now();if(t.ruutu.taso!==0)t.ruutu.taso=-1}}
function drawTree(t,tilt=0,hide=false){setTree(t,hide?0:t.s,t.fallDir!==undefined?t.fallDir:t.ry,tilt)}
for(const t of trees){drawTree(t);const ms=t.type===0?pineMs:birchMs,cs=t.w2?snowCols:t.zn?darkCols:t.type===0?pineCols:birchCols,cc=cs[Math.floor(rnd()*cs.length)];
  for(let k=1;k<ms.length;k++)ms[k].setColorAt(t.i,cc);ms[0].setColorAt(t.i,new T.Color(1,1,1).multiplyScalar(t.zn?.35:.85+rnd()*.3));}
// Värit hajautusluvusta, ei rnd():stä, jotta maailman muu sisältö ei siirry
function lisaaMyohaisetPuut(alku){for(const t of trees.slice(alku)){const lista=t.type===0?pines:birches,ms=t.type===0?pineMs:birchMs;t.i=lista.length;lista.push(t);setI(stumpM,t.gi,0,-80,0,0,0);drawTree(t);
    const cs=t.zn?darkCols:t.type===0?pineCols:birchCols,cc=cs[glbHash(t.x,t.z,cs.length)];
    for(let k=1;k<ms.length;k++)ms[k].setColorAt(t.i,cc);ms[0].setColorAt(t.i,new T.Color(1,1,1).multiplyScalar(t.zn?.35:.85+glbHash(t.z,t.x,31)/100))}
  pineMs.forEach(m=>m.count=pines.length);birchMs.forEach(m=>m.count=birches.length);
  [...pineMs,...birchMs].forEach(m=>{if(m.instanceColor)m.instanceColor.needsUpdate=true})}
const PUITA_ALUSSA=trees.length;

/* rocks and star-iron ore */
function rockGeo(so){const g=new T.SphereGeometry(1,24,16),p=g.attributes.position,cs=[];
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const r=.72+fbm(x*1.3+so,z*1.3+y*1.1-so,4)*.62;x*=r;y*=r*.82;z*=r;if(y<-.25)y=-.25+(y+.25)*.25;p.setXYZ(i,x,y,z)}
  g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<p.count;i++){const m=clamp((n.getY(i)-.6)*2.6)*(fbm(p.getX(i)*2+so,p.getZ(i)*2,2)>.45?1:.3);cs.push(lerp(1,.5,m),lerp(1,.68,m),lerp(1,.36,m))}
  g.setAttribute('color',new T.Float32BufferAttribute(cs,3));return g}
const rockMat=M('#ffffff',{map:rep(rockTex,2,2),vertexColors:true,roughness:.93});
const rGeos=[rockGeo(3),rockGeo(17),rockGeo(31)];
const rockMs=rGeos.map(g=>inst(g,rockMat,140));
const oreMs=[inst(rGeos[1],M('#ffffff',{map:rep(rockTex,2,2),emissiveMap:rep(veinTex,2,2),emissive:col('#58d8ff'),emissiveIntensity:1.4,roughness:.7,metalness:.2}),30)];
const rocks=[],rCount=[0,0,0];let oreN=0;
for(let tries=0;rocks.length<230&&tries<30000;tries++){
  const ore=rocks.length>=200,x=ore?BF.x+(rnd()*2-1)*BR:(rnd()*2-1)*R*.95,z=ore?BF.z+(rnd()*2-1)*BR:(rnd()*2-1)*R*.95,h=H(x,z);
  if(h<-.5||h>46||near(x,z,8))continue;if(ore&&!inZone(x,z))continue;
  const v=rocks.length%3,sx=.8+rnd()*1.5;if(!ore&&rCount[v]>=140)continue;
  const r={x,z,y:h,s:[sx,.7+rnd()*.8,sx*(.75+rnd()*.5)],ry:rnd()*TAU,r:sx*.85,hp:ore?8:5,max:ore?8:5,alive:true,ore:ore?'star':false,zn:inZone(x,z)};
  if(ore){r.mesh=oreMs[0];r.i=oreN++}else{r.mesh=rockMs[v];r.i=rCount[v]++}rocks.push(r)}
for(let tries=0,n=0;n<120&&tries<8000;tries++){const x=OFF+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<.5||h>55||Math.hypot(x-W2SP.x,z-W2SP.z)<12||onPad(x,z))continue;const v=n%3;if(rCount[v]>=140)continue;const sx=.9+rnd()*1.8;rocks.push({x,z,y:h,s:[sx,.7+rnd()*.9,sx*(.75+rnd()*.5)],ry:rnd()*TAU,r:sx*.85,hp:5,max:5,alive:true,ore:false,zn:false,mesh:rockMs[v],i:rCount[v]++});n++}
const frostM=inst(rGeos[2],M('#ffffff',{map:rep(rockTex,2,2),emissiveMap:rep(veinTex,2,2),emissive:col('#cfefff'),emissiveIntensity:1.3,roughness:.5,metalness:.3}),60);
const crysG=(()=>{const g=new T.CylinderGeometry(.18,.24,1.6,6);g.translate(0,.7,0);return g})(),crysM=inst(crysG,M('#aef0ff',{emissive:col('#3ac8ff'),emissiveIntensity:.9,roughness:.08,metalness:.1,transparent:true,opacity:.92}),70);
let frN=0,crN=0;
for(let tries=0;(frN<55||crN<65)&&tries<20000;tries++){const x=OFF+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1||h>50||Math.hypot(x-W2SP.x,z-W2SP.z)<15||onPad(x,z))continue;
  if(frN<55&&rnd()<.5){const sx=.9+rnd()*1.2;rocks.push({x,z,y:h,s:[sx,.7+rnd()*.7,sx],ry:rnd()*TAU,r:sx*.85,hp:10,max:10,alive:true,ore:'frost',zn:false,mesh:frostM,i:frN++})}
  else if(crN<65){const sx=.8+rnd()*.8;rocks.push({x,z,y:h-.1,s:[sx,sx*(1+rnd()),sx],ry:rnd()*TAU,r:.35*sx,hp:3,max:3,alive:true,ore:'crystal',zn:false,mesh:crysM,i:crN++})}}
frostM.count=frN;crysM.count=crN;
const bogM=inst(rGeos[0],M('#8a5a3a',{map:rep(rockTex,2,2),emissiveMap:rep(veinTex,2,2),emissive:col('#ff7a2a'),emissiveIntensity:.8,roughness:.8}),60);let bgN=0;
for(let tries=0;bgN<50&&tries<8000;tries++){const x=OFF3+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<-.6||h>6||Math.hypot(x-W3SP.x,z-W3SP.z)<12||onPad(x,z))continue;const sx=.8+rnd()*.9;rocks.push({x,z,y:h-.2,s:[sx,.5+rnd()*.4,sx],ry:rnd()*TAU,r:sx*.85,hp:10,max:10,alive:true,ore:'bog',zn:false,mesh:bogM,i:bgN++})}
bogM.count=bgN;
for(let tries=0,n=0;n<230&&tries<20000;tries++){const x=OFF4+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1.5||h>35||Math.hypot(x-W4SP.x,z-W4SP.z)<12||onPad(x,z))continue;trees.push({x,z,y:h-.15,type:0,s:.7+rnd()*.5,ry:rnd()*TAU,hp:6,alive:true,fall:0,i:0,gi:trees.length,landed:false,zn:true,w4:true});n++}
const fireM=inst(rGeos[0],M('#3a1a12',{map:rep(rockTex,2,2),emissiveMap:rep(veinTex,2,2),emissive:col('#ff5a10'),emissiveIntensity:1.6,roughness:.8}),60);let fiN=0;
for(let tries=0;fiN<48&&tries<8000;tries++){const x=OFF4+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<.8||h>30||Math.hypot(x-W4SP.x,z-W4SP.z)<12||onPad(x,z))continue;const sx=.8+rnd()*.9;rocks.push({x,z,y:h-.2,s:[sx,.55+rnd()*.4,sx],ry:rnd()*TAU,r:sx*.85,hp:12,max:12,alive:true,ore:'fire',zn:false,mesh:fireM,i:fiN++})}
fireM.count=fiN;
for(let tries=0,n=0;n<330&&tries<20000;tries++){const x=OFF5+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1.5||h>30||Math.hypot(x-W5SP.x,z-W5SP.z)<12||onPad(x,z))continue;trees.push({x,z,y:h-.15,type:1,s:.9+rnd()*.6,ry:rnd()*TAU,hp:6,alive:true,fall:0,i:0,gi:trees.length,landed:false,zn:false,w5:true});n++}
for(let tries=0,n=0;n<170&&tries<20000;tries++){const x=OFF6+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1||h>20||Math.hypot(x-W6SP.x,z-W6SP.z)<12||onPad(x,z))continue;trees.push({x,z,y:h-.15,type:0,s:.8+rnd()*.6,ry:rnd()*TAU,hp:7,alive:true,fall:0,i:0,gi:trees.length,landed:false,zn:true,w6:true});n++}
lisaaMyohaisetPuut(PUITA_ALUSSA);
const kideM=inst(rGeos[0],M('#7a6a9a',{map:rep(rockTex,2,2),emissiveMap:rep(veinTex,2,2),emissive:col('#a06aff'),emissiveIntensity:1.6,roughness:.5,metalness:.3}),60);let kiN=0;
for(let tries=0;kiN<48&&tries<8000;tries++){const x=OFF5+(rnd()*2-1)*440,z=(rnd()*2-1)*440,h=H(x,z);if(h<1.5||h>32||Math.hypot(x-W5SP.x,z-W5SP.z)<12||onPad(x,z))continue;const sx=.8+rnd()*.9;rocks.push({x,z,y:h-.2,s:[sx,.6+rnd()*.4,sx],ry:rnd()*TAU,r:sx*.85,hp:14,max:14,alive:true,ore:'crys',zn:false,mesh:kideM,i:kiN++})}
kideM.count=kiN;
rockMs.forEach((m,k)=>m.count=rCount[k]);oreMs[0].count=oreN;
function drawRock(r){const k=r.alive?.55+.45*r.hp/r.max:0,m0=r.gm||r.mesh,i=r.gm?r.gj:r.i;for(const m of m0.osat||[m0]){setI(m,i,r.x,r.y,r.z,[r.s[0]*k,r.s[1]*k,r.s[2]*k],r.ry);m.instanceMatrix.needsUpdate=true}}
rocks.forEach(r=>{drawRock(r);r.mesh.setColorAt(r.i,new T.Color(1,1,1).multiplyScalar(r.zn&&!r.ore?.45:.8+rnd()*.35))});
[...rockMs,...oreMs,frostM,crysM,bogM,fireM,kideM].forEach(m=>{if(m.instanceColor)m.instanceColor.needsUpdate=true});

/* GLB-mallit (src/assets.js): Meshyn kuuset, koivut ja kivet korvaavat koodilla piirretyt mallit, kun tiedostot saapuvat.
 * Peli alkaa heti proseduraalisilla malleilla, eikä mitään odoteta. Jos mallia ei ole, kaikki pysyy ennallaan.
 * Muunnelmat: <tyyppi>.glb ja <tyyppi>-a ... -d.glb. Puu tai kivi saa muunnelman paikkansa hashista (glbHash),
 * ei rnd():stä eikä latausjärjestyksestä, joten moninpelissä kaikki näkevät saman puun samassa paikassa.
 * Puiden ja kivien indeksit (t.i, t.gi, r.i), hp:t ja verkkoviestit eivät muutu: GLB-sarja ja sen indeksi ovat
 * erillisissä kentissä (t.ms/t.mi/t.ruutu, t.kr/t.ki, r.gm/r.gj). Instanssien matriisit ja värit kopioidaan proseduraalisista
 * InstancedMesheistä, joten rnd()-kutsuja ei tehdä ja kaatuneet puut ja louhitut kivet pysyvät sellaisinaan.
 * Instanssit jaetaan ruutuihin ja etäisyystasoihin (ks. "Aluepaloittelu ja LOD" alempana).
 * Malmit (oreMs, frostM, bogM, fireM, kideM) pitävät vanhan rGeos-geometrian, koska hehkuva veinTex tarvitsee
 * pallomaiset UV:t; Meshyn UV-atlaksessa suonikuvio pirstoutuisi saarekkeiksi. */
const GLB_LEHVA=/lehv|lehti|havu|neula|latv|leaf|leaves|foliage|needle|crown|canopy/i,GLB_RUNKO=/runko|kaarna|trunk|bark|stem|wood/i;
// Meshopt-pakattujen mallien attribuutit ovat kvantisoituja (normalisoidut kokonaisluvut, KHR_mesh_quantization).
// r128:n applyMatrix4/scale eivät osaa niitä, joten muutetaan ne ensin tavallisiksi Float32-attribuuteiksi.
function glbFloat(geo){for(const k in geo.attributes){const a=geo.attributes[k];if(!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array&&!a.normalized)continue;
    const s=a.itemSize,f=new Float32Array(a.count*s),hae=[a.getX,a.getY,a.getZ,a.getW],arr=a.isInterleavedBufferAttribute?a.data.array:a.array,
      jako=!a.normalized?1:arr instanceof Int8Array?127:arr instanceof Uint8Array?255:arr instanceof Int16Array?32767:arr instanceof Uint16Array?65535:1;
    for(let i=0;i<a.count;i++)for(let c=0;c<s;c++)f[i*s+c]=jako===1?hae[c].call(a,i):Math.max(hae[c].call(a,i)/jako,-1);
    geo.setAttribute(k,new T.BufferAttribute(f,s))}return geo}
function glbOsat(g){const root=g&&(g.scene||(g.scenes&&g.scenes[0]));if(!root)return[];root.updateMatrixWorld(true);const osat=[];
  root.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.geometry||!o.geometry.attributes.position)return;const geo=glbFloat(o.geometry.clone());geo.applyMatrix4(o.matrixWorld);
    if(!geo.attributes.normal)geo.computeVertexNormals();const mat=Array.isArray(o.material)?o.material[0]:o.material;osat.push({geo,mat,nimi:((mat&&mat.name)||'')+' '+o.name})});
  return osat}
function glbLaatikko(geos){const b=new T.Box3();geos.forEach(g=>{g.computeBoundingBox();b.union(g.boundingBox)});return b}
// Onko mallilla oma väri (tekstuuri tai värillinen materiaali)? Silloin sävytetään hillitysti, muuten kuten ennen.
const glbOmaVari=m=>!!(m&&(m.map||(m.color&&Math.min(m.color.r,m.color.g,m.color.b)<.85)));
// kevyt = MeshLambertMaterial (puut): valaistus kärkipisteissä, mikä puolittaa puiden pikselikustannuksen. Meshyn puut ovat
// avoimia kaksipuolisia pintoja, joita on päällekkäin paljon. Karkeilla (roughness >= .7) puilla ero Standardiin ei juuri näy.
// Taistelukamera (src/taistelu.js) asettaa etäisyyden, jota lähempänä puut piirretään harvana rasterina (0 = pois)
const puuPeiteU={value:0};
function glbMat(src,tuuli,lumi,kevyt){let m;
  if(kevyt){m=new T.MeshLambertMaterial();for(const k of ['name','color','map','side','alphaTest','transparent','opacity','vertexColors','emissive','emissiveMap','aoMap'])if(src[k]!==undefined&&m[k]!==undefined)m[k]=src[k]&&src[k].isColor?src[k].clone():src[k]}
  else{m=src.clone();m.metalness=0;m.metalnessMap=null;if(m.roughness!==undefined)m.roughness=Math.max(m.roughness,.7)}
  if(m.map)m.map.anisotropy=ANI;
  if(tuuli)windify(m,tuuli);const ennen=m.onBeforeCompile;
  // Huurremaan kuusille lunta ylöspäin osoittaville pinnoille (instanssikohtainen aLumi 0/1)
  if(lumi)m.onBeforeCompile=s=>{ennen(s);s.vertexShader='attribute float aLumi;\nvarying float vLumi;\n'+s.vertexShader.replace('#include <beginnormal_vertex>',
`#include <beginnormal_vertex>
#ifdef USE_INSTANCING
vLumi=aLumi*smoothstep(.15,.6,normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal).y);
#else
vLumi=0.;
#endif`);s.fragmentShader='varying float vLumi;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.9),vLumi*.8);')};
  if(kevyt==='puu'){const e2=m.onBeforeCompile;m.onBeforeCompile=s=>{e2(s);s.uniforms.uPeite=puuPeiteU;s.fragmentShader='uniform float uPeite;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
`#include <clipping_planes_fragment>
if(uPeite>0.){vec2 pr=mod(floor(gl_FragCoord.xy),4.);float ra=fract(dot(pr,vec2(.25,.5625))+.03);if(ra>mix(.12,1.,smoothstep(uPeite-.8,uPeite+.4,1./gl_FragCoord.w)))discard;}`)}}
  m.customProgramCacheKey=()=>'glb'+tuuli+(lumi?'L':'')+(kevyt?'K':'')+(kevyt==='puu'?'P':'');return m}
function glbInst(geo,mat,n){const m=new T.InstancedMesh(geo,mat,Math.max(1,n));m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;if(!n)m.count=0;return m}
// Värisävy, jonka maksimikanava on L (vanhan instanssivärin sävy ilman sen tummuutta)
function glbSavy(c,L){const mx=Math.max(c.r,c.g,c.b,1e-4);return new T.Color(c.r/mx*L,c.g/mx*L,c.b/mx*L)}
const VALKO=new T.Color(1,1,1);
// Puun instanssiväri GLB-mallille. Vanha väri c on maailman sävy (pineCols/birchCols/darkCols/snowCols) tai rungon harmaa.
function puuSavy(c,t,lehva,oma){if(!oma)return c.clone();
  if(!lehva)return new T.Color().setScalar(lerp(1,c.g,.6));       // runko: tumma Musta metsä .61, muuten noin 1
  if(t.w2)return VALKO.clone().lerp(glbSavy(c,1),.35);             // Huurremaa: vaalea sinertävä (+ lumi varjostimessa)
  if(t.zn)return glbSavy(c,.42);                                   // Musta metsä ja muut tummat: sävy säilyy, ei mustaksi
  return VALKO.clone().lerp(glbSavy(c,1),.3)}                      // tavallinen: lähellä valkoista, vähän vaihtelua ja syksyn keltaa
// Puumallin osat: runko vai lehvästö (ensin materiaalin/meshin nimestä, muuten kapein osa on runko) ja mittakaava.
// k = mittakaava; LOD1-mallille annetaan täyden mallin k, jotta tasot ovat täsmälleen samankokoiset.
function puuOsat(g,kork,k){const osat=glbOsat(g);if(!osat.length)return osat;
  let lehvaNimi=false,runkoNimi=false;osat.forEach(o=>{if(GLB_LEHVA.test(o.nimi)){o.lehva=true;lehvaNimi=true}else if(GLB_RUNKO.test(o.nimi)){o.lehva=false;runkoNimi=true}});
  if(lehvaNimi||runkoNimi)osat.forEach(o=>{if(o.lehva===undefined)o.lehva=!lehvaNimi});
  else if(osat.length>1){const lev=o=>{o.geo.computeBoundingBox();const b=o.geo.boundingBox;return(b.max.x-b.min.x)+(b.max.z-b.min.z)};let kapein=osat[0];osat.forEach(o=>{o.lehva=true;if(lev(o)<lev(kapein))kapein=o});kapein.lehva=false}
  else osat[0].lehva=true;
  // GLB:n korkeus = nykyisen proseduraalisen puun korkeus (ennen t.s-kerrointa)
  if(k===undefined){const b=glbLaatikko(osat.map(o=>o.geo)),h=b.max.y>.01?b.max.y:b.max.y-b.min.y;k=kork/h}
  osat.forEach(o=>o.geo.scale(k,k,k));osat.k=k;return osat}

/* Aluepaloittelu ja LOD. Maailma jaetaan LOD_RUUTU-kokoisiin ruutuihin. Jokaisella ruudulla on omat InstancedMeshinsä
 * (muunnelma × mesh-osa × taso) ja oikea rajauspallo, joten three.js karsii näkymän ulkopuoliset ruudut myös
 * varjokartan kamerasta. Tasot: 0 = täysi GLB (heittää varjon), 1 = LOD1 (<id>-lod1.glb, ei varjoa), 2 = piilossa
 * (sumun takana). Taso vaihtuu ruutu kerrallaan pelkällä visible-lipulla, uutta ei varata.
 * Jos LOD1-tiedostoa ei ole, kaukana käytetään samaa täyttä mallia ilman varjoa: ulkonäkö pysyy samana, eikä
 * vanhan koodimallin ja Meshy-mallin välillä näy hyppäystä. Paloittelu, sumuraja ja varjottomuus tuovat silloinkin
 * suurimman osan säästöstä.
 * Arvot (mitattu 1280x720): ruutu 32 u ja lähiraja 40 u ruudun lähimpään reunaan. Täysi malli on siis aina
 * vähintään 40 u:n säteellä kamerasta (varjokameran ±40 u alue pelaajan ympärillä mahtuu siihen), ja LOD1 alkaa
 * aikaisintaan 40 u:n päästä, jossa 256 px:n LOD1 ei erotu täydestä. LOD_VIIVE estää vilkkumisen rajalla. */
const LOD_RUUTU=32,LOD_LAHI=40,LOD_VIIVE=6,LOD_SUMU=2.4;
const lodRuudut=new Map();
function lodRuutu(x,z){const cx=Math.floor(x/LOD_RUUTU),cz=Math.floor(z/LOD_RUUTU),k=cx+','+cz;let r=lodRuudut.get(k);
  if(!r)lodRuudut.set(k,r={x0:cx*LOD_RUUTU,z0:cz*LOD_RUUTU,sarjat:[],taso:-1,kaatuu:-1e9});return r}
// sarja = {lahi:[InstancedMesh], kauko:[InstancedMesh] tai null}. Tyhjiä (count 0, esim. kannot ennen kaatamista) ei piirretä.
function lodNayta(s,taso){const lahi=taso===0,kauko=s.kauko;
  for(const m of s.lahi){m.visible=taso<2&&m.count>0&&(lahi||!kauko);m.castShadow=lahi}
  if(kauko)for(const m of kauko){m.visible=taso===1&&m.count>0;m.castShadow=false}}
function lodLisaa(ru,s){ru.sarjat.push(s);lodNayta(s,ru.taso<0?2:ru.taso)}
// Kutsutaan joka kuvassa ennen piirtoa (scene.onBeforeRender). Etäisyys = kameran etäisyys ruudun lähimpään reunaan (xz).
// Sumuraja: FogExp2 peittää yli 99 % etäisyydellä LOD_SUMU/tiheys (saari päivällä noin 350 u, Huurremaa noin 220 u, yöllä vähemmän).
function lodPaivita(cam){const px=cam.position.x,pz=cam.position.z,d=scene.fog&&scene.fog.density,raja=d?Math.min(LOD_SUMU/d,cam.far):cam.far,nyt=performance.now();
  for(const r of lodRuudut.values()){const dx=Math.max(r.x0-px,px-r.x0-LOD_RUUTU,0),dz=Math.max(r.z0-pz,pz-r.z0-LOD_RUUTU,0),e=Math.sqrt(dx*dx+dz*dz);
    const taso=e>raja?2:(e<LOD_LAHI+(r.taso===0?LOD_VIIVE:0)||nyt-r.kaatuu<3000)?0:1;
    if(taso!==r.taso){r.taso=taso;for(const s of r.sarjat)lodNayta(s,taso)}}
  puskaPaivita(cam)}
scene.onBeforeRender=(_r,_s,cam)=>{if(cam&&cam.isPerspectiveCamera)lodPaivita(cam)};
// Jakaa kohteet (puut/kivet) ryhmiin: muunnelma (hash) × ruutu. Ryhmät jakavat muunnelman geometriapuskurit (glbGeo) ja materiaalit (o.mt).
function lodJako(lista,n){const rs=new Map();lista.forEach(o=>{const v=glbHash(o.x,o.z,n),ru=lodRuutu(o.x,o.z),k=v+'|'+ru.x0+','+ru.z0;let r=rs.get(k);if(!r)rs.set(k,r={v,ruutu:ru,lista:[]});r.lista.push(o)});return[...rs.values()]}
function glbGeo(geo){const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(geo.index);return g}
function glbRajaa(m,lista,sade){const b=new T.Box3(),p=new T.Vector3(),s=new T.Sphere();lista.forEach(o=>b.expandByPoint(p.set(o.x,o.y,o.z)));b.getBoundingSphere(s);s.radius+=sade;m.geometry.boundingSphere=s;m.frustumCulled=true}
// Materiaali kerran per muunnelman osa (ja lumi/ei lumi), ei per ruutu
const glbOsaMat=(o,i,f)=>(o.mt||(o.mt=[]))[i]||(o.mt[i]=f());
// Tekee ryhmän tasot (lahi aina, kauko jos LOD1 on) ja lisää ne ruutuun. Palauttaa kaikki meshit: tasoilla on sama instanssijärjestys.
function lodRyhma(r,mu,tee){const L=tee(mu.lahi,0),K=mu.kauko?tee(mu.kauko,1):null;K&&K.forEach(m=>m.receiveShadow=false);r.s={lahi:L,kauko:K};r.ms=K?L.concat(K):L;lodLisaa(r.ruutu,r.s);return r}
// ms = proseduraaliset InstancedMeshit (pineMs/birchMs), lista = puut (pines/birches), mallit = gltf-muunnelmat, lodit = niiden LOD1 tai null
function vaihdaPuut(ms,lista,mallit,lodit,tuuli){
  const kork=glbLaatikko(ms.map(m=>m.geometry)).max.y,vR=ms.find(m=>!m.lehva)||ms[0],vL=ms.find(m=>m.lehva)||ms[0];
  const muun=[];mallit.forEach((g,v)=>{const lahi=puuOsat(g,kork);if(!lahi.length)return;const kauko=lodit[v]?puuOsat(lodit[v],kork,lahi.k):[];muun.push({lahi,kauko:kauko.length?kauko:null})});
  const n=muun.length;if(!n)return 0;
  const ryhmat=lodJako(lista,n).map(r=>{const pu=r.lista,N=pu.length,lumia=pu.some(t=>t.w2);
    return lodRyhma(r,muun[r.v],osat=>{const runkoja=osat.some(o=>!o.lehva);return osat.map(o=>{const lumi=lumia&&o.lehva,geo=glbGeo(o.geo),m=glbInst(geo,glbOsaMat(o,lumi?1:0,()=>glbMat(o.mat,o.lehva?tuuli:0,lumi,'puu')),N);
      // Jos mallissa ei ole erillistä runkoa, koko puu näkyy aina (Mustan metsän kuolleet koivut eivät katoa kokonaan)
      m.lehva=o.lehva&&runkoja;const lahde=m.lehva?vL:vR,vari=o.lehva?vL:vR,oma=glbOmaVari(o.mat),ca=vari.instanceColor&&vari.instanceColor.array,c=new T.Color(),a=lumi?new Float32Array(N):null;
      pu.forEach((t,j)=>{m.instanceMatrix.array.set(lahde.instanceMatrix.array.subarray(t.i*16,t.i*16+16),j*16);if(ca)c.fromArray(ca,t.i*3);else c.setRGB(1,1,1);m.setColorAt(j,puuSavy(c,t,o.lehva,oma));if(a)a[j]=t.w2?1:0});
      if(a)geo.setAttribute('aLumi',new T.InstancedBufferAttribute(a,1));
      glbRajaa(m,pu,kork*2.2);m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;return m})})});
  ms.forEach(m=>scene.remove(m));
  ryhmat.forEach(r=>{r.ms.forEach(m=>scene.add(m));r.lista.forEach((t,j)=>{t.ms=r.ms;t.mi=j;t.ruutu=r.ruutu})});return n}
function vaihdaKivet(mallit,lodit){
  // mittakaava: vaakasäde ja korkeus kuten rockGeo (säde noin 1, litistetty, alaosa maan alla), jotta törmäyssäteet r pysyvät.
  // LOD1 saa täsmälleen saman muunnoksen kuin täysi malli.
  const vb=glbLaatikko(rGeos),vr=(vb.max.x-vb.min.x+vb.max.z-vb.min.z)/4,vh=vb.max.y-vb.min.y;
  const muun=[];mallit.forEach((g,v)=>{const osat=glbOsat(g);if(!osat.length)return;const b=glbLaatikko(osat.map(o=>o.geo)),gr=(b.max.x-b.min.x+b.max.z-b.min.z)/4||1,kxz=vr/gr,ky=clamp(vh/((b.max.y-b.min.y)||1),kxz*.6,kxz*1.6);
    const muunna=o=>{o.geo.translate(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);o.geo.scale(kxz,ky,kxz);o.geo.translate(0,vb.min.y,0)};
    const kauko=lodit[v]?glbOsat(lodit[v]):[];osat.forEach(muunna);kauko.forEach(muunna);muun.push({lahi:osat,kauko:kauko.length?kauko:null})});
  const n=muun.length;if(!n)return 0;
  const ryhmat=lodJako(rocks.filter(r=>rockMs.includes(r.mesh)),n).map(r=>{const pu=r.lista,N=pu.length;
    lodRyhma(r,muun[r.v],osat=>osat.map(o=>{const m=glbInst(glbGeo(o.geo),glbOsaMat(o,0,()=>glbMat(o.mat,0,false)),N),oma=glbOmaVari(o.mat),c=new T.Color();
      pu.forEach((q,j)=>{m.instanceMatrix.array.set(q.mesh.instanceMatrix.array.subarray(q.i*16,q.i*16+16),j*16);const ca=q.mesh.instanceColor&&q.mesh.instanceColor.array;
        if(ca)c.fromArray(ca,q.i*3);else c.setRGB(1,1,1);m.setColorAt(j,oma?new T.Color().setScalar(lerp(1,c.g,.6)):c.clone())});
      glbRajaa(m,pu,5);m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;return m}));
    r.ms[0].osat=r.ms;return r});
  rockMs.forEach(m=>scene.remove(m));
  ryhmat.forEach(r=>{r.ms.forEach(m=>scene.add(m));r.lista.forEach((q,j)=>{q.gm=r.ms[0];q.gj=j})});return n}
// Kannot: korkeus kuten stumpM (noin 0,5 u, alaosa vähän maan alla). gA kuuselle, gB koivulle (voi olla sama malli), lA/lB niiden LOD1.
// Ryhmä per ruutu ja puulaji; instanssit varataan setStumpissa vasta kaatuessa (count kasvaa), joten piilokantoja ei piirretä.
function vaihdaKannot(gA,gB,lA,lB){
  const vb=glbLaatikko([stumpM.geometry]),mat=stumpM.instanceMatrix.array;
  const osat=(g,l)=>{const os=glbOsat(g);if(!os.length)return null;const b=glbLaatikko(os.map(o=>o.geo)),h=b.max.y>.01?b.max.y:b.max.y-b.min.y,k=(vb.max.y-vb.min.y)/h,f=o=>{o.geo.scale(k,k,k);o.geo.translate(0,vb.min.y,0)};
    const ko=l?glbOsat(l):[];os.forEach(f);ko.forEach(f);return{lahi:os,kauko:ko.length?ko:null}};
  const oA=osat(gA,lA),oB=gB===gA?oA:osat(gB,lB);if(!oA||!oB)return 0;
  const ryhmat=[...lodJako(pines,1).map(r=>(r.mu=oA,r)),...lodJako(birches,1).map(r=>(r.mu=oB,r))].map(r=>{
    lodRyhma(r,r.mu,os=>os.map(o=>{const m=glbInst(glbGeo(o.geo),glbOsaMat(o,0,()=>glbMat(o.mat,0,false)),r.lista.length);m.count=0;glbRajaa(m,r.lista,3);return m}));r.n=0;return r});
  scene.remove(stumpM);
  // Jo kaatuneet puut (stumpM:ssä näkyvä kanto) saavat GLB-kannon heti
  ryhmat.forEach(r=>{r.ms.forEach(m=>scene.add(m));r.lista.forEach(t=>{t.kr=r;if(mat[t.gi*16+5]!==0)setStump(t)})});return gA===gB?1:2}
if(typeof ladatutMuunnelmat==='function'){
  const lodit=gs=>typeof ladatutLodit==='function'?ladatutLodit(gs):Promise.resolve(gs.map(()=>null));
  const glbVaihda=(tyyppi,f)=>ladatutMuunnelmat(tyyppi).then(gs=>{if(!gs.length)return;return lodit(gs).then(ls=>{try{const n=f(gs,ls);if(n)console.info('GLB-mallit käytössä: '+tyyppi+' ('+n+' muunnelmaa, LOD1: '+ls.filter(Boolean).length+'/'+gs.length+')')}catch(e){console.info('GLB-malleja '+tyyppi+' ei voitu käyttää: '+e.message)}})});
  glbVaihda('kuusi',(gs,ls)=>vaihdaPuut(pineMs,pines,gs,ls,.012));glbVaihda('koivu',(gs,ls)=>vaihdaPuut(birchMs,birches,gs,ls,.014));glbVaihda('kivi',vaihdaKivet);
  // kanto-a kuuselle ja kanto-b koivulle; jos vain toinen (tai kanto.glb) on olemassa, sitä käytetään molemmille
  glbVaihda('kanto',(gs,ls)=>{const id=k=>gs.find(g=>g.malliId===k),lod=g=>ls[gs.indexOf(g)]||null,a=id('kanto-a'),p=id('kanto'),b=id('kanto-b'),A=a||p||b,B=b||p||a;return vaihdaKannot(A,B,lod(A),lod(B))});
}


/* loose branches and stones on the ground */
const loose=[];
for(let tries=0;loose.length<520&&tries<40000;tries++){
  const nearSp=loose.length<70,x=nearSp?SP.x+(rnd()*2-1)*28:(rnd()*2-1)*R*.9,z=nearSp?SP.z+(rnd()*2-1)*28:(rnd()*2-1)*R*.9,h=H(x,z);
  if(h<1.4||h>30||inZone(x,z)||nearRing(x,z,2)||Math.hypot(x-SP.x,z-SP.z)<2.5)continue;loose.push({type:loose.length%2?'kivi':'oksa',x,z,y:h,taken:false,ry:rnd()*TAU})}
const brG=new T.CylinderGeometry(.035,.05,1.1,6);brG.rotateZ(PI/2);brG.translate(0,.05,0);
const lsG=new T.DodecahedronGeometry(.16,1);lsG.scale(1,.7,1);lsG.translate(0,.06,0);
const looseB=inst(brG,M('#ffffff',{map:barkTex}),260,false),looseS=inst(lsG,M('#ffffff',{map:rockTex,flatShading:true}),260,false);
{let bi=0,si=0;loose.forEach(l=>{if(l.type==='oksa'){l.mesh=looseB;l.i=bi++}else{l.mesh=looseS;l.i=si++}setI(l.mesh,l.i,l.x,l.y,l.z,.8+rnd()*.5,l.ry)});looseB.count=bi;looseS.count=si}

/* berry bushes */
const bushes=[];
for(let tries=0;bushes.length<110&&tries<20000;tries++){
  const x=(rnd()*2-1)*R*.9,z=(rnd()*2-1)*R*.9,h=H(x,z);
  if(h<1.8||h>18||near(x,z,5)||inZone(x,z)||slope(x,z)>1.8)continue;bushes.push({x,z,y:h,has:true,t:0});
}
const bushGeo=new T.IcosahedronGeometry(.75,1);{const p=bushGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.8+fbm(x*2,z*2+y)*.45;p.setXYZ(i,x*k,y*k,z*k)}bushGeo.computeVertexNormals()}
const bushM=inst(bushGeo,windify(M('#3f6a2c',{map:rep(leafTex,2,2),flatShading:true}),.04),bushes.length);
const berryM=inst(new T.IcosahedronGeometry(.085,1),M('#c0213c',{emissive:col('#3a0610'),roughness:.3}),bushes.length*7,false,false);
const berryPos=[];
bushes.forEach((b,i)=>{setI(bushM,i,b.x,b.y+.35,b.z,[1,.75,1],rnd()*6);const ps=[];
  for(let k=0;k<7;k++){const a=rnd()*TAU,e=rnd()*1.2,px=b.x+Math.cos(a)*Math.cos(e)*.72,pz=b.z+Math.sin(a)*Math.cos(e)*.72,py=b.y+.35+Math.sin(e)*.55;ps.push([px,py,pz]);setI(berryM,i*7+k,px,py,pz,1,0)}
  berryPos.push(ps)});
function showBerries(i,on){berryPos[i].forEach((p,k)=>setI(berryM,i*7+k,p[0],p[1],p[2],on?1:0,0));berryM.instanceMatrix.needsUpdate=true;if(PUSKA.valmis)PUSKA.likainen=true}

/* GLB-marjapuskat: marjapuska-a/-b (muunnelma glbHash:sta kuten puilla) ja marjaterttu.glb. Proseduraaliset bushM ja
 * berryM tehdään ensin kuten ennen (rnd()-kutsujen määrä ei muutu) ja poistetaan näkymästä, kun mallit ovat valmiit.
 * Kierto ja kokovaihtelu tulevat paikan hashista, eivät rnd():stä. Tertut (3-4 per pensas) roikkuvat pensaan pinnalla:
 * paikat haetaan kerran per muunnelma säteillä, jotka ammutaan vaakasuunnassa kohti pensaan keskiakselia (ensimmäinen
 * osuma = ulkopinta), ja terttu siirretään 5 cm ulospäin. Poiminta ja uudelleenkasvu käyttävät b.has:ia kuten ennen.
 * Pensaita on vain 110, joten aluepaloittelun sijaan kaikki saman muunnelman pensaat ovat yhdessä InstancedMeshissä
 * per taso (täysi / LOD1), ja instanssit järjestetään uudelleen, kun kamera on liikkunut 1,5 u tai marjat muuttuvat:
 * lähellä (LOD_LAHI) täysi malli varjoineen, kauempana LOD1 ilman varjoa, sumun takana ei mitään. Piirtokutsuja on
 * siis enintään 2 muunnelmaa × 2 tasoa + tertut (5), kuten vanhassa versiossa vähän alle (2). */
const PUSKA={valmis:false,likainen:true,px:1e9,pz:1e9,raja:0},PUSKA_TERTTU=120;
// Terttupaikat muunnelman (lepoasento, mallin koordinaatit) pinnalla: [{p: piste, a: ulospäin osoittava suunta (kulma)}]
function puskaPaikat(osat){const b=glbLaatikko(osat.map(o=>o.geo)),r=Math.max(b.max.x-b.min.x,b.max.z-b.min.z),h=b.max.y-b.min.y,cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2;
  const mt=new T.MeshBasicMaterial({side:T.DoubleSide}),ms=osat.map(o=>new T.Mesh(o.geo,mt)),rc=new T.Raycaster(),ps=[];
  for(let i=0;i<24&&ps.length<12;i++){const a=i*2.39996,y=b.min.y+h*(.5+.35*((i*.618034)%1)),o=new T.Vector3(cx+Math.cos(a)*r,y,cz+Math.sin(a)*r),d=new T.Vector3(cx-o.x,0,cz-o.z).normalize();
    rc.set(o,d);const hit=rc.intersectObjects(ms,false)[0];if(!hit)continue;ps.push({p:hit.point.clone().addScaledVector(d,-.05),a:Math.atan2(-d.x,-d.z)})}
  mt.dispose();return ps}
function vaihdaPuskat(mallit,lodit,tg){
  const tos=glbOsat(tg);if(!tos.length)return 0;
  // tertun origo varren yläpäähän, jolloin terttu roikkuu osumapisteestä alaspäin
  const tb=glbLaatikko(tos.map(o=>o.geo));tos.forEach(o=>o.geo.translate(-(tb.min.x+tb.max.x)/2,-tb.max.y+.02,-(tb.min.z+tb.max.z)/2));
  const muun=[];mallit.forEach((g,v)=>{const lahi=glbOsat(g);if(!lahi.length)return;const ko=lodit[v]?glbOsat(lodit[v]):[];const paikat=puskaPaikat(lahi);if(paikat.length<4)return;muun.push({lahi,kauko:ko.length?ko:null,paikat,n:0})});
  const n=muun.length;if(!n)return 0;
  const m4=new T.Matrix4(),m5=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),v3=new T.Vector3(),s3=new T.Vector3();let nT=0;
  bushes.forEach(b=>{const mu=muun[glbHash(b.x,b.z,n)],sc=.88+glbHash(b.x-2.3,b.z+4.9,100)/100*.27,ry=glbHash(b.x+3.1,b.z-1.7,1000)/1000*TAU;b.pv=mu;mu.n++;
    // rinteessä alin maanpinta pensaan juurella, ettei juurakko jää ilmaan
    const y0=Math.min(b.y,...[0,1,2,3].map(k=>H(b.x+Math.cos(k*PI/2+ry)*.6*sc,b.z+Math.sin(k*PI/2+ry)*.6*sc)));
    m4.compose(v3.set(b.x,y0-.04,b.z),q.setFromAxisAngle(Y,ry),s3.set(sc,sc,sc));b.pm=m4.toArray();
    const P0=mu.paikat,k=3+glbHash(b.x+.5,b.z,2),s0=glbHash(b.x,b.z+.5,P0.length),askel=Math.floor(P0.length/k);b.pt=[];
    for(let j=0;j<k;j++){const pk=P0[(s0+j*askel)%P0.length];m5.compose(pk.p,q.setFromAxisAngle(Y,pk.a+(j-1.5)*.4),s3.set(1,1,1)).premultiply(m4);b.pt.push(m5.toArray())}nT+=k});
  const tee=(osat,N,varjo)=>osat.map(o=>{const m=glbInst(glbGeo(o.geo),glbOsaMat(o,0,()=>glbMat(o.mat,varjo===null?0:.02,false,true)),N);m.frustumCulled=false;m.castShadow=!!varjo;m.receiveShadow=varjo!==null;m.count=0;scene.add(m);return m});
  muun.forEach(mu=>{mu.L=tee(mu.lahi,mu.n,true);mu.K=mu.kauko?tee(mu.kauko,mu.n,false):null});
  scene.remove(bushM);scene.remove(berryM);
  Object.assign(PUSKA,{muun,T:tee(tos,nT,null),valmis:true,likainen:true});return n}
// Kutsutaan ennen piirtoa (lodPaivita): järjestää näkyvät pensaat ja tertut instansseiksi, kun kamera on liikkunut.
function puskaPaivita(cam){const Pk=PUSKA;if(!Pk.valmis)return;const px=cam.position.x,pz=cam.position.z,d=scene.fog&&scene.fog.density,raja=d?Math.min(LOD_SUMU/d,cam.far):cam.far;
  if(!Pk.likainen&&(px-Pk.px)**2+(pz-Pk.pz)**2<2.25&&Math.abs(raja-Pk.raja)<5)return;Object.assign(Pk,{likainen:false,px,pz,raja});
  for(const mu of Pk.muun){mu.nL=0;mu.nK=0}let nT=0;const rT=Math.min(raja,PUSKA_TERTTU);
  for(const b of bushes){const mu=b.pv;if(!mu)continue;const e=Math.hypot(b.x-px,b.z-pz)-1.5;if(e>raja)continue;
    const lahi=!mu.K||e<LOD_LAHI+(b.pl?LOD_VIIVE:0);b.pl=lahi;const ms=lahi?mu.L:mu.K,i=lahi?mu.nL++:mu.nK++;for(const m of ms)m.instanceMatrix.array.set(b.pm,i*16);
    if(b.has&&e<rT)for(const t of b.pt){for(const m of Pk.T)m.instanceMatrix.array.set(t,nT*16);nT++}}
  const aseta=(ms,c)=>{if(ms)for(const m of ms){m.count=c;m.visible=c>0;m.instanceMatrix.needsUpdate=true}};
  for(const mu of Pk.muun){aseta(mu.L,mu.nL);aseta(mu.K,mu.nK)}aseta(Pk.T,nT)}
if(typeof ladatutMuunnelmat==='function')Promise.all([ladatutMuunnelmat('marjapuska'),ladattuMalli('marjaterttu')]).then(([gs,tg])=>{if(!gs.length)return;
  if(!tg){malliPuuttuu('marjaterttu');return}
  return(typeof ladatutLodit==='function'?ladatutLodit(gs):Promise.resolve(gs.map(()=>null))).then(ls=>{try{const n=vaihdaPuskat(gs,ls,tg);
    if(n)console.info('GLB-mallit käytössä: marjapuska ('+n+' muunnelmaa, LOD1: '+ls.filter(Boolean).length+'/'+gs.length+') ja marjaterttu')}catch(e){console.info('GLB-marjapuskia ei voitu käyttää: '+e.message)}})});

/* glowing mushrooms in the Black Forest */
const mush=[];for(let tries=0;mush.length<170&&tries<5000;tries++){const a=rnd()*TAU,r=Math.sqrt(rnd())*(BR-3),x=BF.x+Math.cos(a)*r,z=BF.z+Math.sin(a)*r,h=H(x,z);if(h>.5)mush.push([x,h,z,.6+rnd()*1.2])}
const stemG=new T.CylinderGeometry(.04,.06,.3,6);stemG.translate(0,.15,0);const capG=new T.SphereGeometry(.16,10,6,0,TAU,0,PI/2);capG.scale(1,.7,1);capG.translate(0,.28,0);
const stemM=inst(stemG,M('#cfc8d8'),mush.length,false),capM=inst(capG,new T.MeshBasicMaterial({color:0xffffff}),mush.length,false,false);
const mushCols=['#4fe0ff','#b46cff','#6cffd0'].map(col);
mush.forEach((m,i)=>{setI(stemM,i,m[0],m[1],m[2],m[3],rnd()*6);setI(capM,i,m[0],m[1],m[2],m[3],0);capM.setColorAt(i,mushCols[i%3])});capM.instanceColor.needsUpdate=true;

/* palisade, gate and altar */
const stakes=[];for(let a=0;a<TAU;a+=.42/BR){if(Math.abs(angD(a,gateA))<gateHalf+.02)continue;const x=BF.x+Math.cos(a)*BR,z=BF.z+Math.sin(a)*BR,h=H(x,z);if(h<-1.2)continue;stakes.push([x,h,z,.85+rnd()*.35,(rnd()-.5)*.12])}
const stakeG=new T.CylinderGeometry(.2,.23,3.6,7);stakeG.translate(0,1.5,0);const tipG=new T.ConeGeometry(.2,.55,7);tipG.translate(0,3.55,0);
const stakeM=inst(stakeG,M('#5a4a3a',{map:barkTex}),stakes.length),tipM=inst(tipG,M('#6e5a44',{map:logTex}),stakes.length);
stakes.forEach((s,i)=>{setI(stakeM,i,s[0],s[1]-.3,s[2],[1,s[3],1],rnd()*6,s[4]);setI(tipM,i,s[0],s[1]-.3,s[2],[1,s[3],1],rnd()*6,s[4])});
const gateG=new T.Group(),gateY=H(GATE.x,GATE.z);gateG.position.set(GATE.x,gateY,GATE.z);gateG.rotation.y=Math.atan2(-Math.cos(gateA),-Math.sin(gateA));scene.add(gateG);
const stoneMat=M('#ffffff',{map:rockTex,roughness:.95});
for(const s of [-1,1]){const p=new T.Mesh(new T.BoxGeometry(1.1,5.4,1.1),stoneMat);p.position.set(s*2.2,2.2,0);p.castShadow=p.receiveShadow=true;gateG.add(p)}
{const l=new T.Mesh(new T.BoxGeometry(5.8,.7,1.2),stoneMat);l.position.y=5.1;l.castShadow=true;gateG.add(l);
 const r=new T.Mesh(new T.PlaneGeometry(.35,1.5),new T.MeshBasicMaterial({map:runeTex(),transparent:true,color:col('#c070ff'),depthWrite:false,fog:false}));r.rotation.z=PI/2;r.position.set(0,5.1,-.62);r.rotation.y=PI;gateG.add(r)}
const doors=[];const doorMat=M('#ffffff',{map:rep(plankTex,1,1)}),bandMat=M('#3a3a3e',{metalness:.8,roughness:.4});
for(const s of [-1,1]){const pv=new T.Group();pv.position.set(s*1.65,0,0);gateG.add(pv);const d=new T.Mesh(new T.BoxGeometry(1.65,4.3,.18),doorMat);d.position.set(-s*.825,2.15,0);d.castShadow=d.receiveShadow=true;pv.add(d);
  for(const y of [.8,2.2,3.6]){const b=new T.Mesh(new T.BoxGeometry(1.6,.12,.22),bandMat);b.position.set(-s*.82,y,0);pv.add(b)}doors.push({pv,s})}
const altarG=new T.Group();altarG.position.set(ALT.x,H(ALT.x,ALT.z),ALT.z);scene.add(altarG);
for(let k=0;k<7;k++){const a=k/7*TAU,s=new T.Mesh(new T.CylinderGeometry(.35,.55,2.6+hash(k,9)*1.4,5),stoneMat);s.position.set(Math.cos(a)*6,1.1,Math.sin(a)*6);s.rotation.z=(hash(k,3)-.5)*.2;s.castShadow=true;altarG.add(s)}
const crystal=new T.Mesh(new T.OctahedronGeometry(.6,0),new T.MeshStandardMaterial({color:col('#b46cff'),emissive:col('#8a3cff'),emissiveIntensity:2,roughness:.2}));crystal.position.y=2.6;crystal.scale.y=1.6;altarG.add(crystal);
{const b=new T.Mesh(new T.CylinderGeometry(.9,1.2,1.5,6),stoneMat);b.position.y=.6;b.castShadow=true;altarG.add(b)}
const altarL=new T.PointLight(col('#a050ff'),2,18,1.5);altarL.position.y=3;altarG.add(altarL);
const alt1G=new T.Group();alt1G.position.set(ALT1.x,H(ALT1.x,ALT1.z),ALT1.z);alt1G.rotation.y=Math.atan2(SP.x-ALT1.x,SP.z-ALT1.z);scene.add(alt1G);
for(let k=0;k<6;k++){const a=k/6*TAU+.5,s=new T.Mesh(new T.CylinderGeometry(.35,.5,2.2+hash(k,4)*1.2,5),stoneMat);s.position.set(Math.cos(a)*5,1,Math.sin(a)*5);s.rotation.z=(hash(k,8)-.5)*.2;s.castShadow=true;alt1G.add(s)}
{const sl=new T.Mesh(new T.BoxGeometry(2.4,.9,1.4),stoneMat);sl.position.y=.45;sl.castShadow=sl.receiveShadow=true;alt1G.add(sl)}
function fireVisual(){const g=new T.Group();
  for(let k=0;k<8;k++){const a=k/8*TAU,s=new T.Mesh(new T.DodecahedronGeometry(.18,0),M('#ffffff',{map:rockTex}));s.position.set(Math.cos(a)*.6,.08,Math.sin(a)*.6);s.castShadow=true;g.add(s)}
  for(let k=0;k<3;k++){const l=new T.Mesh(new T.CylinderGeometry(.07,.08,.9,7),M('#ffffff',{map:barkTex}));l.rotation.set(PI/2-.35,k/3*TAU,0,'YXZ');l.position.y=.18;g.add(l)}
  const flames=[];[['#ff7a1a',.32,1.0],['#ffb63a',.22,.8],['#fff0a0',.12,.55]].forEach(([c,r,h])=>{const f=new T.Mesh(new T.ConeGeometry(r,h,8),new T.MeshBasicMaterial({color:col(c),transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));f.position.y=.25+h/2;f.userData.flame=1;g.add(f);flames.push(f)});
  g.userData.flames=flames;return g}
const alt1Flames=[];for(const s of [-1,1]){const p=new T.Mesh(new T.CylinderGeometry(.3,.4,1.2,7),stoneMat);p.position.set(s*1.9,.6,0);p.castShadow=true;alt1G.add(p);const f=fireVisual();f.scale.setScalar(.6);f.position.set(s*1.9,1.2,0);alt1G.add(f);alt1Flames.push(...f.userData.flames)}
{const ar=new T.Mesh(new T.PlaneGeometry(.35,1.5),new T.MeshBasicMaterial({map:runeTex(),color:col('#ff5a3a'),transparent:true,depthWrite:false,fog:false}));ar.rotation.z=PI/2;ar.position.set(0,.5,.71);alt1G.add(ar)}
const alt1L=new T.PointLight(col('#ff6a3a'),1.6,16,1.5);alt1L.position.y=2.5;alt1G.add(alt1L);
const swirlTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');const gr=g.createRadialGradient(128,128,10,128,128,128);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.4,'rgba(120,220,255,.85)');gr.addColorStop(1,'rgba(40,60,160,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=4;for(let k=0;k<5;k++){g.beginPath();for(let t=0;t<6;t+=.05){const r=t*20,a=t*1.4+k*TAU/5;g.lineTo(128+Math.cos(a)*r,128+Math.sin(a)*r)}g.stroke()}return new T.CanvasTexture(c)})();
function makePortal(p,yaw){const g=new T.Group();g.position.set(p.x,H(p.x,p.z),p.z);g.rotation.y=yaw;scene.add(g);
  const ring=new T.Mesh(new T.TorusGeometry(1.9,.3,10,32),stoneMat);ring.position.y=2.2;ring.castShadow=true;g.add(ring);
  const rm=new T.MeshBasicMaterial({map:runeTex(),color:col('#7ff3ff'),transparent:true});for(let k=0;k<9;k++){const a=k/9*TAU,rk=new T.Mesh(new T.PlaneGeometry(.18,.42),rm);rk.position.set(Math.cos(a)*1.9,2.2+Math.sin(a)*1.9,.32);rk.rotation.z=a;g.add(rk)}
  const disc=new T.Mesh(new T.CircleGeometry(1.65,48),new T.MeshBasicMaterial({map:swirlTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}));disc.position.y=2.2;g.add(disc);
  for(const s of [-1,1]){const b=new T.Mesh(new T.BoxGeometry(.8,.6,1),stoneMat);b.position.set(s*1.6,.2,0);b.castShadow=true;g.add(b)}
  const L=new T.PointLight(col('#7fd8ff'),2,14,1.5);L.position.set(0,2.2,1);g.add(L);return{g,disc,L,x:p.x,z:p.z,yaw}}

const portal1=makePortal(PORT1,Math.atan2(ALT.x-PORT1.x,ALT.z-PORT1.z)),portal2=makePortal(PORT2,Math.atan2(W2SP.x-PORT2.x,W2SP.z-PORT2.z));
{const g=new T.Group();g.position.set(TOWER.x,H(TOWER.x,TOWER.z),TOWER.z);scene.add(g);const im=new T.MeshStandardMaterial({color:col('#9fd8ff'),emissive:col('#2a6aff'),emissiveIntensity:.5,roughness:.15,metalness:.1,transparent:true,opacity:.92});
  for(let k=0;k<14;k++){const a=rnd()*TAU,r=k===0?0:4+rnd()*14,h=k===0?70:15+rnd()*30;const sp=new T.Mesh(new T.ConeGeometry(k===0?7:1.5+rnd()*2.5,h,6),im);sp.position.set(Math.cos(a)*r,h/2-2.5,Math.sin(a)*r);sp.rotation.z=(rnd()-.5)*.25;sp.castShadow=true;g.add(sp)}
  const L=new T.PointLight(col('#4fa8ff'),3,60,1.2);L.position.y=30;g.add(L)}
let kuiluHeraa=false,kuiluKiinni=false,kuiluSulku=0,tpCd=0,visitedW2=false,towerOpen=false,visitedW3=false,boss4=null,boss4Dead=false,hasClapper=false,bellSwing=0,visitedW4=false,boss5=null,boss5Dead=false,lavaAcc=0,visitedW5=false,visitedW6=false,boss6=null,boss6Dead=false,boss7=null,boss7Dead=false,hasLight=false,gameWon=false,hbT=0;
const bellG=new T.Group();bellG.position.set(BELL.x,H(BELL.x,BELL.z),BELL.z);scene.add(bellG);
const bellBeam=new T.Mesh(new T.CylinderGeometry(.9,1.6,140,16,1,true),new T.MeshBasicMaterial({color:col('#7dff6a'),transparent:true,opacity:.28,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));bellBeam.position.y=78;bellG.add(bellBeam);
for(const[x,z]of [[-1.2,-1.2],[1.2,-1.2],[-1.2,1.2],[1.2,1.2]]){const p=new T.Mesh(new T.CylinderGeometry(.16,.2,7,8),M('#ffffff',{map:barkTex}));p.position.set(x,3.5,z);p.castShadow=true;bellG.add(p)}
{const rf=new T.Mesh(new T.ConeGeometry(2.4,1.8,4),M('#ffffff',{map:rep(thatchTex,2,2)}));rf.position.y=7.8;rf.rotation.y=PI/4;rf.castShadow=true;bellG.add(rf);const bm=new T.Mesh(new T.BoxGeometry(2.8,.25,.25),M('#ffffff',{map:logTex}));bm.position.y=6.8;bellG.add(bm)}
const bellP=new T.Group();bellP.position.y=6.7;bellG.add(bellP);{const bz=M('#8a6a2a',{metalness:.9,roughness:.35,side:T.DoubleSide});const b=new T.Mesh(new T.CylinderGeometry(.35,.75,1.1,20,1,true),bz);b.position.y=-.6;b.castShadow=true;bellP.add(b);const tp=new T.Mesh(new T.SphereGeometry(.36,16,8,0,TAU,0,PI/2),bz);tp.position.y=-.05;bellP.add(tp)}

const portal3a=makePortal(PORT3a,Math.atan2(TOWER.x-PORT3a.x,TOWER.z-PORT3a.z)),portal3b=makePortal(PORT3b,Math.atan2(W3SP.x-PORT3b.x,W3SP.z-PORT3b.z));
portal3a.disc.material.color.copy(col('#9aff7a'));portal3b.disc.material.color.copy(col('#9aff7a'));
const portal4a=makePortal(PORT4a,Math.atan2(BELL.x-PORT4a.x,BELL.z-PORT4a.z)),portal4b=makePortal(PORT4b,Math.atan2(W4SP.x-PORT4b.x,W4SP.z-PORT4b.z));
for(const pp of [portal4a,portal4b]){pp.disc.material.color.copy(col('#ff7a3a'));pp.L.color.copy(col('#ff7a3a'))}
const nestG=new T.Group();nestG.position.set(NEST.x,H(NEST.x,NEST.z),NEST.z);scene.add(nestG);let nestEgg=null;
{const bas=M('#1e1a1a',{map:rockTex,roughness:.9}),twig=M('#2a1a12',{map:barkTex,roughness:1,emissive:col('#5a1a00'),emissiveIntensity:.5});
  for(let k=0;k<12;k++){const a=k/12*TAU,st=new T.Mesh(new T.DodecahedronGeometry(.8+(k%3)*.25,0),bas);st.position.set(Math.cos(a)*4.6,.3,Math.sin(a)*4.6);st.rotation.set(k,k*2,k*3);st.castShadow=true;nestG.add(st)}
  for(let k=0;k<70;k++){const a=k*2.4,r=1.6+(k%5)*.35,b=new T.Mesh(new T.CylinderGeometry(.06,.09,2.6,5),twig);b.position.set(Math.cos(a)*r,.35+(k%4)*.14,Math.sin(a)*r);b.rotation.set(PI/2,0,a+PI/2+(k%3-1)*.4);b.castShadow=true;nestG.add(b)}
  nestEgg=new T.Mesh(new T.SphereGeometry(.9,20,16),new T.MeshStandardMaterial({color:col('#ffb040'),emissive:col('#ff5a00'),emissiveIntensity:1.6,roughness:.3,emissiveMap:veinTex}));nestEgg.scale.set(1,1.3,1);nestEgg.position.y=1.4;nestEgg.castShadow=true;nestG.add(nestEgg);
  const nl=new T.PointLight(col('#ff7a2a'),3,22,1.6);nl.position.y=2.5;nestG.add(nl);
  const beam=new T.Mesh(new T.CylinderGeometry(.9,1.6,140,16,1,true),new T.MeshBasicMaterial({color:col('#ff8a3a'),transparent:true,opacity:.26,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));beam.position.y=72;nestG.add(beam)}
const CHESTS=[],RUINW=[],storeData={};
function makeChest(){const g=new T.Group(),wd=M('#ffffff',{map:plankTex,roughness:.8}),ir=M('#3a3a3e',{metalness:.85,roughness:.4}),gd=M('#d8a84a',{metalness:.9,roughness:.3,emissive:col('#4a2a00'),emissiveIntensity:.4});
  addTo(g,new T.BoxGeometry(1.1,.55,.7),wd,0,.28,0);for(const x of [-.42,.42])addTo(g,new T.BoxGeometry(.07,.57,.72),ir,x,.28,0);
  const lid=piv(0,.55,-.35,g);addTo(lid,new T.BoxGeometry(1.12,.2,.72),wd,0,.1,.35);for(const x of [-.42,.42])addTo(lid,new T.BoxGeometry(.07,.22,.74),ir,x,.1,.35);
  addTo(g,new T.BoxGeometry(.16,.2,.06),gd,0,.45,.37);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});g.userData.lid=lid;return{g,lid}}
function mergeBoxes(list){const pos=[],nor=[],uv=[],m4=new T.Matrix4(),q=new T.Quaternion(),eu=new T.Euler(),v=new T.Vector3(),one=new T.Vector3(1,1,1);
  for(const b of list){const g=new T.BoxGeometry(b[0],b[1],b[2]).toNonIndexed();eu.set(b[6]||0,b[7]||0,b[8]||0);q.setFromEuler(eu);m4.compose(v.set(b[3],b[4],b[5]),q,one);g.applyMatrix4(m4);
    const P_=g.attributes.position.array,N_=g.attributes.normal.array,U_=g.attributes.uv.array;for(let i=0;i<P_.length;i++){pos.push(P_[i]);nor.push(N_[i])}for(let i=0;i<U_.length;i++)uv.push(U_[i]);g.dispose()}
  const G2=new T.BufferGeometry();G2.setAttribute('position',new T.Float32BufferAttribute(pos,3));G2.setAttribute('normal',new T.Float32BufferAttribute(nor,3));G2.setAttribute('uv',new T.Float32BufferAttribute(uv,2));G2.computeBoundingSphere();return G2}
const RSTY={meadow:{st:'#8a857a',ac:'#5f7f2e',wood:'#6a4a2a'},dark:{st:'#3c3842',ac:'#7a3aaa',acE:'#6a1aca',wood:'#2a2026'},frost:{st:'#a4afb8',ac:'#f4f8ff',snow:1,wood:'#5a4a3a'},bog:{st:'#55543e',ac:'#4f6f22',wood:'#4a3a22',woodWalls:1},ash:{st:'#2a2422',ac:'#ff5a10',acE:'#ff4a00',wood:'#1a1412'},crys:{st:'#d8d0e8',ac:'#b08aff',acE:'#8a4aff',wood:'#6a5a7a'},void:{st:'#0e0c10',ac:'#ff1a2a',acE:'#ff0a1a',wood:'#0a0808'}};
const RMAT={};function rmat(st){if(RMAT[st])return RMAT[st];const S=RSTY[st];return RMAT[st]={stone:M(S.st,{map:rockTex,roughness:.95}),wood:M(S.wood,{map:logTex,roughness:.9}),acc:S.acE?M(S.ac,{emissive:col(S.acE),emissiveIntensity:1.6}):S.snow?M('#f4f8ff',{roughness:.7}):M(S.ac,{map:furTex,roughness:1})}}
function buildRuin(r){const S=RSTY[r.style],MT=rmat(r.style);let sd=r.seed>>>0;const R1=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
  const y0=H(r.x,r.z),cs=Math.cos(r.ry),sn=Math.sin(r.ry),W=5+Math.floor(R1()*3)*1.05,D=6+Math.floor(R1()*3)*1.05;const stone=[],acc=[],wood=[],BW=1.05,BH=.55,BT=.75,wb=S.woodWalls?wood:stone;
  const toW=(lx,lz)=>({x:r.x+lx*cs+lz*sn,z:r.z-lx*sn+lz*cs});
  for(const[ax,az,bx,bz,si]of [[-W/2,-D/2,W/2,-D/2,0],[W/2,-D/2,W/2,D/2,1],[W/2,D/2,-W/2,D/2,2],[-W/2,D/2,-W/2,-D/2,3]]){const len=Math.hypot(bx-ax,bz-az),n=Math.max(2,Math.round(len/BW)),ang=Math.atan2(-(bz-az),bx-ax),segs=[];
    for(let i=0;i<n;i++){const u=(i+.5)/n,lx=ax+(bx-ax)*u,lz=az+(bz-az)*u,door=si===2&&Math.abs(i-(n-1)/2)<1;let hg=door?0:Math.max(0,Math.round(1+R1()*5-(R1()<.25?4:0)));if((i===0||i===n-1)&&!door)hg=Math.max(hg,4+Math.floor(R1()*3));
      for(let k=0;k<hg;k++)wb.push([BW*(.93+R1()*.1),BH*(.9+R1()*.15),BT*(.9+R1()*.2),lx+(R1()-.5)*.06,BH/2+k*BH,lz+(R1()-.5)*.06,(R1()-.5)*.05,ang+(R1()-.5)*.08,(R1()-.5)*.05]);
      if(hg>0&&!S.acE)acc.push([BW*.92,.09,BT*.96,lx,hg*BH+.03,lz,0,ang,0]);if(S.acE&&hg>1&&R1()<.6)acc.push([BW*.96,.05,BT*1.03,lx,(1+Math.floor(R1()*(hg-1)))*BH,lz,0,ang,0]);segs.push(hg)}
    let i=0;while(i<n){if(segs[i]<2){i++;continue}let j=i;while(j+1<n&&segs[j+1]>=2)j++;const p0=toW(ax+(bx-ax)*i/n,az+(bz-az)*i/n),p1=toW(ax+(bx-ax)*(j+1)/n,az+(bz-az)*(j+1)/n);RUINW.push({ax:p0.x,az:p0.z,bx:p1.x,bz:p1.z,y0,h:Math.min(...segs.slice(i,j+1))*BH,t:BT/2});i=j+1}}
  for(let k=0;k<9;k++){const lx=(R1()-.5)*(W+4),lz=(R1()-.5)*(D+4);if(Math.abs(lx)<1.2&&lz>D/2-2)continue;wb.push([BW*(.5+R1()*.6),BH*(.6+R1()*.6),BT*(.5+R1()*.6),lx,.12,lz,R1()*.6,R1()*6,R1()*.6])}
  for(let k=0;k<3;k++){const lz=(R1()-.6)*D*.7,len=W*(.6+R1()*.5);wood.push([len,.24,.24,(R1()-.5)*W*.3,.6+R1()*1.5,lz,0,R1()*.5,(R1()-.5)*.9])}
  if(r.style==='frost'||r.style==='dark')for(const sx of [-1,1]){const h=3+R1()*2;stone.push([.6,h,.6,sx*W*.22,h/2,-D*.15,0,0,0])}
  const g=new T.Group();g.position.set(r.x,y0-.04,r.z);g.rotation.y=r.ry;scene.add(g);
  for(const[L,mt]of [[stone,MT.stone],[wood,MT.wood],[acc,MT.acc]])if(L.length){const m=new T.Mesh(mergeBoxes(L),mt);m.castShadow=true;m.receiveShadow=true;g.add(m)}
  if(r.chest){const c=makeChest(),lz=-D/2+1.1,w=toW(0,lz),cy=H(w.x,w.z);c.g.position.set(0,cy-y0+.02,lz);g.add(c.g);CHESTS.push({id:r.id,x:w.x,z:w.z,y:cy,style:r.style,lid:c.lid,opened:false,lidA:0})}}
function ruinBlock(o,rad,y){for(const w of RUINW){if(Math.abs(o.x-w.ax)>14||Math.abs(o.z-w.az)>14)continue;if(y>w.y0+w.h-.35)continue;const dx=w.bx-w.ax,dz=w.bz-w.az,L2=dx*dx+dz*dz||1;const t=clamp(((o.x-w.ax)*dx+(o.z-w.az)*dz)/L2),cx=w.ax+dx*t,cz=w.az+dz*t,ex=o.x-cx,ez=o.z-cz,d=Math.hypot(ex,ez),mr=rad+w.t;
  if(d<mr){if(d<1e-4){const L=Math.sqrt(L2);o.x=cx-dz/L*mr;o.z=cz+dx/L*mr}else{o.x=cx+ex/d*mr;o.z=cz+ez/d*mr}}}}
const LOOT={meadow:[['puu',3,6,1],['kivi',2,5,.8],['nahka',1,3,.7],['marja',2,5,.6],['vuorenrauta',1,2,.5],['nuoli',5,10,.5],['liha',1,2,.4]],
  dark:[['varjokristalli',2,4,1],['tahtirauta',1,3,.7],['kallo',1,1,.4],['nuoli',6,12,.5],['zombinpaa',1,1,.25],['kultamiekka',1,1,.15]],
  frost:[['jaakristalli',2,4,1],['huurrerauta',1,3,.8],['turkki',1,2,.6],['janne',1,2,.6],['huurrenuoli',6,12,.6]],
  bog:[['suorauta',2,4,1],['noidankristalli',1,3,.8],['limahyytelo',1,3,.7],['liskonsuomu',1,3,.7],['myrkkynuoli',6,12,.6]],
  crys:[['kiderauta',2,4,1],['kide',2,4,.9],['tulikristalli',1,2,.4],['kidenuoli',6,12,.6],['liha',1,3,.4]],
  void:[['varjokangas',1,3,1],['kide',2,4,.7],['kiderauta',1,3,.6],['kidenuoli',6,12,.6]],
  ash:[['tulirauta',2,4,1],['tulikristalli',1,2,.7],['tuhkanahka',1,3,.7],['piikki',1,2,.6],['tulinuoli',6,12,.6]]};
function openRuinChest(c){const key='R:'+c.id;if(!c.opened){c.opened=true;const got={};for(const[k,a,b,p]of LOOT[c.style])if(rnd()<p)got[k]=(got[k]||0)+a+Math.floor(rnd()*(b-a+1));
    if(!Object.keys(got).length){const[k,a]=LOOT[c.style][0];got[k]=a}storeData[key]=got;aani('arkku_auki')||(snd(660,.3,'sine',.1),setTimeout(()=>snd(990,.4,'sine',.08),150));bits(c.x,c.y+.9,c.z,'#ffd27a',16,4);stats.chests=(stats.chests||0)+1;sivuTapahtui('arkku');tip('chest');dirty=true}
  openStoreT({key,title:'Vanha arkku',lid:c.lid,keepOpen:true,size:12})}
const FURN={};let furnOpen=false,furnB=null,furnUiT=0;
function makeFurnace(){const g=new T.Group(),st=M('#8a857a',{map:rockTex,roughness:.95}),dk=M('#2a2624',{map:rockTex,roughness:1}),ir=M('#3a3a3e',{metalness:.8,roughness:.45}),
    glow=new T.MeshBasicMaterial({color:col('#ff7a2a'),transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}),fl=new T.MeshBasicMaterial({color:col('#ffb040'),transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false});
  addTo(g,new T.BoxGeometry(1.9,.3,1.6),st,0,.15,0);
  addTo(g,new T.CylinderGeometry(.62,.82,1.4,12),st,0,1.0,0);addTo(g,new T.SphereGeometry(.62,12,8,0,TAU,0,PI/2),st,0,1.7,0);
  addTo(g,new T.CylinderGeometry(.2,.26,1.3,10),st,0,2.6,-.1);addTo(g,new T.CylinderGeometry(.24,.24,.1,10),ir,0,3.25,-.1);
  for(let k=0;k<14;k++){const a=k/14*TAU,r=addTo(g,new T.DodecahedronGeometry(.17+(k%3)*.04,0),st,Math.cos(a)*.86,.38+(k%2)*.12,Math.sin(a)*.86);r.rotation.set(k,k*2,0)}
  addTo(g,new T.BoxGeometry(.66,.5,.3),dk,0,.62,.68);addTo(g,new T.BoxGeometry(.78,.08,.34),ir,0,.9,.7);
  addTo(g,new T.BoxGeometry(.46,.18,.4),dk,0,1.45,.58).rotation.x=-.5;addTo(g,new T.BoxGeometry(.56,.05,.46),ir,0,1.58,.62).rotation.x=-.5;
  const gl=addTo(g,new T.PlaneGeometry(.58,.42),glow,0,.62,.84);gl.castShadow=false;
  const flames=new T.Group();flames.position.set(0,.42,.62);g.add(flames);
  for(const[x,h,s]of [[-.16,.34,.09],[0,.46,.12],[.16,.3,.08],[-.06,.26,.07],[.08,.38,.09]]){const f=new T.Mesh(new T.ConeGeometry(s,h,7),fl);f.position.set(x,h/2,0);flames.add(f)}
  const L=new T.PointLight(col('#ff8a3a'),0,9,1.6);L.position.set(0,.9,1.1);g.add(L);
  flames.visible=false;g.userData.flames=flames;g.userData.glow=glow;g.userData.light=L;return g}
function furnTick(dt){for(const b of built){if(b.id!=='furnace')continue;const d=FURN[bKey(b)];let on=false;
    if(d){if(d.prog>0||(d.ore>0&&d.fuel>=3)){if(!(d.prog>0)){d.ore--;d.fuel-=3;d.prog=.0001}d.prog+=dt/8;on=true;if(d.prog>=1){d.prog=0;d.out++;dirty=true;if(furnB===b)snd(880,.15,'sine',.08)}}}
    const u=b.g.userData;if(!u.flames)continue;u.flames.visible=on;u.glow.opacity=on?.6+Math.sin(t0*9+b.x)*.2:0;u.light.intensity=on?2.2+Math.sin(t0*13+b.z)*.6:0;if(on){u.flames.children.forEach((f,i)=>{f.scale.y=.75+Math.sin(t0*(10+i*2)+i)*.3})}}
  if(furnOpen){furnUiT-=dt;if(furnUiT<=0){furnUiT=.25;renderFurn()}}}
function openFurn(b){if(P.dead||overOpen)return;furnB=b;furnOpen=true;craftOpen=true;const k=bKey(b);if(!FURN[k])FURN[k]={ore:0,fuel:0,out:0,prog:0};renderFurn();$('furn').hidden=false;snd(220,.2,'triangle',.06);tip('furnace');if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}}
function closeFurn(){furnOpen=false;craftOpen=false;furnB=null;$('furn').hidden=true;dirty=true;refreshTools();lock()}
function renderFurn(){if(!furnB)return;const d=FURN[bKey(furnB)];if(!d)return;
  $('fore').textContent=d.ore+' / 10';$('ffuel').textContent=d.fuel+' / 20';$('fout').textContent=d.out;$('fbar').style.width=Math.round((d.prog||0)*100)+'%';
  $('fstat').textContent=d.prog>0?'Tähtimalmi sulaa…':d.ore>0?'Lisää puuta – yksi malmi tarvitsee 3 puuta':d.out>0?'Valmis! Ota tähtirauta talteen.':'Lisää tähtimalmia ja puuta';
  $('fhave').textContent=`Sinulla: tähtimalmia ${inv.tahtimalmi} · puuta ${inv.puu}`;
  $('fa1').disabled=$('faA').disabled=!(inv.tahtimalmi>0&&d.ore<10);$('fw1').disabled=$('fwA').disabled=!(inv.puu>0&&d.fuel<20);$('ftake').disabled=!(d.out>0)}
let storeOpen=false,storeB=null,storeT=null,ICONS=null,dragS=null;
function buildIcons(){ICONS={};let rr=null;try{rr=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})}catch(e){rr=null}
  const sc=new T.Scene(),camI=new T.PerspectiveCamera(30,1,.01,60);if(rr){rr.setSize(96,96);rr.setPixelRatio(1);rr.outputEncoding=T.sRGBEncoding;rr.toneMapping=T.ACESFilmicToneMapping;rr.setClearColor(0x000000,0);sc.add(new T.HemisphereLight(0xffffff,0x3a3530,1.3));const dl=new T.DirectionalLight(0xffffff,1.8);dl.position.set(2,4,3);sc.add(dl)}
  for(const k of Object.keys(LABEL)){let obj=null;const it=IT[k==='puu'?'wood':k];
    if(rr&&it)obj=new T.Mesh(it[0],it[1]);else if(rr&&/nuoli$/.test(k)){obj=new T.Group();const mt=k==='tulinuoli'?arrowTM:k==='myrkkynuoli'?arrowMM:k==='huurrenuoli'?arrowHM:k==='kidenuoli'?arrowKM:arrowM;for(let a=-1;a<=1;a++){const ar=new T.Mesh(arrowG,mt);ar.position.x=a*.07;ar.rotation.z=a*.08;obj.add(ar);const tip=new T.Mesh(new T.ConeGeometry(.04,.12,5),M('#9aa0a4',{metalness:.8}));tip.position.set(a*.07,.48,0);obj.add(tip)}obj.rotation.z=-.8}
    if(obj){if(k==='puu')obj.rotation.set(.3,.5,.2);else obj.rotation.x+=.5,obj.rotation.y+=.6;sc.add(obj);obj.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(obj),c=bb.getCenter(new T.Vector3()),sz=bb.getSize(new T.Vector3()).length()||.3;
      camI.position.copy(c).add(new T.Vector3(0,.25,1).normalize().multiplyScalar(sz*1.75));camI.lookAt(c);camI.updateProjectionMatrix();rr.render(sc,camI);ICONS[k]=rr.domElement.toDataURL();sc.remove(obj)}
    else{const cv=document.createElement('canvas');cv.width=cv.height=96;const g=cv.getContext('2d');g.fillStyle=DOT[k]||'#999';g.beginPath();g.arc(48,48,30,0,TAU);g.fill();g.fillStyle='rgba(0,0,0,.55)';g.font='bold 30px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText((LABEL[k]||k)[0],48,50);ICONS[k]=cv.toDataURL()}}
  if(rr){rr.dispose();try{rr.forceContextLoss()}catch(e){}}}
function openStore(b){openStoreT({key:bKey(b),title:'Arkku',lid:b.g&&b.g.userData.lid,size:18})}
function openStoreT(t){if(P.dead||overOpen)return;if(!ICONS)buildIcons();storeT=t;storeB=t;storeOpen=true;craftOpen=true;if(!storeData[t.key])storeData[t.key]={};$('stitle').textContent=t.title;renderStore();$('store').hidden=false;if(t.lid)t.lid.rotation.x=-1.1;aani('arkku_auki',{v:.6})||snd(300,.2,'triangle',.06);if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}}
$('furn').addEventListener('click',e=>{const id=e.target.closest('button')&&e.target.closest('button').id;if(!id||!furnB)return;if(id==='fclose'){closeFurn();return}const d=FURN[bKey(furnB)];if(!d)return;
  if(id==='fa1'||id==='faA'){const n=Math.min(id==='fa1'?1:inv.tahtimalmi,10-d.ore,inv.tahtimalmi);if(n>0){inv.tahtimalmi-=n;d.ore+=n}}
  else if(id==='fw1'||id==='fwA'){const n=Math.min(id==='fw1'?1:inv.puu,20-d.fuel,inv.puu);if(n>0){inv.puu-=n;d.fuel+=n;snd(160,.2,'sawtooth',.04,.6)}}
  else if(id==='ftake'&&d.out>0){inv.tahtirauta+=d.out;toast('+'+d.out+' '+LABEL.tahtirauta);d.out=0;snd(660,.2,'sine',.08)}
  dirty=true;renderFurn()});
function closeStore(){if(storeT&&storeT.lid&&!storeT.keepOpen)storeT.lid.rotation.x=0;storeOpen=false;craftOpen=false;storeB=storeT=null;$('store').hidden=true;dirty=true;refreshTools();lock()}
function renderStore(){if(!storeT)return;const c=storeData[storeT.key]||{};const slot=(k,n,f)=>k?`<button class="slot2" draggable="true" data-k="${k}" data-f="${f}" title="${LABEL[k]||k}"><img src="${ICONS[k]||''}" alt=""><b>${n}</b></button>`:`<button class="slot2 empty" data-f="${f}" tabindex="-1"></button>`;
  const ik=Object.keys(LABEL).filter(k=>inv[k]>0),ck=Object.keys(c).filter(k=>c[k]>0);
  const fill=(ks,src,f,min,cols)=>{let h=ks.map(k=>slot(k,src[k],f)).join('');let n=Math.max(min,Math.ceil(ks.length/cols)*cols);for(let i=ks.length;i<n;i++)h+=slot('',0,f);return h};
  $('schest').innerHTML=fill(ck,c,'c',storeT.size||18,6);$('sinv').innerHTML=fill(ik,inv,'i',32,8)}
function storeMove(k,f,all){if(!storeT||!k)return;const c=storeData[storeT.key]||(storeData[storeT.key]={});const from=f==='i'?inv:c,to=f==='i'?c:inv;
  if(f==='i'&&!(c[k]>0)&&Object.keys(c).filter(x=>c[x]>0).length>=(storeT.size||18)){toast('Arkku on täynnä');return}
  const n=all?(from[k]|0):1;if(n<=0||!(from[k]>=n))return;from[k]-=n;if(from===c&&from[k]<=0)delete c[k];to[k]=(to[k]||0)+n;snd(500,.04,'square',.03);renderStore()}
$('store').addEventListener('click',e=>{if(e.target.closest('#sclose')){closeStore();return}const b=e.target.closest('button.slot2');if(b&&b.dataset.k)storeMove(b.dataset.k,b.dataset.f,true)});
$('store').addEventListener('contextmenu',e=>{const b=e.target.closest('button.slot2');if(!b)return;e.preventDefault();if(b.dataset.k)storeMove(b.dataset.k,b.dataset.f,false)});
$('store').addEventListener('dragstart',e=>{const b=e.target.closest('button.slot2');if(!b||!b.dataset.k)return;dragS={k:b.dataset.k,f:b.dataset.f};try{e.dataTransfer.setData('text/plain',b.dataset.k);e.dataTransfer.effectAllowed='move'}catch(_){}}); 
for(const id of ['schest','sinv']){const el=$(id);el.addEventListener('dragover',e=>{if(dragS){e.preventDefault();el.classList.add('drop')}});el.addEventListener('dragleave',()=>el.classList.remove('drop'));
  el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('drop');if(!dragS)return;const tgt=id==='schest'?'c':'i';if(dragS.f!==tgt)storeMove(dragS.k,dragS.f,true);dragS=null})}
$('store').addEventListener('dragend',()=>{dragS=null});
const portal5a=makePortal(PORT5a,Math.atan2(NEST.x-PORT5a.x,NEST.z-PORT5a.z)),portal5b=makePortal(PORT5b,Math.atan2(W5SP.x-PORT5b.x,W5SP.z-PORT5b.z)),portal6a=makePortal(PORT6a,Math.atan2(COLO.x-PORT6a.x,COLO.z-PORT6a.z)),portal6b=makePortal(PORT6b,Math.atan2(W6SP.x-PORT6b.x,W6SP.z-PORT6b.z));
for(const pp of [portal5a,portal5b]){pp.disc.material.color.copy(col('#c08aff'));pp.L.color.copy(col('#c08aff'))}for(const pp of [portal6a,portal6b]){pp.disc.material.color.copy(col('#ff2a3a'));pp.L.color.copy(col('#ff2a3a'))}
portal6b.disc.material.side=T.FrontSide;   // tullessa kamera jää portaalin taakse: pyörre ei saa peittää alttaria
const GUARDS=[0,1,2].map(i=>{const a=i/3*TAU+.3,x=COLO.x+Math.cos(a)*15,z=COLO.z+Math.sin(a)*15,g=new T.Group();g.position.set(x,H(x,z),z);scene.add(g);
  const mt=new T.MeshStandardMaterial({color:col('#e0c8ff'),emissive:col('#9a5aff'),emissiveIntensity:1.8,roughness:.1,transparent:true,opacity:.92});
  for(let k=0;k<5;k++){const c=new T.Mesh(new T.OctahedronGeometry(k?.6:1,0),mt);c.scale.y=k?2.2:4;c.position.set(k?Math.cos(k*1.3)*.9:0,k?1.1:3.6,k?Math.sin(k*1.3)*.9:0);c.rotation.set(k*.3,k,k*.2);c.castShadow=true;g.add(c)}
  const L=new T.PointLight(col('#b07aff'),2.2,16,1.6);L.position.y=3;g.add(L);return{x,z,g,hp:5,broken:false}});
{const g=new T.Group();g.position.set(COLO.x,H(COLO.x,COLO.z),COLO.z);scene.add(g);const st=M('#d8d0e8',{map:rockTex,roughness:.6});for(let k=0;k<12;k++){const a=k/12*TAU,p=new T.Mesh(new T.BoxGeometry(1.2,4+(k%3)*1.5,1.2),st);p.position.set(Math.cos(a)*20,2,Math.sin(a)*20);p.rotation.y=-a;p.castShadow=true;g.add(p)}
  // Korkea violetti valopylväs: näkyy koko laaksoon, jotta kristallikehän löytää. Tavallinen sekoitus (ei additiivinen), jotta se erottuu myös kirkasta taivasta vasten
  for(const[r0,r1,o]of [[2.4,3.6,.3],[.8,1.1,.6]]){const b=new T.Mesh(new T.CylinderGeometry(r0,r1,300,18,1,true),new T.MeshBasicMaterial({color:col(o>.5?'#e6ccff':'#a04aff'),transparent:true,opacity:o,depthWrite:false,fog:false,side:T.DoubleSide}));b.position.y=148;g.add(b)}}
const voidG=new T.Group();voidG.position.set(VOIDALT.x,H(VOIDALT.x,VOIDALT.z),VOIDALT.z);scene.add(voidG);let voidCore=null;
{const ob=M('#0c0a10',{map:rockTex,roughness:.3,metalness:.4}),rd=new T.MeshStandardMaterial({color:col('#ff1a2a'),emissive:col('#ff0a1a'),emissiveIntensity:2});
  for(let k=0;k<4;k++){const a=k/4*TAU+PI/4,m=new T.Mesh(new T.BoxGeometry(1.4,7,1.4),ob);m.position.set(Math.cos(a)*6,3.5,Math.sin(a)*6);m.rotation.y=-a;m.castShadow=true;voidG.add(m);const r=new T.Mesh(new T.OctahedronGeometry(.35,0),rd);r.position.set(Math.cos(a)*5.2,4.5,Math.sin(a)*5.2);voidG.add(r)}
  const b=new T.Mesh(new T.CylinderGeometry(2.2,2.6,1,8),ob);b.position.y=.5;voidG.add(b);voidCore=new T.Mesh(new T.SphereGeometry(.6,16,12),new T.MeshStandardMaterial({color:col('#fff4d0'),emissive:col('#ffd27a'),emissiveIntensity:3}));voidCore.position.y=2;voidCore.visible=false;voidG.add(voidCore);
  const L=new T.PointLight(col('#ff2a3a'),2.5,24,1.5);L.position.y=4;voidG.add(L)}
const lantern=new T.PointLight(col('#ffb070'),0,17,1.3);scene.add(lantern);
function spawnBoss6(){if(boss6&&!boss6.dead)return;boss6=spawnEnemy('boss6',{x:COLO.x,z:COLO.z});if(!boss6)return;dirty=true;toast('Kristallikolossi herää!');roar(true);cam.shake=1;startEAct(boss6,'roar',1.6)}
function spawnBoss7(){if(boss7&&!boss7.dead)return;boss7=spawnEnemy('boss7',{x:VOIDALT.x+W6DX*15,z:VOIDALT.z+W6DZ*15});if(!boss7)return;boss7.ry=Math.atan2(-W6DX,-W6DZ);dirty=true;toast('Kuilun Kita herää!');roar(true);cam.shake=1.2;startEAct(boss7,'roar',1.8)}
// Kuilun portaali on kiinni siitä hetkestä, kun sydän asetetaan alttarille, kunnes Kuilun Kita on kaatunut (myös kaverin pomo, ghost).
function updKuiluPortaali(dt){const k=kuiluHeraa||enemies.some(e=>e.type==='boss7'&&!e.dead&&!e.gone);
  if(k!==kuiluKiinni){kuiluKiinni=k;if(W6(P.x)){snd(k?70:180,1.2,'sawtooth',.1,k?.4:2.5);if(!k)toast('Portaali on taas auki')}}
  kuiluSulku=clamp(kuiluSulku+(k?dt:-dt)/1.4);const a=1-smooth(0,1,kuiluSulku);portal6b.disc.visible=a>.01;portal6b.disc.scale.setScalar(Math.max(.01,a));portal6b.L.intensity=2*a}
// Alttarin jalusta ja obeliskit ovat kiinteitä pelaajalle (pomo astuu pitkillä jaloillaan niiden yli)
const ALTTARIKIVET=[[VOIDALT.x,VOIDALT.z,2.5],...[0,1,2,3].map(k=>{const a=k/4*TAU+PI/4;return[VOIDALT.x+Math.cos(a)*6,VOIDALT.z+Math.sin(a)*6,.9]})];
function alttariBlock(o,rad){if(!W6(o.x))return;for(const[x,z,r]of ALTTARIKIVET){const dx=o.x-x,dz=o.z-z,d=Math.hypot(dx,dz)||.01,m=r+rad;if(d<m){o.x=x+dx/d*m;o.z=z+dz/d*m}}}
const alttariLahella=()=>Math.hypot(VOIDALT.x-P.x,VOIDALT.z-P.z)<(boss7Dead?3.4:5.2)&&!built.some(b=>['furnace','chest','bed','fire'].includes(b.id)&&Math.hypot(b.x-P.x,b.z-P.z)<2.2);
function spawnBoss5(){if(boss5&&!boss5.dead)return;boss5=spawnEnemy('boss5',{x:NEST.x+18,z:NEST.z});if(!boss5)return;nestEgg.visible=false;bits(NEST.x,H(NEST.x,NEST.z)+1.5,NEST.z,'#ffb040',30,8);dirty=true;toast('Tulilintu nousee liekeistä!');roar(true);cam.shake=.9;startEAct(boss5,'roar',1.6)}
const OBS=[0,2.1,4.2].map((a,k)=>{const p=OBSP[k];const g=new T.Group();g.position.set(p.x,H(p.x,p.z),p.z);scene.add(g);
  const ob=new T.Mesh(new T.CylinderGeometry(.6,1.1,8,4),M('#2a3038',{map:rockTex,flatShading:true}));ob.position.y=3.8;ob.castShadow=true;g.add(ob);
  const rp=new T.Mesh(new T.PlaneGeometry(.5,5),new T.MeshBasicMaterial({map:runeTex(),color:col('#9fe8ff'),transparent:true,depthWrite:false}));rp.position.set(0,4,.62);rp.rotation.x=-.06;g.add(rp);
  const beam=new T.Mesh(new T.CylinderGeometry(.6,.6,160,10,1,true),new T.MeshBasicMaterial({color:col('#7fe6ff'),transparent:true,opacity:.14,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));beam.position.y=84;g.add(beam);
  const L=new T.PointLight(col('#7fe6ff'),1,14,1.5);L.position.y=6;g.add(L);return{x:p.x,z:p.z,k,active:false,guarded:false,beam,L}});
const towerWall=new T.Mesh(new T.CylinderGeometry(30,30,16,56,1,true),new T.MeshStandardMaterial({color:col('#9fd8ff'),emissive:col('#2a6aff'),emissiveIntensity:.4,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false}));
towerWall.position.set(TOWER.x,H(TOWER.x,TOWER.z)+6,TOWER.z);scene.add(towerWall);
function sleep(b){respawnBed={x:b.x,z:b.z};dirty=true;
  if(enemies.some(e=>!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<18)){toast('Et voi nukkua, kun vihollisia on lähellä. Herätyspaikka on silti asetettu tähän.');return}
  if(tod<.4){toast('Herätyspaikka asetettu tähän sänkyyn. Nukkua voit illalla ja yöllä.');return}
  sleeping=true;$('fade').style.opacity=1;snd(330,1.2,'sine',.06,.7);
  setTimeout(()=>{tod=.03;dayN++;P.hp=100;P.st=100;for(const e of enemies)if(!e.def.boss&&!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<60){scene.remove(e.m.g);e.gone=true}enemies=enemies.filter(e=>!e.gone);
    stats.slept++;toast(`Nukuit yön yli. Päivä ${dayN} alkaa.`);setTimeout(()=>{$('fade').style.opacity=0;sleeping=false},700)},1100)}
function teleport(pt){tpCd=4;$('fade').style.opacity=1;snd(220,.9,'sine',.12,4);setTimeout(()=>{P.x=pt.x+Math.sin(pt.yaw)*3.5;P.z=pt.z+Math.cos(pt.yaw)*3.5;P.y=groundAt(P.x,P.z,99)+.1;P.vy=0;cam.yaw=pt.yaw;P.ry=pt.yaw;
  for(const e of enemies)if(!e.def.boss){scene.remove(e.m.g);e.gone=true}enemies=enemies.filter(e=>!e.gone);gcx=1e9;
  if(W6(P.x)){if(!visitedW6){visitedW6=true;$('lt').textContent='Kuilu';$('lx').textContent='Täällä ei ole aurinkoa eikä kuuta. Vain lyhtysi valaisee pimeyttä. Jokin katsoo sinua…';$('lore').hidden=false;loreT=10}else toast('Kuilu')}else if(W5(P.x)){if(!visitedW5){visitedW5=true;$('lt').textContent='Kristallilaakso';$('lx').textContent='Laakso, jossa kristallit kasvavat kuin puut ja hehkuvat violettina. Keskellä seisoo kristallikehä, jota vartioi jokin valtava ja ikivanha…';$('lore').hidden=false;loreT=10}else toast('Kristallilaakso')}else if(W4(P.x)){if(!visitedW4){visitedW4=true;$('lt').textContent='Tuhkamaa';$('lx').textContent='Tulen ja tuhkan maa. Laava virtaa laaksoissa, ja tulivuoren rinteellä hehkuu valtava pesä. Siinä nukkuu jotain, joka herää vain auringon paistaessa…';$('lore').hidden=false;loreT=10}else toast('Tuhkamaa')}else if(W3(P.x)){if(!visitedW3){visitedW3=true;$('lt').textContent='Usvasuo';$('lx').textContent='Loputon suo, jonka usvassa vilkkuu vihreitä valoja. Mudassa lepää ruosteista suorautaa, ja jossain suon keskellä seisoo vanha kellotorni…';$('lore').hidden=false;loreT=10}else toast('Usvasuo')}else if(W2(P.x)){if(!visitedW2){visitedW2=true;$('lt').textContent='Huurremaa';$('lx').textContent='Ikuisen talven maa. Jäiset vuoret kohoavat pilviin, ja kaukana hehkuu sininen jäätorni. Jokin suuri nukkuu sen sisällä…';$('lore').hidden=false;loreT=10}else toast('Huurremaa')}else toast('Takaisin Pohjolan saarelle');
  dirty=true;setTimeout(()=>$('fade').style.opacity=0,150)},600)}

/* dynamic grass around the player */
const bp=[];
for(let k=0;k<9;k++){const a=rnd()*TAU,r=rnd()*.32,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.3+rnd()*.45,w=.045,la=rnd()*TAU,ca=Math.cos(a+1.57)*w,sa=Math.sin(a+1.57)*w;
  const tx=x+Math.cos(la)*.14,tz=z+Math.sin(la)*.14;bp.push(x-ca,0,z-sa,x+ca,0,z+sa,tx,h,tz,x+ca,0,z+sa,x-ca,0,z-sa,tx,h,tz)}
const bladeG=new T.BufferGeometry();bladeG.setAttribute('position',new T.Float32BufferAttribute(bp,3));
bladeG.setAttribute('normal',new T.Float32BufferAttribute(bp.map((v,i)=>i%3===1?1:0),3));
// korren tyvi tummempi kuin kärki (syvyys ja sävy uuden maaston mukaan)
bladeG.setAttribute('color',new T.Float32BufferAttribute(bp.flatMap((v,i)=>i%3===1?(v>0?[1,1,1]:[.38,.42,.36]):[]),3));
const GN=17000,GSP=.5,GRAD=38;
const grassM=inst(bladeG,windify(new T.MeshLambertMaterial({color:0xffffff,vertexColors:true}),.17),GN,false,false);
const gCols=['#4f7330','#5a7d34','#435f26','#6f773a','#5f8034','#7d7c40'].map(col);
for(let i=0;i<GN;i++)grassM.setColorAt(i,gCols[Math.floor(hash(i,7)*gCols.length)]);
grassM.instanceColor.needsUpdate=true;grassM.count=0;
let gcx=1e9,gcz=1e9;const floorCells=new Set();

/* runestones */
runes.forEach(r=>{const g=new T.Group(),h=H(r.x,r.z);g.position.set(r.x,h-.2,r.z);g.rotation.y=Math.atan2(SP.x-r.x,SP.z-r.z);
  const st=new T.Mesh(new T.CylinderGeometry(.42,.6,3,6),M('#ffffff',{map:rep(rockTex,1,2),flatShading:true}));st.scale.z=.45;st.position.y=1.5;st.castShadow=true;g.add(st);
  const gl=new T.Mesh(new T.PlaneGeometry(.45,1.9),new T.MeshBasicMaterial({map:runeTex(),color:col('#7ff3ff'),transparent:true,depthWrite:false,fog:false}));gl.position.set(0,1.6,.27);g.add(gl);
  const L=new T.PointLight(col('#4fe0ff'),1.4,11,1.5);L.position.set(0,1.8,1);g.add(L);
  r.glow=gl;r.light=L;scene.add(g);});
