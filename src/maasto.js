/* Maaston ja veden varjostimet (ladataan ennen scene.js:ää; funktioita kutsutaan scene.js:stä, kun T, tex, timeU ja skyU ovat olemassa).
 *
 * MAASTO: MeshStandardMaterial + onBeforeCompile, joten valot, varjot ja sumu toimivat kuten ennenkin.
 *  - Kuusi kerrosta: 0 ruoho, 1 metsänpohja, 2 kallio, 3 hiekka, 4 lumi, 5 polku/muta. Tekstuurit assets/textures/maasto-*.jpg
 *    (tools/maasto/tekstuurit.mjs). Ennen latautumista käytetään pieniä koodilla tehtyjä oletustekstuureja.
 *  - Painot lasketaan kerran käynnistyksessä jokaiselle verteksille (attribuutit pA = kerrokset 0-3, pB = 4-5):
 *    jyrkkyys, korkeus, vesiraja, puuston tiheys, polut ja tasanteet (PADS). Varjostin lisää kohinaa ja korkeussekoituksen,
 *    jolloin rajat ovat rosoisia eivätkä seuraa kolmioverkkoa.
 *  - Toiston piilotus: kaksi mittakaavaa (lähi + kierretty 3,7x isompi), laaja makrovaihtelu (väri ja kirkkaus).
 *  - Kallio: triplanar-projektio (ei veny jyrkillä rinteillä).
 *  - Kaukana (yli ~60 m) vain iso mittakaava, ei normaalikarttoja. Laatu Nopea (MAASTO_LAATU 0): aina kaukotila.
 *  - Vertex-värit ovat biomin sävyvihje (uVC = kuinka paljon väri tulee verteksiltä, loput tekstuurista).
 * VESI: sama tekniikka. Maaston korkeus leivotaan käynnistyksessä tekstuuriksi suoraan maaston verteksiruudukosta
 *  (sama data kuin piirretty maasto), joten vesi tietää syvyyden ilman syvyyspuskuria: matala vesi on kirkasta ja vihertävää,
 *  syvä tummaa, ja rannassa on vaahtoa. Heijastus skyU-taivaanväreistä, Fresnel, auringon ja kuun kimallus. */
const MAASTO_KERR=['ruoho','metsa','kallio','hiekka','lumi','polku'];
// Kerrosten keskivärit (lineaarinen RGB, tools/maasto/tekstuurit.mjs tulostaa nämä)
const MAASTO_KESKI={ruoho:[0.0797,0.0993,0.0377],metsa:[0.053,0.0434,0.0294],kallio:[0.1647,0.1653,0.1478],hiekka:[0.2047,0.1975,0.1386],lumi:[0.5337,0.5959,0.6658],polku:[0.0745,0.0552,0.0359]};
// Tekstuurin koko metreinä (lähimittakaava) ja karheus
const MAASTO_KOKO=[3.4,4.2,6.5,3.2,7.5,4.6],MAASTO_KAR=[.93,.95,.82,.9,.62,.86],MAASTO_NV=[.42,.55,.85,.6,.35,.7];  // NV = normaalin voimakkuus
const MAASTO_LAATU=()=>(typeof GFX!=='undefined'&&GFX.maasto!=null)?GFX.maasto:2;

const MU={  // yhteiset uniformit (kaikki maailmat jakavat samat tekstuurit)
  tKoh:{value:null},tVN:{value:null},uAika:timeU0(),
  uKA:{value:MAASTO_KERR.map(k=>new T.Vector3(...MAASTO_KESKI[k].map(v=>Math.pow(v,1/2.2))))},
  uSk:{value:MAASTO_KOKO.map(s=>1/s)},uKar:{value:MAASTO_KAR.slice()},uNs:{value:MAASTO_NV.slice()}};
function timeU0(){return {value:0}}   // korvataan scene.js:n timeU:lla, kun se on olemassa (maastoAlusta)
MAASTO_KERR.forEach((k,i)=>{MU['tA'+i]={value:null};MU['tN'+i]={value:null}});

