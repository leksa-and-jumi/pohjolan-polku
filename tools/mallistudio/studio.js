/* Mallistudio: Pohjolan polun 3D-mallien katselin ja hyväksyntätyökalu.
 * three.js r128 + GLTFLoader/OrbitControls examples/js:stä (ei ES-moduuleja), samoin kuin pelissä.
 * Valaistus, sumu, taivas ja kamera on kopioitu pelin index.html:stä (updSky, updCam). */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = PI * 2;
  const $ = id => document.getElementById(id);
  const col = h => new T.Color(h).convertSRGBToLinear();          // sama kuin pelissä
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const fi = (n, d = 0) => n.toLocaleString('fi-FI', { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ---------- polut ja oletukset ---------- */
  // Studio toimii kahdessa paikassa: claude.ai-artifaktin juuressa (polut 'assets/...')
  // ja paikallisesti osoitteessa /tools/mallistudio/ (polut '../../assets/...').
  // Kokeillaan pohjat järjestyksessä ja käytetään sitä, josta manifesti löytyi.
  const POHJAT = ['', '../../'];
  let POHJA = null;   // null = manifestia ei löytynyt mistään
  const MANIFESTI = 'assets/manifest.json';
  const LUUKARTAT = 'tools/putki/luukartat.json';
  const DRACO_POLKU = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/';

  // Pelin pivotit (makeViking / makeHumanoid)
  const PIVOTIT = ['hips', 'spine', 'head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'thL', 'thR', 'knL', 'knR'];
  const PIVOTSELITE = { hips: 'lantio', spine: 'selkä', head: 'pää', shL: 'olka V', shR: 'olka O', elL: 'kyynärpää V', elR: 'kyynärpää O',
    wrL: 'ranne V', wrR: 'ranne O', thL: 'reisi V', thR: 'reisi O', knL: 'polvi V', knR: 'polvi O' };
  // Varakartta, jos tools/putki/luukartat.json puuttuu (Mixamo-nimet, docs/3d-assettisuunnitelma.md kohta 5.1)
  const OLETUSKARTAT = {
    humanoidi: { hips: 'Hips', spine: 'Spine1', head: 'Head', shL: 'LeftArm', shR: 'RightArm', elL: 'LeftForeArm', elR: 'RightForeArm',
      wrL: 'LeftHand', wrR: 'RightHand', thL: 'LeftUpLeg', thR: 'RightUpLeg', knL: 'LeftLeg', knR: 'RightLeg' },
  };
  // Budjetit docs/3d-assettisuunnitelma.md kohta 4.2 (kt = GLB-koko pakattuna)
  const BUDJETIT = {
    viikinki: { nimi: 'Pelaajan viikinki', kolmiot: 15000, kt: 2000, tekstuuri: 1024 },
    panssari: { nimi: 'Panssaritaso', kolmiot: 5000, kt: 600, tekstuuri: 1024 },
    vihollinen: { nimi: 'Tavallinen vihollinen', kolmiot: 8000, kt: 1500, tekstuuri: 1024 },
    pieni: { nimi: 'Pieni vihollinen', kolmiot: 3000, kt: 500, tekstuuri: 512 },
    pomo: { nimi: 'Pomo', kolmiot: 30000, kt: 4000, tekstuuri: 2048 },
    ase: { nimi: 'Ase, kilpi, soihtu', kolmiot: 1500, kt: 300, tekstuuri: 1024 },
    puu: { nimi: 'Puu', kolmiot: 3000, kt: 500, tekstuuri: 1024 },
    kivi: { nimi: 'Kivi tai malmi', kolmiot: 1000, kt: 200, tekstuuri: 1024 },
    rakennus: { nimi: 'Arkku, uuni, rakennuspala', kolmiot: 3000, kt: 400, tekstuuri: 1024 },
  };
  // Pelin viikingin mitat (makeViking): lantio 0,95 u, kypärän huippu noin 2,0 u, katse +Z
  const VIIKINKI_KORKEUS = 2.0;
  // Pelin kamera (cam = {pitch:.32, dist:6.5}, katse P.y + 1.65, fov 60)
  const PELIKAMERA = { pitch: 0.32, dist: 6.5, katse: 1.65, fov: 60 };

  /* ---------- tila ---------- */
  const S = {
    manifesti: null, kartat: null, karttaLahde: '',
    malli: null,        // { id, nimi, tyyppi, tila, budjetti, luukartta, root, animations, tavut, glbInfo, lahde }
    mixer: null, toiminnot: [], nykyinen: null, tauko: false, nopeus: 1, haivytys: 0.3,
    tila: 'normaali', luuranko: null, budjettiAvain: 'manifesti',
    // hahmo: jousiluut, kasvot ja liiketesti
    jousi: null, rapytys: null, liike: 'paikallaan', liikeAika: 0, kaanto: null, lahikuva: false,
  };

  /* ---------- renderöijä: samat asetukset kuin pelissä ---------- */
  const nakyma = $('nakyma');
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  nakyma.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(PELIKAMERA.fov, 1, 0.05, 1000);
  scene.fog = new T.FogExp2(0xffffff, 0.008);
  const hemi = new T.HemisphereLight(0xffffff, col('#3a2f1e'), 0.6); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 260 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  // Lähikuvan valot: pehmeä avainvalo kameran vasemmalta yläviistosta ja heikko täyte oikealta.
  // Päällä vain kasvolähikuvassa; muuten näkymä on pelin valossa.
  const kasvoValo = new T.DirectionalLight(0xfff2e2, 1.5), kasvoTayte = new T.DirectionalLight(0xdfe8ff, 0.5);
  kasvoValo.visible = kasvoTayte.visible = false; scene.add(kasvoValo, kasvoValo.target, kasvoTayte, kasvoTayte.target);

  // taivas: pelin sky-shader
  const skyU = { top: { value: new T.Color() }, hor: { value: new T.Color() }, sunD: { value: new T.Vector3() }, sunC: { value: new T.Color() }, moonC: { value: new T.Color() } };
  const post = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
  const sky = new T.Mesh(new T.SphereGeometry(520, 32, 16), new T.ShaderMaterial({
    uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor,sunC,moonC;uniform vec3 sunD;varying vec3 vP;void main(){float h=clamp(vP.y,0.,1.);vec3 c=mix(hor,top,pow(h,.45));float s=max(dot(vP,sunD),0.);c+=sunC*(pow(s,700.)*9.+pow(s,12.)*.4+pow(s,3.)*.08);float m=max(dot(vP,-sunD),0.);c+=moonC*(pow(m,1400.)*5.+pow(m,40.)*.1);gl_FragColor=vec4(c,1.);' + post,
  }));
  sky.renderOrder = -2; scene.add(sky);

  const D = { top: col('#2f6bb5'), hor: col('#aecbdc'), dusk: col('#e08848'), ntop: col('#03060d'), nhor: col('#0d1726'), sun: col('#fff1d6'), sunset: col('#ffae66'), moon: col('#9db4ff') };
  const sd = new T.Vector3(), hor = new T.Color(), white = new T.Color(1, 1, 1);
  const NEUTRAALI = col('#5a5f66');
  let valo = 'paiva', tod = 0.2;

  // Pelin updSky(dt) ilman maailma- ja Musta metsä -lisiä (zf = 0)
  function paivitaValo() {
    if (valo === 'neutraali') {
      sky.visible = false; scene.background = NEUTRAALI; scene.fog.density = 0;
      hemi.color.set(0xffffff); hemi.groundColor.copy(col('#3a2f1e')); hemi.intensity = 0.9;
      sun.color.set(0xffffff); sun.intensity = 2.2; sd.set(0.5, 0.8, 0.6).normalize();
      sun.position.copy(sd).multiplyScalar(120); maa.material.color.copy(col('#6b6f73'));
      return;
    }
    sky.visible = true; scene.background = null; maa.material.color.copy(col('#5f8034'));
    const a = tod * TAU, el = Math.sin(a); sd.set(Math.cos(a) * 0.85, el, 0.42).normalize();
    const day = clamp(el * 3.5 + 0.3), dusk = clamp(1 - Math.abs(el) * 3.5);
    skyU.top.value.copy(D.ntop).lerp(D.top, day);
    hor.copy(D.nhor).lerp(D.hor, day).lerp(D.dusk, dusk * 0.65 * clamp(el * 5 + 1));
    skyU.hor.value.copy(hor); skyU.sunD.value.copy(sd);
    skyU.sunC.value.copy(D.sunset).lerp(D.sun, clamp(el * 3)).multiplyScalar(clamp(el * 6 + 0.6));
    skyU.moonC.value.copy(D.moon).multiplyScalar(1 - day);
    scene.fog.color.copy(hor); scene.fog.density = 0.0068 + (1 - day) * 0.009;
    const ld = el > -0.05 ? sd : sd.clone().negate();
    sun.position.copy(ld).multiplyScalar(120); sun.target.position.set(0, 0, 0);
    if (el > -0.05) { sun.intensity = 2.7 * clamp(el * 4 + 0.15); sun.color.copy(D.sunset).lerp(D.sun, clamp(el * 3)); }
    else { sun.intensity = 0.45 * clamp(-el * 4); sun.color.copy(D.moon); }
    hemi.intensity = 0.2 + 0.55 * day; hemi.color.copy(skyU.top.value).lerp(white, 0.45); hemi.groundColor.copy(col('#3a2f1e'));
  }

  /* ---------- maa, ruudukko, mittakaava, suunta ---------- */
  const maa = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: col('#5f8034'), roughness: 0.96 }));
  maa.rotation.x = -PI / 2; maa.receiveShadow = true; scene.add(maa);
  const ruudukko = new T.GridHelper(20, 20, 0xffffff, 0xffffff);
  ruudukko.material.transparent = true; ruudukko.material.opacity = 0.18; ruudukko.material.depthWrite = false;
  ruudukko.position.y = 0.003; scene.add(ruudukko);

  function teksti(txt, koko = 0.12, vari = '#ffffff') {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = 'bold 48px system-ui,sans-serif'; const w = Math.ceil(g.measureText(txt).width) + 24;
    c.width = w; c.height = 64; g.font = 'bold 48px system-ui,sans-serif';
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 4, w, 56);
    g.fillStyle = vari; g.textBaseline = 'middle'; g.fillText(txt, 12, 34);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false }));
    sp.scale.set(koko * w / 64, koko, 1); sp.renderOrder = 10; return sp;
  }

  const mittakaava = new T.Group(); scene.add(mittakaava);
  {
    // Läpinäkyvä pelin viikingin siluetti: samat pivot-korkeudet kuin makeViking()
    const hm = new T.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.22, depthWrite: false, fog: false });
    const h = new T.Group(); h.position.x = -1.2; mittakaava.add(h);
    const osa = (geo, x, y, z) => { const m = new T.Mesh(geo, hm); m.position.set(x, y, z); h.add(m); return m; };
    for (const s of [-1, 1]) {
      osa(new T.CylinderGeometry(0.088, 0.065, 0.9, 10), s * 0.105, 0.5, 0);           // jalka
      osa(new T.BoxGeometry(0.13, 0.1, 0.27), s * 0.105, 0.05, 0.05);                  // saapas (kärki +Z)
      osa(new T.CylinderGeometry(0.068, 0.05, 0.6, 9), s * 0.27, 1.25, 0);             // käsi
    }
    osa(new T.CylinderGeometry(0.21, 0.24, 0.45, 12), 0, 1.0, 0);                       // lantio
    const r = osa(new T.SphereGeometry(0.26, 14, 10), 0, 1.47, 0); r.scale.set(1, 0.9, 0.78); // rinta
    osa(new T.SphereGeometry(0.125, 14, 10), 0, 1.85, 0);                                // pää
    osa(new T.SphereGeometry(0.135, 16, 8, 0, TAU, 0, PI / 2), 0, 1.87, 0);              // kypärä
    osa(new T.ConeGeometry(0.03, 0.08, 6), 0, 1.85, 0.14).rotation.x = PI / 2;          // nenä
    const lbl = teksti('pelin viikinki ≈ 2,0 u', 0.11, '#bfe4ff'); lbl.position.set(-1.2, 2.2, 0); mittakaava.add(lbl);

    // Mittatikku 0–2 u (1 u = 1 m), 1,8 m korostettu
    const tikku = new T.Group(); tikku.position.set(-0.7, 0, 0); mittakaava.add(tikku);
    const tm = new T.MeshBasicMaterial({ color: 0xffe2a6, fog: false });
    const pylv = new T.Mesh(new T.BoxGeometry(0.02, 2.0, 0.02), tm); pylv.position.y = 1.0; tikku.add(pylv);
    for (let i = 0; i <= 20; i++) {
      const y = i / 10, iso = i % 5 === 0;
      const v = new T.Mesh(new T.BoxGeometry(iso ? 0.12 : 0.06, 0.008, 0.008), tm); v.position.set(iso ? 0.05 : 0.03, y, 0); tikku.add(v);
      if (iso && i) { const l = teksti(fi(y, 1) + ' m', 0.07); l.position.set(0.2, y, 0); tikku.add(l); }
    }
    const m18 = new T.Mesh(new T.BoxGeometry(0.22, 0.012, 0.012), new T.MeshBasicMaterial({ color: 0xff7a5a, fog: false })); m18.position.set(0.07, 1.8, 0); tikku.add(m18);
    const l18 = teksti('1,8 m', 0.08, '#ffb09a'); l18.position.set(0.24, 1.8, 0); tikku.add(l18);

    // Suuntanuoli: pelihahmo katsoo +Z
    const nuoli = new T.ArrowHelper(new T.Vector3(0, 0, 1), new T.Vector3(0, 0.02, 0.35), 1.1, 0xe6b65c, 0.25, 0.14);
    nuoli.traverse(o => { if (o.material) { o.material.fog = false; o.material.depthTest = false; o.renderOrder = 5; } });
    mittakaava.add(nuoli);
    const lN = teksti('eteen (+Z)', 0.09, '#e6b65c'); lN.position.set(0, 0.1, 1.6); mittakaava.add(lN);
  }

  /* ---------- kamera ja ohjaus ---------- */
  const ohjaus = new T.OrbitControls(camera, renderer.domElement);
  ohjaus.enableDamping = true; ohjaus.dampingFactor = 0.1; ohjaus.target.set(0, 0.95, 0);
  ohjaus.maxDistance = 60; ohjaus.minDistance = 0.2;
  camera.position.set(2.4, 1.7, 3.4);

  function paaLuu() {
    let l = null;
    // mixamorig:Head / mixamorigHead / Head / head_01 …, ei HeadTop_End eikä headfront
    if (S.malli) S.malli.root.traverse(o => { if (!l && o.isBone && /^(mixamorig[:_]?|.*[_:.])?head(_?0?1)?$/i.test(o.name)) l = o; });
    return l;
  }
  function kamera(tapa) {
    S.lahikuva = tapa === 'kasvot';
    kasvoValo.visible = kasvoTayte.visible = false;
    if (tapa === 'kasvot') {
      const paa = paaLuu();
      if (!paa) { tila('Mallissa ei ole Head-luuta, joten lähikuvaa ei voi tehdä.', true); return; }
      S.malli.root.updateMatrixWorld(true);
      const p = paa.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.07, 0));
      // Kasvojen suunta pään luusta: mallin +Z (eteen) lepoasennossa → luun koordinaatit → maailma.
      // Näin kamera on kasvojen edessä, vaikka klippi kääntäisi päätä tai vartaloa.
      let eteen = new T.Vector3(0, 0, 1).applyQuaternion(S.malli.root.getWorldQuaternion(new T.Quaternion()));
      S.malli.root.traverse(o => {
        const i = o.isSkinnedMesh ? o.skeleton.bones.indexOf(paa) : -1;
        if (i < 0) return;
        const Rb = new T.Quaternion();
        new T.Matrix4().copy(o.skeleton.boneInverses[i]).invert().decompose(new T.Vector3(), Rb, new T.Vector3());
        const e = new T.Vector3(0, 0, 1).applyQuaternion(Rb.invert()).applyQuaternion(paa.getWorldQuaternion(new T.Quaternion()));
        e.y = 0;
        if (e.lengthSq() > 1e-4) eteen = e.normalize();
      });
      const sivu = new T.Vector3().crossVectors(eteen, new T.Vector3(0, 1, 0)).normalize();
      ohjaus.target.copy(p);
      camera.position.copy(p).addScaledVector(eteen, 0.62).addScaledVector(sivu, -0.16).add(new T.Vector3(0, 0.03, 0));
      kasvoValo.position.copy(p).addScaledVector(eteen, 2).addScaledVector(sivu, -1.2).add(new T.Vector3(0, 1.3, 0));
      kasvoTayte.position.copy(p).addScaledVector(eteen, 2).addScaledVector(sivu, 1.6).add(new T.Vector3(0, 0.2, 0));
      kasvoValo.target.position.copy(p); kasvoTayte.target.position.copy(p);
      kasvoValo.visible = kasvoTayte.visible = true;
      ohjaus.update();
      return;
    }
    if (tapa === 'taka' || tapa === 'etu') {
      // Pelin updCam: cam.yaw = 0 → kamera hahmon takana (-Z) ja katsoo +Z
      const yaw = tapa === 'taka' ? 0 : PI, cp = Math.cos(PELIKAMERA.pitch), d = PELIKAMERA.dist, ty = PELIKAMERA.katse;
      camera.position.set(-Math.sin(yaw) * cp * d, ty + Math.sin(PELIKAMERA.pitch) * d, -Math.cos(yaw) * cp * d);
      ohjaus.target.set(Math.sin(yaw) * 0.6, ty, Math.cos(yaw) * 0.6);
    } else if (tapa === 'sivu') {
      const b = mallinLaatikko(), c = b ? b.getCenter(new T.Vector3()) : new T.Vector3(0, 1, 0), k = b ? Math.max(1.5, b.getSize(new T.Vector3()).y) : 2;
      ohjaus.target.copy(c); camera.position.set(c.x + k * 1.9, c.y + 0.2, c.z);
    } else {
      const b = mallinLaatikko(); if (!b) return;
      const c = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() * 0.5 || 1;
      ohjaus.target.copy(c);
      const d = r / Math.sin((camera.fov * PI / 180) / 2) * 1.5;
      camera.position.copy(c).add(new T.Vector3(0.55, 0.35, 0.95).normalize().multiplyScalar(d));
    }
    ohjaus.update();
  }
  // Lukee attribuutin komponentin. r128:n getX ei pura normalisoituja kokonaislukuja
  // (meshopt/KHR_mesh_quantization), joten se tehdään tässä itse.
  const NORMI = new Map([[Int8Array, 127], [Uint8Array, 255], [Int16Array, 32767], [Uint16Array, 65535]]);
  function arvo(attr, i, k, raaka) {
    const x = k === 0 ? attr.getX(i) : k === 1 ? attr.getY(i) : k === 2 ? attr.getZ(i) : attr.getW(i);
    if (raaka || !attr.normalized) return x;
    const n = NORMI.get(attr.array.constructor);
    return n ? Math.max(x / n, -1) : x;
  }
  // Rajauslaatikko nykyisessä asennossa. SkinnedMeshille lasketaan luilla siirretyistä
  // vertekseistä, koska Box3.setFromObject näkee vain raakageometrian: meshopt/KHR_mesh_quantization
  // -pakatuissa hahmoissa se on kvantisoitu (-1…1) ja purku on luiden inverse bind -matriiseissa.
  function mallinLaatikko() {
    if (!S.malli) return null;
    const root = S.malli.root; root.updateMatrixWorld(true);
    const b = new T.Box3(), v = new T.Vector3();
    root.traverse(o => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position; if (!pos) return;
      if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) {
        const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, sk = o.skeleton;
        const mats = sk.bones.map((bn, j) => new T.Matrix4().multiplyMatrices(bn.matrixWorld, sk.boneInverses[j]));
        const kanta = new T.Vector3(), u = new T.Vector3(), w = [0, 0, 0, 0], ix = [0, 0, 0, 0];
        const askel = Math.max(1, Math.floor(pos.count / 40000));
        for (let i = 0; i < pos.count; i += askel) {
          kanta.set(arvo(pos, i, 0), arvo(pos, i, 1), arvo(pos, i, 2)).applyMatrix4(o.bindMatrix);
          let summa = 0;
          for (let k = 0; k < 4; k++) { ix[k] = arvo(si, i, k, true); w[k] = arvo(sw, i, k); summa += w[k]; }
          v.set(0, 0, 0);
          for (let k = 0; k < 4; k++) if (w[k] && mats[ix[k]]) v.addScaledVector(u.copy(kanta).applyMatrix4(mats[ix[k]]), w[k] / (summa || 1));
          b.expandByPoint(v.applyMatrix4(o.bindMatrixInverse).applyMatrix4(o.matrixWorld));
        }
      } else {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      }
    });
    return b.isEmpty() ? null : b;
  }

  /* ---------- lataajat ---------- */
  const loader = new T.GLTFLoader();
  const dekooderit = [];
  if (window.MeshoptDecoder) { loader.setMeshoptDecoder(window.MeshoptDecoder); dekooderit.push('meshopt ✓'); }
  else dekooderit.push('meshopt ✗');
  if (T.DRACOLoader) {
    const draco = new T.DRACOLoader(); draco.setDecoderPath(DRACO_POLKU); loader.setDRACOLoader(draco); dekooderit.push('draco ✓');
  } else dekooderit.push('draco ✗');
  $('dekooderit').textContent = 'Purkajat: ' + dekooderit.join(' · ');

  function tila(txt, virhe) { const e = $('tila'); e.textContent = txt || ''; e.classList.toggle('virhe', !!virhe); }

  // Lukee GLB:n JSON-osan: laajennukset ja kuvien koot tavuina
  function lueGlb(ab) {
    try {
      const dv = new DataView(ab);
      if (dv.getUint32(0, true) !== 0x46546C67) return null;
      const len = dv.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, len)));
      const kuvat = (json.images || []).map((im, i) => {
        const bv = im.bufferView != null ? json.bufferViews[im.bufferView] : null;
        return { nimi: im.name || ('kuva ' + i), tyyppi: im.mimeType || (im.uri ? 'ulkoinen' : '?'), tavut: bv ? bv.byteLength : 0 };
      });
      return { laajennukset: json.extensionsUsed || [], vaaditut: json.extensionsRequired || [], kuvat, generator: (json.asset || {}).generator || '' };
    } catch (e) { return null; }
  }

  function lataaPuskuri(ab, tiedot) {
    tila('Ladataan…');
    const glbInfo = lueGlb(ab);
    try {
      loader.parse(ab, '', gltf => {
        asetaMalli(Object.assign({}, tiedot, { root: gltf.scene, animations: gltf.animations || [], tavut: ab.byteLength, glbInfo }));
        tila('');
      }, err => latausvirhe(err, glbInfo));
    } catch (err) { latausvirhe(err, glbInfo); }
  }
  function latausvirhe(err, glbInfo) {
    console.warn('Mallistudio: lataus epäonnistui', err);
    let viesti = 'Lataus epäonnistui: ' + ((err && err.message) || err);
    if (glbInfo && glbInfo.vaaditut.length) viesti += ' (vaaditut laajennukset: ' + glbInfo.vaaditut.join(', ') + ')';
    tila(viesti, true);
  }
  async function lataaUrl(url, tiedot) {
    tila('Haetaan ' + url + '…');
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      lataaPuskuri(await r.arrayBuffer(), tiedot);
    } catch (err) { tila('Tiedostoa ei saatu: ' + url + ' (' + err.message + ')', true); }
  }

  /* ---------- mallin asetus ---------- */
  const alkuperaiset = new Map();   // materiaalit rautalanka/normaalit-tilaa varten

  function poistaMalli() {
    if (!S.malli) return;
    aseKadesta();
    if (S.mixer) { S.mixer.stopAllAction(); S.mixer.uncacheRoot(S.malli.root); }
    if (S.luuranko) { scene.remove(S.luuranko); S.luuranko = null; }
    scene.remove(S.malli.root);
    S.malli.root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const mats = alkuperaiset.get(o) || o.material;
      if (mats) [].concat(mats).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); });
    });
    alkuperaiset.clear();
    S.malli = null; S.mixer = null; S.toiminnot = []; S.nykyinen = null;
    S.jousi = null; S.kaanto = null; asetaLiike('paikallaan'); $('hahmo').hidden = true;
  }

  function asetaMalli(m) {
    poistaMalli();
    S.malli = m;
    $('tervetuloa').hidden = true;
    m.root.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; alkuperaiset.set(o, o.material); }
    });
    scene.add(m.root);
    $('mallinimi').textContent = m.nimi || m.id || 'Malli';
    $('malliid').value = m.id || '';
    if (m.budjettiAvain) $('budjettivalinta').value = m.budjettiAvain;
    else $('budjettivalinta').value = m.budjetti ? 'manifesti' : 'viikinki';
    if (m.luukartta && $('karttavalinta').querySelector(`option[value="${CSS.escape(String(m.luukartta))}"]`)) $('karttavalinta').value = m.luukartta;
    else if (m.luukartta === 'ei') $('karttavalinta').value = 'ei';
    korostaLista();
    asetaAnimaatiot();
    asetaTila(S.tila);
    paivitaLuuranko();
    paivitaTilastot();
    paivitaLuukartta();
    paivitaHyvaksynta();
    asetaHahmo();
    paivitaAseosio();
    kamera('sovita');
  }

  /* ---------- animaatiot ---------- */
  function asetaAnimaatiot() {
    const lista = $('klipit'); lista.innerHTML = '';
    const anim = S.malli.animations;
    if (!anim.length) { lista.innerHTML = '<p class="pieni">Mallissa ei ole animaatioita.</p>'; return; }
    S.mixer = new T.AnimationMixer(S.malli.root);
    S.toiminnot = anim.map((clip, i) => {
      const a = S.mixer.clipAction(clip);
      const b = document.createElement('button'); b.className = 'klippi';
      b.innerHTML = `<span>${esc(clip.name || 'klippi ' + i)}</span><small>${fi(clip.duration, 2)} s · ${clip.tracks.length} raitaa</small>`;
      b.onclick = () => soita(i); lista.appendChild(b);
      return { clip, a, nappi: b };
    });
    soita(0, true);
  }
  function soita(i, heti) {
    const uusi = S.toiminnot[i]; if (!uusi) return;
    const vanha = S.nykyinen;
    if (vanha === uusi) { uusi.a.reset().play(); return; }
    uusi.a.reset(); uusi.a.enabled = true; uusi.a.setEffectiveWeight(1); uusi.a.setEffectiveTimeScale(1); uusi.a.play();
    if (vanha && !heti && S.haivytys > 0) vanha.a.crossFadeTo(uusi.a, S.haivytys, false);
    else if (vanha) vanha.a.stop();
    S.nykyinen = uusi;
    S.toiminnot.forEach(t => t.nappi.classList.toggle('on', t === uusi));
  }
  $('toista').onclick = () => { S.tauko = !S.tauko; $('toista').textContent = S.tauko ? '▶ Toista' : '⏸ Tauko'; };
  $('nopeus').oninput = e => { S.nopeus = +e.target.value; $('nopeuso').textContent = fi(S.nopeus, 2) + '×'; };
  $('haivytys').oninput = e => { S.haivytys = +e.target.value; $('haivytyso').textContent = fi(S.haivytys, 2) + ' s'; };

  /* ---------- näyttötilat ---------- */
  function asetaTila(t) {
    S.tila = t;
    document.querySelectorAll('#tilavalinta button').forEach(b => b.classList.toggle('on', b.dataset.tila === t));
    if (!S.malli) return;
    S.malli.root.traverse(o => {
      if (!o.isMesh || !alkuperaiset.has(o)) return;
      const alk = alkuperaiset.get(o);
      if (t === 'normaali') { o.material = alk; return; }
      const tee = m => {
        const opt = { skinning: !!o.isSkinnedMesh, morphTargets: !!o.morphTargetInfluences, side: m.side };
        return t === 'rautalanka' ? new T.MeshBasicMaterial(Object.assign(opt, { color: 0x9fe8ff, wireframe: true, fog: false }))
          : new T.MeshNormalMaterial(Object.assign(opt, { morphNormals: !!o.morphTargetInfluences }));
      };
      o.material = Array.isArray(alk) ? alk.map(tee) : tee(alk);
    });
  }
  document.querySelectorAll('#tilavalinta button').forEach(b => b.onclick = () => asetaTila(b.dataset.tila));

  function paivitaLuuranko() {
    if (S.luuranko) { scene.remove(S.luuranko); S.luuranko = null; }
    if (!$('luuranko').checked || !S.malli) return;
    const h = new T.SkeletonHelper(S.malli.root);
    if (!h.bones.length) return;
    h.material.linewidth = 2; h.material.depthTest = false; h.material.fog = false; h.renderOrder = 6;
    S.luuranko = h; scene.add(h);
  }
  $('luuranko').onchange = paivitaLuuranko;
  $('varjot').onchange = e => {
    renderer.shadowMap.enabled = e.target.checked; sun.castShadow = e.target.checked;
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  };
  $('ruudukko').onchange = e => ruudukko.visible = e.target.checked;
  $('mittakaava').onchange = e => mittakaava.visible = e.target.checked;

  const TOD = { paiva: 0.2, ilta: 0.47, yo: 0.75 };
  function asetaValo(v) {
    valo = v;
    if (TOD[v] != null) { tod = TOD[v]; $('tod').value = tod; }
    document.querySelectorAll('#valovalinta button').forEach(b => b.classList.toggle('on', b.dataset.valo === v));
    $('todo').textContent = valo === 'neutraali' ? '–' : kello(tod);
    paivitaValo();
  }
  const kello = t => { const h = (t * 24 + 6) % 24; return String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0'); };
  document.querySelectorAll('#valovalinta button').forEach(b => b.onclick = () => asetaValo(b.dataset.valo));
  $('tod').oninput = e => { tod = +e.target.value; valo = 'oma'; document.querySelectorAll('#valovalinta button').forEach(b => b.classList.remove('on')); $('todo').textContent = kello(tod); paivitaValo(); };
  document.querySelectorAll('#kamerapalkki button').forEach(b => b.onclick = () => kamera(b.dataset.kamera));

  /* ---------- tilastot ---------- */
  function budjetti() {
    const k = $('budjettivalinta').value;
    if (k === 'manifesti') return (S.malli && S.malli.budjetti) || BUDJETIT.viikinki;
    return BUDJETIT[k] || BUDJETIT.viikinki;
  }
  function analysoi() {
    const m = S.malli, r = { kolmiot: 0, verteksit: 0, meshit: 0, piirtokutsut: 0, materiaalit: new Set(), tekstuurit: new Map(), luut: new Set(), morf: 0, _pos: new Set() };
    m.root.traverse(o => {
      if (o.isBone) r.luut.add(o);
      if (o.isSkinnedMesh && o.skeleton) o.skeleton.bones.forEach(b => r.luut.add(b));
      if (!o.isMesh) return;
      const g = o.geometry, n = o.isInstancedMesh ? o.count : 1;
      const tri = (g.index ? g.index.count : g.attributes.position.count) / 3;
      r.kolmiot += tri * n; r.meshit++;
      // GLTFLoader jakaa monimateriaaliset primitiivit meshehin, jotka käyttävät samaa verteksipuskuria
      if (!r._pos.has(g.attributes.position)) { r._pos.add(g.attributes.position); r.verteksit += g.attributes.position.count * n; }
      const mats = [].concat(alkuperaiset.get(o) || o.material);
      r.piirtokutsut += Array.isArray(alkuperaiset.get(o) || o.material) && g.groups.length ? g.groups.length : 1;
      if (g.morphAttributes && g.morphAttributes.position) r.morf += g.morphAttributes.position.length;
      mats.forEach(mt => {
        r.materiaalit.add(mt);
        for (const k in mt) {
          const t = mt[k];
          if (t && t.isTexture && t.image) {
            const im = t.image, w = im.width || im.videoWidth || 0, h = im.height || im.videoHeight || 0;
            const e = r.tekstuurit.get(t) || { nimi: t.name || '', w, h, paikat: new Set() };
            e.paikat.add(k); r.tekstuurit.set(t, e);
          }
        }
      });
    });
    return r;
  }
  function paivitaTilastot() {
    const taulu = $('tilastot'), lisa = $('lisatiedot');
    if (!S.malli) { taulu.innerHTML = ''; lisa.innerHTML = ''; return; }
    const r = analysoi(), b = budjetti(), m = S.malli;
    const maxTex = [...r.tekstuurit.values()].reduce((a, t) => Math.max(a, t.w, t.h), 0);
    const texMuisti = [...r.tekstuurit.values()].reduce((a, t) => a + t.w * t.h * 4 * 1.33, 0);
    const kt = m.tavut != null ? m.tavut / 1024 : null;
    const rivit = [];
    const rivi = (nimi, arvo, raja, ok, selite) => rivit.push(`<tr><td>${nimi}</td><td class="arvo ${ok == null ? '' : ok ? 'ok' : 'bad'}">${arvo}</td><td class="raja">${raja || ''}</td></tr>` + (selite ? `<tr><td colspan="3" class="pieni">${selite}</td></tr>` : ''));
    const vrt = (arvo, raja) => raja == null ? null : arvo <= raja;
    rivi('Kolmiot', fi(r.kolmiot), b.kolmiot ? '≤ ' + fi(b.kolmiot) : '', vrt(r.kolmiot, b.kolmiot));
    rivi('Verteksit', fi(r.verteksit), '', null);
    rivi('Piirtokutsut', fi(r.piirtokutsut), b.piirtokutsut ? '≤ ' + b.piirtokutsut : 'vähemmän = parempi', b.piirtokutsut ? vrt(r.piirtokutsut, b.piirtokutsut) : null);
    rivi('Materiaalit', fi(r.materiaalit.size), b.materiaalit ? '≤ ' + b.materiaalit : '', b.materiaalit ? vrt(r.materiaalit.size, b.materiaalit) : null);
    rivi('Tekstuurit', r.tekstuurit.size ? `${r.tekstuurit.size} (suurin ${maxTex}²)` : '0', b.tekstuuri ? '≤ ' + b.tekstuuri + '²' : '', r.tekstuurit.size ? vrt(maxTex, b.tekstuuri) : null);
    rivi('Tiedosto', kt == null ? '– (ei tiedostoa)' : fi(kt, 0) + ' kt', b.kt ? '≤ ' + fi(b.kt) + ' kt' : '', kt == null ? null : vrt(kt, b.kt));
    rivi('Luut', fi(r.luut.size), b.luut ? '≤ ' + b.luut : '', b.luut ? vrt(r.luut.size, b.luut) : null);
    rivi('Animaatiot', fi(m.animations.length), '', m.animations.length ? null : (m.tyyppi === 'hahmo' ? false : null));
    if (r.morf) rivi('Morph-kohteet', fi(r.morf), '', null);
    taulu.innerHTML = rivit.join('');
    // lisätiedot
    const osat = [];
    osat.push(`<div>Meshit: ${r.meshit} · Näytönohjaimen muisti tekstuureille ≈ ${fi(texMuisti / 1048576, 1)} Mt</div>`);
    for (const t of r.tekstuurit.values()) osat.push(`<div>🖼 ${esc(t.nimi || 'nimetön')} · ${t.w}×${t.h} · ${[...t.paikat].join(', ')}</div>`);
    const gi = m.glbInfo;
    if (gi) {
      gi.kuvat.forEach(k => osat.push(`<div>📦 ${esc(k.nimi)} · ${esc(k.tyyppi)} · ${fi(k.tavut / 1024, 0)} kt GLB:ssä</div>`));
      osat.push(`<div>Laajennukset: ${gi.laajennukset.length ? gi.laajennukset.map(esc).join(', ') : 'ei'}</div>`);
      if (gi.generator) osat.push(`<div>Tekijä-ohjelma: ${esc(gi.generator)}</div>`);
    } else osat.push('<div>Ohjelmallinen malli (ei GLB-tiedostoa).</div>');
    lisa.innerHTML = osat.join('');
    S.budjettiOk = vrt(r.kolmiot, b.kolmiot) !== false && (!r.tekstuurit.size || vrt(maxTex, b.tekstuuri) !== false) && (kt == null || vrt(kt, b.kt) !== false);
    S.budjettiTiedostoOk = kt != null;
    // mitat
    const bb = mallinLaatikko();
    if (bb) {
      const s = bb.getSize(new T.Vector3());
      const korkeus = s.y, suhde = korkeus / VIIKINKI_KORKEUS;
      $('mitat').innerHTML = `Mitat ${fi(s.x, 2)} × ${fi(s.y, 2)} × ${fi(s.z, 2)} u (L × K × S) · pohja y = ${fi(bb.min.y, 2)}` +
        (m.tyyppi === 'hahmo' || !m.tyyppi ? `<br>Korkeus on ${fi(suhde * 100, 0)} % pelin viikingistä (${fi(VIIKINKI_KORKEUS, 1)} u).` : '') +
        (Math.abs(bb.min.y) > 0.05 ? '<br><span class="warn">Malli ei seiso maassa (y = 0). Tarkista pivot.</span>' : '');
    }
  }
  $('budjettivalinta').onchange = () => { paivitaTilastot(); paivitaHyvaksynta(); };

  /* ---------- luukartta ---------- */
  const puhdas = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  function etsiLuu(luut, nimi, etuliitteet = []) {
    if (!nimi || typeof nimi !== 'string') return null;
    const kohde = puhdas(nimi);
    const pois = etuliitteet.map(puhdas).filter(Boolean);
    // 1) täsmälleen, 2) GLTFLoaderin siistimä nimi (esim. "mixamorig:Hips" → "mixamorigHips"), 3) etuliite pois
    return luut.find(b => b.name === nimi)
      || luut.find(b => b.name === T.PropertyBinding.sanitizeNodeName(nimi))
      || luut.find(b => puhdas(b.name) === kohde)
      || luut.find(b => { const p = puhdas(b.name); return pois.some(e => p.startsWith(e) && p.slice(e.length) === kohde); })
      || luut.find(b => { const p = puhdas(b.name); return p.endsWith(kohde) && /^(mixamorig\d*|armature|bip\d*|def|rig|character)?$/.test(p.slice(0, p.length - kohde.length)); })
      || null;
  }
  // Ensimmäinen ehdokasnimi, jolle löytyy luu: [nimi, luu] tai [ensimmäinen nimi, null]
  function etsiEhdokas(luut, ehdokkaat, etuliitteet) {
    for (const n of ehdokkaat) { const b = etsiLuu(luut, n, etuliitteet); if (b) return [n, b]; }
    return [ehdokkaat[0] || null, null];
  }
  // luukartat.json: uusi muoto {kartta, vaihtoehdot, etuliitteet, tarkistettu} tai vanha litteä {pivot: luu}
  const onUusiKartta = k => !!k && typeof k.kartta === 'object' && k.kartta !== null;
  function kaikkiLuut() {
    const s = new Set();
    if (S.malli) S.malli.root.traverse(o => { if (o.isBone) s.add(o); if (o.isSkinnedMesh && o.skeleton) o.skeleton.bones.forEach(b => s.add(b)); });
    return [...s];
  }
  // Kartan arvot voivat olla merkkijonoja, listoja tai sisäkkäisiä olioita (nelijalkaiset: legs[i].u…)
  function litista(obj, et = '', ulos = []) {
    if (typeof obj === 'string') ulos.push([et, obj]);
    else if (Array.isArray(obj)) obj.forEach((v, i) => litista(v, et + '[' + i + ']', ulos));
    else if (obj && typeof obj === 'object') for (const k in obj) { if (k.startsWith('_')) continue; litista(obj[k], et ? et + '.' + k : k, ulos); }
    return ulos;
  }
  function paivitaLuukartta() {
    const taulu = $('luutaulu'), avain = $('karttavalinta').value, luut = kaikkiLuut();
    $('luulista').textContent = luut.length ? luut.map(b => b.name).join(', ') : 'Mallissa ei ole luita.';
    S.karttaOk = null;
    if (!S.malli) { taulu.innerHTML = ''; return; }
    if (avain === 'ei') { taulu.innerHTML = '<tr><td colspan="3">Malli ei tarvitse luukarttaa.</td></tr>'; S.karttaOk = true; return; }
    const kartta = (S.kartat || {})[avain];
    if (!kartta) { taulu.innerHTML = '<tr><td colspan="3">Valitse kartta.</td></tr>'; return; }
    const uusi = onUusiKartta(kartta);
    const etuliitteet = uusi && Array.isArray(kartta.etuliitteet) ? kartta.etuliitteet.filter(e => typeof e === 'string') : [];
    // parit: [pivot, [ehdokasnimet]]
    let parit;
    if (uusi) {
      const vaiht = kartta.vaihtoehdot && typeof kartta.vaihtoehdot === 'object' ? kartta.vaihtoehdot : {};
      parit = Object.keys(kartta.kartta).map(p => [p, [kartta.kartta[p]].concat(Array.isArray(vaiht[p]) ? vaiht[p] : []).filter(n => typeof n === 'string' && n)]);
      if (!parit.length) {
        taulu.innerHTML = '<tr><td colspan="3">Luukartta on vielä tyhjä. Se täytetään, kun ensimmäinen tällainen malli tehdään.</td></tr>';
        return;
      }
    } else parit = litista(kartta).map(([p, n]) => [p, [n]]);
    if (avain === 'humanoidi') {
      // näytetään aina kaikki pelin pivotit, myös ne, jotka kartasta puuttuvat
      const m = new Map(parit); parit = PIVOTIT.map(p => [p, m.get(p) || []]).concat(parit.filter(([k]) => !PIVOTIT.includes(k)));
    }
    if (uusi && kartta.tarkistettu === false) $('karttalahde').textContent = S.karttaLahde + ' Tätä karttaa ei ole vielä tarkistettu oikealla mallilla.';
    else $('karttalahde').textContent = S.karttaLahde;
    let puuttuu = 0;
    taulu.innerHTML = parit.map(([pivot, ehdokkaat]) => {
      const [nimi, b] = etsiEhdokas(luut, ehdokkaat, etuliitteet); if (!b) puuttuu++;
      const sel = PIVOTSELITE[pivot] ? ` <span class="pieni">${PIVOTSELITE[pivot]}</span>` : '';
      const loyt = b ? (b.name === nimi ? esc(b.name) : `${esc(nimi)} <span class="pieni">→ ${esc(b.name)}</span>`) : (nimi ? esc(nimi) : '<span class="pieni">ei kartassa</span>');
      return `<tr><td>${esc(pivot)}${sel}</td><td>${loyt}</td><td class="arvo ${b ? 'ok' : 'bad'}">${b ? '✓' : '✗'}</td></tr>`;
    }).join('') + `<tr><td colspan="3" class="${puuttuu ? 'bad' : 'ok'}">${puuttuu ? puuttuu + ' luuta puuttuu' : 'Kaikki luut löytyivät ✓'}</td></tr>`;
    S.karttaOk = puuttuu === 0;
  }
  $('karttavalinta').onchange = () => { paivitaLuukartta(); paivitaHyvaksynta(); };

  /* ---------- hyväksyntä ---------- */
  const TARKISTUS = [
    ['valo', 'Näyttää hyvältä pelin valossa', 'Kokeile päivä, ilta ja yö.'],
    ['mittakaava', 'Mittakaava oikein', 'Vertaa pelin viikinkiin ja mittatikkuun.'],
    ['suunta', 'Kasvot oikeaan suuntaan', 'Kasvot kohti kultaista nuolta (+Z).'],
    ['animaatiot', 'Animaatiot toimivat', 'Kokeile jokainen klippi ja häivytys.'],
    ['budjetti', 'Budjetti vihreä', null, 'auto'],
    ['luukartta', 'Luukartta kunnossa', null, 'auto'],
  ];
  // Arviodokumentin id: sama kuin db-polun segmentti arviot/<id>
  const puhdasId = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const nykyinenId = () => S.malli ? puhdasId($('malliid').value || S.malli.id) : '';
  function tarkistusAvain() { const m = S.malli; return m ? 'mallistudio:' + ($('malliid').value || m.id || 'nimeton') + ':' + (m.tavut || 0) : null; }
  function lueRastit() {
    try { const v = JSON.parse(localStorage.getItem(tarkistusAvain()) || '{}'); return v && typeof v === 'object' ? v : {}; }
    catch (e) { return {}; }   // ei localStoragea
  }
  // Tarkistusten tila: { arvot: {valo: true, ...}, kaikki }
  function tarkistukset() {
    const rastit = lueRastit(), arvot = {};
    for (const [k, , , auto] of TARKISTUS) {
      arvot[k] = auto ? !!(k === 'budjetti' ? (S.malli && S.budjettiOk && S.budjettiTiedostoOk) : S.karttaOk) : !!rastit[k];
    }
    return { arvot, kaikki: !!S.malli && Object.values(arvot).every(Boolean) };
  }
  function paivitaHyvaksynta() {
    const ul = $('tarkistus'), avain = tarkistusAvain(), rastit = lueRastit();
    ul.innerHTML = '';
    const { arvot, kaikki } = tarkistukset();
    for (const [k, otsikko, selite, auto] of TARKISTUS) {
      const li = document.createElement('li'), cb = document.createElement('input'); cb.type = 'checkbox';
      let autoTxt = '';
      if (auto) {
        cb.checked = arvot[k]; cb.disabled = true;
        autoTxt = `<span class="auto ${arvot[k] ? 'ok' : 'bad'}">${arvot[k] ? 'automaattinen ✓' : k === 'budjetti' && S.malli && S.budjettiOk && !S.budjettiTiedostoOk ? 'ei tiedostoa' : 'automaattinen ✗'}</span>`;
      } else {
        cb.checked = arvot[k]; cb.disabled = !S.malli;
        cb.onchange = () => { rastit[k] = cb.checked; try { localStorage.setItem(avain, JSON.stringify(rastit)); } catch (e) { /* ei */ } paivitaHyvaksynta(); };
      }
      const teksti = document.createElement('div'); teksti.innerHTML = esc(otsikko) + (selite ? `<small>${esc(selite)}</small>` : '');
      li.append(cb, teksti); if (autoTxt) li.insertAdjacentHTML('beforeend', autoTxt);
      teksti.onclick = () => { if (!cb.disabled) { cb.checked = !cb.checked; cb.onchange(); } };
      ul.appendChild(li);
    }
    const id = nykyinenId();
    const e = $('hyvaksyntatila');
    if (!S.malli) { e.textContent = 'Valitse malli.'; e.className = 'pieni'; }
    else if (!S.malli.tavut) { e.textContent = 'Ohjelmallista testimallia ei voi arvioida. Valitse malli listasta.'; e.className = 'pieni'; }
    else if (!id) { e.textContent = 'Anna mallille id.'; e.className = 'pieni'; }
    else if (S.malli.tila === 'hyvaksytty') { e.textContent = 'Tämä malli on jo hyväksytty peliin ✓'; e.className = 'pieni valmis'; }
    else if (kaikki) { e.textContent = 'Kaikki kohdat kunnossa! Voit hyväksyä mallin.'; e.className = 'pieni valmis'; }
    else { e.textContent = 'Rastita kaikki kohdat, niin voit hyväksyä. Korjausta voit pyytää aina.'; e.className = 'pieni'; }
    paivitaArvio();
  }
  $('malliid').oninput = paivitaHyvaksynta;

  /* ---------- arviot: claude.ai-artifaktin db tai localStorage ----------
   * Artifaktissa arvio tallentuu dokumenttiin arviot/<id>, josta Claude lukee sen.
   * Paikallisesti (db puuttuu) arvio tallentuu vain tämän selaimen localStorageen.
   * Tallennettuja arvoja ei koskaan laiteta innerHTML:ään. */
  const A = {
    tila: 'odottaa',      // 'odottaa' (claude.use kesken) | 'db' | 'paikallinen'
    db: null, arviot: new Map(), kirjoittaa: new Set(), kuittaus: null, huom: '',
  };
  const LS_ARVIO = 'mallistudio:arvio:';
  function lataaPaikallisetArviot() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(LS_ARVIO)) continue;
        const v = JSON.parse(localStorage.getItem(k));
        if (v && typeof v === 'object') A.arviot.set(k.slice(LS_ARVIO.length), v);
      }
    } catch (e) { /* ei localStoragea */ }
  }
  function kaytaPaikallista() {
    if (A.tila !== 'odottaa') return;
    A.tila = 'paikallinen'; lataaPaikallisetArviot(); arviotMuuttuivat();
  }
  function kaytaDb(db) {
    if (A.tila === 'db') return;
    A.tila = 'db'; A.db = db; A.arviot.clear(); A.huom = '';
    let vahvistettu = false;
    const ajastin = setTimeout(() => {
      if (vahvistettu) return;
      A.huom = 'Tallennettuja arvioita ei saatu vielä haettua. Yritetään taustalla.'; arviotMuuttuivat();
    }, 10000);
    // Yksi tilaus koko kokoelmalle: näin jokainen arviot/<id> tilataan vain kerran.
    try {
      db.collection('arviot').onSnapshot(snap => {
        A.arviot.clear();
        for (const d of snap.docs) if (d.exists) A.arviot.set(d.id, Object.assign({}, d.data()));
        if (!snap.metadata || !snap.metadata.fromCache) { vahvistettu = true; clearTimeout(ajastin); A.huom = ''; }
        arviotMuuttuivat();
      }, err => {
        clearTimeout(ajastin); console.warn('Mallistudio: arvioiden luku epäonnistui', err);
        A.huom = 'Tallennettuja arvioita ei voitu lukea.'; arviotMuuttuivat();
      });
    } catch (err) {
      clearTimeout(ajastin); console.warn('Mallistudio: arvioiden tilaus epäonnistui', err);
      A.huom = 'Tallennettuja arvioita ei voitu lukea.';
    }
    arviotMuuttuivat();
  }
  // Piirretään sivu heti; napit otetaan käyttöön, kun db saapuu (tai 10 s kuluttua paikallisena).
  function yhdistaDb() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') { kaytaPaikallista(); return; }
    const aikaraja = setTimeout(kaytaPaikallista, 10000);
    let lupaus;
    try { lupaus = Promise.resolve(c.use('db')); } catch (e) { lupaus = Promise.resolve(null); }
    lupaus.then(db => { clearTimeout(aikaraja); if (db) kaytaDb(db); else kaytaPaikallista(); },
      err => { clearTimeout(aikaraja); console.warn('Mallistudio: db ei käytettävissä', err); kaytaPaikallista(); });
  }

  function arviotMuuttuivat() { paivitaPaatosmerkit(); paivitaArvio(); }
  function paivitaPaatosmerkit() {
    document.querySelectorAll('.malli').forEach(b => {
      const s = b.querySelector('.paatos'); if (!s) return;
      const a = A.arviot.get(puhdasId(b.dataset.id));
      s.textContent = !a ? '' : a.paatos === 'hyvaksytty' ? '✅' : a.paatos === 'korjattavaa' ? '🔧' : '';
      s.title = !a ? '' : a.paatos === 'hyvaksytty' ? 'Hyväksytty peliin' : 'Korjausta pyydetty';
    });
  }
  const PAATOKSET = { hyvaksytty: '✅ Hyväksytty peliin', korjattavaa: '🔧 Korjausta pyydetty' };
  function aikaTekstina(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function paivitaArvio() {
    const id = nykyinenId(), m = S.malli;
    const voi = !!(m && m.tavut && id) && A.tila !== 'odottaa' && !A.kirjoittaa.has(id);
    $('korjaus').disabled = !voi;
    $('hyvaksy').disabled = !voi || !tarkistukset().kaikki;
    $('hyvaksy').title = $('hyvaksy').disabled && voi ? 'Rastita ensin kaikki kohdat.' : '';
    // yhteyden tila
    const y = $('yhteys');
    if (A.tila === 'odottaa') { y.textContent = 'Yhdistetään tallennukseen…'; y.className = 'pieni'; }
    else if (A.tila === 'paikallinen') { y.textContent = 'Tallennus Claudelle toimii vain studion linkissä. Täällä arvio tallentuu vain tähän selaimeen.'; y.className = 'pieni warn'; }
    else { y.textContent = A.huom; y.className = 'pieni warn'; }
    // kuittaus viimeisimmästä tallennuksesta
    const k = $('kuittaus'), kt = A.kuittaus && A.kuittaus.id === id ? A.kuittaus : null;
    k.hidden = !kt; k.textContent = '';
    if (kt) {
      k.className = 'kuittaus' + (kt.virhe ? ' virhe' : '');
      k.append(kt.teksti);
      if (kt.lisa) { const s = document.createElement('small'); s.textContent = kt.lisa; k.appendChild(s); }
    }
    // aiempi tallennettu arvio
    const a = id ? A.arviot.get(id) : null;
    $('aiempi').hidden = !a;
    if (a) {
      $('aiempipaatos').textContent = PAATOKSET[a.paatos] || String(a.paatos || '?');
      const aika = aikaTekstina(a.aika);
      $('aiempiaika').textContent = aika ? 'Tallennettu ' + aika : '';
      $('aiempipalaute').textContent = typeof a.palaute === 'string' && a.palaute ? a.palaute : '(ei palautetta)';
      const muuttunut = m && m.tavut && typeof a.koko_kt === 'number' && a.koko_kt !== Math.round(m.tavut / 1024);
      $('aiempihuom').hidden = !muuttunut;
      $('aiempihuom').textContent = muuttunut ? 'Malli on muuttunut tämän arvion jälkeen (' + fi(a.koko_kt) + ' kt → ' + fi(Math.round(m.tavut / 1024)) + ' kt).' : '';
    }
  }

  async function tallennaArvio(paatos) {
    const m = S.malli, id = nykyinenId();
    if (!m || !m.tavut || !id || A.tila === 'odottaa' || A.kirjoittaa.has(id)) return;
    const palaute = $('palaute').value.trim();
    if (paatos === 'korjattavaa' && !palaute) {
      A.kuittaus = { id, teksti: 'Kirjoita ensin laatikkoon, mitä pitäisi korjata.', virhe: true };
      paivitaArvio(); $('palaute').focus(); return;
    }
    const t = tarkistukset();
    if (paatos === 'hyvaksytty' && !t.kaikki) return;
    const arvio = {
      id, paatos, palaute, tarkistukset: t.arvot,
      tiedosto: m.lahde || m.tiedostonimi || null,
      koko_kt: Math.round(m.tavut / 1024),
      aika: new Date().toISOString(),
    };
    A.kirjoittaa.add(id); A.kuittaus = null; paivitaArvio();
    try {
      if (A.tila === 'db') await A.db.doc('arviot/' + id).set(arvio);
      else localStorage.setItem(LS_ARVIO + id, JSON.stringify(arvio));
      A.arviot.set(id, arvio);
      $('palaute').value = '';
      A.kuittaus = { id, teksti: 'Tallennettu! Kerro Claudelle chatissa, niin malli viedään peliin tai korjataan.',
        lisa: A.tila === 'db' ? '' : 'Huom: Tallennus Claudelle toimii vain studion linkissä. Tämä arvio tallentui vain tähän selaimeen.' };
    } catch (err) {
      console.warn('Mallistudio: tallennus epäonnistui', err);
      A.kuittaus = { id, virhe: true, teksti: 'Tallennus ei onnistunut. Yritä hetken päästä uudelleen.',
        lisa: err && err.code === 'invalid_argument' ? 'Sinulla ei ehkä ole oikeutta tallentaa tähän studioon.' : '' };
    } finally {
      A.kirjoittaa.delete(id); arviotMuuttuivat();
    }
  }
  $('hyvaksy').onclick = () => tallennaArvio('hyvaksytty');
  $('korjaus').onclick = () => tallennaArvio('korjattavaa');

  /* ---------- mallilista ja tiedostot ---------- */
  const TILAT = { suunnitteilla: 'suunnitteilla', staging: 'tarkistettavana', hyvaksytty: 'hyväksytty' };
  function piirraLista() {
    const el = $('mallilista');
    if (!S.manifesti) { el.innerHTML = '<p class="pieni">Manifestia (assets/manifest.json) ei löytynyt. Raahaa .glb-tiedosto tai kokeile testimallia.</p>'; return; }
    const mallit = S.manifesti.mallit || [];
    if (!mallit.length) { el.innerHTML = '<p class="pieni">Manifestissa ei ole vielä malleja.</p>'; return; }
    el.innerHTML = '';
    // Aseet ja kilvet (id ase-*) omana ryhmänään listan lopussa
    const onAseId = m => /^ase-/.test(m.id || '');
    const jarjestys = mallit.filter(m => !onAseId(m)).concat(mallit.filter(onAseId));
    for (const m of jarjestys) {
      if (onAseId(m) && !el.querySelector('.ryhma')) { const h = document.createElement('h3'); h.className = 'ryhma'; h.textContent = 'Aseet'; el.appendChild(h); }
      const b = document.createElement('button'); b.className = 'malli'; b.dataset.id = m.id;
      const t = m.tila || 'suunnitteilla';
      b.innerHTML = `<b><span class="paatos"></span>${esc(m.nimi || m.id)}</b><span class="merkki t-${esc(t)}">${esc(TILAT[t] || t)}</span><small>${esc(m.id)}${m.tiedosto ? '' : ' · ei tiedostoa'}</small>`;
      b.title = m.tiedosto || 'Tiedostoa ei ole vielä';
      if (!m.tiedosto) b.disabled = true;
      b.onclick = () => lataaUrl((S.blobit && typeof S.blobit[m.tiedosto] === 'string' && S.blobit[m.tiedosto].startsWith('/_blob/')) ? S.blobit[m.tiedosto] : (POHJA || '') + m.tiedosto, { id: m.id, nimi: m.nimi, tyyppi: m.tyyppi, tila: t, budjetti: m.budjetti, luukartta: m.luukartta, lahde: m.tiedosto, budjettiAvain: 'manifesti' });
      el.appendChild(b);
    }
    korostaLista(); paivitaPaatosmerkit();
  }
  function korostaLista() { document.querySelectorAll('.malli').forEach(b => b.classList.toggle('valittu', !!S.malli && b.dataset.id === S.malli.id && !!S.malli.lahde)); }

  function lataaTiedosto(f) {
    if (!f) return;
    if (!/\.glb$/i.test(f.name)) { tila('Vain .glb-tiedostot käyvät (yksi tiedosto, jossa kaikki mukana).', true); return; }
    const id = f.name.replace(/\.glb$/i, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const mm = S.manifesti && (S.manifesti.mallit || []).find(m => m.id === id);
    const r = new FileReader();
    r.onload = () => lataaPuskuri(r.result, mm ? { id, nimi: mm.nimi + ' (oma tiedosto)', tyyppi: mm.tyyppi, tila: mm.tila, budjetti: mm.budjetti, luukartta: mm.luukartta, budjettiAvain: 'manifesti', tiedostonimi: f.name }
      : { id, nimi: f.name, tiedostonimi: f.name, tyyppi: null, tila: null, budjetti: null, luukartta: 'humanoidi', budjettiAvain: $('budjettivalinta').value === 'manifesti' ? 'viikinki' : $('budjettivalinta').value });
    r.readAsArrayBuffer(f);
  }
  $('tiedosto').onchange = e => { lataaTiedosto(e.target.files[0]); e.target.value = ''; };
  let raahaus = 0;
  addEventListener('dragenter', e => { e.preventDefault(); raahaus++; document.body.classList.add('raahaus'); });
  addEventListener('dragleave', () => { if (--raahaus <= 0) { raahaus = 0; document.body.classList.remove('raahaus'); } });
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); raahaus = 0; document.body.classList.remove('raahaus'); lataaTiedosto(e.dataTransfer.files[0]); });

  $('testimalli').onclick = () => {
    const t = window.rakennaTestimalli();
    asetaMalli({ id: 'testimalli', nimi: 'Testimalli (ohjelmallinen)', tyyppi: 'hahmo', tila: null, budjetti: null, luukartta: 'humanoidi',
      root: t.scene, animations: t.animations, tavut: null, glbInfo: null, budjettiAvain: 'viikinki' });
  };
  document.querySelectorAll('.testitiedosto').forEach(b => b.onclick = () =>
    lataaUrl(b.dataset.polku, { id: 'testi', nimi: 'Testitiedosto: ' + b.dataset.polku.split('/').pop(), tiedostonimi: 'tools/mallistudio/' + b.dataset.polku, tyyppi: 'hahmo', luukartta: 'humanoidi', budjettiAvain: 'viikinki' }));

  // Vie nykyinen testimalli .glb:ksi (GLTFExporter r128)
  function vieGlb() {
    return new Promise((ok, virhe) => {
      const t = window.rakennaTestimalli();
      try {
        new T.GLTFExporter().parse(t.scene, ok, { binary: true, animations: t.animations, onlyVisible: true });
      } catch (e) { virhe(e); }
    });
  }
  $('vieglb').onclick = async () => {
    try {
      const ab = await vieGlb();
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ab], { type: 'model/gltf-binary' }));
      a.download = 'testi.glb'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      tila('Testimalli viety (' + fi(ab.byteLength / 1024, 0) + ' kt)');
    } catch (e) { tila('Vienti epäonnistui: ' + e.message, true); }
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- manifesti ja luukartat (vapaaehtoiset) ---------- */
  async function haeJson(url) {
    try { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) return null; return await r.json(); }
    catch (e) { return null; }
  }
  // Kokeilee pohjat järjestyksessä: [json, pohja] tai [null, null]
  async function haeEnsimmainen(polku, kelpaa) {
    for (const p of POHJAT) { const j = await haeJson(p + polku); if (j && kelpaa(j)) return [j, p]; }
    return [null, null];
  }
  const onKartta = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function piirraKartat() {
    const sel = $('karttavalinta'), ennen = sel.value;
    sel.innerHTML = Object.keys(S.kartat).filter(k => !k.startsWith('_') && onKartta(S.kartat[k])).map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('') + '<option value="ei">ei luita</option>';
    sel.value = ennen && sel.querySelector(`option[value="${CSS.escape(ennen)}"]`) ? ennen : 'humanoidi';
    $('karttalahde').textContent = S.karttaLahde;
  }
  function piirraBudjetit() {
    $('budjettivalinta').innerHTML = '<option value="manifesti">Manifestista (mallin oma)</option>' +
      Object.entries(BUDJETIT).map(([k, b]) => `<option value="${k}">${esc(b.nimi)}: ${fi(b.kolmiot)} kolm.</option>`).join('');
    $('budjettivalinta').value = 'viikinki';
  }
  async function alusta() {
    piirraBudjetit();
    S.kartat = OLETUSKARTAT; S.karttaLahde = 'Sisäänrakennettu Mixamo-kartta (tools/putki/luukartat.json puuttuu).';
    piirraKartat();
    piirraLista();
    paivitaHyvaksynta();
    const [man, pohja] = await haeEnsimmainen(MANIFESTI, j => Array.isArray(j.mallit));
    POHJA = pohja;
    if (man) S.manifesti = man;
    // Testitiedostot (testi/*.glb) ja .glb-vienti ovat vain paikallista kehitystä varten:
    // artifaktissa (pohja = juuri) testi-GLB:itä ei julkaista eikä lataus tiedostoksi toimi.
    const artifakti = POHJA === '';
    $('testitiedostot').hidden = artifakti; $('vieglb').hidden = artifakti;
    // Artifakti ei jaa .glb-tiedostoja suoraan: mallit ladataan sinne assets-tiedostoina (/_blob/<id>),
    // ja blobit.json kertoo, mikä repopolku vastaa mitäkin blob-osoitetta. Paikallisesti käytetään repopolkua.
    if (artifakti) { const b = await haeJson('blobit.json'); if (b && typeof b === 'object') S.blobit = b; }
    const [kar] = POHJA != null ? [await haeJson(POHJA + LUUKARTAT)] : await haeEnsimmainen(LUUKARTAT, onKartta);
    if (onKartta(kar)) { S.kartat = Object.assign({}, OLETUSKARTAT, kar); S.karttaLahde = 'Kartat: tools/putki/luukartat.json.'; }
    piirraKartat(); piirraLista();
    if (S.malli) { paivitaLuukartta(); paivitaHyvaksynta(); }
  }

  /* ---------- hahmo: jousiluut, kasvot, liiketesti ---------- */
  // Jousiluut ja kasvot käyttävät pelin src/jousiluut.js:ää (window.luoJousiluut), kun se on latautunut.
  function asetaHahmo() {
    const m = S.malli; if (!m) return;
    S.jousi = window.luoJousiluut ? window.luoJousiluut(m.root) : null;
    S.rapytys = window.luoRapytys ? window.luoRapytys(Math.random()) : null;
    const j = S.jousi, avaimet = j ? j.muotoavaimet : [];
    const onKasvot = !!j && (avaimet.length > 0 || (j.asetukset && j.asetukset.silmat));
    const onJouset = !!j && j.nivelia > 0;
    const onAsusteet = asetaAsusteet();
    $('hahmo').hidden = !(onJouset || onKasvot || onAsusteet);
    $('jousiluut').closest('label').hidden = !onJouset;
    $('kasvosaatimet').hidden = !onKasvot;
    $('silmatkiinni').closest('label').hidden = !avaimet.includes('silmat_kiinni');
    $('rapytys').closest('label').hidden = !avaimet.includes('silmat_kiinni');
    $('suuauki').closest('label').hidden = !avaimet.includes('suu_auki');
    if (j) j.kaytossa = $('jousiluut').checked;
    ['silmatkiinni', 'suuauki', 'katsex', 'katsey'].forEach(id => { $(id).value = 0; $(id + 'o').textContent = '0'; });
    paivitaJousitieto();
  }
  // Asusteet: jokainen asuste_*-node päälle/pois; puukko vaihtaa kiinnityspistettä (tuppi ↔ oikea käsi).
  function asetaAsusteet() {
    const m = S.malli, lista = $('asustelista');
    lista.textContent = '';
    const asusteet = [];
    m.root.traverse(o => { if (/^asuste_/.test(o.name) && !asusteet.some(a => a.name === o.name)) asusteet.push(o); });
    for (const o of asusteet) {
      const l = document.createElement('label'), c = document.createElement('input');
      c.type = 'checkbox'; c.checked = o.visible; c.onchange = () => { o.visible = c.checked; };
      l.append(c, ' ' + o.name.replace(/^asuste_/, ''));
      lista.append(l);
    }
    const p = puukko();
    $('puukkokateen').hidden = !p;
    if (p) $('puukkokateen').textContent = p.puukko.parent === p.kasi ? 'Puukko tuppeen' : 'Puukko käteen';
    $('asusteet').hidden = !asusteet.length;
    return asusteet.length > 0;
  }
  function puukko() {
    const r = S.malli && S.malli.root;
    const o = r && { puukko: r.getObjectByName('asuste_puukko'), tuppi: r.getObjectByName('kiinnitys_puukko_tuppi'), kasi: r.getObjectByName('kiinnitys_puukko_kasi') };
    return o && o.puukko && o.tuppi && o.kasi ? o : null;
  }
  // kateen: true = käteen, false = tuppeen, undefined = vaihda
  function puukkoKateen(kateen) {
    const p = puukko(); if (!p) return false;
    if (kateen === undefined) kateen = p.puukko.parent !== p.kasi;
    const kohde = kateen ? p.kasi : p.tuppi;
    kohde.add(p.puukko);                       // kiinnityspisteen koordinaatisto = puukon ote
    p.puukko.position.set(0, 0, 0); p.puukko.quaternion.identity(); p.puukko.scale.set(1, 1, 1);
    $('puukkokateen').textContent = kateen ? 'Puukko tuppeen' : 'Puukko käteen';
    return kateen;
  }
  $('puukkokateen').onclick = () => puukkoKateen();
  function paivitaJousitieto() {
    const j = S.jousi, e = $('jousitieto');
    if (!j || !j.nivelia) { e.textContent = window.luoJousiluut ? '' : 'Jousiluumoduuli ei latautunut.'; return; }
    e.textContent = `${j.nivelia} jousiluuta, ${j.ketjuja} ketjua` + (j.kaytossa ? ` · ${fi(j.kustannus, 3)} ms / ruutu` : ' · pois päältä');
  }
  window.addEventListener('jousiluut', () => { if (S.malli && !S.jousi) asetaHahmo(); });
  $('jousiluut').onchange = e => { if (S.jousi) { S.jousi.kaytossa = e.target.checked; S.jousi.nollaa(); } paivitaJousitieto(); };
  $('nollaajouset').onclick = () => S.jousi && S.jousi.nollaa();
  ['silmatkiinni', 'suuauki', 'katsex', 'katsey'].forEach(id => $(id).oninput = e => { $(id + 'o').textContent = fi(+e.target.value, 2); });

  let tietoAika = 0;
  function paivitaHahmo(dt) {
    const j = S.jousi; if (!j || !S.malli) return;
    // kasvot ennen jousia (silmäluut ovat pään lapsia, eivät vaikuta jousiin)
    let kiinni = +$('silmatkiinni').value;
    if (S.rapytys && $('rapytys').checked) kiinni = Math.max(kiinni, S.rapytys(dt));
    j.muoto('silmat_kiinni', kiinni);
    j.muoto('suu_auki', +$('suuauki').value);
    j.katse(+$('katsex').value * 0.35, +$('katsey').value * 0.25);
    // jouset: mixer → maailmamatriisit → ratkaisija
    S.malli.root.updateMatrixWorld(true);
    j.paivita(S.tauko ? dt : dt * S.nopeus);
    if ((tietoAika += dt) > 0.5) { tietoAika = 0; paivitaJousitieto(); }
  }

  // Liiketesti: juuri liikkuu, jotta näkee miten vaatteet reagoivat (hitaus, keskipakoisvoima).
  function asetaLiike(l) {
    S.liike = l; S.liikeAika = 0;
    document.querySelectorAll('#liikevalinta button').forEach(b => b.classList.toggle('on', b.dataset.liike === l));
    if (S.malli && l === 'paikallaan') { S.malli.root.position.set(0, 0, 0); S.malli.root.rotation.set(0, 0, 0); }
    if (S.malli && l === 'ympyra') {
      // ympyrälle juoksu- tai kävelyklippi, jos valittuna ei jo ole jompaakumpaa
      const n = S.nykyinen ? S.nykyinen.clip.name : '';
      if (!/run|walk/i.test(n)) { const i = S.toiminnot.findIndex(t => /run/i.test(t.clip.name)); if (i >= 0) soita(i); }
    }
    if (S.jousi) S.jousi.nollaa();
  }
  document.querySelectorAll('#liikevalinta button').forEach(b => b.onclick = () => asetaLiike(b.dataset.liike));
  $('kaanny').onclick = () => { if (S.malli) S.kaanto = { alku: S.malli.root.rotation.y, t: 0 }; };
  function paivitaLiike(dt) {
    const m = S.malli; if (!m) return;
    const r = m.root;
    S.liikeAika += dt;
    const t = S.liikeAika;
    if (S.liike === 'heilu') r.rotation.y = 1.1 * Math.sin(t * 2.4);
    else if (S.liike === 'ympyra') {
      const n = S.nykyinen ? S.nykyinen.clip.name : '';
      const v = (/run/i.test(n) ? 3.6 : /walk/i.test(n) ? 1.4 : 2) * (S.tauko ? 0 : S.nopeus), R = 2.6;
      S.kulma = (S.kulma || 0) + v / R * dt;
      const a = S.kulma;
      r.position.set(R * Math.sin(a), 0, R * Math.cos(a));
      r.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
    }
    if (S.kaanto) {
      // 180° 0,35 sekunnissa (smoothstep)
      const k = Math.min(1, (S.kaanto.t += dt) / 0.35), e = k * k * (3 - 2 * k);
      r.rotation.y = S.kaanto.alku + PI * e;
      if (k >= 1) S.kaanto = null;
    }
  }

  /* ---------- aseet: esikatselu viikinki v2:n kädessä ---------- */
  // Sama ote kuin pelissä (src/aseet.js): kahvan keskilinja kulkee nyrkin läpi ja sormet kiertyvät kahvan ympärille
  // (ratkaistaan kerran lepoasennosta), kilpi kämmenselän puolelle kyynärvarren suuntaisesti, jousi vasempaan käteen.
  // Aseet ovat pelin yksiköissä (src/rigs.js) ja viikinki mallin metreissä: pelin VK.S = 2,0 / 1,8.
  const VK_S = 2.0 / 1.8;
  const AOTE = { kallistus: .32, syvyys: .9, kammen: .02, sormiPaksuus: .0085, min: .012, max: .03, kulmat: [95, 105, 85], peukalo: [45, 60, 70], ranne: .45 };
  const AKILPI = { kallistus: .34, ulos: .055 };
  const ASORMET = ['Index', 'Middle', 'Ring', 'Pinky'];
  const AKLIPIT = { lepo: /idle/i, kavely: /walk/i, juoksu: /run/i, isku: /chop/i, viilto: /slash/i, torjunta: /block/i, jousi: /bow/i };
  const AV = { gltf: null, lataa: null, mixer: null, toiminto: null, klippi: 'lepo', lepo: new Map(), kadet: {}, ratk: {}, ryhma: null, sormet: [], janne: null };
  const luuNimi = n => n.replace(/^mixamorig[:_]?/, '');
  function luuNimella(root, nimi) { let l = null; root.traverse(o => { if (!l && o.isBone && luuNimi(o.name) === nimi) l = o; }); return l; }
  function aseTiedot(m) {
    if (!m) return null;
    let a = m.root && m.root.userData && m.root.userData.ase;
    try { if (typeof a === 'string') a = JSON.parse(a); } catch (e) { a = null; }
    if (!a && /^ase-/.test(m.id || '')) a = { tyyppi: m.id.split('-')[1] };
    return a && a.tyyppi ? a : null;
  }
  function paivitaAseosio() {
    const a = aseTiedot(S.malli);
    $('aseosio').hidden = !a;
    $('asekadessa').checked = false;
    if (a) $('asetieto').textContent = `Tyyppi ${a.tyyppi}` + (a.ote_sade ? ` · kahvan säde ${fi(a.ote_sade * 100, 1)} cm` : '') + (a.hehku ? ` · hehku: ${a.hehku}` : '') + (a.karjet ? ' · jänne raajojen kärjistä' : '');
  }
  async function lataaViikinki() {
    if (AV.gltf) return AV.gltf;
    if (AV.lataa) return AV.lataa;
    const mm = S.manifesti && (S.manifesti.mallit || []).find(m => m.id === 'viikinki-v2');
    const polku = (mm && mm.tiedosto) || 'assets/models/viikinki-v2.glb';
    const url = (S.blobit && typeof S.blobit[polku] === 'string' && S.blobit[polku].startsWith('/_blob/')) ? S.blobit[polku] : (POHJA || '') + polku;
    AV.lataa = (async () => {
      const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
      const ab = await r.arrayBuffer();
      const g = await new Promise((ok, virhe) => loader.parse(ab, '', ok, virhe));
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } if (o.isBone) AV.lepo.set(o, { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }); });
      AV.kadet.R = kasiTiedot(g.scene, 'Right'); AV.kadet.L = kasiTiedot(g.scene, 'Left');
      AV.mixer = new T.AnimationMixer(g.scene);
      AV.gltf = g; return g;
    })();
    try { return await AV.lataa; } catch (e) { AV.lataa = null; throw e; }
  }
  // Käden mittasuhteet lepoasennosta käsiluun koordinaatistossa (kuten pelin aseKasi)
  function kasiTiedot(root, puoli) {
    const kasi = luuNimella(root, puoli + 'Hand'); if (!kasi) return null;
    const ketjut = {};
    for (const s of ['Thumb', ...ASORMET]) { const k = []; for (let i = 1; i <= 4; i++) { const b = luuNimella(root, puoli + 'Hand' + s + i); if (!b) break; k.push(b); } if (k.length >= 3) ketjut[s] = k; }
    if (!ketjut.Index || !ketjut.Pinky || ketjut.Index[0].parent !== kasi || ketjut.Pinky[0].parent !== kasi) return null;
    const K = new T.Vector3(); let n = 0;
    for (const s of ASORMET) if (ketjut[s] && ketjut[s][0].parent === kasi) { K.add(ketjut[s][0].position); n++; }
    K.divideScalar(n);
    const Yh = K.clone().normalize(), Ak = ketjut.Index[0].position.clone().sub(ketjut.Pinky[0].position);
    Ak.addScaledVector(Yh, -Ak.dot(Yh)).normalize();
    const Np = new T.Vector3().crossVectors(Ak, Yh).normalize();
    if (ketjut.Thumb && ketjut.Thumb[0].position.dot(Np) < 0) Np.negate();
    return { kasi, ketjut, K, Yh, A: Ak, Np, u: new T.Vector3().crossVectors(Ak, Yh).normalize() };
  }
  function oteKehys(H, r) {
    const Ad = H.A.clone().addScaledVector(H.Yh, AOTE.kallistus).normalize();
    const o = H.K.clone().multiplyScalar(AOTE.syvyys).addScaledVector(H.Np, AOTE.kammen + r);
    const Z = H.Yh.clone().addScaledVector(Ad, -H.Yh.dot(Ad)).normalize(), X = new T.Vector3().crossVectors(Ad, Z);
    return { o, Ad, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Ad, Z)) };
  }
  function oteRatkaise(H, r) {
    const kehys = oteKehys(H, r), R = r + AOTE.sormiPaksuus, tulos = {}, v = new T.Vector3();
    const etaisyys = p => { const d = v.copy(p).sub(kehys.o); return d.addScaledVector(kehys.Ad, -d.dot(kehys.Ad)).length(); };
    for (const s in H.ketjut) {
      const ketju = H.ketjut[s], juuri = new T.Object3D(), sim = []; let ed = juuri;
      for (const b of ketju) { const l = AV.lepo.get(b), o = new T.Object3D(); o.position.copy(l.p); o.quaternion.copy(l.q); o.scale.copy(l.s); ed.add(o); sim.push(o); ed = o; }
      const paat = () => { juuri.updateMatrixWorld(true); const p = sim.map(o => new T.Vector3().setFromMatrixPosition(o.matrixWorld)), n = p.length; p.push(p[n - 1].clone().add(p[n - 1].clone().sub(p[n - 2]).multiplyScalar(.6))); return p; };
      const maxK = (s === 'Thumb' ? AOTE.peukalo : AOTE.kulmat).map(x => x * PI / 180);
      const kierra = (i, kulma, akseli) => { const o = sim[i], qp = o.parent.getWorldQuaternion(new T.Quaternion()), qa = new T.Quaternion().setFromAxisAngle(akseli, kulma); o.quaternion.premultiply(qp.clone().invert().multiply(qa).multiply(qp)); };
      for (let i = 0; i < Math.min(3, sim.length - 1); i++) {
        const lepo = sim[i].quaternion.clone();
        const koe = (k, ak) => { sim[i].quaternion.copy(lepo); if (k) kierra(i, k, ak); const p = paat(); let m = 1e9; for (let j = i + 1; j < p.length; j++) { m = Math.min(m, etaisyys(p[j]), etaisyys(p[j].clone().add(p[j - 1]).multiplyScalar(.5))); } return m; };
        const ak = s === 'Thumb' && i === 0 ? H.Yh.clone().negate() : kehys.Ad.clone();
        if (koe(.2, ak) > koe(-.2, ak)) ak.negate();
        let paras = 0; for (let k = 0; k <= maxK[i] + 1e-6; k += .026) { paras = k; if (koe(k, ak) <= R) break; }
        sim[i].quaternion.copy(lepo); if (paras) kierra(i, paras, ak);
      }
      ketju.forEach((b, i) => { if (i < 3) tulos[b.name] = { b, q: sim[i].quaternion.clone() }; });
    }
    return { kehys, q: tulos };
  }
  const oteSade = r => clamp((r || .024) / VK_S, AOTE.min, AOTE.max);
  // Kilven kehys kuten pelissä: kämmenselän puolelle, kallistettu ranteen ympäri ja siirretty ulos
  function kilpiKehys(H) {
    const Z = H.Np.clone().negate(), Y = H.Yh.clone().negate(), X = new T.Vector3().crossVectors(Y, Z);
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
    const p = H.K.clone().multiplyScalar(.55).addScaledVector(Z, .028), s = 1 / VK_S;
    const h = p.clone().negate().applyQuaternion(q.clone().invert()).multiplyScalar(1 / s);
    const Rq = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), AKILPI.kallistus);
    p.add(h.clone().sub(h.clone().applyQuaternion(Rq)).add(new T.Vector3(0, 0, AKILPI.ulos)).applyQuaternion(q).multiplyScalar(s));
    return { o: p, q: q.multiply(Rq) };
  }
  async function aseKateen() {
    const m = S.malli, a = aseTiedot(m); if (!m || !a) return;
    tila('Haetaan viikinki v2…');
    let g; try { g = await lataaViikinki(); } catch (e) { tila('Viikinki v2:ta ei saatu: ' + e.message, true); $('asekadessa').checked = false; return; }
    if (S.malli !== m || !$('asekadessa').checked) { tila(''); return; }
    tila('');
    const puoli = a.tyyppi === 'kilpi' || a.tyyppi === 'jousi' ? 'L' : 'R', H = AV.kadet[puoli];
    if (!H) { tila('Viikingin kädestä puuttuu sormiluita, otetta ei voi näyttää.', true); return; }
    scene.add(g.scene); g.scene.position.set(0, 0, 0);
    const ryhma = new T.Group(); H.kasi.add(ryhma);
    ryhma.scale.setScalar(1 / VK_S);
    const r = oteSade(a.ote_sade), ratk = oteRatkaise(H, r);
    if (a.tyyppi === 'kilpi') { const k = kilpiKehys(H); ryhma.position.copy(k.o); ryhma.quaternion.copy(k.q); }
    else { ryhma.position.copy(ratk.kehys.o); ryhma.quaternion.copy(ratk.kehys.q); }
    m.root.position.set(0, 0, 0); m.root.quaternion.identity(); ryhma.add(m.root);
    AV.ryhma = ryhma; AV.puoli = puoli; AV.H = H; AV.sormet = Object.values(ratk.q);
    // jousen jänne (Line) raajojen kärjistä keskelle; jännittäessä keskikohta oikean käden etusormeen
    AV.janne = null;
    if (a.tyyppi === 'jousi' && Array.isArray(a.karjet) && a.karjet.length === 2) {
      const p = new Float32Array(9); p.set(a.karjet[0], 0); p.set(a.karjet[1], 6); for (let i = 0; i < 3; i++) p[3 + i] = (a.karjet[0][i] + a.karjet[1][i]) / 2;
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(p, 3));
      const L = new T.Line(gg, new T.LineBasicMaterial({ color: col('#e6dcc6') })); L.frustumCulled = false; m.root.add(L);
      AV.janne = { L, lepo: new T.Vector3().fromArray(p, 3), kasi: luuNimella(g.scene, 'RightHandIndex2') };
    }
    soitaAseKlippi(a.tyyppi === 'jousi' ? 'jousi' : AV.klippi === 'jousi' ? 'lepo' : AV.klippi);
    kamera('sovita');
  }
  function aseKadesta() {
    if (!AV.ryhma) return;
    const m = S.malli;
    if (AV.janne) { AV.janne.L.parent && AV.janne.L.parent.remove(AV.janne.L); AV.janne.L.geometry.dispose(); AV.janne = null; }
    if (m && m.root.parent === AV.ryhma) { AV.ryhma.remove(m.root); scene.add(m.root); }
    AV.ryhma.parent && AV.ryhma.parent.remove(AV.ryhma); AV.ryhma = null; AV.sormet = [];
    if (AV.gltf) scene.remove(AV.gltf.scene);
    if (AV.toiminto) { AV.toiminto.stop(); AV.toiminto = null; }
  }
  function soitaAseKlippi(nimi) {
    AV.klippi = nimi;
    document.querySelectorAll('#aseklipit button').forEach(b => b.classList.toggle('on', b.dataset.klippi === nimi));
    if (!AV.gltf || !AV.mixer) return;
    const clip = AV.gltf.animations.find(c => AKLIPIT[nimi].test(c.name)) || AV.gltf.animations.find(c => /idle/i.test(c.name));
    if (!clip) return;
    const uusi = AV.mixer.clipAction(clip);
    if (AV.toiminto === uusi) return;
    uusi.reset().play();
    // jousiklippi pysäytetään täyteen vetoon kuten pelissä (P.draw = 1 → klipin aika 3,4 s)
    if (nimi === 'jousi') { uusi.time = Math.min(3.4, clip.duration); uusi.timeScale = 0; } else uusi.timeScale = 1;
    if (AV.toiminto) AV.toiminto.crossFadeTo(uusi, .25, false);
    AV.toiminto = uusi;
  }
  function paivitaAseViikinki(dt) {
    if (!AV.ryhma || !AV.mixer) return;
    AV.mixer.update(S.tauko ? 0 : dt * S.nopeus);
    for (const x of AV.sormet) x.b.quaternion.copy(x.q);           // ote mixerin päälle
    if (AV.puoli === 'R') AV.H.kasi.quaternion.multiply(new T.Quaternion().setFromAxisAngle(AV.H.u, AOTE.ranne));   // ranne pikkusormen puolelle
    if (AV.janne) {
      const J = AV.janne, pos = J.L.geometry.attributes.position, p = new T.Vector3();
      if (AV.klippi === 'jousi' && J.kasi) { AV.gltf.scene.updateMatrixWorld(true); J.kasi.getWorldPosition(p); J.L.worldToLocal(p); } else p.copy(J.lepo);
      pos.setXYZ(1, p.x, p.y, p.z); pos.needsUpdate = true;
    }
  }
  $('asekadessa').onchange = e => { if (e.target.checked) aseKateen(); else { aseKadesta(); kamera('sovita'); } };
  document.querySelectorAll('#aseklipit button').forEach(b => b.onclick = () => soitaAseKlippi(b.dataset.klippi));

  /* ---------- silmukka ---------- */
  function koko() {
    const w = nakyma.clientWidth, h = nakyma.clientHeight;
    renderer.setSize(w, h, true); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
  }
  new ResizeObserver(koko).observe(nakyma);
  const kello2 = new T.Clock();
  function ruutu() {
    requestAnimationFrame(ruutu);
    askel(Math.min(kello2.getDelta(), 0.1));
  }
  function askel(dt) {
    paivitaLiike(dt);
    if (S.mixer && !S.tauko) S.mixer.update(dt * S.nopeus);
    paivitaHahmo(dt);
    paivitaAseViikinki(dt);
    if (S.nykyinen) {
      const a = S.nykyinen.a, d = S.nykyinen.clip.duration || 1;
      $('aikajana').firstChild.style.width = (a.time % d) / d * 100 + '%';
    }
    ohjaus.update();
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  // testauksen apu konsolista
  // askella(n, dt): n ruutua kiinteällä dt:llä (testeihin ja kuviin, kun selain hidastaa requestAnimationFramea)
  const askella = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) askel(dt); kello2.getDelta(); };
  window.mallistudio = { S, A, AV, scene, renderer, camera, ohjaus, kamera, soita, asetaLiike, askella, vieGlb, lataaPuskuri, lataaUrl, puukkoKateen, analysoi: () => S.malli && analysoi() };

  koko(); asetaValo('paiva'); alusta(); yhdistaDb(); ruutu();
})();
