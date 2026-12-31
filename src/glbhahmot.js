/* GLB-viholliset ja korppi: Meshyn mallit susi.glb, peikko.glb, vuoripeikko.glb, luuranko.glb, luusoturi.glb,
 * varjojarl.glb (pomo boss2), kuilupeto.glb (loppupomo boss7), yeti.glb, jaagolemi.glb, korppi.glb ja korppi-lento.glb.
 *
 * Toimii kuten viikinki.js: vanha koodilla piirretty runko (makeWolf / makeHumanoid) jää vihollisen sisään
 * näkymättömänä "varjoluurankona". Pelin muu koodi lukee ja kirjoittaa sitä kuten ennenkin (m.head, m.wrR,
 * m.eye, m.skin, ragdoll-varalla), joten simulaatio ei muutu. Näkyvä malli on GLB:n SkinnedMesh-klooni, jolla
 * on oma AnimationMixer. Klipit sekoitetaan painoilla ja ristihäivytyksellä:
 *  - liike: idle / walk / run (nopeuden mukaan, timeScale jalan luonnollisesta nopeudesta), lähellä combat_idle
 *  - isku: kertaluontoinen klippi, jonka aika lasketaan e.act.t:stä avainpisteillä niin, että klipin osumahetki
 *    osuu ATK[...].hits[0]:aan (kuten VK_AJAT viikingissä)
 *  - aggro alkaa: alert/howl (susi) tai roar (peikko, luuranko) ylävartalolle (liikkuessa) tai koko keholle
 *  - osuma: peikoilla ja luurangoilla hurt-klippi ylävartalolle, sudella proseduraalinen lantion nytkähdys
 *  - kuolema: death-klippi, malli jää paikalleen (ragdollia ei tehdä GLB-viholliselle)
 * Kaukaiset ja näkymän ulkopuoliset viholliset päivittävät mixerin harvemmin tai eivät ollenkaan.
 * Animaatio on vain visuaalinen: täällä ei kutsuta rnd():tä eikä muuteta pelin tilaa (e.x, e.act ...).
 * Jos GLB puuttuu, mitään ei tapahdu ja peli käyttää vanhoja malleja. Malli, joka latautuu kesken pelin,
 * otetaan käyttöön uusille vihollisille; jo olemassa olevat jäävät ennalleen. */
const GH={malli:{},ruutu:0,ft:-1};
// ET-tyyppi -> malli ja muunnelma. sc = GLB-yksikkö -> vanhan rigin yksikkö (ennen m.g.scale:a, joka säilyy).
// Mittakaavat: vanha susi 2,34 u pitkä (GLB 2,3) -> 1. Vanha troll-rigi 1,82 u korkea lepoasennossa, peikko.glb
// idlessä noin 2,25 u -> 0,81. Vanha Vuoripeikko 2,0 u * 2,6 = 5,2 u sarvineen, vuoripeikko.glb idlessä noin
// 5,1 u -> 1/2,6 (eli maailmassa sellaisenaan). Luurangot: vanhan skel-rigin pääpivotti on 1,665 u korkealla ja
// luuranko.glb:n / luusoturi.glb:n pääluu sidosasennossa 1,68 / 1,67 u -> 1 (idlessä GLB-luuranko on kumarassa,
// noin 1,87 u kypärän kanssa, vanha skel 1,88 u). ET:n sc (Luusoturi 1,1, Kasvoton 1,45 venytettynä) säilyy m.g:ssä.
// Kasvoton (stalker, rig 'skel') on sama luuranko.glb lähes mustaksi sävytettynä; ET:n tint ei koske GLB-materiaaleja.
const GH_TYYPIT={
  wolf:{id:'susi',sc:1},
  swolf:{id:'susi',sc:1,savy:'varjo'},
  // Laavakoira (makeWolf('lava')): sama susi punamustaksi sävytettynä, hehku veinTex-kuviolla ja hehkuvat piikit.
  // Mallin UV-atlaksella suonikuvio näyttää laavahalkeamilta, ja klipit (attack = loikka) sopivat sen pounce-iskuun.
  hound:{id:'susi',sc:1,savy:'laava'},
  troll:{id:'peikko',sc:.81},
  btroll:{id:'peikko',sc:.81,savy:'musta'},
  boss1:{id:'vuoripeikko',sc:1/2.6},
  skel:{id:'luuranko',sc:1},
  dskel:{id:'luusoturi',sc:1},
  stalker:{id:'luuranko',sc:1,savy:'kasvoton'},
  // Varjojarl: vanhan jarl-rigin pääpivotti on 1,67 u korkealla (lantio .95 + selkä .06 + pää .66), varjojarl.glb:n
  // pääluu lepoasennossa 1,853 m -> 0,9. Koko malli kruunuineen 2,2 m * 0,9 = 1,98 u (vanha jarl kruunun
  // piikkeihin noin 1,95 u), ET:n sc 2,3 säilyy -> pelissä noin 4,5 m korkea kuten ennenkin.
  boss2:{id:'varjojarl',sc:.9},
  // Huurremaa: vanha yeti-rigi on sarvineen 2,09 u ja golem-rigi piikkeineen 2,03 u korkea; yeti.glb 2,8 m ja
  // jaagolemi.glb 3,0 m -> .75 ja .68. Kidevartija ja Kristallikolossi ovat sama golem violetiksi sävytettynä.
  yeti:{id:'yeti',sc:.75},
  golem:{id:'jaagolemi',sc:.68},
  warden:{id:'jaagolemi',sc:.68,savy:'kide'},
  boss6:{id:'jaagolemi',sc:.68,savy:'kide'},
  // Kuilun Kita: suden luustosta muotoiltu Ryömijän sukulainen (tools/putki/muotoile-kuilunpeto.py), 2,5 m * ET:n sc 2,1
  boss7:{id:'kuilupeto',sc:1}};
