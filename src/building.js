/* items lying on the ground */
const NAMES={puu:'puuta',kivi:'kiveä',marja:'marjaa',nahka:'nahkaa',liha:'lihaa',vuorenrauta:'vuorenrautaa',tahtimalmi:'tähtimalmia',tahtirauta:'tähtirautaa',varjokristalli:'varjokristallia',avain:'avain',kruunu:'kruunu',susipaa:'suden päätä',kallo:'kalloa',zombinpaa:'zombin päätä',kultamiekka:'kultaista miekkaa',huurrerauta:'huurrerautaa',jaakristalli:'jääkristallia',turkki:'yetin turkkia',janne:'jännettä',nuoli:'nuolta',huurrenuoli:'huurrenuolta',myrkkynuoli:'myrkkynuolta',suorauta:'suorautaa',limahyytelo:'limahyytelöä',noidankristalli:'noidan kristallia',liskonsuomu:'liskon suomua',suonsydan:'suon sydän',tulirauta:'tulirautaa',tulikristalli:'tulikristallia',tuhkanahka:'tuhkanahkaa',piikki:'skorpionin piikkiä',tulinuoli:'tulinuolta',tulisydan:'tulisydän',pihka:'pihkaa',soihtu:'soihtua',kide:'kidettä',kiderauta:'kiderautaa',kidesydan:'kidesydän',varjokangas:'varjokangasta',kidenuoli:'kidenuolta',jatinsydan:'lohikäärmeen sydän'};
const LABEL={puu:'Puu',kivi:'Kivi',marja:'Marjat',nahka:'Nahka',liha:'Liha',vuorenrauta:'Vuorenrauta',tahtimalmi:'Tähtimalmi',tahtirauta:'Tähtirauta',varjokristalli:'Varjokristalli',avain:'Mustan metsän avain',susipaa:'Suden pää',kallo:'Luurangon kallo',zombinpaa:'Zombin pää',kultamiekka:'Kultainen miekka',huurrerauta:'Huurrerauta',jaakristalli:'Jääkristalli',turkki:'Yetin turkki',janne:'Jänne',nuoli:'Nuolet',huurrenuoli:'Huurrenuolet',myrkkynuoli:'Myrkkynuolet',suorauta:'Suorauta',limahyytelo:'Limahyytelö',noidankristalli:'Noidan kristalli',liskonsuomu:'Liskon suomu',tulirauta:'Tulirauta',tulikristalli:'Tulikristalli',tuhkanahka:'Tuhkanahka',piikki:'Skorpionin piikki',tulinuoli:'Tulinuolet',pihka:'Pihka',soihtu:'Soihtu',kide:'Kide',kiderauta:'Kiderauta',varjokangas:'Varjokangas',kidenuoli:'Kidenuolet',jatinsydan:'Lohikäärmeen sydän',suonsydan:'Suon sydän',tulisydan:'Tulisydän',kidesydan:'Kidesydän'};
const DOT={puu:'#a87a4a',kivi:'#9a978f',marja:'#c0213c',nahka:'#8a5a34',liha:'#c0503c',vuorenrauta:'#8d949a',tahtimalmi:'#4a6a9a',tahtirauta:'#58d8ff',varjokristalli:'#b46cff',susipaa:'#7d776c',kallo:'#d8d0b8',zombinpaa:'#6f8a5a',kultamiekka:'#f0c040',huurrerauta:'#dff4ff',jaakristalli:'#7fe6ff',turkki:'#eef2f4',janne:'#d8c8a0',nuoli:'#a87a4a',huurrenuoli:'#9fd8ff',myrkkynuoli:'#9aff5a',suorauta:'#c0703a',limahyytelo:'#6ac03a',noidankristalli:'#a0ff6a',liskonsuomu:'#5a7a2a',avain:'#e3b04a',tulirauta:'#ff5a1a',tulikristalli:'#ffb040',tuhkanahka:'#5a5250',piikki:'#3a1a0a',tulinuoli:'#ff8a2a',pihka:'#f0a020',soihtu:'#ffb040',kide:'#d8b8ff',kiderauta:'#c8b8ff',varjokangas:'#2a2030',kidenuoli:'#e8d8ff',jatinsydan:'#9fe8ff',suonsydan:'#8aff4a',tulisydan:'#ffa030',kidesydan:'#e0b0ff'};
const IT=(()=>{const log=new T.CylinderGeometry(.16,.17,1.15,10);log.rotateZ(PI/2);
  const o={wood:[log,M('#ffffff',{map:barkTex}),.16],kivi:[new T.DodecahedronGeometry(.17,1),M('#ffffff',{map:rockTex,flatShading:true}),.13],
    nahka:[new T.BoxGeometry(.5,.06,.4),M('#8a5a34',{map:furTex}),.04],liha:[new T.SphereGeometry(.16,10,8),M('#b0403a',{roughness:.5}),.12],marja:[new T.SphereGeometry(.09,8,6),M('#c0213c',{roughness:.3}),.08],
    vuorenrauta:[new T.DodecahedronGeometry(.17,0),M('#6d7378',{metalness:.8,roughness:.4,emissive:col('#3a1a0a'),emissiveIntensity:.4}),.13],
    tahtimalmi:[new T.DodecahedronGeometry(.18,0),M('#3a3e48',{map:rockTex,roughness:.7,metalness:.3,emissive:col('#2a7aff'),emissiveMap:veinTex,emissiveIntensity:1.1,flatShading:true}),.14],
    tahtirauta:[new T.DodecahedronGeometry(.17,0),M('#7fb8ff',{metalness:.8,roughness:.25,emissive:col('#2a7aff'),emissiveIntensity:1.2}),.13],
    varjokristalli:[new T.OctahedronGeometry(.17,0),M('#b46cff',{emissive:col('#7a2cff'),emissiveIntensity:1.6,roughness:.2}),.15],
    avain:[new T.TorusGeometry(.16,.04,8,18),M('#e3b04a',{metalness:.9,roughness:.25,emissive:col('#a06a10'),emissiveIntensity:1.2}),.2],
    susipaa:[new T.SphereGeometry(.2,10,8),M('#7d776c',{map:furTex,roughness:1}),.16],kallo:[new T.SphereGeometry(.15,10,8),M('#d8d0b8',{map:rockTex,roughness:.7}),.13],suorauta:[new T.DodecahedronGeometry(.18,0),M('#8a4a2a',{metalness:.6,roughness:.6,emissive:col('#5a1a00'),emissiveIntensity:.6}),.14],
    limahyytelo:[new T.SphereGeometry(.15,10,8),new T.MeshStandardMaterial({color:col('#6ac03a'),transparent:true,opacity:.8,roughness:.1,emissive:col('#1a4a0a')}),.12],
    noidankristalli:[new T.OctahedronGeometry(.17,0),M('#a0ff6a',{emissive:col('#4aff1a'),emissiveIntensity:1.4,roughness:.2}),.15],
    liskonsuomu:[new T.CylinderGeometry(.16,.16,.03,6),M('#5a7a2a',{metalness:.4,roughness:.4}),.03],
    suonsydan:[new T.IcosahedronGeometry(.3,1),M('#8aff4a',{emissive:col('#3aaa0a'),emissiveIntensity:2,roughness:.2}),.3],
    kide:[new T.OctahedronGeometry(.17,0),new T.MeshStandardMaterial({color:col('#e0c8ff'),emissive:col('#9a5aff'),emissiveIntensity:1.8,roughness:.1}),.15],kiderauta:[new T.DodecahedronGeometry(.18,0),M('#d8d0f0',{metalness:.8,roughness:.15,emissive:col('#7a4aff'),emissiveIntensity:1.1}),.14],
    kidesydan:[new T.IcosahedronGeometry(.3,1),M('#e8d0ff',{emissive:col('#9a4aff'),emissiveIntensity:2.2,roughness:.1}),.3],varjokangas:[new T.BoxGeometry(.5,.04,.4),M('#0a080c',{map:clothTex,roughness:1,emissive:col('#1a0010'),emissiveIntensity:.6}),.03],
    pihka:[new T.SphereGeometry(.11,10,8),new T.MeshStandardMaterial({color:col('#f0a020'),emissive:col('#8a4a00'),emissiveIntensity:.6,roughness:.15,transparent:true,opacity:.88}),.09],soihtu:[new T.CylinderGeometry(.04,.05,.7,7),M('#ffffff',{map:barkTex}),.05],
    tulirauta:[new T.DodecahedronGeometry(.18,0),M('#5a2416',{metalness:.7,roughness:.4,emissive:col('#ff4a00'),emissiveIntensity:1.2}),.14],tulikristalli:[new T.OctahedronGeometry(.17,0),M('#ffb040',{emissive:col('#ff6a00'),emissiveIntensity:1.8,roughness:.2}),.15],
    tuhkanahka:[new T.BoxGeometry(.5,.06,.4),M('#3a3230',{map:furTex}),.04],piikki:[new T.ConeGeometry(.07,.32,6),M('#1a0a04',{emissive:col('#ff5a00'),emissiveIntensity:.9}),.06],tulisydan:[new T.IcosahedronGeometry(.3,1),M('#ffa030',{emissive:col('#ff5a00'),emissiveIntensity:2.2,roughness:.2}),.3],
    huurrerauta:[new T.DodecahedronGeometry(.17,0),M('#e8f6ff',{metalness:.85,roughness:.2,emissive:col('#4aa8ff'),emissiveIntensity:1}),.13],
    jaakristalli:[new T.CylinderGeometry(.08,.1,.4,6),M('#aef0ff',{emissive:col('#3ac8ff'),emissiveIntensity:1.4,roughness:.1}),.2],
    turkki:[new T.BoxGeometry(.55,.07,.45),M('#eef2f4',{map:furTex,roughness:1}),.04],janne:[new T.TorusGeometry(.12,.02,6,14),M('#d8c8a0'),.03],
    jatinsydan:[new T.IcosahedronGeometry(.3,1),M('#bff4ff',{emissive:col('#3ac8ff'),emissiveIntensity:2,roughness:.1}),.3],
    kultamiekka:[bladeGeo(.85,.045),M('#f0c040',{metalness:1,roughness:.2,emissive:col('#7a4a00'),emissiveIntensity:.9}),.1],zombinpaa:[new T.SphereGeometry(.17,10,8),M('#6f8a5a',{map:furTex,roughness:.8}),.14],
    kruunu:[new T.TorusGeometry(.2,.05,8,18),M('#e3b04a',{metalness:.9,roughness:.25,emissive:col('#a06a10'),emissiveIntensity:1.2}),.2]};return o})();
