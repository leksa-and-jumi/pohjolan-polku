/* Päävalikon elokuvamainen tausta, latausruutu ja siirtymä peliin.
 *
 * Ladataan heti i18n.js:n jälkeen (ennen three.js:ää), jotta latausruutu näkyy ja etenee, kun pelin skriptit latautuvat.
 * Ei riipu muista pelin tiedostoista: jos 3D-kirjasto ei lataudu, latausruutu väistyy silti ja valikon virheteksti näkyy.
 *
 * Tausta: juliste assets/kuvat/valikko-juliste.jpg (repossa) ja sen päälle äänetön silmukkavideo assets/video/valikko.mp4
 * (gitignoroitu; tehdään työkalulla tools/elokuva/valikkovideo.py). Video haetaan vasta, kun peli on ladattu, kokonaan
 * muistiin (blob), joten silmukka ei pätki eikä palvelimen tarvitse tukea Range-pyyntöjä. Artifaktissa osoite tulee
 * blobit.json-kartasta (avain assets/video/valikko.mp4), muuten suhteellisesta polusta. Jos videota ei ole, haku epäonnistuu,
 * selain estää toiston tai kyseessä on kosketuslaite, Nopea-grafiikka, vähennetty liike tai datansäästö, näkyy pelkkä juliste.
 * Peli ei koskaan odota videota.
 *
 * Kun peli alkaa (net.js begin → valikkoPeliin), ruutu häivytetään mustan kautta, video pysäytetään ja sen purku vapautetaan.
 * valikkoNakyviin() käynnistää videon uudelleen, jos valikko näytetään taas (nyt paluu valikkoon lataa sivun uudelleen).
 *
 * Valikkomusiikki: ensimmäinen klikkaus tai näppäin valikossa luo äänikontekstin (aanet.js) ja soittaa mus_rauha-kappaleen,
 * jos se on ladattu. Peli jatkaa samaa kappaletta. */
(()=>{
const V={valmis:false,peli:false,blob:null,url:'',haku:null,lataus:0,osat:0,alku:performance.now(),musa:0};
const el=id=>document.getElementById(id);

/* --- Latausruutu: palkki etenee jokaisen ladatun skriptin myötä (kokonaismäärää ei tarvitse tietää) --- */
function edistys(p){const b=el('latauspalkki');if(b)b.style.transform='scaleX('+Math.max(.04,Math.min(1,p)).toFixed(3)+')'}
document.addEventListener('load',e=>{if(V.valmis||!e.target||e.target.tagName!=='SCRIPT')return;V.osat++;edistys(.08+.84*(1-Math.exp(-V.osat/7)))},true);
edistys(.06);
// Latausruudun vinkki (i18n.js kääntää tekstin, kun se lisätään sivulle)
const VINKIT=['Sänky on myös herätyspaikkasi: kuoltuasi heräät siitä.','Pidä hiiren oikeaa nappia pohjassa, niin kilpi torjuu iskun.',
  'Kaksi suden päätä uhrialttarilla herättää Vuoripeikon.','Tab avaa valmistuksen. Tee ensin kivikirves.','Korppi Kraak tietää, minne kannattaa kulkea seuraavaksi.'];
{const v=el('vinkki');if(v)v.textContent=VINKIT[Math.floor(Math.random()*VINKIT.length)]}
// Hidas yhteys: lisärivi muutaman sekunnin jälkeen
V.hidasT=setTimeout(()=>{const h=el('latashidas');if(h&&!V.valmis)h.hidden=false},7000);

// Kutsutaan main.js:n lopussa (peli valmis) ja varmuuden vuoksi window.load-tapahtumassa (myös, jos peli kaatui latautuessa)
function valikkoValmis(){
  if(V.valmis)return;V.valmis=true;clearTimeout(V.hidasT);edistys(1);
  const m=el('menu');if(!m)return;
  // Latausruutu näkyy vähintään hetken, ettei se välähdä
  const odota=Math.max(0,450-(performance.now()-V.alku));
  setTimeout(()=>{const l=el('lataus');m.classList.remove('lataa');if(l){l.classList.add('pois');setTimeout(()=>{l.hidden=true},900)}videoPaivita()},odota);
}
addEventListener('load',()=>setTimeout(valikkoValmis,0));

/* --- Taustavideo --- */
const mq=q=>{try{return matchMedia(q).matches}catch(e){return false}};
function videoSallittu(){
  if(V.peli)return false;
  let gfx='';try{gfx=typeof GFX_K==='string'?GFX_K:localStorage.getItem('pp-gfx')||''}catch(e){}
  if(gfx==='nopea')return false;
  if(mq('(prefers-reduced-motion: reduce)')||mq('(pointer: coarse)'))return false;
  const c=navigator.connection;if(c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||'')))return false;
  return true}

