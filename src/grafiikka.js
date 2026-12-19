/* Grafiikka-asetus ja ruudunpäivityksen vakautus (60 FPS).
 * Ladataan ennen scene.js:ää, koska reunojen pehmennys (MSAA) valitaan rendereriä luodessa.
 * Muut funktiot käyttävät renderer/scene/sun/... -muuttujia vasta ajon aikana.
 *
 * Mitattu (M4, 1512x900, pixelRatio 2): suurin GPU-kulu oli 24 pistevaloa, jotka sijaitsevat enimmäkseen
 * muissa maailmoissa tuhansien yksiköiden päässä. three.js laskee jokaisen valon jokaisessa pikselissä,
 * joten valoja pidetään näkyvissä vain GFX.valot kappaletta (lähimmät). Määrä pysyy vakiona, jotta
 * varjostimia ei käännetä uudelleen kesken pelin. */
const GFX_TASOT={
  kaunis:   {n:'Kaunis',   d:'Terävin kuva ja pehmeät varjot. Vaatii tehokkaan koneen.',
             prMax:1.75,msaa:true,  varjo:2048,pehmea:true, varjoVali:1,varjoAla:40,ruoho:38,ruohoTiheys:1,  valot:10,sumu:1,maasto:2},
  tasapaino:{n:'Tasapaino',d:'Hyvä kuva ja tasainen liike. Suositus.',
             prMax:2,   msaa:'auto',varjo:2048,pehmea:false,varjoVali:2,varjoAla:34,ruoho:32,ruohoTiheys:1,  valot:7, sumu:1,maasto:2},
  nopea:    {n:'Nopea',    d:'Kevein. Vähemmän ruohoa ja varjoja.',
             prMax:1.25,msaa:false, varjo:1024,pehmea:false,varjoVali:3,varjoAla:28,ruoho:24,ruohoTiheys:.6,valot:4, sumu:1.15,maasto:0}};
let GFX_K='tasapaino';try{const k=localStorage.getItem('pp-gfx');if(GFX_TASOT[k])GFX_K=k}catch(e){}
let GFX=GFX_TASOT[GFX_K];
// 'auto' = MSAA vain, jos kuva piirretään alle 1,5-kertaisella tarkkuudella (Retinalla tarkkuus riittää ilman)
const gfxMsaa=g=>g.msaa==='auto'?Math.min(devicePixelRatio,g.prMax)<1.5:!!g.msaa;
const GFX_MSAA=gfxMsaa(GFX);   // rendererin oikea tila, ei muutu ilman uudelleenlatausta

/* Dynaaminen resoluutio. Mittaa sekunnin ikkunoissa keskimääräisen ruutuajan (kaksi hitainta ruutua pois, jotta
 * yksittäinen nykäys, esim. uuden vihollisen varjostimen käännös, ei laske tarkkuutta). Alle 57 FPS: pixelRatio alas
 * 0,125 (alle 45 FPS: kaksi askelta). Nosto vasta, kun 60 FPS on pysynyt; jos taso on äskettäin pudonnut,
 * odotusaika tuplaantuu joka kerta (hystereesi), joten tarkkuus ei sahaa. setPixelRatio korkeintaan kerran sekunnissa. */
const DR={pr:0,min:.75,max:1,t:0,s:0,acc:0,n:0,m1:0,m2:0,muutos:0,hyva:0,epa:{},nosto:{}};
const drMax=()=>Math.max(DR.min,Math.min(devicePixelRatio,GFX.prMax));
function drAseta(pr){pr=Math.round(clamp(pr,DR.min,DR.max)*8)/8;if(pr===DR.pr)return;DR.pr=pr;DR.muutos=performance.now();renderer.setPixelRatio(pr)}
function drNollaa(now){DR.acc=DR.n=DR.m1=DR.m2=0;DR.s=now}
function drIkkuna(now){
  const fps=1000*(DR.n-2)/(DR.acc-DR.m1-DR.m2),pr=DR.pr;drNollaa(now);
  if(fps<57){DR.hyva=0;if(pr>DR.min&&now-DR.muutos>=1000){
      // pudotus pian noston jälkeen = taso ei kanna: seuraava nosto siihen odottaa kauemmin
      if(DR.nosto[pr]&&now-DR.nosto[pr]<10000)DR.epa[pr]=(DR.epa[pr]||0)+1;
      drAseta(pr-(fps<45?.25:.125))}}
  else if(fps>=59){DR.hyva++;const seur=Math.round((pr+.125)*8)/8,odota=4*Math.pow(2,Math.min(DR.epa[seur]||0,5));
    if(pr<DR.max&&DR.hyva>=odota&&now-DR.muutos>=1000){DR.hyva=0;DR.nosto[seur]=now;drAseta(seur)}}
  else DR.hyva=0}

/* Pistevalot: vain GFX.valot lähintä näkyvissä (vakiomäärä). */
const VALOT={lista:[],t:-1e9},_vp=new T.Vector3();
function valotPaivita(now,cam){
  if(now-VALOT.t>1000){VALOT.t=now;VALOT.lista.length=0;scene.traverse(o=>{if(o.isPointLight)VALOT.lista.push(o)})}
  const ehd=[];
  for(const L of VALOT.lista){let q=L.parent,ok=true,juuri=L;while(q){if(!q.visible)ok=false;juuri=q;q=q.parent}
    if(!ok||juuri!==scene){L.visible=false;continue}
    L.getWorldPosition(_vp);const d=_vp.distanceTo(cam.position);
    L.userData.gfxP=(d-(L.distance||1e4))+(L.intensity>0?0:1e5);ehd.push(L)}
  ehd.sort((a,b)=>a.userData.gfxP-b.userData.gfxP);
  ehd.forEach((L,i)=>{L.visible=i<GFX.valot})}

