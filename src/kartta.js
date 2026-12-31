/* Kartta (M): jokaisesta maailmasta piirretty kartta, tärkeät paikat, pelaaja, kaverit ja tehtävän tavoite.
 *
 * - Maasto piirretään kerran per maailma korkeusfunktiosta H0 (core.js) ja jää muistiin. Pohjoinen (ylös) = -z, oikea = +x.
 * - Merkit ovat tavallisia HTML-elementtejä kartan päällä, joten i18n.js kääntää nimet itsestään.
 * - Maailma, jossa ei ole käyty, ei näytä maastoa vaan kertoo, miten sinne pääsee.
 * - reittiKohde(tg): jos tehtävän tavoite on toisessa maailmassa, palauttaa portaalin, josta sinne päin pääsee.
 *   Kompassi (loop.js) ja kartta käyttävät samaa kohdetta. */
let karttaAuki=false,karttaW=0,karttaT=0;
const maailmaNro=x=>x>27000?5:x>21000?4:x>15000?3:x>9000?2:x>3000?1:0;
// sav: [alava maa, ylävä maa], neste: alle nollan jäävän alueen väri (null = ei nestettä)
const KARTAT=[
  {n:'Saari',ox:0,r:165,sav:['#8f9a5c','#c9b684'],neste:'#47646a',auki:()=>true},
  {n:'Huurremaa',ox:OFF,r:480,sav:['#93a6ae','#d3dbdd'],neste:'#86aabd',auki:()=>visitedW2,ohje:'Kukista Varjojarl Mustassa metsässä. Sinisenä hehkuva portaali aukeaa sen alttarin viereen.'},
  {n:'Usvasuo',ox:OFF3,r:480,sav:['#6d7440','#a19a64'],neste:'#3c4630',auki:()=>visitedW3,ohje:'Kukista Jäälohikäärme Huurremaassa. Vihreä portaali aukeaa jäätornin lähelle.'},
  {n:'Tuhkamaa',ox:OFF4,r:480,sav:['#6a5a50','#a08c7c'],neste:'#c0541c',auki:()=>visitedW4,ohje:'Kukista Suon Vanhus Usvasuolla. Punainen portaali aukeaa kellotornin lähelle.'},
  {n:'Kristallilaakso',ox:OFF5,r:480,sav:['#7f9a90','#c3b2dc'],neste:null,auki:()=>visitedW5,ohje:'Kukista Tulilintu Tuhkamaassa. Violetti portaali aukeaa tulivuoren pesän lähelle.'},
  {n:'Kuilu',ox:OFF6,r:480,sav:['#4a4250','#857a8c'],neste:null,auki:()=>visitedW6,ohje:'Kukista Kristallikolossi Kristallilaaksossa. Musta portaali aukeaa kristallikehän lähelle.'}];
const PORT_ETEEN=[PORT1,PORT3a,PORT4a,PORT5a,PORT6a],PORT_TAAKSE=[null,PORT2,PORT3b,PORT4b,PORT5b,PORT6b];
function reittiKohde(tg){if(!tg)return tg;const a=maailmaNro(P.x),b=maailmaNro(tg.x);return a===b?tg:b>a?PORT_ETEEN[a]:PORT_TAAKSE[a]}

// Merkit: {k: laji, n: nimi, p: paikka, s: pieni tilateksti, c: väri, ohi: himmennetty}
function karttaMerkit(w){
  const pomo=(n,p,voitettu)=>({k:'pomo',n,p,s:voitettu?'Kukistettu':'',ohi:voitettu}),
    portti=(n,p,auki,c)=>({k:'portaali',n,p,s:auki?'':'Suljettu',ohi:!auki,c});
  const m=[
    ()=>[pomo('Vuoripeikon alttari',ALT1,bossDead),{k:'paikka',n:'Mustan metsän portti',p:GATE,s:gateOpen?'':'Lukossa'},pomo('Varjojarlin alttari',ALT,boss2Dead),portti('Portaali: Huurremaa',PORT1,boss2Dead,'#7fd8ff')],
    ()=>[portti('Portaali: Saari',PORT2,true,'#7fd8ff'),...OBS.map(o=>({k:'kivi',n:'Huurrekivi',p:o,s:o.active?'Herätetty':'',ohi:o.active})),pomo('Jäätorni',TOWER,boss3Dead),portti('Portaali: Usvasuo',PORT3a,boss3Dead,'#9aff7a')],
    ()=>[portti('Portaali: Huurremaa',PORT3b,true,'#9aff7a'),pomo('Kellotorni',BELL,boss4Dead),portti('Portaali: Tuhkamaa',PORT4a,boss4Dead,'#ff7a3a')],
    ()=>[portti('Portaali: Usvasuo',PORT4b,true,'#ff7a3a'),pomo('Tulilinnun pesä',NEST,boss5Dead),portti('Portaali: Kristallilaakso',PORT5a,boss5Dead,'#c08aff')],
    ()=>[portti('Portaali: Tuhkamaa',PORT5b,true,'#c08aff'),pomo('Kristallikehä',COLO,boss6Dead),portti('Portaali: Kuilu',PORT6a,boss6Dead,'#ff4a5a')],
    ()=>[portti('Portaali: Kristallilaakso',PORT6b,!kuiluKiinni,'#ff4a5a'),pomo('Sydänten alttari',VOIDALT,boss7Dead)]][w]();
  if(respawnBed&&maailmaNro(respawnBed.x)===w)m.push({k:'sanky',n:'Sänky',p:respawnBed});
  return m}

