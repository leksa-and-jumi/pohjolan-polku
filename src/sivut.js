/* Sivutehtävät: pieniä Kraakin antamia tehtäviä päätehtävien rinnalla.
 *
 * - Yksi kerrallaan. Ensimmäinen tulee, kun vasara on tehty (qi>=4), ja seuraava SIVU_TAUKO sekuntia edellisen jälkeen.
 *   J vaihtaa tehtävän. Jos tehtävä on jo alussa, J pitää painaa kahdesti, jottei edistyminen katoa vahingossa.
 * - Tehtävä arvotaan alueen (a) ja ehdon (ehto) mukaan. Viimeksi annettuja ei toisteta, jos muita on.
 * - Edistyminen tulee tapahtumista: sivuTapahtui(laji, tarkenne). Lajit: tappo, ruoka, marja, puu, arkku, vasta, lopetus.
 *   Kätkö seuraa pelaajan paikkaa. Moninpelissä jokaisella on oma tehtävä, mutta kaverin kanssa kaadettu vihollinen
 *   lasketaan molemmille.
 * - Palkkio on tavaraa tai aterioita, ei mitään, mikä ohittaisi päätehtävän vaiheen. */
const SIVU={
  sudet:{t:'Metsästä 3 sutta',v:'Susia liikkuu niityillä, etenkin öisin',l:'tappo',m:['wolf'],n:3,a:'meadow',pal:{nahka:4,liha:2}},
  peikot:{t:'Kukista 2 metsäpeikkoa',v:'Peikkoja liikkuu niityillä, etenkin öisin',l:'tappo',m:['troll'],n:2,a:'meadow',pal:{pihka:2,marjakeitto:1}},
  haudat:{t:'Kukista 2 hautasoturia',v:'Hautasoturit vartioivat riimukiviä',l:'tappo',m:['skel'],n:2,a:'meadow',pal:{lihapata:1,nahka:2}},
  marjat:{t:'Kerää 9 marjaa',v:'Poimi pensaista E-näppäimellä',l:'marja',n:9,a:'meadow',pal:{marjakeitto:2}},
  puut:{t:'Kaada 5 puuta',v:'Paina 1 ja lyö puuta kirveellä',l:'puu',n:5,a:'meadow',pal:{pihka:3}},
  kokki:{t:'Laita 2 ruokaa nuotiolla',v:'Paina nuotion vieressä E',l:'ruoka',n:2,ehto:()=>fires.some(f=>Math.abs(f.x-P.x)<3000),pal:{pihka:1,nahka:3}},
  katko:{t:'Etsi Kraakin kätkö',l:'katko',n:1,pal:{paisti:2,pihka:1}},
  arkku:{t:'Avaa raunioista arkku',v:'Arkkuja on vanhoissa raunioissa',l:'arkku',n:1,ehto:()=>CHESTS.some(c=>!c.opened&&sivuMaa(c.x)===sivuMaa(P.x)),pal:{lihapata:1,pihka:1}},
  vasta:{t:'Tee 3 vastaiskua',v:'Oikea nappi keltaisen merkin aikana',l:'vasta',n:3,ehto:()=>tiers.sword>0||tiers.axe>0,pal:{pihkapaisti:1}},
  lopetus:{t:'Tee 3 lopetusliikettä',v:'Paina E, kun vihollinen horjuu',l:'lopetus',n:3,ehto:()=>tiers.sword>0||tiers.axe>0,pal:{luuliemi:1}},
  zombit:{t:'Kukista 3 zombia',v:'Zombeja vaeltaa Mustassa metsässä',l:'tappo',m:['zombie'],n:3,a:'dark',pal:{varjokristalli:2,lihapata:1}},
  luut:{t:'Kukista 3 luusoturia',v:'Luusotureita vaeltaa Mustassa metsässä',l:'tappo',m:['dskel'],n:3,a:'dark',pal:{varjokristalli:3}},
  hamahakit:{t:'Kukista 2 varjohämähäkkiä',v:'Varo niiden sylkeä',l:'tappo',m:['spider'],n:2,a:'dark',pal:{varjokristalli:2,luuliemi:1}},
  yetit:{t:'Kukista 3 yetiä',v:'Yetit vaeltavat Huurremaan lumilla',l:'tappo',m:['yeti'],n:3,a:'frost',pal:{janne:3,luuliemi:1}},
  golemit:{t:'Kukista 2 jäägolemia',v:'Golemit vartioivat huurrekiviä',l:'tappo',m:['golem'],n:2,a:'frost',pal:{jaakristalli:3}},
  lepakot:{t:'Kukista 3 jäälepakkoa',v:'Jousi auttaa lentäviä vastaan',l:'tappo',m:['bat'],n:3,a:'frost',pal:{huurrenuoli:12}},
  limat:{t:'Kukista 3 suolimaa',v:'Iso lima hajoaa kahdeksi pieneksi',l:'tappo',m:['slime'],n:3,a:'bog',pal:{suokeitto:1,limahyytelo:2}},
  noidat:{t:'Kukista 2 suonoitaa',v:'Väistä niiden taikoja ja mene lähelle',l:'tappo',m:['witch'],n:2,a:'bog',pal:{noidankristalli:2,luuliemi:1}},
  liskot:{t:'Kukista 2 rämeenliskoa',v:'Liskot liikkuvat suon reunoilla',l:'tappo',m:['lizard'],n:2,a:'bog',pal:{liskonsuomu:2,myrkkynuoli:8}},
  koirat:{t:'Kukista 3 laavakoiraa',v:'Laavakoirat ovat nopeita, väistä ajoissa',l:'tappo',m:['hound'],n:3,a:'ash',pal:{tuhkanahka:2,suokeitto:1}},
  pirut:{t:'Kukista 3 tulipirua',v:'Jousi auttaa lentäviä vastaan',l:'tappo',m:['imp'],n:3,a:'ash',pal:{tulinuoli:12}},
  skorpionit:{t:'Kukista 2 tuhkaskorpionia',v:'Kierrä niiden sivulle',l:'tappo',m:['scorp'],n:2,a:'ash',pal:{piikki:2,luuliemi:1}},
  hirvet:{t:'Kukista 2 kristallihirveä',v:'Väistä niiden rynnäkköä sivulle',l:'tappo',m:['elk'],n:2,a:'crys',pal:{kide:3,lihapata:1}},
  virvat:{t:'Kukista 3 virvatulta',v:'Jousi auttaa lentäviä vastaan',l:'tappo',m:['wisp'],n:3,a:'crys',pal:{kidenuoli:12}},
  vartijat:{t:'Kukista 2 kidevartijaa',v:'Ne lyövät hitaasti mutta kovaa',l:'tappo',m:['warden'],n:2,a:'crys',pal:{kide:3,suokeitto:1}},
  kasvottomat:{t:'Kukista 2 kasvotonta',v:'Pidä lyhty mukana ja selusta suojassa',l:'tappo',m:['stalker'],n:2,a:'void',pal:{varjokangas:2,suokeitto:1}},
  ryomijat:{t:'Kukista 3 ryömijää',v:'Ne hyppäävät kimppuusi kaukaa',l:'tappo',m:['crawler'],n:3,a:'void',pal:{varjokangas:2,luuliemi:1}},
  varjot:{t:'Kukista 3 varjoa',v:'Jousi auttaa lentäviä vastaan',l:'tappo',m:['shade'],n:3,a:'void',pal:{kidenuoli:12,lihapata:1}}};
