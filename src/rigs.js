/* shared body-building helpers */
const addTo=(p,geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m};
const piv=(x,y,z,p)=>{const q=new T.Group();q.position.set(x,y,z);p.add(q);return q};
function axeHeadGeo(){const bs=new T.Shape();bs.moveTo(0,.02);bs.lineTo(.11,.02);bs.lineTo(.13,-.04);bs.quadraticCurveTo(.17,-.16,.1,-.25);bs.quadraticCurveTo(.05,-.13,.02,-.08);bs.lineTo(0,-.03);
  const g=new T.ExtrudeGeometry(bs,{depth:.018,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:1});g.translate(0,0,-.009);g.rotateY(-PI/2);return g}
function bladeGeo(len,w){const s=new T.Shape();s.moveTo(0,-w);s.lineTo(len*.9,-w*.8);s.lineTo(len,0);s.lineTo(len*.9,w*.8);s.lineTo(0,w);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:.012,bevelEnabled:true,bevelThickness:.005,bevelSize:.004,bevelSegments:1});g.translate(0,0,-.006);g.rotateY(-PI/2);return g}
function makeSword(p,scale,bladeMat,woodMat,metal){const g=piv(0,-.04,.01,p);g.scale.setScalar(scale);
  addTo(g,new T.CylinderGeometry(.022,.024,.2,8),woodMat,0,0,-.02).rotation.x=PI/2;
  addTo(g,new T.SphereGeometry(.035,8,6),metal,0,0,-.13);
  addTo(g,new T.BoxGeometry(.05,.24,.05),metal,0,0,.09);
  addTo(g,bladeGeo(.78,.035),bladeMat,0,0,.11);return g}
function makeRoundShield(p,faceMat,rimMat,bossMat){const g=piv(.075,-.1,.02,p);
  const d=addTo(g,new T.CylinderGeometry(.33,.33,.04,22),faceMat,0,0,0);d.rotation.z=PI/2;
  addTo(g,new T.TorusGeometry(.33,.024,6,28),rimMat,0,0,0).rotation.y=PI/2;
  addTo(g,new T.SphereGeometry(.07,10,6,0,TAU,0,PI/2),bossMat,.02,0,0).rotation.z=-PI/2;return g}

/* viking */
function makeViking(){
  const so={roughness:.75},skin=M('#d39b76',{roughness:.6}),torso=M('#b8a688',{map:clothTex,roughness:.9}),leather=M('#4e3420',{roughness:.6}),fur=M('#8a7558',{map:furTex,roughness:1}),
    pants=M('#45503d',{map:clothTex}),boot=M('#2d2118',so),metal=M('#9aa0a4',{metalness:.85,roughness:.32}),beardM=M('#b0602a',{map:furTex,roughness:1}),wood=M('#7a5330',{map:logTex}),dark=M('#24180f',so);
  const g=new T.Group(),add=(geo,mat,x,y,z,p)=>addTo(p,geo,mat,x,y,z);
  const hips=piv(0,.95,0,g);
  add(new T.CylinderGeometry(.2,.21,.2,12),leather,0,.02,0,hips);
  const skirt=add(new T.CylinderGeometry(.215,.29,.34,12,1,true),torso,0,-.1,0,hips);
  const leg=s=>{const th=piv(s*.105,-.02,0,hips);add(new T.CylinderGeometry(.088,.074,.45,9),pants,0,-.22,0,th);
    const kn=piv(0,-.44,0,th);add(new T.SphereGeometry(.075,8,6),pants,0,0,0,kn);add(new T.CylinderGeometry(.072,.06,.42,9),pants,0,-.2,0,kn);
    add(new T.BoxGeometry(.13,.1,.27),boot,0,-.44,.05,kn);return[th,kn]};
  const[thL,knL]=leg(1),[thR,knR]=leg(-1);
  const spine=piv(0,.1,0,hips);
  add(new T.CylinderGeometry(.215,.195,.3,12),torso,0,.12,0,spine);
  add(new T.CylinderGeometry(.205,.205,.07,12),dark,0,-.02,0,spine);add(new T.BoxGeometry(.08,.07,.04),metal,0,-.02,.2,spine);
  const chest=add(new T.SphereGeometry(.26,14,10),torso,0,.42,0,spine);chest.scale.set(1,.9,.78);
  const collar=add(new T.TorusGeometry(.19,.1,8,16),fur,0,.6,0,spine);collar.rotation.x=PI/2;
  const head=piv(0,.74,0,spine);
  add(new T.CylinderGeometry(.06,.07,.1,8),skin,0,-.06,0,head);
  const sk=add(new T.SphereGeometry(.122,18,14),skin,0,.06,0,head);sk.scale.set(.95,1.08,1.02);
  add(new T.ConeGeometry(.026,.075,6),skin,0,.05,.125,head).rotation.x=PI/2;
  for(const s of [-1,1]){add(new T.SphereGeometry(.017,8,6),M('#1c2530',{roughness:.2}),s*.045,.08,.105,head);add(new T.BoxGeometry(.05,.016,.02),beardM,s*.045,.11,.112,head).rotation.z=s*.15;add(new T.SphereGeometry(.03,6,5),skin,s*.12,.06,0,head)}
  const bd=add(new T.SphereGeometry(.115,12,10),beardM,0,-.02,.05,head);bd.scale.set(1,1,.85);
  add(new T.ConeGeometry(.06,.24,8),beardM,0,-.17,.08,head).rotation.x=PI-.25;
  add(new T.BoxGeometry(.12,.028,.035),beardM,0,.015,.118,head);
  const hair=add(new T.SphereGeometry(.13,16,8,0,TAU,0,PI/2),beardM,0,.085,-.01,head);
  const face=head.children.slice(1);
  const helmet=piv(0,0,0,head);const helmMat=metal.clone();
  addTo(helmet,new T.SphereGeometry(.135,20,10,0,TAU,0,PI/2),helmMat,0,.08,0);addTo(helmet,new T.CylinderGeometry(.138,.138,.03,20),helmMat,0,.085,0);
  addTo(helmet,new T.BoxGeometry(.018,.03,.27),helmMat,0,.205,0);addTo(helmet,new T.BoxGeometry(.028,.11,.025),helmMat,0,.04,.135);
  const arm=s=>{const sh=piv(s*.27,.5,0,spine);add(new T.SphereGeometry(.105,10,8),torso,0,0,0,sh);add(new T.CylinderGeometry(.068,.058,.3,9),skin,0,-.15,0,sh);
    const el=piv(0,-.3,0,sh);add(new T.SphereGeometry(.058,8,6),skin,0,0,0,el);add(new T.CylinderGeometry(.058,.05,.27,9),skin,0,-.13,0,el);add(new T.CylinderGeometry(.064,.062,.15,9),leather,0,-.17,0,el);
    const wr=piv(0,-.28,0,el);const hd=add(new T.SphereGeometry(.052,8,6),skin,0,-.03,.01,wr);hd.scale.set(.9,1.2,1);return[sh,el,wr]};
  const[shL,elL,wrL]=arm(1),[shR,elR,wrR]=arm(-1);
  const axe=piv(0,-.04,.01,wrR);
  add(new T.CylinderGeometry(.021,.026,.88,8),wood,0,0,.22,axe).rotation.x=PI/2;
  const axeHead=add(axeHeadGeo(),metal,0,0,.52,axe);
  const swordMat=metal.clone(),sword=makeSword(wrR,1,swordMat,leather,metal);
  const hammer=piv(0,-.04,.01,wrR);
  add(new T.CylinderGeometry(.022,.026,.62,8),wood,0,0,.16,hammer).rotation.x=PI/2;
  add(new T.BoxGeometry(.11,.26,.12),M('#7d7a74',{map:rockTex,roughness:.9}),0,0,.45,hammer);
  add(new T.BoxGeometry(.12,.05,.13),leather,0,.08,.45,hammer);
  const shFace=M('#ffffff',{map:plankTex}),shRim=leather.clone(),shBoss=metal.clone();const shield=makeRoundShield(wrL,shFace,shRim,shBoss);
  const bow=piv(0,-.05,.02,wrL);{const arc=add(new T.TorusGeometry(.45,.022,6,20,PI),wood,0,0,0,bow);arc.rotation.set(0,PI/2,PI);const st=add(new T.CylinderGeometry(.004,.004,.9,4),M('#e8e0d0'),0,0,0,bow);st.rotation.x=PI/2}bow.visible=false;
  const capeM=M('#4f3a2a',{map:furTex,side:T.DoubleSide}),cape=add(new T.PlaneGeometry(.5,1,1,4),capeM,0,.15,-.22,spine);cape.rotation.x=.1;
  const plate=M('#a9b0b6',{metalness:.9,roughness:.3}),trim=M('#d6b25a',{metalness:.95,roughness:.25}),slit=M('#030305'),full=[];
  const paul=[[shL,1],[shR,-1]].map(([sh,s])=>{const g=piv(0,.02,0,sh);const p1=add(new T.SphereGeometry(.15,16,10,0,TAU,0,PI/2),plate,s*.02,0,0,g);p1.rotation.z=-s*.55;p1.scale.set(1,.8,1.05);
    const p2=add(new T.SphereGeometry(.14,16,8,0,TAU,0,PI/2.3),plate,s*.06,-.07,0,g);p2.rotation.z=-s*.95;p2.scale.set(1,.7,1);const rm=add(new T.TorusGeometry(.15,.012,6,24),trim,s*.02,0,0,g);rm.rotation.set(PI/2,0,-s*.55);rm.scale.set(1,1.05,.8);return g});
  const ch2=add(new T.SphereGeometry(.285,20,14),plate,0,.41,0,spine);ch2.scale.set(1,.92,.82);full.push(ch2,add(new T.CylinderGeometry(.226,.209,.3,16),plate,0,.12,0,spine));
  for(const y of [.04,.2])full.push(add(new T.CylinderGeometry(.229,.229,.02,16),trim,0,y,0,spine));
  const emb=piv(0,.44,.236,spine);for(let k=0;k<3;k++)add(new T.BoxGeometry(.17,.022,.012),trim,0,0,0,emb).rotation.z=k*PI/3;add(new T.SphereGeometry(.026,8,6),trim,0,0,.006,emb);
  for(const s of [-1,1])for(const[x,z,ry]of [[.1,.2,0],[.21,.07,s*.95]]){const t=add(new T.BoxGeometry(.15,.21,.02),plate,s*x,-.15,z,hips);t.rotation.set(-.12,ry,0);full.push(t)}
  for(const[el,wr]of [[elL,wrL],[elR,wrR]]){full.push(add(new T.CylinderGeometry(.068,.075,.22,12),plate,0,-.16,0,el));const cf=add(new T.TorusGeometry(.076,.013,6,16),trim,0,-.27,0,el);cf.rotation.x=PI/2;full.push(cf,add(new T.BoxGeometry(.09,.1,.1),plate,0,-.04,.01,wr))}
  for(const[th,kn]of [[thL,knL],[thR,knR]])full.push(add(new T.CylinderGeometry(.098,.085,.34,12),plate,0,-.21,0,th),add(new T.SphereGeometry(.086,12,8),plate,0,0,.02,kn),add(new T.CylinderGeometry(.079,.067,.36,12),plate,0,-.22,0,kn),add(new T.BoxGeometry(.15,.11,.3),plate,0,-.44,.05,kn));
  const h3=piv(0,0,0,head);add(new T.SphereGeometry(.15,20,14),plate,0,.07,0,h3).scale.set(1,1.05,1.08);add(new T.BoxGeometry(.2,.03,.05),slit,0,.09,.145,h3);add(new T.BoxGeometry(.02,.26,.32),trim,0,.16,0,h3);add(new T.CylinderGeometry(.156,.162,.05,20),trim,0,-.03,0,h3);
  for(let k=0;k<3;k++)add(new T.BoxGeometry(.012,.012,.02),slit,(k-1)*.03,.02,.158,h3);
  const h4=piv(0,0,0,head);add(new T.CylinderGeometry(.152,.162,.32,22),plate,0,.06,0,h4);add(new T.SphereGeometry(.152,22,8,0,TAU,0,PI/2),plate,0,.22,0,h4).scale.y=.35;
  for(const s of [-1,1])add(new T.BoxGeometry(.08,.018,.02),slit,s*.05,.1,.158,h4);add(new T.BoxGeometry(.02,.17,.02),trim,0,.03,.163,h4);
  for(const y of [-.09,.2])add(new T.CylinderGeometry(.166,.166,.02,22),trim,0,y,0,h4);
  for(let k=0;k<6;k++)add(new T.SphereGeometry(.008,6,4),slit,.04+(k%3)*.02,-.02-Math.floor(k/3)*.025,.158,h4);
  const crest=piv(0,.26,0,h4);for(let k=0;k<6;k++)add(new T.ConeGeometry(.025,.12+.07*Math.sin(k/5*PI),5),trim,0,.05,-.12+k*.05,crest).rotation.x=-.3;
  const ant=piv(0,.24,0,h4),bark=M('#5a3c22',{map:barkTex});for(const s of [-1,1]){add(new T.CylinderGeometry(.012,.02,.32,6),bark,s*.1,.1,0,ant).rotation.z=-s*.6;add(new T.CylinderGeometry(.008,.012,.16,5),bark,s*.2,.22,.03,ant).rotation.z=-s*.2;add(new T.SphereGeometry(.03,6,4),M('#5f8a2a',{emissive:col('#2a5a0a')}),s*.22,.31,.03,ant)}
  const AR={plate,trim,paul,full,h3,h4,crest,ant,emb};
  return{g,hips,spine,head,thL,thR,knL,knR,shL,shR,elL,elR,wrL,wrR,bow,axe,axeHead,sword,swordMat,hammer,shield,shFace,shRim,shBoss,cape,capeM,collar,helmet,helmMat,hair,torso,skirt,face,AR,hipH:.95};
}
const V=makeViking();
let torchOn=false,torchT=0;const torchG=new T.Group();{torchG.position.set(0,-.12,.05);torchG.rotation.x=-.4;V.wrL.add(torchG);const st=new T.Mesh(new T.CylinderGeometry(.03,.04,.55,7),M('#ffffff',{map:barkTex}));st.position.y=.12;torchG.add(st);
  const wr=new T.Mesh(new T.CylinderGeometry(.05,.045,.1,8),M('#5a4020',{map:clothTex}));wr.position.y=.38;torchG.add(wr);
  const fm=new T.MeshBasicMaterial({color:col('#ffb040'),transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false});torchG.userData.fl=[];for(const[x,h,r]of [[0,.26,.07],[.03,.18,.05],[-.03,.2,.05]]){const f=new T.Mesh(new T.ConeGeometry(r,h,7),fm);f.position.set(x,.43+h/2,0);torchG.add(f);torchG.userData.fl.push(f)}
  const L=new T.PointLight(col('#ffa050'),0,20,1.3);L.position.y=.6;torchG.add(L);torchG.userData.L=L;torchG.visible=false}
