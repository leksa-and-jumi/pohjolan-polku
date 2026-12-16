/* GLB-viikinki: Meshyn riggattu malli assets/models/viikinki.glb pelaajalle ja moninpelin muille pelaajille.
 *
 * Sovitin pitää makeViking()-rajapinnan ennallaan. Vanha koodilla piirretty runko jää hahmoon näkymättömänä
 * "varjoluurankona": applyPoseTo(V,curP) kirjoittaa edelleen sen pivotteihin (V.shR, V.elR ...), joten mikään
 * pelin muu koodi ei muutu eikä pose-koodi kirjoita mixerin päälle. Näkyvä malli on GLB:n SkinnedMesh, jota
 * AnimationMixer liikuttaa. Sen jälkeen samassa ruudussa luihin lisätään proseduraaliset osat:
 *  - TAP ja PUNCH (ei klippiä): varjoluurangon pivottien asento siirretään ylävartalon luihin (kohdistus).
 *  - Jousella tähtäys: hahmo kääntyy sivuttain kuten klipissä, ja ylävartalo kallistuu kameran suuntaan.
 * Työkalut (kirves, miekka, vasara, kilpi, jousi, soihtu) siirretään vanhoista ranteista käsiluihin
 * kiinnitettyihin "pistorasioihin", joiden akselit vastaavat vanhan ranne-pivotin akseleita.
 * Jos GLB puuttuu tai lataus epäonnistuu, mitään ei tapahdu ja peli käyttää vanhaa mallia.
 * Animaatio on vain visuaalinen: täällä ei kutsuta rnd():tä eikä muuteta pelin tilaa. */
const VK={valmis:false,S:1};
const VK_KORKEUS=2.0;                      // makeVikingin korkeus (mitattu 2,0 u); GLB on 1,8 m
// Pelin pivot -> Mixamo-luu (tools/putki/luukartat.json, 'humanoidi'). Nimistä poistetaan etuliite 'mixamorig'.
const VK_LUUT={hips:['Hips','Pelvis'],spine:['Spine','Spine01'],head:['Head','Head01'],shL:['LeftArm','LeftUpperArm'],shR:['RightArm','RightUpperArm'],
  elL:['LeftForeArm','LeftLowerArm'],elR:['RightForeArm','RightLowerArm'],wrL:['LeftHand','L_Hand'],wrR:['RightHand','R_Hand'],
  thL:['LeftUpLeg','LeftThigh'],thR:['RightUpLeg','RightThigh'],knL:['LeftLeg','LeftShin'],knR:['RightLeg','RightShin']};
const VK_YLA=['spine','head','shL','elL','wrL','shR','elR','wrR'];   // TAP/PUNCH-kohdistus (jalat tulevat mixeriltä)
// Kertaluontoiset klipit: [pelin act.t, klipin aika s]. Osumahetki (act.hitT) osuu klipin iskuun.
// Ajat mitattu klipeistä (käden korkeus ja nopeus). Uusi klippi ilman riviä soitetaan alusta loppuun.
const VK_AJAT={chop:[[0,3.4],[.42,4.05],[.58,4.5],[1,5.1]],mine:[[0,.75],[.42,1.16],[.58,1.6],[1,1.83]],
  slash:[[0,.15],[.4,.42],[.55,.55],[1,1.1]],punch:null,tap:null};
const VK_ACT={chop:'chop',rock:'mine',slash:'slash',punch:'punch',tap:'tap'};  // P.act.kind -> klipin nimi
const vkNimi=n=>String(n||'').replace(/^mixamorig[:_]?/i,'').toLowerCase();
function vkEtsi(root,nimet){let l=null;for(const n of nimet){const k=n.toLowerCase();root.traverse(o=>{if(!l&&o.isBone&&vkNimi(o.name)===k)l=o});if(l)break}return l}
// Kopio, jonka SkinnedMesh käyttää kopion omia luita (kuten SkeletonUtils.clone).
function vkKloonaa(src){const kopio=src.clone(true),pari=new Map();
  const kay=(a,b)=>{pari.set(a,b);for(let i=0;i<a.children.length;i++)kay(a.children[i],b.children[i])};kay(src,kopio);
  pari.forEach((b,a)=>{if(a.isSkinnedMesh){const s=a.skeleton.clone();s.bones=a.skeleton.bones.map(x=>pari.get(x));b.bind(s,a.bindMatrix)}});
  return kopio}
