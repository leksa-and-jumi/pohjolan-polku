/* Taistelu: kamera, iskusarjat, väistö, vastaisku ja lopetusliikkeet.
 *
 * - Taistelutila (TA.k 0..1) syttyy, kun hyökkäävä vihollinen on lähellä ja kädessä on lyömäase. Silloin kamera
 *   siirtyy olan taakse ja lähemmäs, ja hahmo ottaa taisteluasennon. Kameran voi kytkeä pois tauolla (pp-tkam).
 * - Isku valitsee kohteen WASD-suunnasta (tai kameran suunnasta) ja syöksyy sen luo. Sarja: slash, isku2, isku3,
 *   pyorahdys (osuu kaikkiin ympärillä). Klikkaus iskun aikana jää jonoon.
 * - Väistö: Välilyönti + suunta taistelussa, tai V milloin vain. Kierähdyksen aikana iskut eivät osu.
 * - Vastaisku: oikea nappi juuri ennen osumaa (keltainen merkki). Punaista merkkiä ei voi torjua, vain väistää.
 *   Tavallinen vihollinen horjahtaa heti, pomo kolmannesta vastaiskusta.
 * - Lopetusliike (E): horjuva vihollinen, alle 30 % elämää tai 6 osuman sarja. Pomoon vain, kun se horjuu.
 * - Osumapysäytys ja hidastus skaalaavat vain pelin dt:tä (taAika). Moninpelissä ei hidasteta.
 * Animaatiot: viikinki-v2-taistelu.glb (src/viikinki.js). Ilman sitä vanhat asennot (SLASH, PUNCH) toimivat varalla. */
const TA={k:0,lop:0,paalla:false,jaljella:0,sarja:0,sarjaT:0,jono:false,osumat:0,osumaT:0,vastaT:0,vaistetty:false,seis:0,hidas:0,hidasK:1,
  hiiriT:0,px:0,py:0,pz:0,ex:0,ez:0,fov:60,este:1,kamera:true};
try{TA.kamera=localStorage.getItem('pp-tkam')!=='0'}catch(e){}
const TA_LEPO=[[0,REST],[1,REST]];
// Iskut: kesto (s), osumahetki (0..1), vahinkokerroin, lisäkestävyys, painavuus (osumapysäytys, s)
const TA_ISKUT={slash:{dur:.56,hit:.55,k:1,seis:.05},isku2:{dur:.56,hit:.45,k:1,seis:.05},isku3:{dur:.66,hit:.48,k:1.3,seis:.07,st:2},
  pyorahdys:{dur:.9,hit:.52,k:1.5,seis:.09,st:5,ympari:true},punch:{dur:.46,hit:.58,k:1,seis:.04},potku:{dur:.7,hit:.45,k:2,seis:.08,st:3}};
const TA_SARJA=['slash','isku2','isku3','pyorahdys'],TA_NYRKIT=['punch','punch','punch','potku'];
const TA_LOPUT={lopetus:{dur:1.55,hit:.53},lopetus2:{dur:1.2,hit:.47}};
const TA_VAISTO={dur:.62,nopeus:8.6,hinta:18,suoja:.74};
const taLyomaase=()=>P.tool==='sword'||P.tool==='axe'||P.tool==='hands';
const taIskuK=k=>!!TA_ISKUT[k],taLopetusK=k=>!!TA_LOPUT[k];
const taIkkuna=()=>DIFF==='easy'||DIFF==='peaceful'?.5:DIFF==='hard'?.3:.4;
const taLentaa=e=>e.def.fly&&(e.yOff||0)>2.2*(e.def.sc||1);

/* aika */
function taAika(dt){if(TA.seis>0){TA.seis-=dt;return dt*.05}if(TA.hidas>0){TA.hidas-=dt;return dt*TA.hidasK}return dt}
function taHidasta(s,k){if(mpRoom)return;TA.hidas=s;TA.hidasK=k}

