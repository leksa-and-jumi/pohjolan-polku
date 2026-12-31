/* multiplayer: friends in the same named room see each other */
let mpRoom=null,mpCode='',mpSendT=0,chatOpen=false,myMsg=null;const remotes=new Map();
const ACTK={chop:CHOP,rock:MINE,slash:SLASH,punch:PUNCH,tap:TAP,isku2:SLASH,isku3:SLASH,pyorahdys:SLASH,lopetus:SLASH,lopetus2:SLASH,potku:PUNCH,vaisto:TA_LEPO,vastaisku:TA_LEPO};
try{$('mpname').value=localStorage.getItem('pp-name')||''}catch(e){}
function nearRemote(e){let best=null,bd=P.dead?1e9:Math.hypot(P.x-e.x,P.z-e.z);for(const rm of remotes.values()){if(rm.dead||!rm.peer)continue;const d=Math.hypot(rm.x-e.x,rm.z-e.z);if(d<bd){bd=d;best=rm}}return best}
const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100;
function bKey(b){return [b.id,Math.round(b.x*10),Math.round(b.z*10),Math.round(b.base*10),b.L|0,b.rot|0].join(',')}
function mpBuild(b,add){if(!mpRoom||!b)return;const k=bKey(b),t=Date.now();buildAct.set(k,t);wbRing=wbRing.filter(x=>x[0]!==k);wbRing.push([k,t,add]);if(wbRing.length>12)wbRing.shift()}
function mpSend(base){const en=[];for(const e of enemies){if(e.ghost||e.gone)continue;if(e.dead&&e.deadT>3)continue;const d=Math.hypot(e.x-P.x,e.z-P.z);if(d>120)continue;
    en.push([d,[e.nid,e.type,r1(e.x),r1(e.z),r2(e.ry+(e.spin||0)),r1(e.yOff||0),e.act?e.act.name:'',e.act?r2(Math.min(1,e.act.t)):0,e.dead?1:0,r2(e.dnx||0),r2(e.dnz||0)]])}
  en.sort((a,b)=>a[0]-b[0]);const o=Object.assign(base,{en:en.slice(0,16).map(x=>x[1]),ev:evRing,wt:wtRing.join(','),wr:wrRing.join(','),wb:wbRing});
  let js=JSON.stringify(o);while(js.length>3800&&o.en.length){o.en.pop();js=JSON.stringify(o)}while(js.length>3800&&o.wt){o.wt=o.wt.split(',').slice(5).join(',');js=JSON.stringify(o)}
  mpRoom.presence(o).catch(()=>{})}