function toggleTorch(){if(P.dead)return;if(torchOn){torchOn=false;snd(200,.1,'triangle',.04);syncTorch();return}
  if(torchT<=0){if(inv.soihtu<=0){toast('Sinulla ei ole soihtua — valmista se (Tab): 2 puuta ja 1 pihka');return}inv.soihtu--;torchT=240;refreshTools()}torchOn=true;snd(300,.3,'sawtooth',.05,.3);tip('torch');syncTorch()}
function syncTorch(){torchG.visible=torchOn;V.shield.visible=tiers.shield>0&&!torchOn}
function updTorch(dt){if(!torchOn)return;torchT-=dt;const u=torchG.userData;u.L.intensity=2.4+Math.sin(t0*11)*.35+Math.sin(t0*17)*.2;u.fl.forEach((f,i)=>f.scale.y=.8+Math.sin(t0*(12+i*3)+i)*.25);
  if(torchT<=0){torchOn=false;syncTorch();toast(inv.soihtu>0?'Soihtu paloi loppuun. Paina 5 sytyttääksesi uuden.':'Soihtu paloi loppuun.')}}scene.add(V.g);

/* poses */
const PK=['shRx','shRz','elR','wrR','shLx','shLz','elL','wrL','spX','spY','hipY','drop','thLx','thRx','knL','knR','thLz','thRz'];
const pose=o=>{const p={};for(const k of PK)p[k]=o[k]||0;return p};
const mixP=(a,b,t,o={})=>{for(const k of PK)o[k]=a[k]+(b[k]-a[k])*t;return o};
const REST=pose({shRx:-.12,shRz:-.1,elR:-.38,wrR:.05,shLx:.05,shLz:.1,elL:-.2,thLz:.03,thRz:-.03,knL:.05,knR:.05});
const stance={thLx:-.28,thRx:.22,knL:.3,knR:.2,thLz:.1,thRz:-.1};
const CHOP=[[0,REST],
  [.42,pose({shRx:-2.7,shRz:-.25,elR:-.7,wrR:-.5,shLx:-2.5,shLz:-.55,elL:-.8,spX:-.12,spY:-.55,hipY:-.2,drop:.03,...stance}),'io'],
  [.58,pose({shRx:-1.35,shRz:.38,elR:-.1,wrR:1.45,shLx:-1.25,shLz:-.38,elL:-.25,spX:.22,spY:.3,hipY:.15,drop:.08,...stance,knL:.38,knR:.28}),'in'],
  [.74,pose({shRx:-1.0,shRz:.5,elR:-.18,wrR:1.4,shLx:-.9,shLz:-.45,elL:-.3,spX:.26,spY:.42,hipY:.2,drop:.08,...stance,knL:.38,knR:.28}),'out'],
  [1,REST,'io']];
const MINE=[[0,REST],
  [.42,pose({shRx:-3.0,shRz:.2,elR:-.5,wrR:-.45,shLx:-2.9,shLz:-.2,elL:-.6,spX:-.22,spY:-.08,thLx:-.2,thRx:.15,knL:.12,knR:.1,thLz:.08,thRz:-.08}),'io'],
  [.58,pose({shRx:-.85,shRz:.38,elR:-.05,wrR:1.35,shLx:-.8,shLz:-.38,elL:-.15,spX:.55,drop:.18,thLx:-.5,thRx:-.12,knL:.7,knR:.55,thLz:.1,thRz:-.1}),'in'],
  [.74,pose({shRx:-.75,shRz:.4,elR:-.1,wrR:1.3,shLx:-.7,shLz:-.4,elL:-.2,spX:.5,drop:.17,thLx:-.5,thRx:-.12,knL:.7,knR:.55,thLz:.1,thRz:-.1}),'out'],
  [1,REST,'io']];
const SLASH=[[0,REST],
  [.4,pose({...REST,shRx:-1.9,shRz:-.9,elR:-.7,wrR:.6,spY:-.6,hipY:-.2,...stance}),'io'],
  [.55,pose({...REST,shRx:-1.35,shRz:.75,elR:-.08,wrR:1.4,spY:.55,hipY:.2,spX:.12,...stance}),'in'],
  [.7,pose({...REST,shRx:-1.1,shRz:.9,elR:-.15,wrR:1.3,spY:.6,hipY:.2,spX:.15,...stance}),'out'],[1,REST,'io']];
const PUNCH=[[0,REST],
  [.4,pose({...REST,shRx:-.7,shRz:.1,elR:-1.9,shLx:-.6,elL:-1.6,shLz:-.1,spY:-.25,thLx:-.2,thRx:.15,knL:.2}),'io'],
  [.58,pose({...REST,shRx:-1.6,shRz:.25,elR:-.05,shLx:-.6,elL:-1.6,spY:.35,spX:.12,thLx:-.25,thRx:.2,knL:.25}),'in'],[1,REST,'io']];
const TAP=[[0,REST],[.35,pose({...REST,shRx:-2.3,elR:-1.0,wrR:.35,spX:-.05,spY:-.15}),'io'],[.55,pose({...REST,shRx:-1.0,elR:-.25,wrR:.7,spX:.12,spY:.08}),'in'],[1,REST,'io']];
const ease=(e,u)=>e==='in'?u*u*u:e==='out'?1-(1-u)*(1-u):u*u*(3-2*u);
function sampleKeys(keys,t,o){for(let k=1;k<keys.length;k++)if(t<=keys[k][0]){const a=keys[k-1],b=keys[k];return mixP(a[1],b[1],ease(b[2],(t-a[0])/(b[0]-a[0])),o)}const l=keys[keys.length-1][1];return mixP(l,l,0,o)}
function applyPoseTo(r,p){
  r.shR.rotation.set(p.shRx,0,p.shRz);r.elR.rotation.x=p.elR;if(r.wrR)r.wrR.rotation.x=p.wrR;
  r.shL.rotation.set(p.shLx,0,p.shLz);r.elL.rotation.x=p.elL;if(r.wrL)r.wrL.rotation.x=p.wrL;
  r.spine.rotation.set(p.spX+(r.hunch||0),p.spY,0);r.hips.rotation.y=p.hipY;r.hips.position.y=r.hipH-p.drop*r.hipH/.95;
  r.thL.rotation.set(p.thLx,0,p.thLz);r.thR.rotation.set(p.thRx,0,p.thRz);r.knL.rotation.x=p.knL;r.knR.rotation.x=p.knR;
}
function walkPose(o,base,ph,amp,run,t,ground){
  const s=Math.sin(ph),c=Math.cos(ph);Object.assign(o,base);
  if(amp>0){o.thLx=-s*.62*amp;o.thRx=s*.62*amp;o.knL=.06+(c>0?c*1.15:0)*amp;o.knR=.06+(c<0?-c*1.15:0)*amp;
    o.shLx=base.shLx+s*.5*amp;o.elL=base.elL-Math.max(0,-s)*.45*amp;o.shRx=base.shRx-s*.35*amp;o.elR=base.elR-Math.max(0,s)*.25*amp;
    o.spX=base.spX+(run?.2:.06);o.spY=s*.1*amp;o.hipY=-s*.13*amp;o.drop=Math.abs(s)*.055*amp;}
  else{o.spX=base.spX+Math.sin(t*1.5)*.015;o.shLz=base.shLz+Math.sin(t*1.5)*.02;o.shRz=base.shRz-Math.sin(t*1.5)*.02}
  if(!ground){o.thLx=-.55;o.thRx=.25;o.knL=.95;o.knR=.55;o.shLx=-.4;o.shLz=.35}
  return o}
const curP=pose(REST),tgtP=pose(REST),actP=pose(REST);