const karttaKuvat=[];
function karttaMaasto(w){
  if(karttaKuvat[w])return karttaKuvat[w];
  const K=KARTAT[w],N=360,h=new Float32Array((N+1)*(N+1)),vali=K.r*2/N,vari=s=>[1,3,5].map(i=>parseInt(s.substr(i,2),16));
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)h[j*(N+1)+i]=H0(K.ox-K.r+i*vali,-K.r+j*vali);
  const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),im=g.createImageData(N,N),D=im.data,A=vari(K.sav[0]),B=vari(K.sav[1]),V=K.neste&&vari(K.neste),kork=w===0?22:w===1?46:24,kayra=w===1?9:6;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const o=j*(N+1)+i,y=h[o],yx=h[o+1],yz=h[o+N+1],q=(j*N+i)*4;let r;
    if(V&&y<0){const s=clamp(1+y*.045,.55,1),ranta=yx>=0||yz>=0||(i&&h[o-1]>=0)||(j&&h[o-N-1]>=0);r=ranta?[30,24,18]:V.map(v=>v*s)}
    else{const k=clamp(y/kork),v=clamp(1+((y-yx)+(y-yz))/vali*-(w===1?.26:.55),.5,w===1?1.15:1.4);r=A.map((a,n)=>(a+(B[n]-a)*k)*v);
      if(Math.floor(y/kayra)!==Math.floor(yx/kayra)||Math.floor(y/kayra)!==Math.floor(yz/kayra))r=r.map(x=>x*.8);
      if(w===0){const d=Math.hypot(K.ox-K.r+i*vali-BF.x,-K.r+j*vali-BF.z);if(Math.abs(d-BR)<1.1)r=[34,24,20];else if(d<BR)r=[r[0]*.5,r[1]*.55,r[2]*.58]}}
    D[q]=r[0];D[q+1]=r[1];D[q+2]=r[2];D[q+3]=255}
  g.putImageData(im,0,0);return karttaKuvat[w]=c}
const karttaPinta=new Image();karttaPinta.onload=()=>{if(karttaAuki)karttaPiirra()};karttaPinta.src='assets/kuvat/ui/pergamentti.jpg';
function karttaPiirra(){
  const cv2=$('kcv'),g=cv2.getContext('2d'),S=cv2.width,auki=KARTAT[karttaW].auki();
  g.globalCompositeOperation='source-over';g.globalAlpha=1;g.imageSmoothingEnabled=true;
  if(auki)g.drawImage(karttaMaasto(karttaW),0,0,S,S);else{g.fillStyle='#5a4d3a';g.fillRect(0,0,S,S)}
  if(karttaPinta.naturalWidth){g.globalCompositeOperation='overlay';g.globalAlpha=auki?.55:.9;g.drawImage(karttaPinta,0,0,S,S);g.globalAlpha=1}
  g.globalCompositeOperation='multiply';const v=g.createRadialGradient(S/2,S/2,S*.38,S/2,S/2,S*.74);v.addColorStop(0,'#fff');v.addColorStop(1,'#3a2a1a');g.fillStyle=v;g.fillRect(0,0,S,S);g.globalCompositeOperation='source-over'}

