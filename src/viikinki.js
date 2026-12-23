/* GLB-viikinki: pelaajan ja moninpelin muiden pelaajien malli. Ensisijainen malli on assets/models/viikinki-v2.glb
 * (Leon hyväksymä v2: jousiluut, kasvot, irralliset asusteet). Jos sitä ei saada ladattua (esim. artifaktin
 * blob-kartasta puuttuu osoite), käytetään vanhaa assets/models/viikinki.glb:tä, ja jos sekin puuttuu, koodilla
 * piirrettyä hahmoa.
 *
 * Sovitin pitää makeViking()-rajapinnan ennallaan. Vanha koodilla piirretty runko jää hahmoon näkymättömänä
 * "varjoluurankona": applyPoseTo(V,curP) kirjoittaa edelleen sen pivotteihin (V.shR, V.elR ...), joten mikään
 * pelin muu koodi ei muutu eikä pose-koodi kirjoita mixerin päälle. Näkyvä malli on GLB:n SkinnedMesh, jota
 * AnimationMixer liikuttaa. Sen jälkeen samassa ruudussa luihin lisätään proseduraaliset osat:
 *  - TAP (ei klippiä): varjoluurangon pivottien asento siirretään ylävartalon luihin (kohdistus).
 *  - Jousella tähtäys: hahmo kääntyy sivuttain kuten klipissä, ja ylävartalo kallistuu kameran suuntaan.
 *  - v2: jousiluut (viitta, helma, olkaimen sudenpää, palmikko, parta; src/jousiluut.js, asetukset GLB:n
 *    scenen extrasissa "jousiluut"), räpäytys, suu ja katse (silmäluut silma_O/V).
 * Työkalut (kirves, miekka, vasara, kilpi, jousi, soihtu) siirretään vanhoista ranteista käsiluihin
 * kiinnitettyihin "pistorasioihin", joiden akselit vastaavat vanhan ranne-pivotin akseleita.
 * Puukko (v2:n asuste_puukko) pysyy aina tupessa (kiinnitys_puukko_tuppi): pelin aseeton lyönti on nyrkkilyönti.
 * Animaatio on vain visuaalinen: täällä ei kutsuta rnd():tä eikä muuteta pelin tilaa. */
const VK={valmis:false,S:1};
const VK_KORKEUS=2.0;                      // makeVikingin korkeus (mitattu 2,0 u); GLB:n vartalo on 1,8 m
const VK_MALLIT=['viikinki-v2','viikinki']; // ensisijainen ensin; seuraavaa yritetään, jos lataus epäonnistuu
// Pelin pivot -> Mixamo-luu (tools/putki/luukartat.json, 'humanoidi'). Nimistä poistetaan etuliite 'mixamorig'.
const VK_LUUT={hips:['Hips','Pelvis'],spine:['Spine','Spine01'],head:['Head','Head01'],shL:['LeftArm','LeftUpperArm'],shR:['RightArm','RightUpperArm'],
  elL:['LeftForeArm','LeftLowerArm'],elR:['RightForeArm','RightLowerArm'],wrL:['LeftHand','L_Hand'],wrR:['RightHand','R_Hand'],
  thL:['LeftUpLeg','LeftThigh'],thR:['RightUpLeg','RightThigh'],knL:['LeftLeg','LeftShin'],knR:['RightLeg','RightShin']};
const VK_YLA=['spine','head','shL','elL','wrL','shR','elR','wrR'];   // TAP/PUNCH-kohdistus (jalat tulevat mixeriltä)
// Kertaluontoiset klipit: [pelin act.t, klipin aika s]. Osumahetki (act.hitT) osuu klipin iskuun.
// Ajat mitattu klipeistä (käden korkeus ja nopeus). Uusi klippi ilman riviä soitetaan alusta loppuun.
const VK_AJAT={chop:[[0,3.4],[.42,4.05],[.58,4.5],[1,5.1]],mine:[[0,.75],[.42,1.16],[.58,1.6],[1,1.83]],
  slash:[[0,.15],[.4,.42],[.55,.55],[1,1.1]],
  // v2:n punch (2,0 s): oikea nyrkki nopeimmillaan 0,5 s ja suorana 0,6 s; pelin PUNCH-iskun hitT on 0,58
  punch:[[0,.15],[.58,.55],[1,1.1]],tap:null,
  // viikinki-v2-taistelu.glb (mitattu: tools/putki/klippipaketti.mjs --mittaa); osumahetket src/taistelu.js TA_ISKUT
  isku2:[[0,.42],[.35,.64],[.52,.78],[1,1.08]],isku3:[[0,.1],[.4,.4],[.55,.58],[1,1.0]],pyorahdys:[[0,.3],[.46,.87],[.6,1.02],[1,1.6]],
  potku:[[0,.1],[.45,.6],[.6,.74],[1,1.2]],vaisto:[[0,.08],[1,1.22]],vastaisku:[[0,.05],[.4,.4],[1,.52]],
  lopetus:[[0,1.7],[.45,2.36],[.55,2.54],[.72,2.8],[1,3.4]],lopetus2:[[0,.5],[.4,.93],[.5,1.1],[1,1.95]]};
const VK_ACT={chop:'chop',rock:'mine',slash:'slash',punch:'punch',tap:'tap',
  isku2:'isku2',isku3:'isku3',pyorahdys:'pyorahdys',potku:'potku',vaisto:'vaisto',vastaisku:'vastaisku',lopetus:'lopetus',lopetus2:'lopetus2'};
