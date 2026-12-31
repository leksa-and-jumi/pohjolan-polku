/* state */
const P={x:SP.x,z:SP.z,y:H(SP.x,SP.z),vy:0,ry:0,hp:100,st:100,act:null,ground:true,ph:0,dead:false,deadT:0,tool:'hands',face:null,block:false,guardBreak:0};
const cam={yaw:0,pitch:.32,dist:6.5,shake:0};
const inv={puu:0,kivi:0,marja:0,nahka:0,liha:0,vuorenrauta:0,tahtimalmi:0,tahtirauta:0,varjokristalli:0,susipaa:0,kallo:0,zombinpaa:0,kultamiekka:0,huurrerauta:0,jaakristalli:0,turkki:0,janne:0,nuoli:0,huurrenuoli:0,myrkkynuoli:0,suorauta:0,limahyytelo:0,noidankristalli:0,liskonsuomu:0,suonsydan:0,jatinsydan:0,tulirauta:0,tulikristalli:0,tuhkanahka:0,piikki:0,tulinuoli:0,tulisydan:0,pihka:0,soihtu:0,kide:0,kiderauta:0,kidesydan:0,varjokangas:0,kidenuoli:0,avain:0,kruunu:0};
const stats={felled:0,logs:0,kills:0,star:0,frost:0,slept:0,k3:0,bog:0,k4:0,ash:0,chests:0};
const tiers={axe:0,sword:0,shield:0,armor:0,bow:0};
let respawnBed=null,sleeping=false,boss3=null,boss3Dead=false,bossAwake=false,boss2Awake=false,hasHammer=false,runesRead=0,boss=null,boss2=null,bossDead=false,boss2Dead=false,qi=0,tod=.07,dayN=1,gameT=0,spawnT=8,enemies=[],running=false,paused=false,overOpen=false,craftOpen=false,respawn={x:SP.x,z:SP.z},dirty=false,zf=0;
const keys={};
const ARMOR=[0,.2,.4,.6,.72,.8,.86,.9],BLOCK=[0,.5,.7,.85,.9,.93,.95,.97],AXED=[1,2,4,7,12,17,23,30],SWORDD=[0,0,6,11,16,22,30,40];

const LORE=[['Riimukivi I','Täällä lepää Ulfin poika, joka kaatoi tuhat puuta ja yhden peikon. Kun ilta tummuu, peikot ja sudet heräävät.'],
  ['Riimukivi II','Vuoren varjossa nukkuu vanha voima. Kun sen uhrialttarille tuodaan kaksi suden päätä, maa vapisee ja se nousee. Sen sydämessä on rautaa ja avain.'],
  ['Riimukivi III','Mustan metsän portin takana nukkuu Varjojarl. Kolme zombin päätä ja kultainen miekka herättävät sen, ja vain tähtiraudalla taottu terä puree sen luihin.']];