const GH_NELI=['susi','kuilupeto'];   // mallit, joilla on suden nelijalkaluusto
// Luut: [pelin nimi]: vaihtoehtoiset nimet (vertailu ilman etuliitettä 'mixamorig', pienillä kirjaimilla, ilman pisteitä)
const GH_LUUT={
  susi:{lantio:['hips'],paa:['head'],kaula:['neck_01','neck1'],leuka:['head_06'],jalka:['frontFootL','frontfootl'],yla:['neck_01']},
  ihminen:{lantio:['Hips'],paa:['Head'],kasi:['RightHand'],jalka:['LeftFoot'],yla:['Spine1']}};
// Iskut: pelin act.name -> vaihtoehdot [klippi, avaimet [[act.t, klipin aika s], ...], varalla]. Vaihtoehto valitaan
// vuorotellen (ei rnd()). Varalla-merkityt käytetään vain, jos mallista puuttuvat muut (Mustan peikon smash ja sweep
// lainataan vuoripeikolta; jos sitä ei ole ladattu, käytetään peikon omia iskuja).
// Avaimet mitattu klipeistä: käden/leuan suurin nopeus = osumahetki.
const GH_ISKUT={
  susi:{bite:[['attack',[[0,.1],[.45,.48],[1,1.08]]],['attack',[[0,.1],[.45,.48],[1,1.08]]],['attack2',[[0,1.05],[.45,1.4],[1,2.1]]]],
    pounce:[['attack',[[0,0],[.3,.2],[.72,.48],[1,1.08]]]]},
  peikko:{swipe:[['swipe',[[0,0],[.6,.53],[1,1.4]]],['swipe2',[[0,0],[.6,.31],[1,.9]]]],
    smash:[['smash',[[0,.5],[.62,1.66],[1,2.7]]],['swipe2',[[0,0],[.62,.31],[1,.9]],1]],
    sweep:[['sweep',[[0,.3],[.6,1.5],[1,1.83]]],['swipe',[[0,0],[.6,.53],[1,1.4]],1]],
    roar:[['roar',[[0,0],[1,2.79]]]]},
  vuoripeikko:{smash:[['smash',[[0,.5],[.62,1.66],[1,2.7]]]],sweep:[['sweep',[[0,.3],[.6,1.5],[1,1.83]]]],
    stomp:[['stomp',[[0,0],[.3,.12],[.7,.33],[1,1.33]]]],throw:[['throw',[[0,2.2],[.62,3.45],[1,4.1]]]],
    roar:[['roar',[[0,0],[1,2.79]]]]},
  // Luurangot (Mixamo-klipit): slash = Right_Hand_Sword_Slash, oikean käden suurin nopeus 0,52 s (14,5 m/s);
  // slash2 = Left_Slash, kaksi lyöntiä (huiput 0,82 s ja 1,37 s), käytetään ensimmäistä: nopea vaihe 0,62..0,92 s,
  // osumahetki sen keskellä 0,77 s. Kasvottoman swipe = slash; leap: miekka nousee pään yli (slash2 1,15..1,2 s)
  // loikan ajaksi ja toinen, alaspäin lyövä isku (1,37 s) osuu laskeutumiseen (hits[0] = 0,72).
  luuranko:{slash:[['slash',[[0,0],[.6,.52],[1,1.15]]]],slash2:[['slash2',[[0,.25],[.58,.77],[1,1.05]]]],
    swipe:[['slash',[[0,0],[.6,.52],[1,1.15]]]],leap:[['slash2',[[0,.9],[.3,1.12],[.62,1.2],[.72,1.37],[1,1.7]]]],
    roar:[['roar',[[0,0],[1,2.79]]]]}};
GH_ISKUT.luusoturi=GH_ISKUT.luuranko;
GH_ISKUT.kuilupeto={bite:GH_ISKUT.susi.bite,leap:GH_ISKUT.susi.pounce,stomp:[['attack2',[[0,1.05],[.7,1.4],[1,2.1]]]],
  bolts:[['howl',[[0,0],[.6,.55],[1,1.02]]]],summon:[['howl',[[0,0],[.6,.55],[1,1.02]]]],roar:[['howl',[[0,0],[.3,.4],[.8,.65],[1,1.02]]]]};
// Leuan lisäkierto (rad, + = auki) iskun ajan mukaan mixerin asennon päälle; mallin leuka on lepoasennossa 33° auki
const GH_LEUKA={bite:[[0,-.3],[.35,.3],[.45,.3],[.53,-.5],[.7,-.45],[1,-.3]],leap:[[0,-.3],[.3,.3],[.68,.3],[.76,-.45],[1,-.3]],roar:[[0,-.3],[.2,.35],[.8,.35],[1,-.3]],
  bolts:[[0,-.3],[.4,.3],[.7,.35],[1,-.3]],charge:[[0,-.3],[.25,.25],[.85,.25],[.95,-.45],[1,-.3]]};GH_LEUKA.summon=GH_LEUKA.bolts;
