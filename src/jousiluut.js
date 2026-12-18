/* Jousiluut: kevyt ajonaikainen "springbone"-ratkaisija (VRM-tyyli) vaatteille, palmikolle ja parralle.
 *
 * Yhteinen peli ja Mallistudio käyttävät tätä. Tavallinen skripti (ei ES-moduuli), three.js r128.
 *
 *   const j = luoJousiluut(root);          // root = gltf.scene tai sen kopio (vkKloonaa / SkeletonUtils.clone)
 *   // joka ruutu: mixer.update(dt); root.updateMatrixWorld(true); j.paivita(dt); renderer.render(...)
 *   j.kaytossa = false;                    // pois päältä: luut palaavat lepoasentoon (animaatioiden alle)
 *   j.nollaa();                            // teleportin tai klipin vaihdon jälkeen, ettei viitta "lennä"
 *   j.katse(kaanto, nyokkays);             // silmät (radiaaneina, + = hahmon vasemmalle / ylös)
 *   j.muoto('silmat_kiinni', 1);           // muotoavaimet (morph targets) nimellä
 *   j.kustannus                            // liukuva keskiarvo, ms / paivita()-kutsu
 *
 * Asetukset luetaan root.userData.jousiluut -kentästä (glTF-scenen extras, JSON-merkkijono), jonka
 * tools/putki/rakenna-viikinki-v2.py kirjoittaa; saman sisällön voi antaa myös toisena parametrina.
 * Koordinaatit ovat mallin lepoasennossa (glTF: Y ylös, +Z eteen, metrit). Ne muutetaan luun omiin
 * koordinaatteihin skin-datan inverse bind -matriiseilla, joten malli saa olla skaalattu tai kloonattu.
 *
 * Ratkaisija (per nivel, kiinteä askel 1/60 s, korkeintaan 3 askelta ruudussa):
 *   (ensin kärjet siirretään osalla juuriluun siirtymästä: seuranta, oletus 0,6)
 *   seuraava = nykyinen + (nykyinen - edellinen)·(1 - vaimennus)       hitaus
 *            + lepo_suunta · jaykkyys·dt                                paluu lepoasentoon
 *            + (0,-1,0) · painovoima·dt                                 painovoima
 *   → pituus normalisoidaan → työnnetään törmääjien (pallo/kapseli) ulkopuolelle → luun kierto.
 * Ei muistivarauksia ruudun aikana. */