/* humanoid enemies: trolls and skeletons, with real shoulders, elbows, hips and knees */
function makeHumanoid(kind){
  const yeti=kind==='yeti',giant=kind==='giant',bog=kind==='bog',troll=kind.startsWith('troll')||yeti||giant||bog,boss=kind==='troll_boss',black=kind==='troll_black',jarl=kind==='jarl',darkSk=kind==='skel_dark'||jarl;
  const g=new T.Group(),r={g,kind};
  const eyeC=kind==='bog'?'#9aff3a':kind==='witch'?'#b6ff3a':giant?'#bff4ff':yeti?'#5ad8ff':kind==='golem'?'#9ff0ff':boss?'#ff4a1a':black?'#ff3355':troll?'#ffaa22':kind==='zombie'?'#9cff5a':darkSk?'#c070ff':'#7fe6ff';
  const eye=new T.MeshStandardMaterial({color:col('#ffe0a0'),emissive:col(eyeC),emissiveIntensity:2.5});r.eye=eye;
  if(troll){
    const skin=M(bog?'#6a5a3a':giant?'#8fb6d4':yeti?'#e8eef2':boss?'#6a7380':black?'#2c2f36':'#5f7650',{map:bog?barkTex:furTex,roughness:.9}),dark=M(bog?'#2e3a1a':giant?'#3e5f80':yeti?'#7d8ea0':boss?'#3b434b':black?'#17181c':'#33412c',{roughness:.9}),moss=M('#4b6a2a',{map:furTex,roughness:1});r.skin=skin;
    const hipH=.62;r.hipH=hipH;r.hunch=.32;
    const hips=piv(0,hipH,0,g);r.hips=hips;addTo(hips,new T.SphereGeometry(.34,12,8),dark,0,.02,0).scale.set(1.15,.7,.95);
    const leg=s=>{const th=piv(s*.22,0,0,hips);addTo(th,new T.CylinderGeometry(.15,.12,.34,9),skin,0,-.16,0);const kn=piv(0,-.32,0,th);addTo(kn,new T.SphereGeometry(.12,8,6),skin,0,0,0);
      addTo(kn,new T.CylinderGeometry(.12,.1,.28,9),skin,0,-.14,0);addTo(kn,new T.BoxGeometry(.24,.1,.36),dark,0,-.28,.07);return[th,kn]};
    [r.thL,r.knL]=leg(1);[r.thR,r.knR]=leg(-1);
    const spine=piv(0,.08,0,hips);r.spine=spine;
    addTo(spine,new T.SphereGeometry(.5,16,12),skin,0,.28,0).scale.set(1,.95,.85);
    addTo(spine,new T.SphereGeometry(.38,12,8),dark,0,.18,.16).scale.set(1,.8,.8);
    addTo(spine,new T.SphereGeometry(.44,14,10),skin,0,.58,-.02).scale.set(1.25,.8,.9);
    const head=piv(0,.82,.22,spine);r.head=head;
    addTo(head,new T.SphereGeometry(.3,14,10),skin,0,0,.02).scale.set(1,.92,1);
    addTo(head,new T.BoxGeometry(.42,.08,.16),skin,0,.1,.2);
    addTo(head,new T.ConeGeometry(.08,.3,6),skin,0,-.02,.33).rotation.x=PI/2.3;
    addTo(head,new T.BoxGeometry(.3,.1,.16),dark,0,-.17,.18);
    for(const s of [-1,1]){addTo(head,new T.SphereGeometry(.045,8,6),eye,s*.11,.05,.27);const ear=addTo(head,new T.ConeGeometry(.07,.32,5),skin,s*.32,.08,-.02);ear.rotation.z=-s*1.2;
      addTo(head,new T.ConeGeometry(.03,.12,5),M('#e8dcc0'),s*.1,-.18,.26).rotation.x=PI;
      if(black||boss||yeti){const hn=addTo(head,new T.ConeGeometry(.07,.45,7),M(boss?'#8a7f70':yeti?'#3a3a40':'#1a1416',{roughness:.5}),s*.2,.3,-.05);hn.rotation.set(-.4,0,-s*.5)}}
    if(giant){const icem=M('#d8f4ff',{emissive:col('#3a9aff'),emissiveIntensity:.6,roughness:.1});for(let k=0;k<7;k++){const a=k/7*PI-PI/2;addTo(head,new T.ConeGeometry(.05,.35+hash(k,2)*.25,5),icem,Math.sin(a)*.26,.3,-.05+Math.cos(a)*.1)}for(let k=0;k<6;k++)addTo(head,new T.ConeGeometry(.035,.3,5),icem,(k-2.5)*.07,-.32,.2).rotation.x=PI}
    const arm=s=>{addTo(spine,new T.SphereGeometry(.2,12,8),skin,s*.5,.62,0);const sh=piv(s*.5,.6,0,spine);addTo(sh,new T.CylinderGeometry(.13,.11,.5,9),skin,0,-.25,0);
      const el=piv(0,-.5,0,sh);addTo(el,new T.SphereGeometry(.11,8,6),skin,0,0,0);addTo(el,new T.CylinderGeometry(.1,.13,.46,9),skin,0,-.23,0);
      const wr=piv(0,-.48,0,el);addTo(wr,new T.SphereGeometry(.16,9,7),dark,0,-.04,.02);return[sh,el,wr]};
    [r.shL,r.elL,r.wrL]=arm(1);[r.shR,r.elR,r.wrR]=arm(-1);
    if(boss||bog)for(const p of [[.45,.8,-.15],[-.45,.82,-.1],[0,.75,-.35],[.2,.5,-.4]])addTo(spine,new T.SphereGeometry(.2,7,5),moss,p[0],p[1],p[2]);
    if(bog){const br=M('#4a3a22',{map:barkTex});for(const s of [-1,1]){const b1=addTo(head,new T.CylinderGeometry(.03,.06,.7,6),br,s*.2,.45,-.05);b1.rotation.z=-s*.5;const b2=addTo(head,new T.CylinderGeometry(.02,.035,.4,5),br,s*.42,.75,0);b2.rotation.z=-s*.1;addTo(head,new T.SphereGeometry(.09,6,5),M('#4b6a2a',{map:furTex}),s*.45,.95,0)}}
    if(giant){const club=piv(0,-.04,.02,r.wrR);const icem=M('#cfefff',{emissive:col('#3a9aff'),emissiveIntensity:.7,roughness:.1,metalness:.1});addTo(club,new T.CylinderGeometry(.07,.08,.5,8),M('#5a3c22',{map:barkTex}),0,0,.1).rotation.x=PI/2;addTo(club,new T.CylinderGeometry(.12,.25,1.2,6),icem,0,0,.9).rotation.x=PI/2;r.club=club}
    if(boss||black||bog){const club=piv(0,-.04,.02,r.wrR);addTo(club,new T.CylinderGeometry(.07,.08,.5,8),M('#5a3c22',{map:barkTex}),0,0,.1).rotation.x=PI/2;
      addTo(club,new T.CylinderGeometry(.12,.22,1.1,8),M('#6e4b2b',{map:barkTex}),0,0,.85).rotation.x=PI/2;
      if(black)for(let k=0;k<5;k++)addTo(club,new T.ConeGeometry(.04,.16,5),M('#3a3a3e',{metalness:.8}),Math.cos(k*1.3)*.2,Math.sin(k*1.3)*.2,.8+k*.08).rotation.set(0,0,k*1.3-PI/2);
      r.club=club}
    r.rest=pose({shRx:-.25,shRz:-.15,elR:-.45,shLx:-.25,shLz:.15,elL:-.45,knL:.12,knR:.12,thLz:.05,thRz:-.05});
  } else if(kind==='golem'){
    const ice=M('#bfe0f0',{map:rockTex,roughness:.15,metalness:.1,emissive:col('#1a4a7a'),emissiveIntensity:.35}),rk=M('#6a7480',{map:rockTex,roughness:.9}),core=new T.MeshStandardMaterial({color:col('#9ff0ff'),emissive:col('#3ac8ff'),emissiveIntensity:2.2});r.skin=ice;
    const hipH=.82;r.hipH=hipH;r.hunch=.15;
    const hips=piv(0,hipH,0,g);r.hips=hips;addTo(hips,new T.BoxGeometry(.5,.28,.36),rk,0,0,0);
    const leg=s=>{const th=piv(s*.17,0,0,hips);addTo(th,new T.BoxGeometry(.22,.42,.22),ice,0,-.2,0);const kn=piv(0,-.4,0,th);addTo(kn,new T.BoxGeometry(.24,.38,.24),ice,0,-.19,0);addTo(kn,new T.BoxGeometry(.3,.12,.38),rk,0,-.42,.04);return[th,kn]};
    [r.thL,r.knL]=leg(1);[r.thR,r.knR]=leg(-1);
    const spine=piv(0,.1,0,hips);r.spine=spine;
    const tb=addTo(spine,new T.BoxGeometry(.72,.58,.46),ice,0,.35,0);tb.rotation.y=.08;addTo(spine,new T.SphereGeometry(.12,10,8),core,0,.36,.22);
    for(const s of [-1,1])addTo(spine,new T.ConeGeometry(.1,.5,5),ice,s*.3,.78,-.05).rotation.z=-s*.25;
    const head=piv(0,.74,.05,spine);r.head=head;addTo(head,new T.BoxGeometry(.3,.28,.3),ice,0,.08,0);
    for(const s of [-1,1])addTo(head,new T.BoxGeometry(.06,.03,.02),eye,s*.07,.1,.16);
    const arm=s=>{addTo(spine,new T.BoxGeometry(.3,.26,.3),rk,s*.46,.58,0);const sh=piv(s*.46,.55,0,spine);addTo(sh,new T.BoxGeometry(.2,.42,.2),ice,0,-.2,0);
      const el=piv(0,-.4,0,sh);addTo(el,new T.BoxGeometry(.24,.44,.24),ice,0,-.21,0);const wr=piv(0,-.44,0,el);addTo(wr,new T.BoxGeometry(.3,.3,.3),rk,0,-.08,0);return[sh,el,wr]};
    [r.shL,r.elL,r.wrL]=arm(1);[r.shR,r.elR,r.wrR]=arm(-1);
    r.rest=pose({shRx:-.2,shRz:-.2,elR:-.3,shLx:-.2,shLz:.2,elL:-.3,knL:.15,knR:.15});
  } else if(kind==='witch'){
    const skin=M('#8a9a6a',{map:furTex,roughness:.8}),robe=M('#2a3a22',{map:clothTex,roughness:1,side:T.DoubleSide}),robe2=M('#1a2416',{map:clothTex,side:T.DoubleSide}),dk=M('#0c0c0c');r.skin=skin;
    const hipH=.92;r.hipH=hipH;r.hunch=.25;
    const hips=piv(0,hipH,0,g);r.hips=hips;addTo(hips,new T.CylinderGeometry(.2,.42,.95,14,1,true),robe2,0,-.45,0);
    const leg=s=>{const th=piv(s*.1,0,0,hips);addTo(th,new T.CylinderGeometry(.06,.05,.44,7),robe2,0,-.22,0);const kn=piv(0,-.44,0,th);addTo(kn,new T.CylinderGeometry(.05,.04,.42,7),skin,0,-.21,0);addTo(kn,new T.BoxGeometry(.09,.05,.24),dk,0,-.45,.06);return[th,kn]};
    [r.thL,r.knL]=leg(1);[r.thR,r.knR]=leg(-1);
    const spine=piv(0,.06,0,hips);r.spine=spine;addTo(spine,new T.CylinderGeometry(.17,.21,.58,12),robe,0,.28,0);
    for(let k=0;k<5;k++)addTo(spine,new T.SphereGeometry(.03,6,4),M('#c0e06a',{emissive:col('#6a9a1a')}),(k-2)*.06,.5,.15);
    const head=piv(0,.66,.06,spine);r.head=head;addTo(head,new T.SphereGeometry(.12,14,10),skin,0,.05,0);addTo(head,new T.ConeGeometry(.03,.14,6),skin,0,.03,.15).rotation.x=PI/2.4;
    for(const s of [-1,1])addTo(head,new T.SphereGeometry(.018,6,4),eye,s*.045,.08,.1);
    addTo(head,new T.SphereGeometry(.14,12,8),M('#c8c8b8',{map:furTex}),0,.06,-.05).scale.set(1,1.2,.9);
    const hood=addTo(head,new T.ConeGeometry(.2,.52,14,1,true),robe,0,.18,-.04);hood.rotation.x=-.25;
    const arm=s=>{const sh=piv(s*.21,.5,0,spine);addTo(sh,new T.CylinderGeometry(.07,.09,.32,8),robe,0,-.15,0);const el=piv(0,-.3,0,sh);addTo(el,new T.CylinderGeometry(.04,.035,.27,7),skin,0,-.13,0);const wr=piv(0,-.28,0,el);addTo(wr,new T.SphereGeometry(.045,6,5),skin,0,-.03,0);return[sh,el,wr]};
    [r.shL,r.elL,r.wrL]=arm(1);[r.shR,r.elR,r.wrR]=arm(-1);
    const st=piv(0,-.04,.01,r.wrR);addTo(st,new T.CylinderGeometry(.022,.028,1.5,7),M('#4a3a22',{map:barkTex}),0,0,.25).rotation.x=PI/2;addTo(st,new T.SphereGeometry(.08,12,8),new T.MeshStandardMaterial({color:col('#c0ff7a'),emissive:col('#6aff2a'),emissiveIntensity:2}),0,0,1.02);
    r.rest=pose({shRx:-.6,shRz:-.1,elR:-.9,wrR:-.6,shLx:-.2,shLz:.15,elL:-.6,knL:.15,knR:.15});
  } else if(kind==='zombie'){
    const skin=M('#6f8a5a',{map:furTex,roughness:.8}),cloth=M('#3a3328',{map:clothTex,roughness:1}),dk=M('#1a1612');r.skin=skin;
    const hipH=.92;r.hipH=hipH;r.hunch=.3;
    const hips=piv(0,hipH,0,g);r.hips=hips;addTo(hips,new T.BoxGeometry(.34,.16,.2),cloth,0,0,0);
    const leg=s=>{const th=piv(s*.11,0,0,hips);addTo(th,new T.CylinderGeometry(.075,.065,.44,7),cloth,0,-.22,0);const kn=piv(0,-.44,0,th);addTo(kn,new T.SphereGeometry(.06,7,5),skin,0,0,0);
      addTo(kn,new T.CylinderGeometry(.055,.045,.42,7),skin,0,-.21,0);addTo(kn,new T.BoxGeometry(.1,.06,.22),dk,0,-.45,.05);return[th,kn]};
    [r.thL,r.knL]=leg(1);[r.thR,r.knR]=leg(-1);
    const spine=piv(0,.06,0,hips);r.spine=spine;
    addTo(spine,new T.CylinderGeometry(.21,.17,.56,9),cloth,0,.28,0);
    addTo(spine,new T.SphereGeometry(.1,8,6),skin,.08,.36,.14).scale.set(1,1.2,.5);
    for(let k=0;k<3;k++){const rb=addTo(spine,new T.TorusGeometry(.13,.012,4,10,PI),M('#d8d0b8'),-.06,.3+k*.06,.15);rb.rotation.y=PI/2}
    const head=piv(0,.66,.06,spine);r.head=head;
    addTo(head,new T.SphereGeometry(.125,14,10),skin,0,.06,0).scale.set(.95,1.05,1);
    const jw=addTo(head,new T.BoxGeometry(.12,.05,.1),skin,0,-.05,.05);jw.rotation.x=.35;
    for(const s of [-1,1]){addTo(head,new T.SphereGeometry(.03,7,5),dk,s*.045,.08,.1);addTo(head,new T.SphereGeometry(.016,6,4),eye,s*.045,.08,.115)}
    addTo(head,new T.SphereGeometry(.13,10,6,0,TAU,0,PI/2.5),M('#2a241c',{map:furTex}),0,.1,-.02);
    const arm=s=>{addTo(spine,new T.SphereGeometry(.07,7,5),cloth,s*.24,.52,0);const sh=piv(s*.24,.5,0,spine);addTo(sh,new T.CylinderGeometry(.055,.05,.3,7),skin,0,-.15,0);
      const el=piv(0,-.3,0,sh);addTo(el,new T.SphereGeometry(.05,6,5),skin,0,0,0);addTo(el,new T.CylinderGeometry(.048,.04,.27,7),skin,0,-.13,0);
      const wr=piv(0,-.28,0,el);addTo(wr,new T.SphereGeometry(.05,6,5),skin,0,-.03,0);return[sh,el,wr]};
    [r.shL,r.elL,r.wrL]=arm(1);[r.shR,r.elR,r.wrR]=arm(-1);
    r.rest=pose({shRx:-1.3,shRz:.1,elR:-.2,shLx:-1.45,shLz:-.1,elL:-.35,knL:.22,knR:.15,spY:.1});
  } else {
    const bone=M(darkSk?'#6f6a80':'#d8d0b8',{map:rockTex,roughness:.7}),dk=M('#1a1612'),rust=M(darkSk?'#2a2633':'#7a4a2a',{metalness:.6,roughness:.6});r.skin=bone;
    const hipH=.95;r.hipH=hipH;r.hunch=jarl?.05:.12;
    const hips=piv(0,hipH,0,g);r.hips=hips;addTo(hips,new T.BoxGeometry(.3,.1,.16),bone,0,0,0);
    const leg=s=>{const th=piv(s*.11,0,0,hips);addTo(th,new T.CylinderGeometry(.035,.03,.44,6),bone,0,-.22,0);const kn=piv(0,-.44,0,th);addTo(kn,new T.SphereGeometry(.05,7,5),bone,0,0,0);
      addTo(kn,new T.CylinderGeometry(.03,.025,.42,6),bone,0,-.21,0);addTo(kn,new T.BoxGeometry(.09,.05,.2),bone,0,-.45,.05);return[th,kn]};
    [r.thL,r.knL]=leg(1);[r.thR,r.knR]=leg(-1);
    const spine=piv(0,.06,0,hips);r.spine=spine;
    addTo(spine,new T.CylinderGeometry(.03,.03,.56,6),bone,0,.28,-.04);
    for(let k=0;k<4;k++){const rb=addTo(spine,new T.TorusGeometry(.17-k*.012,.018,5,14),bone,0,.22+k*.09,0);rb.rotation.x=PI/2;rb.scale.set(1,.75,1)}
    addTo(spine,new T.BoxGeometry(.48,.04,.06),bone,0,.56,-.02);
    if(jarl){const pl=addTo(spine,new T.SphereGeometry(.24,12,8,0,TAU,0,PI/1.6),M('#2a2238',{metalness:.85,roughness:.35}),0,.38,0);pl.scale.set(1.1,1.1,.75);
      const cp=addTo(spine,new T.PlaneGeometry(.75,1.4,1,4),M('#3a1450',{side:T.DoubleSide,map:furTex}),0,-.1,-.2);cp.rotation.x=.12}
    const head=piv(0,.66,0,spine);r.head=head;
    addTo(head,new T.SphereGeometry(.13,14,10),bone,0,.06,0).scale.set(.9,1,1.05);addTo(head,new T.BoxGeometry(.13,.05,.1),bone,0,-.04,.06);
    for(const s of [-1,1]){addTo(head,new T.SphereGeometry(.035,7,5),dk,s*.045,.07,.1);addTo(head,new T.SphereGeometry(.018,6,4),eye,s*.045,.07,.115)}
    if(jarl){const cr=addTo(head,new T.TorusGeometry(.13,.02,6,18),M('#e3b04a',{metalness:.9,roughness:.3,emissive:col('#4a2a00')}),0,.15,0);cr.rotation.x=PI/2;
      for(let k=0;k<6;k++){const a=k/6*TAU;addTo(head,new T.ConeGeometry(.025,.12,5),M('#e3b04a',{metalness:.9,roughness:.3}),Math.cos(a)*.13,.22,Math.sin(a)*.13)}}
    else{addTo(head,new T.SphereGeometry(.145,14,8,0,TAU,0,PI/2),rust,0,.08,0);if(darkSk)for(const s of [-1,1]){const hn=addTo(head,new T.ConeGeometry(.03,.2,6),M('#14101a'),s*.13,.2,0);hn.rotation.z=-s*.6}}
    const arm=s=>{addTo(spine,new T.SphereGeometry(.055,7,5),bone,s*.22,.55,0);const sh=piv(s*.22,.54,0,spine);addTo(sh,new T.CylinderGeometry(.028,.025,.3,6),bone,0,-.15,0);
      const el=piv(0,-.3,0,sh);addTo(el,new T.SphereGeometry(.04,6,5),bone,0,0,0);addTo(el,new T.CylinderGeometry(.025,.022,.27,6),bone,0,-.13,0);
      const wr=piv(0,-.28,0,el);addTo(wr,new T.BoxGeometry(.05,.08,.05),bone,0,-.03,0);return[sh,el,wr]};
    [r.shL,r.elL,r.wrL]=arm(1);[r.shR,r.elR,r.wrR]=arm(-1);
    const bladeM=jarl?M('#3a2f4a',{metalness:.9,roughness:.25,emissive:col('#7a2cff'),emissiveIntensity:.9}):darkSk?M('#2b2a33',{metalness:.85,roughness:.3,emissive:col('#5a1c99'),emissiveIntensity:.6}):M('#8a6a50',{metalness:.6,roughness:.7});
    r.sword=makeSword(r.wrR,jarl?2.1:1,bladeM,dk,rust);
    if(!jarl)makeRoundShield(r.wrL,M(darkSk?'#1d1a24':'#5a4632',{map:plankTex}),rust,rust);
    r.rest=pose({shRx:-.15,shRz:-.12,elR:-.4,wrR:.3,shLx:-.2,shLz:.12,elL:-.6,knL:.1,knR:.1});
  }
  r.hips.position.y=r.hipH;
  return r;
}
function makeWolf(dark){
  const lv=dark==='lava',g=new T.Group(),fur=lv?M('#2a1c16',{map:furTex,roughness:1,emissive:col('#ff4a00'),emissiveMap:veinTex,emissiveIntensity:1.5}):M(dark?'#1f2028':'#7d776c',{map:furTex,roughness:1}),belly=M(lv?'#140c0a':dark?'#121318':'#b8ae9c',{map:furTex,roughness:1}),
    eye=new T.MeshStandardMaterial({color:col('#ffe0a0'),emissive:col(lv?'#ff6a00':dark?'#b46cff':'#ffcf5a'),emissiveIntensity:2.8});
  const body=piv(0,.74,0,g);
  addTo(body,new T.SphereGeometry(.34,14,10),fur,0,0,0).scale.set(.85,.85,1.8);
  addTo(body,new T.SphereGeometry(.33,12,9),belly,0,-.04,.38).scale.set(.9,1,1);
  addTo(body,new T.SphereGeometry(.3,12,9),fur,0,.02,-.42).scale.set(.95,.95,1);
  if(dark)for(let k=0;k<5;k++)addTo(body,new T.ConeGeometry(.05,lv?.3:.22,5),lv?M('#1a0a04',{emissive:col('#ff5a00'),emissiveIntensity:1.2}):M('#0c0c10'),0,.3,.3-k*.17).rotation.x=-.4;
  const neck=piv(0,.12,.55,body);addTo(neck,new T.CylinderGeometry(.16,.2,.32,9),fur,0,.08,.08).rotation.x=1.0;
  const head=piv(0,.2,.22,neck);addTo(head,new T.SphereGeometry(.17,12,9),fur,0,0,0).scale.set(1,.9,1.15);
  addTo(head,new T.BoxGeometry(.13,.11,.3),fur,0,-.04,.24);addTo(head,new T.SphereGeometry(.035,6,5),M('#111'),0,-.01,.39);
  const jaw=piv(0,-.09,.08,head);addTo(jaw,new T.BoxGeometry(.11,.04,.28),belly,0,-.01,.13);
  for(const s of [-1,1]){addTo(head,new T.ConeGeometry(.055,.16,4),fur,s*.09,.17,-.04).rotation.z=-s*.2;addTo(head,new T.SphereGeometry(.025,6,4),eye,s*.07,.05,.15)}
  const legs=[];for(const[x,z]of [[.15,.38],[-.15,.38],[.15,-.4],[-.15,-.4]]){const u=piv(x,-.06,z,body);addTo(u,new T.CylinderGeometry(.075,.055,.34,7),fur,0,-.17,0);
    const k=piv(0,-.33,0,u);addTo(k,new T.CylinderGeometry(.05,.04,.33,7),fur,0,-.16,0);addTo(k,new T.SphereGeometry(.055,6,5),belly,0,-.34,.03);legs.push({u,k})}
  const tail=piv(0,.1,-.72,body);addTo(tail,new T.CylinderGeometry(.07,.03,.55,7),fur,0,-.22,0);tail.rotation.x=.9;
  g.scale.setScalar(lv?1.45:dark?1.3:1);
  return{g,body,neck,head,jaw,legs,tail,skin:fur,eye,quad:true};
}