// Varjojarl (ATK: combo dur 2,1 hits .28/.54/.84; spin 1,7 .35-.8; bolts 1,3 .6; summon 1,6 .6; leap 1,6 .72).
// Mitattu varjojarl.glb:stä (käsien nopeus 60 Hz:llä): combo = Triple_Combo_Attack, oikean käden huiput 0,75 s
// (14,8 m/s), 1,52 s (15,5) ja 2,25 s (14,6) -> kolme iskua osuvat kolmeen osumaan. spin = Axe_Spin_Attack: valmistelu
// 0..0,3 s, yksi kierros (lantio -360° pystyakselin ympäri) 0,3..2,0 s, nopein 0,5..1,1 s. bolts = Charged_Spell_Cast:
// kädet ylös 0,2..0,4 s, heitto eteen ja alas 0,62 s (9,1 m/s), kyykky, kädet ylös 1,75 s. summon = mage_soell_cast:
// oikea käsi nousee 0,5..0,8 s (huippu 0,58 s), ylhäällä 0,8..1,0 s. leap = Jump_and_Slam_Back_Down: kyykky
// 0,2..0,4 s, ponnistus 0,55 s, sukellus ilmassa 0,6..1,2 s, kierähdys ja kyykky 1,3..2,0 s (käsi maassa 2,0 s), nousee
// 2,0..2,7 s. Klippi päättyy noin 169° käännettynä: kierto kumotaan latauksessa (GH_KORJAA). roar = Zombie_Scream.
GH_ISKUT.varjojarl={combo:[['combo',[[0,.1],[.28,.77],[.54,1.52],[.84,2.27],[1,2.75]]]],
  spin:[['spin',[[0,0],[.2,.3],[.85,1.1],[1,2]]]],bolts:[['bolts',[[0,.1],[.6,.62],[1,1.55]]]],
  summon:[['summon',[[0,0],[.6,.85],[1,2]]]],leap:[['leap',[[0,.1],[.3,.55],[.72,1.85],[1,2.7]]]],
  roar:[['roar',[[0,0],[1,2.79]]]]};
// Yeti ja jäägolemi: samat kirjastoklipit kuin peikoilla, osumahetket mitattu uudelleen (oikean käden huiput: swipe
// 0,52 s, smash 1,65 s, sweep 1,52 s, throw 3,47 s). Kolossin salamat lähtevät käden iskusta ja kutsu on karjaisu.
GH_ISKUT.yeti={swipe:[['swipe',[[0,0],[.6,.53],[1,1.4]]]],smash:GH_ISKUT.vuoripeikko.smash,roar:GH_ISKUT.peikko.roar};
GH_ISKUT.jaagolemi={swipe:GH_ISKUT.yeti.swipe,smash:GH_ISKUT.vuoripeikko.smash,sweep:GH_ISKUT.vuoripeikko.sweep,stomp:GH_ISKUT.vuoripeikko.stomp,
  throw:GH_ISKUT.vuoripeikko.throw,bolts:[['swipe',[[0,0],[.6,.53],[1,1.4]]]],summon:GH_ISKUT.peikko.roar,roar:GH_ISKUT.peikko.roar};
// Ylävartalon reaktio aggron alkaessa: [klippi, kesto s]
const GH_AGGRO={susi:[['howl',1],['alert',1.6]],peikko:[['roar',2.2]],luuranko:[['roar',2.4]]};
const ghLaji=id=>GH_NELI.includes(id)?'susi':id==='luuranko'||id==='luusoturi'||id==='varjojarl'?'luuranko':'peikko';
// Muunnelmien sävyt: [värin kerroin, hehku, hehkun voimakkuus, hehkukuvio mallin omasta tekstuurista (muuten veinTex)]
const GH_SAVYT={varjo:['#3a3a4c','#000000',0],laava:['#5a3424','#ff4a00',1.3],musta:['#3c3e46','#000000',0],kasvoton:['#1c1c22','#000000',0],kide:['#b48cff','#7a3cff',.35,1]};
// Hehkuvat silmät tekstuurin silmien päälle (GLB:n koordinaatit lepoasennossa, +Z eteen, mitattu säteellä): [x, y, z, säde, keskilinjan x]
const GH_SILMAT={susi:[.085,1.2,.925,.02],kuilupeto:[.122,1.98,1.015,.03],peikko:[.09,2.063,.285,.024],vuoripeikko:[.166,4.377,.625,.045],
  luuranko:[.037,1.83,.075,.018],luusoturi:[.044,1.783,.085,.02],varjojarl:[.041,2.003,.138,.02],
  yeti:[.048,2.403,.525,.018,-.062],jaagolemi:[.058,2.505,.532,.02,.012]};
// Aseen pistorasia käsiluussa: [etäisyys luuta pitkin, varren suunta luun koordinaatistossa]. Peikkojen nuija kulkee
// nyrkin läpi luun +X-suuntaan. Luurankojen Mixamo-käsissä miekka on luun -X-suuntaan kuten viikingillä (tarkistettu
// walk-, combat_idle- ja slash-klipeistä: kävellessä terä osoittaa eteen alas, iskussa terä on pystyssä iskun edellä).
const GH_ASE={peikko:[.08,[1,0,0]],vuoripeikko:[.16,[1,0,0]],jaagolemi:[.12,[1,0,0]],luuranko:[.06,[-1,0,0]],luusoturi:[.06,[-1,0,0]],
  // Varjojarl: nyrkin poikkiakseli (peukalon puoli) on luun (+X+Z)/√2. Pelkällä sillä terä osoittaa slash-klipissä
  // suoraan alas ja comboissa pystyyn; kallistus 45° sormien suuntaan (+Y) vie terän iskuissa ulospäin vartalosta
  // (olkapää->käsi-suunnan pistetulo 0,6..0,8 slash-, combo- ja spin-iskuissa), kävellessä eteen ja hieman alas.
  varjojarl:[.07,[.5,.7071,.5]]};