const maastoMatskut=[];
function maastoAlusta(){
  MU.uAika=timeU;
  // Kohinatekstuuri: R,G,B,A eri taajuuksilla (kiertyvä). Painojen kohina, makrovaihtelu ja vaahto.
  MU.tKoh.value=tex(256,256,(x,y)=>[tfbm(x/32,y/32,8,4)*255,tfbm(x/16+7,y/16+3,16,4)*255,tvn(x/8,y/8,32)*255,tfbm(x/64+2,y/64+9,4,3)*255],false);
  MU.tKoh.value.anisotropy=1;
  // Veden normaalikartta: harjanteiset aallot (1-|kohina|) + pieni väre, kiertyvä
  MU.tVN.value=(()=>{const S=256,hh=(x,y)=>{const a=1-Math.abs(tfbm(x/42,y/42,6,3)*2-1),b=tfbm(x/18+5,y/18,14,3);return a*.75+b*.35};
    return tex(S,S,(x,y)=>{const dx=(hh(x+1,y)-hh(x-1,y))*5,dy=(hh(x,y+1)-hh(x,y-1))*5,l=Math.hypot(dx,dy,1);return[(-dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(1/l*.5+.5)*255]},false)})();
  // Oletustekstuurit ennen latautumista: keskiväri + kohina, tasainen normaali
  MAASTO_KERR.forEach((k,i)=>{const c=MAASTO_KESKI[k].map(v=>Math.pow(v,1/2.2)*255);
    MU['tA'+i].value=tex(64,64,(x,y)=>{const n=.75+.5*tfbm(x/16,y/16,4,3)+grain(x,y)*.15;return[c[0]*n,c[1]*n,c[2]*n]},false);
    const nt=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1,T.RGBAFormat);nt.needsUpdate=true;MU['tN'+i].value=nt});
  maastoLataa()}

// Kuvat: blobit.json-kartasta (artifakti) tai suhteellisella polulla. Epäonnistuminen = oletustekstuuri jää.
function maastoLataa(){
  const kartta=(typeof haeBlobKartta==='function'?haeBlobKartta():Promise.resolve(null));
  kartta.then(km=>{const L=new T.TextureLoader();
    MAASTO_KERR.forEach((k,i)=>{for(const[suf,u]of [['','tA'],['-n','tN']]){const p='assets/textures/maasto-'+k+suf+'.jpg',b=km&&km[p];
      L.load(typeof b==='string'&&b.startsWith('/_blob/')?b:p,t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=u==='tA'?ANI:Math.min(4,ANI);MU[u+i].value=t},undefined,()=>{maastoPuuttuu(p)})}})})}
let maastoPuuttuvat=[],maastoInfo=0;
function maastoPuuttuu(p){maastoPuuttuvat.push(p);clearTimeout(maastoInfo);maastoInfo=setTimeout(()=>console.info('Maastotekstuureja ei ladattu ('+maastoPuuttuvat.length+'). Käytetään oletustekstuureja.'),800)}

/* ---------- painot: per maailma, palauttaa w[0..5] ---------- */
const _mw=[0,0,0,0,0,0];
function mwNollaa(){_mw.fill(0);return _mw}
function mwPadit(x,z,k){for(let i=0;i<PADS.length;i++){const p=PADS[i],dx=x-p.x,dz=z-p.z;if(dx>p.o||dx<-p.o||dz>p.o||dz<-p.o)continue;const d=Math.sqrt(dx*dx+dz*dz),
  t=1-smooth(p.r*.55,p.r+p.f*.55,d+(vn(x*.4,z*.4)-.5)*1.6);if(t>0)_mw[5]=Math.max(_mw[5],t*k)}}
const MAASTO_PAINOT={
  saari(x,y,z,ny){const w=mwNollaa();
    const se=1.35+(fbm(x*.09+3,z*.09-7,2)-.5)*1.5,s=clamp((se+.8-y)/.8);w[3]=s;
    const dens=fbm(x*.018+9,z*.018-4,3);w[1]=smooth(.34,.52,dens)*.8*(1-s);
    const zf=1-smooth(BR-6,BR+3,zoneD(x,z));if(zf>0&&y>-.5)w[1]=Math.max(w[1],zf*.95);
    const f=fbm(x*.025-5,z*.025+2,2);w[5]=smooth(.53,.68,f)*(1-s)*.9;mwPadit(x,z,.95);
    w[0]=Math.max(0,1-s-w[1]*.85);
    const rk=Math.max(clamp((.87-ny)*5.5),clamp((y-25)/10)*.6*smooth(.3,.6,fbm(x*.05-2,z*.05+6,2)));w[2]=rk;
    w[4]=clamp((y-40)/5)*smooth(.25,.55,fbm(x*.07+1,z*.07-3,2));for(let i=0;i<6;i++)if(i!==2&&i!==4)w[i]*=1-rk;w[2]*=1-w[4]*.6;return w},
  huurre(x,y,z,ny){const w=mwNollaa();w[4]=1;
    w[0]=clamp((4-y)/3)*clamp(fbm(x*.08+3,z*.08,2)*1.4)*.9;mwPadit(x,z,.5);w[5]*=.6;
    const rk=clamp((.82-ny)*4+(vn(x*.07,z*.07)-.5)*.3);w[2]=rk;w[4]=Math.max(.05,1-w[0]-w[5])*(1-rk*.85);w[0]*=1-rk;return w},
  suo(x,y,z,ny){const w=mwNollaa();const m=fbm(x*.04,z*.04,3);w[5]=1-m;w[1]=m*1.1;
    if(y>1.5)w[0]=clamp((y-1.5)/2)*.8;if(y<.25)w[5]+=clamp((.25-y)*2);mwPadit(x,z,.9);
    const rk=clamp((.8-ny)*4);w[2]=rk;for(let i=0;i<6;i++)if(i!==2)w[i]*=1-rk;return w},
  tuhka(x,y,z,ny){const w=mwNollaa();w[3]=1;w[5]=clamp(fbm(x*.03+5,z*.03,3)*1.6-.6)*.7;
    if(y<.9)w[5]=Math.max(w[5],clamp((.9-y)*1.2));mwPadit(x,z,.8);
    const rk=clamp((.84-ny)*3.5);w[2]=rk;w[3]*=1-rk;w[5]*=1-rk*.8;return w},
  kide(x,y,z,ny){const w=mwNollaa();w[0]=1;w[1]=clamp(fbm(x*.05+11,z*.05,3)*1.6-.7)*.6;mwPadit(x,z,.8);
    if(y>18)w[4]=clamp((y-18)/6)*.85;const rk=clamp((.82-ny)*4);w[2]=rk;for(let i=0;i<6;i++)if(i!==2)w[i]*=1-rk;return w},
  kuilu(x,y,z,ny){const w=mwNollaa();w[1]=1;w[5]=clamp(fbm(x*.04,z*.04,3)*1.5-.4)*.8;mwPadit(x,z,.8);
    const rk=clamp((.86-ny)*3);w[2]=rk;w[1]*=1-rk;w[5]*=1-rk;return w}};