const SIVU_TAUKO=75,SV={id:null,k:0,x:0,z:0,tauko:15,viime:[],valmiit:0};let sivuJ=0,sivuHud='';
const sivuMaa=x=>Math.max(0,Math.floor((x+3000)/6000));   // 0 saari, 1 Huurremaa … 5 Kuilu
const sivuAlue=()=>['','frost','bog','ash','crys','void'][sivuMaa(P.x)]||(zf>.5?'dark':'meadow');
const sivuPalkkio=q=>Object.keys(q.pal).map(k=>`${q.pal[k]} ${NAMES[k]}`).join(' · ');

/* Arpoo uuden tehtävän. korppi: Kraak lentää kertomaan, muuten pelkkä ilmoitus. */
function sivuUusi(korppi){const al=sivuAlue(),kaikki=Object.keys(SIVU).filter(k=>k!==SV.id&&(!SIVU[k].a||SIVU[k].a===al)&&(!SIVU[k].ehto||SIVU[k].ehto()));
  let l=kaikki.filter(k=>!SV.viime.includes(k));if(!l.length)l=kaikki;
  while(l.length){const id=l.splice(Math.floor(rnd()*l.length),1)[0];
    if(id==='katko'){const p=landNear(P.x,P.z,60,110,al);if(!p)continue;SV.x=p.x;SV.z=p.z}
    SV.id=id;SV.k=0;SV.viime=[...SV.viime,id].slice(-4);sivuJ=0;dirty=true;const q=SIVU[id];
    if(korppi)tipQ.push(`Kraak! Minulla on sinulle pieni tehtävä: ${q.t}. Palkkio: ${sivuPalkkio(q)}. J vaihtaa tehtävän.`);else toast('Uusi sivutehtävä: '+q.t);
    return true}
  return false}
function sivuTapahtui(l,m){const q=SIVU[SV.id];if(!q||q.l!==l||(q.m&&!q.m.includes(m)))return;
  SV.k+=l==='marja'?m:1;dirty=true;if(SV.k>=q.n)sivuValmis(q)}