/* liike: yksi askel törmäyksineen ja rajoineen (myös loop.js:n kävely) */
function siirryP(dx,dz){const px=P.x,pz=P.z,o={x:P.x+dx,z:P.z+dz};ringBlock(o,px,pz,.35);ruinBlock(o,.35,P.y);alttariBlock(o,.35);
  if((W2(o.x)||H(o.x,o.z)>-1.5)&&(o.x>27000?Math.abs(o.x-OFF6)<W2H&&Math.abs(o.z)<W2H:o.x>21000?Math.abs(o.x-OFF5)<W2H&&Math.abs(o.z)<W2H:o.x>15000?Math.abs(o.x-OFF4)<W2H&&Math.abs(o.z)<W2H:o.x>9000?Math.abs(o.x-OFF3)<W2H&&Math.abs(o.z)<W2H:o.x>3000?Math.abs(o.x-OFF)<W2H&&Math.abs(o.z)<W2H:Math.hypot(o.x,o.z)<R*.97)&&groundAt(o.x,o.z,P.y)<=P.y+.8){P.x=o.x;P.z=o.z;return true}return false}
// WASD-suunta maailmassa (kulma) tai null
function taSuunta(){let ix=0,iz=0;if(keys.KeyW||keys.ArrowUp)iz++;if(keys.KeyS||keys.ArrowDown)iz--;if(keys.KeyA)ix--;if(keys.KeyD)ix++;
  if(!ix&&!iz)return null;const fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw);return Math.atan2(fx*iz-fz*ix,fz*iz+fx*ix)}

/* kohteen valinta ja iskut */
function taKohde(){const s0=taSuunta(),a=s0===null?cam.yaw:s0,fx=Math.sin(a),fz=Math.cos(a);let paras=null,bs=-1e9;
  for(const e of enemies){if(e.dead||e.gone||Math.abs(e.y-P.y)>3)continue;const dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz)||1,vali=d-e.def.rad;if(vali>(taLentaa(e)?2.6:5.5))continue;
    const dot=(dx*fx+dz*fz)/d;if(dot<.2&&vali>2)continue;const s=dot*3-vali*.5+(e.horju>0?.5:0);if(s>bs){bs=s;paras=e}}
  return paras}
function taIsku(e){const nyrkit=P.tool==='hands';if(gameT-TA.sarjaT>1.3)TA.sarja=0;
  let kind=(nyrkit?TA_NYRKIT:TA_SARJA)[TA.sarja%4],I=TA_ISKUT[kind];const hinta=(P.tool==='axe'?8:P.tool==='sword'?7:5)+(I.st||0);
  if(P.st<hinta){if(TA.sarja%4===0||P.st<hinta-(I.st||0)){toast('Olet liian väsynyt');return}TA.sarja=0;kind=nyrkit?'punch':'slash';I=TA_ISKUT[kind]}
  P.st-=hinta;TA.sarja++;TA.jono=false;const s=taSuunta();P.face=e?Math.atan2(e.x-P.x,e.z-P.z):s===null?cam.yaw:s;
  startAct(nyrkit?PUNCH:SLASH,I.dur*(P.tool==='axe'?1.12:1),I.hit,kind,e?{kind:'enemy',o:e,x:e.x,z:e.z}:null);
  const a=P.act;a.kerroin=I.k;a.ympari=!!I.ympari;a.syoksy=e||null;TA.sarjaT=gameT+a.dur}
// Kutsutaan primary():stä. true = taistelu hoiti klikkauksen (muuten puu, kivi tai rakentaminen kuten ennen).
function taPrimary(){if(!taLyomaase())return false;
  if(P.act){if(taIskuK(P.act.kind)&&P.act.t>.08)TA.jono=true;else if(P.act.kind==='vastaisku'||(P.act.kind==='vaisto'&&P.act.t>.5))TA.jono=true;return true}
  const e=taKohde();if(P.tool==='axe'){const tg=findTarget();if(!e&&!(TA.paalla&&!tg))return false;if(tg&&tg.kind!=='enemy'&&(!e||Math.hypot(e.x-P.x,e.z-P.z)-e.def.rad>2.6))return false}
  taIsku(e);return true}
// Osuma meni perille (doHit): sarja, pysäytys ja viimeisen vihollisen hidastus
function taOsuma(n,a){const I=TA_ISKUT[a.kind];TA.osumat++;TA.osumaT=5;TA.seis=Math.max(TA.seis,taLopetusK(a.kind)?.13:I?I.seis:.05);
  if(a.kind==='potku'&&a.osui&&!a.osui.dead)taHorjuta(a.osui,1.6);
  if(a.kind==='pyorahdys')cam.shake=Math.max(cam.shake,.2);
  if(a.osui&&a.osui.dead&&!taLopetusK(a.kind)&&TA.osumat>2&&!taLahella(16))taHidasta(.55,.35)}