const VK_VARA={isku2:'slash',isku3:'slash',pyorahdys:'slash',lopetus:'slash',lopetus2:'slash',potku:'punch'};   // jos taistelupaketti puuttuu
const VK_SILMUKAT=new Set(['idle','walk','run','taisto_idle','taka']);  // P.act.kind -> klipin nimi
const vkNimi=n=>String(n||'').replace(/^mixamorig[:_]?/i,'').toLowerCase();
function vkEtsi(root,nimet){let l=null;for(const n of nimet){const k=n.toLowerCase();root.traverse(o=>{if(!l&&o.isBone&&vkNimi(o.name)===k)l=o});if(l)break}return l}
// Kopio, jonka SkinnedMesh käyttää kopion omia luita (kuten SkeletonUtils.clone).
function vkKloonaa(src){const kopio=src.clone(true),pari=new Map();
  const kay=(a,b)=>{pari.set(a,b);for(let i=0;i<a.children.length;i++)kay(a.children[i],b.children[i])};kay(src,kopio);
  const sk=new Map();pari.forEach((b,a)=>{if(a.isSkinnedMesh){let s=sk.get(a.skeleton);if(!s){s=a.skeleton.clone();s.bones=a.skeleton.bones.map(x=>pari.get(x));sk.set(a.skeleton,s)}b.bind(s,a.bindMatrix)}});
  return kopio}
// Luun suunta mallin koordinaatistossa (juuresta luuhun asti kerrottu kvaternio)
function vkMalliQ(o,juuri,q){q.identity();const ketju=[];for(let p=o;p&&p!==juuri;p=p.parent)ketju.push(p);for(let i=ketju.length-1;i>=0;i--)q.multiply(ketju[i].quaternion);return q}
// Luonnollinen nopeus: jalka maassa liikkuu taaksepäin samaa vauhtia kuin hahmo eteenpäin.
function vkNopeus(scene,clip,jalka){if(!clip||!jalka)return 0;const mx=new T.AnimationMixer(scene),a=mx.clipAction(clip);a.play();const N=48,ps=[],p=new T.Vector3();
  for(let i=0;i<=N;i++){a.time=clip.duration*i/N;mx.update(0);scene.updateMatrixWorld(true);jalka.getWorldPosition(p);ps.push(p.clone())}a.stop();mx.uncacheRoot(scene);
  const ymin=Math.min(...ps.map(q=>q.y)),v=[];for(let i=1;i<=N;i++)if(ps[i].y<ymin+.025&&ps[i-1].y<ymin+.025)v.push(Math.abs(ps[i].z-ps[i-1].z)/(clip.duration/N));
  v.sort((x,y)=>x-y);return v.length?v[v.length>>1]:0}