// Luun suunta mallin koordinaatistossa (juuresta luuhun asti kerrottu kvaternio)
function vkMalliQ(o,juuri,q){q.identity();const ketju=[];for(let p=o;p&&p!==juuri;p=p.parent)ketju.push(p);for(let i=ketju.length-1;i>=0;i--)q.multiply(ketju[i].quaternion);return q}
// Luonnollinen nopeus: jalka maassa liikkuu taaksepäin samaa vauhtia kuin hahmo eteenpäin.
function vkNopeus(scene,clip,jalka){if(!clip||!jalka)return 0;const mx=new T.AnimationMixer(scene),a=mx.clipAction(clip);a.play();const N=48,ps=[],p=new T.Vector3();
  for(let i=0;i<=N;i++){a.time=clip.duration*i/N;mx.update(0);scene.updateMatrixWorld(true);jalka.getWorldPosition(p);ps.push(p.clone())}a.stop();mx.uncacheRoot(scene);
  const ymin=Math.min(...ps.map(q=>q.y)),v=[];for(let i=1;i<=N;i++)if(ps[i].y<ymin+.025&&ps[i-1].y<ymin+.025)v.push(Math.abs(ps[i].z-ps[i-1].z)/(clip.duration/N));
  v.sort((x,y)=>x-y);return v.length?v[v.length>>1]:0}

function vkValmistele(g){
  const scene=g&&g.scene;if(!scene||!g.animations||!g.animations.length)return false;
  let mesh=null;scene.traverse(o=>{if(o.isSkinnedMesh&&!mesh)mesh=o});if(!mesh)return false;
  scene.updateMatrixWorld(true);const box=new T.Box3().setFromObject(scene),kork=box.max.y-box.min.y;if(!(kork>.1))return false;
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
  VK.S=VK_KORKEUS/kork;VK.gltf=g;VK.luu=luu;VK.N=N;VK.klipit=klipit;
  // kävelyn ja juoksun luonnollinen nopeus (pelin yksiköissä) -> timeScale
  const testi=vkKloonaa(scene),jalka=vkEtsi(testi,['LeftFoot','L_Foot']);
  VK.vWalk=(vkNopeus(testi,klipit.walk&&klipit.walk.k,jalka)||1.2)*VK.S;VK.vRun=(vkNopeus(testi,klipit.run&&klipit.run.k,jalka)||4.5)*VK.S;
  VK.valmis=true;return true}

// Pistorasia luuhun: akselit kuten vanhan rungon pivotilla neutraalissa asennossa, koko pelin yksiköissä.
// Jos z on annettu (luun oma akseli), rasian +Z = z ja +Y = -luun Y (kämmenestä ranteeseen), kuten vanhassa ranteessa:
// oikean käden nyrkin läpi kulkeva varsi on Mixamo-luun -X (tarkistettu chop-, mine- ja slash-klipeistä).
function vkRasia(luu,Nk,y,z){const r=new T.Group();
  if(z){const Y=new T.Vector3(0,-1,0),Z=new T.Vector3(...z);r.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(Y,Z),Y,Z))}
  else r.quaternion.copy(Nk).invert();r.position.set(0,y||0,0);r.scale.setScalar(1/VK.S);luu.add(r);return r}