const taLahella=r=>enemies.some(e=>!e.dead&&!e.gone&&(e.prov||e.act||e.def.boss)&&Math.hypot(e.x-P.x,e.z-P.z)<r);

/* horjutus */
function taHorjuta(e,s){if(e.dead||e.ghost)return;if(e.def.boss){e.tasap=(e.tasap||0)+1;if(e.tasap<3)return;e.tasap=0;s=2.6;toast(e.def.n+' horjuu!')}
  e.horju=Math.max(e.horju||0,s);if(e.rock){e.rock.parent.remove(e.rock);e.rock=null}e.act=null;e.spin=0;if(!e.def.fly)e.yOff=0;e.cd=Math.max(e.cd,.6)}

/* väistö */
function taVaista(suunta){if(P.dead||!P.ground||P.drawing||P.tool==='hammer')return false;
  if(P.act&&!(taIskuK(P.act.kind)&&(P.act.t<P.act.hitT*.7||P.act.hit)))return false;
  if(P.st<TA_VAISTO.hinta){toast('Olet liian väsynyt');return true}
  const a=suunta===null?P.ry+PI:suunta;P.st-=TA_VAISTO.hinta;P.act=null;P.face=a;startAct(TA_LEPO,TA_VAISTO.dur,2,'vaisto',null);TA.jono=false;TA.vaistetty=false;
  aani('heilautus',{x:P.x,z:P.z,r:.7})||snd(180,.18,'triangle',.05,.5);bits(P.x,P.y+.1,P.z,'#9a8f78',5,2);return true}
// Välilyönti: taistelussa suunnan kanssa väistö, muuten hyppy (false)
const taVali=()=>TA.paalla&&taSuunta()!==null&&taVaista(taSuunta());

/* vastaisku */
const TA_TORJUTTAVAT=new Set(['melee','spin','pounce','swoop']);
const taTorjuttava=(e,n,A)=>!!A&&TA_TORJUTTAVAT.has(A.kind)&&!(e.def.boss&&n==='smash');
// Aika seuraavaan osumaan (s) tai null
function taOsumaan(e){const a=e.act;if(!a||e.ghost)return null;if(a.a.kind==='charge')return a.done||a.t>.9?null:Math.max(0,(.25-a.t)*a.dur);
  const h=a.a.hits[a.hitI];return h===undefined||h<a.t?null:(h-a.t)*a.dur}
function taUhkaa(e,vara){const d=Math.hypot(e.x-P.x,e.z-P.z),a=e.act.a;return d<(a.kind==='stomp'?a.r:a.kind==='charge'?16:a.kind==='leap'||a.kind==='pounce'||a.kind==='swoop'?9:e.def.reach+(a.add||0)+.8)+vara}
// Oikea nappi painettiin: jos torjuttava isku on tulossa, avataan vastaiskun ikkuna
function taOikea(){if(P.dead||!taLyomaase()||(P.tool==='hands'&&!tiers.shield)||(P.act&&(taLopetusK(P.act.kind)||P.act.kind==='vaisto')))return;
  const w=taIkkuna();if(enemies.some(e=>{if(e.dead)return false;const t=taOsumaan(e);return t!==null&&t<w&&taTorjuttava(e,e.act.name,e.act.a)&&taUhkaa(e,.8)})||remotes.size)TA.vastaT=w}
// hurtPlayer kysyy ensin täältä. true = isku ei osunut.
function taTorju(d,src){
  if(P.act&&P.act.kind==='vaisto'&&P.act.t<TA_VAISTO.suoja){if(!TA.vaistetty){TA.vaistetty=true;P.st=Math.min(100,P.st+8);taHidasta(.28,.4)}return true}
  if(P.act&&taLopetusK(P.act.kind))return true;
  if(TA.vastaT>0&&src){const vihu=!!src.def,lahi=!vihu||(src.act&&Math.hypot(src.x-P.x,src.z-P.z)<src.def.reach+3);if(vihu&&lahi&&!taTorjuttava(src,src.act.name,src.act.a))return false;taVasta(src,vihu&&lahi);return true}
  return false}