const cnt=f=>built.filter(f).length;
const Q=[
  {t:'Kerää oksia ja kiviä maasta',p:()=>`Puuta ${Math.min(inv.puu,3)}/3 · kiveä ${Math.min(inv.kivi,2)}/2 · kävele niiden yli`,done:()=>(inv.puu>=3&&inv.kivi>=2)||tiers.axe>0},
  {t:'Valmista kivikirves',p:()=>'Avaa valmistus Tab-näppäimellä',done:()=>tiers.axe>=1},
  {t:'Kaada puu ja kerää tukit',p:()=>`Tukkeja ${Math.min(stats.logs,2)}/2 · paina 1 ottaaksesi kirveen`,done:()=>stats.logs>=2},
  {t:'Valmista vasara',p:()=>'Tab-valikosta: 3 puuta ja 2 kiveä',done:()=>hasHammer},
  {t:'Rakenna talo',p:()=>`Lattia ${Math.min(cnt(b=>b.id==='floor'),1)}/1 · seinät ${Math.min(cnt(b=>b.edge&&b.id!=='gable'),4)}/4 · katto ${Math.min(cnt(b=>b.id==='roof'),1)}/1`,done:()=>cnt(b=>b.id==='floor')>=1&&cnt(b=>b.edge&&b.id!=='gable')>=4&&cnt(b=>b.id==='roof')>=1},
  {t:'Rakenna nuotio vasaralla',p:()=>'Valitse vasaralla Nuotio: 5 puuta ja 3 kiveä',done:()=>fires.length>0},
  {t:'Valmista nahkapanssari ja puukilpi',p:()=>`Nahkaa ${inv.nahka} · peikot ja sudet pudottavat nahkaa`,done:()=>tiers.armor>=1&&tiers.shield>=1},
  {t:'Kerää 2 suden päätä',p:()=>`${Math.min(inv.susipaa,2)}/2 · noin joka neljäs susi pudottaa pään`,done:()=>inv.susipaa>=2||bossAwake||bossDead},
  {t:'Uhraa päät uhrialttarilla',p:()=>'Paina alttarilla E herättääksesi Vuoripeikon',done:()=>bossAwake||bossDead,target:()=>ALT1},
  {t:'Kukista Vuoripeikko',p:()=>'Väistä hyppäämällä sen maata järisyttävä tömistys',done:()=>bossDead,target:()=>boss&&!boss.dead?boss:ALT1},
  {t:'Valmista rautaase',p:()=>'Vuorenraudasta: rautamiekka tai rautakirves',done:()=>tiers.axe>=2||tiers.sword>=2},
  {t:'Avaa Mustan metsän portti',p:()=>inv.avain?'Vie avain portille ja paina E':'Tarvitset Vuoripeikon avaimen',done:()=>gateOpen,target:()=>GATE},
  {t:'Louhi tähtirautaa',p:()=>`${Math.min(stats.star,6)}/6 · hehkuvista kivistä rautakirveellä`,done:()=>stats.star>=6,target:()=>zf<.5?BF:null},
  {t:'Valmista tähtiase',p:()=>inv.tahtirauta>=3?'Tähtimiekka tai tähtikirves · luusoturit pudottavat kristalleja':'Sulata tähtimalmi sulatusuunissa (vasara: 50 kiveä, 20 puuta)',done:()=>tiers.axe>=3||tiers.sword>=3},
  {t:'Kerää zombin päät ja kultainen miekka',p:()=>`Zombin päät ${Math.min(inv.zombinpaa,3)}/3 · kultainen miekka ${Math.min(inv.kultamiekka,1)}/1 (luurangoilta)`,done:()=>(inv.zombinpaa>=3&&inv.kultamiekka>=1)||boss2Awake||boss2Dead},
  {t:'Uhraa päät ja miekka alttarilla',p:()=>'Paina Mustan metsän alttarilla E',done:()=>boss2Awake||boss2Dead,target:()=>ALT},
  {t:'Kukista Varjojarl',p:()=>'Vain tähtiraudasta taottu ase puree sen luihin',done:()=>boss2Dead,target:()=>boss2&&!boss2.dead?boss2:ALT},
  {t:'Astu teleportaaliin',p:()=>'Portaali aukesi Mustan metsän alttarin viereen',done:()=>visitedW2,target:()=>PORT1},
  {t:'Rakenna sänky ja nuku',p:()=>'Vasaralla: Sänky (6 puuta, 4 nahkaa). Nuku illalla, niin heräät aina sieltä.',done:()=>stats.slept>0},
  {t:'Valmista jousi ja nuolia',p:()=>`Jänteitä ${inv.janne}/3 · yetit pudottavat jänteitä`,done:()=>tiers.bow>0},
  {t:'Louhi huurrerautaa',p:()=>`${Math.min(stats.frost,8)}/8 · valkoisina hehkuvista kivistä tähtikirveellä`,done:()=>stats.frost>=8},
  {t:'Valmista huurreaseet',p:()=>'Huurremiekka tai huurrekirves (Tab)',done:()=>tiers.axe>=4||tiers.sword>=4},
  {t:'Herätä 3 huurrekiveä',p:()=>`${OBS.filter(o=>o.active).length}/3 · etsi taivaalle nousevia valopylväitä · 2 jääkristallia per kivi`,done:()=>OBS.every(o=>o.active),target:()=>{let b=null,bd=120;for(const o of OBS)if(!o.active){const d=Math.hypot(o.x-P.x,o.z-P.z);if(d<bd){bd=d;b=o}}return W2(P.x)?b:PORT1}},
  {t:'Mene jäätornille',p:()=>'Muuri on sortunut. Jäälohikäärme odottaa.',done:()=>!!boss3||boss3Dead,target:()=>W2(P.x)?TOWER:PORT1},
  {t:'Kukista Jäälohikäärme',p:()=>'Jousi auttaa pitämään etäisyyttä',done:()=>boss3Dead,target:()=>boss3&&!boss3.dead?boss3:TOWER},
  {t:'Astu vihreään portaaliin',p:()=>'Jäälohikäärmeen kaaduttua jäätornin lähelle aukesi portaali',done:()=>visitedW3,target:()=>W3(P.x)?null:PORT3a},
  {t:'Selviä Usvasuolla',p:()=>`Kukista suon olentoja ${Math.min(stats.k3||0,6)}/6`,done:()=>(stats.k3||0)>=6,target:()=>W3(P.x)?BELL:PORT3a},
  {t:'Louhi suorautaa',p:()=>`${Math.min(stats.bog||0,8)}/8 · ruosteenpunaiset möhkäleet mudassa · huurrekirves`,done:()=>(stats.bog||0)>=8,target:()=>W3(P.x)?BELL:PORT3a},
  {t:'Valmista suovarusteet',p:()=>'Suomiekka tai suokirves (Tab)',done:()=>tiers.axe>=5||tiers.sword>=5,target:()=>W3(P.x)?BELL:PORT3a},
  {t:'Valmista kellon kieli',p:()=>'Suoraudasta ja noidan kristalleista (Tab)',done:()=>hasClapper,target:()=>W3(P.x)?BELL:PORT3a},
  {t:'Soita kelloa yöllä',p:()=>'Kellotorni on suon keskellä. Kello herättää vain illalla ja yöllä.',done:()=>!!boss4||boss4Dead,target:()=>W3(P.x)?BELL:PORT3a},
  {t:'Kukista Suon Vanhus',p:()=>'Suon vahvin olento – ota myrkkynuolia mukaan',done:()=>boss4Dead,target:()=>boss4&&!boss4.dead?boss4:BELL},
  {t:'Astu punaiseen portaaliin',p:()=>'Suon Vanhuksen kaaduttua kellotornin lähelle aukesi portaali',done:()=>visitedW4,target:()=>W4(P.x)?null:PORT4a},
  {t:'Selviä Tuhkamaassa',p:()=>`Kukista tuhkamaan olentoja ${Math.min(stats.k4||0,6)}/6`,done:()=>(stats.k4||0)>=6,target:()=>W4(P.x)?NEST:PORT4a},
  {t:'Louhi tulirautaa',p:()=>`${Math.min(stats.ash||0,8)}/8 · punaisina hehkuvat kivet · suokirves`,done:()=>(stats.ash||0)>=8,target:()=>W4(P.x)?NEST:PORT4a},
  {t:'Valmista tuliase',p:()=>'Tulimiekka tai tulikirves (Tab)',done:()=>tiers.axe>=6||tiers.sword>=6,target:()=>W4(P.x)?NEST:PORT4a},
  {t:'Kerää 3 tulikristallia',p:()=>`${Math.min(inv.tulikristalli,3)}/3 · tulipirut pudottavat niitä`,done:()=>inv.tulikristalli>=3||!!boss5||boss5Dead,target:()=>W4(P.x)?NEST:PORT4a},
  {t:'Herätä Tulilintu päivällä',p:()=>'Vie tulikristallit tulivuoren pesälle, kun aurinko paistaa',done:()=>!!boss5||boss5Dead,target:()=>W4(P.x)?NEST:PORT4a},
  {t:'Kukista Tulilintu',p:()=>'Se lentää korkealla – jousi auttaa',done:()=>boss5Dead,target:()=>boss5&&!boss5.dead?boss5:NEST},
  {t:'Astu violettiin portaaliin',p:()=>'Tulilinnun kaaduttua pesän lähelle aukesi portaali',done:()=>visitedW5,target:()=>W5(P.x)?null:PORT5a},
  {t:'Selviä Kristallilaaksossa',p:()=>`Kukista laakson olentoja ${Math.min(stats.k5||0,6)}/6`,done:()=>(stats.k5||0)>=6,target:()=>W5(P.x)?COLO:PORT5a},
  {t:'Louhi kiderautaa',p:()=>`${Math.min(stats.kyr||0,8)}/8 · violetit kristallikivet · tulikirves`,done:()=>(stats.kyr||0)>=8,target:()=>W5(P.x)?COLO:PORT5a},
  {t:'Valmista kideaseet',p:()=>'Kidemiekka tai kidekirves (Tab)',done:()=>tiers.axe>=7||tiers.sword>=7,target:()=>W5(P.x)?COLO:PORT5a},
  {t:'Murra vartijakristallit',p:()=>`${GUARDS.filter(g=>g.broken).length}/3 · kristallikehä laakson keskellä · tuliase`,done:()=>GUARDS.every(g=>g.broken)||!!boss6||boss6Dead,target:()=>W5(P.x)?(GUARDS.find(g=>!g.broken)||COLO):PORT5a},
  {t:'Kukista Kristallikolossi',p:()=>'Väistä sen heittämiä kristalleja',done:()=>boss6Dead,target:()=>boss6&&!boss6.dead?boss6:COLO},
  {t:'Astu mustaan portaaliin',p:()=>'Kolossin kaaduttua kristallikehän lähelle aukesi musta portaali',done:()=>visitedW6,target:()=>W6(P.x)?null:PORT6a},
  {t:'Selviä pimeydessä',p:()=>`Kukista kuilun olentoja ${Math.min(stats.k6||0,5)}/5 · pysy lyhtysi valossa`,done:()=>(stats.k6||0)>=5,target:()=>W6(P.x)?VOIDALT:PORT6a},
  {t:'Valmista Valon sydän',p:()=>'Neljä pomon sydäntä ja 5 varjokangasta (Tab)',done:()=>hasLight||!!boss7||boss7Dead,target:()=>W6(P.x)?VOIDALT:PORT6a},
  {t:'Herätä Kuilun Kita',p:()=>'Vie Valon sydän sydänten alttarille',done:()=>!!boss7||boss7Dead,target:()=>W6(P.x)?VOIDALT:PORT6a},
  {t:'Kukista Kuilun Kita',p:()=>'Viimeinen taistelu',done:()=>boss7Dead,target:()=>boss7&&!boss7.dead?boss7:VOIDALT},
  {t:'Peli läpäisty!',p:()=>'Voit jatkaa seikkailua vapaasti',done:()=>false}];