// Päivittää makeVikingin palauttaman hahmon GLB-malliksi (kerran). Palauttaa true, jos onnistui.
function vkPuku(v){if(v.glb||!VK.valmis)return !!v.glb;
  try{
    const malli=vkKloonaa(VK.gltf.scene),juuri=new T.Group();juuri.scale.setScalar(VK.S);juuri.add(malli);
    const luu={};for(const k in VK_LUUT)luu[k]=vkEtsi(malli,VK_LUUT[k]);
    const mats=[];malli.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();[].concat(o.material).forEach(m=>{if(m.map)m.map.anisotropy=ANI;m.userData.vari=m.color.clone();mats.push(m)})}});
    const mixer=new T.AnimationMixer(malli),toim={};
    for(const n in VK.klipit){const c=VK.klipit[n],t={};for(const h of ['y','a']){const a=mixer.clipAction(c[h]);a.enabled=false;a.setEffectiveWeight(0);a.play();
        if(n!=='idle'&&n!=='walk'&&n!=='run'){a.paused=true;a.setLoop(T.LoopOnce);a.clampWhenFinished=true}t[h]=a}toim[n]=t}
    // työkalut vanhoista ranteista käsiluihin (kaikki Groupit: kirves, miekka, vasara, kilpi, jousi, soihtu)
    const rR=vkRasia(luu.wrR,VK.N.wrR,.075,[-1,0,0]),rL=vkRasia(luu.wrL,VK.N.wrL,.075);
    for(const[vanha,uusi]of [[v.wrR,rR],[v.wrL,rL]])for(const o of [...vanha.children])if(o.isGroup)uusi.add(o);
    // kypärät vanhasta päästä pääluuhun (panssaritasot 2-7)
    const rP=vkRasia(luu.head,VK.N.head,.02);rP.scale.multiplyScalar(1.12);
    for(const o of [v.helmet,v.AR&&v.AR.h3,v.AR&&v.AR.h4])if(o){rP.add(o);o.position.set(0,0,0)}
    v.hips.visible=false;v.g.add(juuri);
    v.glb={juuri,malli,luu,mixer,toim,mats,paino:{},osumaT:0,draw:0,sp2:vkEtsi(malli,['Spine2','Spine02','Spine1']),qa:new T.Quaternion(),qb:new T.Quaternion(),qc:new T.Quaternion()};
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

// Kertaluontoisen klipin aika pelin act.t:n mukaan
function vkAika(nimi,t,dur){const k=VK_AJAT[nimi];if(!k)return clamp(t)*dur;for(let i=1;i<k.length;i++)if(t<=k[i][0]){const a=k[i-1],b=k[i];return Math.min(dur,lerp(a[1],b[1],(t-a[0])/(b[0]-a[0])))}return Math.min(dur,k[k.length-1][1])}
const VK_Z=new T.Vector3(0,0,1);
function vkOsuma(v){if(v.glb)v.glb.osumaT=.55}
const vkKirjekuori=(t,sis,ulos)=>clamp(t/sis)*clamp((1-t)/ulos);

