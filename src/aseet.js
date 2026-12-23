/* Aseet ja kilvet GLB-malleina: assets/models/ase-kirves-1..7, ase-miekka-2..7, ase-kilpi-1..7, ase-jousi, ase-vasara
 * (tools/putki/aseet.py; sopimus docs/3d-putki.md "Resepti: aseet ja kilvet": origo = ote, varsi +Y, terä +Z;
 * kilvellä origo takapinnassa ja etupinta +Z; jousen raajojen kärjet scenen extrasissa "ase").
 *
 * - Mallit ladataan laiskasti: vain se, mikä jollakulla on kädessä (oma pelaaja ja moninpelin muut pelaajat).
 *   Siihen asti, tai jos lataus epäonnistuu, näkyy rigs.js:n koodigeometria (makeViking: axe, sword, hammer,
 *   shield, bow). Materiaalit ja verkot jaetaan kopioiden kesken (scene.clone jakaa ne).
 * - Vanha koodiviikinki: malli menee vanhan pivotin (v.axe ...) sisään. Pivotin akselit: varsi +Z, terä -Y.
 * - GLB-viikinki (src/viikinki.js): malli kiinnitetään käsiluun "otteeseen", joka lasketaan luurangon sormista:
 *   origo nyrkin sisällä, +Y = varsi peukalon puolelle (hieman vinosti kämmenen poikki), +Z = rystysten suunta.
 *   Sormet ja peukalo kiertyvät kahvan ympärille (ote, kahvan paksuuden mukaan). Kiertymät ratkaistaan kerran
 *   lepoasennossa (kosketus kahvan pintaan) ja sekoitetaan joka ruudussa mixerin asennon päälle ennen jousiluita.
 * - Kilpi: vasemman kämmenselän puolelle (kyynärvarren suuntaisesti, kupu ulospäin), vasen käsi nyrkissä.
 * - Jousi: vasempaan nyrkkiin, selkä rystysten suuntaan. Jänne (THREE.Line) raajojen kärjestä kärkeen; jännitettäessä
 *   keskikohta seuraa oikean käden etusormea.
 * - Hehkuvat tasot (tähti, huurre, suo, tuli, kide): GLB:n emissiveTexture, voimakkuus ASE_HEHKU-taulukosta.
 * - Metalli: pelissä ei ole ympäristökarttaa, joten aseille tehdään kerran pieni PMREM-taivas (gradientti). Sen voimakkuus
 *   seuraa päivänvaloa (hemi-valo), ettei terä kiillä yöllä.
 * Kaikki on visuaalista: ei rnd()-kutsuja eikä pelin tilan muutoksia. */
const ASE={tpl:{},tila:{},env:undefined,mats:[],ote:{},janneM:null};
const ASE_PAIKAT=['axe','sword','hammer','shield','bow'];
const ASE_HEHKU={tahti:1.5,huurre:1.1,suo:1.6,tuli:2.0,kide:1.8};   // emissiveIntensity tasoittain
const ASE_KIILTO=.85;                                               // ympäristökartan voimakkuus päivällä
// Mallin id paikan ja tason mukaan. Taso 0 tai puuttuva = ei mallia (koodigeometria, kuten ennen).
function aseId(p,t){t=t|0;
  if(p==='axe')return t>0?'ase-kirves-'+Math.min(7,t):null;
  if(p==='sword')return t>0?'ase-miekka-'+clamp(t,2,7):null;
  if(p==='shield')return t>0?'ase-kilpi-'+Math.min(7,t):null;
  if(p==='bow')return 'ase-jousi';if(p==='hammer')return 'ase-vasara';return null}
// Pelaajan tasot: oma pelaaja tiers-taulukosta, muut verkosta (gearOn: v.aseTaso)
function aseTasot(v){return v===V?{axe:tiers.axe,sword:tiers.sword,shield:tiers.shield,bow:1,hammer:1}:Object.assign({bow:1,hammer:1},v.aseTaso||{})}

