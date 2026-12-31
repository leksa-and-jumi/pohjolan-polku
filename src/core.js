const $=id=>document.getElementById(id);
if(!window.THREE){$('wlist').textContent='Lataus epäonnistui';$('loadmsg').textContent='Pelin 3D-kirjasto ei latautunut. Lataa sivu uudelleen.';if(window.valikkoVirhe)valikkoVirhe()}

const T=THREE,PI=Math.PI,TAU=PI*2;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const angD=(a,b)=>((a-b+3*PI)%TAU+TAU)%TAU-PI;
const lerpAng=(a,b,t)=>a+angD(b,a)*t;
let seed=20261213;
const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hash=(i,j)=>{let n=(Math.imul(i|0,374761393)+Math.imul(j|0,668265263))|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
const vn=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz),a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const fbm=(x,z,o=5)=>{let s=0,a=.5,f=1;for(let k=0;k<o;k++){s+=a*vn(x*f,z*f);f*=2.03;a*=.5}return s};
const tvn=(x,y,P)=>{const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),m=k=>((k%P)+P)%P,a=hash(m(i),m(j)),b=hash(m(i+1),m(j)),c=hash(m(i),m(j+1)),d=hash(m(i+1),m(j+1));return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const tfbm=(x,y,P,o=4)=>{let s=0,a=.5,f=1;for(let k=0;k<o;k++){s+=a*tvn(x*f,y*f,P*f);f*=2;a*=.5}return s};
const R=190,OFF=6000,W2H=470;
function H2(x,z){const d=Math.max(Math.abs(x),Math.abs(z))/W2H,wall=smooth(.9,1.08,d)*90;let h=(fbm(x*.006+71,z*.006-33,5)-.42)*55;const rg=1-Math.abs(fbm(x*.004+12,z*.004+5,4)*2-1);h+=Math.pow(rg,3)*55;return h+9+wall}
const OFF3=12000,OFF4=18000,OFF5=24000,OFF6=30000,W2=x=>x>3000&&x<9000,W3=x=>x>9000&&x<15000,W4=x=>x>15000&&x<21000,W5=x=>x>21000&&x<27000,W6=x=>x>27000;
function H5(x,z){const d=Math.max(Math.abs(x),Math.abs(z))/W2H,wall=smooth(.9,1.08,d)*70;let h=(fbm(x*.007+511,z*.007+33,5)-.45)*24;h+=smooth(.55,.63,fbm(x*.004+9,z*.004-41,3))*20;return h+3+wall}
function H6(x,z){const d=Math.max(Math.abs(x),Math.abs(z))/W2H,wall=smooth(.9,1.08,d)*100;let h=(fbm(x*.01+901,z*.01+17,5)-.5)*10;h+=Math.pow(Math.max(0,fbm(x*.02-3,z*.02+71,3)-.62)*4,2)*7;return h+3+wall}
function H4(x,z){const d=Math.max(Math.abs(x),Math.abs(z))/W2H,wall=smooth(.9,1.08,d)*80;let h=(fbm(x*.008+311,z*.008-91,5)-.45)*22;const rg=1-Math.abs(fbm(x*.005+77,z*.005+13,4)*2-1);h+=Math.pow(rg,4)*24;const vd=Math.hypot(x-150,z+40);h+=Math.pow(Math.max(0,1-vd/190),1.6)*70;if(vd<16)h-=(16-vd)*1.6;return h+1.5+wall}
function H3(x,z){const d=Math.max(Math.abs(x),Math.abs(z))/W2H,wall=smooth(.9,1.08,d)*60;let h=(fbm(x*.009+201,z*.009-77,5)-.47)*9;h+=Math.pow(Math.max(0,fbm(x*.004-50,z*.004+90,3)-.55)*3,2)*14;return h+.6+wall}
const PADS=[];function H(x,z){let h=H0(x,z);for(let i=0;i<PADS.length;i++){const p=PADS[i],dx=x-p.x;if(dx>p.o||dx<-p.o)continue;const dz=z-p.z;if(dz>p.o||dz<-p.o)continue;const d=Math.sqrt(dx*dx+dz*dz);if(d>=p.o)continue;let t=d<=p.r?1:1-(d-p.r)/p.f;t=t*t*(3-2*t);h+=(p.h-h)*t}return h}
function H0(x,z){if(x>27000)return H6(x-OFF6,z);if(x>21000)return H5(x-OFF5,z);if(x>15000)return H4(x-OFF4,z);if(x>9000)return H3(x-OFF3,z);if(x>3000)return H2(x-OFF,z);
  const d=Math.hypot(x,z)/R,isl=1-smooth(.55,1,d);
  let h=(fbm(x*.011+3,z*.011+7)-.4)*26;
  const m=fbm(x*.005+40,z*.005-20,4);
  h+=Math.pow(Math.max(0,m-.45)*2.2,2.2)*70;
  return (h+4)*isl-(1-isl)*14;
}
const slope=(x,z)=>Math.abs(H(x+1,z)-H(x-1,z))+Math.abs(H(x,z+1)-H(x,z-1));
const col=h=>new T.Color(h).convertSRGBToLinear();

