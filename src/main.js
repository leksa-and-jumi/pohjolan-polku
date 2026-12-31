const DIFFS=[['peaceful','Rauhallinen','Viholliset hyökkäävät vain, jos lyöt niitä ensin.'],['easy','Helppo','Vähemmän vihollisia ja kevyemmät iskut.'],['normal','Normaali','Saari sellaisena kuin se on tarkoitettu.'],['hard','Vaikea','Enemmän vihollisia ja kovemmat iskut.']];
const dName=k=>(DIFFS.find(d=>d[0]===k)||DIFFS[2])[1];
function diffBtns(el,cur,pick){el.innerHTML='';for(const[k,n,d] of DIFFS){const b=document.createElement('button');b.type='button';b.className='alt'+(k===cur?' on':'');b.setAttribute('aria-pressed',k===cur);const bb=document.createElement('b');bb.textContent=n;const sm=document.createElement('small');sm.textContent=d;b.append(bb,sm);b.onclick=()=>{pick(k);diffBtns(el,k,pick)};el.appendChild(b)}}
function view(v){for(const id of ['mainv','nwv','wsv','setv'])$(id).hidden=id!==v}
const LOC={en:'en-GB',fi:'fi-FI',sv:'sv-SE',th:'th-TH'};
function fmtDate(t){try{return new Date(t).toLocaleDateString(LOC[window.PPI?PPI.lang():'en'])}catch(e){return ''}}
try{worlds=JSON.parse(localStorage.getItem(WK)||'[]');if(!Array.isArray(worlds))worlds=[]}catch(e){worlds=[]}
if(!worlds.length){try{const old=localStorage.getItem(SAVE);if(old&&JSON.parse(old).inv){const id='w'+Date.now().toString(36);localStorage.setItem('pp-w-'+id,old);worlds.push({id,name:window.PPI?PPI.t('Oma maailma'):'Oma maailma',diff:'normal',t:Date.now()});saveW()}}catch(e){}}
function play(w){if(started)return;started=true;curW=w;DIFF=w.diff||'normal';const sv=loadWorld(w.id);if(sv)applySave(sv);w.t=Date.now();saveW();begin()}
function renderWorlds(){const L=$('wlist');L.innerHTML='';const ws=[...worlds].sort((a,b)=>(b.t||0)-(a.t||0));
  $('newworld').classList.toggle('alt',ws.length>0);   // ilman maailmoja Uusi maailma on pääpainike
  // Jatka: viimeksi pelattu maailma isona pääpainikkeena
  const J=$('jatka'),jw=ws.find(w=>loadWorld(w.id));J.hidden=!jw;if(jw){J.innerHTML='';const s=document.createElement('span');s.textContent='Jatka';
    const n=document.createElement('small');n.setAttribute('data-nt','');n.textContent=jw.name;J.append(s,n);J.onclick=()=>play(jw)}
  if(!ws.length){const p=document.createElement('p');p.className='dim';p.textContent='Ei vielä yhtään maailmaa. Luo ensimmäinen, niin matka alkaa.';L.appendChild(p);return}
  for(const w of ws){const r=document.createElement('div');r.className='wrow';const wi=document.createElement('div');wi.className='wi';
    const b=document.createElement('b');b.setAttribute('data-nt','');b.textContent=w.name;const s1=document.createElement('small');s1.textContent=dName(w.diff)+' · '+(loadWorld(w.id)?'Viimeksi pelattu '+fmtDate(w.t):'Ei vielä pelattu');wi.append(b,s1);
    const pb=document.createElement('button');pb.textContent='Pelaa';pb.onclick=()=>play(w);
    const sb=document.createElement('button');sb.className='alt';sb.textContent='Muokkaa';sb.setAttribute('aria-label',(window.PPI?PPI.t('Maailman asetukset'):'Maailman asetukset')+': '+w.name);sb.onclick=()=>openWS(w);
    r.append(wi,pb,sb);L.appendChild(r)}}
let nwDiff='normal',wsW=null,wsDiff='normal',wsArm=false;
$('newworld').onclick=()=>{nwDiff='normal';$('nwname').value='';$('nwmsg').textContent='';diffBtns($('nwdiff'),nwDiff,k=>nwDiff=k);view('nwv');$('nwname').focus()};
$('nwcancel').onclick=()=>view('mainv');
$('nwok').onclick=()=>{const n=$('nwname').value.trim();if(!n){$('nwmsg').textContent='Anna maailmalle nimi.';$('nwname').focus();return}
  const w={id:'w'+Date.now().toString(36)+Math.floor(Math.random()*1e4),name:n,diff:nwDiff,t:Date.now()};try{localStorage.removeItem('pp-w-'+w.id)}catch(e){}worlds.push(w);saveW();play(w)};
function openWS(w){wsW=w;wsDiff=w.diff||'normal';wsArm=false;$('wsname').value=w.name;$('wsmsg').textContent='';$('wsdel').textContent='Poista maailma';diffBtns($('wsdiff'),wsDiff,k=>wsDiff=k);view('wsv')}
$('wsback').onclick=()=>view('mainv');
$('wsok').onclick=()=>{const n=$('wsname').value.trim();if(!n){$('wsmsg').textContent='Anna maailmalle nimi.';return}wsW.name=n;wsW.diff=wsDiff;saveW();renderWorlds();view('mainv')};
$('wsdel').onclick=()=>{if(!wsArm){wsArm=true;$('wsmsg').textContent='Paina uudelleen, niin maailma poistetaan lopullisesti.';return}
  worlds=worlds.filter(x=>x!==wsW);try{localStorage.removeItem('pp-w-'+wsW.id)}catch(e){}saveW();renderWorlds();view('mainv')};
const LANGS=[['en','English'],['fi','Suomi'],['sv','Svenska'],['th','ไทย']];
function renderLangs(){const el=$('langs');el.innerHTML='';const cur=window.PPI?PPI.lang():'fi';for(const[k,n] of LANGS){const b=document.createElement('button');b.type='button';b.className='alt'+(k===cur?' on':'');b.setAttribute('aria-pressed',k===cur);b.lang=k;b.textContent=n;b.onclick=()=>{if(window.PPI)PPI.setLang(k);renderLangs();renderWorlds()};el.appendChild(b)}}
$('setbtn').onclick=()=>{renderLangs();view('setv')};$('setback').onclick=()=>view('mainv');
let DEV=false;(async()=>{try{const u=window.claude&&window.claude.use?await window.claude.use('user'):null;DEV=!!(u&&await u.isOwner());if(DEV){const J=[['Saari',SP],['Musta metsä',{x:ALT.x+6,z:ALT.z+6}],['Huurremaa',W2SP],['Usvasuo',W3SP],['Tuhkamaa',W4SP],['Kristallilaakso',W5SP],['Kuilu',portal6b]];const el=$('devj');el.innerHTML='';
    for(const[n,p]of J){const b=document.createElement('button');b.type='button';b.className='alt';b.textContent=n;b.onclick=()=>{closeOver();paused=false;teleport({x:p.x,z:p.z,yaw:p.yaw||0});setTimeout(lock,700)};el.appendChild(b)}}}catch(e){DEV=false}})();
$('pquit').onclick=()=>{save();$('pquit').textContent='Tallennetaan…';$('pquit').disabled=true;setTimeout(()=>{try{location.reload()}catch(e){}},200)};
RUINS.forEach(buildRuin);
renderWorlds();$('newworld').disabled=false;
if(window.valikkoValmis)valikkoValmis();   // latausruutu väistyy, taustavideo alkaa (valikko.js)