// v2: asusteet (asuste_*) yhdistetään vartaloverkkoon yhdeksi piirtokutsuksi. Erillisinä ne maksoivat noin 0,8 ms
// ruudussa (8 verkkoa lisää, jokaisella oma luurankopäivitys; mitattu ruutuaika vanha 8,8 ms / uusi 10,0 ms).
// Skinnatut asusteet käyttävät samoja luita kuin vartalo; jäykät (luun lapset) muutetaan skinnatuiksi painolla 1
// siihen luuhun. Sijainnit lasketaan lepoasennosta, jossa luumatriisit ovat ykkösiä. Puukko (VK_ERILLISET) jää omaksi
// verkokseen, jotta sen voi myöhemmin siirtää käteen. Muotoavaimet jatketaan nollilla. Jos jokin ei täsmää
// (attribuuttityypit), mitään ei muuteta. Tehdään kerran lähdemalliin, joten kopiot (pelaajat) saavat valmiin verkon.
const VK_ERILLISET=new Set(['asuste_puukko']);
function vkYhdistaAsusteet(scene,body){
  const osat=[];scene.traverse(o=>{if(o.isMesh&&o!==body&&/^asuste_/.test(o.name)&&!VK_ERILLISET.has(o.name)&&!Array.isArray(o.material))osat.push(o)});
  if(!osat.length)return 0;
  const G0=body.geometry,nimet=['position','normal','uv','skinIndex','skinWeight'];
  if(!G0.index||nimet.some(n=>!G0.attributes[n]))return 0;
  const luuI=new Map(body.skeleton.bones.map((b,i)=>[b,i])),inv=new T.Matrix4().copy(body.matrixWorld).invert();
  const tiedot=[];
  for(const m of osat){const g=m.geometry;if(!g.index||!g.attributes.position||!g.attributes.normal||!g.attributes.uv)return 0;
    for(const n of ['position','normal','uv'])if(g.attributes[n].array.constructor!==G0.attributes[n].array.constructor||g.attributes[n].normalized!==G0.attributes[n].normalized)return 0;
    let luu=null,kartta=null;
    if(m.isSkinnedMesh){for(const n of ['skinIndex','skinWeight'])if(!g.attributes[n]||g.attributes[n].array.constructor!==G0.attributes[n].array.constructor||g.attributes[n].normalized!==G0.attributes[n].normalized)return 0;
      kartta=m.skeleton.bones.map(b=>luuI.get(b));if(kartta.some(i=>i===undefined))return 0}
    else{for(let p=m.parent;p&&!luu;p=p.parent)if(p.isBone)luu=p;if(!luu||!luuI.has(luu))return 0}
    tiedot.push({m,g,luu,kartta,M:new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)})}
  let nV=G0.attributes.position.count,nI=G0.index.count;for(const t of tiedot){nV+=t.g.attributes.position.count;nI+=t.g.index.count}
  // Kopiointi get-funktioilla: glTF:n attribuutit voivat olla lomitettuja (InterleavedBufferAttribute), jolloin .array on koko puskuri
  const kopioi=(dst,k,a,i)=>{const z=a.itemSize;dst[k*z]=a.getX(i);if(z>1)dst[k*z+1]=a.getY(i);if(z>2)dst[k*z+2]=a.getZ(i);if(z>3)dst[k*z+3]=a.getW(i)};
  const uusi=new T.BufferGeometry(),A={};
  for(const n of nimet){const a=G0.attributes[n];A[n]=new a.array.constructor(nV*a.itemSize);for(let i=0;i<a.count;i++)kopioi(A[n],i,a,i);uusi.setAttribute(n,new T.BufferAttribute(A[n],a.itemSize,a.normalized))}
  const Ix=new (nV>65535?Uint32Array:Uint16Array)(nI);Ix.set(G0.index.array);
  const yksi=G0.attributes.skinWeight.normalized?(A.skinWeight instanceof Uint8Array?255:65535):1,v=new T.Vector3(),nm=new T.Matrix3();
  let oV=G0.attributes.position.count,oI=G0.index.count;
  for(const t of tiedot){const g=t.g,n=g.attributes.position.count;nm.getNormalMatrix(t.M);
    for(let i=0;i<n;i++){const k=oV+i;
      v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(t.M);A.position[k*3]=v.x;A.position[k*3+1]=v.y;A.position[k*3+2]=v.z;
      v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize();A.normal[k*3]=v.x;A.normal[k*3+1]=v.y;A.normal[k*3+2]=v.z;
      kopioi(A.uv,k,g.attributes.uv,i);
      if(t.kartta){kopioi(A.skinIndex,k,g.attributes.skinIndex,i);kopioi(A.skinWeight,k,g.attributes.skinWeight,i);for(let j=0;j<4;j++)A.skinIndex[k*4+j]=t.kartta[A.skinIndex[k*4+j]]||0}
      else{A.skinIndex[k*4]=luuI.get(t.luu);A.skinWeight[k*4]=yksi}}
    const ix=g.index.array;for(let i=0;i<ix.length;i++)Ix[oI+i]=ix[i]+oV;oV+=n;oI+=ix.length}
  uusi.setIndex(new T.BufferAttribute(Ix,1));
  for(const n in G0.morphAttributes){uusi.morphAttributes[n]=G0.morphAttributes[n].map(a=>{const b=new a.array.constructor(nV*a.itemSize);for(let i=0;i<a.count;i++)kopioi(b,i,a,i);return new T.BufferAttribute(b,a.itemSize,a.normalized)})}
  uusi.morphTargetsRelative=G0.morphTargetsRelative;uusi.computeBoundingBox();uusi.computeBoundingSphere();
  body.geometry=uusi;for(const t of tiedot)t.m.parent.remove(t.m);return tiedot.length}

function vkValmistele(g){
  const scene=g&&g.scene;if(!scene||!g.animations||!g.animations.length)return false;
  // vartalo = SkinnedMesh, jossa on eniten verteksejä (v2:ssa asusteet ovat omia verkkojaan)
  let mesh=null;scene.traverse(o=>{if(o.isSkinnedMesh&&(!mesh||o.geometry.attributes.position.count>mesh.geometry.attributes.position.count))mesh=o});if(!mesh)return false;
  scene.updateMatrixWorld(true);   // ilman muotoavaimia (three laajentaa geometrian rajat niillä)
  const box=new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(mesh.matrixWorld),kork=box.max.y-box.min.y;if(!(kork>.1))return false;
  const luu={};for(const k in VK_LUUT){luu[k]=vkEtsi(scene,VK_LUUT[k]);if(!luu[k])throw new Error('luu puuttuu: '+k)}
  // Neutraali asento: luu (oma +Y = luun suunta) osoittaa samaan suuntaan kuin vanhan rungon raaja pivotin
  // ollessa nollassa (kädet ja jalat suoraan alas, selkä ja pää ylös). Kierto säilyy lepoasennosta.
  const N={},q=new T.Quaternion(),ylos=new T.Vector3(0,1,0),alas=new T.Vector3(0,-1,0),d=new T.Vector3();
  for(const k in luu){vkMalliQ(luu[k],null,q);d.set(0,1,0).applyQuaternion(q);const kohde=/^(hips|spine|head)$/.test(k)?ylos:alas;
    N[k]=new T.Quaternion().setFromUnitVectors(d,kohde).multiply(q)}
  // Ylä- ja alavartalon raidat erikseen (ylävartalo = Spine1 ja sen lapset), jotta kilpi ja jousi toimivat kävellessä.
  const yla=new Set(),sp1=vkEtsi(scene,['Spine1','Spine02','Spine2']);if(sp1)sp1.traverse(o=>yla.add(o.name));
  const lonkka=luu.hips,lp=lonkka.position.clone();
  const klipit={};
  for(const c0 of g.animations){const c=c0.clone(),nimi=c.name.toLowerCase();
    c.tracks=c.tracks.filter(t=>!(t.name.endsWith('.scale')&&t.values.every(v=>Math.abs(v-1)<1e-3)));
    for(const t of c.tracks)if(t.name===lonkka.name+'.position'){const v=t.values,ox=v[0]-lp.x,oz=v[2]-lp.z;   // keskitetään (esim. mine on sivussa)
      for(let i=0;i<v.length;i+=3){v[i]-=ox;v[i+2]-=oz;if(nimi==='jump')v[i+1]=Math.min(v[i+1],lp.y*.97)}}  // hypyn korkeus tulee pelin fysiikasta
    const tn=t=>t.name.slice(0,t.name.lastIndexOf('.'));
    klipit[nimi]={k:c,y:new T.AnimationClip(nimi+'_y',c.duration,c.tracks.filter(t=>yla.has(tn(t)))),a:new T.AnimationClip(nimi+'_a',c.duration,c.tracks.filter(t=>!yla.has(tn(t))))}}
  if(!klipit.idle)return false;
  try{VK.yhdistetty=vkYhdistaAsusteet(scene,mesh)}catch(e){VK.yhdistetty=0;console.info('Asusteita ei yhdistetty: '+e.message)}
  VK.S=VK_KORKEUS/kork;VK.gltf=g;VK.id=g.malliId||'';VK.luu=luu;VK.N=N;VK.klipit=klipit;
  // kävelyn ja juoksun luonnollinen nopeus (pelin yksiköissä) -> timeScale
  const testi=vkKloonaa(scene),jalat=[['LeftFoot','L_Foot'],['RightFoot','R_Foot']].map(n=>vkEtsi(testi,n));
  // keskiarvo molemmista jaloista: juoksuklipin oikea jalka on maassa hitaampi kuin vasen
  const nop=(k,oletus)=>{const v=jalat.map(l=>vkNopeus(testi,k&&k.k,l)).filter(x=>x>0);return(v.length?v.reduce((a,b)=>a+b)/v.length:oletus)*VK.S};
  VK.vWalk=nop(klipit.walk,1.2);VK.vRun=nop(klipit.run,4.5);VK.vTaka=nop(klipit.taka,1.2);
  VK.valmis=true;return true}

