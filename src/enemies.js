/* enemies */
function landNear(cx,cz,dmin,dmax,zone){for(let k=0;k<50;k++){const a=rnd()*TAU,d=dmin+rnd()*(dmax-dmin),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,h=H(x,z);if(zone==='crys'){if(!W5(x)||Math.abs(x-OFF5)>440||Math.abs(z)>440||h<1||h>40)continue;return{x,z}}if(zone==='void'){if(!W6(x)||Math.abs(x-OFF6)>440||Math.abs(z)>440||h<.5||h>25)continue;return{x,z}}if(zone==='ash'){if(!W4(x)||Math.abs(x-OFF4)>440||Math.abs(z)>440||h<.4||h>45)continue;return{x,z}}if(zone==='bog'){if(!W3(x)||Math.abs(x-OFF3)>440||Math.abs(z)>440||h<.3||h>20)continue;return{x,z}}if(zone==='frost'){if(!W2(x)||Math.abs(x-OFF)>440||Math.abs(z)>440||h<1||h>55||(!towerOpen&&Math.hypot(x-TOWER.x,z-TOWER.z)<33))continue;return{x,z}}if(h<1||h>30||Math.hypot(x,z)>R*.9)continue;
  if(zone==='dark'?zoneD(x,z)<BR-3:zoneD(x,z)>BR+5)return{x,z}}return null}
function spawnEnemy(type,at){const def=ET[type];const p=at||landNear(P.x,P.z,def.boss?22:30,def.boss?32:55,def.zone);if(!p)return null;
  const m=def.elk?makeElk():def.wisp?makeWisp():def.crawler?makeCrawler():def.shade?makeShade():def.peto?makePeto():def.dragon?makeDragon():def.bird?makeFireBird():def.imp?makeImp():def.oldone?makeOldOne():def.scorp?makeScorp():def.slime?makeSlime(def.small):def.liz?makeLizard():def.bat?makeBat():def.spider?makeSpider():def.quad?makeWolf(def.dark):makeHumanoid(def.rig);if(def.rig||def.peto)m.g.scale.setScalar(def.sc);if(def.stretch)m.g.scale.set(def.sc*.78,def.sc*1.3,def.sc*.78);
  if(typeof ghPuku==='function')ghPuku(type,m);
  if(def.tint){const mp=new Map(),tc=col(def.tint);m.g.traverse(o=>{if(!o.isMesh||!o.material||!o.material.color||o.material.userData.glb)return;let nm=mp.get(o.material);if(!nm){nm=o.material.clone();if(o.material!==m.eye){nm.color.lerp(tc,def.tintK||.7);if(nm.emissive)nm.emissive.lerp(tc,.2)}mp.set(o.material,nm)}o.material=nm});if(mp.get(m.skin))m.skin=mp.get(m.skin);if(mp.get(m.eye))m.eye=mp.get(m.eye)}scene.add(m.g);
  const e={nid:enemyNid++,type,def,m,x:p.x,z:p.z,y:H(p.x,p.z),ry:rnd()*TAU,hp:def.hp,max:def.hp,act:null,cd:1+rnd(),cds:{},kx:0,kz:0,wt:0,wa:0,wm:false,ph:rnd()*6,flash:0,dead:false,cur:m.rest?pose(m.rest):null,spin:0,yOff:0};
  enemies.push(e);return e}
function spawnBoss1(){if(boss&&!boss.dead)return;boss=spawnEnemy('boss1',{x:ALT1.x+Math.sin(alt1G.rotation.y)*-7,z:ALT1.z+Math.cos(alt1G.rotation.y)*-7});if(!boss)return;bossAwake=true;dirty=true;toast('Maa vapisee… Vuoripeikko on herännyt!');cam.shake=.6;roar(true);startEAct(boss,'roar',1.4)}
function spawnBoss4(){if(boss4&&!boss4.dead)return;boss4=spawnEnemy('boss4',{x:BELL.x+16,z:BELL.z});if(!boss4)return;dirty=true;toast('Suon Vanhus nousee suosta!');roar(true);cam.shake=.9;startEAct(boss4,'roar',1.6)}
function spawnBoss2(){if(boss2&&!boss2.dead)return;boss2=spawnEnemy('boss2',{x:ALT.x+3,z:ALT.z+3});if(!boss2)return;boss2Awake=true;dirty=true;toast('Varjojarl nousee haudastaan!');roar(true);cam.shake=.7;startEAct(boss2,'roar',1.4)}
function startEAct(e,name,durMul=1){const a=ATK[name]||{dur:1.1,hits:[],kind:'roar'};e.act={name,a,t:0,hitI:0,dur:a.dur*(e.enraged?.85:1)*durMul,tx:P.x,tz:P.z,ox:e.x,oz:e.z,dir:Math.atan2(P.x-e.x,P.z-e.z),done:false};
  if(e.def.boss&&['smash','stomp','charge','leap','spin','summon','bolts'].includes(name))roar(e.type==='boss1');else if(!e.def.boss&&name!=='roar')aaniVihu(e,'hyokkays');
  if(name==='throw'){e.rock=new T.Mesh(boulderG,boulderM);e.rock.castShadow=true;eKasi(e.m).add(e.rock);e.rock.position.set(0,-.2,.1);e.rock.scale.setScalar(.45)}}
function pickAttack(e,d){const opts=[];let tw=0;for(const n of e.def.atk){const a=ATK[n];if((e.cds[n]||0)>0)continue;
  const maxD=a.maxD!==undefined?a.maxD:e.def.reach+(a.add||0)+.3;if(a.minD!==undefined&&d<a.minD)continue;if(d>maxD)continue;
  if(n==='summon'&&enemies.filter(x=>!x.dead&&x.summoned).length>=(e.def.summonN||2))continue;opts.push([n,a.w||1]);tw+=a.w||1}
  if(!opts.length)return null;let r=rnd()*tw;for(const[n,w]of opts){r-=w;if(r<=0)return n}return opts[0][0]}