const RECIPES=[
  {g:'Alku',n:'Kivikirves',d:'Kaataa puita ja louhii kiveä · vahinko 2',c:{puu:3,kivi:2},ok:()=>tiers.axe<1,f:()=>{tiers.axe=1;equip('axe',1)}},
  {g:'Alku',n:'Vasara',d:'Rakentaminen ja nuotio',c:{puu:3,kivi:2},ok:()=>!hasHammer,f:()=>{hasHammer=true}},
  {g:'Alku',n:'Soihtu',d:'Valaisee pimeässä · paina 5 · palaa 4 minuuttia',c:{puu:2,pihka:1},ok:()=>true,f:()=>{inv.soihtu++}},
  {g:'Alku',n:'Puukilpi',d:'Torju oikealla hiiren napilla · torjuu 50 %',c:{puu:6,nahka:2},ok:()=>tiers.shield<1,f:()=>{tiers.shield=1}},
  {g:'Alku',n:'Nahkapanssari',d:'Vähentää vahinkoa 20 %',c:{nahka:6},ok:()=>tiers.armor<1,f:()=>{tiers.armor=1}},
  {g:'Rauta',n:'Rautakirves',d:'Vahinko 4 · louhii tähtirautaa',c:{puu:3,vuorenrauta:3},ok:()=>tiers.axe<2,f:()=>{tiers.axe=2;equip('axe',1)}},
  {g:'Rauta',n:'Rautamiekka',d:'Nopea · vahinko 6 · osuu kaikkiin edessä oleviin',c:{puu:2,vuorenrauta:5},ok:()=>tiers.sword<2,f:()=>{tiers.sword=2;equip('sword',1)}},
  {g:'Rauta',n:'Rautakilpi',d:'Torjuu 70 %',c:{puu:4,vuorenrauta:3},ok:()=>tiers.shield<2,f:()=>{tiers.shield=2}},
  {g:'Rauta',n:'Rautapanssari ja kypärä',d:'Vähentää vahinkoa 40 %',c:{vuorenrauta:8,nahka:4},ok:()=>tiers.armor<2,f:()=>{tiers.armor=2}},
  {g:'Tähtirauta',n:'Tähtikirves',d:'Vahinko 7',c:{puu:4,tahtirauta:5},ok:()=>tiers.axe<3,f:()=>{tiers.axe=3;equip('axe',1)}},
  {g:'Tähtirauta',n:'Tähtimiekka',d:'Vahinko 11 · puree Varjojarlin luihin',c:{tahtirauta:6,varjokristalli:3},ok:()=>tiers.sword<3,f:()=>{tiers.sword=3;equip('sword',1)}},
  {g:'Tähtirauta',n:'Tähtikilpi',d:'Torjuu 85 %',c:{tahtirauta:4,varjokristalli:2},ok:()=>tiers.shield<3,f:()=>{tiers.shield=3}},
  {g:'Tähtirauta',n:'Tähtipanssari',d:'Vähentää vahinkoa 60 %',c:{tahtirauta:10,varjokristalli:5},ok:()=>tiers.armor<3,f:()=>{tiers.armor=3}},
  {g:'Huurremaa',n:'Jousi',d:'Paina 4 · pidä vasenta nappia pohjassa ja päästä irti ampuaksesi',c:{puu:10,janne:3},ok:()=>!tiers.bow,f:()=>{tiers.bow=1;equip('bow',1)}},
  {g:'Huurremaa',n:'20 nuolta',d:'Vahinko 7',c:{puu:4,kivi:2},ok:()=>true,f:()=>{inv.nuoli+=20}},
  {g:'Huurremaa',n:'20 huurrenuolta',d:'Vahinko 13 · ammutaan ensin',c:{puu:4,huurrerauta:2},ok:()=>true,f:()=>{inv.huurrenuoli+=20}},
  {g:'Huurremaa',n:'Huurrekirves',d:'Vahinko 12',c:{puu:4,huurrerauta:6},ok:()=>tiers.axe<4,f:()=>{tiers.axe=4;equip('axe',1)}},
  {g:'Huurremaa',n:'Huurremiekka',d:'Vahinko 16',c:{huurrerauta:8,jaakristalli:4},ok:()=>tiers.sword<4,f:()=>{tiers.sword=4;equip('sword',1)}},
  {g:'Huurremaa',n:'Huurrekilpi',d:'Torjuu 90 %',c:{huurrerauta:6,jaakristalli:3},ok:()=>tiers.shield<4,f:()=>{tiers.shield=4}},
  {g:'Huurremaa',n:'Huurrepanssari',d:'Vähentää vahinkoa 72 % · täysi ritariasu',c:{huurrerauta:12,turkki:6},ok:()=>tiers.armor<4,f:()=>{tiers.armor=4}},
  {g:'Usvasuo',n:'20 myrkkynuolta',d:'Vahinko 18 · ammutaan ensin',c:{puu:4,limahyytelo:2},ok:()=>true,f:()=>{inv.myrkkynuoli+=20}},
  {g:'Usvasuo',n:'Suokirves',d:'Vahinko 17',c:{puu:4,suorauta:6,liskonsuomu:2},ok:()=>tiers.axe<5,f:()=>{tiers.axe=5;equip('axe',1)}},
  {g:'Usvasuo',n:'Suomiekka',d:'Vahinko 22',c:{suorauta:8,noidankristalli:4},ok:()=>tiers.sword<5,f:()=>{tiers.sword=5;equip('sword',1)}},
  {g:'Usvasuo',n:'Suokilpi',d:'Torjuu 93 %',c:{suorauta:6,liskonsuomu:4},ok:()=>tiers.shield<5,f:()=>{tiers.shield=5}},
  {g:'Usvasuo',n:'Suopanssari',d:'Vähentää vahinkoa 80 % · koristeellinen ritariasu',c:{suorauta:12,liskonsuomu:6,limahyytelo:4},ok:()=>tiers.armor<5,f:()=>{tiers.armor=5}},
  {g:'Usvasuo',n:'Kellon kieli',d:'Kellotornin kelloon · herättää Suon Vanhuksen yöllä',c:{suorauta:6,noidankristalli:3},ok:()=>!hasClapper,f:()=>{hasClapper=true}},
  {g:'Tuhkamaa',n:'20 tulinuolta',d:'Vahinko 24 · ammutaan ensin',c:{puu:4,tulikristalli:1},ok:()=>true,f:()=>{inv.tulinuoli+=20}},
  {g:'Tuhkamaa',n:'Tulikirves',d:'Vahinko 23',c:{puu:4,tulirauta:8,piikki:3},ok:()=>tiers.axe<6,f:()=>{tiers.axe=6;equip('axe',1)}},
  {g:'Tuhkamaa',n:'Tulimiekka',d:'Vahinko 30',c:{tulirauta:10,tulikristalli:3},ok:()=>tiers.sword<6,f:()=>{tiers.sword=6;equip('sword',1)}},
  {g:'Tuhkamaa',n:'Tulikilpi',d:'Torjuu 95 %',c:{tulirauta:8,tuhkanahka:6},ok:()=>tiers.shield<6,f:()=>{tiers.shield=6}},
  {g:'Tuhkamaa',n:'Tulipanssari',d:'Vähentää vahinkoa 86 % · laavaritarin haarniska',c:{tulirauta:12,tuhkanahka:10,tulikristalli:3},ok:()=>tiers.armor<6,f:()=>{tiers.armor=6}},
  {g:'Kristallilaakso',n:'20 kidenuolta',d:'Vahinko 32 · ammutaan ensin',c:{puu:4,kide:1},ok:()=>true,f:()=>{inv.kidenuoli+=20}},
  {g:'Kristallilaakso',n:'Kidekirves',d:'Vahinko 30',c:{puu:4,kiderauta:8,kide:4},ok:()=>tiers.axe<7,f:()=>{tiers.axe=7;equip('axe',1)}},
  {g:'Kristallilaakso',n:'Kidemiekka',d:'Vahinko 40',c:{kiderauta:10,kide:6},ok:()=>tiers.sword<7,f:()=>{tiers.sword=7;equip('sword',1)}},
  {g:'Kristallilaakso',n:'Kidekilpi',d:'Torjuu 97 %',c:{kiderauta:8,kide:4,tuhkanahka:4},ok:()=>tiers.shield<7,f:()=>{tiers.shield=7}},
  {g:'Kristallilaakso',n:'Kidepanssari',d:'Vähentää vahinkoa 90 % · kristalliritarin haarniska',c:{kiderauta:14,kide:8},ok:()=>tiers.armor<7,f:()=>{tiers.armor=7}},
  {g:'Kuilu',n:'Valon sydän',d:'Neljä pomon sydäntä yhdessä · herättää Kuilun Kidan',c:{jatinsydan:1,suonsydan:1,tulisydan:1,kidesydan:1,varjokangas:5},ok:()=>!hasLight&&!boss7&&!boss7Dead,f:()=>{hasLight=true}}];