// Klippikorjaukset latauksessa: [klippi, kierto pystyakselin ympäri (rad) klipin ajan funktiona]. Lantion kierto ja
// sijainti kierretään mallin origon (jalkojen) ympäri. Varjojarlin leap kääntyy kierähdyksen jälkeen noin 169°
// (mitattu lantion kierrosta: 0..1,2 s kallistus eteen, 1,6..2,4 s kääntyminen): kumotaan kierähdyksen aikana,
// jotta isku päättyy kasvot pelaajaan päin eikä paluu idleen pyörähdä.
const GH_KORJAA={varjojarl:[['leap',t=>2.95*smooth(1.1,2.3,t)]]};
// Hehkuvat halkeamat: tekstuurin violetit pikselit (sävy 235..300°, kylläisyys >= 0,22, kirkkaus >= 0,35) emissiiviseksi
// kartaksi (1024², 2x2 maksimi). [hehkun väri, voimakkuus]. Nopea-grafiikalla ei käytetä.
const GH_HALKEAMAT={varjojarl:['#b060ff',1.6]};
const ghNimi=n=>String(n||'').replace(/^mixamorig[:_]?/i,'').replace(/[.:]/g,'').toLowerCase();
function ghEtsi(root,nimet){let l=null;for(const n of nimet){const k=ghNimi(n);root.traverse(o=>{if(!l&&o.isBone&&ghNimi(o.name)===k)l=o});if(l)break}return l}
const ghAika=(k,t)=>{if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<=k[i][0]){const a=k[i-1],b=k[i];return lerp(a[1],b[1],(t-a[0])/(b[0]-a[0]))}return k[k.length-1][1]};
const ghKuori=(t,sis,ulos)=>clamp(t/sis)*clamp((1-t)/ulos);

// Valmistelu kerran mallia kohden: klipit (jaettuna ylä- ja alaosaan), luonnolliset nopeudet, jaettu bounding sphere.
function ghValmistele(id,g){
  const scene=g&&g.scene;if(!scene||!g.animations||!g.animations.length)return null;
  let mesh=null;scene.traverse(o=>{if(o.isSkinnedMesh&&!mesh)mesh=o});if(!mesh)return null;
  const laji=GH_NELI.includes(id)?'susi':'ihminen',L=GH_LUUT[laji];
  for(const k of ['lantio','paa','jalka'])if(!ghEtsi(scene,L[k]))throw new Error('luu puuttuu: '+k);
  scene.updateMatrixWorld(true);
  const yla=new Set(),y0=ghEtsi(scene,L.yla);if(y0)y0.traverse(o=>yla.add(o.name));
  const korj=GH_KORJAA[id]||[],lantio0=ghEtsi(scene,L.lantio);
  const klipit={};for(const c0 of g.animations){const kk=korj.find(k=>k[0]===c0.name.toLowerCase());klipit[c0.name.toLowerCase()]=ghJaa(kk?ghKierra(c0,lantio0.name,kk[1]):c0,yla)}
  if(!klipit.idle)return null;
  // Skinnatun verkon rajaus on lepoasennon mukainen: kasvatetaan, ettei animaatio leikkaudu näkymän reunalla.
  const geo=mesh.geometry;if(!geo.boundingSphere)geo.computeBoundingSphere();geo.boundingSphere.radius*=1.6;
  const M_={id,laji,gltf:g,klipit,yla,L,lantioY:ghEtsi(scene,L.lantio).position.y};
  const testi=vkKloonaa(scene),jalka=ghEtsi(testi,L.jalka);
  M_.vWalk=vkNopeus(testi,klipit.walk&&klipit.walk.k,jalka)||1.2;M_.vRun=vkNopeus(testi,klipit.run&&klipit.run.k,jalka)||4;
  M_.vCharge=vkNopeus(testi,klipit.charge&&klipit.charge.k,jalka)||M_.vRun;
  if(GH_HALKEAMAT[id]&&mesh.material&&mesh.material.map&&!(typeof GFX_K!=='undefined'&&GFX_K==='nopea'))try{M_.halkeamat=ghHalkeamat(mesh.material.map)}catch(e){console.info('Hehkukarttaa ei voitu tehdä: '+e.message)}
  return M_}
// Lantion kierto pystyakselin ympäri klipin ajan funktiona (kopio klipistä; malli on siivottu, joten Armature-juuri on
// identiteetti ja lantion vanhemman koordinaatisto = mallin koordinaatisto).
function ghKierra(c0,lantio,f){const c=c0.clone(),q=new T.Quaternion(),r=new T.Quaternion(),Y=new T.Vector3(0,1,0),v=new T.Vector3();
  for(const t of c.tracks){if(t.name!==lantio+'.quaternion'&&t.name!==lantio+'.position')continue;const n=t.name.endsWith('quaternion')?4:3,a=t.values=t.values.slice();
    for(let i=0;i<t.times.length;i++){r.setFromAxisAngle(Y,f(t.times[i]));
      if(n===4){q.fromArray(a,i*4);q.premultiply(r);q.toArray(a,i*4)}else{v.fromArray(a,i*3);v.applyQuaternion(r);v.toArray(a,i*3)}}}
  return c}
// Emissiivinen kartta tekstuurin violeteista pikseleistä (halkeamat). Puolikas resoluutio, 2x2-maksimi, ettei ohuet
// viivat katoa. Ei-violetit pikselit mustia.
function ghHalkeamat(map){const im=map.image,W=im.width,H=im.height;if(!W||!H)return null;
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,W,H).data;
  const w=W>>1,h=H>>1,o=document.createElement('canvas');o.width=w;o.height=h;const ox=o.getContext('2d'),od=ox.createImageData(w,h);let n=0;
  for(let y=0;y<H;y++)for(let x2=0;x2<W;x2++){const k=(y*W+x2)*4,r=d[k],g=d[k+1],b=d[k+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mx<90||mx-mn<.22*mx)continue;
    let hu=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4;hu=(hu*60+360)%360;if(hu<235||hu>300)continue;
    const j=((y>>1)*w+(x2>>1))*4,a=Math.min(255,(mx-mn)/mx*2*255);if(a>od.data[j]){od.data[j]=od.data[j+1]=od.data[j+2]=a;od.data[j+3]=255;n++}}
  for(let j=3;j<od.data.length;j+=4)od.data[j]=255;ox.putImageData(od,0,0);
  const t=new T.CanvasTexture(o);t.flipY=map.flipY;t.encoding=T.sRGBEncoding;t.anisotropy=ANI;return n?t:null}