// Pistorasia luuhun: akselit kuten vanhan rungon pivotilla neutraalissa asennossa, koko pelin yksiköissä.
// Jos z on annettu (luun oma akseli), rasian +Z = z ja +Y = -luun Y (kämmenestä ranteeseen), kuten vanhassa ranteessa:
// oikean käden nyrkin läpi kulkeva varsi on Mixamo-luun -X (tarkistettu chop-, mine- ja slash-klipeistä).
// Mallikohtainen kalibrointi (q = rasian kierto luun koordinaatistossa, korvaa yllä lasketun). v2:n rigissä käsi- ja pääluiden
// lepokierto poikkeaa vanhasta, mutta klipit ovat samat. Kierrot on mitattu niin, että työkalun ja kypärän asento
// hahmon koordinaatistossa on täsmälleen sama kuin vanhalla viikingillä (chop, slash, mine, block ja bow, 10 avainkohtaa:
// hajonta alle 0,5°). Ilman kalibrointia oikean käden työkalut olisivat 20°, vasemman 10° ja kypärä 7° vinossa.
// headY = kypärän korkeus pääluusta (m): v2:n pääluu on niskassa, joten kypärä nostetaan otsalle (tarkistettu kuvista, tasot 2-7).
const VK_RASIAT={'viikinki-v2':{wrR:[-.5799,-.0075,.8139,.0352],wrL:[-.033,-.0214,.9991,-.0182],head:[.0492,-.0098,-.042,.9979],headY:.1}};
function vkRasia(luu,Nk,y,z,kal){const r=new T.Group();
  if(kal)r.quaternion.fromArray(kal).normalize();else if(z){const Y=new T.Vector3(0,-1,0),Z=new T.Vector3(...z);r.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(Y,Z),Y,Z))}
  else r.quaternion.copy(Nk).invert();r.position.set(0,y||0,0);r.scale.setScalar(1/VK.S);luu.add(r);return r}

