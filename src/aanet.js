/* Äänet: ladatut äänitiedostot (Envato Elements, lisenssit docs/aanilisenssit.md) WebAudiolla.
 *
 * aani(avain,{x,z,v,r,p}) soittaa tehosteen. Palauttaa true, jos tiedosto on ladattu (tai ääni on niin kaukana,
 * ettei sitä kuulu), muuten false: kutsuja soittaa silloin vanhan koodilla tehdyn äänen, esim.
 *   aani('kirves_puu',{x,z})||snd(190,.1,'triangle',.12,.6)
 * Variaatiot: jokaisesta avaimesta on 1–n tiedostoa (avain-1.m4a ...), joista arvotaan eri kuin edellinen kerta,
 * ja sävelkorkeus vaihtelee hieman (p). x,z = paikka maailmassa: äänenvoimakkuus laskee etäisyyden mukaan ja
 * ääni panoroidaan kameran suunnan mukaan vasemmalle/oikealle. v = voimakkuus, r = perusnopeus (sävelkorkeus).
 *
 * aaniPaivita(dt) (loop.js, joka ruudussa): musiikin tila (rauha/taistelu/pomo) ristihäivytyksellä, taustaäänet
 * (tuuli, metsä, yö, meri, Musta metsä, nuotio) paikan ja vuorokaudenajan mukaan, askeleet maaston mukaan.
 *
 * Tiedostot: assets/aanet/<avain>-<n>.m4a (AAC), tehdään työkalulla tools/aanet/kasittele.py. Artifaktissa saman avaimen
 * tiedostot ovat yhtenä JSON-pakettina (base64, koska assets-blobit eivät hyväksy äänitiedostoja), ja blobit.json kertoo
 * osoitteet nimellä assets/aanet/<avain>.json (sama kartta kuin GLB-malleilla, src/assets.js). Paikallisesti tiedostot ovat gitignoroituja
 * (Envaton lisenssi ei salli raakatiedostojen jakamista julkisessa repossa); jos niitä ei ole, peli käyttää
 * vanhoja ääniä eikä taustaääniä tai musiikkia kuulu.
 *
 * Ei rnd()-kutsuja (simulaatio ja moninpeli pysyvät ennallaan): kaikki arvonta Math.randomilla.
 * AudioContext luodaan vasta Aloita-painalluksella (net.js begin), joten selainten autoplay-esto ei haittaa. */
// Pelin käyttämät avaimet. Tiedostoja (variaatioita) on 1–n: assets/aanet/<avain>-<n>.m4a. Mitkä tiedostot on olemassa,
// kertoo artifaktissa blobit.json (assets/aanet/<avain>.json) ja paikallisesti assets/aanet/lista.json (tools/aanet/kasittele.py kirjoittaa sen),
// joten puuttuvia tiedostoja ei edes yritetä hakea.
const AANI_AVAIMET=('kirves_puu puu_kaatuu puu_maahan hakku_kivi kivi_hajoaa heilautus miekka_osuma kilpi_torjunta jousi_veto jousi_laukaus '+
  'nuoli_osuu vasara keraa syo askel_maa askel_kivi askel_lumi askel_puu askel_vesi susi_ulvonta susi_murina susi_kuolee '+
  'peikko_murina peikko_kuolee pomo_karjunta maa_jysahtaa luut_kalina korppi pelaaja_kipu pelaaja_kuolee ui_klik ui_tehtava '+
  'ui_valmistus arkku_auki amb_tuuli amb_metsa amb_yo amb_meri amb_mustametsa amb_nuotio mus_rauha mus_taistelu mus_pomo').split(' ');
// Oletusvaihtelu sävelkorkeuteen (±) ja voimakkuus avaimittain
const AANI_P={askel_maa:.08,askel_kivi:.08,askel_lumi:.08,askel_puu:.08,askel_vesi:.08,pomo_karjunta:.05,pelaaja_kuolee:0,ui_tehtava:0,ui_valmistus:0};
const AANI_V={askel_maa:.35,askel_kivi:.35,askel_lumi:.35,askel_puu:.4,askel_vesi:.4,ui_klik:.35,keraa:.5,korppi:.55,heilautus:.6};
const AANI_MAXD=55;   // tätä kauempaa ei kuulu
let AANI_ASET={musiikki:.6,tehosteet:.9};
try{const a=JSON.parse(localStorage.getItem('pp-aani')||'null');if(a&&typeof a==='object')for(const k in AANI_ASET)if(typeof a[k]==='number')AANI_ASET[k]=clamp(a[k],0,1)}catch(e){}