function ghJaa(c0,yla){const c=c0.clone(),nimi=c.name.toLowerCase();
  c.tracks=c.tracks.filter(t=>!(t.name.endsWith('.scale')&&t.values.every(v=>Math.abs(v-1)<1e-3)));
  const tn=t=>t.name.slice(0,t.name.lastIndexOf('.'));
  return{k:c,y:new T.AnimationClip(nimi+'_y',c.duration,c.tracks.filter(t=>yla.has(tn(t)))),a:new T.AnimationClip(nimi+'_a',c.duration,c.tracks.filter(t=>!yla.has(tn(t))))}}
// Mustalle peikolle lainataan smash ja sweep vuoripeikolta (sama Mixamo-luusto, lantion sijainti skaalataan).
function ghLainaa(M_,lahde,nimet){for(const n of nimet){if(M_.klipit[n]||!lahde.klipit[n])continue;const c=lahde.klipit[n].k.clone(),k=M_.lantioY/lahde.lantioY;
  for(const t of c.tracks)if(t.name.endsWith('.position'))for(let i=0;i<t.values.length;i++)t.values[i]*=k;
  M_.klipit[n]=ghJaa(c,M_.yla)}}

// Pistorasia luuhun (vanhan ranne-pivotin akselit, vanhan rigin yksiköt), kuten vkRasia viikingissä. Peikkojen
// Meshy-riggien käsiluussa nuijan varsi kulkee nyrkin läpi luun +X-suuntaan (viikingillä -X): tarkistettu
// sweep- ja smash-klipeistä, joissa nuijan pää osuu maahan iskun hetkellä.
// Jos varren suunta ei ole kohtisuorassa luuta vastaan (Varjojarl), Y oikaistaan kohtisuoraksi.
function ghRasia(luu,S,y,z){const r=new T.Group(),Z=new T.Vector3(...(z||[1,0,0])).normalize(),Y=new T.Vector3(0,-1,0);Y.addScaledVector(Z,-Y.dot(Z)).normalize();
  r.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(Y,Z),Y,Z));r.position.set(0,y,0);r.scale.setScalar(1/S);luu.add(r);return r}
// Kiinnittää esineen luuhun GLB:n lepoasennon mallikoordinaateissa (p) annetulla mallin suuntaisella kierrolla.
function ghKiinnita(skel,luu,obj,p,S){const i=skel.bones.indexOf(luu),inv=skel.boneInverses[i],m=new T.Matrix4().copy(inv),pos=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
  const w=new T.Matrix4().compose(p,obj.quaternion,new T.Vector3(1/S,1/S,1/S));m.multiply(w);m.decompose(pos,q,s);obj.position.copy(pos);obj.quaternion.copy(q);obj.scale.copy(s);luu.add(obj);return obj}