function enemyHit(e,name,a){const d=Math.hypot(P.x-e.x,P.z-e.z),dmg=e.def.dmg[name]||10,fx=Math.sin(e.ry+e.spin),fz=Math.cos(e.ry+e.spin);
  if(a.kind==='swoop'){if(d<Math.max(2.4,e.def.reach)&&e.yOff<(e.def.flyH?4.5:2.4))hurtPlayer(dmg,e)}
  else if(a.kind==='melee'||a.kind==='spin'){const rng=e.def.reach+(a.add||0)+.8,dot=d>0?((P.x-e.x)*fx+(P.z-e.z)*fz)/d:1;
    if(d<rng&&(a.kind==='spin'||dot>a.arc)&&Math.abs(P.y-e.y)<2.5*(e.def.sc||1))hurtPlayer(dmg,e);
    if(name==='smash'&&e.def.boss){addWave(e.x+fx*3,e.z+fz*3,5,12,'#c8b89a',e);cam.shake=Math.max(cam.shake,.4);aani('maa_jysahtaa',{x:e.x,z:e.z})||thud(.6,300)}else aani('heilautus',{x:e.x,z:e.z,r:.75})||thud(.3,500)}
  else if(a.kind==='stomp'){addWave(e.x,e.z,a.r,dmg,'#e0c890',e);cam.shake=Math.max(cam.shake,.6);aani('maa_jysahtaa',{x:e.x,z:e.z,r:.85})||thud(.8,200)}
  else if(a.kind==='leap'){addWave(e.x,e.z,a.r,Math.round(dmg*.6),'#b46cff',e);if(d<3.5)hurtPlayer(dmg,e);cam.shake=Math.max(cam.shake,.6);aani('maa_jysahtaa',{x:e.x,z:e.z})||thud(.8,200)}
  else if(a.kind==='pounce'){if(d<2.4*(e.def.sc||1.2))hurtPlayer(dmg,e);aani('heilautus',{x:e.x,z:e.z,r:.8})||thud(.45,300)}
  else if(a.kind==='throw'){const wp=new T.Vector3();(e.rock||e.m.wrR).getWorldPosition(wp);if(e.rock){e.rock.parent.remove(e.rock);e.rock=null}
    const tx=P.x,ty=P.y+1,tz=P.z,dx=tx-wp.x,dy=ty-wp.y,dz=tz-wp.z,dh=Math.hypot(dx,dz),tt=clamp(dh/18,.5,1.4),g=14;addProj('rock',wp.x,wp.y,wp.z,dx/tt,(dy+.5*g*tt*tt)/tt,dz/tt,dmg,e);aani('heilautus',{x:e.x,z:e.z,r:.6})||snd(160,.3,'triangle',.08,.5)}
  else if(a.kind==='bolts'){const wp=new T.Vector3();eKasi(e.m).getWorldPosition(wp);const base=Math.atan2(P.x-wp.x,P.z-wp.z);for(let k=-2;k<=2;k++){const ang=base+k*.22;addProj(e.def.boltC==='ice'?'ice':e.def.boltC==='spit'?'spit':e.def.boltC==='fire'?'fire':e.def.boltC==='crys'?'crys':e.def.boltC==='void'?'void':'bolt',wp.x,wp.y,wp.z,Math.sin(ang)*13,0,Math.cos(ang)*13,dmg,e)}snd(700,.4,'sine',.1,.4)}
  else if(a.kind==='spit'){const wp=new T.Vector3();e.m.head.getWorldPosition(wp);const dx=P.x-wp.x,dy=P.y+1-wp.y,dz=P.z-wp.z,dl=Math.hypot(dx,dy,dz)||1;addProj(e.def.spitC||'spit',wp.x,wp.y,wp.z,dx/dl*13,dy/dl*13,dz/dl*13,dmg,e);snd(400,.2,'sawtooth',.06,.5)}
  else if(a.kind==='summon'){for(let k=0;k<(e.def.summonN||2);k++){const p=landNear(e.x,e.z,3,7,e.def.zone);if(p){const s=spawnEnemy(e.def.summon||'dskel',p);if(s){s.summoned=true;s.prov=true;bits(p.x,H(p.x,p.z)+.5,p.z,'#b46cff',12,5)}}}}}
const rr=(a,b)=>a+rnd()*(b-a);
const eKasi=m=>m.kasi||m.wrR;   // heitettävä kivi ja varjosalamat: GLB-mallin käsiluu (glbhahmot.js) tai vanha ranne
function startDeath(e,nx,nz){const def=e.def,m=e.m,sc=def.sc||(def.spider?1.25:def.dark?1.3:1);
  e.dieY=e.yOff||0;const ang=Math.atan2(nx,nz)+(rnd()-.5)*1.3;const L=def.spider||def.bat||def.slime?0:(def.quad?.9:1.75)*sc;let th=PI/2;
  for(let d=.4;d<=L;d+=.3){const sx=e.x+Math.sin(ang)*d,sz=e.z+Math.cos(ang)*d;let rise=H(sx,sz)-e.y;
    for(const r of rocks){if(!r.alive||Math.abs(sx-r.x)>4||Math.abs(sz-r.z)>4)continue;const k=.55+.45*r.hp/r.max;if(Math.hypot(sx-r.x,sz-r.z)<r.r*k)rise=Math.max(rise,r.y+r.s[1]*.75*k-e.y)}
    for(const t of trees){if(!t.alive||t.fall||Math.abs(sx-t.x)>1||Math.abs(sz-t.z)>1)continue;if(Math.hypot(sx-t.x,sz-t.z)<.5)rise=Math.max(rise,4)}
    if(rise>.08)th=Math.min(th,Math.atan2(d,rise))}
  e.fallTh=Math.max(.3,th);e.fallBack=!def.quad&&rnd()<.6;e.deathYaw=def.quad?ang-PI/2:(e.fallBack?ang+PI:ang);e.fromYaw=e.ry+(e.spin||0);e.headFlop=rr(-.7,.7);e.spin=0;e.yOff=0;
  e.legJ=[rr(-.5,.5),rr(-.5,.5)];e.headSide=rnd()<.5?-1:1;if(m.rest){e.deathFrom=pose(e.cur||m.rest);const h=m.hunch||0;e.limp=pose({shRz:rr(-1.15,-.4),shLz:rr(.4,1.15),elR:rr(-.06,0),elL:rr(-.06,0),spX:-h,spY:rr(-.1,.1),thLz:rr(.05,.3),thRz:rr(-.3,-.05),thLx:rr(-.06,.06),thRx:rr(-.06,.06)});e.armJ=[rr(-.08,.08),rr(-.08,.08)]}
  m.eye.emissiveIntensity=0;m.skin.emissive.setRGB(0,0,0);
  if((m.rest||def.quad)&&!m.glb){try{e.rag=mkRag(e,nx,nz)}catch(err){e.rag=null}}
  const bc=BLEED[e.type];if(bc)addDecal(e.x+Math.sin(ang)*L*.5,e.z+Math.cos(ang)*L*.5,(def.boss?3:1.3)*(def.quad?.8:1),bc,true);else bits(e.x,e.y+.8*sc,e.z,'#e8e0c8',12,4);
  aaniVihu(e,'kuolema');thud(def.boss?.8:.35,def.boss?200:500)}