// Pieni ympäristökartta metallille: taivas ylhäällä, maa alhaalla (kerran)
function aseYmparisto(){if(ASE.env!==undefined)return ASE.env;ASE.env=null;
  try{const s=new T.Scene(),g=new T.SphereGeometry(10,24,12),n=g.attributes.position.count,c=new Float32Array(n*3),a=col('#9fc2e6'),h=col('#d9d2c0'),m=col('#3b3226'),t=new T.Color();
    for(let i=0;i<n;i++){const y=g.attributes.position.getY(i)/10;if(y>0)t.copy(h).lerp(a,Math.pow(y,.6));else t.copy(h).lerp(m,Math.pow(-y,.5));c[i*3]=t.r;c[i*3+1]=t.g;c[i*3+2]=t.b}
    g.setAttribute('color',new T.BufferAttribute(c,3));s.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
    const pm=new T.PMREMGenerator(renderer);ASE.env=pm.fromScene(s,.03).texture;pm.dispose();g.dispose()}catch(e){ASE.env=null}
  return ASE.env}

// Malli valmiiksi kerran (jaettu kaikille kopioille)
function aseValmistele(g){const sc=g.scene;let ase={};try{ase=JSON.parse(sc.userData.ase||'{}')}catch(e){ase={}}
  const env=aseYmparisto(),mats=new Set();
  sc.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;
    for(const m of [].concat(o.material)){if(mats.has(m))continue;mats.add(m);if(m.map)m.map.anisotropy=ANI;
      if(env){m.envMap=env;m.envMapIntensity=ASE_KIILTO}else{m.metalness=Math.min(m.metalness,.3)}   // ilman ympäristöä metalli olisi musta
      if(m.emissiveMap){m.emissive.setRGB(1,1,1);m.emissiveIntensity=ASE_HEHKU[ase.hehku]||1}
      m.needsUpdate=true;ASE.mats.push(m)}});
  return{id:g.malliId,scene:sc,ase,sade:ase.ote_sade||.024}}
// Palauttaa valmiin mallin tai null (ja aloittaa latauksen ensimmäisellä kysymällä)
function aseTpl(id){const s=ASE.tila[id];if(s==='ok')return ASE.tpl[id];if(s)return null;
  if(typeof ladattuMalli!=='function'){ASE.tila[id]='ei';return null}
  ASE.tila[id]='lataa';
  ladattuMalli(id).then(g=>{if(!g){ASE.tila[id]='ei';if(typeof malliPuuttuu==='function')malliPuuttuu(id);return}
    try{ASE.tpl[id]=aseValmistele(g);ASE.tila[id]='ok'}catch(e){ASE.tila[id]='ei';console.info('Asetta '+id+' ei voitu käyttää: '+e.message)}});
  return null}

// Kopio pelaajalle. Jousella oma jänne (Line, kolme pistettä: yläkärki, keskikohta, alakärki).
function aseKopio(tpl){const k=new T.Group();k.add(tpl.scene.clone(true));k.userData.tpl=tpl;
  const kj=tpl.ase.karjet;
  if(tpl.ase.tyyppi==='jousi'&&Array.isArray(kj)&&kj.length===2){
    if(!ASE.janneM)ASE.janneM=new T.LineBasicMaterial({color:col('#e6dcc6')});
    const p=new Float32Array(9);p.set(kj[0],0);p.set(kj[1],6);for(let i=0;i<3;i++)p[3+i]=(kj[0][i]+kj[1][i])/2;
    const gg=new T.BufferGeometry();gg.setAttribute('position',new T.BufferAttribute(p,3));
    const L=new T.Line(gg,ASE.janneM);L.frustumCulled=false;k.add(L);k.userData.janne={L,lepo:new T.Vector3().fromArray(p,3)}}
  return k}

/* ---------- ote (GLB-viikinki) ---------- */
const ASE_OTE={kallistus:.32,syvyys:.9,kammen:.02,sormiPaksuus:.0085,min:.012,max:.03,
  kulmat:[95,105,85],peukalo:[45,60,70]};   // radiaaneiksi alla; nivelten enimmäiskulmat (astetta)