// Enintään kolme kerrosta per verteksi ja pienet painot nollaan: varjostin näytteistää vain kerrokset, joiden paino > 0,02.
// Enintään kaksi kerrosta kärkeä kohti: jokainen kerros maksaa pikselivarjostimessa näytteet + haaran,
// ja kolmannen kerroksen pudotus säästi suolla ~25 % maaston kustannuksesta. Kärkien välissä sekoittuu silti 3–4 kerrosta.
function mwHarvenna(w){let s=0;for(let i=0;i<6;i++){if(w[i]<.08)w[i]=0;s+=w[i]}if(s<=0){w[0]=1;return}
  for(let n=0;n<4;n++){let k=-1,m=1e9;let c=0;for(let i=0;i<6;i++)if(w[i]>0){c++;if(w[i]<m){m=w[i];k=i}}if(c<=2)break;w[k]=0}}
// Kirjoittaa painoattribuutit geometriaan. off = maailman x-siirtymä (geometrian x + off = maailman x).
const maastoRuudut=[];
function maastoPainot(geo,off,fn){const p=geo.attributes.position,n=geo.attributes.normal,A=new Float32Array(p.count*4),B=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const w=fn(p.getX(i)+off,p.getY(i),p.getZ(i),n.getY(i));mwHarvenna(w);A[i*4]=w[0];A[i*4+1]=w[1];A[i*4+2]=w[2];A[i*4+3]=w[3];B[i*2]=w[4];B[i*2+1]=w[5]}
  geo.setAttribute('pA',new T.BufferAttribute(A,4));geo.setAttribute('pB',new T.BufferAttribute(B,2));
  const ps=geo.parameters,r={geo,off,seg:ps.widthSegments,koko:ps.width};maastoRuudut.push(r);return r}
// Metsänpohja puiden alle (world.js kutsuu puiden sijoittamisen jälkeen). Sama tulos kaikilla pelaajilla (puut ovat deterministisiä).
function maastoPuidenAlus(puut){for(const r of maastoRuudut){const A=r.geo.attributes.pA,B=r.geo.attributes.pB,st=r.koko/r.seg,N=r.seg+1;let muut=false;
  for(const t of puut){const lx=t.x-r.off+r.koko/2,lz=t.z+r.koko/2;if(lx<0||lz<0||lx>r.koko||lz>r.koko)continue;const R0=2.2+2*(t.s||1),ri=Math.ceil(R0/st),ci=Math.round(lx/st),cj=Math.round(lz/st);
    for(let j=Math.max(0,cj-ri);j<=Math.min(N-1,cj+ri);j++)for(let i=Math.max(0,ci-ri);i<=Math.min(N-1,ci+ri);i++){const d=Math.hypot(i*st-lx,j*st-lz);if(d>R0)continue;
      const k=j*N+i,a=(1-d/R0)*.85;if(A.getZ(k)>.5||A.getW(k)>.6||B.getX(k)>.5)continue;
      const w=[A.getX(k)*(1-a*.8),Math.max(A.getY(k),a),A.getZ(k),A.getW(k),B.getX(k),B.getY(k)*(1-a*.5)];mwHarvenna(w);
      A.setXYZW(k,w[0],w[1],w[2],w[3]);B.setXY(k,w[4],w[5]);muut=true}}
  if(muut){A.needsUpdate=true;B.needsUpdate=true}}}