const NEGY=new T.Vector3(0,-1,0),POSY=new T.Vector3(0,1,0),rv1=new T.Vector3(),rv2=new T.Vector3(),rv3=new T.Vector3(),rMat=new T.Matrix4(),rQ=new T.Quaternion(),rQ2=new T.Quaternion();
const RTHK={troll:.42,troll_boss:.42,troll_black:.42,yeti:.42,giant:.42,golem:.27,zombie:.21,skel:.13,skel_dark:.13,jarl:.26};
function mkRag(e,nx,nz){const m=e.m,def=e.def,s=m.g.scale.x,pts=[],cons=[],rg={pts,cons,ix:{},sleepT:0,quad:!!def.quad};
  const W=(o,x=0,y=0,z=0)=>o.localToWorld(new T.Vector3(x,y,z));
  const add=(k,v,r)=>{rg.ix[k]=pts.length;pts.push({k,p:v.clone(),o:v.clone(),r,limb:false});return pts.length-1};
  const C=(a,b,k=1,min=false)=>cons.push([rg.ix[a],rg.ix[b],pts[rg.ix[a]].p.distanceTo(pts[rg.ix[b]].p),k,min]);
  const up=[];
  if(def.quad){m.body.rotation.set(0,0,0);m.body.position.set(0,m.bodyY||.74,0);m.g.updateMatrixWorld(true);const tr=.27*s;
    add('ch',W(m.body,0,0,.4),tr);add('ru',W(m.body,0,0,-.4),tr);
    m.legs.forEach((L,i)=>{add('u'+i,W(L.u),.06*s);add('k'+i,W(L.k),.05*s);add('p'+i,W(L.k,0,-.36,0),.05*s);pts[rg.ix['k'+i]].limb=pts[rg.ix['p'+i]].limb=true});
    const T5=['ch','ru','u0','u1','u2','u3'];for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)C(T5[a],T5[b]);
    for(let i=0;i<4;i++){C('u'+i,'k'+i);C('k'+i,'p'+i);C('u'+i,'p'+i,1,true);cons[cons.length-1][2]*=.55}
    rg.ref=m.g.worldToLocal(rv1.addVectors(pts[rg.ix.ch].p,pts[rg.ix.ru].p).multiplyScalar(.5).clone());up.push('ch','ru','u0','u1','u2','u3')}
  else{m.hips.rotation.set(0,0,0);m.hips.position.y=m.hipH;m.spine.rotation.set(0,0,0);m.head.rotation.set(0,0,0);m.g.updateMatrixWorld(true);
    const tr=(RTHK[m.kind]||.2)*s,leg=Math.abs(m.knR.position.y);
    add('sR',W(m.shR),tr*.6);add('sL',W(m.shL),tr*.6);add('tR',W(m.thR),tr*.6);add('tL',W(m.thL),tr*.6);
    add('ch',rv1.addVectors(pts[0].p,pts[1].p).multiplyScalar(.5).lerp(rv2.addVectors(pts[2].p,pts[3].p).multiplyScalar(.5),.3),tr);
    add('hd',W(m.head,0,.06,0),.12*s);
    for(const S of ['R','L']){add('e'+S,W(m['el'+S]),.05*s);add('h'+S,W(m['wr'+S],0,-.05,0),.05*s);add('k'+S,W(m['kn'+S]),.06*s);add('f'+S,W(m['kn'+S],0,-leg,0),.06*s);
      for(const k of ['e','h','k','f'])pts[rg.ix[k+S]].limb=true}
    const T5=['sR','sL','tR','tL','ch'];for(let a=0;a<5;a++)for(let b=a+1;b<5;b++)C(T5[a],T5[b]);
    C('hd','ch');C('hd','sR',.25);C('hd','sL',.25);
    for(const S of ['R','L']){C('s'+S,'e'+S);C('e'+S,'h'+S);C('s'+S,'h'+S,1,true);cons[cons.length-1][2]*=.4;C('t'+S,'k'+S);C('k'+S,'f'+S);C('t'+S,'f'+S,1,true);cons[cons.length-1][2]*=.55}
    rg.ref=m.g.worldToLocal(rv1.addVectors(pts[rg.ix.tR].p,pts[rg.ix.tL].p).multiplyScalar(.5).clone());up.push('sR','sL','ch','hd')}
  const sp=def.boss?1.2:2.6,dt0=1/60;
  pts.forEach((q,i)=>{const k=up.some(u=>rg.ix[u]===i)?1.4:.5;q.o.x-=nx*sp*k*dt0;q.o.z-=nz*sp*k*dt0;q.o.y-=(.8*k)*dt0});
  rg.near=null;rg.nearAt=new T.Vector3(1e9,0,0);return rg}
