/* Ruoanlaitto nuotiolla ja aterioiden vaikutukset.
 *
 * - Nuotion vieressä E avaa ruoanlaiton (sama ikkuna kuin valmistus, #craft). Yksi ruoka kypsyy kerrallaan per nuotio, myös
 *   silloin kun pelaaja kävelee pois. Ruoka ei pala. Valmis ruoka otetaan reppuun E:llä.
 * - Ateria parantaa heti ja antaa ajallisen hyödyn (P.ateria={id,t}). Yksi ateria vaikuttaa kerrallaan, uusi korvaa vanhan.
 *   Nälkää ei ole: ruoka on palkinto, ei pakko. Raaka liha ja marjat toimivat Q:lla kuten ennenkin, ilman hyötyä.
 * - Hyödyt luetaan ruokaTeho('regen'|'st'|'isku'|'suoja')-funktiolla: loop.js (terveys, kestävyys, nuolet), player.js
 *   (weaponDmg, hurtPlayer).
 * - Moninpelissä kypsyvä ruoka on jokaisen oma, kuten sulatusuunissa. */
// regen = terveyttä/s lisää, st = kestävyyden palautumisen kerroin, isku = vahingon kerroin, suoja = saadun vahingon kerroin
const RUOAT={
  paisti:{n:'Paistettu liha',nn:'paistettua lihaa',d:'Parantaa 50 · terveys palautuu nopeammin 4 minuuttia',c:{liha:1},hp:50,s:240,kypsyy:10,regen:1.5,vari:'#7a4422'},
  marjakeitto:{n:'Marjakeitto',nn:'marjakeittoa',d:'Parantaa 35 · kestävyys palautuu nopeammin 4 minuuttia',c:{marja:4},hp:35,s:240,kypsyy:12,st:1.35,vari:'#a01834',pata:1},
  lihapata:{n:'Lihapata',nn:'lihapataa',d:'Parantaa 80 · terveys ja kestävyys palautuvat nopeammin 5 minuuttia',c:{liha:2,marja:3},hp:80,s:300,kypsyy:18,regen:1.5,st:1.35,vari:'#8a4a24',pata:1},
  pihkapaisti:{n:'Pihkapaisti',nn:'pihkapaistia',d:'Parantaa 60 · iskusi ovat 15 % vahvempia 5 minuuttia',c:{liha:2,pihka:1},hp:60,s:300,kypsyy:16,isku:1.15,vari:'#b0641c'},
  luuliemi:{n:'Luuliemi',nn:'luulientä',d:'Parantaa 80 · saat 15 % vähemmän vahinkoa 5 minuuttia',c:{liha:2,janne:1},hp:80,s:300,kypsyy:18,suoja:.85,vari:'#d0b070',pata:1},
  suokeitto:{n:'Suokeitto',nn:'suokeittoa',d:'Parantaa 100 · iskut 15 % vahvempia ja vahinko 15 % pienempi 6 minuuttia',c:{liha:3,limahyytelo:2},hp:100,s:360,kypsyy:22,isku:1.15,suoja:.85,vari:'#5f9a34',pata:1}};
const RUOKA_ID=Object.keys(RUOAT);   // heikoimmasta parhaaseen
for(const k of RUOKA_ID){const r=RUOAT[k];inv[k]=0;NAMES[k]=r.nn;LABEL[k]=r.n;DOT[k]=r.vari;
  // pudonneen tavaran ja arkun kuvakkeen malli: paisti on lihapala, muut puukulhossa
  IT[k]=r.pata?[(()=>{const p=[[0,0],[.12,0],[.2,.09],[.22,.16],[.19,.16],[.17,.12],[0,.12]].map(a=>new T.Vector2(a[0],a[1]));return new T.LatheGeometry(p,16)})(),M(r.vari,{roughness:.45}),.02]:[new T.SphereGeometry(.16,12,9),M(r.vari,{roughness:.4}),.12]}