const items=[];
function dropItem(type,x,y,z,ry=0,vx=0,vy=0,vz=0){const d=IT[type],m=new T.Mesh(d[0],d[1]);m.castShadow=true;m.rotation.y=ry;
  if(type==='avain'){const s=new T.Mesh(new T.CylinderGeometry(.035,.035,.55,8),d[1]);s.rotation.z=PI/2;s.position.x=.4;m.add(s);for(const k of [.55,.65]){const t=new T.Mesh(new T.BoxGeometry(.04,.14,.05),d[1]);t.position.set(k,-.08,0);m.add(t)}m.scale.setScalar(1.6)}
  scene.add(m);items.push({type,inv:type==='wood'?'puu':type,amt:type==='wood'?3:1,m,x,y,z,vx,vy,vz,ry,settled:false,t:0,mag:false,r:d[2]*(type==='avain'?1.6:1),spin:['avain','kruunu','varjokristalli','kultamiekka','jaakristalli','jatinsydan','noidankristalli','suonsydan','tulikristalli','tulisydan','kide','kidesydan'].includes(type)})}

/* building */
const G=2.4,LH=2.4,LR=LH/12,DW=1.05;
const PIECES=[{id:'floor',n:'Lattia',c:{puu:2}},{id:'wall',n:'Seinä',c:{puu:3}},{id:'window',n:'Ikkunaseinä',c:{puu:3}},{id:'door',n:'Oviaukko',c:{puu:3}},{id:'gable',n:'Pääty',c:{puu:2}},{id:'roof',n:'Katto',c:{puu:2}},{id:'stairs',n:'Portaat',c:{puu:3}},{id:'fire',n:'Nuotio',c:{puu:5,kivi:3}},{id:'bed',n:'Sänky',c:{puu:6,nahka:4}},{id:'chest',n:'Arkku',c:{puu:8,kivi:2}},{id:'furnace',n:'Sulatusuuni',c:{kivi:50,puu:20}}];
const EDGE={wall:1,window:1,door:1,gable:1};
const wallLogM=M('#ffffff',{map:logTex,roughness:.85}),plankM=M('#ffffff',{map:plankTex,roughness:.8}),plankM2=M('#ffffff',{map:rep(plankTex,.6,.6),roughness:.8}),
  thatchM=M('#ffffff',{map:rep(thatchTex,2,2),roughness:1,side:T.DoubleSide}),frameM=M('#c49a68',{map:logTex});