const AA={valmis:false,puskurit:{},viim:{},aika:{},soi:0,ulos:null,teho:null,musa:null,
  amb:{},kappaleet:{},kappale:null,tila:'',tilaT:0,taukoT:4,taisteluT:0,askelV:0,maassa:true,ulvontaT:30,murinaT:3,ambT:0};

// Tehosteväylä: vanhat koodiäänet (building.js snd/thud) ja tiedostot kulkevat tämän kautta (tehosteiden voimakkuus)
function aaniUlos(){return AA.teho||(ac?ac.destination:null)}

function aaniAlusta(){
  if(!ac||AA.valmis)return;AA.valmis=true;
  try{
    AA.ulos=ac.createDynamicsCompressor();AA.ulos.threshold.value=-10;AA.ulos.ratio.value=4;AA.ulos.connect(ac.destination);
    AA.teho=ac.createGain();AA.teho.connect(AA.ulos);AA.musa=ac.createGain();AA.musa.connect(AA.ulos);aaniVoimakkuus();
  }catch(e){AA.teho=AA.musa=null;return}
  // Autoplay: jos selain piti kontekstin pysäytettynä, käynnistetään se seuraavasta painalluksesta
  const herata=()=>{if(ac&&ac.state==='suspended')ac.resume().catch(()=>{})};
  addEventListener('pointerdown',herata,true);addEventListener('keydown',herata,true);herata();
  // Käyttöliittymän napit napsahtavat
  addEventListener('click',ev=>{const b=ev.target&&ev.target.closest&&ev.target.closest('button');if(b&&!b.disabled)aani('ui_klik')},true);
  haeBlobKartta().then(async kartta=>{
    // Artifaktissa: yksi blob (JSON-paketti) avainta kohden, ks. aaniPaketti. Paikallisesti: erilliset .m4a-tiedostot.
    if(kartta){
      const avaimet=AANI_AVAIMET.filter(k=>typeof kartta['assets/aanet/'+k+'.json']==='string');
      aaniPuuttuu(avaimet);
      for(const k of aaniJarjestys(avaimet)){const ok=await aaniPaketti(kartta['assets/aanet/'+k+'.json']);if(ok.length)AA.puskurit[k]=ok}
      return}
    let nimet=await fetch('assets/aanet/lista.json').then(r=>r.ok?r.json():[]).catch(()=>[]);
    if(!Array.isArray(nimet))nimet=[];
    const ryhmat={};for(const n of nimet){const m=/^(.+)-(\d+)$/.exec(n);if(m&&AANI_AVAIMET.includes(m[1]))(ryhmat[m[1]]=ryhmat[m[1]]||[]).push(n)}
    aaniPuuttuu(Object.keys(ryhmat));
    for(const k of aaniJarjestys(Object.keys(ryhmat))){const lista=[];
      await Promise.all(ryhmat[k].map((n,i)=>aaniLataa(n).then(b=>{if(b)lista[i]=b})));
      const ok=lista.filter(Boolean);if(ok.length)AA.puskurit[k]=ok}
  });
}
function aaniPuuttuu(on){const puuttuu=AANI_AVAIMET.filter(k=>!on.includes(k));
  if(puuttuu.length)console.info('Äänitiedostoja ei ole: '+puuttuu.join(', ')+'. Niiden tilalla käytetään koodilla tehtyjä ääniä.')}
// Tehosteet ensin (pienet), sitten taustaäänet ja musiikki
function aaniJarjestys(avaimet){return avaimet.slice().sort((a,b)=>(/^(amb|mus)_/.test(a)?1:0)-(/^(amb|mus)_/.test(b)?1:0))}
function aaniPurku(buf){
  if(!buf||buf.byteLength<64)return Promise.resolve(null);
  return new Promise(res=>{try{const p=ac.decodeAudioData(buf,res,()=>res(null));if(p&&p.catch)p.catch(()=>res(null))}catch(e){res(null)}})}