/* Joka ruutu: s = {sp, run, ground, vy, ak, at, blk, drw, draw, dead, aim}. Kutsutaan applyPoseTo:n jälkeen. */
function vkAnimoi(v,s,dt){
  if(!v.glb&&!(VK.valmis&&vkPuku(v)))return;
  const G=v.glb,K=VK.klipit,on=n=>!!K[n],P_=G.paino;
  // 1) perustila: idle / walk / run / jump, ylävartalolle lisäksi block ja bow
  let kanta='idle';if(s.dead)kanta=on('death')?'death':on('hurt')?'hurt':'idle';else if(!s.ground&&on('jump'))kanta='jump';else if(s.sp>.1)kanta=s.sp<3.2&&on('walk')?'walk':on('run')?'run':'walk';
  if(!on(kanta))kanta='idle';
  let yla=kanta;if(!s.dead){if(s.drw&&on('bow'))yla='bow';else if(s.blk&&on('block'))yla='block'}
  const ala=(yla==='bow'||yla==='block')&&s.sp<=.1&&s.ground?yla:kanta;      // paikallaan koko vartalo
  const k=1-Math.exp(-dt*(s.dead?4:11));
  for(const n in P_){const p=P_[n];p.y+=((n===yla?1:0)-p.y)*k;p.a+=((n===ala?1:0)-p.a)*k}
  // 2) kertaluontoiset: isku klippinä tai proseduraalisesti (varjoluurangosta)
  const actN=s.ak?VK_ACT[s.ak]:null,actK=actN&&on(actN)?actN:null,actT=clamp(+s.at||0);
  const wAct=actN&&!s.dead?vkKirjekuori(actT,actK?.08:.12,actK?.18:.2):0;
  if(G.osumaT>0)G.osumaT-=dt;const wHurt=!s.dead&&on('hurt')&&G.osumaT>0&&!actN?.75*vkKirjekuori(1-G.osumaT/.55,.15,.4):0;
  // 3) painot: perustila * (1 - päällä olevat), summa aina 1 per puolisko
  const T_=G.toim;
  for(const n in T_){const p=P_[n];let wy=p.y*(1-wHurt),wa=p.a;
    if(n==='hurt'){wy+=wHurt}
    if(actK){wy=wy*(1-wAct)+(n===actK?wAct:0);wa=wa*(1-wAct)+(n===actK?wAct:0)}
    for(const[h,w]of [['y',wy],['a',wa]]){const a=T_[n][h];a.enabled=w>.002;a.setEffectiveWeight(a.enabled?w:0)}}
  // 4) ajat: silmukat juoksevat mixerissä, muut asetetaan suoraan
  const vs=s.sp>.1?s.sp:0;
  if(T_.walk){const ts=clamp(vs/VK.vWalk,.7,2.2);T_.walk.y.timeScale=T_.walk.a.timeScale=ts}
  if(T_.run){const ts=clamp(vs/VK.vRun,.7,1.6);T_.run.y.timeScale=T_.run.a.timeScale=ts}
  const aseta=(n,t)=>{if(T_[n]){const d=K[n].k.duration;T_[n].y.time=T_[n].a.time=clamp(t,0,d-1e-3)}};
  // hyppy: ilmassa klipin ilmaosa (noin 27 %..55 % kestosta) pystynopeuden mukaan
  if(T_.jump){const u=clamp((7.5-(s.vy||0))/15);aseta('jump',K.jump.k.duration*lerp(.27,.55,u))}
  if(T_.block){G.blkT=(G.blkT||0)+dt;aseta('block',.12+.2*(.5-.5*Math.cos(G.blkT*1.6)))}
  if(T_.bow){if(s.drw)G.draw=Math.min(1,s.draw??(G.draw+dt/.8));else G.draw=0;aseta('bow',lerp(1.95,3.4,G.draw))}
  if(T_.hurt){aseta('hurt',s.dead?.6:(1-Math.max(0,G.osumaT||0)/.55)*1.0)}
  if(T_.death&&s.dead){G.deadT=(G.deadT||0)+dt;aseta('death',G.deadT)}else G.deadT=0;
  if(actK)aseta(actK,vkAika(actK,actT,K[actK].k.duration));
  G.mixer.update(dt);
  // 5) jousi: klipin ampuja tähtää vasemmalle (+X), joten hahmo käännetään sivuttain
  const wBow=P_.bow?P_.bow.y:0;G.juuri.rotation.y=-PI/2*wBow;
  // tähtäys ylös/alas: sivuttaisasennossa juuren +X osoittaa eteen, joten ylävartaloa kierretään Z-akselin ympäri
  if(wBow>.01&&s.aim&&G.sp2)vkKierra(G,G.sp2,VK_Z,clamp(s.aim,-.8,.8)*wBow)
  // 6) TAP/PUNCH ilman klippiä: ylävartalo varjoluurangosta
  if(actN&&!actK&&wAct>0)vkKohdista(v,wAct);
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
if(typeof ladattuMalli==='function')ladattuMalli('viikinki').then(g=>{
  if(!g){if(typeof malliPuuttuu==='function')malliPuuttuu('viikinki');return}
  try{if(vkValmistele(g))console.info('GLB-malli käytössä: viikinki ('+Object.keys(VK.klipit).join(', ')+')')}catch(e){console.info('GLB-viikinkiä ei voitu käyttää: '+e.message)}});