Object.assign(TIPS,{
  build_fire:'Tuli lämmittää ja parantaa haavat. Paina nuotion vieressä E, niin voit laittaa ruokaa. Kypsä ateria antaa voimia moneksi minuutiksi.',
  item_liha:'Lihaa! Voit syödä sen raakana Q-näppäimellä, mutta nuotiolla paistettuna se parantaa enemmän ja antaa voimia.',
  ateria:'Hyvä ateria! Sen vaikutus ja jäljellä oleva aika näkyvät terveyspalkin alla. Vain yksi ateria vaikuttaa kerrallaan.'});

const KEITTO={};let keittoB=null;   // bKey -> {r: ruoan id, t: kypsyys 0..1}
const ruokaTeho=k=>{const a=P.ateria&&RUOAT[P.ateria.id];return a&&a[k]!==undefined?a[k]:k==='regen'?0:1};
const ruokaAika=()=>{const s=Math.ceil(P.ateria.t);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const ruokaTila=()=>P.ateria?`Ateria: ${RUOAT[P.ateria.id].n} (${ruokaAika()})`:'';
const keittoNuotio=()=>{let n=null,nd=2.4;for(const b of fires){const d=Math.hypot(b.x-P.x,b.z-P.z);if(d<nd){nd=d;n=b}}return n};

function syoAteria(id){const r=RUOAT[id];if(!r||!(inv[id]>0)||P.dead)return;inv[id]--;P.hp=Math.min(100,P.hp+r.hp);P.ateria={id,t:r.s};
  toast('Söit: '+r.n);aani('syo')||snd(500,.1,'sine',.1,1.4);tip('ateria');dirty=true;refreshTools()}
/* Q: ilman voimassa olevaa ateriaa syödään paras ateria. Muuten parannetaan raakaruoalla, jottei hyöty vaihdu vahingossa. */
function eat(){const omat=RUOKA_ID.filter(k=>inv[k]>0);
  if(!P.ateria&&omat.length){syoAteria(omat[omat.length-1]);return}
  if(P.hp>=100){toast(P.ateria?'Olet kylläinen ja terve':'Terveytesi on jo täynnä');return}
  if(inv.liha){inv.liha--;P.hp=Math.min(100,P.hp+30);toast('Söit lihaa (+30)')}
  else if(inv.marja){inv.marja--;P.hp=Math.min(100,P.hp+15);toast('Söit marjan (+15)')}
  else if(omat.length){syoAteria(inv[P.ateria.id]>0?P.ateria.id:omat[omat.length-1]);return}
  else{toast('Sinulla ei ole ruokaa');return}
  aani('syo')||snd(500,.1,'sine',.1,1.4);dirty=true;refreshTools()}

/* Kypsyvä ruoka nuotion päällä: varras tai pata. Rakennetaan vasta, kun ruokaa laitetaan. */
function keittoMalli(b,id){const u=b.g.userData;if(u.keitto){if(u.keitto.id===id)return u.keitto;b.g.remove(u.keitto.g);for(const f of b.flames)f.position.y=.25+f.geometry.parameters.height/2;u.keitto.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});u.keitto=null}
  if(!id)return null;const r=RUOAT[id],g=new T.Group(),puu=M('#ffffff',{map:barkTex,roughness:.95}),rauta=M('#2c2c30',{metalness:.7,roughness:.5});
  for(const s of [-1,1]){addTo(g,new T.CylinderGeometry(.03,.045,1.3,6),puu,s*.78,.65,0);const h=addTo(g,new T.CylinderGeometry(.022,.03,.26,5),puu,s*.78+.06,1.36,0);h.rotation.z=-.5;const h2=addTo(g,new T.CylinderGeometry(.022,.03,.26,5),puu,s*.78-.06,1.36,0);h2.rotation.z=.5}
  const v=new T.Group();v.position.y=1.3;g.add(v);addTo(v,new T.CylinderGeometry(.022,.022,1.8,6),puu,0,0,0).rotation.z=PI/2;
  const ruoka=M('#b0403a',{roughness:.5});
  if(r.pata){for(const s of [-1,1])addTo(g,new T.CylinderGeometry(.01,.01,.34,4),rauta,s*.13,1.14,0).rotation.z=s*.5;
    const p=[[0,0],[.2,.02],[.3,.14],[.3,.28],[.26,.36],[.29,.4]].map(a=>new T.Vector2(a[0],a[1])),k=addTo(g,new T.LatheGeometry(p,18),rauta,0,.62,0);k.material.side=T.DoubleSide;
    const c=addTo(g,new T.CircleGeometry(.27,18),ruoka,0,.95,0);c.rotation.x=-PI/2}
  else{   // narulla sidottu paisti: epäsäännöllinen lieriö, päissä luut
    const p=[[0,-.36],[.07,-.35],[.13,-.27],[.185,-.12],[.19,.04],[.165,.2],[.1,.32],[.05,.36],[0,.37]].map(a=>new T.Vector2(a[0],a[1])),l=addTo(v,new T.LatheGeometry(p,14),ruoka,0,0,0);l.rotation.z=PI/2;l.scale.set(1.08,1,.88);
    const naru=M('#cbb58a',{roughness:1});for(const[x,k]of [[-.17,.17],[0,.195],[.15,.18]]){const n=addTo(v,new T.TorusGeometry(k,.011,5,18),naru,x,0,0);n.rotation.y=PI/2;n.scale.set(.9,1.09,1)}
    for(const x of [-.4,.4])addTo(v,new T.SphereGeometry(.045,8,6),M('#e6dcc4'),x,0,0)}
  b.g.add(g);return u.keitto={id,g,v,ruoka,pata:!!r.pata,raaka:col(r.pata?'#8fa0a8':'#b0403a'),kypsa:col(r.vari)}}