function sivuValmis(q){for(const k in q.pal)inv[k]+=q.pal[k];SV.id=null;SV.k=0;SV.tauko=SIVU_TAUKO;SV.valmiit++;
  toast('Palkkio: '+sivuPalkkio(q));toast('Sivutehtävä valmis!');aani('ui_tehtava')||(snd(523,.15,'triangle',.12),setTimeout(()=>snd(784,.25,'triangle',.12),140));dirty=true;refreshTools()}
/* J: vaihda tehtävä tai pyydä uusi heti */
function sivuVaihda(){if(qi<4)return;const q=SIVU[SV.id];
  if(q&&SV.k>0&&!(sivuJ>0)){sivuJ=4;toast('Paina J uudelleen, niin tehtävä vaihtuu');return}
  sivuUusi(false)}

/* Kätkö: nahkasäkki ja valopylväs, joka näkyy kauas */
let katkoM=null;
function katkoMalli(){if(!katkoM){const g=new T.Group(),n=M('#7a5230',{roughness:.9}),p=[[0,0],[.26,.02],[.34,.16],[.3,.34],[.13,.46],[.1,.5],[.17,.6]].map(a=>new T.Vector2(a[0],a[1]));
    addTo(g,new T.LatheGeometry(p,14),n,0,0,0);n.side=T.DoubleSide;const r=addTo(g,new T.TorusGeometry(.115,.022,6,16),M('#d8b45a',{metalness:.6,roughness:.4}),0,.49,0);r.rotation.x=PI/2;
    // ylöspäin häipyvä valo: liukuväri mustasta valkoiseen, musta ei näy lisäävässä sekoituksessa
    const c=document.createElement('canvas');c.width=1;c.height=64;const x=c.getContext('2d'),l=x.createLinearGradient(0,0,0,64);l.addColorStop(0,'#000');l.addColorStop(.6,'#777');l.addColorStop(1,'#fff');x.fillStyle=l;x.fillRect(0,0,1,64);
    const v=addTo(g,new T.CylinderGeometry(.1,.2,26,14,1,true),new T.MeshBasicMaterial({color:'#ffcf70',map:new T.CanvasTexture(c),transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}),0,13,0);v.castShadow=v.receiveShadow=false;
    g.userData.valo=v;scene.add(g);katkoM=g}
  return katkoM}
function sivuTick(dt){if(sivuJ>0)sivuJ-=dt;
  if(!SV.id&&qi>=4&&!P.dead){SV.tauko-=dt;if(SV.tauko<=0&&!rv.on&&!tipQ.length&&!sivuUusi(true))SV.tauko=20}
  const on=SV.id==='katko';if(!on){if(katkoM)katkoM.visible=false}
  else{const m=katkoMalli();m.visible=true;m.position.set(SV.x,H(SV.x,SV.z),SV.z);m.userData.valo.material.opacity=.3+Math.sin(t0*2)*.08;
    if(!P.dead&&Math.hypot(SV.x-P.x,SV.z-P.z)<1.8){bits(SV.x,m.position.y+.5,SV.z,'#ffd27a',16,4);aani('keraa');m.visible=false;sivuTapahtui('katko')}}}
function sivuNayta(){const q=SIVU[SV.id];let s='';
  if(q){const al=sivuAlue(),muualla=q.l==='katko'?sivuMaa(SV.x)!==sivuMaa(P.x):q.a&&q.a!==al;
    s=muualla?'Tehtävä on toisella alueella · J vaihtaa':q.l==='katko'?'Valopylväs '+rel(SV):`${Math.min(SV.k,q.n)}/${q.n} · ${q.v}`}
  const a=(q?SV.id:'')+'|'+s;if(a===sivuHud)return;sivuHud=a;$('sivu').hidden=!q;if(!q)return;$('sivut').textContent=q.t;$('sivup').textContent=s;$('sivur').textContent='Palkkio: '+sivuPalkkio(q)}

/* Tallennus (ui.js save/applySave) */
const sivuTalteen=()=>({id:SV.id,k:SV.k,x:SV.x,z:SV.z,tauko:Math.round(SV.tauko),viime:SV.viime,valmiit:SV.valmiit});
function sivuLataa(s){if(!s||typeof s!=='object')return;const q=typeof s.id==='string'&&Object.prototype.hasOwnProperty.call(SIVU,s.id)?SIVU[s.id]:null;
  SV.tauko=clamp(+s.tauko||0,5,SIVU_TAUKO);SV.valmiit=Math.max(0,s.valmiit|0);if(Array.isArray(s.viime))SV.viime=s.viime.filter(k=>typeof k==='string').slice(-4);
  if(q&&(q.l!=='katko'||(isFinite(s.x)&&isFinite(s.z)&&s.x!==null&&s.z!==null))){SV.id=s.id;SV.k=clamp(s.k|0,0,q.n-1);SV.x=+s.x||0;SV.z=+s.z||0}}
