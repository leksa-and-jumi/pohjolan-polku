/* Kraak the raven: a helper that only gives advice */
const raven=new T.Group();{
  const fTex=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,64,256);g.strokeStyle='rgba(0,0,0,.3)';g.lineWidth=1;
    for(let y=0;y<256;y+=5){g.beginPath();g.moveTo(32,y);g.lineTo(0,y+14);g.moveTo(32,y);g.lineTo(64,y+14);g.stroke()}g.fillStyle='rgba(0,0,0,.45)';g.fillRect(30,0,3,256);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t})();
  const blk=M('#121219',{map:fTex,roughness:.3,metalness:.4}),blk2=M('#0c0c12',{roughness:.28,metalness:.45}),beakM=M('#1d1d22',{roughness:.22,metalness:.35}),legM=M('#26262a',{roughness:.6}),
    fm=M('#101018',{map:fTex,roughness:.32,metalness:.4,side:T.DoubleSide});
  const featherG=(len,w)=>{const sh=new T.Shape();sh.moveTo(-w*.5,0);sh.quadraticCurveTo(-w*.62,len*.6,0,len);sh.quadraticCurveTo(w*.62,len*.6,w*.5,0);sh.closePath();const g=new T.ShapeGeometry(sh,6),uv=g.attributes.uv,p=g.attributes.position;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/len);return g};
  const prof=[[0,-.36],[.05,-.3],[.11,-.18],[.15,-.04],[.16,.08],[.14,.18],[.1,.26],[.07,.3],[0,.32]].map(([r,y])=>new T.Vector2(r,y));
  const bodyG=new T.LatheGeometry(prof,18);bodyG.rotateX(PI/2);
  const body=piv(0,.36,0,raven);addTo(body,bodyG,blk,0,0,0).scale.set(1,.9,1);
  const hd=piv(0,.1,.3,body);addTo(hd,new T.SphereGeometry(.085,14,12),blk2,0,.02,0).scale.set(.9,.95,1.15);
  const bk=addTo(hd,new T.ConeGeometry(.034,.17,10),beakM,0,0,.16);bk.rotation.x=PI/2+.14;bk.scale.set(1,1,.75);
  const bk2=addTo(hd,new T.ConeGeometry(.024,.11,8),beakM,0,-.026,.13);bk2.rotation.x=PI/2+.05;
  for(const s of [-1,1]){addTo(hd,new T.SphereGeometry(.016,8,6),M('#040406',{roughness:.04,metalness:.8}),s*.055,.035,.05);addTo(hd,new T.SphereGeometry(.005,4,4),new T.MeshBasicMaterial({color:0xffffff}),s*.06,.043,.062)}
  for(let k=0;k<5;k++){const h=addTo(hd,new T.ConeGeometry(.018,.08,5),blk2,(k-2)*.02,-.07,.04);h.rotation.x=PI-.3}
  const wings=[];for(const s of [-1,1]){const w=piv(s*.1,.06,.1,body),fl=[];
    for(let i=0;i<10;i++){const prim=i>=6,len=prim?.32+.04*(i-6):.24+.01*i,f=new T.Mesh(featherG(len,.075),fm);f.castShadow=true;f.rotation.x=-PI/2;const fx=piv(s*(.03+i*.045),-.002*i,0,w);fx.add(f);fx.rotation.y=-s*(prim?(i-5)*.13:.05);fl.push(fx)}
    addTo(w,new T.BoxGeometry(.3,.025,.12),blk,s*.15,.012,-.03);wings.push({w,s,fl})}
  const tail=piv(0,.02,-.3,body);for(let i=0;i<7;i++){const f=new T.Mesh(featherG(.25,.075),fm);f.castShadow=true;f.rotation.x=-PI/2;const p=piv(0,.001*i,0,tail);p.add(f);p.rotation.y=(i-3)*.09}
  const legs=[-1,1].map(s=>{const l=piv(s*.045,.3,-.02,raven);addTo(l,new T.CylinderGeometry(.009,.008,.26,5),legM,0,-.13,0);
    for(const a of [-.45,0,.45])addTo(l,new T.CylinderGeometry(.006,.004,.07,4),legM,Math.sin(a)*.03,-.26,Math.cos(a)*.035).rotation.set(PI/2,0,-a);addTo(l,new T.CylinderGeometry(.006,.004,.05,4),legM,0,-.26,-.03).rotation.x=PI/2;return l});
  Object.assign(raven.userData,{body,hd,wings,tail,legs});raven.scale.setScalar(1.25);raven.visible=false;scene.add(raven)}