function makeSpider(){
  const g=new T.Group(),sk=M('#1c1a22',{map:furTex,roughness:.9}),mark=M('#5a1c7a',{emissive:col('#7a2cff'),emissiveIntensity:.8}),
    eye=new T.MeshStandardMaterial({color:col('#ffd0d0'),emissive:col('#ff3355'),emissiveIntensity:2.5});
  const body=piv(0,.4,0,g);
  addTo(body,new T.SphereGeometry(.42,14,10),sk,0,.12,-.55).scale.set(1,.85,1.2);
  addTo(body,new T.SphereGeometry(.13,8,6),mark,0,.46,-.6).scale.set(1,.4,1.4);
  addTo(body,new T.SphereGeometry(.3,12,9),sk,0,0,.05).scale.set(1,.7,1.1);
  const head=piv(0,0,.35,body);addTo(head,new T.SphereGeometry(.19,10,8),sk,0,0,0);
  for(const[x,y]of [[-.07,.08],[.07,.08],[-.12,.04],[.12,.04],[-.04,.13],[.04,.13]])addTo(head,new T.SphereGeometry(.028,6,4),eye,x,y,.16);
  const jaw=piv(0,-.06,.14,head);for(const s of [-1,1]){const f=addTo(jaw,new T.ConeGeometry(.03,.16,5),M('#3a3238'),s*.06,-.07,.02);f.rotation.x=PI}
  const legs=[];for(const s of [-1,1])for(let i=0;i<4;i++){const u=piv(s*.2,0,.18-i*.12,body);u.rotation.order='YZX';const a=s*(i-1.5)*-.42;
    addTo(u,new T.CylinderGeometry(.045,.04,.55,6),sk,s*.27,0,0).rotation.z=PI/2;const k=piv(s*.55,0,0,u);addTo(k,new T.SphereGeometry(.05,6,5),sk,0,0,0);
    addTo(k,new T.CylinderGeometry(.035,.015,.78,6),sk,s*.38,0,0).rotation.z=PI/2;k.rotation.z=-s*1.5;u.rotation.y=a;u.rotation.z=s*.5;legs.push({u,k,a,s,i})}
  g.scale.setScalar(1.25);
  return{g,body,head,jaw,legs,skin:sk,eye,spider:true};
}