/* ---------- maaston materiaali ---------- */
// o: kv = kerrosten värikertoimet (6 x [r,g,b], lineaarinen), vc = vertex-värin osuus (0..1), vesiY, marka = märkä ranta 0/1,
//    hehku = [r,g,b] alavien kohtien hehku (tuhkamaa), kirk = kokonaiskirkkaus
function maastoMateriaali(o={}){const kv=o.kv||[];
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});
  m.userData.u={uKV:{value:MAASTO_KERR.map((k,i)=>new T.Vector3(...(kv[i]||[1,1,1])))},uVC:{value:o.vc??.3},uVesiY:{value:o.vesiY??-.05},
    uMarka:{value:o.marka??0},uHehku:{value:new T.Vector3(...(o.hehku||[0,0,0]))},uKirk:{value:o.kirk??1},uSpek:{value:o.spek??.55}};
  m.defines={MAASTO_LAATU:MAASTO_LAATU()};m.onBeforeCompile=maastoOBC;maastoMatskut.push(m);return m}

// Yksi tasoprojisoitu kerros (ei kallio). Sekoitus on "pehmeä korkeussekoitus": paino e = w * 2^(terävyys * (korkeus + kohina)),
// ja tulokset kertyvät suoraan summiin. Kerroskohtaisia välituloksia ei tarvitse säilyttää, mikä pitää varjostimen kevyenä.
const MAASTO_KOHINA=['mK1.r','mK1.g','mK1.b','mK1.a','1.-mK1.r','1.-mK1.g'],MAASTO_KOHV=[.7,.8,.5,.9,.6,.8];
function maastoKerros(i){
  // Kaukana iso, kierretty mittakaava (1 näyte). Lähellä pieni mittakaava + normaalikartta (2 näytettä). Välissä molemmat.
  return `if(mW${i}>MKYNNYS){float k=uSk[${i}];vec2 uv=mP*k;vec3 c=vec3(0.);float h=.5;vec2 d=vec2(0.);
  if(mLahi<1.){c=MTEX(tA${i},mRot(uv)*MKAUKO+vec2(.31,.17),vec2(0.),vec2(0.)).rgb;h=clamp(mLum(c)/mLum(uKA[${i}])*.5,0.,1.);}
#if MAASTO_LAATU>0
  if(mLahi>0.){vec3 cN=MTEX(tA${i},uv,vec2(0.),vec2(0.)).rgb;vec4 nn=MTEX(tN${i},uv,vec2(0.),vec2(0.));c=mix(c,cN,mLahi);d=(nn.xy*2.-1.)*(mLahi*uNs[${i}]);h=mix(h,nn.b,mLahi);}
#endif
  float e=mW${i}*exp2(mTer*(h-.5+(${MAASTO_KOHINA[i]}-.5)*${MAASTO_KOHV[i].toFixed(2)}));
  aC+=c*e;aKA+=uKA[${i}]*e;aKV+=uKV[${i}]*e;aD+=d*e;aR+=(uKar[${i}]+(h-.5)*.18)*e;aS+=e;}`}