function mpApply(p,q,seenG){const peer=p.peer;let L=peerLists.get(peer);if(!L){L={wt:'',wr:'',wb:null,ev:-1};peerLists.set(peer,L)}
  // world: trees
  if(typeof q.wt==='string'&&q.wt!==L.wt){L.wt=q.wt;for(const it of q.wt.split(',')){if(!it)continue;const[a,b]=it.split(':');const t=trees[parseInt(a,36)];if(t)remoteFell(t,(+b||0)/100)}}
  if(typeof q.wr==='string'&&q.wr!==L.wr){L.wr=q.wr;for(const it of q.wr.split(',')){if(!it)continue;const[a,b]=it.split(':');const r=rocks[parseInt(a,36)],hp=+b;if(!r||!r.alive||!isFinite(hp)||hp>=r.hp)continue;r.hp=hp;if(hp<=0){r.alive=false;bits(r.x,r.y+.5,r.z,'#8a877f',14,7);aani('kivi_hajoaa',{x:r.x,z:r.z})||thud(.3)}drawRock(r)}}
  if(Array.isArray(q.wb)&&q.wb!==L.wb){L.wb=q.wb;for(const it of q.wb){if(!Array.isArray(it))continue;const[k,t,add]=it;if(typeof k!=='string'||!(+t>(buildAct.get(k)||0)))continue;buildAct.set(k,+t);
      const ex=built.find(b=>bKey(b)===k);const f=k.split(',');if(add){if(!ex&&PIECES.some(pc=>pc.id===f[0])){addPiece(f[0],+f[1]/10,+f[2]/10,+f[3]/10,+f[4]|0,+f[5]|0);dirty=true}}else if(ex){removePiece(ex);dirty=true}}}
  // events addressed to me
  if(Array.isArray(q.ev)){if(L.ev<0){L.ev=q.ev.reduce((m,x)=>Math.max(m,+x[0]||0),0)}else for(const x of q.ev){if(!Array.isArray(x)||!(+x[0]>L.ev))continue;L.ev=+x[0];if(x[2]!==myPeer)continue;
      if(x[1]==='h'){const e=enemies.find(o=>!o.ghost&&!o.dead&&o.nid===x[3]);if(e){NETK=peer;try{hurtEnemy(e,Math.min(60,+x[4]||0),+x[5]||0,+x[6]||0)}finally{NETK=null}}}
      else if(x[1]==='d'){if(!P.dead)hurtPlayer(Math.min(80,+x[3]||0),{x:+x[4]||P.x,z:+x[5]||P.z})}
      else if(x[1]==='l'){const lx=+x[4],lz=+x[5];if(isFinite(lx)&&isFinite(lz)&&Math.hypot(lx-P.x,lz-P.z)<200){if(Array.isArray(x[3]))for(const[t,n]of x[3]){if(!DOT[t]&&!NAMES[t])continue;for(let k=0;k<Math.min(12,n|0);k++)dropItem(t,lx+(rnd()-.5),groundAt(lx,lz,99)+1,lz+(rnd()-.5),rnd()*6,(rnd()-.5)*4,4+rnd()*3,(rnd()-.5)*4)}
        if(x[6]==='bog'||x[6]===1)stats.k3=(stats.k3||0)+1;if(x[6]==='ash')stats.k4=(stats.k4||0)+1;if(x[6]==='crys')stats.k5=(stats.k5||0)+1;if(x[6]==='void')stats.k6=(stats.k6||0)+1;stats.kills++;if(typeof x[7]==='string')sivuTapahtui('tappo',x[7]);if(typeof x[7]==='string')tip('kill_'+(x[7]==='dskel'?'skel':x[7]));dirty=true}}}}
  // enemies owned by this peer
  if(Array.isArray(q.en))for(const a of q.en){if(!Array.isArray(a))continue;const[id,ty,x,z,ry,yo,an,at,dd,dnx,dnz]=a;if(!ET[ty]||!isFinite(x)||!isFinite(z))continue;
    const key=peer+'/'+id;let g=ghosts.get(key);
    if(!g){if(dd||Math.hypot(x-P.x,z-P.z)>160)continue;g=spawnEnemy(ty,{x,z});if(!g)continue;g.ghost={o:peer,id,q:null};g.ry=+ry||0;g.prov=true;ghosts.set(key,g)}
    g.seen=true;g.ghost.q={x,z,ry:+ry||0,yo:+yo||0,an:typeof an==='string'&&an.length<20?an:'',at:clamp(+at||0)};
    if(dd&&!g.dead){g.dead=true;g.deadT=0;g.act=null;startDeath(g,+dnx||0,+dnz||1)}}}
function tagSprite(txt,bubble){const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');g.font=(bubble?'500 34px':'bold 36px')+' Alegreya Sans, sans-serif';g.textAlign='center';
  const w=Math.min(500,g.measureText(txt).width+32);g.fillStyle=bubble?'rgba(241,232,212,.94)':'rgba(10,8,6,.6)';g.fillRect(256-w/2,14,w,64);g.fillStyle=bubble?'#1d140b':'#f1e8d4';g.fillText(txt,256,58);
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const sp=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));sp.scale.set(3.2,.6,1);sp.renderOrder=20;return sp}
function gearOn(v,gs){v.axe.visible=gs.tool==='axe';v.sword.visible=gs.tool==='sword';v.hammer.visible=gs.tool==='hammer';v.bow.visible=gs.tool==='bow';v.shield.visible=gs.sh>0;
  // aseiden tasot GLB-malleille (src/aseet.js). Vanha asiakas ei lähetä ax/sw: 0 = koodilla piirretty ase kuten ennen.
  v.aseTaso={axe:Math.max(0,gs.ax|0),sword:Math.max(0,gs.sw|0),shield:Math.max(0,gs.sh|0)};
  armorVis(v,Math.min(5,Math.max(0,gs.arm|0)))}
