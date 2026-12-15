/* Mallistudio: ohjelmallinen testimalli.
 * Rakentaa yksinkertaisen SkinnedMeshin, jossa on Mixamo-tyyliset luunimet
 * (Hips, Spine1, Head, LeftArm…) ja kolme lyhyttä animaatioklippiä.
 * Malli katsoo +Z-suuntaan kuten pelin makeViking, ja sen korkeus on noin 1,86 u.
 * Palauttaa {scene, animations} samassa muodossa kuin GLTFLoader. */
(function () {
  'use strict';
  const T = THREE;

  // [nimi, vanhempi, paikka vanhempaan nähden]
  const LUUT = [
    ['Hips', null, [0, 0.98, 0]],
    ['Spine', 'Hips', [0, 0.10, 0]],
    ['Spine1', 'Spine', [0, 0.14, 0]],
    ['Spine2', 'Spine1', [0, 0.14, 0]],
    ['Neck', 'Spine2', [0, 0.16, 0]],
    ['Head', 'Neck', [0, 0.10, 0]],
  ];
  for (const [p, s] of [['Left', 1], ['Right', -1]]) {
    LUUT.push(
      [p + 'Shoulder', 'Spine2', [s * 0.06, 0.12, 0]],
      [p + 'Arm', p + 'Shoulder', [s * 0.13, 0, 0]],
      [p + 'ForeArm', p + 'Arm', [0, -0.28, 0]],
      [p + 'Hand', p + 'ForeArm', [0, -0.26, 0]],
      [p + 'UpLeg', 'Hips', [s * 0.10, -0.05, 0]],
      [p + 'Leg', p + 'UpLeg', [0, -0.44, 0]],
      [p + 'Foot', p + 'Leg', [0, -0.42, 0]],
      [p + 'ToeBase', p + 'Foot', [0, -0.04, 0.12]]
    );
  }

  function kangasTekstuuri() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#b8a688'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 8) {
      g.fillStyle = i % 16 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.07)';
      g.fillRect(i, 0, 4, 256); g.fillRect(0, i, 256, 4);
    }
    g.fillStyle = '#7a3a22'; g.fillRect(0, 100, 256, 26); // punainen raita
    g.fillStyle = '#e6b65c'; for (let x = 6; x < 256; x += 24) g.fillRect(x, 108, 10, 10);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping;
    t.name = 'kangas';
    return t;
  }

  function rakennaTestimalli() {
    // luut
    const luu = {}, luuLista = [];
    for (const [nimi, vanhempi, p] of LUUT) {
      const b = new T.Bone(); b.name = nimi; b.position.fromArray(p);
      if (vanhempi) luu[vanhempi].add(b);
      luu[nimi] = b; luuLista.push(b);
    }
    luu.Hips.updateMatrixWorld(true);
    const maailma = n => new T.Vector3().setFromMatrixPosition(luu[n].matrixWorld);

    // osat: [luu, geometria, paikka, materiaali-indeksi, kierto]
    // materiaalit: 0 iho, 1 kangas (tekstuuri), 2 metalli/nahka
    const osat = [];
    const osa = (b, geo, x, y, z, m, rx) => osat.push({ b, geo, p: new T.Vector3(x, y, z), m, rx: rx || 0 });
    osa('Hips', new T.BoxGeometry(0.34, 0.18, 0.21), 0, 0.97, 0, 2);
    osa('Spine', new T.BoxGeometry(0.33, 0.16, 0.21), 0, 1.13, 0, 1);
    osa('Spine1', new T.BoxGeometry(0.36, 0.16, 0.22), 0, 1.27, 0, 1);
    osa('Spine2', new T.BoxGeometry(0.42, 0.2, 0.25), 0, 1.42, 0, 1);
    osa('Neck', new T.CylinderGeometry(0.05, 0.055, 0.12, 8), 0, 1.56, 0, 0);
    osa('Head', new T.SphereGeometry(0.12, 14, 10), 0, 1.71, 0, 0);
    osa('Head', new T.ConeGeometry(0.025, 0.07, 6), 0, 1.71, 0.13, 0, Math.PI / 2); // nenä +Z
    osa('Head', new T.BoxGeometry(0.16, 0.12, 0.08), 0, 1.62, 0.07, 1);              // parta
    osa('Head', new T.SphereGeometry(0.13, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.74, 0, 2); // kypärä
    for (const p of ['Left', 'Right']) {
      const a = maailma(p + 'Arm'), f = maailma(p + 'ForeArm'), h = maailma(p + 'Hand');
      const u = maailma(p + 'UpLeg'), l = maailma(p + 'Leg'), j = maailma(p + 'Foot');
      osa(p + 'Shoulder', new T.SphereGeometry(0.085, 10, 8), a.x, a.y, 0, 1);
      osa(p + 'Arm', new T.CylinderGeometry(0.055, 0.05, 0.28, 8), a.x, (a.y + f.y) / 2, 0, 0);
      osa(p + 'ForeArm', new T.CylinderGeometry(0.05, 0.045, 0.26, 8), f.x, (f.y + h.y) / 2, 0, 0);
      osa(p + 'Hand', new T.BoxGeometry(0.07, 0.11, 0.05), h.x, h.y - 0.06, 0.01, 0);
      osa(p + 'UpLeg', new T.CylinderGeometry(0.085, 0.07, 0.44, 9), u.x, (u.y + l.y) / 2, 0, 1);
      osa(p + 'Leg', new T.CylinderGeometry(0.065, 0.055, 0.42, 9), l.x, (l.y + j.y) / 2, 0, 1);
      osa(p + 'Foot', new T.BoxGeometry(0.11, 0.08, 0.26), j.x, 0.04, 0.05, 2);
    }

    // yhdistetään yhdeksi geometriaksi, jossa on ryhmä per materiaali (3 piirtokutsua)
    const pos = [], nor = [], uv = [], si = [], sw = [], ind = [], ryhmat = [[], [], []];
    const m4 = new T.Matrix4(), e = new T.Euler();
    for (const o of osat) {
      const g = o.geo;
      e.set(o.rx, 0, 0); m4.makeRotationFromEuler(e).setPosition(o.p);
      g.applyMatrix4(m4);
      const bi = luuLista.indexOf(luu[o.b]);
      const alku = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i));
        nor.push(N.getX(i), N.getY(i), N.getZ(i));
        uv.push(U.getX(i), U.getY(i));
        si.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0);
      }
      const I = g.index;
      for (let i = 0; i < I.count; i++) ryhmat[o.m].push(alku + I.getX(i));
    }
    const geo = new T.BufferGeometry();
    let alku = 0;
    ryhmat.forEach((r, m) => { geo.addGroup(alku, r.length, m); alku += r.length; ind.push(...r); });
    geo.setIndex(ind);
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    geo.computeBoundingBox(); geo.computeBoundingSphere();

    const mats = [
      new T.MeshStandardMaterial({ name: 'iho', color: 0xd39b76, roughness: 0.6, skinning: true }),
      new T.MeshStandardMaterial({ name: 'kangas', color: 0xffffff, map: kangasTekstuuri(), roughness: 0.9, skinning: true }),
      new T.MeshStandardMaterial({ name: 'metalli', color: 0x9aa0a4, metalness: 0.85, roughness: 0.32, skinning: true }),
    ];
    const mesh = new T.SkinnedMesh(geo, mats);
    mesh.name = 'Testiviikinki';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.add(luu.Hips);
    mesh.bind(new T.Skeleton(luuLista));

    const scene = new T.Group();
    scene.name = 'Testimalli';
    scene.add(mesh);
    return { scene, animations: teeKlipit() };
  }

  // --- animaatiot ---
  const q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z)).toArray();
  function kierto(luu, ajat, kulmat) {
    const arvot = [];
    for (const k of kulmat) arvot.push(...q(k[0], k[1] || 0, k[2] || 0));
    return new T.QuaternionKeyframeTrack(luu + '.quaternion', ajat, arvot);
  }
  function teeKlipit() {
    const idle = new T.AnimationClip('Idle', 2, [
      kierto('Spine1', [0, 1, 2], [[0], [0.05], [0]]),
      kierto('Head', [0, 1, 2], [[0, 0.15], [-0.04, -0.15], [0, 0.15]]),
      kierto('LeftArm', [0, 1, 2], [[0, 0, 0.12], [0, 0, 0.18], [0, 0, 0.12]]),
      kierto('RightArm', [0, 1, 2], [[0, 0, -0.12], [0, 0, -0.18], [0, 0, -0.12]]),
    ]);
    const n = [0, 0.25, 0.5, 0.75, 1];
    const kavely = new T.AnimationClip('Kävely', 1, [
      kierto('LeftUpLeg', n, [[-0.5], [0], [0.5], [0], [-0.5]]),
      kierto('RightUpLeg', n, [[0.5], [0], [-0.5], [0], [0.5]]),
      kierto('LeftLeg', n, [[0.1], [0.7], [0.1], [0.1], [0.1]]),
      kierto('RightLeg', n, [[0.1], [0.1], [0.1], [0.7], [0.1]]),
      kierto('LeftArm', n, [[0.45, 0, 0.1], [0, 0, 0.1], [-0.45, 0, 0.1], [0, 0, 0.1], [0.45, 0, 0.1]]),
      kierto('RightArm', n, [[-0.45, 0, -0.1], [0, 0, -0.1], [0.45, 0, -0.1], [0, 0, -0.1], [-0.45, 0, -0.1]]),
      kierto('LeftForeArm', n, [[-0.2], [-0.35], [-0.2], [-0.35], [-0.2]]),
      kierto('RightForeArm', n, [[-0.2], [-0.35], [-0.2], [-0.35], [-0.2]]),
      new T.VectorKeyframeTrack('Hips.position', n, [0, 0.98, 0, 0, 1.01, 0, 0, 0.98, 0, 0, 1.01, 0, 0, 0.98, 0]),
    ]);
    const isku = new T.AnimationClip('Isku', 0.9, [
      kierto('RightArm', [0, 0.35, 0.55, 0.9], [[0, 0, -0.1], [-2.6, 0, -0.3], [-0.3, 0, -0.1], [0, 0, -0.1]]),
      kierto('RightForeArm', [0, 0.35, 0.55, 0.9], [[0], [-0.6], [-0.1], [0]]),
      kierto('Spine1', [0, 0.35, 0.55, 0.9], [[0], [-0.1, 0.3], [0.15, -0.35], [0]]),
    ]);
    return [idle, kavely, isku];
  }

  window.rakennaTestimalli = rakennaTestimalli;
})();