function maastoOBC(s){Object.assign(s.uniforms,MU,this.userData.u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pA;attribute vec2 pB;varying vec4 vPA;varying vec2 vPB;varying vec3 vMP;varying vec3 vMN;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvPA=pA;vPB=pB;vMP=(modelMatrix*vec4(transformed,1.)).xyz;vMN=normalize(mat3(modelMatrix)*objectNormal);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D tA0,tA1,tA2,tA3,tA4,tA5,tN0,tN1,tN2,tN3,tN4,tN5,tKoh;
uniform vec3 uKV[6];uniform vec3 uKA[6];uniform float uSk[6];uniform float uKar[6];uniform float uNs[6];uniform float uVC,uVesiY,uMarka,uKirk,uAika,uSpek;uniform vec3 uHehku;
varying vec4 vPA;varying vec2 vPB;varying vec3 vMP;varying vec3 vMN;
float mLum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec2 mRot(vec2 p){return vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);}
#define MKYNNYS .02
// Nopea-tasolla vain yksi näyte kerrosta kohti: käytetään lähimittakaavaa, ettei kivet näytä jättimäisiltä
#if MAASTO_LAATU>0
#define MKAUKO .27
#else
#define MKAUKO 1.
#endif
// Tavallinen näytteistys: mitattu M4:llä textureGrad oli moninkertaisesti hitaampi. Haarojen rajoilla kerroksen paino on ~0.
#define MTEX(t,uv,gx,gy) texture2D(t,uv)`)
  .replace('#include <map_fragment>',`
vec3 mN0=normalize(vMN);vec2 mP=vMP.xz;float mDist=length(vMP-cameraPosition);vec3 mQx=vec3(0.),mQy=vec3(0.);
float mLahi=1.-smoothstep(34.,46.,mDist);
#if MAASTO_LAATU==0
mLahi=0.;
#endif
vec4 mK1=texture2D(tKoh,mP*(1./23.));vec4 mK2=texture2D(tKoh,mP*(1./190.)+.37);
float mW0=vPA.x,mW1=vPA.y,mW2=vPA.z,mW3=vPA.w,mW4=vPB.x,mW5=vPB.y;
float mTer=mix(5.,9.,mLahi);
vec3 aC=vec3(0.),aKA=vec3(0.),aKV=vec3(0.);vec2 aD=vec2(0.);float aR=0.,aS=1e-5,aRk=0.;vec3 mNR=mN0;
${[0,1,3,4,5].map(maastoKerros).join('\n')}
if(mW2>MKYNNYS){vec3 bw=pow(abs(mN0),vec3(4.));bw*=step(.03,bw);bw/=bw.x+bw.y+bw.z;vec3 q=vMP*uSk[2];vec3 c=vec3(0.),nR=vec3(0.);float hs=0.;
  if(bw.x>0.){c+=MTEX(tA2,q.zy,mQx.zy,mQy.zy).rgb*bw.x;
#if MAASTO_LAATU>0
  if(mLahi>0.){vec4 nn=MTEX(tN2,q.zy,mQx.zy,mQy.zy);nR+=vec3((nn.xy*2.-1.)*(mLahi*uNs[2])+mN0.zy,mN0.x).zyx*bw.x;hs+=nn.b*bw.x;}
#endif
  }
  if(bw.y>0.){c+=MTEX(tA2,q.xz*.83+.5,mQx.xz*.83,mQy.xz*.83).rgb*bw.y;
#if MAASTO_LAATU>0
  if(mLahi>0.){vec4 nn=MTEX(tN2,q.xz*.83+.5,mQx.xz*.83,mQy.xz*.83);nR+=vec3((nn.xy*2.-1.)*(mLahi*uNs[2])+mN0.xz,mN0.y).xzy*bw.y;hs+=nn.b*bw.y;}
#endif
  }
  if(bw.z>0.){c+=MTEX(tA2,q.xy+.25,mQx.xy,mQy.xy).rgb*bw.z;
#if MAASTO_LAATU>0
  if(mLahi>0.){vec4 nn=MTEX(tN2,q.xy+.25,mQx.xy,mQy.xy);nR+=vec3((nn.xy*2.-1.)*(mLahi*uNs[2])+mN0.xy,mN0.z)*bw.z;hs+=nn.b*bw.z;}
#endif
  }
  c*=.85+.3*mK2.b;float h=mix(clamp(mLum(c)/mLum(uKA[2])*.5,0.,1.),hs,mLahi);if(mLahi>0.)mNR=normalize(mix(mN0,nR,mLahi));
  float e=mW2*exp2(mTer*(h-.5+(mK1.b-.5)*.5));
  aC+=c*e;aKA+=uKA[2]*e;aKV+=uKV[2]*e;aR+=(uKar[2]+(h-.5)*.25)*e;aS+=e;aRk=e;}
aC/=aS;aKA/=aS;aKV/=aS;aD/=aS;aR/=aS;float mFk=aRk/aS;
vec3 mAlb=pow(max(aC,vec3(0.)),vec3(2.2))*aKV;
#ifdef USE_COLOR
// värivihje rajataan, ettei esim. lumen kärkiväri kalliolla kirkasta tekstuuria rapatuksi
mAlb*=mix(vec3(1.),clamp(vColor/max(pow(aKA,vec3(2.2)),vec3(.002)),.35,1.7),uVC);
#endif
// makrovaihtelu: laaja kirkkaus- ja sävyvaihtelu
mAlb*=(.8+.4*mK2.r)*mix(vec3(1.),vec3(1.1,1.02,.82),smoothstep(.35,.7,mK2.g)*.6)*uKirk;
float mMarka=uMarka*(1.-smoothstep(uVesiY+.15,uVesiY+1.1+(mK1.a-.5)*.8,vMP.y));
mAlb*=1.-.42*mMarka;if(vMP.y<uVesiY)mAlb*=mix(vec3(1.),vec3(.55,.72,.68),uMarka*clamp((uVesiY-vMP.y)*.7,0.,1.));
float mRough=mix(aR,.28,mMarka);
vec3 mNW=normalize(mix(normalize(vec3(mN0.x+aD.x,mN0.y,mN0.z+aD.y)),mNR,mFk));
diffuseColor.rgb=mAlb;`)
  .replace('#include <color_fragment>','')
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=mRough;')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(mNW,0.)).xyz);')
  .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nfloat mSp=mix(uSpek,1.,mMarka);reflectedLight.directSpecular*=mSp;reflectedLight.indirectSpecular*=mSp;')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uHehku*(1.-smoothstep(-.35,1.05,vMP.y+(mK1.g-.5)*.6))*(.55+.45*sin(uAika*1.7+mK1.r*9.))*(1.-mFk*.7);')}