function mpStatus(){if(!mpRoom){$('mpinfo').hidden=true;return}const n=mpRoom.peers().filter(p=>p.kind==='viewer').length;$('mpinfo').hidden=false;$('mpinfo').innerHTML='';const b=document.createElement('b');b.textContent='Peli '+mpCode;$('mpinfo').append(b,document.createTextNode(` · ${n} pelaaja${n===1?'':'a'} · Enter: viesti`))}
async function startMP(code){$('mpmsg').textContent='Yhdistetään…';
  const nm=($('mpname').value||'').trim().slice(0,16)||'Viikinki';try{localStorage.setItem('pp-name',nm)}catch(e){}
  let base=null;try{base=window.claude&&typeof window.claude.use==='function'?await window.claude.use('room'):await avoinHuone()}catch(e){base=null}
  if(!base){toast('Moninpeli ei ole käytettävissä tässä näkymässä. Pelaat yksin.');return}
  try{mpRoom=await base.join('pp-'+code.toLowerCase());mpCode=code;
    mpRoom.onPeers(ch=>{for(const p of ch.joined)if(!p.sameTab&&p.kind==='viewer')toast('Pelaaja liittyi peliin');for(const p of ch.left){for(const[k,g]of ghosts)if(g.ghost.o===p.peer){if(!g.dead){scene.remove(g.m.g);g.gone=true}ghosts.delete(k)}peerLists.delete(p.peer);const rm=remotes.get(p.peer);if(rm){scene.remove(rm.v.g);remotes.delete(p.peer);toast((rm.name||'Pelaaja')+' lähti')}}mpStatus()},()=>{mpRoom=null;mpStatus();toast('Yhteys moninpeliin katkesi')});
    mpStatus();toast('Moninpeli '+code+' – kerro koodi kavereille!');}catch(e){mpRoom=null;toast('Moninpeliin ei voitu liittyä. Pelaat yksin.')}}