const rel=p=>{const r=-(Math.atan2(p.x-P.x,p.z-P.z)-cam.yaw),n=['suoraan edessäsi','oikealla edessäsi','oikealla puolellasi','oikealla takanasi','takanasi','vasemmalla takanasi','vasemmalla puolellasi','vasemmalla edessäsi'];return `${n[((Math.round(r/(PI/4))%8)+8)%8]} noin ${Math.max(10,Math.round(Math.hypot(p.x-P.x,p.z-P.z)/10)*10)} metrin päässä`};
const TIPS={
  start:'Kraak! Minä olen Kraak, ja neuvon sinua matkallasi. Kerää ensin oksia ja pieniä kiviä maasta kävelemällä niiden yli. Kun sinulla on 3 puuta ja 2 kiveä, avaa valmistus Tab-näppäimellä ja tee kivikirves.',
  'craft_Kivikirves':'Kirveellä kaadat puita. Kaatuneesta puusta jää maahan tukkeja – kävele niiden yli. Harmaista, sammaleisista lohkareista saat kiveä, kun lyöt niitä kirveellä.',
  'craft_Vasara':'Vasaralla rakennat. Rulla vaihtaa rakennusosaa ja R kääntää. Aloita lattiasta, sitten neljä seinää ja katto. Oikea nappi purkaa osan ja palauttaa puut.',
  'q_Rakenna talo':'Kraak, hieno talo! Rakenna seuraavaksi nuotio ja sänky. Nuotio parantaa, ja sängyssä voit nukkua yön yli. Kuoltuasi heräät aina viimeisestä sängystä.',
  'build_bed':'Sänky! Paina sen vieressä E. Illalla ja yöllä nukut aamuun asti, ja kuoltuasi heräät tästä sängystä.',
  taistelu:'Kraak! Taistelu! Väistä painamalla suuntaa ja välilyöntiä. Kun vihollisen päällä välähtää keltainen merkki, paina hiiren oikeaa nappia, niin teet vastaiskun. Punaista iskua voi vain väistää. Horjuvan vihollisen kaadat E-näppäimellä.',
  night:'Kraak! Yö on tullut. Yöllä peikot ja sudet liikkuvat enemmän. Nuku sängyssä tai pysy tulen lähellä.',
  lowhp:'Olet haavoittunut! Syö marjoja tai lihaa Q-näppäimellä. Punaisia marjoja löytyy pensaista – paina pensaan vieressä E.',
  kill_troll:'Peikoista saa nahkaa. Kuudesta nahasta saat nahkapanssarin, ja nahasta ja puusta puukilven. Kilvellä torjut iskuja oikealla hiiren napilla.',
  kill_wolf:'Sudet pudottavat lihaa ja joskus päänsä. Kaksi suden päätä herättää Vuoripeikon sen uhrialttarilla: kivikehä, jossa palaa kaksi tulta ja hehkuu punainen riimu.',
  item_susipaa:()=>`Suden pää! Vuoripeikon uhrialttari on ${rel(ALT1)}. Siellä palaa kaksi tulta. Ole valmis – Vuoripeikko on vahva.`,
  kill_skel:'Hautasoturit vartioivat riimukiviä. Ne pudottavat joskus vuorenrautaa – tummaa, ruosteenruskeaa metallia – ja harvoin kultaisen miekan, jota tarvitset myöhemmin.',
  kill_boss1:()=>`Kraak! Vuoripeikko kaatui! Valmista vuorenraudasta rautamiekka tai rautakirves. Avain avaa Mustan metsän portin – sen paaluaita on ${rel(GATE)}.`,
  gate:'Mustassa metsässä on pimeää. Sinisinä hehkuvat kivet ovat tähtirautaa – louhi niitä rautakirveellä. Zombit, luusoturit ja varjohämähäkit pudottavat varjokristalleja.',
  kill_zombie:'Zombeista joka viides pudottaa päänsä. Kolme zombin päätä ja kultainen miekka herättävät Varjojarlin alttarilla metsän keskellä, jossa hehkuu violetti kristalli.',
  kill_spider:'Varjohämähäkit sylkevät vihreää myrkkyä kaukaa. Väistä sivuun tai torju kilvellä, ja juokse niiden luo.',
  item_tahtirauta:'Tähtirautaa! Tähtiraudasta ja varjokristalleista saat tähtimiekan. Vain tähtiase puree kunnolla Varjojarlin luihin.',
  item_kultamiekka:()=>`Kultainen miekka! Se ei kelpaa aseeksi, mutta Varjojarlin alttari haluaa sen. Alttari on ${rel(ALT)}.`,
  kill_boss2:'Kraak! Varjojarl on kukistettu! Alttarin viereen aukesi sininen teleportaali. Sen takana on Huurremaa – pukeudu lämpimästi.',
  w2:'Huurremaa! Täällä viholliset ovat vahvoja. Valkoisina hehkuvat kivet ovat huurrerautaa – tarvitset tähtikirveen. Siniset kristallipylväät antavat jääkristalleja. Rakenna ensin turvallinen talo ja sänky.',
  kill_yeti:'Yetin turkista tehdään huurrepanssari, ja yetin jänteistä jousi. Kolme jännettä ja kymmenen puuta riittävät jouseen.',
  kill_golem:'Jäägolemit pudottavat jääkristalleja. Kristalleilla herätät huurrekivet – kaksi jokaiseen kiveen.',
  bat:'Jäälepakot lentävät korkealla. Miekalla osut vain, kun ne syöksyvät alas – jousella voit ampua ne taivaalta.',
  'craft_Jousi':'Jousi! Paina 4 ja pidä vasenta nappia pohjassa jännittääksesi. Mitä pidempään jännität, sitä lujempaa nuoli lentää. Tee nuolia valmistusvalikosta.',
  item_huurrerauta:'Huurrerautaa! Siitä saat huurrekirveen, huurremiekan, kilven ja panssarin – vahvimmat varusteet tähän asti.',
  obelisks:'Näetkö taivaalle nousevat valopylväät kaukana? Ne ovat huurrekiviä. Herätä kaikki kolme, niin jäätornin muuri sortuu. Etsi ne – en tiedä tarkalleen missä ne ovat.',
  q_Herätä_3:()=>`Kraak! Kaikki huurrekivet heräsivät. Jäätorni on ${rel(TOWER)}. Jäälohikäärme on Huurremaan vahvin – ota mukaan ruokaa ja nuolia.`,
  w3:'Usvasuo! Täällä on sumuista ja viholliset ovat vahvimpia tähän asti. Ruosteenpunaiset möhkäleet mudassa ovat suorautaa – tarvitset huurrekirveen. Varo syviä lampia.',
  kill_slime:'Limat jakautuvat kahdeksi pienemmäksi, kun ne kuolevat! Limahyytelöstä tehdään myrkkynuolia.',
  kill_witch:'Suonoidat ampuvat vihreitä taikanuolia kaukaa. Niiltä saa noidan kristalleja – niitä tarvitset suomiekkaan ja kellon kieleen.',
  kill_lizard:'Rämeenliskot purevat kovaa. Niiden suomuista tehdään suokilpi, suokirves ja suopanssari.',
  item_suorauta:'Suorautaa! Kun sinulla on suorautaa ja noidan kristalleja, valmista kellon kieli. Suon keskellä seisova kello herättää Suon Vanhuksen – mutta vain yöllä.',
  w4:'Tuhkamaa! Täällä on kuumaa – älä astu laavaan. Punaisina hehkuvat kivet ovat tulirautaa, ja niihin tarvitset suokirveen. Etsi myös raunioita: niiden arkuista löytyy tavaroita.',
  lava:'Laava polttaa! Pysy pois hehkuvista laaksoista.',
  kill_hound:'Laavakoirat ovat nopeita ja purevat lujaa. Niiden tuhkanahasta tehdään tulikilpi ja tulipanssari.',
  kill_imp:'Tulipirut lentävät ja sylkevät tulta. Niiltä saa tulikristalleja – niillä herätetään Tulilintu.',
  kill_scorp:'Tuhkaskorpionit ovat kovakuorisia. Niiden piikeistä tehdään tulikirves.',
  item_tulirauta:'Tulirautaa! Siitä taotaan tuliaseet. Kun sinulla on kolme tulikristallia, vie ne tulivuoren pesälle päivällä.',
  kill_boss5:'Kraak kraak kraak! Tulilintu on kukistettu! Olet suurempi sankari kuin yksikään viikinki ennen sinua.',
  chest:'Arkku! Raunioista löytyy aarteita. Voit rakentaa myös oman arkun vasaralla ja säilöä siihen tavaroitasi.',
  item_tahtimalmi:'Tähtimalmia! Se pitää sulattaa ennen kuin siitä saa tähtirautaa. Rakenna vasaralla sulatusuuni (50 kiveä, 20 puuta), laita siihen malmia ja puuta, ja odota.',
  build_furnace:'Sulatusuuni! Paina sen vieressä E. Laita sisään tähtimalmia (enintään 10) ja puuta (enintään 20). Yksi malmi sulaa kolmella puulla.',
  furnace:'Kun uunissa on malmia ja puuta, tuli syttyy ja malmi sulaa tähtiraudaksi. Uuni toimii, vaikka kävelisit pois.',
  w5:'Kristallilaakso! Violetit kristallikivet ovat kiderautaa – tarvitset tulikirveen. Kristallihirvet ja virvatulet pudottavat kidettä. Kristallikolossi nukkuu kristallikehässä: seuraa korkeaa violettia valoa. Paina M, niin näet kartan.',
  guards:'Kolme vartijakristallia suojaa kolossin unta. Iske niitä tuliaseella E-näppäimellä, niin kolossi herää.',
  item_kiderauta:'Kiderautaa! Siitä taotaan Pohjolan vahvimmat aseet ja haarniska.',
  kill_boss6:'Kraak! Kristallikolossi murtui! Musta portaali vie Kuiluun – viimeiseen paikkaan.',
  w6:'Kraak… täällä on liian pimeää. Pysy lyhtysi valossa ja liiku varovasti. Kasvottomat voivat ilmestyä selkäsi taakse. Kerää varjokangasta – tarvitset sitä Valon sydämeen.',
  kill_stalker:'Kasvoton katosi pimeyteen… Ne liikkuvat silloin, kun et katso.',
  'craft_Valon sydän':'Valon sydän! Vie se Kuilun sydänten alttarille. Kun asetat sen sinne, Kuilun Kita herää ja portaali sulkeutuu.',
  kill_boss7:'Kraak kraak kraak! Kuilun Kita on kaatunut! Olet läpäissyt Pohjolan polun!',
  item_pihka:'Pihkaa! Kahdesta puusta ja pihkasta saat soihdun (Tab). Soihtu valaisee pimeässä – paina 5 sytyttääksesi sen.',
  torch:'Soihtu palaa noin neljä minuuttia. Paina 5 uudelleen sammuttaaksesi sen – jäljellä oleva aika säilyy.',
  build_chest:'Oma arkku! Paina sen vieressä E, niin voit siirtää tavaroita reppusi ja arkun välillä.',
  kill_boss4_old:'Kraak kraak kraak! Suon Vanhus on kaatunut! Olet Pohjolan suurin sankari.',
  kill_boss4:'Kraak kraak kraak! Suon Vanhus on kaatunut! Kellotornin lähelle aukesi punainen portaali – sen takana on Tuhkamaa.',
  kill_boss3:'Kraak kraak! Jäälohikäärme on kaatunut! Olet todellinen sankari. Lepää hetki – uusia seikkailuja on tulossa.'};