// Päivittää makeVikingin palauttaman hahmon GLB-malliksi (kerran). Palauttaa true, jos onnistui.
function vkPuku(v){if(v.glb||!VK.valmis)return !!v.glb;
  try{
    const malli=vkKloonaa(VK.gltf.scene),juuri=new T.Group();juuri.scale.setScalar(VK.S);juuri.add(malli);
    const luu={};for(const k in VK_LUUT)luu[k]=vkEtsi(malli,VK_LUUT[k]);
    // Materiaalit kopioidaan kerran lähdemateriaalia kohden (v2: vartalo, skinnatut ja jäykät asusteet jakavat atlaksen).
    // Varjon heittävät vain isot osat: pienet asusteet (solki, laukku, puukko ...) eivät näy varjossa, mutta maksaisivat piirtokutsun.
    const mats=[],kopiot=new Map(),kopio=m=>{let k=kopiot.get(m);if(!k){k=m.clone();if(k.map)k.map.anisotropy=ANI;k.userData.vari=k.color.clone();kopiot.set(m,k);mats.push(k)}return k};
    malli.traverse(o=>{if(o.isMesh){o.castShadow=!/^asuste_/.test(o.name)||VK_VARJO.has(o.name);o.receiveShadow=true;o.frustumCulled=false;
      o.material=Array.isArray(o.material)?o.material.map(kopio):kopio(o.material)}});
    const mixer=new T.AnimationMixer(malli),toim={};
    for(const n in VK.klipit){const c=VK.klipit[n],t={};for(const h of ['y','a']){const a=mixer.clipAction(c[h]);a.enabled=false;a.setEffectiveWeight(0);a.play();
        if(!VK_SILMUKAT.has(n)){a.paused=true;a.setLoop(T.LoopOnce);a.clampWhenFinished=true}t[h]=a}toim[n]=t}
    // työkalut vanhoista ranteista käsiluihin (kaikki Groupit: kirves, miekka, vasara, kilpi, jousi, soihtu)
    const kal=VK_RASIAT[VK.id]||{};
    const rR=vkRasia(luu.wrR,VK.N.wrR,.075,[-1,0,0],kal.wrR),rL=vkRasia(luu.wrL,VK.N.wrL,.075,0,kal.wrL);
    for(const[vanha,uusi]of [[v.wrR,rR],[v.wrL,rL]])for(const o of [...vanha.children])if(o.isGroup)uusi.add(o);
    // kypärät vanhasta päästä pääluuhun (panssaritasot 2-7)
    const rP=vkRasia(luu.head,VK.N.head,kal.headY??.02,0,kal.head);rP.scale.multiplyScalar(1.12);
    for(const o of [v.helmet,v.AR&&v.AR.h3,v.AR&&v.AR.h4])if(o){rP.add(o);o.position.set(0,0,0)}
    v.hips.visible=false;v.g.add(juuri);
    v.glb={juuri,malli,luu,mixer,toim,mats,paino:{},osumaT:0,draw:0,sp2:vkEtsi(malli,['Spine2','Spine02','Spine1']),selka:['Spine','Spine1','Spine2'].map(n=>vkEtsi(malli,[n])).filter(Boolean),qa:new T.Quaternion(),qb:new T.Quaternion(),qc:new T.Quaternion()};
    v.glb.v=v;vkHahmo(v.glb,v===V);
    for(const n in toim)v.glb.paino[n]={y:0,a:0};v.glb.paino.idle={y:1,a:1};
    vkPanssari(v,v.vkArm||0);return true}
  catch(e){console.info('GLB-viikinkiä ei voitu käyttää: '+e.message);VK.valmis=false;return false}}

// Panssaritaso (armorVis kutsuu):
// [sävy, hehku]. Vain värisävy: pelissä ei ole ympäristökarttaa, joten metallisuus tai kiilto tekisi
// mallista lähes mustan (myös ihosta, koska mallissa on yksi materiaali). Kypärät tulevat vanhoista osista.
const VK_SAVY=[['#ffffff','#000000'],['#e0c8a8','#000000'],['#d0d6dc','#000000'],['#b8c4e8','#050a18'],['#e8f4fc','#061420'],
  ['#c4d0a0','#050d02'],['#d0a090','#1a0500'],['#ece2ff','#12052a']];
function vkPanssari(v,a){v.vkArm=a;if(!v.glb)return;const s=VK_SAVY[a]||VK_SAVY[0];
  for(const m of v.glb.mats){m.color.copy(m.userData.vari).multiply(col(s[0]));m.emissive=col(s[1])}}

/* ---------- v2: jousiluut ja kasvot ---------- */
const VK_VARJO=new Set(['asuste_olkain']);   // asusteet, jotka heittävät varjon (muut asuste_*-verkot eivät)
// Jousiluiden päivitys laatuasetuksen mukaan: [oma pelaaja, muut pelaajat] = joka n:s ruutu, 0 = pois.
const VK_JOUSI_TASO={kaunis:[1,1],tasapaino:[1,2],nopea:[1,0]};
const VK_JOUSI_MUUT_ETAISYYS=30;   // muiden pelaajien jouset vain näin lähellä kameraa (muuten lepoasento)
const VK_HYPPY=1.5;                // yli 1,5 u siirto yhdessä ruudussa = teleportti tai herääminen: jouset nollataan
const VK_KATSE_ETAISYYS=14;        // katse seuraa lähintä vihollista tätä lähempänä (vain oma pelaaja)
const VK_TMP={a:new T.Vector3(),b:new T.Vector3(),c:new T.Vector3(),q:new T.Quaternion()};
function vkHahmo(G,oma){
  G.oma=oma;
  const j=typeof luoJousiluut==='function'?luoJousiluut(G.malli):null;
  const silmat=j&&j.asetukset&&j.asetukset.silmat?Object.values(j.asetukset.silmat).map(n=>G.malli.getObjectByName(n)).filter(Boolean):[];
  if(!j||!(j.nivelia||j.muotoavaimet.length||silmat.length))return;   // vanha viikinki: ei jousiluita eikä kasvoja
  G.jousi=j;G.ruutu=0;G.dtK=0;G.ed=new T.Vector3(NaN,0,0);G.silmat=silmat;
  G.rapytys=typeof luoRapytys==='function'?luoRapytys(Math.random()):null;
  G.katse={x:0,y:0,tx:0,ty:0,vapaaT:0,hakuT:0,kohde:null};G.kiinni=0;G.suu=0;
  // Katseen laskentaan pääluun lepokierto mallin akseleissa (skin-datan inverse bind -matriisista), kuten jousiluut.js:n silmissä
  const paa=G.luu.head;G.malli.traverse(o=>{if(!G.paaR&&o.isSkinnedMesh){const i=o.skeleton.bones.indexOf(paa);
    if(i>=0){G.paaR=new T.Quaternion();o.skeleton.boneInverses[i].clone().invert().decompose(VK_TMP.a,G.paaR,VK_TMP.b)}}})}