/* ---------- korkeuskartta vettä varten ---------- */
// Lukee maaston korkeudet suoraan geometrian verteksiruudukosta. R = korkeus, G = pehmennetty korkeus. Arvoalue [-10, 10] m.
function maastoKorkeus(geo,off){const p=geo.attributes.position,ps=geo.parameters,S=ps.widthSegments+1,koko=ps.width,st=koko/ps.widthSegments,h=new Float32Array(S*S);
  for(let i=0;i<p.count;i++){const ix=Math.round((p.getX(i)+koko/2)/st),iz=Math.round((p.getZ(i)+koko/2)/st);if(ix>=0&&iz>=0&&ix<S&&iz<S)h[iz*S+ix]=p.getY(i)}
  const d=new Uint8Array(S*S*4),e=v=>Math.round(clamp((v+10)/20)*255);
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){let s=0,n=0;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const x=i+a,z=j+b;if(x<0||z<0||x>=S||z>=S)continue;s+=h[z*S+x];n++}
    const k=(j*S+i)*4;d[k]=e(h[j*S+i]);d[k+1]=e(s/n);d[k+2]=0;d[k+3]=255}
  const t=new T.DataTexture(d,S,S,T.RGBAFormat);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
  // uv = (maailma.xz - (x0,z0)) * k; tekseleiden keskikohdat: ruutu S tekseliä, verteksi i on tekselin i keskellä
  return {tex:t,ala:new T.Vector4(off-koko/2-st/2,-koko/2-st/2,1/(koko+st),0)}}

/* ---------- vesi ---------- */
const VU={uTaY:{value:new T.Color()},uTaH:{value:new T.Color()},uAurD:{value:new T.Vector3(0,1,0)},uAurC:{value:new T.Color()},uKuuC:{value:new T.Color()}};
const vesiMatskut=[];
// o: matala, syva (hex), samea (syvyyden vaimennus /m), aalto (normaalien voimakkuus), liike (nopeus), vaahto 0..1, leva 0..1, kork = maastoKorkeus(), y
function vesiMateriaali(o){const m=new T.MeshStandardMaterial({color:0xffffff,transparent:true,roughness:.07,metalness:0});
  m.userData.u={uMat:{value:col(o.matala)},uSyv:{value:col(o.syva)},uSam:{value:o.samea},uAal:{value:o.aalto},uLii:{value:o.liike},uVaa:{value:o.vaahto},uLev:{value:o.leva||0},
    tKork:{value:o.kork.tex},uKAla:{value:o.kork.ala},uVY:{value:o.y},uHeij:{value:o.heij??1}};
  m.defines={MAASTO_LAATU:MAASTO_LAATU()};m.onBeforeCompile=vesiOBC;vesiMatskut.push(m);maastoMatskut.push(m);return m}