const ASE_SORMET=['Index','Middle','Ring','Pinky'];
const ASE_V=[new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3()],ASE_Q=[new T.Quaternion(),new T.Quaternion()];
// Käden mittasuhteet lepoasennosta (käsiluun koordinaatistossa, mallin metreinä). Kerran per puoli.
function aseKasi(puoli){const avain='k'+puoli;if(ASE.ote[avain]!==undefined)return ASE.ote[avain];ASE.ote[avain]=null;
  const root=VK.gltf.scene,kasi=vkEtsi(root,[puoli+'Hand']);if(!kasi)return null;
  const ketjut={};for(const s of ['Thumb',...ASE_SORMET]){const k=[];for(let i=1;i<=4;i++){const b=vkEtsi(root,[puoli+'Hand'+s+i]);if(!b)break;k.push(b)}if(k.length>=3)ketjut[s]=k}
  if(!ketjut.Index||!ketjut.Pinky||ketjut.Index[0].parent!==kasi||ketjut.Pinky[0].parent!==kasi)return null;
  const K=new T.Vector3();let n=0;for(const s of ASE_SORMET)if(ketjut[s]&&ketjut[s][0].parent===kasi){K.add(ketjut[s][0].position);n++}K.divideScalar(n);
  const Yh=K.clone().normalize(),A=ketjut.Index[0].position.clone().sub(ketjut.Pinky[0].position);A.addScaledVector(Yh,-A.dot(Yh)).normalize();
  const Np=new T.Vector3().crossVectors(A,Yh).normalize();
  if(ketjut.Thumb&&ketjut.Thumb[0].position.dot(Np)<0)Np.negate();     // kämmenen puoli = peukalon tyven puoli
  // Mixerin kanavat: sormiluut, joita klipit liikuttavat (muut palautetaan lepoasentoon joka ruutu)
  const kanavat=new Set();for(const n in VK.klipit)for(const t of VK.klipit[n].k.tracks)kanavat.add(t.name.slice(0,t.name.lastIndexOf('.')));
  return ASE.ote[avain]={kasi:kasi.name,ketjut,K,Yh,A,Np,kanavat,ratk:{}}}
// Otteen kehys (kahvan keskilinja) säteellä r: { o, q } käsiluun koordinaatistossa
function aseKehys(H,r){const Ad=H.A.clone().addScaledVector(H.Yh,ASE_OTE.kallistus).normalize();
  const o=H.K.clone().multiplyScalar(ASE_OTE.syvyys).addScaledVector(H.Np,ASE_OTE.kammen+r);
  const Z=H.Yh.clone().addScaledVector(Ad,-H.Yh.dot(Ad)).normalize(),X=new T.Vector3().crossVectors(Ad,Z);
  return{o,Ad,q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Ad,Z))}}
// Sormien kiertymät kahvan ympärille (kosketus pintaan): paikalliset kvaterniot luun nimen mukaan. Välimuisti säteen mukaan.
function aseRatkaise(H,r){const avain=Math.round(r*1000);if(H.ratk[avain])return H.ratk[avain];
  const kehys=aseKehys(H,r),R=r+ASE_OTE.sormiPaksuus,tulos={},etaisyys=p=>{const d=ASE_V[3].copy(p).sub(kehys.o);return d.addScaledVector(kehys.Ad,-d.dot(kehys.Ad)).length()};
  for(const s in H.ketjut){const ketju=H.ketjut[s],juuri=new T.Object3D(),sim=[];let ed=juuri;
    for(const b of ketju){const o=new T.Object3D();o.position.copy(b.position);o.quaternion.copy(b.quaternion);o.scale.copy(b.scale);ed.add(o);sim.push(o);ed=o}
    // Sormenpää: viimeinen luu (…4) on pään nivel; sen ohi jatketaan saman verran kuin edellinen jänne
    const paat=()=>{juuri.updateMatrixWorld(true);const p=sim.map(o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld));const n=p.length;p.push(p[n-1].clone().add(p[n-1].clone().sub(p[n-2]).multiplyScalar(.6)));return p};
    const maxK=(s==='Thumb'?ASE_OTE.peukalo:ASE_OTE.kulmat).map(x=>x*PI/180);
    const kierra=(i,kulma,akseli)=>{const o=sim[i],qp=ASE_Q[0];o.parent.getWorldQuaternion(qp);const qa=ASE_Q[1].setFromAxisAngle(akseli,kulma);
      o.quaternion.premultiply(qp.clone().invert().multiply(qa).multiply(qp))};   // maailman (= käden) akselin ympäri
    for(let i=0;i<Math.min(3,sim.length-1);i++){
      const lepo=sim[i].quaternion.clone(),koe=(k,ak)=>{sim[i].quaternion.copy(lepo);if(k)kierra(i,k,ak);const p=paat();let m=1e9;for(let j=i+1;j<p.length;j++){m=Math.min(m,etaisyys(p[j]));m=Math.min(m,etaisyys(p[j].clone().add(p[j-1]).multiplyScalar(.5)))}return m};
      // peukalo kiertyy kahvan ympäri, mutta tyvinivel myös kämmenen yli (vastakkaisasento)
      const ak=s==='Thumb'&&i===0?H.Yh.clone().negate():kehys.Ad.clone();
      const merkki=koe(.2,ak)<=koe(-.2,ak)?1:-1;ak.multiplyScalar(merkki);
      let paras=0;for(let k=0;k<=maxK[i]+1e-6;k+=.026){paras=k;if(koe(k,ak)<=R)break}
      sim[i].quaternion.copy(lepo);if(paras)kierra(i,paras,ak)}
    ketju.forEach((b,i)=>{if(i<3)tulos[b.name]=sim[i].quaternion.clone()})}
  return H.ratk[avain]={kehys,q:tulos}}