function karttaEl(luokka,x,y){const e=document.createElement('div');e.className='kmk '+luokka;e.style.left=x*100+'%';e.style.top=y*100+'%';return e}
function karttaMerkitPiirra(){
  const el=$('kmerkit'),K=KARTAT[karttaW],oma=maailmaNro(P.x)===karttaW,S=$('kkuva').clientWidth||560;el.innerHTML='';
  if(!K.auki()){const d=document.createElement('div');d.className='klukko';const b=document.createElement('b'),s=document.createElement('span');b.textContent='Tuntematon maa';s.textContent=K.ohje;d.append(b,s);el.appendChild(d);return}
  const u=p=>[clamp((p.x-K.ox+K.r)/(2*K.r),.02,.98),clamp((p.z+K.r)/(2*K.r),.02,.98)],pomot=[];
  if(karttaW===0){const[x,y]=u(BF),a=karttaEl('alue',x,clamp(y-BR/(2*K.r)-.035,.01,.97));a.textContent='Musta metsä';el.appendChild(a)}
  for(const m of karttaMerkit(karttaW)){
    let[x,y]=u(m.p),yla=false;
    // Portaali on usein aivan pomon vieressä: työnnetään merkkiä sen verran, että molemmat näkyvät, ja nimet eri puolille
    for(const b of pomot){const dx=(x-b.x)*S,dy=(y-b.y)*S,d=Math.hypot(dx,dy);if(d<90){yla=dy<0;if(d<34){const k=34/(d||1);x=b.x+(d?dx*k:34)/S;y=b.y+dy*k/S}}}
    if(m.k==='pomo'){const pr=karttaMerkit(karttaW).find(q=>q.k==='portaali'&&Math.hypot(q.p.x-m.p.x,q.p.z-m.p.z)/(2*K.r)*S<90);yla=!!pr&&pr.p.z>=m.p.z;pomot.push({x,y})}
    const e=karttaEl(m.k+(m.ohi?' ohi':'')+(yla?' yla':'')+(x>.84?' vas':x<.16?' oik':''),x,y),i=document.createElement('i'),n=document.createElement('span');
    if(m.c)i.style.setProperty('--vari',m.c);n.textContent=m.n;if(m.s){const s=document.createElement('small');s.textContent=m.s;n.appendChild(s)}e.append(i,n);el.appendChild(e)}
  if(!oma)return;
  const tg=reittiKohde(Q[qi].target&&Q[qi].target());
  if(tg){const[x,y]=u(tg);el.appendChild(karttaEl('tavoite',x,y))}
  for(const rm of remotes.values())if(maailmaNro(rm.x)===karttaW){const[x,y]=u(rm),e=karttaEl('kaveri',x,y),n=document.createElement('span');n.setAttribute('data-nt','');n.textContent=rm.name;e.append(document.createElement('i'),n);el.appendChild(e)}
  const[x,y]=u(P),e=karttaEl('mina',x,y);e.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 20 22 12 17 4 22Z"/></svg>';e.firstChild.style.transform=`rotate(${PI-cam.yaw}rad)`;el.appendChild(e)}
function karttaSivu(){
  const oma=maailmaNro(P.x),l=$('kmaat');l.innerHTML='';
  KARTAT.forEach((K,i)=>{const b=document.createElement('button'),n=document.createElement('b'),s=document.createElement('small');b.type='button';b.className='alt'+(i===karttaW?' on':'');b.setAttribute('aria-pressed',i===karttaW);n.textContent=K.n;
    s.textContent=i===oma?'Olet täällä':K.auki()?'Löydetty':'Ei vielä löydetty';b.append(n,s);b.onclick=()=>{karttaW=i;karttaNayta()};l.appendChild(b)});
  const t0=Q[qi].target&&Q[qi].target(),tg=reittiKohde(t0);$('ktav').textContent=Q[qi].t;$('ktavp').textContent=Q[qi].p();
  $('ktavm').textContent=!tg?'':tg===t0?`${Math.round(Math.hypot(tg.x-P.x,tg.z-P.z))} m`+(karttaW===oma?' · merkitty karttaan kehällä':''):`${KARTAT[maailmaNro(t0.x)].n} · mene ensin portaaliin`}
function karttaNayta(){$('ktitle').textContent=KARTAT[karttaW].n;karttaPiirra();karttaMerkitPiirra();karttaSivu()}
function avaaKartta(){if(P.dead||overOpen||craftOpen)return;karttaAuki=craftOpen=true;karttaW=maailmaNro(P.x);$('kartta').hidden=false;karttaNayta();aani('ui_klik');if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}}
function suljeKartta(){karttaAuki=craftOpen=false;$('kartta').hidden=true;lock()}
$('ksulje').addEventListener('click',suljeKartta);
addEventListener('resize',()=>{if(karttaAuki)karttaMerkitPiirra()});