/* Artifaktin assets-blobit eivät hyväksy äänitiedostoja, joten tools/aanet/kasittele.py pakkaa avaimen variaatiot
 * JSONiksi {"<avain>-1":"<base64 m4a>",...}. Palauttaa puretut puskurit numerojärjestyksessä. */
function aaniPaketti(url){
  if(!(typeof url==='string'&&url.startsWith('/_blob/')))return Promise.resolve([]);
  return fetch(url).then(r=>r.ok?r.json():null).then(j=>{
    if(!j||typeof j!=='object')return [];
    const nimet=Object.keys(j).sort((a,b)=>parseInt(a.split('-').pop())-parseInt(b.split('-').pop()));
    return Promise.all(nimet.map(n=>{try{const t=atob(j[n]),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return aaniPurku(u.buffer)}catch(e){return null}}))
      .then(l=>l.filter(Boolean))}).catch(()=>[])}
// Paikallinen kehitys: assets/aanet/<nimi>.m4a
function aaniLataa(nimi){
  return fetch('assets/aanet/'+nimi+'.m4a').then(r=>r.ok?r.arrayBuffer():null).then(aaniPurku).catch(()=>null)}

function aaniVoimakkuus(){if(!AA.teho)return;const t=ac.currentTime;
  AA.teho.gain.setTargetAtTime(AANI_ASET.tehosteet,t,.05);AA.musa.gain.setTargetAtTime(AANI_ASET.musiikki*.55,t,.05)}
function aaniAseta(k,v){AANI_ASET[k]=clamp(+v||0,0,1);try{localStorage.setItem('pp-aani',JSON.stringify(AANI_ASET))}catch(e){}aaniVoimakkuus()}

// Etäisyys ja panorointi kameraan nähden (P voi enemies.js:ssä olla hetken toisen pelaajan paikka)
function aaniPaikka(x,z){const cx=camera.position.x,cz=camera.position.z,dx=x-cx,dz=z-cz,d=Math.hypot(dx,dz);
  const kd=Math.max(0,d-4),g=d>=AANI_MAXD?0:Math.pow(1-kd/(AANI_MAXD-4),2);
  const pan=d>.5?clamp((dx*-Math.cos(cam.yaw)+dz*Math.sin(cam.yaw))/d,-1,1)*.8:0;return{g,pan}}

function aani(k,o){
  const lista=AA.puskurit[k];if(!ac||!AA.teho||!lista)return false;
  o=o||{};const nyt=ac.currentTime;
  if(nyt-(AA.aika[k]||-1)<.035)return true;   // sama ääni monta kertaa samassa hetkessä: yksi riittää
  let g=(o.v!==undefined?o.v:1)*(AANI_V[k]!==undefined?AANI_V[k]:.8),pan=0;
  if(o.x!==undefined){const q=aaniPaikka(o.x,o.z);g*=q.g;pan=q.pan}
  if(g<.01||AA.soi>28)return true;
  let i=Math.floor(Math.random()*lista.length);if(lista.length>1&&i===AA.viim[k])i=(i+1)%lista.length;AA.viim[k]=i;AA.aika[k]=nyt;
  try{
    const s=ac.createBufferSource(),gn=ac.createGain(),vp=AANI_P[k]!==undefined?AANI_P[k]:.06;
    s.buffer=lista[i];s.playbackRate.value=(o.r||1)*(1+(Math.random()*2-1)*(o.p!==undefined?o.p:vp));gn.gain.value=g;
    s.connect(gn);let viim=gn;
    if(pan&&ac.createStereoPanner){const pn=ac.createStereoPanner();pn.pan.value=pan;gn.connect(pn);viim=pn}
    viim.connect(AA.teho);AA.soi++;s.onended=()=>{AA.soi--;try{viim.disconnect()}catch(e){}};s.start(nyt)
  }catch(e){return false}
  return true}

// Vihollisten äänet: tyyppi → äänilaji
const AANI_LAJI={wolf:'susi',swolf:'susi',hound:'susi',troll:'peikko',btroll:'peikko',yeti:'peikko',golem:'peikko',boss1:'pomo',crawler:'susi',boss7:'pomo',
  skel:'luu',dskel:'luu',zombie:'luu',boss2:'luu',bat:'korppi'};