function vesiOBC(s){Object.assign(s.uniforms,MU,VU,this.userData.u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D tVN,tKoh,tKork;uniform vec4 uKAla;uniform vec3 uMat,uSyv,uTaY,uTaH,uAurD,uAurC,uKuuC;uniform float uAika,uSam,uAal,uLii,uVaa,uLev,uVY,uHeij;varying vec3 vMP;
vec2 vRot(vec2 p){return vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);}
// Tavallinen näytteistys: mitattu M4:llä textureGrad oli moninkertaisesti hitaampi. Haarojen rajoilla kerroksen paino on ~0.
#define MTEX(t,uv,gx,gy) texture2D(t,uv)`)
  .replace('#include <map_fragment>',`
vec2 wP=vMP.xz;float wT=uAika*uLii;float wDist=length(vMP-cameraPosition);vec2 wGx=vec2(0.),wGy=vec2(0.);
float wLahi=1.-smoothstep(25.,80.,wDist);
vec2 wd=(texture2D(tVN,wP*(1./34.)+wT*vec2(.011,.007)).xy*2.-1.)*.6+(texture2D(tVN,vRot(wP)*(1./14.)+wT*vec2(-.012,.017)).xy*2.-1.)*.45;
#if MAASTO_LAATU>0
if(wLahi>0.)wd+=(MTEX(tVN,vRot(vRot(wP))*(1./5.3)+wT*vec2(.024,-.019),vRot(vRot(wGx))*(1./5.3),vRot(vRot(wGy))*(1./5.3)).xy*2.-1.)*.32*wLahi;
#endif
wd*=uAal*(1.-.6*smoothstep(50.,260.,wDist));
vec3 wN=normalize(vec3(wd.x,1.,wd.y));
vec2 wKuv=(wP-uKAla.xy)*uKAla.z;float wIn=step(0.,wKuv.x)*step(wKuv.x,1.)*step(0.,wKuv.y)*step(wKuv.y,1.);
vec4 wKk=texture2D(tKork,clamp(wKuv,0.,1.));float wH=mix(-30.,wKk.r*20.-10.,wIn),wHs=mix(-30.,wKk.g*20.-10.,wIn);
float wSyv=max(uVY-wH,0.);
vec3 wV=normalize(cameraPosition-vMP);float wNV=max(dot(wN,wV),0.);float wFr=.02+.98*pow(1.-wNV,5.);
float wMat=exp(-wSyv*uSam);
vec3 wBody=mix(uSyv,uMat,wMat);
float wA=mix(.95,.3,wMat);
// vaahto: rantaviiva + rantaan päin kulkevat juovat, kohinalla rikottu
float wFoam=0.;
#if MAASTO_LAATU>0
if(uVaa>0.&&wSyv<1.6){vec4 kn=MTEX(tKoh,wP*(1./6.)+wT*vec2(.02,.013),wGx*(1./6.),wGy*(1./6.));vec4 kn2=MTEX(tKoh,wP*(1./2.3)-wT*vec2(.017,.03),wGx*(1./2.3),wGy*(1./2.3));
  float sy2=max(uVY-wHs,0.);float viiva=1.-smoothstep(.0,.22+kn.r*.25,wSyv);
  float juova=smoothstep(.72,.97,sin(sy2*5.5-uAika*1.25+kn.g*5.)*.5+.5)*(1.-smoothstep(.1,.75,sy2));
  wFoam=clamp((viiva*1.1+juova*.5)*smoothstep(.38,.72,kn2.b*.6+kn.a*.6),0.,1.)*uVaa;}
#endif
// levä (suo): kelluvia vihreitä laikkuja
float wLev=0.;if(uLev>0.)wLev=uLev*smoothstep(.58,.66,MTEX(tKoh,wP*(1./13.)+wT*.002,wGx,wGy).g*.62+MTEX(tKoh,vRot(wP)*(1./2.1),wGx,wGy).b*.5)*(1.-smoothstep(.4,2.,wSyv)*.7)*.85;
vec3 wR=reflect(-wV,normalize(vec3(wd.x*.35,1.,wd.y*.35)));float wRy=max(wR.y,0.);vec3 wSky=mix(uTaH,uTaY,pow(wRy,.3))*.7;
diffuseColor.rgb=mix(mix(wBody,vec3(.62,.67,.64),wFoam),vec3(.028,.045,.012),wLev);
diffuseColor.a*=clamp(max(max(wA,wFr*.9),max(wFoam,wLev)),0.,1.);
float wRough=mix(mix(.06,.55,wFoam),.7,wLev);`)
  .replace('#include <color_fragment>','')
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=wRough;')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(mix(wN,vec3(0.,1.,0.),max(wFoam,wLev)*.7)),0.)).xyz);')
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
float wHk=(1.-max(wFoam,wLev))*uHeij;
totalEmissiveRadiance+=wSky*wFr*wHk;
vec3 wRg=reflect(-wV,wN);
totalEmissiveRadiance+=(uAurC*pow(max(dot(wRg,uAurD),0.),420.)*7.+uKuuC*pow(max(dot(wRg,-uAurD),0.),700.)*5.)*wHk*(.35+.65*wLahi);`)}
// Päivitys joka ruudussa (loop.js updSky): taivaan värit veden heijastukseen
function vesiTaivas(){VU.uTaY.value.copy(skyU.top.value);VU.uTaH.value.copy(skyU.hor.value);VU.uAurD.value.copy(skyU.sunD.value);VU.uAurC.value.copy(skyU.sunC.value);VU.uKuuC.value.copy(skyU.moonC.value)}

/* ---------- jää (Huurremaa) ---------- */
function jaaMateriaali(kork){const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.25,metalness:0});
  m.userData.u={tKork:{value:kork.tex},uKAla:{value:kork.ala},tVein:{value:veinTex}};m.defines={MAASTO_LAATU:MAASTO_LAATU()};m.onBeforeCompile=jaaOBC;maastoMatskut.push(m);return m}
function jaaOBC(s){Object.assign(s.uniforms,MU,VU,this.userData.u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D tVN,tKoh,tKork,tVein;uniform vec4 uKAla;uniform vec3 uTaY,uTaH;varying vec3 vMP;`)
  .replace('#include <map_fragment>',`
vec2 jP=vMP.xz;vec2 jK=(jP-uKAla.xy)*uKAla.z;float jH=texture2D(tKork,clamp(jK,0.,1.)).r*20.-10.;float jS=clamp(-jH*.45,0.,1.);
vec4 jn=texture2D(tKoh,jP*(1./19.));vec4 jn2=texture2D(tKoh,jP*(1./83.)+.3);
float jR=texture2D(tVein,jP*(1./13.)).r*.8+texture2D(tVein,jP*(1./4.1)+.4).r*.45;
float jL=smoothstep(.45,.75,jn.r*.7+jn2.a*.5);   // lumikinos jään päällä
vec3 jC=mix(vec3(.62,.8,.86),vec3(.09,.27,.38),jS);jC=mix(jC,jC*.55+vec3(.0,.03,.05),clamp(jR,0.,1.)*.7);jC=mix(jC,vec3(.86,.9,.94),jL*.85);
diffuseColor.rgb=jC;vec2 jd=(texture2D(tVN,jP*(1./21.)).xy*2.-1.)*.12*(1.-jL);vec3 jN=normalize(vec3(jd.x,1.,jd.y));
float jRough=mix(mix(.08,.2,jn.b),.75,jL);vec3 jV=normalize(cameraPosition-vMP);float jFr=.03+.97*pow(1.-max(dot(jN,jV),0.),5.);`)
  .replace('#include <color_fragment>','')
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=jRough;')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(jN,0.)).xyz);')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nvec3 jRf=reflect(-jV,jN);totalEmissiveRadiance+=mix(uTaH,uTaY,pow(max(jRf.y,0.),.45))*jFr*(1.-jL)*.6;')}