// Spawn: vaihtaa vihollisen näkyvän mallin GLB:ksi, jos malli on valmis. Ei muuta pelin tilaa.
function ghPuku(type,m){const tp=GH_TYYPIT[type];if(!tp||!m||m.glb)return false;const M_=GH.malli[tp.id];if(!M_)return false;
  try{
    if(tp.savy==='musta'&&GH.malli.vuoripeikko)ghLainaa(M_,GH.malli.vuoripeikko,['smash','sweep']);
    const malli=vkKloonaa(M_.gltf.scene),juuri=new T.Group(),S=tp.sc;juuri.scale.setScalar(S);juuri.add(malli);
    let mesh=null;const mats=[],sv=tp.savy?GH_SAVYT[tp.savy]:null;
    malli.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh&&!mesh)mesh=o;
      o.material=Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone();
      for(const x of [].concat(o.material)){x.metalness=0;x.metalnessMap=null;x.roughness=Math.max(x.roughness,.75);if(x.map)x.map.anisotropy=ANI;
        if(sv){x.color.multiply(col(sv[0]));x.emissive=col(sv[1]);x.emissiveIntensity=1;if(sv[2]){x.emissiveMap=sv[3]?x.map:typeof veinTex!=='undefined'?veinTex:null;x.emissiveIntensity=sv[2]}}
        // Halkeamien hehku: emissiivinen kartta peittää muun pinnan, joten osumavälähdys lisätään varjostimessa erikseen.
        if(M_.halkeamat&&o.isSkinnedMesh){const hk=GH_HALKEAMAT[M_.id],u={value:new T.Color(0,0,0)};x.emissiveMap=M_.halkeamat;x.emissive=col(hk[0]);x.emissiveIntensity=hk[1];x.userData.valahdys=u;
          x.onBeforeCompile=sh=>{sh.uniforms.ghValahdys=u;sh.fragmentShader='uniform vec3 ghValahdys;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance+=ghValahdys;')};
          x.customProgramCacheKey=()=>'ghHalkeamat'}
        x.userData.e0=x.emissive.clone();x.userData.glb=true;mats.push(x)}}});
    const luu={};for(const k in M_.L)luu[k]=ghEtsi(malli,M_.L[k]);
    const mixer=new T.AnimationMixer(malli),toim={};
    for(const n in M_.klipit){const c=M_.klipit[n],t={};for(const h of ['y','a']){const a=mixer.clipAction(c[h]);a.enabled=false;a.setEffectiveWeight(0);a.play();
        if(!/^(idle|walk|run|combat_idle|charge)$/.test(n))a.paused=true;t[h]=a}toim[n]=t}
    const skel=mesh.skeleton;
    // silmät: vanhan rungon silmämateriaali (m.eye), joten iskun välähdys ja kuoleman sammuminen toimivat ennallaan
    const se=GH_SILMAT[M_.id];if(se&&m.eye&&luu.paa){const geo=new T.SphereGeometry(se[3],8,6);
      for(const s of [-1,1]){const o=new T.Mesh(geo,m.eye);ghKiinnita(skel,luu.paa,o,new T.Vector3((se[4]||0)+s*se[0],se[1],se[2]),1)}}
    // varjosuden ja laavakoiran selkäpiikit selän pinnalle (haetaan verkon ylimmät kärkipisteet keskilinjalla)
    if(M_.id==='susi'&&tp.savy){const pm=tp.savy==='laava'?M('#1a0a04',{emissive:col('#ff5a00'),emissiveIntensity:1.2}):M('#0c0c10',{roughness:.6}),cg=new T.ConeGeometry(.05,tp.savy==='laava'?.3:.22,5);
      const selka=ghSelka(mesh.geometry),ketju=['hips','spine_02','spine2','spine_05','spine_06','chest','neck_01'].map(n=>ghEtsi(malli,[n])).filter(Boolean);
      for(let k=0;k<5;k++){const z=.55-k*.22,y=selka(z);if(y==null)continue;const p=new T.Vector3(0,y-.02,z);
        let paras=ketju[0],pd=1e9;for(const b of ketju){const bp=new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(skel.boneInverses[skel.bones.indexOf(b)]).invert()),d=Math.abs(bp.z-z);if(d<pd){pd=d;paras=b}}
        const o=new T.Mesh(cg,pm);o.castShadow=true;o.rotation.x=-.4;ghKiinnita(skel,paras,o,p,1)}}
    // nuija (Musta peikko, Vuoripeikko) tai miekka (luurangot) vanhasta ranteesta käsiluuhun; heitettävä kivi kiinnittyy samaan rasiaan
    let kasi=null;if(luu.kasi){const ase=GH_ASE[M_.id]||GH_ASE.peikko;kasi=ghRasia(luu.kasi,S,ase[0],ase[1]);if(m.club)kasi.add(m.club);if(m.sword)kasi.add(m.sword);m.kasi=kasi}
    (m.body||m.hips).visible=false;m.g.add(juuri);
    // Varjojarl nousee haudasta: malli on aluksi maan alla ja nousee ensimmäisen karjaisun (roar) aikana.
    const nousu=type==='boss2'?2.25*S:0;juuri.position.y=-nousu;
    m.glb={M:M_,juuri,malli,luu,mixer,toim,mats,paino:{},kasi,acc:0,osumaT:0,fl0:0,aggro:false,reakT:0,reak:null,actRef:null,actN:0,isku:null,deadT:0,ts:{},nid:0,nousu};
    for(const n in toim)m.glb.paino[n]={y:0,a:0};m.glb.paino.idle={y:1,a:1};
    // Kun vihollinen poistetaan näkymästä (mistä tahansa pelin kohdasta), vapautetaan luuston tekstuuri ja materiaalit.
    m.g.addEventListener('removed',()=>ghPoista(m));
    return true}
  catch(e){console.info('GLB-vihollista '+type+' ei voitu käyttää: '+e.message);if(m.glb)m.glb=null;return false}}
function ghPoista(m){const G=m.glb;if(!G||G.poistettu)return;G.poistettu=true;
  try{G.mixer.stopAllAction();G.mixer.uncacheRoot(G.malli);G.malli.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton&&o.skeleton.dispose)o.skeleton.dispose()});for(const x of G.mats)x.dispose()}catch(e){}}
// Selän korkeus z:n funktiona (lepoasento): ylin kärkipiste keskilinjalla |x| < 4 cm
function ghSelka(geo){const p=geo.attributes.position,n=p.count;return z=>{let y=null;for(let i=0;i<n;i++){if(Math.abs(p.getX(i))>.04||Math.abs(p.getZ(i)-z)>.04)continue;const v=p.getY(i);if(y==null||v>y)y=v}return y}}

// Ruudun yhteiset: näkymäkartio kerran ruudussa
const ghF=new T.Frustum(),ghPM=new T.Matrix4(),ghSp=new T.Sphere(),ghV=new T.Vector3(),ghQ=new T.Quaternion();
function ghKehys(){if(GH.ft===t0)return;GH.ft=t0;GH.ruutu++;ghPM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);ghF.setFromProjectionMatrix(ghPM)}
// Montako ruutua mixerin päivitysten välillä: lähellä joka ruutu, kaukana harvemmin, näkymän ulkopuolella 0 = ei lainkaan
function ghVali(e){const m=e.m,s=m.g.scale.x;ghSp.center.set(e.x,e.y+(e.yOff||0)+1.2*s,e.z);ghSp.radius=2.2*s;
  if(!ghF.intersectsSphere(ghSp))return 0;const d=camera.position.distanceTo(ghSp.center);return d<35?1:d<70?2:d<110?4:8}