// Päivitetäänkö jouset tässä ruudussa? Hoitaa laatuasetuksen, etäisyyden ja teleportin nollauksen.
function vkJousiVuoro(v,G,dt){const j=G.jousi;if(!j.nivelia)return false;
  const p=v.g.position;if(G.ed.x===G.ed.x&&G.ed.distanceToSquared(p)>VK_HYPPY*VK_HYPPY){j.nollaa();G.dtK=0}G.ed.copy(p);
  const n=(VK_JOUSI_TASO[typeof GFX_K==='string'?GFX_K:'']||VK_JOUSI_TASO.tasapaino)[G.oma?0:1];
  const paalla=n>0&&(G.oma||camera.position.distanceToSquared(p)<VK_JOUSI_MUUT_ETAISYYS*VK_JOUSI_MUUT_ETAISYYS);
  if(!paalla){if(j.kaytossa){j.kaytossa=false;j.paivita(0)}G.dtK=0;return false}   // luut lepoasentoon
  if(!j.kaytossa){j.kaytossa=true;j.nollaa()}
  G.dtK+=dt;return ++G.ruutu%n===0}
// Lähin elävä vihollinen hahmon edessä (enintään noin 80° sivulle), tai null
function vkLahinVihollinen(v){if(typeof enemies==='undefined')return null;const p=v.g.position,fx=Math.sin(v.g.rotation.y),fz=Math.cos(v.g.rotation.y);let paras=null,pd=VK_KATSE_ETAISYYS;
  for(const e of enemies){if(e.dead||e.gone||!e.m)continue;const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);if(d<pd&&d>.3&&(dx*fx+dz*fz)/d>.17){pd=d;paras=e}}return paras}
// Räpäytys, suu ja katse. Maailmamatriisien pitää olla ajan tasalla (silmien paikka ja pään asento).
function vkKasvot(G,s,dt,wHurt,wAct,actN){const j=G.jousi,K=G.katse,k=1-Math.exp(-dt*14);
  const rap=G.rapytys?G.rapytys(dt):0;G.kiinni+=((s.dead?1:rap)-G.kiinni)*(s.dead?1-Math.exp(-dt*3):1);j.muoto('silmat_kiinni',s.dead?G.kiinni:rap);
  const suu=s.dead?.35:Math.max(wHurt*.8,actN&&actN!=='tap'?wAct*.3:0);G.suu+=(suu-G.suu)*(1-Math.exp(-dt*12));j.muoto('suu_auki',G.suu);
  if(!G.silmat.length)return;
  let lukittu=false;
  if(G.oma&&!s.dead&&G.paaR){if((K.hakuT-=dt)<=0){K.hakuT=.3;K.kohde=vkLahinVihollinen(G.v)}
    const e=K.kohde;if(e&&!e.dead&&!e.gone){const t=VK_TMP.a;if(e.m.head)e.m.head.getWorldPosition(t);else t.set(e.x,(e.y||0)+1.4*((e.def&&e.def.sc)||1),e.z);
      const sil=VK_TMP.b.set(0,0,0);for(const o of G.silmat)sil.add(o.getWorldPosition(VK_TMP.c));sil.divideScalar(G.silmat.length);
      // suunta pään koordinaatistoon ja siitä pään lepoasennon (mallin) akseleihin, joissa j.katse() kääntää silmiä
      t.sub(sil).applyQuaternion(G.luu.head.getWorldQuaternion(VK_TMP.q).invert()).applyQuaternion(G.paaR);
      const kaanto=Math.atan2(t.x,t.z),nyok=Math.atan2(t.y,Math.hypot(t.x,t.z));
      if(Math.abs(kaanto)<1.3){K.tx=clamp(kaanto,-.4,.4);K.ty=clamp(nyok,-.22,.22);lukittu=true}}}
  if(!lukittu&&(K.vapaaT-=dt)<=0){K.vapaaT=1.2+Math.random()*2.6;const keski=Math.random()<.45;   // vapaa katse: pieniä vilkaisuja
    K.tx=keski?0:(Math.random()-.5)*.6;K.ty=keski?0:(Math.random()-.6)*.25}
  if(s.dead){K.tx=K.ty=0}
  K.x+=(K.tx-K.x)*k;K.y+=(K.ty-K.y)*k;j.katse(K.x,K.y)}

// Kertaluontoisen klipin aika pelin act.t:n mukaan
function vkAika(nimi,t,dur){const k=VK_AJAT[nimi];if(!k)return clamp(t)*dur;for(let i=1;i<k.length;i++)if(t<=k[i][0]){const a=k[i-1],b=k[i];return Math.min(dur,lerp(a[1],b[1],(t-a[0])/(b[0]-a[0])))}return Math.min(dur,k[k.length-1][1])}
const VK_Y=new T.Vector3(0,1,0),VK_AX=new T.Vector3(),vkKulma=a=>Math.atan2(Math.sin(a),Math.cos(a));
function vkOsuma(v){if(v.glb)v.glb.osumaT=.55}
const vkKirjekuori=(t,sis,ulos)=>clamp(t/sis)*clamp((1-t)/ulos);