// Otteen säde aseen mukaan (pelin yksiköt -> mallin metrit), rajattu nyrkin kokoon
const aseSade=(r)=>clamp((r||.024)/(VK.S||1),ASE_OTE.min,ASE_OTE.max);
// Kiinnityspisteet GLB-viikingin käsiluihin (R = oikea ote, L = vasen ote, K = kilpi). Lapset pelin yksiköissä.
function aseKiinnitykset(G){if(G.aseK)return G.aseK;const kk={};
  for(const[k,luu]of [['R',G.luu.wrR],['L',G.luu.wrL],['K',G.luu.wrL]]){const g=new T.Group();g.scale.setScalar(1/VK.S);luu.add(g);kk[k]=g}
  const HL=aseKasi('Left');
  if(HL){// kilpi: kämmenselän puolelle kyynärvarren suuntaisesti, kupu ulospäin, keskikohta kämmenen kohdalla
    const Z=HL.Np.clone().negate(),Y=HL.Yh.clone().negate(),X=new T.Vector3().crossVectors(Y,Z);
    kk.K.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,Z));kk.K.position.copy(HL.K).multiplyScalar(.55).addScaledVector(Z,.028);
    // kallistus ranteen ympäri X-akselilla, jotta kyynärvarsi jää kilven taakse eikä puhkaise sitä (ranne on taivutettu)
    const K=kk.K,h=new T.Vector3().copy(K.position).negate().applyQuaternion(K.quaternion.clone().invert()).multiplyScalar(VK.S),
      R=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),ASE_KILPI.kallistus);
    K.position.add(h.clone().sub(h.clone().applyQuaternion(R)).add(new T.Vector3(0,0,ASE_KILPI.ulos)).applyQuaternion(K.quaternion).multiplyScalar(1/VK.S));K.quaternion.multiply(R)}
  // selkä: kilpi selkään, kun kädessä on jousi (Spine2:n lapsi; lepoasennon mallikoordinaateista)
  const sp=G.sp2;if(sp){const root=VK.gltf.scene,lahde=vkEtsi(root,[vkNimi(sp.name)]);
    if(lahde){root.updateMatrixWorld(true);const M=new T.Matrix4().copy(root.matrixWorld).invert().multiply(lahde.matrixWorld),inv=M.clone().invert();
      const p=new T.Vector3().setFromMatrixPosition(M).add(new T.Vector3(...ASE_SELKA.siirto)),q=new T.Quaternion().setFromRotationMatrix(M);
      const g=new T.Group();g.position.copy(p).applyMatrix4(inv);
      // kupu taaksepäin (-Z mallissa), kilven "ylös" ylös ja hieman vinossa
      g.quaternion.copy(q).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(ASE_SELKA.kallistus,PI,ASE_SELKA.kierto)));
      g.scale.setScalar(1/VK.S);sp.add(g);kk.S=g}}
  return G.aseK=kk}