/* world layout: spawn, runestones, the Black Forest */
function findLand(cx,cz,minH,maxH,maxSl){
  for(let r=0;r<200;r+=1.5)for(let k=0;k<12;k++){const a=k/12*TAU+r,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,h=H(x,z);if(h>minH&&h<maxH&&slope(x,z)<maxSl)return{x,z}}
  return{x:cx,z:cz};
}
const SP=findLand(0,0,3,10,1.0);
const runes=[];
[.6,2.7,4.6].forEach((a,k)=>{const d=75+k*14,p=findLand(Math.cos(a)*d,Math.sin(a)*d,3,24,1.6);runes.push({x:p.x,z:p.z,read:false,k})});
const BR=42;let BF={x:0,z:-80},bestL=-1;
for(let k=0;k<32;k++){const a=k/32*TAU,cx=Math.cos(a)*82,cz=Math.sin(a)*82;
  if(Math.hypot(cx-SP.x,cz-SP.z)<BR+25)continue;if(runes.some(r=>Math.hypot(r.x-cx,r.z-cz)<BR+12))continue;
  let land=0;for(let j=0;j<70;j++){const rr=Math.sqrt(hash(j,k))*BR,aa=hash(k,j*3)*TAU,h=H(cx+Math.cos(aa)*rr,cz+Math.sin(aa)*rr);if(h>1.2&&h<32)land++}
  if(land>bestL){bestL=land;BF={x:cx,z:cz}}}