const logCache={};
const logOf=len=>logCache[len]||(logCache[len]=(()=>{const g=new T.CylinderGeometry(LR,LR,len,12);g.rotateZ(PI/2);return g})());
function pieceMesh(id){
  if(id==='fire')return fireVisual();
  if(id==='chest')return makeChest().g;
  if(id==='furnace')return makeFurnace();
  if(id==='bed'){const g=new T.Group(),add=(geo,mat,x,y,z)=>addTo(g,geo,mat,x,y,z);add(new T.BoxGeometry(1.15,.22,2.2),plankM,0,.28,0);
    for(const[x,z]of [[-.5,-1],[.5,-1],[-.5,1],[.5,1]])add(new T.BoxGeometry(.12,.3,.12),plankM,x,.13,z);
    add(new T.BoxGeometry(1.2,.75,.12),plankM,0,.5,-1.08);add(new T.BoxGeometry(1.02,.16,1.95),M('#e8dcc4',{map:clothTex}),0,.46,.05);
    add(new T.BoxGeometry(.6,.12,.32),M('#f2ead8',{map:clothTex}),0,.58,-.78);add(new T.BoxGeometry(1.08,.1,1.25),M('#8a7558',{map:furTex,roughness:1}),0,.58,.38);return g}
  const g=new T.Group(),add=(geo,mat,x,y,z)=>addTo(g,geo,mat,x,y,z);
  if(id==='floor'){add(new T.BoxGeometry(G,.16,G),plankM,0,-.08,0);for(const s of [-1,1])add(logOf(G),wallLogM,0,-.26,s*(G/2-.2))}
  else if(id==='wall'||id==='window'||id==='door'){
    const L=G+.28,W=id==='door'?DW:1.0,sl=(G-W)/2+.14,sx=W/2+sl/2-.07;
    for(let i=0;i<6;i++){const y=LR+i*2*LR,gap=(id==='window'&&(i===2||i===3))||(id==='door'&&i<5);
      if(gap){for(const s of [-1,1])add(logOf(+sl.toFixed(3)),wallLogM,s*sx,y,0)}else add(logOf(L),wallLogM,0,y,0).rotation.x=i*1.3}
    if(id==='window'){add(new T.BoxGeometry(W+.1,.07,.44),frameM,0,4*LR,0);add(new T.BoxGeometry(W+.1,.07,.44),frameM,0,8*LR,0);add(new T.BoxGeometry(.05,4*LR,.05),frameM,0,6*LR,0)}
    if(id==='door')for(const s of [-1,1])add(new T.BoxGeometry(.1,10*LR,.44),frameM,s*W/2,5*LR,0);
  }
  else if(id==='gable'){const s=new T.Shape();s.moveTo(-G/2-.12,0);s.lineTo(G/2+.12,0);s.lineTo(G/2+.12,G/2+.06);s.closePath();
    const eg=new T.ExtrudeGeometry(s,{depth:.36,bevelEnabled:false});eg.translate(0,0,-.18);add(eg,plankM2,0,0,0)}
  else if(id==='roof'){const ang=Math.atan2(G/2,G),len=Math.hypot(G,G/2)+.4;const b=add(new T.BoxGeometry(G+.3,.14,len),thatchM,0,G/4+.16,0);b.rotation.x=-ang;
    const be=add(logOf(G+.3),wallLogM,0,.05,-G/2+.05);be.scale.set(1,.7,.7)}
  else if(id==='stairs'){for(let k=0;k<8;k++)add(new T.BoxGeometry(G*.78,.09,G/8+.04),plankM,0,(k+1)*LH/8-.045,-G/2+(k+.5)*G/8);
    const ang=Math.atan2(LH,G),len=Math.hypot(G,LH);for(const s of [-1,1]){const st=add(new T.BoxGeometry(.1,.24,len),plankM,s*G*.41,LH/2-.1,0);st.rotation.x=-ang}}
  return g;
}
const builtRoot=new T.Group();scene.add(builtRoot);
const built=[];
const ghostMat=new T.MeshBasicMaterial({color:0x66ff88,transparent:true,opacity:.42,depthWrite:false});
let ghost=null,ghostId='',sel=0,rotFlip=0,place=null,levelOff=0;
function setGhost(id){if(ghost)scene.remove(ghost);ghost=pieceMesh(id);ghost.traverse(o=>{if(o.isMesh){o.material=ghostMat;o.castShadow=false;o.receiveShadow=false}});ghostId=id;scene.add(ghost)}
const edgeSegs=b=>b.id==='door'?[[-G/2,-DW/2],[DW/2,G/2]]:[[-G/2,G/2]];
const has=c=>Object.keys(c).every(k=>(inv[k]||0)>=c[k]);
const pay=c=>{for(const k in c)inv[k]-=c[k]},refund=c=>{for(const k in c)inv[k]+=c[k]};
const costTxt=c=>Object.keys(c).map(k=>`${c[k]} ${NAMES[k]}`).join(', ');
function computePlace(){
  const pc=PIECES[sel],fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw),ax=P.x+fx*3.4,az=P.z+fz*3.4;
  if(pc.id==='fire'||pc.id==='bed'||pc.id==='chest'||pc.id==='furnace'){const x=P.x+fx*2.4,z=P.z+fz*2.4,y=groundAt(x,z,P.y+1);return{id:pc.id,x,z,rot:pc.id==='bed'||pc.id==='chest'||pc.id==='furnace'?((((Math.round(cam.yaw/(PI/2))%4)+4)%4+rotFlip)%4):0,base:y,L:0,y,edge:false,ok:has(pc.c)&&(W2(x)||H(x,z)>.3)&&!inZone(x,z)}}
  let x,z,rot,edge=!!EDGE[pc.id];
  if(edge){if(Math.abs(fz)>=Math.abs(fx)){x=Math.round(ax/G)*G;z=(Math.round(az/G-.5)+.5)*G;rot=0}else{z=Math.round(az/G)*G;x=(Math.round(ax/G-.5)+.5)*G;rot=1}if(pc.id==='gable')rot+=rotFlip%2*2}
  else{x=Math.round(ax/G)*G;z=Math.round(az/G)*G;rot=(((Math.round(cam.yaw/(PI/2))%4)+4)%4+rotFlip)%4}
  let base=null,bd=1e9;for(const b of built){if(b.id==='fire')continue;const d=Math.hypot(b.x-x,b.z-z);if(d<G*1.6&&d<bd){bd=d;base=b.base}}
  if(base===null){let m=-99;const hs=edge?[[rot%2?0:-G/2,rot%2?-G/2:0],[rot%2?0:G/2,rot%2?G/2:0],[0,0]]:[[-G/2,-G/2],[G/2,-G/2],[-G/2,G/2],[G/2,G/2],[0,0]];
    for(const[a,c]of hs)m=Math.max(m,H(x+a,z+c));base=Math.ceil(m*10)/10+.05}
  const same=b=>Math.abs(b.x-x)<.05&&Math.abs(b.z-z)<.05;
  const pl=Math.max(0,Math.round((P.y-base)/LH)),taken=(L,f)=>built.some(b=>f(b)&&same(b)&&b.L===L);let L=0;
  if(edge){let mx=-1;for(const b of built)if(b.edge&&same(b))mx=Math.max(mx,b.L);L=Math.max(mx+1,pl)}
  else if(pc.id==='floor')L=pl;
  else if(pc.id==='roof'){let wl=-1;for(const b of built)if(b.edge&&b.id!=='gable'&&Math.hypot(b.x-x,b.z-z)<G*.55)wl=Math.max(wl,b.L);L=Math.max(wl+1,pl+1,1)}
  else if(pc.id==='stairs')L=pl;
  L=Math.max(0,L+levelOff);
  const cls=b=>edge?b.edge:b.id===pc.id;let dup=taken(L,cls);
  if(dup&&!levelOff&&pc.id!=='roof'){for(let k=L+1;k<6;k++)if(!taken(k,cls)){L=k;dup=false;break}}
  const y=base+L*LH,ok=has(pc.c)&&base>-.2&&!dup&&L<6&&nearRing(x,z,2)===false;
  return{id:pc.id,x,z,rot,base,L,y,edge,ok};
}
function addPiece(id,x,z,base,L,rot){
  const g=pieceMesh(id),y=base+L*LH;g.position.set(x,y,z);g.rotation.y=rot*PI/2;
  if(L===0&&(id==='floor'||EDGE[id]||id==='stairs')){
    let mn=99;const pts=id==='floor'||id==='stairs'?[[-G/2,-G/2],[G/2,-G/2],[-G/2,G/2],[G/2,G/2],[0,0]]:[[-G/2,0],[G/2,0],[0,0]];
    for(const[a,c]of pts){const ca=Math.cos(rot*PI/2),sa=Math.sin(rot*PI/2);mn=Math.min(mn,H(x+a*ca+c*sa,z-a*sa+c*ca))}
    const top=id==='floor'?-.36:0,hgt=y+top-(mn-.4);
    if(hgt>.05){const f=new T.Mesh(new T.BoxGeometry(id==='floor'||id==='stairs'?G:G+.2,hgt,id==='floor'||id==='stairs'?G:.4),stoneMat);f.position.y=top-hgt/2;f.castShadow=f.receiveShadow=true;g.add(f)}}
  builtRoot.add(g);const b={id,x,z,base,L,rot,y,g,edge:!!EDGE[id]};g.userData.piece=b;built.push(b);
  if(id==='fire'){b.flames=g.userData.flames;fires.push(b);respawn={x,z}}
  if(id==='floor'&&L===0){floorCells.add(Math.round(x/G)+','+Math.round(z/G));gcx=1e9}
  return b;
}
function removePiece(b){if(b.id==='fire')keittoPura(b);if(b.id==='bed'&&respawnBed&&Math.hypot(respawnBed.x-b.x,respawnBed.z-b.z)<.1)respawnBed=null;builtRoot.remove(b.g);built.splice(built.indexOf(b),1);if(b.id==='fire'){fires.splice(fires.indexOf(b),1);respawn=fires.length?{x:fires[fires.length-1].x,z:fires[fires.length-1].z}:{x:SP.x,z:SP.z}}
  if(b.id==='floor'&&b.L===0){floorCells.delete(Math.round(b.x/G)+','+Math.round(b.z/G));gcx=1e9}}