/* ---------- laava (Tuhkamaa) ---------- */
function laavaMateriaali(kork){const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.6,metalness:0,emissive:0xffffff});
  m.userData.u={tKork:{value:kork.tex},uKAla:{value:kork.ala},tVein:{value:veinTex}};m.defines={MAASTO_LAATU:MAASTO_LAATU()};m.onBeforeCompile=laavaOBC;maastoMatskut.push(m);return m}
function laavaOBC(s){Object.assign(s.uniforms,MU,this.userData.u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D tKoh,tKork,tVein,tVN;uniform vec4 uKAla;uniform float uAika;varying vec3 vMP;`)
  .replace('#include <map_fragment>',`
vec2 lP=vMP.xz;float lT=uAika;vec2 lK=(lP-uKAla.xy)*uKAla.z;float lH=texture2D(tKork,clamp(lK,0.,1.)).r*20.-10.;float lSy=clamp((-.25-lH)*.7,0.,1.);
vec2 lw=(texture2D(tKoh,lP*(1./37.)+lT*vec2(.004,.002)).rg-.5)*.35;
float lV=texture2D(tVein,lP*(1./26.)+lw+lT*vec2(.006,.003)).r+texture2D(tVein,lP*(1./9.)-lw*.5+lT*vec2(-.004,.007)).r*.6;
float lKu=smoothstep(.42,.62,texture2D(tKoh,lP*(1./15.)+lw*.6-lT*.003).r+(1.-lSy)*.25);  // kuori: jäähtynyt pinta
float lHo=clamp(lV,0.,1.4)*(1.-lKu*.85)+(1.-lKu)*.35*lSy;
lHo*=.8+.2*sin(lT*2.1+lw.x*20.);
diffuseColor.rgb=mix(vec3(.9,.35,.08),vec3(.055,.04,.035),lKu);float lRough=mix(.45,.92,lKu);
vec2 ld=(texture2D(tVN,lP*(1./12.)+lw).xy*2.-1.)*lKu*.6;vec3 lN=normalize(vec3(ld.x,1.,ld.y));`)
  .replace('#include <color_fragment>','')
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=lRough;')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(lN,0.)).xyz);')
  .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=vec3(1.,.32,.04)*lHo*2.6+vec3(1.,.55,.15)*pow(lHo,3.)*1.2;')}

/* ---------- laatutaso ---------- */
// grafiikka.js kutsuu, kun asetus vaihtuu. Varjostimet käännetään uudelleen vain, jos taso muuttuu.
function maastoLaatu(){const q=MAASTO_LAATU();for(const m of maastoMatskut)if(m.defines.MAASTO_LAATU!==q){m.defines.MAASTO_LAATU=q;m.needsUpdate=true}}