/* Joka ruutu: s = {sp, run, ground, vy, ak, at, blk, drw, draw, dead, aim}. Kutsutaan applyPoseTo:n jälkeen. */
function vkAnimoi(v,s,dt){
  if(typeof aseetPaivita==='function')aseetPaivita(v,s,dt);   // aseet GLB-malleina (src/aseet.js), myös koodiviikingille
  if(!v.glb&&!(VK.valmis&&vkPuku(v))){if(typeof aseJanne==='function')aseJanne(v,s);return}
  const G=v.glb,K=VK.klipit,on=n=>!!K[n],P_=G.paino;
  // 1) perustila: idle / walk / run / jump, ylävartalolle lisäksi block ja bow
  let kanta='idle';if(s.dead)kanta=on('death')?'death':on('hurt')?'hurt':'idle';else if(!s.ground&&on('jump'))kanta='jump';else if(s.sp>.1)kanta=s.sp<3.2&&on('walk')?'walk':on('run')?'run':'walk';
  // askelsuunta: torjuessa ja jousella ylävartalo osoittaa eteen (jousella sivuttain), mutta jalat astuvat kulkusuuntaan s.suunta.
  // Jos kulkusuunta on selän puolella, jalat osoittavat vastakkaiseen suuntaan ja klippi on takaperin kävely.
  const wB0=P_.bow?P_.bow.y:0,ylaK=-PI/2*wB0;let jalkaK=ylaK;
  if((s.blk||s.drw)&&kanta==='walk'&&s.suunta!==undefined){const dE=Math.abs(vkKulma(s.suunta-ylaK)),dT=Math.abs(vkKulma(s.suunta+PI-ylaK));
    G.taka=on('taka')&&(G.taka?dT<dE+.3:dT+.3<dE);jalkaK=ylaK+vkKulma(s.suunta+(G.taka?PI:0)-ylaK);if(G.taka)kanta='taka'}
  else{G.taka=false;if(s.taakse&&kanta==='walk'&&on('taka'))kanta='taka'}
  G.kierto=(G.kierto||0)+(vkKulma(jalkaK-ylaK)-(G.kierto||0))*(1-Math.exp(-dt*12));   // jalkojen kulma ylävartaloon nähden
  if(kanta==='idle'&&s.taisto&&on('taisto_idle'))kanta='taisto_idle';
  if(!on(kanta))kanta='idle';
  let yla=kanta;if(!s.dead){if(s.drw&&on('bow'))yla='bow';else if(s.blk&&on('block'))yla='block'}
  const ala=(yla==='bow'||yla==='block')&&s.sp<=.1&&s.ground?yla:kanta;      // paikallaan koko vartalo
  const k=1-Math.exp(-dt*(s.dead?4:11));
  for(const n in P_){const p=P_[n];p.y+=((n===yla?1:0)-p.y)*k;p.a+=((n===ala?1:0)-p.a)*k}
  // 2) kertaluontoiset: isku klippinä tai proseduraalisesti (varjoluurangosta)
  let actN=s.ak?VK_ACT[s.ak]:null;if(actN&&!on(actN)&&VK_VARA[actN])actN=VK_VARA[actN];const actK=actN&&on(actN)?actN:null,actT=clamp(+s.at||0);
  const wAct=actN&&!s.dead?vkKirjekuori(actT,actK?.08:.12,actK?.18:.2):0;
  // iskusta suoraan seuraavaan: edellinen klippi jää viimeiseen asentoonsa ja häipyy 0,13 s:ssa
  if(actK!==G.edN){if(G.edN&&G.edW>.05){G.haN=G.edN;G.haW=G.edW}G.edN=actK}G.edW=actK?wAct:0;
  if(G.haW>0){G.haW=Math.max(0,G.haW-dt/.13);if(G.haN===actK)G.haW=0}const wHa=Math.min(G.haW||0,1-(actK?wAct:0));
  if(G.osumaT>0)G.osumaT-=dt;const wHurt=!s.dead&&on('hurt')&&G.osumaT>0&&!actN?.75*vkKirjekuori(1-G.osumaT/.55,.15,.4):0;
  // 3) painot: perustila * (1 - päällä olevat), summa aina 1 per puolisko
  const T_=G.toim;
  for(const n in T_){const p=P_[n];let wy=p.y*(1-wHurt),wa=p.a;
    if(n==='hurt'){wy+=wHurt}
    if(wHa>0){wy=wy*(1-wHa)+(n===G.haN?wHa:0);wa=wa*(1-wHa)+(n===G.haN?wHa:0)}
    if(actK){wy=wy*(1-wAct)+(n===actK?wAct:0);wa=wa*(1-wAct)+(n===actK?wAct:0)}
    for(const[h,w]of [['y',wy],['a',wa]]){const a=T_[n][h];a.enabled=w>.002;a.setEffectiveWeight(a.enabled?w:0)}}
  // 4) ajat: silmukat juoksevat mixerissä, muut asetetaan suoraan
  const vs=s.sp>.1?s.sp:0;
  if(T_.walk){const ts=clamp(vs/VK.vWalk,.7,2.2);T_.walk.y.timeScale=T_.walk.a.timeScale=ts}
  if(T_.run){const ts=clamp(vs/VK.vRun,.5,1.6);T_.run.y.timeScale=T_.run.a.timeScale=ts}
  if(T_.taka)T_.taka.y.timeScale=T_.taka.a.timeScale=clamp(vs/VK.vTaka,.6,3);
  const aseta=(n,t)=>{if(T_[n]){const d=K[n].k.duration;T_[n].y.time=T_[n].a.time=clamp(t,0,d-1e-3)}};
  // hyppy: ilmassa klipin ilmaosa (noin 27 %..55 % kestosta) pystynopeuden mukaan
  if(T_.jump){const u=clamp((7.5-(s.vy||0))/15);aseta('jump',K.jump.k.duration*lerp(.27,.55,u))}
  if(T_.block){G.blkT=(G.blkT||0)+dt;aseta('block',.12+.2*(.5-.5*Math.cos(G.blkT*1.6)))}
  if(T_.bow){if(s.drw)G.draw=Math.min(1,s.draw??(G.draw+dt/.8));else G.draw=0;aseta('bow',lerp(1.95,3.4,G.draw))}
  if(T_.hurt){aseta('hurt',s.dead?.6:(1-Math.max(0,G.osumaT||0)/.55)*1.0)}
  if(T_.death&&s.dead){G.deadT=(G.deadT||0)+dt;aseta('death',G.deadT)}else G.deadT=0;
  if(actK)aseta(actK,vkAika(actK,actT,K[actK].k.duration));
  // Mixer kirjoittaa luun vain, kun animaation arvo muuttuu. Siksi edellisen ruudun lisäkierrot (tähtäys, ranne, selkä) perutaan ensin:
  // muuten ne kertautuvat joka ruudussa, kun asento pysyy samana (esim. jousi täydessä vedossa).
  if(!G.muut)G.muut=[...new Set([...Object.values(G.luu),...G.selka,G.sp2])].filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));else for(const m of G.muut)m.b.quaternion.copy(m.q);
  G.mixer.update(dt);
  for(const m of G.muut)m.q.copy(m.b.quaternion);
  // 5) jousi: klipin ampuja tähtää vasemmalle (+X), joten hahmo käännetään sivuttain
  const wBow=P_.bow?P_.bow.y:0;G.juuri.rotation.y=-PI/2*wBow+G.kierto;
  if(Math.abs(G.kierto)>.01)for(const b of G.selka)vkKierra(G,b,VK_Y,-G.kierto/G.selka.length);
  // tähtäys ylös/alas: sivuttaisasennossa juuren +X osoittaa eteen, joten ylävartaloa kierretään Z-akselin ympäri
  if(wBow>.01&&s.aim&&G.sp2)vkKierra(G,G.sp2,VK_AX.set(Math.sin(-G.kierto),0,Math.cos(G.kierto)),clamp(s.aim,-.8,.8)*wBow)
  // 6) TAP/PUNCH ilman klippiä: ylävartalo varjoluurangosta
  if(actN&&!actK&&wAct>0)vkKohdista(v,wAct);
  // 6b) ote: sormet kahvan ympärille (src/aseet.js), mixerin jälkeen ja ennen jousiluita
  if(typeof aseOte==='function')aseOte(v,s,dt);
  // 7) v2: jousiluut ja kasvot. Järjestys: mixer -> maailmamatriisit -> kasvot -> jousiluut (kutsujan pitää asettaa
  // v.g:n paikka ja kierto ennen tätä, jotta jouset näkevät tämän ruudun liikkeen).
  if(G.jousi){const vuoro=vkJousiVuoro(v,G,dt);
    if(vuoro||G.oma)G.juuri.updateWorldMatrix(true,true);   // muiden pelaajien katse on vapaa, joten niille riittää jousivuoro
    vkKasvot(G,s,dt,wHurt,wAct,actN);
    if(vuoro){G.jousi.paivita(G.dtK);G.dtK=0}}
  if(typeof aseJanne==='function')aseJanne(v,s);
}
// Kiertää luuta mallin akselin (juuren koordinaatistossa) ympäri
function vkKierra(G,luu,akseli,kulma){const qm=vkMalliQ(luu.parent,G.juuri,G.qc),inv=G.qb.copy(qm).invert();
  const ax=(G.ax||(G.ax=new T.Vector3())).copy(akseli).applyQuaternion(inv).normalize();G.qa.setFromAxisAngle(ax,kulma);luu.quaternion.premultiply(G.qa)}