const seenTips=new Set(),tipQ=[];
function tip(id){if(seenTips.has(id)||!TIPS[id])return;seenTips.add(id);tipQ.push(TIPS[id]);dirty=true}
const rv={on:false,mode:'',x:0,y:0,z:0,t:0,dur:8};
function updRaven(dt){
  if(!rv.on&&tipQ.length){rv.on=true;rv.mode='in';const a=cam.yaw+2.4;rv.x=P.x+Math.sin(a)*25;rv.z=P.z+Math.cos(a)*25;rv.y=P.y+16;rv.t=0;raven.visible=true;aani('korppi')||(snd(640,.14,'sawtooth',.05,.55),setTimeout(()=>snd(600,.16,'sawtooth',.05,.5),180))}
  if(!rv.on)return;rv.t+=dt;const U=raven.userData;let fly=true;
  if(rv.mode==='out'){rv.y+=dt*7;rv.x+=Math.sin(cam.yaw+2.4)*dt*9;rv.z+=Math.cos(cam.yaw+2.4)*dt*9;if(rv.t>3){rv.on=false;raven.visible=false}}
  else{const tx=P.x+Math.sin(cam.yaw+.9)*2.6,tz=P.z+Math.cos(cam.yaw+.9)*2.6,ty=groundAt(tx,tz,P.y+1),dx=tx-rv.x,dy=ty-rv.y,dz=tz-rv.z,d=Math.hypot(dx,dy,dz);
    if(d>.05){const s=Math.min(d,dt*Math.max(3,d*2.4));rv.x+=dx/d*s;rv.y+=dy/d*s;rv.z+=dz/d*s}fly=d>.35;
    if(rv.mode==='in'&&!fly){rv.mode='stay';rv.t=0;show()}
    if(rv.mode==='stay'&&rv.t>rv.dur){if(tipQ.length){rv.t=0;show()}else{rv.mode='out';rv.t=0;$('raven').hidden=true;snd(600,.14,'sawtooth',.04,.6)}}
    raven.rotation.y=fly&&d>.5?Math.atan2(dx,dz):lerpAng(raven.rotation.y,Math.atan2(P.x-rv.x,P.z-rv.z),.1)}
  const fl=fly||rv.mode==='out',flap=Math.sin(t0*10),glide=Math.sin(t0*.7)>.6;
  U.wings.forEach(W=>{if(fl){W.w.rotation.set(0,0,W.s*(glide?.08:flap*.85));W.fl.forEach((f,i)=>f.rotation.z=W.s*(glide?0:-flap*.04*i))}else{W.w.rotation.set(-.05,W.s*1.42,-W.s*.22);W.fl.forEach(f=>f.rotation.z=0)}});
  U.body.rotation.x=fl?-.05+(glide?0:flap*.04):-.38;U.tail.rotation.x=fl?.05:.3+Math.max(0,Math.sin(t0*4))**6*.25;
  U.hd.rotation.set(fl?.15:Math.sin(t0*1.3)*.15+.25,fl?0:Math.sin(t0*.8)*.6,fl?0:Math.sin(t0*1.7)*.3);U.legs.forEach(l=>l.rotation.x=fl?1.3:0);
  if(typeof krAnimoi==='function')krAnimoi(fl,U);   // GLB-korppi (glbhahmot.js), jos ladattu
  const hop=fl?0:Math.pow(Math.max(0,Math.sin(t0*2.1)),12)*.14;raven.position.set(rv.x,rv.y+(fl?.3+(glide?0:flap*.05):hop),rv.z);
  function show(){const tx=tipQ.shift();const txt=typeof tx==='function'?tx():tx;$('rvt').textContent=txt;$('raven').hidden=false;rv.dur=clamp(4+txt.length*.055,7,16)}}

