/* day/night */
const D={top:col('#2f6bb5'),hor:col('#aecbdc'),dusk:col('#e08848'),ntop:col('#03060d'),nhor:col('#0d1726'),sun:col('#fff1d6'),sunset:col('#ffae66'),moon:col('#9db4ff'),cday:col('#ffffff'),cdusk:col('#ffb889'),cnight:col('#1a2232'),zfog:col('#1a2420'),ztop:col('#151a24')};
const W2FOG=col('#c8d6e2'),W3FOG=col('#56643e'),W4FOG=col('#7a3a1e'),W5FOG=col('#9a8ad8'),W6FOG=col('#000000'),sd=new T.Vector3(),hor=new T.Color(),tmpV=new T.Vector3(),white=new T.Color(1,1,1);
let isNight=false;
function updSky(dt){
  const prev=tod;tod=(tod+dt/900)%1;if(tod<prev){dayN++;toast(`Päivä ${dayN} alkaa`)}
  zf=1-smooth(BR-8,BR+6,zoneD(P.x,P.z));
  const a=tod*TAU,el=Math.sin(a);sd.set(Math.cos(a)*.85,el,.42).normalize();
  const day=clamp(el*3.5+.3),dusk=clamp(1-Math.abs(el)*3.5);
  skyU.top.value.copy(D.ntop).lerp(D.top,day).lerp(D.ztop,zf*.7);
  hor.copy(D.nhor).lerp(D.hor,day).lerp(D.dusk,dusk*.65*clamp(el*5+1)).lerp(D.zfog,zf*.85);if(W2(P.x))hor.lerp(W2FOG,.45*day+.1);if(W3(P.x))hor.lerp(W3FOG,.6);if(W4(P.x))hor.lerp(W4FOG,.55);if(W5(P.x))hor.lerp(W5FOG,.45);if(W6(P.x))hor.lerp(W6FOG,boss7Dead?.6:1);
  skyU.hor.value.copy(hor);skyU.sunD.value.copy(sd);
  skyU.sunC.value.copy(D.sunset).lerp(D.sun,clamp(el*3)).multiplyScalar(clamp(el*6+.6)*(1-zf*.7));
  skyU.moonC.value.copy(D.moon).multiplyScalar(1-day);
  cloudU.tint.value.copy(D.cnight).lerp(D.cday,day).lerp(D.cdusk,dusk*.7*clamp(el*5+1)).lerp(D.zfog,zf*.7);cloudU.op.value=.45+.4*day;
  scene.fog.color.copy(hor);scene.fog.density=.0068+(1-day)*.009+zf*.026+(W2(P.x)?.004:W3(P.x)?.016:W4(P.x)?.011:W5(P.x)?.005:W6(P.x)?(boss7Dead?.02:.06):0);
  vesiTaivas();
  const ld=el>-.05?sd:tmpV.copy(sd).negate();
  sun.position.set(P.x+ld.x*120,P.y+ld.y*120,P.z+ld.z*120);sun.target.position.set(P.x,P.y,P.z);
  if(el>-.05){sun.intensity=2.7*clamp(el*4+.15);sun.color.copy(D.sunset).lerp(D.sun,clamp(el*3))}else{sun.intensity=.45*clamp(-el*4);sun.color.copy(D.moon)}
  sun.intensity*=1-zf*.55;
  hemi.intensity=(.2+.55*day)*(1-zf*.45)+zf*.12;if(W6(P.x)){const k=boss7Dead?.4:.05;sun.intensity*=k;hemi.intensity*=boss7Dead?.5:.12}sky.visible=!W6(P.x)||boss7Dead;hemi.color.copy(skyU.top.value).lerp(white,.45);
  starM.opacity=clamp(1-day*1.5)*(1-zf*.8);ffM.opacity=clamp(Math.max(1-day*1.8,zf*.8,W3(P.x)||W4(P.x)||W5(P.x)?.7:0))*.9;ffM.color.copy(zf>.5?col('#b46cff'):W5(P.x)?col('#d8b8ff'):W4(P.x)?col('#ff8a2a'):W3(P.x)?col('#b6ff5a'):col('#fff27a'));
  isNight=day<.35;
  $('tod').textContent=`Päivä ${dayN} · ${tod<.18?'aamu':tod<.36?'päivä':tod<.5?'ilta':'yö'}${zf>.5?' · Musta metsä':isNight?' · peikot ja sudet liikkuvat':''}`;
}

/* grass */
function rebuildGrass(){gcx=P.x;gcz=P.z;let n=0;const GRAD=gfxRuohoR(),gRaja=gfxRuohoRaja(),i0=Math.floor((P.x-GRAD)/GSP),i1=Math.ceil((P.x+GRAD)/GSP),j0=Math.floor((P.z-GRAD)/GSP),j1=Math.ceil((P.z+GRAD)/GSP);
  outer:for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    if(hash(i,j)<gRaja)continue;const x=i*GSP+(hash(j,i)-.5)*GSP,z=j*GSP+(hash(i+7,j-3)-.5)*GSP,d=Math.hypot(x-P.x,z-P.z);if(d>GRAD)continue;
    if(W2(x)||x>15000||vn(x*.09+11,z*.09)<.3)continue;const h=H(x,z);if(x>9000?(h<-.4||h>3):(h<1.7||h>24))continue;if(zoneD(x,z)<BR+2)continue;
    if(floorCells.size&&floorCells.has(Math.round(x/G)+','+Math.round(z/G)))continue;
    setI(grassM,n,x,h-.04,z,(.45+hash(i*3,j)*.5)*(d>GRAD-8?(GRAD-d)/8:1),hash(i,j*5)*6.28);if(++n>=GN)break outer}
  grassM.count=n;grassM.instanceMatrix.needsUpdate=true}