// Videotiedosto Blobiksi. Tarkistetaan MP4:n tunniste (ftyp), ettei esim. palvelimen virhesivu mene videoksi.
// Jos blob-kartan osoite palauttaa JSON-paketin (kuten äänet: {"valikko":"<base64>"}), puretaan se.
async function haeVideo(signal){
  let kartta=null;try{kartta=typeof haeBlobKartta==='function'?await haeBlobKartta():null}catch(e){}
  const b=kartta&&kartta['assets/video/valikko.mp4'];
  const url=typeof b==='string'&&b.startsWith('/_blob/')?b:'assets/video/valikko.mp4';
  const r=await fetch(url,{signal});if(!r.ok)return null;
  let buf=await r.arrayBuffer();const u=new Uint8Array(buf,0,Math.min(16,buf.byteLength));
  if(u[0]===0x7b){try{const j=JSON.parse(new TextDecoder().decode(buf)),s=Object.values(j).find(x=>typeof x==='string');
      if(!s)return null;const t=atob(s),o=new Uint8Array(t.length);for(let i=0;i<t.length;i++)o[i]=t.charCodeAt(i);buf=o.buffer}catch(e){return null}}
  const w=new Uint8Array(buf,0,Math.min(12,buf.byteLength));
  if(w.length<12||String.fromCharCode(w[4],w[5],w[6],w[7])!=='ftyp')return null;
  return new Blob([buf],{type:'video/mp4'})}

function videoPaivita(){
  const v=el('mvideo');if(!v||!V.valmis)return;
  if(!videoSallittu()){videoSeis();return}
  if(V.blob){videoSoita();return}
  if(V.haku)return;
  const ac=typeof AbortController==='function'?new AbortController():null;
  V.haku=ac||{abort(){}};
  haeVideo(ac&&ac.signal).then(b=>{V.haku=null;if(!b){console.info('Valikon taustavideota ei ole (assets/video/valikko.mp4). Näytetään juliste.');return}
    V.blob=b;if(videoSallittu())videoSoita()}).catch(()=>{V.haku=null});
}
function videoSoita(){
  const v=el('mvideo');if(!v||!V.blob)return;
  if(!V.url){V.url=URL.createObjectURL(V.blob);v.src=V.url}
  v.muted=true;
  const p=v.play();if(p&&p.catch)p.catch(()=>{v.classList.remove('soi')});   // autoplay estetty: juliste jää näkyviin
}
function videoSeis(vapauta){
  const v=el('mvideo');if(V.haku&&vapauta){try{V.haku.abort()}catch(e){}V.haku=null}
  if(!v)return;v.classList.remove('soi');try{v.pause()}catch(e){}
  if(vapauta&&V.url){v.removeAttribute('src');try{v.load()}catch(e){}URL.revokeObjectURL(V.url);V.url=''}
}
// Juliste puuttuu: tumma liukuväri jää näkyviin (#mtausta)
const jl=el('juliste');if(jl){const pois=()=>{jl.hidden=true};jl.addEventListener('error',pois);if(jl.complete&&!jl.naturalWidth&&jl.currentSrc)pois()}
const mv=el('mvideo');
if(mv){
  // Näytetään vasta, kun kuva oikeasti liikkuu (häivytys julisteen päälle)
  mv.addEventListener('playing',()=>{if(!V.peli)mv.classList.add('soi')});
  mv.addEventListener('error',()=>{mv.classList.remove('soi')});
}
// Välilehti piiloon: pysäytä video, takaisin: jatka
document.addEventListener('visibilitychange',()=>{if(!V.valmis||V.peli)return;if(document.hidden){const v=el('mvideo');if(v)try{v.pause()}catch(e){}}else videoPaivita()});

/* --- Valikkomusiikki (aanet.js): ensimmäisestä käyttäjän eleestä --- */
function musiikki(){
  if(V.peli||!V.valmis||typeof aaniAlusta!=='function')return;
  try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  aaniAlusta();
  if(!V.musa)V.musa=setInterval(()=>{
    if(V.peli||!ac||!AA.musa){clearInterval(V.musa);V.musa=0;return}
    if(ac.state==='suspended'||AA.tila)return;
    if(AA.puskurit.mus_rauha){if(AA.taukoT>4)AA.taukoT-=1;else aaniMusiikki('rauha')}   // kappaleen jälkeen tauko kuten pelissä
  },1000);
}
function ele(e){if(V.peli)return;const m=el('menu');if(m&&!m.hidden&&m.contains(e.target))musiikki()}
addEventListener('pointerdown',ele,true);addEventListener('keydown',ele,true);

/* --- Siirtymä peliin mustan kautta --- */
function valikkoPeliin(vaihda){
  V.peli=true;const verho=el('verho');
  if(V.musa){clearInterval(V.musa);V.musa=0}
  const tee=()=>{try{vaihda()}finally{videoSeis(true);
    if(verho)requestAnimationFrame(()=>requestAnimationFrame(()=>verho.classList.remove('on')))}};
  if(!verho||mq('(prefers-reduced-motion: reduce)')){tee();return}
  verho.classList.add('on');setTimeout(tee,380);
}
function valikkoNakyviin(){V.peli=false;videoPaivita()}

Object.assign(window,{valikkoValmis,valikkoPeliin,valikkoNakyviin,valikkoVideo:videoPaivita,
  valikkoVirhe:()=>valikkoValmis()});
})();