function taVasta(e,lahi){sivuTapahtui('vasta');TA.vastaT=0;TA.osumat++;TA.osumaT=5;P.st=Math.min(100,P.st+12);P.act=null;P.face=Math.atan2(e.x-P.x,e.z-P.z);P.ry=P.face;
  startAct(TA_LEPO,.4,2,'vastaisku',null);TA.seis=.08;taHidasta(.38,.35);cam.shake=Math.max(cam.shake,.18);
  const x=P.x+Math.sin(P.ry)*.7,z=P.z+Math.cos(P.ry)*.7;bits(x,P.y+1.35,z,'#ffe9a8',14,6);aani('kilpi_torjunta')||thud(.2,2000);snd(1500,.22,'triangle',.08,.7);
  if(lahi){const dx=e.x-P.x,dz=e.z-P.z,dl=Math.hypot(dx,dz)||1;if(!e.def.boss){e.kx=dx/dl*4;e.kz=dz/dl*4}taHorjuta(e,1.9)}}

/* lopetusliike */
function taLopetettava(){if(P.dead||(P.act&&!(P.act.kind==='vastaisku'&&P.act.t>.3))||(P.tool!=='sword'&&P.tool!=='axe'))return null;let b=null,bd=1e9;
  for(const e of enemies){if(e.dead||e.gone||e.ghost||taLentaa(e)||Math.abs(e.y-P.y)>2.5)continue;const d=Math.hypot(e.x-P.x,e.z-P.z)-e.def.rad;if(d>2.9||d>bd)continue;
    if(e.horju>0||(!e.def.boss&&(e.prov||e.act)&&(e.hp<=e.max*.3||TA.osumat>=6))){b=e;bd=d}}return b}
function taLopeta(){const e=taLopetettava();if(!e)return false;const n=e.def.quad||e.def.spider||e.def.slime||e.def.boss||rnd()<.5?'lopetus':'lopetus2',L=TA_LOPUT[n];
  if(!(e.horju>0)&&e.hp>e.max*.3)TA.osumat=0;
  e.horju=Math.max(e.horju||0,L.dur+.3);if(e.rock){e.rock.parent.remove(e.rock);e.rock=null}e.act=null;P.face=Math.atan2(e.x-P.x,e.z-P.z);startAct(SLASH,L.dur,L.hit,n,{kind:'enemy',o:e,x:e.x,z:e.z});
  sivuTapahtui('lopetus');P.act.syoksy=e;TA.lopPuoli=taTaakse(cam.yaw+.62,6)>=taTaakse(cam.yaw-.62,6)?1:-1;aani('heilautus',{x:P.x,z:P.z,r:.6});return true}
function taLopetusOsuma(a){const e=a.target.o;if(e.dead||Math.hypot(e.x-P.x,e.z-P.z)>e.def.rad+4)return;const dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz)||1;
  let k=e.def.boss?weaponDmg()*5:Math.ceil(e.hp)+1;if(e.type==='boss2'&&!(tiers.sword>=3||tiers.axe>=3))k=Math.max(1,Math.round(k*.35));
  e.horju=e.def.boss?.4:0;a.osui=e;hurtEnemy(e,k,dx/d,dz/d);bits(e.x,e.y+1.1*(e.def.sc||1),e.z,BLEED[e.type]||'#e8e0c8',16,7);cam.shake=.3;thud(.6,300);taOsuma(1,a);taHidasta(.45,.3)}

/* joka ruutu (update, ennen P.actin käsittelyä) */
function taPaivita(dt){
  TA.vastaT=Math.max(0,TA.vastaT-dt);TA.hiiriT+=dt;if(TA.osumaT>0&&(TA.osumaT-=dt)<=0)TA.osumat=0;
  // taistelutila: lähin hyökkäävä vihollinen; sammuu 2,5 s viiveellä
  let e0=null,d0=1e9;for(const e of enemies){if(e.dead||e.gone||(DIFF==='peaceful'&&!e.prov))continue;const d=Math.hypot(e.x-P.x,e.z-P.z)-e.def.rad;if(d<(e.def.boss?26:e.act||e.prov?13:9)&&d<d0){d0=d;e0=e}}
  if(e0&&!P.dead)TA.jaljella=2.5;else TA.jaljella-=dt;TA.paalla=TA.jaljella>0&&!P.dead&&taLyomaase();TA.lahin=e0;if(TA.paalla&&d0<8)tip('taistelu');
  const a=P.act;if(!a||P.dead)return;
  if(a.kind==='vaisto'){const u=clamp(a.t),v=TA_VAISTO.nopeus*(u<.7?1:lerp(1,.25,(u-.7)/.3));siirryP(Math.sin(P.face)*v*dt,Math.cos(P.face)*v*dt)}
  else if(a.syoksy&&!a.hit&&!a.syoksy.dead){const e=a.syoksy,dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz)||1,vali=d-(e.def.rad+1.25);P.face=Math.atan2(dx,dz);
    if(vali>0){const jalj=Math.max(.05,(a.hitT-a.t)*a.dur),v=Math.min(17,vali/jalj*1.25);const s=Math.min(vali,v*dt);siirryP(dx/d*s,dz/d*s)}}
  if(TA.jono&&((taIskuK(a.kind)&&a.t>.74)||(a.kind==='vastaisku'&&a.t>.5)||(a.kind==='vaisto'&&a.t>.85))){P.act=null;TA.jono=false;primary()}
}