const ASE_KILPI={kallistus:.34,ulos:.055};   // kallistus: rad ranteen ympäri (kilven taso kyynärvarren suuntaiseksi); ulos: m kilven +Z:aan (nyrkki ja kyynärvarsi taakse)
const ASE_SELKA={siirto:[0,.02,-.2],kallistus:-.12,kierto:.35};   // kilpi selässä (mallin metrit ja radiaanit)
function aseAsetaOte(G,puoli,r){const H=aseKasi(puoli==='R'?'Right':'Left'),g=G.aseK&&G.aseK[puoli];if(!H||!g)return;
  const ra=aseRatkaise(H,r);g.position.copy(ra.kehys.o);g.quaternion.copy(ra.kehys.q);g.userData.r=r}

/* ---------- joka ruutu ---------- */
// Näkyvyys, mallit ja kiinnitys. s = vkAnimoin tila (drw, draw). Kutsutaan vkAnimoista (myös koodiviikingille).
function aseetPaivita(v,s,dt){const G=v.glb,tasot=aseTasot(v);if(!v.aseI)v.aseI={};
  if(G)aseKiinnitykset(G);
  for(const p of ASE_PAIKAT){const grp=v[p];if(!grp)continue;let inst=v.aseI[p];
    const nak=grp.visible,id=nak?aseId(p,tasot[p]):null,tpl=id?aseTpl(id):null;
    if(inst&&(!tpl||inst.userData.tpl!==tpl)){inst.parent&&inst.parent.remove(inst);inst=v.aseI[p]=null}
    if(tpl&&!inst)inst=v.aseI[p]=aseKopio(tpl);
    // kiinnitys: GLB-viikingillä käsiluun otteeseen, muuten vanhan pivotin sisään (varsi +Z, terä -Y)
    if(inst){const jousi=v.bow&&v.bow.visible,kohde=G?(p==='shield'?(jousi&&G.aseK.S?G.aseK.S:G.aseK.K):p==='bow'?G.aseK.L:G.aseK.R):grp;
      if(inst.parent!==kohde){kohde.add(inst);
        if(G){inst.position.set(0,0,0);inst.rotation.set(0,0,0)}
        else if(p==='shield'){inst.position.set(-.02,0,0);inst.rotation.set(0,PI/2,0)}
        else{inst.position.set(0,0,0);inst.rotation.set(PI/2,0,0)}}
      inst.visible=nak}
    const piilota=!!inst;if(grp.userData.aseKoodiPiilossa!==piilota){grp.userData.aseKoodiPiilossa=piilota;for(const o of grp.children)if(o!==inst&&!o.isLight)o.visible=!piilota}}
  // otteen säde oikeassa kädessä aseen mukaan
  if(G){const oik=['axe','sword','hammer'].map(p=>v.aseI[p]).find(x=>x&&x.visible),r=aseSade(oik?oik.userData.tpl.sade:.024);
    if(G.aseK.R.userData.r!==r)aseAsetaOte(G,'R',r);
    const rv=aseSade(v.aseI.bow?v.aseI.bow.userData.tpl.sade:.026);if(G.aseK.L.userData.r!==rv)aseAsetaOte(G,'L',rv)}
  // hehku ja kiilto: kerran ruudussa (oma pelaaja), päivänvalon mukaan
  if(v===V&&ASE.mats.length&&typeof hemi!=='undefined'){const k=clamp(hemi.intensity/.6,.15,1.2)*ASE_KIILTO;if(ASE.kiilto!==k){ASE.kiilto=k;for(const m of ASE.mats)if(m.envMap)m.envMapIntensity=k}}}