/* main update */
const clock=new T.Clock();let t0=0,saveT=0;
const BLOCKP={shLx:-1.3,shLz:-.5,elL:-1.4,wrL:0};
const BOWP={shLx:-1.55,shLz:-.08,elL:-.05,wrL:0,shRx:-1.45,shRz:.6,elR:-2.1,wrR:0,spY:-.2};
const arrows=[],arrowG=new T.CylinderGeometry(.015,.015,.85,5),arrowM=M('#8a6a48'),arrowHM=M('#dff4ff',{emissive:col('#3a9aff'),emissiveIntensity:.8}),arrowMM=M('#9aff5a',{emissive:col('#3a8a0a'),emissiveIntensity:.8}),arrowTM=M('#ffb040',{emissive:col('#ff5a00'),emissiveIntensity:1.4}),arrowKM=M('#e8d8ff',{emissive:col('#a06aff'),emissiveIntensity:1.4}),av=new T.Vector3();
function startDraw(){if(P.dead||P.act||P.drawing)return;if(!(inv.nuoli+inv.huurrenuoli+inv.myrkkynuoli+inv.tulinuoli+inv.kidenuoli)){toast('Sinulla ei ole nuolia — valmista niitä (Tab)');return}P.drawing=true;P.draw=0;aani('jousi_veto')||snd(180,.4,'triangle',.03,1.6)}
function releaseDraw(){P.drawing=false;const ch=P.draw;P.draw=0;if(ch<.15)return;const ki=inv.kidenuoli>0,tu=!ki&&inv.tulinuoli>0,my=!ki&&!tu&&inv.myrkkynuoli>0,fr=!ki&&!tu&&!my&&inv.huurrenuoli>0;if(ki)inv.kidenuoli--;else if(tu)inv.tulinuoli--;else if(my)inv.myrkkynuoli--;else if(fr)inv.huurrenuoli--;else if(inv.nuoli>0)inv.nuoli--;else return;
  camera.getWorldDirection(av);const aim=camera.position.clone().addScaledVector(av,80),sp=new T.Vector3(P.x,P.y+1.5,P.z),dir=aim.sub(sp).normalize(),spd=22+38*ch;
  const m=new T.Mesh(arrowG,ki?arrowKM:tu?arrowTM:my?arrowMM:fr?arrowHM:arrowM);m.castShadow=true;scene.add(m);arrows.push({m,p:sp,v:dir.multiplyScalar(spd),dmg:(ki?32:tu?24:my?18:fr?13:7)*(.35+.65*ch)*ruokaTeho('isku'),l:10,stuck:false});aani('jousi_laukaus')||snd(520,.15,'triangle',.08,.4);refreshTools()}