function ragStep(e,dt){const rg=e.rag,P2=rg.pts;const c0=P2[0].p;
  if(rg.nearAt.distanceTo(c0)>3){rg.nearAt.copy(c0);rg.near=rocks.filter(q=>q.alive&&Math.abs(q.x-c0.x)<9&&Math.abs(q.z-c0.z)<9);rg.trees=trees.filter(t=>t.alive&&!t.fall&&Math.abs(t.x-c0.x)<9&&Math.abs(t.z-c0.z)<9)}
  const g=-18*dt*dt;let mv=0;
  const vmax=12*dt;for(const q of P2){let vx=(q.p.x-q.o.x)*.985,vy=(q.p.y-q.o.y)*.985,vz=(q.p.z-q.o.z)*.985;const vl=Math.hypot(vx,vy,vz);if(vl>vmax){const k=vmax/vl;vx*=k;vy*=k;vz*=k}q.o.copy(q.p);q.p.x+=vx;q.p.y+=vy+g;q.p.z+=vz;mv=Math.max(mv,Math.abs(vx)+Math.abs(vy)+Math.abs(vz))}
  const ix=rg.ix,tA=rg.quad?P2[ix.ch].p:null;
  for(let it=0;it<7;it++){
    for(const c of rg.cons){const A=P2[c[0]].p,B=P2[c[1]].p;rv1.subVectors(B,A);const d=rv1.length()||1e-4;if(c[4]&&d>=c[2])continue;const f=(d-c[2])/d*.5*c[3];A.addScaledVector(rv1,f);B.addScaledVector(rv1,-f)}
    if(!rg.quad)jointLimits(rg);
    if(!rg.quad){const a=rv2.addVectors(P2[ix.tR].p,P2[ix.tL].p).multiplyScalar(.5),b=rv3.addVectors(P2[ix.sR].p,P2[ix.sL].p).multiplyScalar(.5),ab=rv1.subVectors(b,a),L2=ab.lengthSq()||1,tr=P2[ix.ch].r*.7;
      for(const q of P2){if(!q.limb||q.k[0]==='e')continue;const t=clamp(((q.p.x-a.x)*ab.x+(q.p.y-a.y)*ab.y+(q.p.z-a.z)*ab.z)/L2),cx=a.x+ab.x*t,cy=a.y+ab.y*t,cz=a.z+ab.z*t,dx=q.p.x-cx,dy=q.p.y-cy,dz=q.p.z-cz,d=Math.hypot(dx,dy,dz),mr=tr+q.r;
        if(d<mr&&d>1e-4){const k=(mr-d)/d;q.p.x+=dx*k;q.p.y+=dy*k;q.p.z+=dz*k;q.o.x+=dx*k;q.o.y+=dy*k;q.o.z+=dz*k}}}
    for(const q of P2){const gx=H(q.p.x+.3,q.p.z)-H(q.p.x-.3,q.p.z),gz=H(q.p.x,q.p.z+.3)-H(q.p.x,q.p.z-.3),sx=gx/.6,sz=gz/.6;
      const gy=groundAt(q.p.x,q.p.z,q.p.y+.4)+q.r,pen=gy-q.p.y;
      if(pen>0){const nl2=1+sx*sx+sz*sz,k=pen/nl2;q.p.x-=sx*k;q.p.y+=k;q.p.z-=sz*k;
        const n=rv1.set(-sx,1,-sz).normalize(),vx=q.p.x-q.o.x,vy=q.p.y-q.o.y,vz=q.p.z-q.o.z,vn=vx*n.x+vy*n.y+vz*n.z,tx=vx-vn*n.x,ty=vy-vn*n.y,tz=vz-vn*n.z,steep=Math.hypot(sx,sz),fr=steep<.4&&Math.hypot(tx,ty,tz)<.01?1:.3;
        q.o.set(q.p.x-tx*(1-fr),q.p.y-ty*(1-fr),q.p.z-tz*(1-fr))}
      for(const r of rg.near){if(!r.alive)continue;const kk=.55+.45*r.hp/r.max,cy=r.y+r.s[1]*.25*kk,rad=r.r*kk*.9+q.r,dx=q.p.x-r.x,dy=q.p.y-cy,dz=q.p.z-r.z,d=Math.hypot(dx,dy*1.3,dz);if(d<rad&&d>1e-4){const k=(rad-d)/d;q.p.x+=dx*k;q.p.y+=dy*k;q.p.z+=dz*k;q.o.x+=dx*k*.8;q.o.y+=dy*k*.8;q.o.z+=dz*k*.8}}
      for(const t of rg.trees){if(!t.alive||q.p.y>t.y+6)continue;const dx=q.p.x-t.x,dz=q.p.z-t.z,d=Math.hypot(dx,dz),rad=.3*t.s+q.r;if(d<rad&&d>1e-4){const k=(rad-d)/d;q.p.x+=dx*k;q.p.z+=dz*k;q.o.x+=dx*k*.8;q.o.z+=dz*k*.8}}}}
  for(const q of P2){if(!isFinite(q.p.x+q.p.y+q.p.z)){e.rag=null;return}const top=groundAt(q.p.x,q.p.z,99)+3*(e.def.sc||1);if(q.p.y>top){q.p.y=top;q.o.y=Math.max(q.o.y,top)}}
  if(mv<.004){rg.sleepT+=dt;if(rg.sleepT>1.2)rg.sleep=true}else rg.sleepT=0}
const jA=new T.Vector3(),jB=new T.Vector3(),jC=new T.Vector3(),jX=new T.Vector3(),jY=new T.Vector3(),jZ=new T.Vector3(),jP=new T.Vector3(),jS=new T.Vector3(),jT=new T.Vector3();
function jointLimits(rg){const P2=rg.pts,ix=rg.ix;
  jP.addVectors(P2[ix.tR].p,P2[ix.tL].p).multiplyScalar(.5);jS.addVectors(P2[ix.sR].p,P2[ix.sL].p).multiplyScalar(.5);
  jY.subVectors(jS,jP).normalize();jX.subVectors(P2[ix.sL].p,P2[ix.sR].p);jX.addScaledVector(jY,-jX.dot(jY)).normalize();jZ.crossVectors(jX,jY);
  const hinge=(root,mid,tip,sign)=>{jA.subVectors(mid.p,root.p);jB.subVectors(tip.p,mid.p);jC.crossVectors(jA,jB);if(jC.dot(jX)*sign<0){const bl=jB.length();jT.copy(jA).normalize().multiplyScalar(bl).add(mid.p);tip.p.lerp(jT,.5)}};
  const cone=(root,mid,side,back,out,inn)=>{jA.subVectors(mid.p,root.p);const L=jA.length()||1e-4;jA.divideScalar(L);let dx=jA.dot(jX)*side,dy=jA.dot(jY),dz=jA.dot(jZ),bad=false;
    if(dz<back){dz=back;bad=true}if(dx>out){dx=out;bad=true}if(dx<-inn){dx=-inn;bad=true}
    if(bad){jT.set(0,0,0).addScaledVector(jX,dx*side).addScaledVector(jY,dy).addScaledVector(jZ,dz).normalize().multiplyScalar(L).add(root.p);mid.p.lerp(jT,.5)}};
  for(const S of ['R','L']){const side=S==='L'?1:-1;
    hinge(P2[ix['t'+S]],P2[ix['k'+S]],P2[ix['f'+S]],1);hinge(P2[ix['s'+S]],P2[ix['e'+S]],P2[ix['h'+S]],-1);
    cone(P2[ix['t'+S]],P2[ix['k'+S]],side,-.4,.75,.3);cone(P2[ix['s'+S]],P2[ix['e'+S]],side,-.7,1,.45)}
  const hd=P2[ix.hd];jA.subVectors(hd.p,jS);const L=jA.length()||1e-4;jA.divideScalar(L);const up=jA.dot(jY);if(up<.45){jA.addScaledVector(jY,.45-up).normalize();jT.copy(jA).multiplyScalar(L).add(jS);hd.p.lerp(jT,.5)}}