/* save */
const SAVE='pohjolan-polku-v3',WK='pp-worlds';let curW=null,DIFF='normal',worlds=[],started=false;let myPeer=null,evSeq=0,evRing=[],wtRing=[],wrRing=[],wbRing=[],enemyNid=1,HIT_TO=null,NETK=null;const netSeen=new Map(),ghosts=new Map(),buildAct=new Map(),peerLists=new Map();
function mpEv(a){if(!mpRoom)return;evSeq++;evRing.push([evSeq,...a]);if(evRing.length>8)evRing.shift()}
const capD=c=>DIFF==='easy'?Math.max(1,c-1):DIFF==='hard'?c+1:c;
function saveW(){try{localStorage.setItem(WK,JSON.stringify(worlds))}catch(e){}}
function save(){if(!curW)return;try{curW.t=Date.now();saveW();localStorage.setItem('pp-w-'+curW.id,JSON.stringify({inv,stats,tiers,qi,hasHammer,bossDead,boss2Dead,boss3Dead,bossAwake,boss2Awake,visitedW2,visitedW3,boss4Dead,hasClapper,visitedW4,boss5Dead,visitedW5,visitedW6,boss6Dead,boss7Dead,hasLight:hasLight||kuiluHeraa||!!(boss7&&!boss7.dead),gameWon,guards:GUARDS.map(g=>g.broken?1:0),chests:CHESTS.filter(c=>c.opened).map(c=>c.id),store:storeData,furn:FURN,ruoka:ruokaTalteen(),sivut:sivuTalteen(),respawnBed,obs:OBS.map(o=>o.active),tips:[...seenTips],gateOpen,tod,dayN,runes:runes.map(r=>r.read),built:built.map(b=>[b.id,b.x,b.z,b.base,b.L,b.rot]),p:[P.x,P.z],tool:P.tool}))}catch(e){}}
function loadWorld(id){try{const s=JSON.parse(localStorage.getItem('pp-w-'+id)||'null');return s&&s.inv?s:null}catch(e){return null}}
function applySave(s){
  ruokaLataa(s.ruoka);sivuLataa(s.sivut);
  for(const k in inv)inv[k]=+(s.inv[k])||0;Object.assign(stats,s.stats||{});for(const k in tiers)tiers[k]=(s.tiers&&s.tiers[k])|0;
  qi=Math.min(s.qi|0,Q.length-1);hasHammer=!!s.hasHammer;bossDead=!!s.bossDead;boss2Dead=!!s.boss2Dead;gateOpen=!!s.gateOpen;if(gateOpen)gateAnim=1;tod=+s.tod||.07;dayN=s.dayN|0||1;
  (s.runes||[]).forEach((r,i)=>{if(r&&runes[i])readRune(runes[i],false)});
  (s.built||[]).forEach(b=>{if(PIECES.some(p=>p.id===b[0]))addPiece(b[0],+b[1],+b[2],+b[3],b[4]|0,b[5]|0)});
  if(s.p){P.x=+s.p[0];P.z=+s.p[1];P.y=groundAt(P.x,P.z,99)}
  if(['axe','sword','hammer'].includes(s.tool))P.tool=s.tool;
  visitedW2=!!s.visitedW2;visitedW3=!!s.visitedW3;boss4Dead=!!s.boss4Dead;visitedW4=!!s.visitedW4;boss5Dead=!!s.boss5Dead;visitedW5=!!s.visitedW5;visitedW6=!!s.visitedW6;boss6Dead=!!s.boss6Dead;boss7Dead=!!s.boss7Dead;hasLight=!!s.hasLight;gameWon=!!s.gameWon;if(Array.isArray(s.guards))s.guards.forEach((b,i)=>{if(b&&GUARDS[i])GUARDS[i].broken=true});if(Array.isArray(s.chests))for(const id of s.chests){const c=CHESTS.find(q=>q.id===id);if(c){c.opened=true;c.lidA=1.15;c.lid.rotation.x=-1.15}}if(s.furn&&typeof s.furn==='object')for(const k in s.furn){const o=s.furn[k];if(o&&typeof o==='object')FURN[k]={ore:clamp(o.ore|0,0,10),fuel:clamp(o.fuel|0,0,20),out:Math.max(0,o.out|0),prog:clamp(+o.prog||0,0,.999)}}
  if(s.store&&typeof s.store==='object')for(const k in s.store){const o=s.store[k],c={};if(o&&typeof o==='object')for(const it in o)if(LABEL[it]&&+o[it]>0)c[it]=Math.floor(+o[it]);storeData[k]=c}hasClapper=!!s.hasClapper;(s.tips||[]).forEach(t=>seenTips.add(String(t)));boss3Dead=!!s.boss3Dead;if(s.respawnBed&&isFinite(+s.respawnBed.x))respawnBed={x:+s.respawnBed.x,z:+s.respawnBed.z};(s.obs||[]).forEach((a,i)=>{if(a&&OBS[i]){OBS[i].active=true;OBS[i].L.intensity=4}});towerOpen=OBS.every(o=>o.active);bossAwake=!!s.bossAwake;boss2Awake=!!s.boss2Awake;if(bossAwake&&!bossDead)setTimeout(spawnBoss1,5000);if(boss2Awake&&!boss2Dead)setTimeout(spawnBoss2,5000);
}