function update(dt){
  gameT+=dt;t0+=dt;updTorch(dt);timeU.value=t0;updSky(dt);
  let sp=0;taPaivita(dt);
  if(P.dead){if(!vkKuolemaKlippi(V))V.g.rotation.x=Math.min(V.g.rotation.x+dt*3,1.4)}
  else{
    P.guardBreak=Math.max(0,P.guardBreak-dt);
    P.block=rmb&&P.tool!=='hammer'&&tiers.shield>0&&!P.act&&P.st>1&&P.guardBreak<=0;
    let ix=0,iz=0;if(keys.KeyW||keys.ArrowUp)iz++;if(keys.KeyS||keys.ArrowDown)iz--;if(keys.KeyA)ix--;if(keys.KeyD)ix++;
    if(keys.ArrowLeft)cam.yaw+=dt*2.2;if(keys.ArrowRight)cam.yaw-=dt*2.2;
    const fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw),rx=-fz,rz=fx;let mx=fx*iz+rx*ix,mz=fz*iz+rz*ix;const ml=Math.hypot(mx,mz);
    const run=(keys.ShiftLeft||keys.ShiftRight)&&P.st>1&&ml>0&&!P.act&&!P.block,taakse=P.block&&iz<0;
    if(ml>0){mx/=ml;mz/=ml;P.liike=Math.atan2(mx,mz);sp=run?8:4.4;if(P.act)sp=P.act.kind==='tap'?2.5:0;if(P.block||P.drawing)sp=2.2;if(H(P.x,P.z)<-.3)sp*=.6;if(W6(P.x)&&!boss7Dead)sp*=.62;
      siirryP(mx*sp*dt,mz*sp*dt);   // törmäykset ja maailman rajat: src/taistelu.js
      if(!P.act&&!P.block)P.ry=lerpAng(P.ry,Math.atan2(mx,mz),1-Math.pow(.0004,dt));}
    if(P.block)P.ry=lerpAng(P.ry,cam.yaw,1-Math.pow(.001,dt));
    if(P.act&&P.face!==null)P.ry=lerpAng(P.ry,P.face,1-Math.pow(.00001,dt));
    for(const t of trees){if(!t.alive||t.fall)continue;const dx=P.x-t.x,dz=P.z-t.z,d=Math.hypot(dx,dz),mr=.4+.32*t.s;if(d<mr&&d>0){P.x=t.x+dx/d*mr;P.z=t.z+dz/d*mr}}
    for(const r of rocks){if(!r.alive)continue;const k=.55+.45*r.hp/r.max,dx=P.x-r.x,dz=P.z-r.z,d=Math.hypot(dx,dz),mr=.4+r.r*k;if(d<mr&&d>0&&P.y<r.y+r.s[1]*.8*k){P.x=r.x+dx/d*mr;P.z=r.z+dz/d*mr}}
    pushWalls(P,.35,P.y,1.8);
    if(!towerOpen&&W2(P.x)){const dx=P.x-TOWER.x,dz=P.z-TOWER.z,d=Math.hypot(dx,dz);if(d<31){P.x=TOWER.x+dx/d*31;P.z=TOWER.z+dz/d*31}}
    P.st=clamp(P.st+(run?-20:P.act?0:(P.block?4:20)*ruokaTeho('st'))*dt,0,100);
    let regen=1;for(const f of fires)if(Math.hypot(f.x-P.x,f.z-P.z)<6)regen=10;const shl=sheltered();if(shl)regen+=3;regen+=ruokaTeho('regen');if(P.ateria&&(P.ateria.t-=dt)<=0){P.ateria=null;toast('Aterian vaikutus loppui')}
    $('status').textContent=[shl?'Suojassa katon alla':'',P.block?'Torjut':'',tiers.armor?'Panssari '+Math.round(ARMOR[tiers.armor]*100)+' %':'',ruokaTila()].filter(Boolean).join(' · ');P.hp=Math.min(100,P.hp+regen*dt);
    P.vy-=22*dt;P.y+=P.vy*dt;const gh=groundAt(P.x,P.z,P.y-P.vy*dt);if(P.y<=gh){P.y=gh;P.vy=0;P.ground=true}else if(P.y>gh+.2)P.ground=false;else if(P.vy<=0){P.y=gh;P.ground=true}
    P.taakse=taakse&&sp>0;P.ph+=sp*dt*(run?1.75:2.05);P.lastSp=sp;
    walkPose(tgtP,REST,P.ph,sp>0?(run?1:.75):0,run,t0,P.ground);
    if(P.block)Object.assign(tgtP,BLOCKP);
    if(P.drawing){P.draw=Math.min(1,P.draw+dt/.8);P.ry=lerpAng(P.ry,cam.yaw,1-Math.pow(.0001,dt));Object.assign(tgtP,BOWP);tgtP.elR=lerp(-1.2,-2.2,P.draw);tgtP.shRz=lerp(.3,.7,P.draw)}
    if(P.act){const a=P.act,prev=a.t;a.t+=dt/a.dur;sampleKeys(a.keys,Math.min(a.t,1),actP);
      for(const k of PK)if(!(sp>0&&(k[0]==='t'||k[0]==='k'||k==='drop'||k==='hipY')))tgtP[k]=actP[k];
      if(prev<a.hitT&&a.t>=a.hitT&&!a.hit){a.hit=true;if(taLopetusK(a.kind))taLopetusOsuma(a);else if(a.kind!=='tap')doHit(a)}
      if(a.t>=1)P.act=null;mixP(curP,tgtP,1,curP)}
    else mixP(curP,tgtP,1-Math.pow(.0005,dt),curP);
    applyPoseTo(V,curP);
    V.cape.rotation.x=.1+sp*.05+Math.sin(t0*2.6)*.04;
  }
  V.g.position.set(P.x,P.y,P.z);V.g.rotation.y=P.ry;   // ennen vkAnimoita: jousiluut tarvitsevat tämän ruudun paikan
  vkAnimoi(V,{sp,ground:P.ground,vy:P.vy,ak:P.act?P.act.kind:'',at:P.act?P.act.t:0,blk:P.block,drw:P.drawing,draw:P.draw,dead:P.dead,taisto:TA.paalla&&P.tool!=='hands',taakse:P.taakse,suunta:sp>0?P.liike-P.ry:undefined,aim:P.drawing?vkTahtays():0},dt);
  // trees
  for(const t of trees){
    if(t.shake>0&&!t.fall){t.shake=Math.max(0,t.shake-dt);const s=Math.sin(t.shake*60)*t.shake*.08;setTree(t,t.s,t.ry,s)}
    if(!t.fall||!t.alive)continue;t.fall+=dt;const k=Math.min(t.fall/1.6,1);
    if(k<1)drawTree(t,k*k*k*(t.fallMax||1.52));
    else if(!t.landed){t.landed=true;aani('puu_maahan',{x:t.x,z:t.z})||thud(.5);cam.shake=Math.max(cam.shake,.15*clamp(1-Math.hypot(t.x-P.x,t.z-P.z)/30));const fx=Math.sin(t.fallDir),fz=Math.cos(t.fallDir);
      for(let j=0;j<5;j++)bits(t.x+fx*j*1.3,H(t.x+fx*j*1.3,t.z+fz*j*1.3)+.3,t.z+fz*j*1.3,t.type?'#9aa04a':'#3e5a2c',4,4)}
    if(t.fall>2.1){t.alive=false;drawTree(t,0,true);const fx=Math.sin(t.fallDir),fz=Math.cos(t.fallDir),n=t.type?2:3;
      if(!t.remote&&rnd()<.4)dropItem('pihka',t.x+fx*1.6,H(t.x+fx*1.6,t.z+fz*1.6)+.4,t.z+fz*1.6,0,0,2,0);
      if(!t.remote)for(let j=0;j<n;j++){const d=1.1+j*1.35*t.s,x=t.x+fx*d,z=t.z+fz*d;dropItem('wood',x,H(x,z)+.4,z,t.fallDir+PI/2+(rnd()-.5)*.3,0,.5,0)}
      bits(t.x+fx*2,t.y+.5,t.z+fz*2,'#8a6a48',10,6)}
  }
  // loose pickups
  for(const l of loose){if(l.taken||Math.abs(l.x-P.x)>1.6||Math.abs(l.z-P.z)>1.6)continue;if(Math.hypot(l.x-P.x,l.z-P.z)<1.4&&!P.dead){l.taken=true;setI(l.mesh,l.i,0,-80,0,0,0);l.mesh.instanceMatrix.needsUpdate=true;
    const k=l.type==='oksa'?'puu':'kivi';inv[k]++;toast(l.type==='oksa'?'+1 puuta (oksa)':'+1 kivi');aani('keraa')||snd(l.type==='oksa'?520:760,.07,'sine',.09,1.3);dirty=true;refreshTools()}}
  // items
  for(const it of items){it.t+=dt;
    if(it.mag){const dx=P.x-it.x,dy=P.y+1-it.y,dz=P.z-it.z,d=Math.hypot(dx,dy,dz);const s=Math.min(1,dt*(10+it.t*4));it.x+=dx*s;it.y+=dy*s;it.z+=dz*s;it.m.scale.setScalar(Math.max(.2,Math.min(it.type==='avain'?1.6:1,d)));
      if(d<.35){it.gone=true;scene.remove(it.m);inv[it.inv]+=it.amt;if(it.type==='wood')stats.logs++;if(it.type==='tahtimalmi')stats.star+=it.amt;if(it.type==='huurrerauta')stats.frost+=it.amt;if(it.type==='suorauta')stats.bog+=it.amt;if(it.type==='tulirauta')stats.ash=(stats.ash||0)+it.amt;if(it.type==='kiderauta')stats.kyr=(stats.kyr||0)+it.amt;tip('item_'+it.type);
        if(it.type==='avain')toast('Sait Mustan metsän avaimen! Kompassi näyttää portin.');else if(it.type==='kruunu')toast('Sait Varjojarlin kruunun!');else if(it.type==='susipaa')toast(`Suden pää! (${inv.susipaa}/2)`);else if(it.type==='kallo')toast(`Luurangon kallo! (${inv.kallo}/2)`);else if(it.type==='zombinpaa')toast(`Zombin pää! (${inv.zombinpaa}/3)`);else if(it.type==='kultamiekka')toast('Kultainen miekka! Se on uhrilahja Varjojarlin alttarille.');else toast(`+${it.amt} ${NAMES[it.inv]}`);
        aani('keraa')||snd(it.type==='wood'?520:760,.07,'sine',.09,1.3);dirty=true;refreshTools()}}
    else{if(!it.settled){it.vy-=18*dt;it.x+=it.vx*dt;it.y+=it.vy*dt;it.z+=it.vz*dt;const g=H(it.x,it.z)+it.r;if(it.y<=g){it.y=g;if(Math.abs(it.vy)>2.2){it.vy*=-.35;it.vx*=.55;it.vz*=.55}else{it.settled=true;it.vy=0;if(it.type==='wood'){const dx=Math.cos(it.ry)*.55,dz=-Math.sin(it.ry)*.55,h1=H(it.x+dx,it.z+dz),h2=H(it.x-dx,it.z-dz);it.m.rotation.order='YXZ';it.m.rotation.z=Math.atan2(h1-h2,1.1);it.y=(h1+h2)/2+it.r}}}}
      if(it.spin){it.m.rotation.y+=dt*1.5;if(it.settled)it.m.position.y=it.y+.25+Math.sin(t0*2)*.08}
      if(it.t>.5&&!P.dead&&Math.hypot(it.x-P.x,it.z-P.z)<1.8&&Math.abs(it.y-P.y)<2)it.mag=true}
    if(!(it.spin&&it.settled&&!it.mag))it.m.position.set(it.x,it.y,it.z);else{it.m.position.x=it.x;it.m.position.z=it.z}
    if(!it.settled&&!it.mag&&it.type!=='wood'){it.m.rotation.x+=dt*6;it.m.rotation.z+=dt*4}}
  for(let i=items.length-1;i>=0;i--)if(items[i].gone)items.splice(i,1);
  bushes.forEach((b,i)=>{if(!b.has){b.t-=dt;if(b.t<=0){b.has=true;showBerries(i,true)}}});
  // spawning
  if(W2(P.x)){spawnT-=dt;if(spawnT<=0){spawnT=9;const cap=capD(isNight?5:3),n=enemies.filter(e=>!e.dead&&e.def.zone==='frost'&&!e.def.boss&&!e.guard&&!e.summoned).length;if(n<cap){const r=rnd();spawnEnemy(r<.35?'golem':r<.75?'yeti':'bat')}}
    for(const o of OBS)if(!o.guarded&&Math.hypot(o.x-P.x,o.z-P.z)<60){o.guarded=true;const p=landNear(o.x,o.z,4,8,'frost');if(p){const s=spawnEnemy('golem',p);if(s){s.guard=true;s.home=o}}}
    if(towerOpen&&!boss3Dead&&(!boss3||boss3.gone)&&Math.hypot(P.x-TOWER.x,P.z-TOWER.z)<28){boss3=spawnEnemy('boss3',{x:TOWER.x+9,z:TOWER.z+9});if(boss3){toast('Jäälohikäärme herää!');roar(true);cam.shake=.8;startEAct(boss3,'roar',1.5)}}}
  if(W5(P.x)){spawnT-=dt;if(spawnT<=0){spawnT=10;const cap=capD(isNight?5:3),n=enemies.filter(e=>!e.dead&&e.def.zone==='crys'&&!e.def.boss&&!e.summoned).length;if(n<cap){const r=rnd();spawnEnemy(r<.4?'elk':r<.7?'wisp':'warden')}}}
  if(W6(P.x)){spawnT-=dt;if(spawnT<=0){spawnT=10;const cap=capD(isNight?4:3),n=enemies.filter(e=>!e.dead&&e.def.zone==='void'&&!e.def.boss&&!e.summoned).length;if(n<cap){const r=rnd();spawnEnemy(r<.35?'stalker':r<.7?'crawler':'shade')}}}
  if(W4(P.x)){spawnT-=dt;if(spawnT<=0){spawnT=11;const cap=capD(isNight?5:3),n=enemies.filter(e=>!e.dead&&e.def.zone==='ash'&&!e.def.boss&&!e.summoned).length;if(n<cap){const r=rnd();spawnEnemy(r<.4?'hound':r<.7?'imp':'scorp')}}}
  if(W3(P.x)){spawnT-=dt;if(spawnT<=0){spawnT=12;const cap=capD(isNight?4:2),n=enemies.filter(e=>!e.dead&&e.def.zone==='bog'&&!e.def.boss&&!e.summoned&&e.type!=='slimes').length;if(n<cap){const r=rnd();spawnEnemy(r<.4?'slime':r<.7?'witch':'lizard')}}}
  spawnT-=dt;if(spawnT<=0&&P.x<3000){spawnT=10;
    if(zf>.5){const cap=capD(isNight?5:3),n=enemies.filter(e=>!e.dead&&e.def.zone==='dark'&&!e.def.boss&&!e.summoned).length;if(n<cap){const r=rnd();spawnEnemy(r<.45?'zombie':r<.8?'dskel':'spider')}}
    else if(gameT>120){const cap=capD(isNight?3:1),n=enemies.filter(e=>!e.dead&&e.def.zone==='meadow'&&!e.guard&&!e.def.boss).length;if(n<cap)spawnEnemy(rnd()<(isNight?.7:.5)?'wolf':'troll')}
    for(const r of runes){if(Math.hypot(r.x-P.x,r.z-P.z)<35)continue;const g=enemies.filter(e=>!e.dead&&e.guard&&e.home===r).length;if(g<1){const p=landNear(r.x,r.z,2,5,'meadow');if(p){const s=spawnEnemy('skel',p);if(s){s.guard=true;s.home=r}}}if(g>=1)r.seeded=true}}
  updEnemies(dt);
  // particles
  for(const p of parts){if(!p.m.visible)continue;p.l-=dt;p.vy-=14*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;p.m.rotation.x+=dt*8;if(p.l<=0)p.m.visible=false}
  // fires (lights on the three nearest)
  const nf=fires.slice().sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z));
  fireLights.forEach((L,i)=>{const f=nf[i];if(f){L.position.set(f.x,f.y+1.3,f.z);L.intensity=2.4+Math.sin(t0*17+i)*.3+rnd()*.35}else L.intensity=0});
  for(const f of fires)f.flames.forEach((fl,k)=>{fl.scale.set(1,.8+rnd()*.45,1);fl.rotation.y+=dt*(2+k)});
  if(ffM.opacity>0){for(let i=0;i<80;i++){const s=ffSeed[i],x=P.x+s[0]+Math.sin(t0*.7+s[2])*2,z=P.z+s[1]+Math.cos(t0*.6+s[2])*2;ffP[i*3]=x;ffP[i*3+1]=Math.max(H(x,z),0)+.8+Math.sin(t0*1.3+s[2])*.6;ffP[i*3+2]=z}ffG.attributes.position.needsUpdate=true}
  runes.forEach(r=>{if(!r.read)r.light.intensity=1.2+Math.sin(t0*2+r.k)*.4});
  portal3a.g.visible=boss3Dead;portal3a.disc.rotation.z-=dt*1.6;portal3b.disc.rotation.z-=dt*1.6;if(!P.dead&&tpCd<=0){if(boss3Dead&&Math.hypot(P.x-PORT3a.x,P.z-PORT3a.z)<1.5)teleport(portal3b);else if(Math.hypot(P.x-PORT3b.x,P.z-PORT3b.z)<1.5)teleport(portal3a)}
  if(bellSwing>0){bellSwing-=dt;bellP.rotation.z=Math.sin(bellSwing*5)*.35*Math.min(1,bellSwing)}
  portal4a.g.visible=boss4Dead;portal4a.disc.rotation.z-=dt*1.6;portal4b.disc.rotation.z-=dt*1.6;if(!P.dead&&tpCd<=0){if(boss4Dead&&Math.hypot(P.x-PORT4a.x,P.z-PORT4a.z)<1.5)teleport(portal4b);else if(Math.hypot(P.x-PORT4b.x,P.z-PORT4b.z)<1.5)teleport(portal4a)}
  if(nestEgg&&!boss5)nestEgg.visible=!boss5Dead;
  portal5a.g.visible=boss5Dead;portal5a.disc.rotation.z-=dt*1.6;portal5b.disc.rotation.z-=dt*1.6;portal6a.g.visible=boss6Dead;portal6a.disc.rotation.z-=dt*1.6;portal6b.disc.rotation.z-=dt*1.6;updKuiluPortaali(dt);
  if(!P.dead&&tpCd<=0){if(boss5Dead&&Math.hypot(P.x-PORT5a.x,P.z-PORT5a.z)<1.5)teleport(portal5b);else if(Math.hypot(P.x-PORT5b.x,P.z-PORT5b.z)<1.5)teleport(portal5a);else if(boss6Dead&&Math.hypot(P.x-PORT6a.x,P.z-PORT6a.z)<1.5)teleport(portal6b);else if(Math.hypot(P.x-PORT6b.x,P.z-PORT6b.z)<1.5){if(kuiluKiinni){tpCd=8;toast('Portaali on kiinni, kunnes taistelu päättyy')}else teleport(portal6a)}}
  for(const g of GUARDS){g.g.visible=!g.broken;if(!g.broken)g.g.rotation.y+=dt*.2}
  const dark6=W6(P.x)&&!boss7Dead;lantern.position.set(P.x,P.y+2.3,P.z);lantern.intensity=dark6?2.6+Math.sin(t0*7)*.15:0;
  if(dark6&&!P.dead&&enemies.some(e=>!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<22)){hbT-=dt;if(hbT<=0){hbT=.95;snd(48,.2,'sine',.24,.5);setTimeout(()=>snd(44,.16,'sine',.18,.5),190)}}
  if(W4(P.x)&&!P.dead&&P.y<.15&&H(P.x,P.z)<0){lavaAcc+=dt;if(lavaAcc>.5){lavaAcc=0;hurtPlayer(6/Math.max(.1,1-ARMOR[tiers.armor]),null);bits(P.x,P.y+.3,P.z,'#ff7a2a',6,3);tip('lava')}}else lavaAcc=0;
  for(const c of CHESTS)if(c.opened&&c.lidA<1.15){c.lidA=Math.min(1.15,c.lidA+dt*3);c.lid.rotation.x=-c.lidA}
  portal1.g.visible=boss2Dead;portal1.disc.rotation.z-=dt*1.6;portal2.disc.rotation.z-=dt*1.6;tpCd=Math.max(0,tpCd-dt);
  if(!P.dead&&tpCd<=0){if(boss2Dead&&Math.hypot(P.x-PORT1.x,P.z-PORT1.z)<1.5)teleport(portal2);else if(Math.hypot(P.x-PORT2.x,P.z-PORT2.z)<1.5)teleport(portal1)}
  if(W2(P.x)){snM.opacity=.85;snow.position.set(P.x,P.y-4,P.z);for(let i=0;i<1800;i++){let y=snP[i*3+1]-dt*(1.6+(i%5)*.3);if(y<0)y+=30;snP[i*3+1]=y;snP[i*3]+=Math.sin(t0+i)*dt*.3}snG.attributes.position.needsUpdate=true}else snM.opacity=0;
  for(const a of arrows){a.l-=dt;if(!a.stuck){a.v.y-=9.8*dt;a.p.addScaledVector(a.v,dt);a.m.position.copy(a.p);a.m.quaternion.setFromUnitVectors(UP,av.copy(a.v).normalize());
      for(const e of enemies){if(e.dead)continue;const sc=e.def.sc||1,cy=e.y+(e.def.fly?e.yOff:(e.def.quad||e.def.spider?.55:1)*sc);if(Math.hypot(a.p.x-e.x,a.p.y-cy,a.p.z-e.z)<e.def.rad+.55*sc){let k=a.dmg;if(e.type==='boss2'&&!(tiers.sword>=3||tiers.axe>=3))k*=.35;const hd=Math.hypot(a.v.x,a.v.z)||1;hurtEnemy(e,Math.max(1,Math.round(k)),a.v.x/hd*.3,a.v.z/hd*.3);a.l=0;break}}
      if(a.l>0&&a.p.y<groundAt(a.p.x,a.p.z,a.p.y+1)){a.stuck=true;a.l=Math.min(a.l,8);aani('nuoli_osuu',{x:a.p.x,z:a.p.z})||snd(300,.05,'square',.03)}}
    if(a.l<=0){scene.remove(a.m);a.gone=true}}
  for(let i=arrows.length-1;i>=0;i--)if(arrows[i].gone)arrows.splice(i,1);
  towerWall.visible=!towerOpen&&W2(P.x);for(const o of OBS){o.beam.material.opacity=o.active?.5+Math.sin(t0*3)*.08:.12+Math.sin(t0*1.5+o.k)*.04}
  for(const d of decals){d.t+=dt;if(d.grow)d.m.scale.setScalar(d.size*Math.min(1,.1+d.t/2.5));if(d.t>80)d.m.material.opacity=Math.max(0,1-(d.t-80)/10)}
  crystal.rotation.y+=dt*.8;alt1Flames.forEach(fl=>fl.scale.set(1,.8+rnd()*.45,1));alt1L.intensity=1.4+Math.sin(t0*9)*.2+rnd()*.2;crystal.position.y=2.6+Math.sin(t0*1.5)*.15;altarL.intensity=boss2Dead?.4:2+Math.sin(t0*3)*.5;
  if(gateOpen&&gateAnim<1){gateAnim=Math.min(1,gateAnim+dt*.5)}doors.forEach(d=>d.pv.rotation.y=-d.s*gateAnim*PI*.5);
  water.position.y=-.05+Math.sin(t0*.6)*.03;water.material.userData.u.uVY.value=water.position.y;
  if(P.tool==='hammer'&&!P.dead){place=computePlace();if(ghostId!==place.id)setGhost(place.id);ghost.visible=true;ghost.position.set(place.x,place.y,place.z);ghost.rotation.y=place.rot*PI/2;ghostMat.color.set(place.ok?0x66ff88:0xff5544)}
  else if(ghost)ghost.visible=false;
  if(Math.hypot(P.x-gcx,P.z-gcz)>6)rebuildGrass();
  while(qi<Q.length-1&&Q[qi].done()){tip('q_'+Q[qi].t);if(Q[qi].t.startsWith('Herätä 3'))tip('q_Herätä_3');qi++;dirty=true;toast('Tehtävä suoritettu!');aani('ui_tehtava')||(snd(523,.15,'triangle',.12),setTimeout(()=>snd(784,.25,'triangle',.12),140));
    }
  sivuTick(dt);
  if(loreT>0){loreT-=dt;if(loreT<=0)$('lore').hidden=true}
  if(isNight&&gameT>20)tip('night');if(P.hp<45&&!P.dead)tip('lowhp');if(gateOpen&&zf>.5)tip('gate');if(W3(P.x))tip('w3');if(W4(P.x))tip('w4');if(W5(P.x)){tip('w5');if(Math.hypot(P.x-COLO.x,P.z-COLO.z)<40)tip('guards')}if(W6(P.x))tip('w6');if(W2(P.x)){tip('w2');if(tiers.axe>=4||tiers.sword>=4||gameT>600)tip('obelisks')}
  if(enemies.some(e=>e.type==='bat'&&!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<30))tip('bat');
  updRaven(dt);updMP(dt);
  if(P.dead){P.deadT+=dt;if(P.deadT>6&&overOpen)revive()}
  saveT+=dt;if(saveT>20||(dirty&&saveT>3)){saveT=0;dirty=false;save()}
}