function openChat(){chatOpen=true;const ci=$('chat');ci.hidden=false;ci.value='';if(document.pointerLockElement)try{document.exitPointerLock()}catch(e){}setTimeout(()=>ci.focus(),0)}
$('chat').addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Enter'){const t=$('chat').value.trim().slice(0,80);if(t&&mpRoom){myMsg={t,at:Date.now()};mpRoom.presence({msg:myMsg}).catch(()=>{});toast('Sinä: '+t)}closeChat()}else if(e.code==='Escape')closeChat()});
function closeChat(){chatOpen=false;$('chat').hidden=true;$('chat').blur();lock()}
function updMP(dt){if(!mpRoom)return;for(const[k,g]of ghosts){if(g.gone){ghosts.delete(k);continue}if(g.seen===false&&!g.dead){scene.remove(g.m.g);g.gone=true;ghosts.delete(k)}g.seen=false}
  mpSendT-=dt;if(mpSendT<=0){mpSendT=AVOIN_VERSIO?1/10:1/15;const a=P.act;
    mpSend({n:($('mpname').value||'Viikinki').slice(0,16),x:+P.x.toFixed(2),y:+P.y.toFixed(2),z:+P.z.toFixed(2),ry:+P.ry.toFixed(2),sp:+(P.lastSp||0).toFixed(1),g:P.ground?1:0,
      ak:a?a.kind:'',at:a?+a.t.toFixed(2):0,blk:P.block?1:0,drw:P.drawing?1:0,dead:P.dead?1:0,tool:P.tool,arm:tiers.armor,sh:tiers.shield,ax:tiers.axe,sw:tiers.sword})}
  if(!myPeer){const me=mpRoom.peers().find(p=>p.sameTab);if(me)myPeer=me.peer}
  const seenG=new Set();
  for(const p of mpRoom.peers()){if(p.sameTab||p.kind!=='viewer')continue;const q=p.presence||{};try{mpApply(p,q,seenG)}catch(err){}if(typeof q.x!=='number'||!isFinite(q.x)||!isFinite(q.z))continue;
    let rm=remotes.get(p.peer);if(!rm){const v=makeViking();scene.add(v.g);rm={v,cur:pose(REST),tg:pose(REST),ph:0,x:q.x,y:+q.y||0,z:q.z,ry:+q.ry||0,name:'',gk:'',msgAt:0,tag:null,bub:null};remotes.set(p.peer,rm);v.g.position.set(q.x,rm.y,q.z)}
    const nm=String(q.n||'Viikinki').slice(0,16);if(nm!==rm.name){rm.name=nm;if(rm.tag)rm.v.g.remove(rm.tag);rm.tag=tagSprite(nm,false);rm.tag.position.y=2.3;rm.v.g.add(rm.tag)}
    const gk=[q.tool,q.arm,q.sh,q.ax,q.sw].join('|');if(gk!==rm.gk){rm.gk=gk;gearOn(rm.v,{tool:String(q.tool),arm:+q.arm||0,sh:+q.sh||0,ax:+q.ax||0,sw:+q.sw||0})}
    const m=q.msg;if(m&&typeof m.t==='string'&&+m.at!==rm.msgAt){rm.msgAt=+m.at;if(rm.bub)rm.v.g.remove(rm.bub);rm.bub=tagSprite(m.t.slice(0,80),true);rm.bub.position.y=2.85;rm.v.g.add(rm.bub);rm.bubT=7;toast(rm.name+': '+m.t.slice(0,80))}
    if(rm.bub){rm.bubT-=dt;if(rm.bubT<=0){rm.v.g.remove(rm.bub);rm.bub=null}}
    rm.dead=!!q.dead;rm.peer=p.peer;if(Math.hypot(q.x-rm.x,q.z-rm.z)>.03)rm.liike=Math.atan2(q.x-rm.x,q.z-rm.z);const k=1-Math.pow(.002,dt);rm.x=lerp(rm.x,q.x,k);rm.y=lerp(rm.y,+q.y||0,k);rm.z=lerp(rm.z,q.z,k);rm.ry=lerpAng(rm.ry,+q.ry||0,k);
    const sp=+q.sp||0;rm.ph+=sp*dt*2;walkPose(rm.tg,REST,rm.ph,sp>0?(sp>6?1:.75):0,sp>6,t0,!!q.g);
    if(q.blk)Object.assign(rm.tg,BLOCKP);if(q.drw)Object.assign(rm.tg,BOWP);
    const ks=ACTK[q.ak];if(ks){const ap=sampleKeys(ks,clamp(+q.at||0),{});for(const kk of PK)if(!(sp>0&&(kk[0]==='t'||kk[0]==='k'||kk==='drop'||kk==='hipY')))rm.tg[kk]=ap[kk];mixP(rm.cur,rm.tg,1,rm.cur)}else mixP(rm.cur,rm.tg,1-Math.pow(.0005,dt),rm.cur);
    applyPoseTo(rm.v,rm.cur);
    // GLB-viikinki: animaatio verkosta tulevan tilan mukaan (vain visuaalinen). Pystynopeus arvioidaan korkeuden muutoksesta.
    const vy=(rm.y-(rm.py??rm.y))/Math.max(dt,1e-3);rm.py=rm.y;rm.drw=q.drw?Math.min(1,(rm.drw||0)+dt/.8):0;
    rm.v.g.position.set(rm.x,rm.y,rm.z);rm.v.g.rotation.set(q.dead&&!vkKuolemaKlippi(rm.v)?-1.4:0,rm.ry,0);   // ennen vkAnimoita (jousiluut)
    vkAnimoi(rm.v,{sp,ground:!!q.g,vy,ak:ks?q.ak:'',at:+q.at||0,blk:!!q.blk,drw:!!q.drw,draw:rm.drw,dead:!!q.dead,suunta:sp>0&&rm.liike!==undefined?rm.liike-rm.ry:undefined},dt)}
  mpStatus()}
const mpGo=code=>{if(started)return;const w={id:'w'+Date.now().toString(36)+Math.floor(Math.random()*1e4),name:(window.PPI?PPI.t('Moninpelimaailma'):'Moninpelimaailma')+' '+code,diff:'normal',t:Date.now()};try{localStorage.removeItem('pp-w-'+w.id)}catch(e){}worlds.push(w);saveW();play(w);startMP(code)};
$('mpnew').onclick=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<5;i++)c+=A[Math.floor(Math.random()*A.length)];mpGo(c)};
$('mpjoin').onclick=()=>{const c=($('mpcode').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);if(c.length<3){$('mpmsg').textContent='Kirjoita kaverisi antama koodi.';return}mpGo(c)};
function begin(){if(!ac)try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}aaniAlusta();   // valikko.js voi luoda kontekstin jo valikossa (musiikki)
  running=true;updateGear();gcx=1e9;lock();
  // Valikko häivytetään mustan kautta (valikko.js); taustavideo pysähtyy ja vapautetaan
  const vaihda=()=>{$('menu').hidden=true;$('hud').hidden=false};if(window.valikkoPeliin)valikkoPeliin(vaihda);else vaihda();
  if(!tiers.axe){tip('start');setTimeout(()=>toast('Pidä hiirtä painettuna ja vedä, jos kamera ei käänny'),3600)}}