(function () {
  'use strict';
  const ASKEL_OLETUS = 1 / 60, MAKS_ASKELIA = 3;

  function siisti(n) {
    return (THREE.PropertyBinding && THREE.PropertyBinding.sanitizeNodeName)
      ? THREE.PropertyBinding.sanitizeNodeName(n) : String(n).replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
  }

  function luoJousiluut(root, asetukset) {
    let A = asetukset || (root.userData && root.userData.jousiluut);
    if (typeof A === 'string') { try { A = JSON.parse(A); } catch (e) { A = null; } }
    const tyhja = {
      kaytossa: false, kustannus: 0, nivelia: 0, ketjuja: 0, asetukset: null,
      paivita() {}, nollaa() {}, katse() {}, muoto() { return false; }, muotoavaimet: [], poista() {},
    };
    if (!A || !Array.isArray(A.ketjut)) return tyhja;

    // --- luut ja niiden lepo (bind) -matriisit
    const luut = new Map(), bindInv = new Map(), verkot = [];
    root.traverse((o) => {
      if (o.isBone && !luut.has(o.name)) luut.set(o.name, o);
      if (o.isSkinnedMesh) {
        verkot.push(o);
        o.skeleton.bones.forEach((b, i) => { if (!bindInv.has(b)) bindInv.set(b, o.skeleton.boneInverses[i]); });
      }
      else if (o.isMesh && o.morphTargetDictionary) verkot.push(o);
    });
    const luu = (n) => luut.get(n) || luut.get(siisti(n)) || null;
    // mallin lepopiste → luun paikallinen piste
    const paikalliseksi = (b, p) => {
      const inv = bindInv.get(b);
      const v = new THREE.Vector3(p[0], p[1], p[2]);
      if (inv) return v.applyMatrix4(inv);
      root.updateMatrixWorld(true);
      return b.worldToLocal(root.localToWorld(v));
    };

    // --- törmääjät
    const tormaajat = new Map();
    for (const t of (A.tormaajat || [])) {
      const b = luu(t.luu);
      if (!b) continue;
      tormaajat.set(t.nimi, {
        luu: b, kapseli: t.tyyppi === 'kapseli', sade: t.sade,
        a: paikalliseksi(b, t.keski), b: t.loppu ? paikalliseksi(b, t.loppu) : null,
        wa: new THREE.Vector3(), wb: new THREE.Vector3(), ws: 0,
      });
    }
    const kaikkiTormaajat = [...tormaajat.values()];

    // --- ketjut ja nivelet
    const nivelet = [], ketjut = [];
    for (const k of A.ketjut) {
      const ketjunLuut = k.luut.map(luu);
      if (ketjunLuut.some((b) => !b) || !ketjunLuut[0].parent) continue;
      const tor = (k.tormaajat || []).map((n) => tormaajat.get(n)).filter(Boolean);
      // seuranta 0..1: kuinka suuri osa juuren siirtymästä kulkee kärkien mukana (1 = ei ilmanvastusta
      // juoksussa, 0 = puhdas maailman hitaus, jolloin viitta liehuu vaakasuorassa jo hölkässä)
      const ketju = { juuri: ketjunLuut[0].parent, ed: new THREE.Matrix4(), alussa: true, nivelet: [],
        seuranta: k.seuranta != null ? k.seuranta : 0.6 };
      ketjut.push(ketju);
      const maksimi = Math.cos(((k.maksimikulma != null ? k.maksimikulma : 150) * Math.PI) / 180);
      ketjunLuut.forEach((b, i) => {
        // kärki = seuraavan luun alku (luun omissa koordinaateissa) tai ketjun "hanta"
        let karki;
        if (i + 1 < ketjunLuut.length) karki = ketjunLuut[i + 1].position.clone();
        else if (k.hanta) karki = paikalliseksi(b, k.hanta);
        else karki = new THREE.Vector3(0, ketjunLuut[i].position.length() || 0.1, 0);
        const pituus = karki.length() || 1e-4;
        const n = {
          luu: b, vanhempi: b.parent, lepo: b.quaternion.clone(), akseli: karki.clone().divideScalar(pituus), maksimi,
          pituus, jaykkyys: k.jaykkyys != null ? k.jaykkyys : 1, painovoima: k.painovoima || 0,
          vaimennus: k.vaimennus != null ? k.vaimennus : 0.4, sade: k.sade || 0.02, tormaajat: tor,
          nyk: new THREE.Vector3(), ed: new THREE.Vector3(), alustettu: false, skaala: 1,
        };
        nivelet.push(n);
        ketju.nivelet.push(n);
      });
    }
    const ketjuja = ketjut.length;

    // --- silmät ja muotoavaimet
    const silmat = [];
    if (A.silmat) {
      for (const n of Object.values(A.silmat)) {
        const b = luu(n);
        if (!b) continue;
        const inv = bindInv.get(b);
        // luun lepokierto mallin akseleissa: katse käännetään mallin Y- (kääntö) ja X-akselin (nyökkäys) ympäri
        const R = new THREE.Quaternion();
        if (inv) { const m = inv.clone().invert(); m.decompose(new THREE.Vector3(), R, new THREE.Vector3()); }
        silmat.push({ luu: b, lepo: b.quaternion.clone(), R, Rinv: R.clone().invert() });
      }
    }

    // --- työmuuttujat (ei varauksia paivita()-kutsussa)
    const vM = new THREE.Matrix4(), vPos = new THREE.Vector3(), vQ = new THREE.Quaternion(), vS = new THREE.Vector3();
    const pPos = new THREE.Vector3(), seur = new THREE.Vector3(), suunta = new THREE.Vector3(), apu = new THREE.Vector3();
    const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eQ = new THREE.Quaternion(), eE = new THREE.Euler();
    const ALAS = new THREE.Vector3(0, -1, 0);
    let kertyma = 0, aika = 0;
    const askel = A.askel || ASKEL_OLETUS;
    const nyt = (typeof performance !== 'undefined') ? () => performance.now() : () => Date.now();

    // Hyppy (klipin silmukka, teleportti, kova pyöräytys): jos ketjun juuriluu siirtyy yhdessä ruudussa
    // yli HYPPY_M tai kääntyy yli HYPPY_RAD, kärjet siirretään juuren mukana, ettei viitta piiskaa ympäri.
    const HYPPY_M = 0.12, HYPPY_COS = Math.cos(0.6 / 2), dM = new THREE.Matrix4(), dQ = new THREE.Quaternion();
    function kasitteleHypyt(dt) {
      for (const k of ketjut) {
        const m = k.juuri.matrixWorld;
        if (!k.alussa) {
          dM.copy(k.ed).invert().premultiply(m);                // ed → nyt
          dM.decompose(vPos, dQ, vS);
          const siirto = pPos.setFromMatrixPosition(m).distanceTo(apu.setFromMatrixPosition(k.ed));
          vS.setFromMatrixScale(m);
          if (siirto > Math.max(HYPPY_M, 10 * dt) * vS.x || Math.abs(dQ.w) < HYPPY_COS) {   // 10 m/s ei ole vielä hyppy
            for (const n of k.nivelet) { n.nyk.applyMatrix4(dM); n.ed.applyMatrix4(dM); }
          } else if (k.seuranta > 0) {
            apu.subVectors(pPos, apu).multiplyScalar(k.seuranta);   // osa juuren siirtymästä
            for (const n of k.nivelet) { n.nyk.add(apu); n.ed.add(apu); }
          }
        }
        k.ed.copy(m);
        k.alussa = false;
      }
    }

    function paivitaTormaajat() {
      for (const t of kaikkiTormaajat) {
        const m = t.luu.matrixWorld;
        t.wa.copy(t.a).applyMatrix4(m);
        if (t.kapseli) t.wb.copy(t.b).applyMatrix4(m);
        t.ws = t.sade * vS.setFromMatrixScale(m).x;
      }
    }

    // luun maailmamatriisi uudelleen omasta kierrosta (lapset käyttävät sitä heti)
    function paivitaLuu(b) {
      b.matrix.compose(b.position, b.quaternion, b.scale);
      b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    }

    function alustaNivel(n) {
      paivitaLuu(n.luu);
      n.nyk.copy(n.akseli).multiplyScalar(n.pituus).applyMatrix4(n.luu.matrixWorld);
      n.ed.copy(n.nyk);
      n.alustettu = true;
    }

    function tormaa(n, keski, sade) {
      // seur on nivelen kärki; työnnetään törmääjän pinnalle
      suunta.subVectors(seur, keski);
      const r = sade + n.sade * n.skaala;
      const d2 = suunta.lengthSq();
      if (d2 < r * r && d2 > 1e-12) seur.copy(keski).addScaledVector(suunta, r / Math.sqrt(d2));
    }

    function askelNivel(n, dt) {
      const b = n.luu;
      // vanhemman maailmakierto ja nivelen alkupiste
      n.vanhempi.matrixWorld.decompose(vPos, vQ, vS);
      b.quaternion.copy(n.lepo);
      paivitaLuu(b);
      pPos.setFromMatrixPosition(b.matrixWorld);
      vS.setFromMatrixScale(b.matrixWorld);
      n.skaala = vS.x;
      const L = n.pituus * vS.x;
      if (!n.alustettu) alustaNivel(n);
      // hitaus + jäykkyys + painovoima
      seur.subVectors(n.nyk, n.ed).multiplyScalar(1 - n.vaimennus).add(n.nyk);
      qA.multiplyQuaternions(vQ, n.lepo);                       // nivelen lepokierto maailmassa
      apu.copy(n.akseli).applyQuaternion(qA);                  // lepo_suunta
      seur.addScaledVector(apu, n.jaykkyys * dt * L / 0.25);   // VRM-yksiköt suhteutettuna ~25 cm luuhun
      seur.addScaledVector(ALAS, n.painovoima * dt * L / 0.25);
      // pituus
      suunta.subVectors(seur, pPos);
      seur.copy(pPos).addScaledVector(suunta, L / (suunta.length() || 1));
      // kulmaraja lepoasennosta (varmistus, ettei kangas kierry vartalon läpi)
      suunta.subVectors(seur, pPos).divideScalar(L);
      const c = suunta.dot(apu);
      if (c < n.maksimi) {
        // käännetään suunta lepo_suunnan ja nykyisen tasossa rajakulmaan
        vS.copy(suunta).addScaledVector(apu, -c);
        const l = vS.length();
        if (l > 1e-6) vS.divideScalar(l); else vS.set(1, 0, 0);
        const sn = Math.sqrt(Math.max(0, 1 - n.maksimi * n.maksimi));
        seur.copy(pPos).addScaledVector(apu, n.maksimi * L).addScaledVector(vS, sn * L);
      }
      // törmäykset
      for (let i = 0; i < n.tormaajat.length; i++) {
        const t = n.tormaajat[i];
        if (t.kapseli) {
          // lähin piste janalla wa–wb
          apu.subVectors(t.wb, t.wa);
          const l2 = apu.lengthSq();
          let s = l2 > 1e-12 ? suunta.subVectors(seur, t.wa).dot(apu) / l2 : 0;
          s = s < 0 ? 0 : s > 1 ? 1 : s;
          apu.multiplyScalar(s).add(t.wa);
          tormaa(n, apu, t.ws);
        } else tormaa(n, t.wa, t.ws);
      }
      suunta.subVectors(seur, pPos);
      seur.copy(pPos).addScaledVector(suunta, L / (suunta.length() || 1));
      n.ed.copy(n.nyk);
      n.nyk.copy(seur);
      // kierto: lepoakseli → uusi suunta (vanhemman koordinaateissa)
      suunta.subVectors(seur, pPos).normalize();
      qB.copy(qA).invert();
      suunta.applyQuaternion(qB);                              // nivelen lepokehyksessä
      qB.setFromUnitVectors(n.akseli, suunta);
      b.quaternion.copy(n.lepo).multiply(qB);
      paivitaLuu(b);
    }

    const api = {
      kaytossa: true,
      kustannus: 0,
      nivelia: nivelet.length,
      ketjuja,
      asetukset: A,
      muotoavaimet: [],
      paivita(dt) {
        const t0 = nyt();
        if (!api.kaytossa) {
          if (aika !== -1) { api.nollaa(); aika = -1; }
          return;
        }
        aika = 0;
        kertyma = Math.min(kertyma + Math.max(0, dt || 0), askel * MAKS_ASKELIA);
        kasitteleHypyt(dt || 0);
        if (kertyma >= askel) {
          paivitaTormaajat();
          while (kertyma >= askel) {
            for (let i = 0; i < nivelet.length; i++) askelNivel(nivelet[i], askel);
            kertyma -= askel;
          }
        }
        api.kustannus = api.kustannus * 0.95 + (nyt() - t0) * 0.05;
      },
      nollaa() {
        for (const n of nivelet) { n.luu.quaternion.copy(n.lepo); n.alustettu = false; }
        for (const k of ketjut) k.alussa = true;
        kertyma = 0;
      },
      katse(kaanto, nyokkays) {
        // mallin akseleissa: kääntö Y:n ympäri (+ = hahmon vasemmalle), nyökkäys X:n ympäri (+ = ylös)
        eE.set(-(nyokkays || 0), kaanto || 0, 0, 'YXZ');
        eQ.setFromEuler(eE);
        for (const s of silmat) {
          qA.copy(s.Rinv).multiply(eQ).multiply(s.R);          // mallin kierto silmäluun lepokehykseen
          s.luu.quaternion.copy(s.lepo).multiply(qA);
        }
      },
      muoto(nimi, arvo) {
        let ok = false;
        for (const m of verkot) {
          const i = m.morphTargetDictionary && m.morphTargetDictionary[nimi];
          if (i != null && m.morphTargetInfluences) { m.morphTargetInfluences[i] = arvo; ok = true; }
        }
        return ok;
      },
      poista() { api.kaytossa = false; api.paivita(0); },
    };
    const avaimet = new Set();
    for (const m of verkot) if (m.morphTargetDictionary) Object.keys(m.morphTargetDictionary).forEach((k) => avaimet.add(k));
    api.muotoavaimet = [...avaimet];
    return api;
  }

  // Automaattinen räpytys: palauttaa funktion (dt) => arvo 0..1 silmat_kiinni-avaimelle.
  function luoRapytys(siemen) {
    let t = 0, seuraava = 2 + ((siemen || 0.37) * 9301 % 1) * 3, vaihe = -1;
    return function (dt) {
      t += dt;
      if (vaihe < 0) { if (t >= seuraava) { vaihe = 0; t = 0; } return 0; }
      vaihe = t / 0.16;                                         // 160 ms: kiinni ja auki
      if (vaihe >= 1) { vaihe = -1; t = 0; seuraava = 1.8 + Math.random() * 4.2; return 0; }
      return Math.sin(vaihe * Math.PI);
    };
  }

  const g = (typeof window !== 'undefined') ? window : globalThis;
  g.luoJousiluut = luoJousiluut;
  g.luoRapytys = luoRapytys;
})();