function keittoTick(dt){for(const b of fires){const k=bKey(b),d=KEITTO[k];if(!d){if(b.g.userData.keitto)keittoMalli(b,null);continue}
    if(d.t<1){d.t+=dt/RUOAT[d.r].kypsyy;if(d.t>=1){d.t=1;dirty=true;if(Math.hypot(b.x-P.x,b.z-P.z)<25)toast('Ruoka on kypsä: '+RUOAT[d.r].n);snd(880,.15,'sine',.06);if(keittoB===b)renderKeitto()}}
    const m=keittoMalli(b,d.r);m.ruoka.color.copy(m.raaka).lerp(m.kypsa,smooth(0,1,d.t));if(!m.pata&&d.t<1)m.v.rotation.x+=dt*1.1;
    if(m.pata)for(const f of b.flames){const s=f.scale.y=.3+f.scale.y%.3*.5;f.position.y=.25+f.geometry.parameters.height*s/2}}   // matala liekki padan alla
  if(keittoB){const d=KEITTO[bKey(keittoB)],p=$('kpalkki');if(d&&p)p.style.width=Math.round(d.t*100)+'%'}}
function otaRuoka(b){const k=bKey(b),d=KEITTO[k];if(!d||d.t<1)return false;inv[d.r]++;toast('+1 '+RUOAT[d.r].nn);aani('keraa')||snd(660,.2,'sine',.08);delete KEITTO[k];sivuTapahtui('ruoka');dirty=true;refreshTools();return true}
/* E nuotion vieressä (player.js interact): valmis ruoka reppuun, muuten ruoanlaittoikkuna. */
function keittoE(){const b=keittoNuotio();if(!b)return false;if(!otaRuoka(b))avaaKeitto(b);return true}
function keittoKehote(){const b=keittoNuotio();if(!b)return '';const d=KEITTO[bKey(b)];return !d?'E — Laita ruokaa':d.t<1?'Ruoka kypsyy…':'E — Ota ruoka'}
/* Nuotio purettiin (building.js removePiece): kypsä ruoka tai ainekset takaisin reppuun. */
function keittoPura(b){const k=bKey(b),d=KEITTO[k];if(!d)return;if(d.t>=1)inv[d.r]++;else for(const a in RUOAT[d.r].c)inv[a]+=RUOAT[d.r].c[a];delete KEITTO[k];if(keittoB===b)closeCraft()}