function ragAim(piv,pInv,from,to,axis){rv1.subVectors(to,from).applyQuaternion(pInv).normalize();piv.quaternion.setFromUnitVectors(axis,rv1);return piv.quaternion}
function ragApply(e){const m=e.m,rg=e.rag,P2=rg.pts,ix=rg.ix,s=m.g.scale.x;
  if(rg.quad){const ch=P2[ix.ch].p,ru=P2[ix.ru].p,Z=rv2.subVectors(ch,ru).normalize(),X=rv3.addVectors(P2[ix.u0].p,P2[ix.u2].p).sub(P2[ix.u1].p).sub(P2[ix.u3].p);X.addScaledVector(Z,-X.dot(Z)).normalize();const Y=rv1.crossVectors(Z,X);
    rMat.makeBasis(X,Y,Z);m.g.quaternion.setFromRotationMatrix(rMat);const mid=rv1.addVectors(ch,ru).multiplyScalar(.5);m.g.position.copy(mid).sub(rv2.copy(rg.ref).multiplyScalar(s).applyQuaternion(m.g.quaternion));
    const inv=rQ.copy(m.g.quaternion).invert();m.legs.forEach((L,i)=>{const qu=ragAim(L.u,inv,P2[ix['u'+i]].p,P2[ix['k'+i]].p,NEGY);rQ2.copy(qu).invert().multiply(inv);ragAim(L.k,rQ2,P2[ix['k'+i]].p,P2[ix['p'+i]].p,NEGY)});
    m.neck.rotation.x=.3;m.jaw.rotation.x=.3;m.tail.rotation.x=1.6;return}
  const pel=rv1.addVectors(P2[ix.tR].p,P2[ix.tL].p).multiplyScalar(.5).clone(),sho=rv1.addVectors(P2[ix.sR].p,P2[ix.sL].p).multiplyScalar(.5).clone(),Y=sho.clone().sub(pel).normalize(),X=P2[ix.sL].p.clone().sub(P2[ix.sR].p);
  X.addScaledVector(Y,-X.dot(Y)).normalize();const Z=rv3.crossVectors(X,Y);rMat.makeBasis(X,Y,Z);m.g.quaternion.setFromRotationMatrix(rMat);
  m.g.position.copy(pel).sub(rv2.copy(rg.ref).multiplyScalar(s).applyQuaternion(m.g.quaternion));
  const inv=rQ.copy(m.g.quaternion).invert();
  for(const S of ['R','L']){const qs=ragAim(m['sh'+S],inv,P2[ix['s'+S]].p,P2[ix['e'+S]].p,NEGY);rQ2.copy(qs).invert().multiply(inv);ragAim(m['el'+S],rQ2,P2[ix['e'+S]].p,P2[ix['h'+S]].p,NEGY);
    const qt=ragAim(m['th'+S],inv,P2[ix['t'+S]].p,P2[ix['k'+S]].p,NEGY);rQ2.copy(qt).invert().multiply(inv);ragAim(m['kn'+S],rQ2,P2[ix['k'+S]].p,P2[ix['f'+S]].p,NEGY)}
  ragAim(m.head,inv,sho,P2[ix.hd].p,POSY);if(m.wrR)m.wrR.rotation.set(0,0,0);if(m.wrL)m.wrL.rotation.set(0,0,0)}
const qA=new T.Quaternion(),qB=new T.Quaternion(),AX=new T.Vector3(1,0,0),AY=new T.Vector3(0,1,0),AZ=new T.Vector3(0,0,1);
function deathAnim(e,dt){if(e.m.glb){ghKuolema(e,dt);return}if(e.rag){const m=e.m,t=e.deadT,end=e.def.boss?40:25;m.eye.emissiveIntensity=0;if(!e.rag.sleep){const n=3;for(let i=0;i<n&&e.rag;i++)ragStep(e,Math.min(dt,.033)/n)}if(!e.rag){e.m.g.rotation.order='YXZ'}else{ragApply(e);if(t>end-2.5)m.g.position.y-=(t-end+2.5)*.5*(e.def.sc||1);return}}
  const m=e.m,def=e.def,t=e.deadT,u=clamp(t/.75),f=u*u,settle=t>.75?Math.sin(clamp((t-.75)/.3)*PI)*.05:0,sc=def.sc||1;
  m.eye.emissiveIntensity=0;
  if(t>.7&&!def.fly){const gx=H(e.x+.5,e.z)-H(e.x-.5,e.z),gz=H(e.x,e.z+.5)-H(e.x,e.z-.5),sl=Math.hypot(gx,gz);e.svx=e.svx||0;e.svz=e.svz||0;
    if(sl>.5&&H(e.x,e.z)>.3){const ac=9*sl/Math.sqrt(1+sl*sl);e.svx-=gx/sl*ac*dt;e.svz-=gz/sl*ac*dt;const k=Math.pow(.55,dt);e.svx*=k;e.svz*=k}else{const k=Math.pow(.03,dt);e.svx*=k;e.svz*=k}
    const sp=Math.hypot(e.svx,e.svz);if(sp>12){e.svx*=12/sp;e.svz*=12/sp}
    if(sp>.05){e.x+=e.svx*dt;e.z+=e.svz*dt;e.y=groundAt(e.x,e.z,e.y+1);if(!def.spider)e.roll=(e.roll||0)+sp*dt/(.32*sc)}}
  const yaw=e.fromYaw+angD(e.deathYaw,e.fromYaw)*clamp(t*4);let tilt=0;qA.setFromAxisAngle(AY,yaw);
  if(def.slime){m.body.scale.set(1+f*.6,Math.max(.08,1-f*.9),1+f*.6);m.g.quaternion.copy(qA)}
  else if(def.bat){tilt=1.3*f;e.yOff=lerp(e.dieY,.2,f);m.wings.forEach(W=>W.w.rotation.z=W.s*-.4*f);qB.setFromAxisAngle(AZ,tilt);m.g.quaternion.copy(qA).multiply(qB)}
  else if(def.spider){m.body.position.y=lerp(.4,.12,f);m.body.position.z=0;m.legs.forEach(L=>{L.u.rotation.z=L.s*lerp(.5,1.1,f);L.k.rotation.z=-L.s*lerp(1.5,2.6,f)});m.g.quaternion.copy(qA)}
  else if(def.quad){tilt=f*e.fallTh-settle;m.body.position.z=0;m.legs.forEach((L,i)=>{L.u.rotation.x=lerp(L.u.rotation.x,(i<2?-1:1)*(.35+e.legJ[i%2]*.4),.12);L.u.rotation.z=lerp(L.u.rotation.z,0,.2);L.k.rotation.x=lerp(L.k.rotation.x,(i<2?-.15:.15),.1)});
    m.neck.rotation.x=lerp(m.neck.rotation.x,.15,.05);m.jaw.rotation.x=.3;m.tail.rotation.x=lerp(m.tail.rotation.x,1.5,.05);qB.setFromAxisAngle(AZ,-(tilt+(e.roll||0)));m.g.quaternion.copy(qA).multiply(qB)}
  else{tilt=(f*e.fallTh-settle)*(e.fallBack?-1:1);const tg=pose(e.limp),ab=Math.abs(tilt),hang=ab*clamp((1.35-ab)/.5)*(e.fallBack?1:-1);tg.shRx=hang+e.armJ[0];tg.shLx=hang+e.armJ[1];
    mixP(e.deathFrom,tg,smooth(0,1,clamp(t/.55)),e.cur);applyPoseTo(m,e.cur);const hk=clamp(t/.8);m.head.rotation.set(e.fallBack?-.15*hk:0,e.fallBack?0:e.headSide*1.15*hk,e.fallBack?e.headFlop*.6*hk:0);
    qB.setFromAxisAngle(AX,tilt);m.g.quaternion.copy(qA).multiply(qB);if(e.roll){qB.setFromAxisAngle(AY,e.roll);m.g.quaternion.multiply(qB)}}
  const THK={troll:.42,troll_boss:.42,troll_black:.42,yeti:.42,giant:.42,golem:.27,zombie:.21,skel:.13,skel_dark:.13,jarl:.26},thk=def.quad?.29*(def.dark?1.3:1):def.rig?(THK[def.rig]||.2)*sc:.1,lift=Math.sin(Math.min(Math.abs(tilt),PI/2))*thk,end=def.boss?40:25;
  m.g.position.set(e.x,e.y+(def.fly?e.yOff:0)+lift-(t>end-2.5?(t-end+2.5)*.5*sc:0),e.z)}