let gateA=Math.atan2(SP.z-BF.z,SP.x-BF.x);
for(let k=0;k<40;k++){const a=gateA+(k%2?1:-1)*Math.ceil(k/2)*.08,gx=BF.x+Math.cos(a)*BR,gz=BF.z+Math.sin(a)*BR;if(H(gx,gz)>1.5&&H(gx+Math.cos(a)*5,gz+Math.sin(a)*5)>1&&slope(gx,gz)<2.5){gateA=a;break}}
const GATE={x:BF.x+Math.cos(gateA)*BR,z:BF.z+Math.sin(gateA)*BR},gateHalf=2.6/BR;
const ALT=findLand(BF.x,BF.z,1.5,30,2.2);
let ALT1={x:SP.x+40,z:SP.z},bs1=-1e9;for(let k=0;k<20;k++){const a=k/20*TAU,p=findLand(SP.x+Math.cos(a)*55,SP.z+Math.sin(a)*55,3,18,1.4);const sc=Math.min(...runes.map(q=>Math.hypot(q.x-p.x,q.z-p.z)),Math.hypot(p.x-BF.x,p.z-BF.z)-BR,Math.hypot(p.x-SP.x,p.z-SP.z)-30);if(sc>bs1){bs1=sc;ALT1=p}}
const W2SP=findLand(OFF,0,3,25,1.2),W3SP=findLand(OFF3-300,0,.8,8,1.5);
const PORT1=findLand(ALT.x+10,ALT.z,1,30,2.5),PORT2=findLand(W2SP.x,W2SP.z+8,2,30,1.5);
const TOWER=findLand(OFF+260,-220,5,60,4);
const BELL=findLand(OFF3+40,30,.6,6,1.2);
const PORT3a=findLand(TOWER.x-45,TOWER.z+10,3,40,2),PORT3b=findLand(W3SP.x,W3SP.z+8,.6,10,1.5);
const OBSP=[0,2.1,4.2].map(a=>findLand(OFF+Math.cos(a+.5)*340,Math.sin(a+.5)*340,3,40,2));
function addPad(p,r,f,lift=0){let s=0,n=0;for(let k=0;k<24;k++){const a=k/24*TAU;for(const q of [.35,.7,1]){s+=H0(p.x+Math.cos(a)*r*q,p.z+Math.sin(a)*r*q);n++}}s+=H0(p.x,p.z)*4;n+=4;PADS.push({x:p.x,z:p.z,r,f,o:r+f,h:s/n+lift})}
addPad(ALT,7.5,9);addPad(ALT1,6.5,8);addPad(GATE,3.5,5);runes.forEach(q=>addPad(q,1.6,3.5));
addPad(PORT1,3.2,5);addPad(PORT2,3.2,5);addPad(PORT3a,3.2,5);addPad(PORT3b,3.2,5);
addPad(TOWER,33,26);addPad(BELL,3,5,.15);OBSP.forEach(p=>addPad(p,2.6,5));
const onPad=(x,z)=>PADS.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+2);
const zoneD=(x,z)=>Math.hypot(x-BF.x,z-BF.z);
const W4SP=findLand(OFF4-300,0,2,22,1.5),PORT4a=findLand(BELL.x+22,BELL.z+14,.6,10,1.5),PORT4b=findLand(W4SP.x,W4SP.z+8,2,22,1.5),NEST=findLand(OFF4+150,-10,12,60,2.4);
addPad(PORT4a,3.2,5);addPad(PORT4b,3.2,5);addPad(NEST,6,8);
const W5SP=findLand(OFF5-300,0,2,25,1.5),PORT5a=findLand(NEST.x+30,NEST.z+22,4,80,2.5),PORT5b=findLand(W5SP.x,W5SP.z+8,2,25,1.5),COLO=findLand(OFF5+180,120,4,30,1.2);
const W6SP=findLand(OFF6-300,0,1,20,1.5),PORT6a=findLand(COLO.x-42,COLO.z,3,40,2),PORT6b=findLand(W6SP.x,W6SP.z+8,1,20,1.5),VOIDALT0=findLand(OFF6+200,40,1,20,1.5);   // VOIDALT0: alttarin vanha paikka, pidetään raunioiden sijoittelun vuoksi (arkkujen id:t tallennuksissa)
addPad(PORT5a,3.2,5);addPad(PORT5b,3.2,5);addPad(COLO,22,14);addPad(PORT6a,3.2,5);addPad(PORT6b,3.2,5);addPad(VOIDALT0,9,8);
const RUINS=[];{let sd=424242;const R0=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
  const site=(style,ok,cx,cz,rad,n)=>{let t=0;while(n>0&&t<900){t++;const a=R0()*TAU,d=Math.sqrt(R0())*rad,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,h=H0(x,z);if(!ok(x,z,h))continue;
    const sl=Math.abs(H0(x+3,z)-H0(x-3,z))+Math.abs(H0(x,z+3)-H0(x,z-3));if(sl>4)continue;if(PADS.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+p.f+14))continue;if(RUINS.some(r=>Math.hypot(r.x-x,r.z-z)<70))continue;
    const r={x,z,style,ry:Math.floor(R0()*4)*PI/2+(R0()-.5)*.3,chest:R0()<.62,seed:Math.floor(R0()*1e9),id:style+RUINS.length};RUINS.push(r);addPad(r,6.5,7);n--}};
  site('meadow',(x,z,h)=>h>2&&h<20&&zoneD(x,z)>BR+12&&Math.hypot(x-SP.x,z-SP.z)>35&&Math.hypot(x,z)<R*.8,0,0,R*.8,5);
  site('dark',(x,z,h)=>h>2&&h<20&&zoneD(x,z)<BR-10,BF.x,BF.z,BR,3);
  site('frost',(x,z,h)=>h>3&&h<40&&Math.hypot(x-TOWER.x,z-TOWER.z)>70&&Math.hypot(x-W2SP.x,z-W2SP.z)>30,OFF,0,410,6);
  site('bog',(x,z,h)=>h>.5&&h<6&&Math.hypot(x-W3SP.x,z-W3SP.z)>30,OFF3,0,410,6);
  site('crys',(x,z,h)=>h>3&&h<30&&Math.hypot(x-W5SP.x,z-W5SP.z)>30&&Math.hypot(x-COLO.x,z-COLO.z)>60,OFF5,0,410,6);
  site('void',(x,z,h)=>h>1&&h<12&&Math.hypot(x-W6SP.x,z-W6SP.z)>30&&Math.hypot(x-VOIDALT0.x,z-VOIDALT0.z)>60,OFF6,0,410,6);
  site('ash',(x,z,h)=>h>2&&h<28&&Math.hypot(x-W4SP.x,z-W4SP.z)>30&&Math.hypot(x-NEST.x,z-NEST.z)>60,OFF4,0,410,6)}
// Kuilu: sydänten alttari on heti portaalin edessä. teleport() tuo pelaajan 3,5 m portaalin eteen (W6TULO), ja alttarin
// jalustan reuna (säde 2,6) on siitä 2 m päässä. Tasanne lisätään raunioiden jälkeen, jotta muu maailma ei muutu.
const W6L=Math.hypot(W6SP.x-PORT6b.x,W6SP.z-PORT6b.z)||1,W6DX=(W6SP.x-PORT6b.x)/W6L,W6DZ=(W6SP.z-PORT6b.z)/W6L,
  W6TULO={x:PORT6b.x+W6DX*3.5,z:PORT6b.z+W6DZ*3.5},VOIDALT={x:W6TULO.x+W6DX*4.6,z:W6TULO.z+W6DZ*4.6};
addPad(VOIDALT,9,8);

const inZone=(x,z)=>zoneD(x,z)<BR-1;
const nearRing=(x,z,w)=>Math.abs(zoneD(x,z)-BR)<w||Math.hypot(x-GATE.x,z-GATE.z)<7;
const near=(x,z,r)=>onPad(x,z)||Math.hypot(x-SP.x,z-SP.z)<r||runes.some(q=>Math.hypot(x-q.x,z-q.z)<5)||nearRing(x,z,2.6)||Math.hypot(x-ALT.x,z-ALT.z)<9||Math.hypot(x-ALT1.x,z-ALT1.z)<10;