/* camera & hud */
function updCam(dt){
  // taistelukamera (src/taistelu.js): painopiste, etäisyys, olkasiirto ja lopetusliikkeen kuvakulma
  const K=taKamera(dt),yaw=cam.yaw+K.yaw,pitch=cam.pitch+K.pitch,tx=K.px-Math.cos(yaw)*K.olka,ty=K.py+K.kork,tz=K.pz+Math.sin(yaw)*K.olka,cp=Math.cos(pitch);
  camera.position.set(tx-Math.sin(yaw)*cp*K.dist,ty+Math.sin(pitch)*K.dist,tz-Math.cos(yaw)*cp*K.dist);
  const g=Math.max(H(camera.position.x,camera.position.z),0)+.5;if(camera.position.y<g)camera.position.y=g;
  if(cam.shake>0){camera.position.x+=(rnd()-.5)*cam.shake;camera.position.y+=(rnd()-.5)*cam.shake;cam.shake=Math.max(0,cam.shake-.02)}
  camera.lookAt(tx+Math.sin(yaw)*.6,ty,tz+Math.cos(yaw)*.6);sky.position.copy(camera.position);stars.position.copy(camera.position);
  clouds.position.set(camera.position.x,230,camera.position.z);cloudU.off.value.set(camera.position.x/1700*3+t0*.0025,-camera.position.z/1700*3+t0*.001);
}
let lastHud='';
function hud(){
  $('hpb').style.width=P.hp+'%';$('stb').style.width=P.st+'%';$('bars').classList.toggle('matala',P.hp>0&&P.hp<30);
  const s=qi+'|'+Q[qi].p();if(s!==lastHud){lastHud=s;$('qt').textContent=Q[qi].t;$('qp').textContent=Q[qi].p()}
  sivuNayta();
  const tg=reittiKohde(Q[qi].target&&Q[qi].target());
  if(tg){const dx=tg.x-P.x,dz=tg.z-P.z,rel=Math.atan2(dx,dz)-cam.yaw;$('arrow').style.transform=`rotate(${-rel}rad)`;$('cdist').textContent=Math.round(Math.hypot(dx,dz))+' m';$('compass').hidden=false}else $('compass').hidden=true;
  let bb=null;for(const e of enemies)if(e.def.boss&&!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<90)bb=e;
  $('bossbar').hidden=!bb;if(bb){$('bossbar').classList.toggle('raivo',!!bb.enraged);$('bossname').textContent=bb.def.n+(bb.enraged?' · raivoissaan':'');$('bossfill').style.width=$('bossjalki').style.width=(bb.hp/bb.max*100)+'%'}
  taHud();
  let pr='';
  if(!P.dead){if(Math.hypot(GATE.x-P.x,GATE.z-P.z)<5&&!gateOpen)pr=inv.avain?'E — Avaa portti avaimella':'Portti on lukittu';
    if(!pr&&Math.hypot(ALT1.x-P.x,ALT1.z-P.z)<5)pr=boss&&!boss.dead?'Vuoripeikko on hereillä!':inv.susipaa>=2?'E — Uhraa 2 suden päätä':`Uhrialttari · suden päät ${inv.susipaa}/2`;
    if(!pr&&Math.hypot(ALT.x-P.x,ALT.z-P.z)<5&&!boss2Dead)pr=boss2&&!boss2.dead?'Varjojarl on hereillä!':inv.zombinpaa>=3&&inv.kultamiekka>=1?'E — Uhraa päät ja kultainen miekka':`Alttari · zombin päät ${inv.zombinpaa}/3 · kultainen miekka ${inv.kultamiekka}/1`;
    if(!pr)for(const g of GUARDS)if(!g.broken&&!boss6Dead&&Math.hypot(g.x-P.x,g.z-P.z)<4.5){pr=`E — Iske vartijakristallia (${5-g.hp}/5)`;break}
    if(!pr&&!boss7Dead&&W6(P.x)&&alttariLahella())pr=kuiluKiinni?'Kuilun Kita on hereillä!':hasLight?'E — Aseta Valon sydän alttarille':'Sydänten alttari · tarvitset Valon sydämen';
    if(!pr&&Math.hypot(NEST.x-P.x,NEST.z-P.z)<6&&!boss5Dead)pr=boss5&&!boss5.dead?'Tulilintu on hereillä!':inv.tulikristalli>=3?(tod<.45?'E — Herätä Tulilintu (3 tulikristallia)':'Tulilintu herää vain päivällä, kun aurinko paistaa.'):`Pesä · tulikristallit ${inv.tulikristalli}/3`;
    if(!pr){for(const b of built)if(b.id==='furnace'&&Math.hypot(b.x-P.x,b.z-P.z)<2.6){pr='E — Avaa sulatusuuni';break}}
    if(!pr){for(const b of built)if(b.id==='chest'&&Math.hypot(b.x-P.x,b.z-P.z)<2.2){pr='E — Avaa oma arkku';break}}
    if(!pr){for(const c of CHESTS)if(Math.hypot(c.x-P.x,c.z-P.z)<2.2){pr='E — Avaa arkku';break}}
    if(!pr&&Math.hypot(BELL.x-P.x,BELL.z-P.z)<4&&!boss4Dead)pr=boss4&&!boss4.dead?'Suon Vanhus on hereillä!':hasClapper?(tod>=.45?'E — Soita kelloa':'Kello herättää vain illalla ja yöllä'):'Kellosta puuttuu kieli';
    if(!pr)for(const b of built)if(b.id==='bed'&&Math.hypot(b.x-P.x,b.z-P.z)<2.2){pr=tod>=.4?'E — Nuku yön yli':'E — Aseta herätyspaikka (nukkua voi illalla)';break}
    if(!pr)pr=keittoKehote();
    if(!pr)for(const o of OBS)if(Math.hypot(o.x-P.x,o.z-P.z)<4.5){pr=o.active?'Huurrekivi on herätetty':inv.jaakristalli>=2?'E — Herätä huurrekivi (2 jääkristallia)':`Huurrekivi · jääkristallit ${inv.jaakristalli}/2`;break}
    if(!pr)for(const r of runes)if(!r.read&&Math.hypot(r.x-P.x,r.z-P.z)<3.2)pr='E — Lue riimukivi';
    if(!pr)for(const b of bushes)if(b.has&&Math.hypot(b.x-P.x,b.z-P.z)<2.3){pr='E — Poimi marjoja';break}
    if(!pr&&P.tool==='hammer'&&place){const pc=PIECES[sel];pr=`${pc.n} · ${costTxt(pc.c)}${place.edge||['floor','roof','stairs'].includes(place.id)?` · kerros ${place.L+1} (T ylös, G alas)`:''}${place.ok?'':' · '+(has(pc.c)?'ei mahdu tähän':'tarvikkeita ei ole tarpeeksi')}`}
    if(!pr&&P.tool==='hands'&&qi<=1)pr='Kävele oksien ja kivien yli kerätäksesi ne';
    if(!pr)for(const f of fires)if(Math.hypot(f.x-P.x,f.z-P.z)<6){pr='Nuotio lämmittää ja parantaa';break}}
  if(taLopetettava())pr='E — Lopetusliike';
  $('prompt').textContent=pr;$('prompt').hidden=!pr;
}
let valikkoRuutu=0;
function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05);
  // Valikko peittää koko ruudun (juliste/video): 3D-kuva piirretään vain joka 12. ruutu, jotta varjostimet pysyvät valmiina
  if(!running&&!$('menu').hidden&&++valikkoRuutu%12){t0+=dt;return}
  if(running&&!paused&&!craftOpen&&!sleeping&&(!overOpen||P.dead))update(taAika(dt));if(running&&!paused){furnTick(dt);keittoTick(dt)}if(!running){t0+=dt;timeU.value=t0;cam.yaw+=dt*.05;applyPoseTo(V,curP);vkAnimoi(V,{sp:0,ground:true},dt)}
  updCam(dt);if(running){hud();aaniPaivita(dt)}gfxFrame();renderer.render(scene,camera)}
applyPoseTo(V,curP);updateGear();updSky(0);rebuildGrass();setGhost(PIECES[0].id);ghost.visible=false;loop();