/* ui helpers */
function toast(m){const d=document.createElement('div');d.className='pn';d.textContent=m;const t=$('toasts');t.prepend(d);while(t.children.length>5)t.lastChild.remove();setTimeout(()=>d.remove(),3400)}
let loreT=0;
function showLore(k){$('lt').textContent=LORE[k][0];$('lx').textContent=LORE[k][1];$('lore').hidden=false;loreT=9}
function overlay(h,p,btn,fn){if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}$('oh').textContent=h;$('op').textContent=p;$('ob').textContent=btn;$('ob').onclick=fn;$('over').hidden=false;overOpen=true}
function closeOver(){$('over').hidden=true;$('pausex').hidden=true;overOpen=false}
$('buildbar').innerHTML=PIECES.map((p,i)=>`<div class="pn" id="bp${i}">${p.n}<small>${costTxt(p.c)}</small></div>`).join('');
const TIERN=['','Kivi','Rauta','Tähti','Huurre','Suo','Tuli','Kide'];
function armorVis(v,a){const A=v.AR,tm=v.torso;
  const TS=[['#b8a688',0,.9,'#000000'],['#6b4a2c',0,.65,'#000000'],['#8d949a',.75,.45,'#000000'],['#2d3e66',.85,.3,'#0a1a40'],['#cfe6f2',.75,.25,'#0a2a40'],['#3e4a24',.7,.35,'#0a1a04'],['#1a1412',.8,.3,'#3a0a00'],['#e8e0f8',.6,.2,'#2a0a5a']][a]||['#b8a688',0,.9,'#000000'];
  tm.color.copy(col(TS[0]));tm.map=a===1?furTex:clothTex;tm.metalness=TS[1];tm.roughness=TS[2];tm.emissive=col(TS[3]);tm.needsUpdate=true;
  const PL={2:['#9aa0a4','#000000',.32],3:['#3a4f86','#0a1430',.3],4:['#e8f0f6','#1a4a7a',.2],5:['#5a6a34','#1a2a06',.3],6:['#2a2020','#5a1a00',.25],7:['#f0eaff','#5a2aaa',.15]}[a];if(PL){A.plate.color.copy(col(PL[0]));A.plate.emissive=col(PL[1]);A.plate.roughness=PL[2]}
  const TR={2:['#6a6e72','#000000',0],3:['#d6b25a','#3a2a00',.5],4:['#9fe8ff','#3ac8ff',1.4],5:['#c99a3a','#4a8a1a',.9],6:['#ff8a2a','#ff4a00',1.8],7:['#c8a0ff','#9a5aff',1.9]}[a];if(TR){A.trim.color.copy(col(TR[0]));A.trim.emissive=col(TR[1]);A.trim.emissiveIntensity=TR[2]}
  A.paul.forEach(g=>{g.visible=a>=2;g.scale.setScalar(a>=6?1.42:a>=4?1.3:a===3?1.15:1)});A.full.forEach(o=>o.visible=a>=3);
  v.helmet.visible=a===2;A.h3.visible=a===3;A.h4.visible=a>=4;A.crest.visible=a===4||a>=6;A.ant.visible=a===5;if(a===6&&!A.horn){A.horn=new T.Group();A.h4.add(A.horn);const hm=M('#1a0a04',{emissive:col('#ff4a00'),emissiveIntensity:.7,roughness:.3});for(const s of [-1,1]){const h=new T.Mesh(new T.ConeGeometry(.045,.36,8),hm);h.position.set(s*.2,.12,0);h.rotation.z=-s*1.1;h.castShadow=true;A.horn.add(h);const t=new T.Mesh(new T.ConeGeometry(.03,.16,6),hm);t.position.set(s*.36,.25,0);t.rotation.z=-s*.2;A.horn.add(t)}}if(A.horn)A.horn.visible=a===6;A.emb.visible=a>=3;
  v.face.forEach(o=>o.visible=a<3);v.hair.visible=a<2;v.collar.visible=a>=1&&a<3;v.cape.visible=a>=1;v.cape.scale.set(a>=3?1.25:1,a>=3?1.3:1,1);
  v.capeM.color.copy(col(['#4f3a2a','#4f3a2a','#4f3a2a','#1d2a55','#e8f0f6','#2e3a1a','#3a0a04','#3a2a6a'][a]||'#4f3a2a'));v.capeM.map=a>=3?clothTex:furTex;v.capeM.needsUpdate=true;
  if(a===2){v.helmMat.color.copy(col('#9aa0a4'));v.helmMat.emissive=col('#000000')}
  vkPanssari(v,a)}
function updateGear(){
  V.axe.visible=P.tool==='axe';V.sword.visible=P.tool==='sword';V.hammer.visible=P.tool==='hammer';V.bow.visible=P.tool==='bow';$('cross').hidden=P.tool!=='bow';
  const at=tiers.axe;V.axeHead.scale.setScalar(at===1?.85:at===3?1.25:1);
  V.axeHead.material=at===7?M('#e8d8ff',{metalness:.6,roughness:.1,emissive:col('#8a4aff'),emissiveIntensity:1.6}):at===6?M('#2a1a14',{metalness:.85,roughness:.25,emissive:col('#ff4a00'),emissiveIntensity:1.3}):at===5?M('#8a9a4a',{metalness:.9,roughness:.25,emissive:col('#2a5a0a'),emissiveIntensity:.9}):at===1?M('#6d6a66',{map:rockTex,roughness:.9}):at===4?M('#e8f6ff',{metalness:.9,roughness:.15,emissive:col('#3a9aff'),emissiveIntensity:1}):at===3?M('#7fb0ff',{metalness:.9,roughness:.22,emissive:col('#1a4aa0'),emissiveIntensity:.9}):M('#a3aaae',{metalness:.9,roughness:.3});
  V.swordMat.color.copy(col(tiers.sword===7?'#e8d8ff':tiers.sword===6?'#3a2018':tiers.sword===5?'#9aaa5a':tiers.sword===4?'#e8f6ff':tiers.sword===3?'#7fb0ff':'#c3cace'));V.swordMat.emissive=col(tiers.sword===7?'#8a4aff':tiers.sword===6?'#ff4a00':tiers.sword===5?'#3a6a0a':tiers.sword===4?'#3a9aff':tiers.sword===3?'#1a4aa0':'#000000');V.swordMat.emissiveIntensity=.9;V.swordMat.metalness=.9;V.swordMat.roughness=.25;
  V.shield.visible=tiers.shield>0&&!torchOn;
  if(tiers.shield===1){V.shFace.color.copy(col('#ffffff'));V.shFace.map=plankTex;V.shFace.metalness=0}else if(tiers.shield===2){V.shFace.color.copy(col('#8e2b1f'));V.shFace.map=clothTex;V.shFace.metalness=0;V.shRim.color.copy(col('#9aa0a4'));V.shRim.metalness=.85}else if(tiers.shield===3){V.shFace.color.copy(col('#22305a'));V.shFace.map=clothTex;V.shFace.metalness=.6;V.shBoss.emissive=col('#2a7aff');V.shBoss.emissiveIntensity=1.2}else if(tiers.shield===4){V.shFace.color.copy(col('#dff0fa'));V.shFace.map=clothTex;V.shFace.metalness=.7;V.shRim.color.copy(col('#9fd8ff'));V.shBoss.emissive=col('#7fe6ff');V.shBoss.emissiveIntensity=1.6}else if(tiers.shield===7){V.shFace.color.copy(col('#d8d0e8'));V.shFace.map=rockTex;V.shFace.metalness=.5;V.shRim.color.copy(col('#c8a0ff'));V.shRim.metalness=.9;V.shBoss.emissive=col('#a06aff');V.shBoss.emissiveIntensity=2}
  else if(tiers.shield===6){V.shFace.color.copy(col('#2a1a14'));V.shFace.map=rockTex;V.shFace.metalness=.6;V.shRim.color.copy(col('#ff8a2a'));V.shRim.metalness=.9;V.shBoss.emissive=col('#ff4a00');V.shBoss.emissiveIntensity=1.8}
  else if(tiers.shield===5){V.shFace.color.copy(col('#4a5a2a'));V.shFace.map=barkTex;V.shFace.metalness=.4;V.shRim.color.copy(col('#c99a3a'));V.shRim.metalness=.9;V.shBoss.emissive=col('#6aff2a');V.shBoss.emissiveIntensity=1.4}
  V.shFace.needsUpdate=true;
  armorVis(V,tiers.armor);
  refreshTools()}