// Varjoluurangon (v.hips ...) asento luihin painolla w: luu_malli = pivot_malli * N
function vkKohdista(v,w){const G=v.glb,qp=new T.Quaternion(),qh=new T.Quaternion(),qr=new T.Quaternion().copy(G.juuri.quaternion).invert();
  for(const k of VK_YLA){const pv=v[k],l=G.luu[k];if(!pv||!l)continue;
    vkMalliQ(pv,v.g,qp);qp.premultiply(qr).multiply(VK.N[k]);           // haluttu suunta juuren koordinaatistossa
    vkMalliQ(l.parent,G.juuri,qh);qh.invert().multiply(qp);              // -> luun paikallinen
    l.quaternion.slerp(qh,w)}}
// Onko mallissa oma kuolemaklippi? Silloin vanhaa kaatumiskiertoa (g.rotation.x) ei tehdä.
const vkKuolemaKlippi=v=>!!(v&&v.glb&&VK.klipit.death);
const VK_DIR=new T.Vector3();
// Kameran katseen pystykulma jousella tähtäämiseen
const vkTahtays=()=>Math.asin(clamp(camera.getWorldDirection(VK_DIR).y,-1,1));
// Mallit järjestyksessä (VK_MALLIT): ensimmäinen, joka latautuu ja kelpaa, otetaan käyttöön.
if(typeof ladattuMalli==='function')(async()=>{
  for(const id of VK_MALLIT){const[g,lisa]=await Promise.all([ladattuMalli(id),id==='viikinki-v2'?ladattuMalli('viikinki-v2-taistelu'):null]);if(!g)continue;
    if(lisa)for(const c of lisa.animations)if(!g.animations.some(x=>x.name===c.name))g.animations.push(c);   // taisteluklipit: sama luuranko
    try{if(vkValmistele(g)){console.info('GLB-malli käytössä: '+id+' ('+Object.keys(VK.klipit).join(', ')+')');return}}catch(e){console.info('GLB-viikinkiä '+id+' ei voitu käyttää: '+e.message)}}
  if(typeof malliPuuttuu==='function')malliPuuttuu('viikinki')})();