// Sormien ote GLB-viikingille: mixerin jälkeen ja ennen jousiluita (vkAnimoi)
function aseOte(v,s,dt){const G=v.glb;if(!G||!G.aseK)return;
  const oikea=['axe','sword','hammer'].some(p=>v[p]&&v[p].visible),veto=s&&s.drw?1:0;
  const vasen=(v.shield&&v.shield.visible)||(v.bow&&v.bow.visible)||(v===V&&typeof torchG!=='undefined'&&torchG.visible);
  if(!G.oteW)G.oteW={R:0,L:0};const k=1-Math.exp(-dt*12);
  G.oteW.R+=((s&&s.dead?0:oikea?1:veto?.55:0)-G.oteW.R)*k;G.oteW.L+=((s&&s.dead?.3:vasen?1:0)-G.oteW.L)*k;
  for(const[puoli,nimi]of [['R','Right'],['L','Left']]){const H=aseKasi(nimi),w=G.oteW[puoli];if(!H)continue;
    const ra=aseRatkaise(H,G.aseK[puoli].userData.r||aseSade(.024));
    if(!G.aseSormet)G.aseSormet={};let lista=G.aseSormet[puoli];
    if(!lista){lista=G.aseSormet[puoli]=[];for(const n in ra.q){const b=G.malli.getObjectByName(n);if(b)lista.push({b,n,lepo:b.quaternion.clone(),mixer:H.kanavat.has(n)})}}
    for(const x of lista){if(!x.mixer)x.b.quaternion.copy(x.lepo);if(w>.002)x.b.quaternion.slerp(ra.q[x.n],w)}}
  // Ranteen kallistus (ulnaarinen taivutus): klippien nyrkki on peukalo ylöspäin, jolloin poikittain kämmenessä oleva varsi
  // osoittaisi iskussa suoraan ylös. Ranne taipuu pikkusormen puolelle niin, että terä johtaa iskua ja lepäävä ase roikkuu eteen.
  const H=aseKasi('Right'),wR=G.oteW.R;
  if(H&&wR>.002&&oikea){const ak=s&&s.ak?ASE_RANNE[s.ak]:null,t=clamp(+(s&&s.at)||0);let a=ASE_RANNE.lepo;
    if(ak){let i=1;while(i<ak.length-1&&t>ak[i][0])i++;const A0=ak[i-1],A1=ak[i],u=clamp((t-A0[0])/Math.max(1e-6,A1[0]-A0[0]));a=lerp(A0[1],A1[1],u*u*(3-2*u))}
    if(!H.u)H.u=new T.Vector3().crossVectors(H.A,H.Yh).normalize();
    G.luu.wrR.quaternion.multiply(ASE_Q[0].setFromAxisAngle(H.u,a*wR))}}
// Ranteen kallistus (rad) iskun vaiheen mukaan (P.act.t); lepo = seistessä, kävellessä ja juostessa
const ASE_RANNE={lepo:.45,
  chop:[[0,.45],[.3,-.1],[.42,-.25],[.52,.7],[.62,.75],[.78,.6],[1,.45]],
  rock:[[0,.45],[.3,-.1],[.42,-.25],[.52,.7],[.62,.75],[.78,.6],[1,.45]],
  slash:[[0,.45],[.38,-.05],[.5,.6],[.7,.6],[1,.45]],isku2:[[0,.45],[.38,-.05],[.5,.6],[.7,.6],[1,.45]],
  isku3:[[0,.45],[.38,-.05],[.5,.6],[.7,.6],[1,.45]],pyorahdys:[[0,.45],[.38,-.05],[.5,.6],[.7,.6],[1,.45]],
  lopetus:[[0,.45],[.38,-.05],[.5,.6],[.7,.6],[1,.45]],lopetus2:[[0,.45],[.38,-.05],[.5,.6],[.7,.6],[1,.45]],
  tap:[[0,.45],[.35,0],[.55,.65],[1,.45]]};
// Jänne: keskikohta oikean käden etusormeen jännitettäessä. Kutsutaan vkAnimoin lopussa (maailmamatriisit ajan tasalla).
const ASE_JV=new T.Vector3();
function aseJanne(v,s){const inst=v.aseI&&v.aseI.bow;if(!inst||!inst.visible||!inst.userData.janne)return;const J=inst.userData.janne,w=s&&s.drw?clamp(.25+.75*(+s.draw||0)):0;
  const pos=J.L.geometry.attributes.position;
  if(w>0){let kasi=null;const G=v.glb;
    if(G){if(!G.aseVeto)G.aseVeto=G.malli.getObjectByName((vkEtsi(G.malli,['RightHandIndex2'])||G.luu.wrR).name)||G.luu.wrR;kasi=G.aseVeto}else kasi=v.wrR;
    kasi.updateWorldMatrix(true,false);ASE_JV.setFromMatrixPosition(kasi.matrixWorld);inst.updateWorldMatrix(true,false);J.L.worldToLocal(ASE_JV);ASE_JV.lerp(J.lepo,1-w)}
  else ASE_JV.copy(J.lepo);
  pos.setXYZ(1,ASE_JV.x,ASE_JV.y,ASE_JV.z);pos.needsUpdate=true}