const AANI_LAJI_R={swolf:.85,hound:.8,btroll:.85,yeti:1.1,golem:.7,zombie:.8,boss2:.75,crawler:1.25,boss7:.7,bat:1.6};
function aaniVihu(e,tap){const laji=AANI_LAJI[e.type];if(!laji)return false;const o={x:e.x,z:e.z,r:AANI_LAJI_R[e.type]||1};
  if(laji==='susi')return aani(tap==='kuolema'?'susi_kuolee':'susi_murina',o);
  if(laji==='peikko')return aani(tap==='kuolema'?'peikko_kuolee':'peikko_murina',o);
  if(laji==='pomo')return aani(tap==='kuolema'?'peikko_kuolee':'pomo_karjunta',{...o,r:.8});
  if(laji==='luu')return aani('luut_kalina',{...o,v:tap==='kuolema'?1:.7});
  if(laji==='korppi')return aani('korppi',{...o,v:.5});
  return false}

/* Taustaäänet ja musiikki: jokainen soi omassa gainissaan loopina, ja voimakkuutta liu'utetaan kohti tavoitetta. */
function aaniLoop(k,vayla){
  if(AA.amb[k])return AA.amb[k];const lista=AA.puskurit[k];if(!lista)return null;
  const s=ac.createBufferSource(),g=ac.createGain();s.buffer=lista[0];s.loop=true;s.loopStart=.06;s.loopEnd=Math.max(.2,lista[0].duration-.06);g.gain.value=0;s.connect(g);g.connect(vayla);
  s.start(ac.currentTime,Math.random()*lista[0].duration*.9);return AA.amb[k]={s,g,v:0}}
function aaniAmbTaso(k,v,aika=1.5){if(!v&&!AA.amb[k])return;const a=aaniLoop(k,AA.teho);if(!a||Math.abs(a.v-v)<.01)return;a.v=v;a.g.gain.setTargetAtTime(v,ac.currentTime,aika/3)}

function aaniMusiikki(tila){
  if(tila===AA.tila)return;AA.tila=tila;const t=ac.currentTime;
  if(AA.kappale){const vanha=AA.kappale;vanha.g.gain.setTargetAtTime(0,t,.9);setTimeout(()=>{try{vanha.s.stop()}catch(e){}},5000);AA.kappale=null}
  if(!tila)return;
  const k=tila==='pomo'?'mus_pomo':tila==='taistelu'?'mus_taistelu':'mus_rauha',lista=AA.puskurit[k];if(!lista)return;
  const s=ac.createBufferSource(),g=ac.createGain();s.buffer=lista[Math.floor(Math.random()*lista.length)];s.loop=tila!=='rauha';if(s.loop){s.loopStart=.06;s.loopEnd=Math.max(.2,s.buffer.duration-.06)}
  g.gain.value=0;s.connect(g);g.connect(AA.musa);s.start(t);g.gain.setTargetAtTime(1,t+.3,tila==='rauha'?1.5:.5);
  const kap={s,g};AA.kappale=kap;
  // Rauhallinen kappale soi kerran, sitten tauko (Valheimin tapaan musiikki ei soi koko ajan)
  if(tila==='rauha')s.onended=()=>{if(AA.kappale===kap){AA.kappale=null;AA.tila='';AA.taukoT=90+Math.random()*120}}}

function aaniPintaa(){
  const x=P.x,z=P.z,h=H(x,z);
  if(h<-.3&&!W2(x))return 'askel_vesi';
  if(floorCells.size&&floorCells.has(Math.round(x/G)+','+Math.round(z/G))&&P.y>h+.05)return 'askel_puu';
  if(W2(x))return 'askel_lumi';
  if(W4(x)||W5(x)||W6(x)||h>24)return 'askel_kivi';
  return 'askel_maa'}