/* kamera: updCam kysyy asetukset täältä */
const TA_KAM={dist:6.5,olka:0,kork:1.65,yaw:0,pitch:0,px:0,py:0,pz:0};
// Kuinka kauas pisteestä (x,z) näkee suuntaan (dx,dz) ennen puuta tai kiveä (enintään l)
function taVapaa(x,z,dx,dz,l){let m=l;const koe=(ox,oz,r)=>{const ax=ox-x,az=oz-z,u=ax*dx+az*dz;if(u<.6||u-r>m)return;const s2=ax*ax+az*az-u*u;if(s2<r*r)m=Math.min(m,Math.max(1.6,u-Math.sqrt(r*r-s2)-.25))};
  for(const t of trees)if(t.alive&&!t.fall&&Math.abs(t.x-x)<l+2&&Math.abs(t.z-z)<l+2)koe(t.x,t.z,(t.type?.55:.95)*t.s);
  for(const q of rocks)if(q.alive&&q.s[1]>1.2&&Math.abs(q.x-x)<l+3&&Math.abs(q.z-z)<l+3)koe(q.x,q.z,q.r*(.55+.45*q.hp/q.max));return m}
const taTaakse=(kulma,l)=>taVapaa(P.x,P.z,-Math.sin(kulma),-Math.cos(kulma),l);
function taKamera(dt){const K=TA_KAM,ota=TA.kamera&&TA.paalla,lp=P.act&&taLopetusK(P.act.kind)&&TA.kamera,pomo=TA.lahin&&TA.lahin.def.boss?clamp((TA.lahin.def.sc||1)/4):0;
  TA.k+=((ota?1:0)-TA.k)*(1-Math.exp(-dt*(ota?3.2:1.8)));TA.lop+=((lp?1:0)-TA.lop)*(1-Math.exp(-dt*(lp?7:3)));if(TA.k<.001)TA.k=0;if(TA.lop<.001)TA.lop=0;
  // pehmeä seuranta: syöksyissä kamera tulee hieman perässä (teleportti: hyppää heti)
  const f=1-Math.exp(-dt*11);if(Math.hypot(P.x-TA.px,P.z-TA.pz)>7||!running){TA.px=P.x;TA.py=P.y;TA.pz=P.z}else{TA.px+=(P.x-TA.px)*f;TA.py+=(P.y-TA.py)*f;TA.pz+=(P.z-TA.pz)*f}
  // kuva-ala: painopiste hieman lähintä vihollista kohti
  let tx=0,tz=0;const e=TA.lahin;if(e&&TA.k>0){const dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz)||1,m=Math.min(d*.22,1.3+pomo);tx=dx/d*m;tz=dz/d*m}
  const g=1-Math.exp(-dt*3);TA.ex+=(tx-TA.ex)*g;TA.ez+=(tz-TA.ez)*g;
  const k=TA.k;K.px=lerp(P.x,TA.px,k)+TA.ex*k;K.py=lerp(P.y,TA.py,k);K.pz=lerp(P.z,TA.pz,k)+TA.ez*k;
  K.dist=cam.dist*lerp(1,lerp(.7,1.05,pomo),k)*lerp(1,.72,TA.lop);K.olka=1.15*k*(1-TA.lop*.55);K.kork=lerp(1.65,1.72,k)+pomo*.5*k;K.yaw=.62*TA.lop*(TA.lopPuoli||1);K.pitch=-Math.max(0,cam.pitch-.12)*.8*TA.lop+.03*k;
  // esteet: vain taistelussa, pehmeästi (tavallinen kamera toimii kuten ennen)
  if(k>0){const vapaa=taVapaa(K.px,K.pz,-Math.sin(cam.yaw+K.yaw),-Math.cos(cam.yaw+K.yaw),K.dist+.5);const kerr=Math.min(1,vapaa/K.dist);TA.este+=(kerr-TA.este)*(1-Math.exp(-dt*(kerr<TA.este?14:3)));K.dist*=lerp(1,TA.este,k);K.olka*=lerp(1,clamp(TA.este*1.2-.2),k)}else TA.este=1;
  // jos hiiri on levossa ja uhkaava vihollinen jää kuvan ulkopuolelle, kamera kääntyy rauhallisesti sitä kohti
  if(ota&&e&&TA.hiiriT>1.1&&(e.act||e.def.boss)&&!P.act){const ero=angD(Math.atan2(e.x-P.x,e.z-P.z),cam.yaw);if(Math.abs(ero)>.65)cam.yaw+=clamp(ero,-1.2,1.2)*dt*1.3}
  const sy=P.act&&P.act.syoksy&&!P.act.hit?1:0,fov=60-3*k+sy*4*k-10*TA.lop;TA.fov+=(fov-TA.fov)*(1-Math.exp(-dt*9));
  // lähileikkaus: oksat ja viholliset kameran ja pelaajan välissä eivät peitä kuvaa (maa ei saa leikkautua, siksi korkeusraja)
  puuPeiteU.value=k>.02?(K.dist+1+TA.lop*2.5)*k:0;
  const maa=camera.position.y-Math.max(H(camera.position.x,camera.position.z),0),lahi=k>.02?lerp(.1,clamp(Math.min(K.dist*.5,maa*.95),.1,2.6),k):.1;
  if(Math.abs(camera.fov-TA.fov)>.02||Math.abs(camera.near-lahi)>.02){camera.fov=TA.fov;camera.near=lahi;camera.updateProjectionMatrix()}
  return K}