function makeSlime(small){const g=new T.Group(),mat=new T.MeshStandardMaterial({color:col('#5aa03a'),roughness:.08,metalness:.05,transparent:true,opacity:.78,emissive:col('#0a2a04')}),eye=new T.MeshStandardMaterial({color:col('#ffffff'),emissive:col('#dfff7a'),emissiveIntensity:2});
  const body=piv(0,0,0,g);const b=new T.Mesh(new T.SphereGeometry(.6,22,16),mat);b.scale.set(1,.8,1);b.position.y=.48;b.castShadow=true;body.add(b);
  const core=new T.Mesh(new T.IcosahedronGeometry(.2,1),M('#2a4a1a',{emissive:col('#3a6a1a'),emissiveIntensity:.6}));core.position.y=.45;body.add(core);
  for(const s of [-1,1]){const e2=new T.Mesh(new T.SphereGeometry(.07,8,6),eye);e2.position.set(s*.18,.62,.47);body.add(e2)}
  for(let k=0;k<4;k++){const bub=new T.Mesh(new T.SphereGeometry(.05+.03*(k%2),6,4),mat);bub.position.set(Math.cos(k*1.7)*.3,.3+k*.08,Math.sin(k*1.7)*.3);body.add(bub)}
  g.scale.setScalar(small?.55:1.25);return{g,body,skin:mat,eye,slime:true}}
function makeLizard(){const g=new T.Group(),sk=M('#4a5a2a',{map:rockTex,roughness:.6}),bel=M('#8a8a5a',{map:rockTex,roughness:.7}),eye=new T.MeshStandardMaterial({color:col('#ffe0a0'),emissive:col('#ffb020'),emissiveIntensity:2.2});
  const body=piv(0,.45,0,g);addTo(body,new T.SphereGeometry(.36,16,10),sk,0,0,0).scale.set(1,.55,2.1);addTo(body,new T.SphereGeometry(.3,12,8),bel,0,-.06,.1).scale.set(1,.45,1.8);
  for(let k=0;k<7;k++)addTo(body,new T.ConeGeometry(.04,.12,4),M('#2a3418'),0,.2,.6-k*.2);
  const neck=piv(0,.05,.72,body);addTo(neck,new T.CylinderGeometry(.16,.2,.3,10),sk,0,0,.08).rotation.x=PI/2;
  const head=piv(0,0,.25,neck);addTo(head,new T.BoxGeometry(.28,.15,.5),sk,0,0,.15);addTo(head,new T.BoxGeometry(.22,.08,.25),sk,0,0,.45);
  for(const s of [-1,1])addTo(head,new T.SphereGeometry(.04,8,6),eye,s*.12,.08,.05);
  const jaw=piv(0,-.07,0,head);addTo(jaw,new T.BoxGeometry(.24,.05,.6),bel,0,-.02,.25);for(let k=0;k<6;k++)addTo(jaw,new T.ConeGeometry(.012,.05,4),M('#eeeeee'),(k%2?1:-1)*.09,.04,.1+k*.08);
  const legs=[];for(const[x,z]of [[.3,.45],[-.3,.45],[.3,-.45],[-.3,-.45]]){const u=piv(x,-.05,z,body);addTo(u,new T.CylinderGeometry(.07,.06,.3,7),sk,0,-.15,0);const k=piv(0,-.3,0,u);addTo(k,new T.CylinderGeometry(.06,.05,.22,7),sk,0,-.11,0);addTo(k,new T.BoxGeometry(.14,.04,.18),sk,0,-.24,.05);u.rotation.z=Math.sign(x)*.6;legs.push({u,k})}
  const tail=piv(0,0,-.75,body);addTo(tail,new T.ConeGeometry(.2,1.8,10),sk,0,-.9,0);tail.rotation.x=1.45;
  g.scale.setScalar(1.3);return{g,body,neck,head,jaw,legs,tail,skin:sk,eye,quad:true,bodyY:.45,tailX:1.45}}
function makeDragon(){const g=new T.Group(),sc=M('#a8d4ec',{map:rockTex,roughness:.35,metalness:.25,emissive:col('#0e2a4a'),emissiveIntensity:.5}),bel=M('#e6f4fb',{map:rockTex,roughness:.5}),
    ice=new T.MeshStandardMaterial({color:col('#bff0ff'),emissive:col('#3ac8ff'),emissiveIntensity:1.3,roughness:.1,transparent:true,opacity:.92}),
    eye=new T.MeshStandardMaterial({color:col('#e8ffff'),emissive:col('#5ff6ff'),emissiveIntensity:3}),wm=M('#86bcdc',{side:T.DoubleSide,roughness:.5,transparent:true,opacity:.86,emissive:col('#0a2a4a'),emissiveIntensity:.5}),bone=M('#e2f2fa',{roughness:.4});
  const body=piv(0,.74,0,g);
  addTo(body,new T.SphereGeometry(.36,16,12),sc,0,.02,0).scale.set(.95,.9,1.9);addTo(body,new T.SphereGeometry(.32,14,10),bel,0,-.1,.15).scale.set(.85,.7,1.6);addTo(body,new T.SphereGeometry(.3,14,10),sc,0,.05,.45).scale.set(1,.95,1);
  for(let k=0;k<9;k++)addTo(body,new T.ConeGeometry(.05-k*.003,.28-k*.014,5),ice,0,.33-k*.012,.55-k*.14).rotation.x=-.35;
  const neck=piv(0,.14,.6,body);for(let k=0;k<4;k++){addTo(neck,new T.SphereGeometry(.15-k*.012,12,9),sc,0,.09+k*.11,.08+k*.1).scale.set(1,1,1.25);addTo(neck,new T.ConeGeometry(.03,.14,4),ice,0,.21+k*.11,.03+k*.1).rotation.x=-.5}
  const head=piv(0,.52,.42,neck);addTo(head,new T.SphereGeometry(.16,14,10),sc,0,0,0).scale.set(1,.85,1.2);addTo(head,new T.BoxGeometry(.18,.11,.36),sc,0,-.03,.26);addTo(head,new T.ConeGeometry(.08,.14,6),sc,0,-.02,.48).rotation.x=PI/2;
  for(const s of [-1,1]){const h1=addTo(head,new T.ConeGeometry(.04,.44,7),bone,s*.09,.13,-.18);h1.rotation.set(-1.0,0,-s*.25);const h2=addTo(head,new T.ConeGeometry(.025,.26,6),bone,s*.14,.03,-.12);h2.rotation.set(-1.2,0,-s*.7);
    addTo(head,new T.SphereGeometry(.03,8,6),eye,s*.085,.06,.13);addTo(head,new T.ConeGeometry(.025,.12,4),ice,s*.14,-.03,0).rotation.z=-s*1.2}
  const jaw=piv(0,-.08,.1,head);addTo(jaw,new T.BoxGeometry(.15,.05,.36),bel,0,-.02,.16);for(let k=0;k<5;k++)for(const s of [-1,1])addTo(jaw,new T.ConeGeometry(.012,.06,4),bone,s*.06,.04,.04+k*.06);
  const wrR=piv(0,-.02,.5,head);
  const legs=[];for(const[x,z]of [[.2,.4],[-.2,.4],[.2,-.42],[-.2,-.42]]){const u=piv(x,-.06,z,body);addTo(u,new T.CylinderGeometry(.1,.075,.36,8),sc,0,-.17,0);const k=piv(0,-.33,0,u);addTo(k,new T.CylinderGeometry(.07,.055,.33,8),sc,0,-.16,0);addTo(k,new T.SphereGeometry(.08,8,6),sc,0,-.34,.04).scale.set(1,.5,1.3);for(const c of [-1,0,1])addTo(k,new T.ConeGeometry(.018,.09,4),bone,c*.04,-.36,.13).rotation.x=PI/2;legs.push({u,k})}
  const tail=piv(0,.06,-.75,body);for(let k=0;k<6;k++){addTo(tail,new T.SphereGeometry(.14-k*.02,10,8),sc,0,-.12-k*.2,0).scale.set(1,1.6,1);addTo(tail,new T.ConeGeometry(.03,.15,4),ice,0,-.12-k*.2,-.12+k*.012).rotation.x=-PI/2}
  addTo(tail,new T.ConeGeometry(.12,.32,4),ice,0,-1.38,0).rotation.x=PI;
  const sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(.5,-.35);sh.lineTo(1.3,-.5);sh.lineTo(2.0,-.2);sh.lineTo(1.6,.05);sh.lineTo(1.75,.35);sh.lineTo(1.25,.25);sh.lineTo(1.2,.6);sh.lineTo(.8,.35);sh.lineTo(.55,.7);sh.lineTo(.3,.3);sh.lineTo(0,.35);
  const wg=new T.ShapeGeometry(sh);wg.rotateX(-PI/2);const wings=[];
  for(const s of [-1,1]){const w=piv(s*.2,.28,.3,body);const mm=new T.Mesh(wg,wm);mm.scale.x=s;mm.castShadow=true;w.add(mm);
    for(const[ax,az]of [[2.0,.2],[1.75,-.35],[1.2,-.6],[.55,-.7]]){const l=Math.hypot(ax,az),b=new T.Mesh(new T.CylinderGeometry(.022,.012,l,5),bone);b.position.set(s*ax/2,0,az/2);b.rotation.set(0,Math.atan2(s*ax,az),0);b.rotateX(PI/2);w.add(b)}wings.push({w,s})}
  g.scale.setScalar(4.6);return{g,body,neck,head,jaw,legs,tail,wings,wrR,skin:sc,eye,quad:true,bodyY:.74,tailX:1.4}}
function makeSpiderX(o){
  const g=new T.Group(),sk=M(o.sk||'#1c1a22',{map:o.tex||furTex,roughness:.9,emissive:col(o.skE||'#000000'),emissiveMap:o.skE?veinTex:null,emissiveIntensity:o.skE?1.2:0}),mark=M(o.mk||'#5a1c7a',{emissive:col(o.mkE||'#7a2cff'),emissiveIntensity:.9}),
    eye=new T.MeshStandardMaterial({color:col('#ffd0d0'),emissive:col(o.eye||'#ff3355'),emissiveIntensity:2.8});
  const body=piv(0,.4,0,g);
  addTo(body,new T.SphereGeometry(.42,14,10),sk,0,.12,-.55).scale.set(1,.85,1.2);addTo(body,new T.SphereGeometry(.13,8,6),mark,0,.46,-.6).scale.set(1,.4,1.4);addTo(body,new T.SphereGeometry(.3,12,9),sk,0,0,.05).scale.set(1,.7,1.1);
  const head=piv(0,0,.35,body);addTo(head,new T.SphereGeometry(.19,10,8),sk,0,0,0);
  for(const[x,y]of [[-.07,.08],[.07,.08],[-.12,.04],[.12,.04],[-.04,.13],[.04,.13]])addTo(head,new T.SphereGeometry(.028,6,4),eye,x,y,.16);
  const jaw=piv(0,-.06,.14,head);for(const s of [-1,1]){const f=addTo(jaw,new T.ConeGeometry(.03,.16,5),M('#3a3238'),s*.06,-.07,.02);f.rotation.x=PI}
  const legs=[];for(const s of [-1,1])for(let i=0;i<4;i++){const u=piv(s*.2,0,.18-i*.12,body);u.rotation.order='YZX';const a=s*(i-1.5)*-.42;
    addTo(u,new T.CylinderGeometry(.045,.04,.55,6),sk,s*.27,0,0).rotation.z=PI/2;const k=piv(s*.55,0,0,u);addTo(k,new T.SphereGeometry(.05,6,5),sk,0,0,0);
    addTo(k,new T.CylinderGeometry(.035,.015,.78,6),sk,s*.38,0,0).rotation.z=PI/2;k.rotation.z=-s*1.5;u.rotation.y=a;u.rotation.z=s*.5;legs.push({u,k,a,s,i})}
  if(o.extra)o.extra(body,head,sk,mark);
  g.scale.setScalar(o.scale||1.25);
  return{g,body,head,jaw,legs,skin:sk,eye,spider:true,wrR:head};
}
function makeOldOne(){return makeSpiderX({sk:'#3a3a26',tex:barkTex,mk:'#7aff3a',mkE:'#3aaa0a',eye:'#8aff3a',scale:4.4,extra:(body,head,sk)=>{
  const moss=M('#4f6f22',{map:furTex,roughness:1}),cap=M('#cfe86a',{emissive:col('#6aaa1a'),emissiveIntensity:1.4}),bark=M('#4a3420',{map:barkTex}),stem=M('#e8e2c8');
  addTo(body,new T.SphereGeometry(.5,16,12),moss,0,.26,-.45).scale.set(1.15,.72,1.3);addTo(body,new T.SphereGeometry(.34,12,9),moss,0,.18,.1).scale.set(1.1,.6,1.1);
  for(let k=0;k<7;k++){const a=k*.9,x=Math.cos(a)*.32,z=-.45+Math.sin(a)*.38;addTo(body,new T.CylinderGeometry(.018,.022,.12,6),stem,x,.6,z);addTo(body,new T.SphereGeometry(.06,8,6,0,TAU,0,PI/2),cap,x,.66,z)}
  for(let k=0;k<4;k++){const b=addTo(body,new T.CylinderGeometry(.02,.035,.55,6),bark,(k%2?1:-1)*.18,.62,-.3-k*.12);b.rotation.z=(k%2?-1:1)*.5;b.rotation.x=-.3}
  for(let k=0;k<10;k++){const a=k/10*TAU;addTo(body,new T.CylinderGeometry(.008,.004,.4+(k%3)*.15,4),moss,Math.cos(a)*.5,-.12,-.4+Math.sin(a)*.55)}
  for(const s of [-1,1]){const c=piv(s*.14,-.05,.15,head);c.rotation.y=-s*.35;addTo(c,new T.CylinderGeometry(.04,.05,.3,7),sk,0,0,.15).rotation.x=PI/2;addTo(c,new T.BoxGeometry(.16,.08,.22),sk,0,0,.38);
    const f1=addTo(c,new T.ConeGeometry(.04,.22,5),bark,s*.05,0,.56);f1.rotation.x=PI/2;f1.rotation.z=s*.3;const f2=addTo(c,new T.ConeGeometry(.035,.2,5),bark,-s*.05,0,.54);f2.rotation.x=PI/2;f2.rotation.z=-s*.4}}})}