function aaniPaivita(dt){
  if(!ac||!AA.teho||!running)return;
  const elossa=!P.dead;
  // Askeleet: kävelyanimaation vaihe (P.ph) ylittää puolikkaan kierroksen = jalka maahan
  const vaihe=Math.floor(P.ph/Math.PI);
  if(vaihe!==AA.askelV){AA.askelV=vaihe;if(elossa&&P.ground&&(P.lastSp||0)>.5)aani(aaniPintaa(),{v:P.lastSp>5?1.25:1})}
  if(P.ground&&!AA.maassa&&elossa&&!sleeping)aani(aaniPintaa(),{v:1.5,r:.85});AA.maassa=P.ground;
  // Taustaäänet 4 kertaa sekunnissa
  AA.ambT-=dt;if(AA.ambT<=0){AA.ambT=.25;
    const x=P.x,mm=zf>.5,kuilu=W6(x),routa=W2(x),saari=x<3000,yo=isNight;
    let meri=0;if(saari&&!mm){const r=Math.hypot(x,P.z);meri=clamp(1-(R*.97-r)/60)}
    else if(x>3000&&!kuilu){for(const[a,b]of[[30,0],[-30,0],[0,30],[0,-30]])if(H(x+a,P.z+b)<-1.2){meri=Math.max(meri,.45)}}
    let nuotio=0;for(const f of fires){const d=Math.hypot(f.x-x,f.z-P.z);if(d<14)nuotio=Math.max(nuotio,Math.pow(1-d/14,1.5))}
    const korkea=clamp((P.y-14)/30);
    aaniAmbTaso('amb_tuuli',(routa?.55:kuilu?.15:.18+korkea*.35)+(yo?.05:0));
    aaniAmbTaso('amb_metsa',!yo&&!mm&&!routa&&!kuilu&&!W4(x)?.32:0,3);
    aaniAmbTaso('amb_yo',yo&&!mm&&!routa&&!kuilu&&!W4(x)?.32:0,3);
    aaniAmbTaso('amb_meri',meri*.5,2);
    aaniAmbTaso('amb_mustametsa',mm||kuilu?.45:W3(x)?.2:0,3);
    aaniAmbTaso('amb_nuotio',nuotio*.7,.6);
    // Musiikin tila: pomo lähellä > taistelu (vihollinen kimpussa) > rauha. Taistelu pysyy 6 s viimeisen uhan jälkeen.
    let pomo=false,uhka=false;
    for(const e of enemies){if(e.dead||e.ghost)continue;const d=Math.hypot(e.x-x,e.z-P.z);
      if(e.def.boss&&d<50)pomo=true;else if(d<16&&(e.act||e.prov||d<9))uhka=true}
    if(uhka)AA.taisteluT=6;else AA.taisteluT-=.25;
    const halu=!elossa?'':pomo?'pomo':AA.taisteluT>0?'taistelu':'rauha';
    if(halu!=='rauha')aaniMusiikki(halu);
    else if(AA.tila==='taistelu'||AA.tila==='pomo'){aaniMusiikki('');AA.taukoT=8}
    else if(!AA.tila){AA.taukoT-=.25;if(AA.taukoT<=0)aaniMusiikki('rauha')}
    // Satunnaiset vihollisten murinat ja öinen suden ulvonta kaukaa
    AA.murinaT-=.25;if(AA.murinaT<=0){AA.murinaT=2.5+Math.random()*4;
      const lah=enemies.filter(e=>!e.dead&&!e.def.boss&&Math.hypot(e.x-x,e.z-P.z)<28);if(lah.length)aaniVihu(lah[Math.floor(Math.random()*lah.length)],'murina')}
    AA.ulvontaT-=.25;if(AA.ulvontaT<=0){AA.ulvontaT=35+Math.random()*50;
      if(yo&&saari&&!mm&&elossa){const a=Math.random()*Math.PI*2;aani('susi_ulvonta',{x:camera.position.x+Math.sin(a)*40,z:camera.position.z+Math.cos(a)*40,v:.9})}}
  }
}

/* Asetukset: liukusäätimet päävalikon asetuksiin (#saani) ja taukovalikkoon (#paani). Tekstit kääntää i18n.js. */
function aaniNapit(){for(const id of ['saani','paani']){const el=$(id);if(!el)continue;el.innerHTML='';
  for(const[k,n]of[['musiikki','Musiikki'],['tehosteet','Tehosteet']]){const l=document.createElement('label');l.className='liuku';
    const s=document.createElement('span');s.textContent=n;const i=document.createElement('input');i.type='range';i.min=0;i.max=100;i.step=5;i.value=Math.round(AANI_ASET[k]*100);
    i.dataset.k=k;
    i.oninput=()=>{aaniAseta(k,i.value/100);document.querySelectorAll('input[data-k="'+k+'"]').forEach(j=>{if(j!==i)j.value=i.value})};l.append(s,i);el.appendChild(l)}}}
aaniNapit();