/* Joka ruutu (updEnemies kutsuu animaatio-osan lopuksi): mv = nopeus, run = juoksee, eng = aggro päällä. */
function ghAnimoi(e,dt,mv,run,eng){const m=e.m,G=m.glb;if(!G)return;ghKehys();
  const M_=G.M,K=M_.klipit,on=n=>!!K[n],P_=G.paino,T_=G.toim,dead=e.dead,a=dead?null:e.act;
  // isku: uusi act -> valitaan vaihtoehto vuorotellen
  if(a!==G.actRef){G.actRef=a;G.isku=null;if(a){const vs=(GH_ISKUT[M_.id]||{})[a.name]||(M_.id==='vuoripeikko'?null:(GH_ISKUT.peikko||{})[a.name]);
      if(vs){let ok=vs.filter(v=>!v[2]&&on(v[0]));if(!ok.length)ok=vs.filter(v=>on(v[0]));if(ok.length){G.isku=ok[(G.actN+e.nid)%ok.length];G.actN++}}}}
  const charge=a&&a.a&&a.a.kind==='charge'&&on('charge');
  // aggro alkaa: reaktio (ei pomolla, jolla on oma roar-act)
  if(!dead&&eng&&!G.aggro&&!e.def.boss){const rs=(GH_AGGRO[ghLaji(M_.id)]||[]).filter(r=>on(r[0]));if(rs.length){G.reak=rs[e.nid%rs.length];G.reakT=0}}
  G.aggro=!!eng;
  if(G.reak){G.reakT+=dt;if(G.reakT>G.reak[1]||a||dead)G.reak=null}
  // osuma: e.flash nousee
  if(e.flash>G.fl0+.05&&!dead)G.osumaT=.45;G.fl0=e.flash;if(G.osumaT>0)G.osumaT-=dt;
  // 1) perustila
  const s=m.g.scale.x*G.juuri.scale.x,vW=M_.vWalk*s,vR=M_.vRun*s;
  let kanta='idle';
  if(dead)kanta=on('death')?'death':'idle';
  else if(mv>.1)kanta=(run&&mv>2.6||mv>vW*1.9)&&on('run')?'run':on('walk')?'walk':'idle';
  else if(eng&&on('combat_idle'))kanta='combat_idle';
  let yla=kanta,ala=kanta;
  if(G.reak){yla=G.reak[0];if(mv<=.1)ala=G.reak[0]}
  const k=1-Math.exp(-dt*(dead?6:8));
  for(const n in P_){const p=P_[n];p.y+=((n===yla?1:0)-p.y)*k;p.a+=((n===ala?1:0)-p.a)*k}
  // 2) kertaluontoiset
  const iskuN=charge?'charge':G.isku?G.isku[0]:null,at=a?clamp(a.t):0;
  const wAct=iskuN?(charge?ghKuori(at,.15,.12):ghKuori(at,.06,.15)):0;
  const wHurt=!dead&&!iskuN&&on('hurt')&&M_.id!=='susi'&&G.osumaT>0?.8*ghKuori(1-G.osumaT/.45,.15,.45):0;
  for(const n in T_){const p=P_[n];let wy=p.y*(1-wHurt),wa=p.a;if(n==='hurt')wy+=wHurt;
    if(iskuN){wy=wy*(1-wAct)+(n===iskuN?wAct:0);wa=wa*(1-wAct)+(n===iskuN?wAct:0)}
    for(const[h,w]of [['y',wy],['a',wa]]){const x=T_[n][h];x.enabled=w>.002;x.setEffectiveWeight(x.enabled?w:0)}}
  // 3) ajat: silmukat mixerissä (nopeuden mukaan), muut asetetaan suoraan
  // Rajat: peikon Slow_Orc_Walk on hyvin hidas (luonnollinen nopeus noin 0,25 u/s), joten kävelyä saa kiihdyttää
  // reilusti; suden laukka on nopea (mitattu noin 17 u/s), joten juoksua saa hidastaa.
  if(T_.walk){const ts=clamp(mv/vW,.6,4);T_.walk.y.timeScale=T_.walk.a.timeScale=ts}
  if(T_.run){const ts=clamp(mv/vR,.45,1.8);T_.run.y.timeScale=T_.run.a.timeScale=ts}
  if(T_.charge){const ts=clamp(mv/(M_.vCharge*s),.8,2);T_.charge.y.timeScale=T_.charge.a.timeScale=ts}
  const aseta=(n,t)=>{if(T_[n]){const d=K[n].k.duration;T_[n].y.time=T_[n].a.time=clamp(t,0,d-1e-3)}};
  if(G.reak)aseta(G.reak[0],G.reakT);
  if(T_.hurt&&wHurt>0)aseta('hurt',(1-G.osumaT/.45)*.9);
  if(dead&&T_.death){G.deadT+=dt;aseta('death',G.deadT)}
  if(iskuN&&!charge)aseta(iskuN,ghAika(G.isku[1],at));
  // 3b) Varjojarl: nousu haudasta (roar-actin alkupuolisko) ja pyörähdys. Pelin spin pyörittää koko ryhmää e.spin:llä
  // vastapäivään; klippi kiertää itse kerran myötäpäivään, joten pelin kierto kumotaan ja lisätään toinen kierros
  // klipin suuntaan (yhteensä kaksi kierrosta 0,2..0,85 välillä). -2π lopussa = 0, joten paluu ei nytkähdä.
  if(G.nousu){if(a&&a.name==='roar'){const u=clamp(at/.5);G.juuri.position.y=-G.nousu*(1-u)*(1-u)}else if(!a||dead){G.nousu=0;G.juuri.position.y=0}}
  if(M_.id==='varjojarl')G.juuri.rotation.y=iskuN==='spin'?-(e.spin||0)-TAU*clamp((at-.2)/.65):0;
  // 4) mixer: kaukana harvemmin, näkymän ulkopuolella ei lainkaan (aika kertyy)
  G.acc+=dt;const v=ghVali(e);
  if(v&&(GH.ruutu+e.nid)%v===0){const lk=M_.id==='kuilupeto'&&G.luu.leuka;if(lk&&G.leukaQ)lk.quaternion.copy(G.leukaQ);
    G.mixer.update(Math.min(G.acc,.25));G.acc=0;
    if(lk){G.leukaQ=(G.leukaQ||new T.Quaternion()).copy(lk.quaternion);const lt=a&&GH_LEUKA[a.name],t=lt?ghAika(lt,at):dead?.05:-.3+Math.sin(t0*1.7)*.07;G.leukaA=lerp(G.leukaA==null?-.3:G.leukaA,t,.45);lk.rotateX(G.leukaA)}
    // 5) proseduraalinen osumanytkähdys (susi): lantion kierto mixerin asennon päälle
    if(M_.laji==='susi'&&G.osumaT>0&&G.luu.lantio){const u=1-G.osumaT/.45,w=Math.sin(u*PI)*(1-u)*.5;G.luu.lantio.rotateZ(w*(e.nid%2?1:-1));G.luu.lantio.rotateX(-w*.5)}}
  // osumavälähdys GLB-materiaaleihin (vanha runko käyttää m.skin.emissive:ä; tekstuuripinnalla pienempi kerroin riittää)
  const f=dead?0:e.flash*1.4;for(const x of G.mats){const b=x.userData.e0;if(x.userData.valahdys){x.userData.valahdys.value.setRGB(f,0,0);if(dead)x.emissiveIntensity=Math.max(0,x.emissiveIntensity-dt*.5)}else x.emissive.setRGB(b.r+f,b.g,b.b)}}