function makeScorp(){return makeSpiderX({sk:'#201816',skE:'#ff4a00',tex:rockTex,mk:'#ff7a2a',mkE:'#ff4a00',eye:'#ffb020',scale:1.55,extra:(body,head,sk,mark)=>{
  const tl=piv(0,.3,-.9,body);let p=tl;for(let k=0;k<5;k++){const q=piv(0,.12,-.05,p);q.rotation.x=.55;addTo(q,new T.SphereGeometry(.09-k*.008,8,6),sk,0,0,0).scale.set(1,1.2,1);p=q}
  const st=addTo(p,new T.ConeGeometry(.05,.24,6),mark,0,.08,.1);st.rotation.x=1.2;
  for(const s of [-1,1]){const c=piv(s*.16,-.03,.12,head);c.rotation.y=-s*.4;addTo(c,new T.CylinderGeometry(.035,.045,.28,7),sk,0,0,.14).rotation.x=PI/2;addTo(c,new T.SphereGeometry(.1,9,7),sk,0,0,.34).scale.set(1,.7,1.3);
    const f=addTo(c,new T.ConeGeometry(.035,.2,5),sk,s*.05,0,.5);f.rotation.x=PI/2}}})}
function makeFireBird(){const g=new T.Group(),fe=M('#c8401a',{emissive:col('#ff3a00'),emissiveIntensity:.8,roughness:.6}),gold=M('#ffb030',{emissive:col('#ff7a00'),emissiveIntensity:1.4,metalness:.4,roughness:.3}),
    fl=new T.MeshBasicMaterial({color:col('#ffb040'),transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),eye=new T.MeshStandardMaterial({color:col('#ffffe0'),emissive:col('#fff07a'),emissiveIntensity:3});
  const body=piv(0,0,0,g);addTo(body,new T.SphereGeometry(.3,14,10),fe,0,0,0).scale.set(.9,.85,1.5);addTo(body,new T.SphereGeometry(.22,12,9),gold,0,-.08,.18).scale.set(.8,.8,1.2);
  const head=piv(0,.16,.48,body);addTo(head,new T.SphereGeometry(.15,12,9),fe,0,0,0);const bk=addTo(head,new T.ConeGeometry(.06,.24,6),gold,0,-.03,.2);bk.rotation.x=PI/2+.25;
  for(const s of [-1,1])addTo(head,new T.SphereGeometry(.028,8,6),eye,s*.08,.04,.1);
  for(let k=0;k<5;k++){const c=addTo(head,new T.ConeGeometry(.03,.3-k*.03,5),fl,0,.12+k*.01,-.06-k*.06);c.rotation.x=-.9}
  for(let k=0;k<7;k++){const t=addTo(body,new T.PlaneGeometry(.12,1.3+Math.abs(k-3)*-.15),fl,(k-3)*.06,.02,-.95);t.rotation.x=-PI/2+.15;t.rotation.z=(k-3)*.12}
  const sh=new T.Shape();sh.moveTo(0,.18);sh.lineTo(.6,.4);sh.lineTo(1.3,.42);sh.lineTo(1.75,.1);sh.lineTo(1.55,-.02);sh.lineTo(1.6,-.22);sh.lineTo(1.35,-.18);sh.lineTo(1.35,-.4);sh.lineTo(1.05,-.3);sh.lineTo(.95,-.5);sh.lineTo(.7,-.32);sh.lineTo(.5,-.48);sh.lineTo(.3,-.25);sh.lineTo(0,-.2);
  const wg=new T.ShapeGeometry(sh);wg.rotateX(-PI/2);const wings=[];
  for(const s of [-1,1]){const w=piv(s*.2,.05,0,body);const m1=new T.Mesh(wg,fe);m1.scale.x=s;m1.castShadow=true;w.add(m1);const m2=new T.Mesh(wg,fl);m2.scale.set(s*1.08,1,1.1);m2.position.y=.02;w.add(m2);wings.push({w,s})}
  const L=new T.PointLight(col('#ff7a2a'),3,40,1.6);body.add(L);
  g.scale.setScalar(4.5);return{g,body,head,wings,wrR:head,skin:fe,eye,bat:true}}
function makeImp(){const g=new T.Group(),sk=M('#5a1a10',{map:rockTex,emissive:col('#ff3a00'),emissiveMap:veinTex,emissiveIntensity:1.2,roughness:.7}),wm=new T.MeshStandardMaterial({color:col('#3a0a04'),emissive:col('#ff4a00'),emissiveIntensity:.6,side:T.DoubleSide,transparent:true,opacity:.9}),
    eye=new T.MeshStandardMaterial({color:col('#ffffa0'),emissive:col('#ffd000'),emissiveIntensity:3}),hn=M('#1a0a04');
  const body=piv(0,0,0,g);addTo(body,new T.SphereGeometry(.22,10,8),sk,0,0,0).scale.set(1,1.1,1.1);
  const head=piv(0,.24,.12,body);addTo(head,new T.SphereGeometry(.15,10,8),sk,0,0,0);
  for(const s of [-1,1]){const h=addTo(head,new T.ConeGeometry(.035,.2,5),hn,s*.09,.13,-.03);h.rotation.z=-s*.4;h.rotation.x=-.3;addTo(head,new T.SphereGeometry(.03,6,4),eye,s*.06,.03,.12);
    const a=addTo(body,new T.CylinderGeometry(.03,.02,.3,5),sk,s*.22,-.05,.08);a.rotation.z=s*.6;addTo(body,new T.ConeGeometry(.02,.12,4),hn,s*.3,-.18,.12).rotation.x=PI}
  const tl=addTo(body,new T.CylinderGeometry(.025,.008,.6,5),sk,0,-.1,-.35);tl.rotation.x=-1.1;addTo(body,new T.ConeGeometry(.05,.1,3),hn,0,-.25,-.6).rotation.x=-2;
  const sh=new T.Shape();sh.moveTo(0,.12);sh.lineTo(.7,.4);sh.lineTo(1.0,0);sh.lineTo(.72,-.06);sh.lineTo(.55,-.28);sh.lineTo(.35,-.08);sh.lineTo(.18,-.22);sh.lineTo(0,-.12);
  const wg=new T.ShapeGeometry(sh);wg.rotateX(-PI/2);const wings=[];for(const s of [-1,1]){const w=piv(s*.15,.08,-.05,body);const m=new T.Mesh(wg,wm);m.scale.x=s;m.castShadow=true;w.add(m);wings.push({w,s})}
  g.scale.setScalar(1.25);return{g,body,head,wings,wrR:head,skin:sk,eye,bat:true}}
function makeElk(){const m=makeWolf(false);m.skin.color.copy(col('#e8eef4'));m.skin.emissive=col('#2a1050');m.skin.emissiveIntensity=.4;
  const cr=new T.MeshStandardMaterial({color:col('#d8c0ff'),emissive:col('#8a4aff'),emissiveIntensity:1.6,roughness:.1,transparent:true,opacity:.92});
  for(const s of [-1,1]){const a=piv(s*.08,.14,-.02,m.head);a.rotation.z=-s*.5;a.rotation.x=-.4;addTo(a,new T.CylinderGeometry(.02,.03,.45,6),cr,0,.22,0);for(let k=0;k<3;k++){const t=addTo(a,new T.ConeGeometry(.025,.2,5),cr,s*.06,.15+k*.1,.02);t.rotation.z=-s*1.0}}
  for(let k=0;k<6;k++){const q=addTo(m.body,new T.OctahedronGeometry(.07+(k%2)*.03,0),cr,(k%2?.06:-.06),.32,.35-k*.15);q.scale.y=2}
  m.g.scale.setScalar(1.6);return m}
function makeWisp(){const g=new T.Group(),core=new T.MeshStandardMaterial({color:col('#e8fbff'),emissive:col('#6af0ff'),emissiveIntensity:2.6}),shell=new T.MeshBasicMaterial({color:col('#8af0ff'),transparent:true,opacity:.28,blending:T.AdditiveBlending,depthWrite:false}),tm=new T.MeshBasicMaterial({color:col('#a0f8ff'),transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false});
  const body=piv(0,0,0,g);addTo(body,new T.SphereGeometry(.2,14,10),core,0,0,0);addTo(body,new T.SphereGeometry(.42,14,10),shell,0,0,0);const head=piv(0,0,.15,body);
  const wings=[];for(const s of [-1,1]){const w=piv(s*.1,0,-.05,body);for(let k=0;k<3;k++){const t=addTo(w,new T.ConeGeometry(.05,.9,6),tm,s*(.2+k*.12),-.1-k*.08,-.35-k*.1);t.rotation.x=-1.2;t.rotation.z=s*.4}wings.push({w,s})}
  const L=new T.PointLight(col('#6af0ff'),1.2,10,1.6);body.add(L);g.scale.setScalar(1.3);return{g,body,head,wings,wrR:body,skin:core,eye:core,bat:true}}
function makeCrawler(){const g=new T.Group(),sk=M('#cdbfae',{roughness:.55}),dk=M('#140a0a',{roughness:.9}),eye=new T.MeshStandardMaterial({color:col('#000000'),emissive:col('#000000')});
  const body=piv(0,.95,0,g);addTo(body,new T.SphereGeometry(.3,12,9),sk,0,0,.1).scale.set(.85,.7,1.7);for(let k=0;k<6;k++)addTo(body,new T.TorusGeometry(.2,.015,5,14,PI),sk,0,.02,.35-k*.1).rotation.set(0,PI/2,PI/2);
  for(let k=0;k<7;k++)addTo(body,new T.SphereGeometry(.035,6,5),sk,0,.2,.5-k*.13);
  const neck=piv(0,.05,.55,body);addTo(neck,new T.CylinderGeometry(.07,.09,.3,8),sk,0,.06,.1).rotation.x=1.2;
  const head=piv(0,.06,.28,neck);addTo(head,new T.SphereGeometry(.15,12,10),sk,0,0,0).scale.set(.9,1.1,1);for(const s of [-1,1])addTo(head,new T.SphereGeometry(.035,8,6),dk,s*.055,.04,.12);addTo(head,new T.SphereGeometry(.003,4,3),eye,0,0,0);
  const jaw=piv(0,-.06,.06,head);addTo(jaw,new T.SphereGeometry(.07,10,8),dk,0,-.02,.08).scale.set(1,1.6,.5);
  const legs=[];for(const[x,z]of [[.22,.42],[-.22,.42],[.22,-.38],[-.22,-.38]]){const u=piv(x,-.04,z,body);addTo(u,new T.CylinderGeometry(.045,.035,.5,7),sk,0,-.25,0);const k=piv(0,-.48,0,u);addTo(k,new T.CylinderGeometry(.035,.025,.45,7),sk,0,-.22,0);for(const q of [-1,0,1])addTo(k,new T.CylinderGeometry(.01,.006,.16,4),sk,q*.025,-.46,.06).rotation.x=1.3;legs.push({u,k})}
  const tail=piv(0,0,-.6,body);g.scale.setScalar(1.3);return{g,body,neck,head,jaw,legs,tail,skin:sk,eye,quad:true,bodyY:.95,tailX:.5}}
function makeShade(){const g=new T.Group(),cl=M('#050507',{roughness:1,side:T.DoubleSide}),eye=new T.MeshStandardMaterial({color:col('#ffffff'),emissive:col('#ffffff'),emissiveIntensity:3});
  const body=piv(0,0,0,g);addTo(body,new T.ConeGeometry(.42,1.5,12,1,true),cl,0,-.55,0);addTo(body,new T.SphereGeometry(.22,12,9),cl,0,.28,0);
  const head=piv(0,.32,.05,body);addTo(head,new T.SphereGeometry(.2,12,9,0,TAU,0,PI*.62),cl,0,.02,-.02).scale.set(1,1.15,1.1);addTo(head,new T.SphereGeometry(.15,10,8),M('#000000'),0,0,.05);for(const s of [-1,1])addTo(head,new T.SphereGeometry(.018,6,4),eye,s*.05,.02,.17);
  const wings=[];for(const s of [-1,1]){const w=piv(s*.2,.18,0,body);for(let k=0;k<4;k++){const st=addTo(w,new T.PlaneGeometry(.18,.9+k*.15),cl,s*(.2+k*.18),-.35-k*.05,-.05*k);st.rotation.z=s*(.3+k*.12)}wings.push({w,s})}
  for(let k=0;k<6;k++){const t=addTo(body,new T.PlaneGeometry(.12,.7),cl,Math.cos(k)*.3,-1.4,Math.sin(k)*.3);t.rotation.y=k}
  g.scale.setScalar(1.6);return{g,body,head,wings,wrR:head,skin:cl,eye,bat:true}}
function makeEye(){const g=new T.Group(),scl=M('#e8e0d8',{roughness:.35,emissive:col('#3a0000'),emissiveMap:veinTex,emissiveIntensity:1.2}),iris=new T.MeshStandardMaterial({color:col('#ff2a1a'),emissive:col('#ff1a00'),emissiveIntensity:2.6,roughness:.2}),pup=M('#000000',{roughness:.1}),fl=M('#2a0a10',{map:furTex,roughness:.7});
  const body=piv(0,0,0,g);addTo(body,new T.SphereGeometry(.6,24,18),scl,0,0,0);addTo(body,new T.CircleGeometry(.3,24),iris,0,0,.601);addTo(body,new T.CircleGeometry(.14,20),pup,0,0,.603).scale.set(.45,1,1);
  for(const s of [-1,1]){const lid=addTo(body,new T.SphereGeometry(.64,20,12,0,TAU,0,PI*.32),fl,0,0,0);lid.rotation.x=s>0?.9:PI-.9}
  const head=piv(0,0,.6,body);const wings=[];
  for(let i=0;i<8;i++){const a=i/8*TAU,o=piv(Math.cos(a)*.4,Math.sin(a)*.4,-.35,body);o.rotation.z=a-PI/2;const w=piv(0,0,0,o);let p=w;for(let k=0;k<6;k++){const q=piv(0,-.22,0,p);q.rotation.x=.25;addTo(q,new T.CylinderGeometry(.07-k*.01,.08-k*.01,.24,7),fl,0,0,0);p=q}wings.push({w,s:i%2?1:-1})}
  const L=new T.PointLight(col('#ff2a1a'),3,45,1.5);body.add(L);g.scale.setScalar(4);return{g,body,head,wings,wrR:head,skin:scl,eye:iris,bat:true}}
function makeBat(){
  const g=new T.Group(),sk=M('#c8dcea',{map:furTex,roughness:.9}),wm=M('#8fb0c8',{side:T.DoubleSide,roughness:.6}),
    eye=new T.MeshStandardMaterial({color:col('#e0ffff'),emissive:col('#7ff3ff'),emissiveIntensity:2.5});
  const body=piv(0,0,0,g);addTo(body,new T.SphereGeometry(.26,10,8),sk,0,0,0).scale.set(1,.9,1.35);
  const head=piv(0,.08,.34,body);addTo(head,new T.SphereGeometry(.16,10,8),sk,0,0,0);
  for(const s of [-1,1]){addTo(head,new T.ConeGeometry(.06,.22,4),sk,s*.08,.16,-.02).rotation.z=-s*.25;addTo(head,new T.SphereGeometry(.025,6,4),eye,s*.06,.03,.13);addTo(head,new T.ConeGeometry(.012,.07,4),M('#fff'),s*.03,-.09,.12).rotation.x=PI}
  const sh=new T.Shape();sh.moveTo(0,.15);sh.lineTo(1.1,.35);sh.lineTo(1.45,-.1);sh.lineTo(1.05,-.04);sh.lineTo(.8,-.3);sh.lineTo(.5,-.08);sh.lineTo(.25,-.25);sh.lineTo(0,-.15);
  const wg=new T.ShapeGeometry(sh);wg.rotateX(-PI/2);const wings=[];
  for(const s of [-1,1]){const w=piv(s*.2,.05,0,body);const m=new T.Mesh(wg,wm);m.scale.x=s;m.castShadow=true;w.add(m);wings.push({w,s})}
  g.scale.setScalar(1.3);return{g,body,head,wings,skin:sk,eye,bat:true};
}

/* enemy types and attacks */
const E_REST=pose({shRx:-.25,shRz:-.15,elR:-.45,shLx:-.25,shLz:.15,elL:-.45,knL:.12,knR:.12});
const P_=o=>pose(Object.assign({},E_REST,o));
const KEYS={
  swipe:[[0,E_REST],[.45,P_({shRx:-2.3,shRz:-.7,elR:-.7,spY:-.45,spX:-.1,thLx:-.2,thRx:.15}),'io'],[.6,P_({shRx:-1.0,shRz:.55,elR:-.15,spY:.45,spX:.25,drop:.06,thLx:-.3,thRx:.2,knL:.3}),'in'],[1,E_REST,'io']],
  smash:[[0,E_REST],[.5,P_({shRx:-3.0,shLx:-3.0,shRz:.15,shLz:-.15,elR:-.5,elL:-.5,wrR:-.4,spX:-.35,thLx:-.15,knL:.1}),'io'],[.62,pose({shRx:-.8,shLx:-.8,shRz:.3,shLz:-.3,elR:-.1,elL:-.1,wrR:1.2,spX:.6,drop:.15,thLx:-.45,thRx:-.1,knL:.7,knR:.6}),'in'],[.8,pose({shRx:-.75,shLx:-.75,shRz:.3,shLz:-.3,elR:-.1,elL:-.1,wrR:1.2,spX:.6,drop:.15,thLx:-.45,thRx:-.1,knL:.7,knR:.6}),'io'],[1,E_REST,'io']],
  sweep:[[0,E_REST],[.45,P_({shRx:-1.7,shRz:-1.0,elR:-.3,wrR:.9,shLx:-1.6,shLz:-.9,elL:-.5,spY:-.8,hipY:-.3,thLx:-.2,thRx:.2,knL:.2}),'io'],[.6,P_({shRx:-1.5,shRz:.9,elR:-.1,wrR:1.4,shLx:-1.5,shLz:.4,elL:-.3,spY:.8,hipY:.3,spX:.15,thLx:-.2,thRx:.2,knL:.3}),'in'],[.75,P_({shRx:-1.3,shRz:1.0,elR:-.15,wrR:1.3,shLx:-1.3,shLz:.5,elL:-.3,spY:.9,hipY:.3,spX:.2}),'out'],[1,E_REST,'io']],
  stomp:[[0,E_REST],[.3,P_({drop:.25,knL:1,knR:1,thLx:-.5,thRx:-.5,spX:.3,shRx:-2.6,shLx:-2.6,elR:-.4,elL:-.4}),'io'],[.55,P_({drop:-.05,knL:.6,knR:.6,thLx:-.6,thRx:-.3,spX:-.1,shRx:-3,shLx:-3}),'out'],[.7,P_({drop:.3,knL:1.2,knR:1.2,thLx:-.6,thRx:-.6,spX:.5,shRx:-.6,shLx:-.6,elR:-.1,elL:-.1}),'in'],[1,E_REST,'io']],
  throw:[[0,E_REST],[.5,P_({shRx:-2.9,elR:-1.5,shRz:-.3,spY:-.6,spX:-.2,thLx:-.3,thRx:.25}),'io'],[.62,P_({shRx:-.9,elR:-.1,spY:.5,spX:.3,thLx:-.3,thRx:.25,knL:.3}),'in'],[1,E_REST,'io']],
  roar:[[0,E_REST],[.3,P_({shLz:1.0,shRz:-1.0,elL:-.7,elR:-.7,shLx:-.7,shRx:-.7,spX:-.4}),'io'],[.8,P_({shLz:1.1,shRz:-1.1,elL:-.8,elR:-.8,shLx:-.8,shRx:-.8,spX:-.45}),'io'],[1,E_REST,'io']],
  slash:[[0,E_REST],[.45,P_({shRx:-2.4,shRz:-.5,elR:-.8,wrR:-.2,spY:-.4}),'io'],[.6,P_({shRx:-1.2,shRz:.6,elR:-.1,wrR:1.3,spY:.45,spX:.2,thLx:-.3,knL:.3}),'in'],[1,E_REST,'io']],
  slash2:[[0,E_REST],[.4,P_({shRx:-1.4,shRz:.9,elR:-1.2,wrR:1.2,spY:.5}),'io'],[.58,P_({shRx:-1.5,shRz:-1.0,elR:-.1,wrR:1.4,spY:-.5,thLx:-.3,knL:.3}),'in'],[1,E_REST,'io']],
  combo:[[0,E_REST],[.18,P_({shRx:-2.4,shRz:-.5,elR:-.8,wrR:-.2,spY:-.4}),'io'],[.28,P_({shRx:-1.2,shRz:.6,elR:-.1,wrR:1.3,spY:.45,spX:.2,thLx:-.3,knL:.3}),'in'],
    [.42,P_({shRx:-1.4,shRz:.9,elR:-1.2,wrR:1.2,spY:.5}),'io'],[.54,P_({shRx:-1.5,shRz:-1.0,elR:-.1,wrR:1.4,spY:-.5,thLx:-.3,knL:.3}),'in'],
    [.72,P_({shRx:-3.0,shLx:-2.8,elR:-.5,elL:-.6,wrR:-.4,spX:-.3}),'io'],[.84,P_({shRx:-.9,shLx:-.9,shRz:.3,shLz:-.3,elR:-.1,elL:-.1,wrR:1.3,spX:.55,drop:.15,thLx:-.45,knL:.7,knR:.5}),'in'],[1,E_REST,'io']],
  spin:[[0,E_REST],[.2,P_({shRx:-1.5,shRz:-1.2,elR:0,wrR:1.4,shLx:-1.4,shLz:1.2,elL:0,spX:.1,drop:.08,knL:.3,knR:.3}),'io'],[.85,P_({shRx:-1.5,shRz:-1.2,elR:0,wrR:1.4,shLx:-1.4,shLz:1.2,elL:0,spX:.1,drop:.08,knL:.3,knR:.3}),'io'],[1,E_REST,'io']],
  bolts:[[0,E_REST],[.45,P_({shRx:-2.7,shRz:-.2,elR:-.2,wrR:1.0,spX:-.2,shLz:.6}),'io'],[.6,P_({shRx:-1.5,elR:0,wrR:1.4,spX:.1,shLz:.6}),'in'],[.8,P_({shRx:-1.5,elR:0,wrR:1.4,spX:.1}),'io'],[1,E_REST,'io']],
  leap:[[0,E_REST],[.28,P_({drop:.3,knL:1.1,knR:1.1,thLx:-.6,thRx:-.6,spX:.4,shRx:.4,shLx:.4}),'io'],[.5,P_({shRx:-3,shLx:-2.8,elR:-.5,elL:-.6,wrR:-.4,spX:-.3,knL:.8,knR:.3,thLx:-.8}),'out'],[.72,P_({shRx:-.8,shLx:-.8,shRz:.3,shLz:-.3,elR:-.1,elL:-.1,wrR:1.3,spX:.6,drop:.3,thLx:-.6,thRx:-.5,knL:1.1,knR:1}),'in'],[1,E_REST,'io']]};
KEYS.charge=KEYS.roar;KEYS.summon=KEYS.roar;
const ATK={
  swipe:{dur:.8,hits:[.6],kind:'melee',arc:.2,w:1},
  bite:{dur:.6,hits:[.45],kind:'melee',arc:.3,w:1},
  slash:{dur:.85,hits:[.6],kind:'melee',arc:.2,w:1},
  slash2:{dur:.8,hits:[.58],kind:'melee',arc:.2,w:1},
  smash:{dur:1.25,hits:[.62],kind:'melee',arc:.1,w:2,cd:1},
  sweep:{dur:1.15,hits:[.6],kind:'melee',arc:-.4,w:1.5,cd:2,add:1},
  stomp:{dur:1.5,hits:[.7],kind:'stomp',maxD:8,w:1.2,cd:6,r:10},
  throw:{dur:1.4,hits:[.62],kind:'throw',minD:7,maxD:40,w:1.3,cd:4},
  charge:{dur:2.4,hits:[],kind:'charge',minD:8,maxD:30,w:1,cd:7},
  combo:{dur:2.1,hits:[.28,.54,.84],kind:'melee',arc:.1,w:2},
  spin:{dur:1.7,hits:[.35,.5,.65,.8],kind:'spin',maxD:6,w:1.2,cd:6},
  bolts:{dur:1.3,hits:[.6],kind:'bolts',minD:6,maxD:40,w:1.4,cd:5},
  summon:{dur:1.6,hits:[.6],kind:'summon',w:.8,cd:22},
  leap:{dur:1.6,hits:[.72],kind:'leap',minD:7,maxD:24,w:1.2,cd:7,r:7},
  spit:{dur:1.0,hits:[.55],kind:'spit',minD:5,maxD:18,w:1,cd:4},
  swoop:{dur:1.6,hits:[.56],kind:'swoop',maxD:10,w:1,cd:1.5},
  pounce:{dur:1.2,hits:[.72],kind:'pounce',minD:2.5,maxD:8,w:1.6,cd:2.5}};
const ET={
  troll:{n:'Metsäpeikko',rig:'troll',sc:1,hp:6,sp:3.4,reach:1.8,rad:.5,aggro:22,atk:['swipe'],dmg:{swipe:10},drops:[['nahka',1,2,1],['marja',1,1,.4]],zone:'meadow'},
  wolf:{n:'Susi',quad:1,hp:5,sp:6.2,reach:1.6,rad:.5,aggro:30,atk:['bite'],dmg:{bite:8},drops:[['nahka',2,2,1],['liha',1,2,.8],['susipaa',1,1,.25]],zone:'meadow'},
  skel:{n:'Hautasoturi',rig:'skel',sc:1,hp:10,sp:3.2,reach:2.1,rad:.4,aggro:18,atk:['slash','slash2'],dmg:{slash:14,slash2:12},drops:[['vuorenrauta',1,1,.5],['kultamiekka',1,1,.1]],zone:'meadow'},
  boss1:{n:'Vuoripeikko',rig:'troll_boss',sc:2.6,hp:45,sp:2.5,reach:4.2,rad:1.4,aggro:90,boss:1,atk:['smash','sweep','stomp','throw','charge'],dmg:{smash:20,sweep:15,stomp:12,throw:14,charge:15},drops:[['vuorenrauta',10,10,1],['avain',1,1,1]],zone:'meadow'},
  swolf:{n:'Varjosusi',quad:1,dark:1,hp:14,sp:7,reach:1.9,rad:.6,aggro:32,atk:['bite'],dmg:{bite:16},drops:[['nahka',2,3,1],['varjokristalli',1,1,.35]],zone:'dark'},
  zombie:{n:'Zombi',rig:'zombie',sc:1.1,hp:26,sp:2.5,reach:1.9,rad:.45,aggro:22,atk:['swipe','smash'],dmg:{swipe:20,smash:26},drops:[['zombinpaa',1,1,.2],['varjokristalli',1,1,.4]],zone:'dark'},
  spider:{n:'Varjohämähäkki',spider:1,hp:20,sp:5.5,reach:2.0,rad:.7,aggro:28,atk:['bite','spit'],dmg:{bite:18,spit:14},drops:[['varjokristalli',1,2,.6]],zone:'dark'},
  dskel:{n:'Luusoturi',rig:'skel_dark',sc:1.1,hp:28,sp:3.6,reach:2.3,rad:.45,aggro:24,atk:['slash','slash2'],dmg:{slash:22,slash2:20},drops:[['varjokristalli',1,2,.8],['kultamiekka',1,1,.1]],zone:'dark'},
  btroll:{n:'Musta peikko',rig:'troll_black',sc:1.7,hp:40,sp:3.0,reach:3.0,rad:.9,aggro:26,atk:['smash','swipe','sweep'],dmg:{smash:30,swipe:22,sweep:24},drops:[['varjokristalli',2,3,1],['nahka',2,3,1]],zone:'dark'},
  golem:{n:'Jäägolemi',rig:'golem',sc:1.6,hp:70,sp:2.3,reach:2.6,rad:.8,aggro:24,atk:['smash','swipe','throw'],dmg:{smash:32,swipe:26,throw:22},drops:[['jaakristalli',1,2,.7],['kivi',2,3,1]],zone:'frost'},
  yeti:{n:'Yeti',rig:'yeti',sc:1.45,hp:55,sp:4.4,reach:2.4,rad:.7,aggro:30,atk:['swipe','smash','charge'],dmg:{swipe:24,smash:30,charge:26},drops:[['turkki',1,2,1],['janne',1,1,.6],['liha',1,2,.8]],zone:'frost'},
  bat:{n:'Jäälepakko',bat:1,fly:1,hp:18,sp:7,reach:1.6,rad:.5,aggro:34,atk:['swoop'],dmg:{swoop:16},drops:[['jaakristalli',1,1,.25]],zone:'frost'},
  boss3:{n:'Jäälohikäärme',quad:1,dragon:1,sc:4.6,hp:650,sp:3.4,reach:6.5,rad:2.4,aggro:120,boss:1,atk:['bite','sweep','stomp','bolts','charge','summon'],dmg:{bite:40,sweep:32,stomp:26,bolts:18,charge:34},drops:[['jatinsydan',1,1,1]],zone:'frost',summon:'golem',summonN:2,boltC:'ice',cdMul:.8},
  slime:{n:'Suolima',slime:1,hp:60,sp:3.6,reach:1.8,rad:.8,aggro:26,atk:['pounce','bite'],dmg:{pounce:30,bite:24},drops:[['limahyytelo',1,2,.8]],zone:'bog'},
  slimes:{n:'Pieni lima',slime:1,small:1,hp:22,sp:4.2,reach:1.2,rad:.45,aggro:26,atk:['pounce','bite'],dmg:{pounce:16,bite:12},drops:[['limahyytelo',1,1,.4]],zone:'bog'},
  witch:{n:'Suonoita',rig:'witch',sc:1.1,hp:70,sp:3.3,reach:2.2,rad:.45,aggro:32,atk:['bolts','swipe'],dmg:{bolts:16,swipe:22},boltC:'spit',drops:[['noidankristalli',1,1,.6],['suorauta',1,1,.3]],zone:'bog'},
  lizard:{n:'Rämeenlisko',quad:1,liz:1,hp:85,sp:5.2,reach:2.3,rad:.8,aggro:28,atk:['bite'],dmg:{bite:34},drops:[['liskonsuomu',1,2,1],['liha',1,2,.6]],zone:'bog'},
  boss4:{n:'Suon Vanhus',spider:1,oldone:1,sc:4.4,hp:1100,sp:3.4,reach:6.5,rad:3,aggro:130,boss:1,atk:['bite','spit','stomp','bolts','charge','summon'],dmg:{bite:50,spit:30,stomp:34,bolts:22,charge:40},drops:[['suonsydan',1,1,1]],zone:'bog',summon:'slime',summonN:2,boltC:'spit',cdMul:.75},
  hound:{n:'Laavakoira',quad:1,dark:'lava',sc:1.45,hp:90,sp:7,reach:2,rad:.7,aggro:32,atk:['bite','pounce'],dmg:{bite:36,pounce:40},drops:[['tuhkanahka',1,2,1],['liha',1,2,.7]],zone:'ash'},
  imp:{n:'Tulipiru',bat:1,imp:1,fly:1,sc:1.25,hp:60,sp:7.5,reach:1.8,rad:.6,aggro:36,atk:['swoop','spit'],dmg:{swoop:34,spit:28},spitC:'fire',drops:[['tulikristalli',1,1,.5]],zone:'ash'},
  scorp:{n:'Tuhkaskorpioni',spider:1,scorp:1,sc:1.55,hp:120,sp:4.6,reach:2.6,rad:1,aggro:30,atk:['bite','spit'],dmg:{bite:44,spit:30},spitC:'fire',drops:[['piikki',1,1,.7],['tuhkanahka',1,1,.3]],zone:'ash'},
  boss5:{n:'Tulilintu',bat:1,bird:1,fly:1,flyH:7,sc:4.5,hp:1600,sp:6,reach:4.5,rad:2.6,aggro:150,boss:1,atk:['swoop','bolts','summon','spit'],dmg:{swoop:60,bolts:28,spit:36},spitC:'fire',drops:[['tulisydan',1,1,1]],zone:'ash',summon:'imp',summonN:2,boltC:'fire',cdMul:.75},
  elk:{n:'Kristallihirvi',quad:1,elk:1,sc:1.6,hp:150,sp:6.5,reach:2.4,rad:.9,aggro:30,atk:['bite','charge'],dmg:{bite:50,charge:58},drops:[['kide',1,2,1],['liha',1,2,.6]],zone:'crys'},
  wisp:{n:'Virvatuli',bat:1,wisp:1,fly:1,sc:1.3,hp:90,sp:8,reach:1.8,rad:.6,aggro:38,atk:['swoop','spit'],dmg:{swoop:44,spit:38},spitC:'crys',drops:[['kide',1,1,.6]],zone:'crys'},
  warden:{n:'Kidevartija',rig:'golem',sc:1.9,tint:'#b08aff',hp:220,sp:2.6,reach:3,rad:1,aggro:26,atk:['smash','swipe','throw'],dmg:{smash:62,swipe:50,throw:44},drops:[['kiderauta',1,2,.7],['kide',1,2,.8]],zone:'crys'},
  boss6:{n:'Kristallikolossi',rig:'golem',sc:4.4,tint:'#c8a0ff',hp:2100,sp:3,reach:7,rad:2.6,aggro:130,boss:1,atk:['smash','sweep','stomp','throw','bolts','summon'],dmg:{smash:80,sweep:66,stomp:52,throw:58,bolts:40},drops:[['kidesydan',1,1,1]],zone:'crys',summon:'warden',summonN:2,boltC:'crys',cdMul:.75},
  stalker:{n:'Kasvoton',rig:'skel',sc:1.45,stretch:1,tint:'#050505',tintK:.92,hp:260,sp:4.2,reach:2.8,rad:.5,aggro:42,atk:['swipe','leap'],dmg:{swipe:70,leap:80},blink:1,drops:[['varjokangas',1,1,.7]],zone:'void'},
  crawler:{n:'Ryömijä',quad:1,crawler:1,sc:1.3,hp:200,sp:8.5,reach:2.2,rad:.8,aggro:36,atk:['bite','pounce'],dmg:{bite:62,pounce:72},drops:[['varjokangas',1,2,.6]],zone:'void'},
  shade:{n:'Varjo',bat:1,shade:1,fly:1,sc:1.6,hp:170,sp:7,reach:2,rad:.7,aggro:40,atk:['swoop','spit'],dmg:{swoop:60,spit:52},spitC:'void',drops:[['varjokangas',1,1,.6]],zone:'void'},
  boss7:{n:'Kuilun Silmä',bat:1,eyeboss:1,fly:1,flyH:6,sc:4,hp:3200,sp:5,reach:5,rad:3,aggro:160,boss:1,atk:['bolts','summon','swoop','spit'],dmg:{bolts:44,swoop:80,spit:56},spitC:'void',boltC:'void',summon:'stalker',summonN:2,drops:[],zone:'void',cdMul:.7},
  boss2:{n:'Varjojarl',rig:'jarl',sc:2.3,hp:350,sp:3.6,reach:4.4,rad:1.2,aggro:100,boss:1,summon:'dskel',summonN:3,cdMul:.65,atk:['combo','spin','bolts','summon','leap'],dmg:{combo:26,spin:24,bolts:16,leap:32},drops:[['kruunu',1,1,1]],zone:'dark'}};