function taKameraNapit(){const el=$('ptkam');if(!el)return;el.innerHTML='';for(const[v,n,d]of [[true,'Taistelukamera','Kamera siirtyy taistelussa olan taakse ja lähemmäs.'],[false,'Tavallinen kamera','Kamera pysyy samassa paikassa koko ajan.']]){
  const b=document.createElement('button');b.type='button';b.className='alt'+(v===TA.kamera?' on':'');b.setAttribute('aria-pressed',v===TA.kamera);const bb=document.createElement('b');bb.textContent=n;const sm=document.createElement('small');sm.textContent=d;b.append(bb,sm);
  b.onclick=()=>{TA.kamera=v;try{localStorage.setItem('pp-tkam',v?'1':'0')}catch(e){}taKameraNapit()};el.appendChild(b)}}
taKameraNapit();

/* HUD: uhkamerkit vihollisten päällä, osumasarja */
const taV=new T.Vector3(),taMerkit=[];for(let i=0;i<6;i++){const d=document.createElement('div');d.className='uhka';d.hidden=true;$('uhat').appendChild(d);taMerkit.push(d)}
let taSarjaT='';
function taHud(){let n=0;if(!P.dead)for(const e of enemies){if(n>=taMerkit.length)break;if(e.dead||e.gone)continue;let laji='';
    const t=taOsumaan(e);if(e.horju>0)laji='horju';else if(t!==null&&t<taIkkuna()+.22&&taUhkaa(e,1)&&['melee','spin','pounce','swoop','stomp','leap','charge'].includes(e.act.a.kind))laji=taTorjuttava(e,e.act.name,e.act.a)?(t<taIkkuna()?'nyt':'tulossa'):'puna';
    if(!laji)continue;const sc=e.def.sc||1;taV.set(e.x,e.y+(e.yOff||0)+Math.min(5.2,(e.def.quad||e.def.spider||e.def.slime||e.def.fly?1.35:2.15)*sc)+.25,e.z).project(camera);if(taV.z>1||Math.abs(taV.x)>1.05||Math.abs(taV.y)>1.1)continue;
    const m=taMerkit[n++];m.hidden=false;m.className='uhka '+laji;m.style.transform=`translate(${((taV.x+1)/2*innerWidth).toFixed(1)}px,${(Math.max(.05,(1-taV.y)/2)*innerHeight).toFixed(1)}px)`}
  for(;n<taMerkit.length;n++)taMerkit[n].hidden=true;
  const s=TA.osumat>1?String(TA.osumat):'';if(s!==taSarjaT){taSarjaT=s;const el=$('sarja');el.hidden=!s;$('sarjan').textContent='×'+s;el.classList.toggle('valmis',TA.osumat>=6);el.classList.remove('isku');void el.offsetWidth;el.classList.add('isku')}}