// Kuolema GLB-viholliselle: death-klippi, malli jää paikalleen ja vajoaa lopuksi maahan kuten ennenkin.
function ghKuolema(e,dt){const m=e.m,t=e.deadT,end=e.def.boss?40:25,sc=e.def.sc||1;m.eye.emissiveIntensity=0;
  m.g.rotation.set(0,e.fromYaw||e.ry||0,0);m.g.position.set(e.x,e.y-(t>end-2.5?(t-end+2.5)*.5*sc:0),e.z);
  // Rinteessä ruumis kallistuu maan suuntaiseksi (kaatumisen aikana), ettei ylävartalo uppoa mäkeen. Ei rakennelmien päällä.
  if(!e.maaQ){const r=1.1*sc,x=e.x,z=e.z;e.maaQ=new T.Quaternion();if(Math.abs(H(x,z)-e.y)<.35)e.maaQ.setFromUnitVectors(new T.Vector3(0,1,0),ghV.set(H(x-r,z)-H(x+r,z),2*r,H(x,z-r)-H(x,z+r)).normalize())}
  m.g.quaternion.premultiply(ghQ.identity().slerp(e.maaQ,smooth(.2,1.2,t)));
  ghAnimoi(e,dt,0,false,false)}

/* Korppi Kraak: istuva korppi.glb ja lentävä korppi-lento.glb (siivet erotettu nodeiksi siipi_V ja siipi_O
 * tools/putki/erota-siivet.py:llä). updRaven laskee vanhan korpin asennot kuten ennenkin; krAnimoi kopioi niistä
 * siipien räpytyksen, rungon kallistuksen ja pään käännön GLB-malleille. Vanha korppi jää piiloon. */
const KR={valmis:false,S:1.1};
function krValmistele(gi,gl){if(!gi||!gl)return;try{
  const ist=gi.scene.clone(true),len=gl.scene.clone(true),vs=len.getObjectByName('siipi_V'),os=len.getObjectByName('siipi_O');
  if(!vs||!os){console.info('Lentävän korpin siipiä ei löytynyt (siipi_V, siipi_O): käytetään vanhaa korppia.');return}
  for(const o of [ist,len])o.traverse(x=>{if(x.isMesh){x.castShadow=true;x.material=x.material.clone();x.material.metalness=0;x.material.metalnessMap=null;x.material.roughness=Math.max(x.material.roughness,.55)}});
  const g=new T.Group();g.scale.setScalar(KR.S/1.25);g.add(ist,len);len.visible=false;
  Object.assign(KR,{g,ist,len,vs,os,valmis:true});console.info('GLB-malli käytössä: korppi (istuu + lentää)')}catch(e){console.info('GLB-korppia ei voitu käyttää: '+e.message)}}
function krAnimoi(fl,U){if(!KR.valmis)return;
  if(!KR.g.parent){raven.add(KR.g);U.body.visible=false;U.legs.forEach(l=>l.visible=false)}
  KR.ist.visible=!fl;KR.len.visible=fl;
  if(fl){const W=U.wings;KR.vs.rotation.z=W[1].w.rotation.z;KR.os.rotation.z=W[0].w.rotation.z;KR.len.rotation.x=U.body.rotation.x+.05;KR.len.position.y=.12;KR.ist.rotation.set(0,0,0)}
  else{KR.ist.rotation.set(0,U.hd.rotation.y*.45,U.hd.rotation.z*.25);KR.ist.position.y=0}}

if(typeof ladattuMalli==='function'){
  for(const id of ['susi','peikko','vuoripeikko','luuranko','luusoturi','varjojarl','yeti','jaagolemi','kuilupeto'])ladattuMalli(id).then(g=>{
    if(!g){if(typeof malliPuuttuu==='function')malliPuuttuu(id);return}
    try{const M_=ghValmistele(id,g);if(M_){GH.malli[id]=M_;console.info('GLB-malli käytössä: '+id+' ('+Object.keys(M_.klipit).join(', ')+')')}}catch(e){console.info('GLB-mallia '+id+' ei voitu käyttää: '+e.message)}});
  Promise.all([ladattuMalli('korppi'),ladattuMalli('korppi-lento')]).then(([a,b])=>{if(!a||!b){if(typeof malliPuuttuu==='function')malliPuuttuu(!a?'korppi':'korppi-lento');return}krValmistele(a,b)})}