function updEnemies(dt){
  const night=isNight;
  for(const e of enemies){
    const m=e.m,def=e.def;
    if(e.dead){e.deadT+=dt;deathAnim(e,dt);if(e.deadT>(def.boss?40:25)){scene.remove(m.g);e.gone=true}continue}
    for(const k in e.cds)e.cds[k]-=dt;
    let sw=null;const gh=e.ghost;if(!gh&&mpRoom&&remotes.size){const R=nearRemote(e);if(R){sw={x:P.x,y:P.y,z:P.z,dead:P.dead,block:P.block};P.x=R.x;P.y=R.y;P.z=R.z;P.dead=R.dead;P.block=false;HIT_TO=R}}
    const dx=P.x-e.x,dz=P.z-e.z,d=Math.hypot(dx,dz)||1;let mv=0,tx=0,tz=0,run=false,eng=false;
    if(gh&&gh.q){const q=gh.q,k=1-Math.pow(.004,dt),ox=e.x,oz=e.z;e.x=lerp(e.x,q.x,k);e.z=lerp(e.z,q.z,k);e.ry=lerpAng(e.ry,q.ry,k);e.yOff=lerp(e.yOff||0,q.yo,k);e.spin=0;
      mv=Math.min(14,Math.hypot(e.x-ox,e.z-oz)/Math.max(dt,1e-3));if(mv<.25)mv=0;run=mv>3.2;e.y=groundAt(e.x,e.z,e.y+.3);e.ph+=mv*dt*(def.quad?2.2:2.4/(def.sc||1));
      if(q.an){if(!e.act||e.act.name!==q.an||q.at+.25<e.act.t)e.act={name:q.an,a:ATK[q.an]||{kind:'roar',hits:[],dur:1},t:q.at,dur:1,hitI:99};else e.act.t=lerp(e.act.t,q.at,.35)}else e.act=null}
    if(!gh){const aggro=def.boss?def.aggro:night?def.aggro*1.5:def.aggro,engaged=(DIFF!=='peaceful'||e.prov)&&!P.dead&&d<aggro&&(def.zone==='dark'?zoneD(P.x,P.z)<BR+3:def.zone==='frost'?W2(P.x):def.zone==='bog'?W3(P.x):def.zone==='ash'?W4(P.x):def.zone==='crys'?W5(P.x):def.zone==='void'?W6(P.x):zoneD(P.x,P.z)>BR-3);eng=engaged;
      if(def.blink&&engaged&&!e.act&&d>9){e.bl=(e.bl==null?3:e.bl)-dt;if(e.bl<=0){e.bl=4+rnd()*4;const a=Math.atan2(P.x-e.x,P.z-e.z)+(rnd()-.5)*1.2;bits(e.x,e.y+1.5,e.z,'#000000',16,3);e.x=P.x+Math.sin(a)*5;e.z=P.z+Math.cos(a)*5;e.y=groundAt(e.x,e.z,P.y+2);bits(e.x,e.y+1.5,e.z,'#000000',16,3);snd(55,.7,'sine',.18,.4)}}
    if(def.fly&&!e.act)e.yOff=lerp(e.yOff||3,(def.flyH||3.2)+Math.sin(t0*2+e.ph)*.4,1-Math.pow(.1,dt));
    if(e.act){const a=e.act;a.t+=dt/a.dur;const A=a.a;
      if(A.kind==='charge'){if(a.t>.25&&a.t<.9&&!a.done){mv=def.sp*3.2;tx=Math.sin(a.dir);tz=Math.cos(a.dir);e.ry=a.dir;run=true;if(d<def.reach+.7){a.done=true;hurtPlayer(def.dmg.charge,e);cam.shake=.5;aani('maa_jysahtaa',{x:e.x,z:e.z})||thud(.6,300);a.t=.9}}}
      else if(A.kind==='leap'||A.kind==='pounce'){if(a.t>.3&&a.t<.72){const u=(a.t-.3)/.42;e.x=lerp(a.ox,a.tx,u);e.z=lerp(a.oz,a.tz,u);e.yOff=Math.sin(u*PI)*(A.kind==='pounce'?2:5)}else e.yOff=0}
      else if(A.kind==='spin'){if(a.t>.2&&a.t<.85){e.spin+=dt*15;mv=def.sp*.6;tx=dx/d;tz=dz/d}else e.spin=lerpAng(e.spin,0,.2)}
      else if(A.kind==='stomp'){e.yOff=a.t>.3&&a.t<.7?Math.sin((a.t-.3)/.4*PI)*1.4:0}
      else if(A.kind==='swoop'){const ty=Math.max(.7,P.y+1-e.y);if(a.t<.35){e.yOff=lerp(e.yOff,(def.flyH||3.2)+1,.06)}else if(a.t<.62){mv=def.sp*1.7;tx=dx/d;tz=dz/d;e.yOff=lerp(e.yOff,ty,.18)}else{e.yOff=lerp(e.yOff,def.flyH||3.2,.05);mv=def.sp*.7;tx=-dx/d;tz=-dz/d}e.ry=lerpAng(e.ry,Math.atan2(dx,dz),.1)}
      else if(!['bolts','throw','summon','roar'].includes(A.kind)||a.t<.4)e.ry=lerpAng(e.ry,Math.atan2(dx,dz),1-Math.pow(.02,dt));
      while(a.hitI<A.hits.length&&a.t>=A.hits[a.hitI]){enemyHit(e,a.name,A);a.hitI++}
      if(a.t>=1){if(e.rock){e.rock.parent.remove(e.rock);e.rock=null}e.act=null;e.spin=0;if(!def.fly)e.yOff=0;e.cd=(def.boss?1.4+rnd()*1.2:1.3+rnd()*.9)*(e.enraged?.8:1)*(def.cdMul||1)}}
    else if(e.horju>0){e.horju-=dt;e.horjui=true;if(def.fly)e.yOff=lerp(e.yOff,.8,1-Math.pow(.05,dt));if(m.glb)m.glb.osumaT=Math.max(m.glb.osumaT,.24+dt)}
    else if(engaged){e.ry=lerpAng(e.ry,Math.atan2(dx,dz),1-Math.pow(.004,dt));
      if(def.fly){mv=def.sp*.7;if(d>7){tx=dx/d;tz=dz/d}else{tx=-dz/d*.9+dx/d*(d-5)*.15;tz=dx/d*.9+dz/d*(d-5)*.15}}
      else if(d>def.reach*.85){mv=def.sp*(e.enraged?1.25:1);tx=dx/d;tz=dz/d;run=true}
      e.cd-=dt;if(e.cd<=0){const n=pickAttack(e,d);if(n){startEAct(e,n);const a=ATK[n];if(a.cd)e.cds[n]=a.cd*(e.enraged?.7:1)}else e.cd=.3}}
    else if(e.guard&&Math.hypot(e.x-e.home.x,e.z-e.home.z)>4){const hx=e.home.x-e.x,hz=e.home.z-e.z,hd=Math.hypot(hx,hz);mv=1.8;tx=hx/hd;tz=hz/hd;e.ry=lerpAng(e.ry,Math.atan2(hx,hz),.1)}
    else{e.wt-=dt;if(e.wt<=0){e.wt=2+rnd()*3;e.wa=rnd()*TAU;e.wm=rnd()<.55&&!e.guard}if(e.wm){mv=1.3;tx=Math.sin(e.wa);tz=Math.cos(e.wa);e.ry=lerpAng(e.ry,e.wa,.1)}}
    const px=e.x,pz=e.z,o={x:e.x+(tx*mv+e.kx)*dt,z:e.z+(tz*mv+e.kz)*dt};
    pushWalls(o,def.rad,e.y,2*(def.sc||1));ruinBlock(o,def.rad,e.y);ringBlock(o,px,pz,def.rad);
    if(d<def.rad+.45&&!P.dead&&!def.fly){const k=(def.rad+.45-d);P.x+=dx/d*k*.6;P.z+=dz/d*k*.6;o.x-=dx/d*k*.4;o.z-=dz/d*k*.4}
    if(H(o.x,o.z)>.2){e.x=o.x;e.z=o.z}else{e.wa+=PI}
    const dk=Math.pow(.01,dt);e.kx*=dk;e.kz*=dk;e.y=groundAt(e.x,e.z,e.y+.3);
    e.ph+=mv*dt*(def.quad?2.2:2.4/(def.sc||1));}
    // animation
    if(def.slime){const sq=e.act&&e.act.name==='bite'?Math.sin(clamp(e.act.t)*PI)*.35:0,hop=mv>0?Math.abs(Math.sin(e.ph*1.3)):0;if(!e.act||e.act.a.kind!=='pounce')e.yOff=hop*.45;m.body.scale.set(1+sq*.6,1-sq+Math.sin(t0*3+e.ph)*.04,1+sq*.6);m.body.position.z=sq*.4}
    else if(def.bat){m.wings.forEach(W=>W.w.rotation.z=W.s*Math.sin(t0*14+e.ph)*.75);m.body.rotation.x=e.act&&e.act.t>.35&&e.act.t<.62?.5:0}
    else if(def.spider){const amp=mv>0?clamp(mv/3,.4,1):0;m.legs.forEach(L=>{const ph=e.ph*1.6+L.i*PI*.5+(L.s>0?0:PI);L.u.rotation.y=L.a+Math.sin(ph)*.35*amp;L.u.rotation.z=L.s*(.5+Math.max(0,Math.cos(ph))*.3*amp)});
      m.body.position.y=.4+Math.abs(Math.sin(e.ph*3.2))*.03*amp;let lunge=0,jaw=.1;
      if(e.act&&e.act.name==='bite'){const t=e.act.t;lunge=t<.45?-.12*t/.45:t<.6?lerp(-.12,.45,(t-.45)/.15):lerp(.45,0,(t-.6)/.4);jaw=t<.5?.6:.05}
      else if(e.act){const t=e.act.t;m.body.rotation.x=t<.55?-.35*t/.55:lerp(-.35,0,(t-.55)/.45)}else m.body.rotation.x*=.9;
      m.body.position.z=lunge;m.jaw.rotation.x=jaw}
    else if(def.quad){const amp=mv>0?clamp(mv/4,.3,1):0,s=e.ph;const offs=[0,PI,PI,0];
      m.legs.forEach((L,i)=>{const sn=Math.sin(s+offs[i]);L.u.rotation.x=sn*.7*amp;L.k.rotation.x=Math.max(0,Math.cos(s+offs[i]))*.9*amp*(i<2?-1:1)*-1});
      m.body.position.y=(m.bodyY||.74)+Math.abs(Math.sin(s))*.05*amp;m.tail.rotation.x=(m.tailX||.9)+Math.sin(t0*6)*.15;m.tail.rotation.z=Math.sin(t0*4)*.3;
      let lunge=0,jaw=.05,neck=0;if(e.act){const t=e.act.t;lunge=t<.45?-.15*t/.45:t<.6?lerp(-.15,.55,(t-.45)/.15):lerp(.55,0,(t-.6)/.4);jaw=t<.45?.5*t/.45:t<.55?.5:.05;neck=t<.45?-.3:.25}
      m.body.position.z=lunge;m.jaw.rotation.x=jaw;m.neck.rotation.x=lerp(m.neck.rotation.x,neck,.2);m.body.rotation.x=mv>3?-.05:0;if(m.wings)m.wings.forEach(W=>{W.w.rotation.z=W.s*(.45+Math.sin(t0*1.4+e.ph)*.12+(e.act?Math.sin(t0*8)*.4:0));W.w.rotation.y=-W.s*.5})}
    else{const base=m.rest;let tg;
      if(e.act&&KEYS[e.act.name]){tg=sampleKeys(KEYS[e.act.name],Math.min(e.act.t,1),{});if(mv>0&&e.act.a.kind!=='spin'){const w=walkPose({},base,e.ph,1,true,t0,true);for(const k of ['thLx','thRx','knL','knR','hipY'])tg[k]=w[k]}mixP(e.cur,tg,1,e.cur)}
      else{tg=walkPose({},base,e.ph,mv>0?(run?1:.6):0,run,t0+e.ph,true);mixP(e.cur,tg,1-Math.pow(.002,dt),e.cur)}
      applyPoseTo(m,e.cur)}
    if(e.act&&e.act.t<(e.act.a.hits[0]||.5))m.eye.emissiveIntensity=def.boss?6:4;else m.eye.emissiveIntensity=2.5;
    if(m.glb)ghAnimoi(e,dt,mv,run,gh?run||!!e.act:eng);
    e.flash=Math.max(0,e.flash-dt);{const E0=m.skin.userData.e0||(m.skin.userData.e0=m.skin.emissive.clone());m.skin.emissive.setRGB(E0.r+e.flash*3,E0.g,E0.b)}
    m.g.position.set(e.x,e.y+(e.yOff||0),e.z);m.g.rotation.y=e.ry+(e.spin||0);if(e.horjui){m.g.rotation.z=e.horju>0?Math.sin(t0*6)*.09:0;e.horjui=e.horju>0}
    if(!gh&&!sw&&!def.boss&&!e.guard&&d>(def.zone==='dark'?120:150)){scene.remove(m.g);e.gone=true}
    if(sw){P.x=sw.x;P.y=sw.y;P.z=sw.z;P.dead=sw.dead;P.block=sw.block;HIT_TO=null}
  }
  enemies=enemies.filter(e=>!e.gone);
  // projectiles
  for(const p of projs){p.l-=dt;if(p.kind==='rock')p.vy-=14*dt;else{const Q=p.tgt||P,dx=Q.x-p.x,dy=Q.y+1-p.y,dz=Q.z-p.z,dl=Math.hypot(dx,dy,dz)||1;p.vx+=dx/dl*dt*9;p.vy+=dy/dl*dt*9;p.vz+=dz/dl*dt*9;const s=Math.hypot(p.vx,p.vy,p.vz);p.vx*=13/s;p.vy*=13/s;p.vz*=13/s}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.m.position.set(p.x,p.y,p.z);p.m.rotation.x+=dt*5;
    if(p.tgt&&Math.hypot(p.tgt.x-p.x,p.tgt.y+1-p.y,p.tgt.z-p.z)<p.r+.5){if(!p.tgt.dead)mpEv(['d',p.tgt.peer,p.dmg,+p.x.toFixed(1),+p.z.toFixed(1)]);p.l=0;bits(p.x,p.y,p.z,'#b46cff',8,4)}
    else if(!p.tgt&&Math.hypot(P.x-p.x,P.y+1-p.y,P.z-p.z)<p.r+.5&&!P.dead){hurtPlayer(p.dmg,p.src);p.l=0;bits(p.x,p.y,p.z,p.kind==='rock'?'#8a877f':p.kind==='spit'?'#8aff5a':p.kind==='ice'?'#bff4ff':'#b46cff',10,5);thud(.4,400)}
    else if(p.y<H(p.x,p.z)){p.l=0;bits(p.x,p.y+.3,p.z,p.kind==='rock'?'#8a877f':'#b46cff',10,5);thud(.3,400)}
    if(p.l<=0){scene.remove(p.m);p.gone=true}}
  for(let i=projs.length-1;i>=0;i--)if(projs[i].gone)projs.splice(i,1);
  for(const w of waves){w.r+=dt*13;w.m.scale.setScalar(w.r);w.m.material.opacity=.8*(1-w.r/w.maxR);const d=Math.hypot(P.x-w.x,P.z-w.z);
    if(!w.hit&&Math.abs(d-w.r)<1.1&&P.y-groundAt(P.x,P.z,P.y)<.35&&!P.dead){w.hit=true;hurtPlayer(w.dmg,null)}
    if(mpRoom&&w.src&&!w.src.ghost)for(const rm of remotes.values()){if(rm.dead||!rm.peer)continue;w.hr=w.hr||new Set();if(w.hr.has(rm.peer))continue;if(Math.abs(Math.hypot(rm.x-w.x,rm.z-w.z)-w.r)<1.1){w.hr.add(rm.peer);mpEv(['d',rm.peer,w.dmg,+w.x.toFixed(1),+w.z.toFixed(1)])}}
    if(w.r>=w.maxR){scene.remove(w.m);w.gone=true}}
  for(let i=waves.length-1;i>=0;i--)if(waves[i].gone)waves.splice(i,1);
}