function groundAt(x,z,y){
  let h=Math.max(H(x,z),W2(x)?.02:-1.1);
  for(const b of built){
    if(b.id==='floor'){if(Math.abs(x-b.x)<G/2+.05&&Math.abs(z-b.z)<G/2+.05&&b.y<=y+.75)h=Math.max(h,b.y)}
    else if(b.id==='stairs'){const ca=Math.cos(b.rot*PI/2),sa=Math.sin(b.rot*PI/2),dx=x-b.x,dz=z-b.z,lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;
      if(Math.abs(lx)<G*.42&&Math.abs(lz)<G/2+.05){const top=b.y+clamp((lz+G/2)/G)*LH;if(top<=y+.75)h=Math.max(h,top)}}
  }
  return h;
}
function pushWalls(o,rad,yb,ht){
  for(const b of built){if(!b.edge)continue;const top=b.y+(b.id==='gable'?G/2:LH);if(yb>top-.2||yb+ht<b.y+.05)continue;
    const ax=b.rot%2===0,dx=o.x-b.x,dz=o.z-b.z;let u=ax?dx:dz,v=ax?dz:dx;if(Math.abs(v)>rad+.4||Math.abs(u)>G/2+rad+.3)continue;
    for(const[a,c]of edgeSegs(b)){const cu=clamp(u,a,c),du=u-cu,d=Math.hypot(du,v),mr=rad+.2;
      if(d<mr){if(d<1e-4){v=mr}else{u=cu+du/d*mr;v=v/d*mr}}}
    if(ax){o.x=b.x+u;o.z=b.z+v}else{o.z=b.z+u;o.x=b.x+v}}
}
let gateOpen=false,gateAnim=0;
function ringBlock(o,px,pz,rad){
  const dx=o.x-BF.x,dz=o.z-BF.z,d=Math.hypot(dx,dz)||1,pd=Math.hypot(px-BF.x,pz-BF.z);
  if(Math.abs(d-BR)>rad+.6&&Math.abs(pd-BR)>rad+.6&&Math.sign(d-BR)===Math.sign(pd-BR))return;
  if(gateOpen&&gateAnim>.6&&Math.abs(angD(Math.atan2(dz,dx),gateA))<gateHalf*.8)return;
  const side=pd>=BR?1:-1,tr=BR+side*(rad+.45);if(side>0?d<tr:d>tr){o.x=BF.x+dx/d*tr;o.z=BF.z+dz/d*tr}
}
function sheltered(){for(const b of built)if(b.id==='roof'&&Math.abs(P.x-b.x)<G/2&&Math.abs(P.z-b.z)<G/2&&b.y>P.y)return true;return false}

/* sound */
let ac=null;
function snd(f,d=.15,type='square',v=.08,slide=0){if(!ac)return;try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(aaniUlos());o.start(t);o.stop(t+d+.02)}catch(e){}}
function thud(v=.25,f=700){if(!ac)return;try{const t=ac.currentTime,n=ac.sampleRate*.2|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
  const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;fl.type='lowpass';fl.frequency.value=f;g.gain.value=v;s.connect(fl);fl.connect(g);g.connect(aaniUlos());s.start(t)}catch(e){}}
const roar=(deep)=>{if(aani('pomo_karjunta',{r:deep?.85:1.12}))return;snd(deep?55:90,1.1,'sawtooth',.13,.6);snd(deep?82:130,.9,'square',.05,.5)};