/* input */
let locked=false,lockOK=null,drag=null,wheelAcc=0,rmb=false;
function lock(){if(lockOK===false)return;try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{lockOK=false})}catch(e){lockOK=false}setTimeout(()=>{if(!locked&&lockOK===null)lockOK=false},700)}
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===cv;if(locked)lockOK=true;else if(running&&!overOpen&&!craftOpen&&!chatOpen&&!P.dead)setPause(true)});
function setPause(on){paused=on;if(on){save();overlay('Tauko','Tallennettu. Saari odottaa.','Jatka',()=>{closeOver();paused=false;lock()});$('pausex').hidden=false;$('devx').hidden=!DEV;diffBtns($('pdiff'),DIFF,k=>{DIFF=k;if(curW){curW.diff=k;saveW()}})}else closeOver()}
function look(dx,dy){TA.hiiriT=0;cam.yaw-=dx*.0032;cam.pitch=clamp(cam.pitch+dy*.0028,-.15,1.25)}
cv.addEventListener('mousedown',e=>{if(!running||paused||overOpen||craftOpen)return;
  if(e.button===2){if(P.tool==='hammer')demolish();else{rmb=true;taOikea()}return}
  if(e.button===0&&P.tool==='bow'&&(locked||lockOK===false)){startDraw();if(!locked)drag={x:e.clientX,y:e.clientY,m:99};return}
  if(locked){if(e.button===0)primary();return}
  if(lockOK!==false&&e.button===0){lock();return}if(e.button===0)drag={x:e.clientX,y:e.clientY,m:0}});