function refreshTools(){
  const sl=(id,on,ok,txt)=>{$(id).className='slot pn'+(on?' on':'')+(ok?'':' off');$(id+'t').textContent=txt};
  sl('s1',P.tool==='axe',tiers.axe>0,tiers.axe?TIERN[tiers.axe]+'kirves':'Ei kirvestä');
  sl('s2',P.tool==='sword',tiers.sword>0,tiers.sword?TIERN[tiers.sword]+'miekka':'Ei miekkaa');
  sl('s3',P.tool==='hammer',hasHammer,hasHammer?'Vasara':'Ei vasaraa');
  $('s4b').className='slot pn'+(P.tool==='bow'?' on':'')+(tiers.bow?'':' off');$('s4t').textContent=tiers.bow?`Jousi (${inv.nuoli+inv.huurrenuoli+inv.myrkkynuoli+inv.tulinuoli+inv.kidenuoli})`:'Ei jousta';
  $('buildbar').hidden=P.tool!=='hammer';PIECES.forEach((p,i)=>$('bp'+i).className='pn'+(i===sel?' on':'')+(has(p.c)?'':' ei'));
  if(ghost)ghost.visible=P.tool==='hammer';
  const ks=Object.keys(DOT).filter(k=>k==='puu'||k==='kivi'||inv[k]>0),rs=getComputedStyle($('res')),mx=Math.max(3,(parseInt(rs.getPropertyValue('--rivit'))||12)*(parseInt(rs.getPropertyValue('--sarakkeet'))||1)),yli=ks.length>mx?ks.length-mx+1:0;
  // Jos kaikki eivät mahdu: puu ja kivi aina, muista uusimmat (myöhempien maailmojen) tavarat; loput näkyvät Tab-valikossa
  const nk=yli?ks.slice(0,2).concat(ks.slice(2+yli)):ks;
  $('res').innerHTML=nk.map(k=>`<div class="pn"><i style="background:${DOT[k]}"></i>${LABEL[k]}<b>${inv[k]}</b></div>`).join('')+(yli?`<div class="pn muut">${yli} muuta tavaraa (Tab)</div>`:'');
}
addEventListener('resize',()=>{if(running)refreshTools()});   // resurssilistan rivimäärä riippuu ikkunan korkeudesta
function equip(t,silent){if(P.act)return;P.drawing=false;P.draw=0;
  if(t==='bow'&&!tiers.bow){if(!silent)toast('Valmista ensin jousi (Tab) — tarvitset jänteitä yeteiltä');return}
  if(t==='axe'&&!tiers.axe){if(!silent)toast('Valmista ensin kirves (Tab)');return}
  if(t==='sword'&&!tiers.sword){if(!silent)toast('Valmista ensin miekka (Tab)');return}
  if(t==='hammer'&&!hasHammer){if(!silent)toast('Valmista ensin vasara (Tab)');return}
  P.tool=(P.tool===t&&!silent)?'hands':t;if(P.tool==='hammer'&&ghostId!==PIECES[sel].id)setGhost(PIECES[sel].id);updateGear();snd(300,.06,'triangle',.05)}
function selPiece(i){sel=(i+PIECES.length)%PIECES.length;setGhost(PIECES[sel].id);refreshTools()}
function renderCraft(){
  $('chave').textContent='Sinulla: '+Object.keys(DOT).filter(k=>inv[k]>0&&k!=='avain').map(k=>`${LABEL[k]} ${inv[k]}`).join(' · ')||'Sinulla ei ole vielä mitään.';
  let last='',html='';RECIPES.forEach((r,i)=>{if(r.g!==last){html+=`<h3>${r.g}</h3>`;last=r.g}
    const done=!r.ok(),can=!done&&has(r.c);
    html+=`<div class="r ${done?'tehty':can?'voi':'ei'}"><div><b>${r.n}</b><p>${r.d}</p><div class="c">${Object.keys(r.c).map(k=>`<span class="${(inv[k]||0)>=r.c[k]?'ok':'no'}">${r.c[k]} ${NAMES[k]} (${inv[k]||0})</span>`).join('')}</div></div>${done?'<span class="done">Valmistettu</span>':`<button data-r="${i}" ${can?'':'disabled'}>Valmista</button>`}</div>`});
  $('clist').innerHTML=html}
function openCraft(){if(P.dead||overOpen)return;craftOpen=true;$('ctitle').textContent='Valmistus';renderCraft();$('craft').hidden=false;if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}}
function closeCraft(){craftOpen=false;keittoB=null;$('craft').hidden=true;lock()}
$('clist').addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(!b)return;const r=RECIPES[+b.dataset.r];if(!r||!r.ok()||!has(r.c))return;pay(r.c);r.f();updateGear();toast(r.n+' valmistettu!');tip('craft_'+r.n);aani('ui_valmistus')||(snd(660,.2,'triangle',.1),setTimeout(()=>snd(990,.3,'triangle',.1),150));dirty=true;renderCraft()});
$('cclose').onclick=closeCraft;

/* player actions */
function startAct(keysArr,dur,hitT,kind,target){P.act={keys:keysArr,dur,hitT,kind,target,t:0,hit:false}}
function findTarget(){
  const fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw);let best=null,bs=-1e9;
  const consider=(kind,o,x,z,reach)=>{const dx=x-P.x,dz=z-P.z,d=Math.hypot(dx,dz)||1;if(d>reach)return;const dot=(dx*fx+dz*fz)/d;if(dot<-.1)return;const s=dot*2-d*.6+(kind==='enemy'?3:0);if(s>bs){bs=s;best={kind,o,x,z,d}}};
  for(const e of enemies)if(!e.dead)consider('enemy',e,e.x,e.z,2.4+e.def.rad);
  if(P.tool==='axe'){for(const t of trees)if(t.alive&&!t.fall)consider('tree',t,t.x,t.z,2.6);for(const r of rocks)if(r.alive)consider('rock',r,r.x,r.z,1.9+r.r*(.55+.45*r.hp/r.max))}
  return best}
