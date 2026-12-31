/* Moninpeli avoimessa versiossa (Cloudflare), jossa Clauden huonetta (window.claude) ei ole. Palvelin: cloudflare/palvelin.js.
 * avoinHuone() palauttaa saman rajapinnan, jota src/net.js käyttää Clauden room-kyvystä:
 *   join('pp-<koodi>') -> { peers(), presence(muutos), onPeers(fn, katkesi), leave() }
 * Jos yhteys katkeaa, sitä yritetään palauttaa samalla tunnuksella. Claude-versiossa tätä ei käytetä. */
const AVOIN_VERSIO=!window.claude;
async function avoinHuone(){
  if(!AVOIN_VERSIO||!/^https?:$/.test(location.protocol))return null;
  const avain=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
  return{join(nimi){return new Promise((valmis,virhe)=>{
    const osoite=location.origin.replace(/^http/,'ws')+'/huone/'+nimi.replace(/^pp-/,'').toUpperCase()+'?avain='+avain;
    const muut=new Map(),oma={peer:'',kind:'viewer',sameTab:true,presence:{}};
    let ws=null,kuulija=null,katkesi=null,alussa=true,loppu=false,yritys=0;
    const kerro=(joined,left)=>{if(kuulija&&(joined.length||left.length))kuulija({joined,left})};
    const uusi=(peer,presence)=>{const p={peer,kind:'viewer',sameTab:false,presence:presence||{}};muut.set(peer,p);return p};
    const laheta=()=>{if(muut.size&&ws&&ws.readyState===1&&ws.bufferedAmount<65536)ws.send(JSON.stringify(oma.presence))};
    const huone={peers:()=>[oma,...muut.values()],
      presence(muutos){Object.assign(oma.presence,muutos);laheta();return Promise.resolve()},
      onPeers(fn,poikki){kuulija=fn;katkesi=poikki;kerro([...muut.values()],[])},
      leave(){loppu=true;if(ws)ws.close(1000)}};
    function lopeta(e){loppu=true;const p=[...muut.values()];muut.clear();kerro([],p);if(alussa)virhe(e);else if(katkesi)katkesi()}
    function yhdista(){
      ws=new WebSocket(osoite);const s=ws,aika=setTimeout(()=>s.close(),30000);
      s.onmessage=ev=>{let v;try{v=JSON.parse(ev.data)}catch(e){return}
        if(v.t==='taynna'){clearTimeout(aika);toast('Peli on täynnä.');lopeta(new Error('täynnä'));s.close();return}
        if(v.t==='tila'){const p=muut.get(v.peer);if(p)p.presence=v.tila}
        else if(v.t==='tuli'){if(!muut.has(v.peer))kerro([uusi(v.peer)],[]);laheta()}
        else if(v.t==='lahti'){const p=muut.get(v.peer);if(p){muut.delete(v.peer);kerro([],[p])}}
        else if(v.t==='tervetuloa'){clearTimeout(aika);yritys=0;oma.peer=v.mina;
          const on=new Set(v.muut.map(x=>x[0])),pois=[...muut.values()].filter(p=>!on.has(p.peer));for(const p of pois)muut.delete(p.peer);
          const tuli=[];for(const[peer,tila]of v.muut){const p=muut.get(peer);if(p)p.presence=tila;else tuli.push(uusi(peer,tila))}
          kerro(tuli,pois);laheta();if(alussa){alussa=false;valmis(huone)}}};
      s.onclose=ev=>{clearTimeout(aika);if(loppu)return;
        if(alussa||++yritys>6){lopeta(new Error('ei yhteyttä'));return}
        setTimeout(()=>{if(!loppu)yhdista()},Math.min(8000,500*2**yritys))}}
    yhdista()})}}}
if(AVOIN_VERSIO)$('mpmsg').textContent='Luo peli ja kerro koodi kavereille. He avaavat saman sivun ja liittyvät koodilla. Anna koodi vain kavereille.';