function avaaKeitto(b){if(P.dead||overOpen)return;keittoB=b;craftOpen=true;renderKeitto();$('craft').hidden=false;if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}}
function renderKeitto(){if(!keittoB)return;const d=KEITTO[bKey(keittoB)];$('ctitle').textContent='Ruoanlaitto';
  const ain=[...new Set(RUOKA_ID.flatMap(k=>Object.keys(RUOAT[k].c)))].filter(k=>inv[k]>0);
  $('chave').textContent=ain.length?'Sinulla: '+ain.map(k=>`${LABEL[k]} ${inv[k]}`).join(' · '):'Sinulla ei ole aineksia. Sudet pudottavat lihaa, ja pensaista saat marjoja.';
  let h='<h3>Nuotio</h3>';
  if(d){const v=d.t>=1;h+=`<div class="r ${v?'voi':'ei'}"><div><b>${RUOAT[d.r].n}</b><p>${v?'Ruoka on kypsä.':'Ruoka kypsyy…'}</p><div class="fbarw kpal"><div id="kpalkki" style="width:${Math.round(d.t*100)}%"></div></div></div><button data-ota="1" ${v?'':'disabled'}>Ota ruoka</button></div>`}
  else h+='<p class="have">Nuotio on vapaa. Valitse, mitä laitat tulelle.</p>';
  const omat=RUOKA_ID.filter(k=>inv[k]>0);
  if(omat.length){h+='<h3>Valmiit ateriat</h3>';for(const k of omat){const r=RUOAT[k];h+=`<div class="r voi"><div><b>${r.n} ${inv[k]}</b><p>${r.d}</p></div><button data-syo="${k}">Syö</button></div>`}}
  h+='<h3>Reseptit</h3>';
  for(const k of RUOKA_ID){const r=RUOAT[k],can=!d&&has(r.c);
    h+=`<div class="r ${can?'voi':'ei'}"><div><b>${r.n}</b><p>${r.d}</p><div class="c">${Object.keys(r.c).map(a=>`<span class="${(inv[a]||0)>=r.c[a]?'ok':'no'}">${r.c[a]} ${NAMES[a]} (${inv[a]||0})</span>`).join('')}</div></div><button data-keita="${k}" ${can?'':'disabled'}>Laita tulelle</button></div>`}
  $('clist').innerHTML=h}
$('clist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!keittoB)return;const D=b.dataset,k=bKey(keittoB);
  if(D.ota)otaRuoka(keittoB);
  else if(D.syo)syoAteria(D.syo);
  else if(D.keita){const r=RUOAT[D.keita];if(!r||KEITTO[k]||!has(r.c))return;pay(r.c);KEITTO[k]={r:D.keita,t:0};aani('keraa')||snd(220,.2,'triangle',.06);dirty=true;refreshTools()}
  else return;renderKeitto()});

/* Tallennus (ui.js save/applySave) */
const ruokaTalteen=()=>({ateria:P.ateria?[P.ateria.id,Math.round(P.ateria.t)]:0,keitto:KEITTO});
function ruokaLataa(s){if(!s||typeof s!=='object')return;const a=s.ateria;if(Array.isArray(a)&&RUOAT[a[0]]&&+a[1]>0)P.ateria={id:a[0],t:Math.min(+a[1],RUOAT[a[0]].s)};
  if(s.keitto&&typeof s.keitto==='object')for(const k in s.keitto){const d=s.keitto[k];if(d&&RUOAT[d.r])KEITTO[k]={r:d.r,t:clamp(+d.t||0)}}}