function primary(){if(P.dead||taPrimary()||P.act)return;
  if(P.tool==='hammer'){buildNow();return}
  if(P.tool==='bow')return;
  const cost=P.tool==='axe'?8:P.tool==='sword'?7:5;if(P.st<cost){toast('Olet liian väsynyt');return}
  const tg=findTarget();P.st-=cost;P.face=tg?Math.atan2(tg.x-P.x,tg.z-P.z):cam.yaw;
  if(P.tool==='hands')startAct(PUNCH,.5,.58,'punch',tg);
  else if(P.tool==='sword')startAct(SLASH,.62,.55,'slash',tg);
  else if(tg&&tg.kind==='rock')startAct(MINE,1.0,.58,'rock',tg);else startAct(CHOP,.95,.58,'chop',tg);
}
function weaponDmg(){return Math.round((P.tool==='axe'?AXED[tiers.axe]:P.tool==='sword'?SWORDD[tiers.sword]:1)*ruokaTeho('isku')*10)/10}
function doHit(a){
  const dmg=weaponDmg(),fx=Math.sin(P.ry),fz=Math.cos(P.ry),reach=P.tool==='sword'?2.9:P.tool==='axe'?2.6:1.8;let hit=0;
  for(const e of enemies){if(e.dead)continue;const dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz)||1;if(d<reach+(a.ympari?.4:0)+e.def.rad&&(a.ympari||(dx*fx+dz*fz)/d>(P.tool==='sword'?-.1:.2))&&Math.abs(e.y+(e.def.fly?e.yOff:0)-P.y)<2.5*(e.def.sc||1)){
    let k=a.kerroin?Math.max(1,Math.round(dmg*a.kerroin*10)/10):dmg;if(e.type==='boss2'&&!(tiers.sword>=3||tiers.axe>=3)){k=Math.max(1,Math.round(k*.35));if(!e.warned){e.warned=1;toast('Terä kimpoaa Varjojarlin luista. Tarvitset tähtiraudasta taotun aseen!')}}
    a.osui=e;hurtEnemy(e,k,dx/d,dz/d);hit++;if(P.tool!=='sword'&&!a.ympari)break}}
  if(hit){taOsuma(hit,a);return}
  const tg=a.target;if(!tg){aani('heilautus')||snd(220,.1,'triangle',.04,.5);return}
  if(P.tool!=='axe')return;
  if(tg.kind==='tree'){const t=tg.o;if(!t.alive||t.fall)return;t.hp-=Math.max(1,tiers.axe);const hx=P.x+(t.x-P.x)*.75,hz=P.z+(t.z-P.z)*.75;bits(hx,P.y+1.15,hz,t.type?'#ece6d6':'#c79a62',7);aani('kirves_puu',{x:t.x,z:t.z})||(thud(.3),snd(190,.1,'triangle',.12,.6));cam.shake=.07;
    t.shake=.35;if(t.hp<=0){t.fall=.001;t.fallDir=Math.atan2(t.x-P.x,t.z-P.z);t.fallMax=fallMaxOf(t);stats.felled++;sivuTapahtui('puu');if(mpRoom){wtRing.push(t.gi.toString(36)+':'+Math.round(t.fallDir*100));if(wtRing.length>45)wtRing.shift()}aani('puu_kaatuu',{x:t.x,z:t.z})||snd(70,.9,'sawtooth',.06,.6);setStump(t)}return}
  if(tg.kind==='rock'){const r=tg.o;if(!r.alive)return;
    const need=r.ore==='crys'?6:r.ore==='fire'?5:r.ore==='bog'?4:r.ore==='frost'?3:r.ore==='star'?2:1;if(r.ore&&tiers.axe<need){toast(r.ore==='crys'?'Kiderauta on liian kovaa. Tarvitset tulikirveen.':r.ore==='fire'?'Tulirauta on liian kuumaa. Tarvitset suokirveen.':r.ore==='bog'?'Suorauta on liian sitkeää. Tarvitset huurrekirveen.':r.ore==='frost'?'Huurrerauta on liian kovaa. Tarvitset tähtikirveen.':'Tähtirauta on liian kovaa. Tarvitset rautakirveen.');snd(900,.06,'square',.05,.5);bits(r.x,r.y+.5,r.z,'#58d8ff',4);return}
    const n=tiers.axe>=2?3:2;r.hp-=n===3?2:1;const dx=P.x-r.x,dz=P.z-r.z,d=Math.hypot(dx,dz)||1;
    const dt_=r.ore==='crys'?'kiderauta':r.ore==='fire'?'tulirauta':r.ore==='bog'?'suorauta':r.ore==='frost'?'huurrerauta':r.ore==='crystal'?'jaakristalli':r.ore?'tahtimalmi':'kivi';for(let k=0;k<(r.ore?1:n);k++)dropItem(dt_,r.x+dx/d*r.r*.7,r.y+r.s[1]*.6,r.z+dz/d*r.r*.7,rnd()*6,dx/d*2+(rnd()-.5)*2,4+rnd()*2,dz/d*2+(rnd()-.5)*2);
    bits(r.x+dx/d*r.r*.8,r.y+r.s[1]*.5,r.z+dz/d*r.r*.8,r.ore==='crys'?'#c8a0ff':r.ore==='fire'?'#ff7a2a':r.ore==='bog'?'#c0703a':r.ore==='frost'?'#dff4ff':r.ore==='crystal'?'#aef0ff':r.ore?'#58d8ff':'#a8a59c',9);aani('hakku_kivi',{x:r.x,z:r.z})||(snd(700,.07,'square',.06,.5),thud(.2));cam.shake=.08;
    if(r.hp<=0){r.alive=false;for(let k=0;k<(r.ore==='crystal'?1:r.ore?2:4);k++)dropItem(dt_,r.x,r.y+.4,r.z,rnd()*6,(rnd()-.5)*4,3+rnd()*2,(rnd()-.5)*4);bits(r.x,r.y+.5,r.z,'#8a877f',14,7);aani('kivi_hajoaa',{x:r.x,z:r.z})||thud(.4)}drawRock(r);if(mpRoom){const ri=rocks.indexOf(r).toString(36);wrRing=wrRing.filter(x=>x.split(':')[0]!==ri);wrRing.push(ri+':'+Math.max(0,r.hp));if(wrRing.length>40)wrRing.shift()}}
}
function fallMaxOf(t){const fx=Math.sin(t.fallDir),fz=Math.cos(t.fallDir),len=6.5*t.s;let th=2.1;for(let d=2.5;d<=len;d+=.75){let rise=H(t.x+fx*d,t.z+fz*d)-t.y+.1;for(const q of rocks){if(!q.alive||Math.abs(q.x-t.x-fx*d)>3||Math.abs(q.z-t.z-fz*d)>3)continue;const kk=.55+.45*q.hp/q.max;if(Math.hypot(q.x-t.x-fx*d,q.z-t.z-fz*d)<q.r*kk)rise=Math.max(rise,q.y+q.s[1]*.7*kk-t.y)}th=Math.min(th,Math.atan2(d,rise))}return Math.max(.5,th)}
function remoteFell(t,dir){if(!t||!t.alive||t.fall)return;t.remote=true;t.fall=.001;t.fallDir=dir;t.fallMax=fallMaxOf(t);setStump(t)}
function hurtEnemy(e,dmg,nx,nz){if(e.ghost){if(e.dead)return;e.flash=.15;const gb=BLEED[e.type];bits(e.x,e.y+(e.def.fly?e.yOff:1.1*(e.def.sc||1)),e.z,gb||'#e8e0c8',8);aani(AANI_LAJI[e.type]==='luu'?'luut_kalina':'miekka_osuma',{x:e.x,z:e.z})||(snd(140,.2,'sawtooth',.1,.5),thud(.25));cam.shake=.1;mpEv(['h',e.ghost.o,e.ghost.id,+(+dmg).toFixed(1),+(+nx||0).toFixed(2),+(+nz||0).toFixed(2)]);return}
  e.killer=NETK;e.hp-=dmg;e.prov=true;e.flash=.15;const kb=e.def.boss?.6:e.type==='btroll'?2:7;e.kx=nx*kb;e.kz=nz*kb;const bc=BLEED[e.type];bits(e.x,e.y+(e.def.fly?e.yOff:1.1*(e.def.sc||1)),e.z,bc||(['golem','boss3'].includes(e.type)?'#bfe6ff':'#e8e0c8'),bc?10:8);if(bc&&rnd()<.5)addDecal(e.x+(rnd()-.5)*.8,e.z+(rnd()-.5)*.8,.35+rnd()*.35,bc,false);aani(AANI_LAJI[e.type]==='luu'?'luut_kalina':'miekka_osuma',{x:e.x,z:e.z})||(snd(140,.2,'sawtooth',.1,.5),thud(.25));cam.shake=.1;
  if(!e.def.boss&&e.act&&e.act.t<.45&&e.type!=='btroll')e.act=null;
  if(e.def.boss&&!e.enraged&&e.hp<e.max*.5){e.enraged=true;toast(e.def.n+' raivostuu!');roar(true);startEAct(e,'roar',1.1)}
  if(e.hp<=0){e.dead=true;e.horju=0;e.m.g.rotation.z=0;e.deadT=0;e.act=null;e.dnx=nx;e.dnz=nz;stats.kills++;sivuTapahtui('tappo',e.type);startDeath(e,nx,nz);tip('kill_'+(e.type==='dskel'?'skel':e.type));
    if(e.type==='boss1'){bossDead=true;roar(true);toast('Vuoripeikko kaatui! Se pudotti rautaa ja avaimen.')}
    if(e.type==='boss3'){boss3Dead=true;roar(true);setTimeout(()=>overlay('Jäälohikäärme kukistettu!','Jäätornin lähelle aukesi vihreä portaali. Sen takana odottaa Usvasuo – vielä vaarallisempi maailma.','Jatka',()=>{closeOver();lock()}),2500)}
    if(e.type==='boss7'){boss7Dead=true;gameWon=true;roar(true);[0,400,800,1200].forEach((d,i)=>setTimeout(()=>snd(392*[1,1.25,1.5,2][i],.8,'sine',.12),2200+d));setTimeout(()=>overlay('Pohjolan polku on läpäisty!','Kuilun Kita on kaatunut, ja valo palaa Pohjolaan. Kuljit koko polun saarelta pimeyden ytimeen. Kiitos, että pelasit!','Jatka seikkailua',()=>{closeOver();lock()}),3000)}
    if(e.type==='boss6'){boss6Dead=true;roar(true);setTimeout(()=>overlay('Kristallikolossi kukistettu!','Kristallilaakso on vapaa. Kristallikehän lähelle aukesi musta portaali. Sen takana on Kuilu – pimein paikka, jonka olet koskaan nähnyt.','Jatka',()=>{closeOver();lock()}),2500)}
    if(e.def.zone==='crys')stats.k5=(stats.k5||0)+1;if(e.def.zone==='void')stats.k6=(stats.k6||0)+1;
    if(e.type==='boss5'){boss5Dead=true;roar(true);setTimeout(()=>overlay('Tulilintu kukistettu!','Tuhkamaa on vapaa. Pesän lähelle aukesi violetti portaali. Sen takana odottaa Kristallilaakso.','Jatka',()=>{closeOver();lock()}),2500)}
    if(e.def.zone==='ash')stats.k4=(stats.k4||0)+1;
    if(e.type==='boss4'){boss4Dead=true;roar(true);setTimeout(()=>overlay('Suon Vanhus kukistettu!','Usvasuo on vapaa. Kellotornin lähelle aukesi punainen portaali. Sen takana odottaa Tuhkamaa – tulen ja tuhkan maailma.','Jatka',()=>{closeOver();lock()}),2500)}
    if(e.def.zone==='bog')stats.k3=(stats.k3||0)+1;
    if(e.type==='slime')for(let k=0;k<2;k++)spawnEnemy('slimes',{x:e.x+(k?1:-1)*.9,z:e.z+(rnd()-.5)});
    if(e.type==='boss2'){boss2Dead=true;roar(true);setTimeout(()=>overlay('Varjojarl kukistettu!','Alttarin viereen aukesi hehkuva teleportaali. Sen takana odottaa kokonaan uusi maailma: Huurremaa.','Jatka',()=>{closeOver();lock()}),2500)}
    const loot=[];for(const[t,a,b,p]of e.def.drops)if(rnd()<p&&!(t==='avain'&&(gateOpen||inv.avain))){const n=a+Math.floor(rnd()*(b-a+1));loot.push([t,n]);if(!e.killer||e.def.boss)for(let k=0;k<n;k++)dropItem(t,e.x+(rnd()-.5),e.y+1,e.z+(rnd()-.5),rnd()*6,(rnd()-.5)*4,4+rnd()*3,(rnd()-.5)*4)}
    if(e.killer)mpEv(['l',e.killer,loot,+e.x.toFixed(1),+e.z.toFixed(1),e.def.zone,e.type])
    dirty=true}}
