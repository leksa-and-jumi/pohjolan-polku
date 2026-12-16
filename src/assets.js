/* GLB-mallit: ladattuMalli(id) hakee mallin assets/models/<id>.glb ja palauttaa Promisen (gltf tai null).
 * Tulos jää välimuistiin, joten sama malli haetaan vain kerran.
 * ladatutMuunnelmat(tyyppi) hakee tyypin muunnelmat <tyyppi>.glb ja <tyyppi>-a ... -d.glb ja palauttaa
 * löytyneet aina samassa järjestyksessä (latausjärjestys ei vaikuta), jotta moninpelissä kaikki näkevät saman.
 * claude.ai-artifakti ei jaa .glb-tiedostoja tavallisina tiedostoina, vaan mallit ovat sen assets-tiedostoja
 * osoitteessa /_blob/<id>. Pelin juuren blobit.json kertoo, mikä repopolku vastaa mitäkin blob-osoitetta.
 * Paikallisessa kehityksessä blobit.json puuttuu, ja malli haetaan suhteellisella polulla.
 * Jos mallia ei ole tai lataus epäonnistuu, Promise ratkeaa null-arvoon hiljaa: peli käyttää silloin
 * koodilla piirrettyjä malleja. Puuttuvista malleista tulee yksi yhteinen console.info-rivi.
 * ladatutLodit(gs) hakee jokaiselle ladatulle mallille kevyen etäisyysversion <id>-lod1.glb (myös blobit.json-kartan
 * kautta) samassa järjestyksessä. Puuttuva LOD1 = null, jolloin world.js käyttää kaukana täyttä mallia. */
const malliVarasto={},MALLI_MUUNNELMAT=['','-a','-b','-c','-d'];
let blobKartta=null;
const puuttuvatMallit=[];let puuttuvatInfo=0;
function malliPuuttuu(id){puuttuvatMallit.push(id);clearTimeout(puuttuvatInfo);
  puuttuvatInfo=setTimeout(()=>console.info('GLB-malleja ei ladattu: '+puuttuvatMallit.join(', ')+'. Käytetään koodilla piirrettyjä malleja.'),800)}
// null = blobit.json puuttuu (paikallinen kehitys), muuten { "assets/models/x.glb": "/_blob/..." }
function haeBlobKartta(){
  if(!blobKartta)blobKartta=fetch('blobit.json').then(r=>r.ok?r.json():null).then(j=>j&&typeof j==='object'&&!Array.isArray(j)?j:null).catch(()=>null);
  return blobKartta}
function ladattuMalli(id){
  if(malliVarasto[id])return malliVarasto[id];
  return malliVarasto[id]=haeBlobKartta().then(kartta=>{
    if(typeof THREE==='undefined'||!THREE.GLTFLoader)return null;
    const polku='assets/models/'+id+'.glb',b=kartta&&kartta[polku];
    // Artifaktissa (blob-kartta olemassa) .glb-tiedostoja ei ole tavallisina tiedostoina: kartasta puuttuva = ei mallia.
    if(kartta&&!(typeof b==='string'&&b.startsWith('/_blob/')))return null;
    return fetch(kartta?b:polku).then(r=>r.ok?r.arrayBuffer():null).then(buf=>{
      // Tarkistetaan GLB:n tunniste 'glTF', ettei esim. palvelimen virhesivu mene GLTFLoaderille.
      if(!buf||buf.byteLength<20||new DataView(buf).getUint32(0,true)!==0x46546C67)return null;
      const loader=new THREE.GLTFLoader();
      if(typeof MeshoptDecoder!=='undefined'&&loader.setMeshoptDecoder)loader.setMeshoptDecoder(MeshoptDecoder);
      return new Promise(res=>loader.parse(buf,'assets/models/',g=>{g.malliId=id;res(g)},()=>{console.info('GLB-malli '+id+' on virheellinen, ohitetaan.');res(null)}));
    });
  }).catch(()=>null);
}
function ladatutMuunnelmat(tyyppi){
  return Promise.all(MALLI_MUUNNELMAT.map(k=>ladattuMalli(tyyppi+k))).then(gs=>{const ok=gs.filter(Boolean);if(!ok.length)malliPuuttuu(tyyppi);return ok});
}
function ladatutLodit(gs){return Promise.all(gs.map(g=>g&&g.malliId?ladattuMalli(g.malliId+'-lod1'):null))}