/* Varjot: kartan koko, tyyppi ja alue asetuksen mukaan; seisoessa päivitys joka GFX.varjoVali. ruutu. Varjomatriisi päivittyy
 * vain varjokartan kanssa, joten vanha kartta ja sen matriisi pysyvät yhteensopivina (liikkuvien varjo viivästyy ruudun). */
function varjotAseta(){
  const sh=sun.shadow,c=sh.camera,a=GFX.varjoAla,tyyppi=GFX.pehmea?T.PCFSoftShadowMap:T.PCFShadowMap;
  if(sh.mapSize.x!==GFX.varjo||renderer.shadowMap.type!==tyyppi){sh.mapSize.set(GFX.varjo,GFX.varjo);if(sh.map){sh.map.dispose();sh.map=null}}
  if(renderer.shadowMap.type!==tyyppi){renderer.shadowMap.type=tyyppi;scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true)})}
  c.left=-a;c.right=a;c.top=a;c.bottom=-a;c.updateProjectionMatrix();
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true}

/* Ruoho (loop.js rebuildGrass käyttää näitä): säde ja tiheys. hash()-pohjainen, ei rnd()-kutsuja. */
const gfxRuohoR=()=>Math.min(GRAD,GFX.ruoho);
const gfxRuohoRaja=()=>1-.8*GFX.ruohoTiheys;   // hash(i,j) alle tämän = ei ruohoa (alkuperäinen .2)

let gfxRuutu=0,gfxSumuOma=-1,gfxSumuPohja=0;const gfxVarjoP={x:0,y:0,z:0};
function gfxAlusta(){DR.max=drMax();DR.min=Math.min(.75,DR.max);DR.pr=renderer.getPixelRatio();drAseta(DR.max);varjotAseta();DR.t=DR.s=performance.now()}
// Kutsutaan joka ruudussa juuri ennen renderer.renderiä (loop.js)
function gfxFrame(){
  const now=performance.now(),ft=now-DR.t;DR.t=now;
  if(!DR.pr)gfxAlusta();
  // Sumuraja: updSky asettaa tiheyden joka päivityksessä; kerroin lisätään vain uuteen arvoon (tauolla ei kerry)
  if(scene.fog){if(scene.fog.density!==gfxSumuOma){gfxSumuPohja=scene.fog.density;gfxSumuOma=scene.fog.density=gfxSumuPohja*GFX.sumu}}
  valotPaivita(now,camera);
  // Varjokartta: aina kun pelaaja liikkuu (oma varjo ei saa nykiä), muuten joka GFX.varjoVali. ruutu
  const vl=Math.abs(P.x-gfxVarjoP.x)+Math.abs(P.z-gfxVarjoP.z)+Math.abs(P.y-gfxVarjoP.y);
  if(++gfxRuutu%GFX.varjoVali===0||vl>.03){renderer.shadowMap.needsUpdate=true;gfxVarjoP.x=P.x;gfxVarjoP.y=P.y;gfxVarjoP.z=P.z}
  if(document.hidden||ft>100){drNollaa(now);return}   // välilehti piilossa tai kertanykäys (varjostimen käännös): ei mitata
  DR.acc+=ft;DR.n++;if(ft>DR.m1){DR.m2=DR.m1;DR.m1=ft}else if(ft>DR.m2)DR.m2=ft;if(now-DR.s>=1000&&DR.n>10)drIkkuna(now)}

function gfxValitse(k){if(!GFX_TASOT[k])return;GFX_K=k;GFX=GFX_TASOT[k];try{localStorage.setItem('pp-gfx',k)}catch(e){}
  DR.max=drMax();DR.min=Math.min(.75,DR.max);DR.epa={};DR.nosto={};DR.hyva=0;drAseta(DR.max);varjotAseta();gcx=1e9;
  if(scene.fog&&scene.fog.density===gfxSumuOma)scene.fog.density=gfxSumuPohja;gfxSumuOma=-1;
  maastoLaatu();if(!running)rebuildGrass();gfxNapit();document.body.classList.toggle('gfx-nopea',k==='nopea');if(window.valikkoVideo)valikkoVideo()}
function gfxNapit(){for(const[id,mid]of [['sgfx','sgfxmsg'],['pgfx','pgfxmsg']]){const el=$(id);if(!el)continue;el.innerHTML='';
  for(const k in GFX_TASOT){const g=GFX_TASOT[k],b=document.createElement('button');b.type='button';b.className='alt'+(k===GFX_K?' on':'');b.setAttribute('aria-pressed',k===GFX_K);
    const bb=document.createElement('b');bb.textContent=g.n;const sm=document.createElement('small');sm.textContent=g.d;b.append(bb,sm);b.onclick=()=>gfxValitse(k);el.appendChild(b)}
  const m=$(mid);if(m){m.textContent=gfxMsaa(GFX)!==GFX_MSAA?'Reunojen pehmennys vaihtuu, kun lataat sivun uudelleen.':'';m.hidden=!m.textContent}}}
gfxNapit();document.body.classList.toggle('gfx-nopea',GFX_K==='nopea');
// Ikkuna toiselle näytölle (eri devicePixelRatio): yläraja uusiksi
addEventListener('resize',()=>{if(!DR.pr)return;DR.max=drMax();DR.min=Math.min(.75,DR.max);if(DR.pr>DR.max)drAseta(DR.max)});