function hurtPlayer(d,src){if(HIT_TO){if(!HIT_TO.dead)mpEv(['d',HIT_TO.peer,+(+d).toFixed(1),src?+src.x.toFixed(1):+HIT_TO.x.toFixed(1),src?+src.z.toFixed(1):+HIT_TO.z.toFixed(1)]);return}if(P.dead||taTorju(d,src))return;
  let dmg=d*(1-ARMOR[tiers.armor])*(DIFF==='easy'?.6:DIFF==='hard'?1.4:1)*ruokaTeho('suoja');
  if(P.block&&src){const dx=src.x-P.x,dz=src.z-P.z,dl=Math.hypot(dx,dz)||1;if((dx*Math.sin(P.ry)+dz*Math.cos(P.ry))/dl>.2){dmg*=1-BLOCK[tiers.shield];P.st-=d*.7;aani('kilpi_torjunta')||(snd(1200,.12,'square',.07,.6),thud(.2,2000));bits(P.x+Math.sin(P.ry)*.5,P.y+1.3,P.z+Math.cos(P.ry)*.5,'#ffd27a',6,4);if(P.st<=0){P.st=0;P.guardBreak=1.5;toast('Torjunta murtui!')}}}
  if(!P.block)TA.osumat=0;P.hp-=dmg;vkOsuma(V);cam.shake=Math.max(cam.shake,.25);$('hurt').style.opacity=1;setTimeout(()=>$('hurt').style.opacity=0,220);aani('pelaaja_kipu')||snd(90,.3,'sawtooth',.12,.6);
  if(P.hp<=0){P.hp=0;P.dead=true;P.deadT=0;P.act=null;P.ateria=null;aani('pelaaja_kuolee');overlay('Kaaduit taistelussa','Heräät hetken päästä '+(respawnBed?'sängystäsi.':fires.length?'nuotiosi luota.':'paikasta, josta aloitit.')+' Tavarasi säilyvät.','Herää nyt',revive)}}
function revive(){closeOver();P.dead=false;P.hp=70;P.st=100;const wd=x=>x>27000?6:x>21000?5:x>15000?4:x>9000?3:x>3000?2:1,w=wd(P.x),rf=fires.filter(f=>wd(f.x)===w).pop(),rp=respawnBed||(rf?{x:rf.x,z:rf.z}:w===6?{x:W6TULO.x-1.5,z:W6TULO.z-1.5}:w===5?W5SP:w===4?W4SP:w===3?W3SP:w===2?W2SP:SP);P.x=rp.x+1.5;P.z=rp.z+1.5;P.y=groundAt(P.x,P.z,99);P.vy=0;V.g.rotation.x=0;
  for(const e of enemies)if(!e.def.boss&&!e.guard&&Math.hypot(e.x-P.x,e.z-P.z)<40){scene.remove(e.m.g);e.gone=true}enemies=enemies.filter(e=>!e.gone);
  // Kuilussa herää aivan alttarin vieressä: pomo perääntyy pimeään, jotta ehtii nousta ja parantaa itsensä
  if(boss7&&!boss7.dead&&Math.hypot(boss7.x-P.x,boss7.z-P.z)<30){const p=landNear(P.x,P.z,32,42,'void');if(p){boss7.x=p.x;boss7.z=p.z;boss7.act=null;boss7.yOff=0;boss7.cd=3}}
  if(running)lock()}