addEventListener('mousemove',e=>{if(locked)look(e.movementX,e.movementY);else if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.m+=Math.abs(dx)+Math.abs(dy);look(dx,dy)}});
addEventListener('mouseup',e=>{if(e.button===2)rmb=false;if(e.button===0&&P.drawing)releaseDraw();if(e.button===0&&drag&&drag.m<6&&running&&!paused&&!overOpen&&!craftOpen)primary();if(e.button===0)drag=null});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{if(craftOpen)return;if(running&&P.tool==='hammer'&&!paused){wheelAcc+=e.deltaY;if(Math.abs(wheelAcc)>40){selPiece(sel+(wheelAcc>0?1:-1));wheelAcc=0}}else cam.dist=clamp(cam.dist+e.deltaY*.006,2.5,14)},{passive:true});
addEventListener('keydown',e=>{
  if(e.target&&e.target.tagName==='INPUT')return;
  if(e.code==='Enter'&&running&&mpRoom&&!paused&&!overOpen&&!craftOpen){e.preventDefault();openChat();return}
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
  keys[e.code]=true;if(!running||e.repeat)return;
  const c=e.code;
  if(craftOpen){if(karttaAuki){if(c==='KeyM'||c==='Escape'||c==='Tab'||c==='KeyE')suljeKartta()}else if(furnOpen){if(c==='KeyE'||c==='Escape'||c==='Tab')closeFurn()}else if(storeOpen){if(c==='KeyE'||c==='Escape'||c==='Tab')closeStore()}else if(c==='Tab'||c==='KeyC'||c==='Escape'||(c==='KeyE'&&keittoB))closeCraft();return}
  if(c==='KeyP'||(c==='Escape'&&!locked)){if(!P.dead&&(!overOpen||paused))setPause(!paused);return}
  if(paused||overOpen||P.dead)return;
  if(c==='Tab'||c==='KeyC'){openCraft();return}
  if(c==='KeyH'&&rv.mode==='stay'){rv.t=rv.dur;return}
  if(c==='KeyJ'){sivuVaihda();return}
  if(c==='KeyM'){avaaKartta();return}
  if(c==='KeyV'){taVaista(taSuunta());return}
  if(c==='Space'&&taVali())return;
  if(c==='Space'&&P.ground&&P.st>5&&!P.act){P.vy=7.5;P.ground=false;P.st-=5}
  else if(c==='Digit1')equip('axe');else if(c==='Digit2')equip('sword');else if(c==='Digit3')equip('hammer');
  else if(c==='Digit4')equip('bow');
  else if(c==='Digit5')toggleTorch();
  else if(c==='KeyR'&&P.tool==='hammer'){rotFlip=(rotFlip+1)%4;snd(500,.04,'triangle',.04)}
  else if((c==='KeyT'||c==='KeyG')&&P.tool==='hammer'){levelOff=clamp(levelOff+(c==='KeyT'?1:-1),-5,5);snd(c==='KeyT'?600:400,.05,'triangle',.05)}
  else if(c==='KeyX')demolish();
  else if(c==='KeyE'){if(!taLopeta())interact()}else if(c==='KeyQ')eat();else if(c==='KeyF')primary();
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;rmb=false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