function interact(){
  for(const g of GUARDS)if(Math.hypot(g.x-P.x,g.z-P.z)<4.5){if(g.broken){toast('Tämä vartijakristalli on jo murrettu');return}if(boss6Dead){toast('Kristallikolossi on jo kukistettu.');return}if(tiers.axe<6&&tiers.sword<6){toast('Tarvitset tuliaseen murtaaksesi vartijakristallin');return}
    g.hp--;bits(g.x,H(g.x,g.z)+2.5,g.z,'#d8b8ff',14,5);snd(900,.25,'triangle',.1,.4);cam.shake=.2;startAct(SLASH,.6,.5,'slash',null);if(g.hp<=0){g.broken=true;snd(300,.8,'sawtooth',.12,.3);const n=GUARDS.filter(q=>q.broken).length;toast(`Vartijakristalli murtui (${n}/3)`);if(n===3)setTimeout(spawnBoss6,2000)}dirty=true;return}
  if(W6(P.x)&&alttariLahella()){if(kuiluHeraa||kuiluKiinni){toast('Kuilun Kita on jo hereillä!');return}if(boss7Dead){toast('Pimeys on poissa. Olet läpäissyt Pohjolan polun.');return}if(!hasLight){toast('Alttari vaatii Valon sydämen. Valmista se neljästä pomon sydämestä (Tab).');return}
    hasLight=false;kuiluHeraa=true;voidCore.visible=true;refreshTools();toast('Asetat Valon sydämen alttarille… pimeys repeää!');[0,700,1400].forEach(d=>setTimeout(()=>{snd(60,1,'sawtooth',.12,.4);cam.shake=.5},d));setTimeout(()=>{voidCore.visible=false;spawnBoss7();kuiluHeraa=false},3200);return}
  for(const b of built)if(b.id==='furnace'&&Math.hypot(b.x-P.x,b.z-P.z)<2.6){openFurn(b);return}
  for(const b of built)if(b.id==='chest'&&Math.hypot(b.x-P.x,b.z-P.z)<2.2){openStore(b);return}
  for(const c of CHESTS)if(Math.hypot(c.x-P.x,c.z-P.z)<2.2){openRuinChest(c);return}
  if(Math.hypot(NEST.x-P.x,NEST.z-P.z)<6){if(boss5&&!boss5.dead){toast('Tulilintu on jo hereillä!');return}if(boss5Dead){toast('Pesä on hiljaa. Tulilintu on kukistettu.');return}if(inv.tulikristalli<3){toast(`Pesä vaatii 3 tulikristallia (sinulla ${inv.tulikristalli})`);return}if(tod>=.45){toast('Tulilintu herää vain päivällä, kun aurinko paistaa.');return}
    inv.tulikristalli-=3;refreshTools();toast('Muna halkeaa…');[0,600,1200].forEach(d=>setTimeout(()=>{snd(140,.8,'sawtooth',.08,.5);bits(NEST.x,H(NEST.x,NEST.z)+1.5,NEST.z,'#ffb040',12,5)},d));setTimeout(spawnBoss5,3000);return}
  if(Math.hypot(BELL.x-P.x,BELL.z-P.z)<4){if(boss4&&!boss4.dead){toast('Suon Vanhus on jo hereillä!');return}if(boss4Dead){toast('Kello on vaiennut. Suon Vanhus on kukistettu.');return}if(!hasClapper){toast('Kellosta puuttuu kieli. Valmista kellon kieli (Tab).');return}if(tod<.45){toast('Kello kaikuu suolla vain illalla ja yöllä.');return}
    bellSwing=3;[0,900,1800].forEach(d=>setTimeout(()=>{snd(98,2.2,'sine',.2,.98);snd(196,1.6,'triangle',.08,.99)},d));toast('Kumea kello kaikuu suon yli…');setTimeout(spawnBoss4,4500);return}
  for(const b of built)if(b.id==='bed'&&Math.hypot(b.x-P.x,b.z-P.z)<2.2){sleep(b);return}
  if(keittoE())return;
  for(const o of OBS)if(Math.hypot(o.x-P.x,o.z-P.z)<4.5){if(o.active){toast('Tämä huurrekivi on jo herätetty');return}if(inv.jaakristalli>=2){inv.jaakristalli-=2;o.active=true;o.beam.material.opacity=.55;o.L.intensity=4;snd(523,.5,'sine',.12);setTimeout(()=>snd(784,.7,'sine',.1),200);const n=OBS.filter(q=>q.active).length;toast(`Huurrekivi herätetty (${n}/3)`);if(n===3){towerOpen=true;toast('Jäätornin muuri sortuu! Jäälohikäärme odottaa tornissa.');roar(true)}dirty=true;refreshTools()}else toast(`Huurrekivi vaatii 2 jääkristallia (sinulla ${inv.jaakristalli})`);return}
  if(Math.hypot(ALT1.x-P.x,ALT1.z-P.z)<5){if(boss&&!boss.dead){toast('Vuoripeikko on jo hereillä!');return}if(inv.susipaa>=2){inv.susipaa-=2;bits(ALT1.x,H(ALT1.x,ALT1.z)+1.2,ALT1.z,'#ff5a3a',16,4);toast('Uhrasit kaksi suden päätä…');setTimeout(spawnBoss1,2500);refreshTools()}else toast(`Uhrialttari vaatii 2 suden päätä (sinulla ${inv.susipaa})`);return}
  if(Math.hypot(ALT.x-P.x,ALT.z-P.z)<5){if(boss2&&!boss2.dead){toast('Varjojarl on jo hereillä!');return}if(boss2Dead){toast('Alttari on hiljaa. Varjojarl on kukistettu.');return}if(inv.zombinpaa>=3&&inv.kultamiekka>=1){inv.zombinpaa-=3;inv.kultamiekka-=1;bits(ALT.x,H(ALT.x,ALT.z)+2,ALT.z,'#f0c040',16,4);toast('Uhrasit kolme zombin päätä ja kultaisen miekan…');setTimeout(spawnBoss2,2500);refreshTools()}else toast(`Alttari vaatii 3 zombin päätä (${inv.zombinpaa}) ja kultaisen miekan (${inv.kultamiekka})`);return}
  if(Math.hypot(GATE.x-P.x,GATE.z-P.z)<5&&!gateOpen){if(inv.avain){gateOpen=true;inv.avain=0;toast('Portti aukeaa… Musta metsä odottaa.');roar(false);thud(.5,300);dirty=true;updateGear()}else toast('Portti on lukittu. Tarvitset Mustan metsän avaimen.');return}
  for(const r of runes){if(!r.read&&Math.hypot(r.x-P.x,r.z-P.z)<3.2){readRune(r,true);return}}
  for(let i=0;i<bushes.length;i++){const b=bushes[i];if(b.has&&Math.hypot(b.x-P.x,b.z-P.z)<2.3){b.has=false;b.t=150;inv.marja+=3;sivuTapahtui('marja',3);showBerries(i,false);toast('+3 marjaa');aani('keraa')||snd(700,.08,'sine',.1);dirty=true;refreshTools();return}}
}
function readRune(r,fx){r.read=true;runesRead++;r.light.intensity=0;r.glow.material.opacity=.25;if(fx){showLore(r.k);snd(392,.4,'sine',.15);setTimeout(()=>snd(587,.6,'sine',.12),180);dirty=true}}
function buildNow(){
  if(!place)return;const pc=PIECES[sel];
  if(!has(pc.c)){toast(`${pc.n} vaatii ${costTxt(pc.c)}`);return}
  if(!place.ok){toast('Tähän ei voi rakentaa');return}
  pay(pc.c);const b=addPiece(place.id,place.x,place.z,place.base,place.L,place.rot);mpBuild(b,1);tip('build_'+place.id);
  startAct(TAP,.5,.55,'tap',null);P.face=Math.atan2(place.x-P.x,place.z-P.z);
  setTimeout(()=>{aani('vasara')||(thud(.3),snd(420,.06,'square',.05,.7));bits(b.x,b.y+.3,b.z,'#c49a68',6)},260);dirty=true;refreshTools()}
const ray=new T.Raycaster();
function demolish(){if(P.tool!=='hammer'||P.dead)return;ray.setFromCamera({x:0,y:0},camera);ray.far=18;const hits=ray.intersectObject(builtRoot,true);
  for(const h of hits){let o=h.object;while(o&&!o.userData.piece)o=o.parent;if(o){const b=o.userData.piece;const pc=PIECES.find(p=>p.id===b.id);if(b.id==='furnace'){const fk=bKey(b),fd=FURN[fk];if(fd){inv.tahtimalmi+=fd.ore|0;inv.puu+=fd.fuel|0;inv.tahtirauta+=fd.out|0;delete FURN[fk]}}if(b.id==='chest'){const ck=bKey(b),cc=storeData[ck];if(cc){for(const k in cc)inv[k]=(inv[k]||0)+cc[k];delete storeData[ck]}}mpBuild(b,0);removePiece(b);refund(pc.c);toast(`Purettu: ${pc.n}`);aani('puu_maahan',{v:.6,r:1.2})||thud(.3);bits(b.x,b.y+.5,b.z,'#9a7a58',8);dirty=true;refreshTools();return}}
  toast('Tähtää rakennusosaan purkaaksesi sen')}
