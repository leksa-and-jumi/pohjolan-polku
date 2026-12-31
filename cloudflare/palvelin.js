/* Pohjolan polun avoin versio Cloudflaressa. Pelin tiedostot tulevat kansiosta julkaisu/ (tools/kokoa-avoin.mjs),
 * ja /huone/<KOODI> on moninpelihuone: yksi Durable Object koodia kohden, joka välittää pelaajien tilat toisilleen.
 * Mitään ei tallenneta: huone on olemassa vain niin kauan kuin joku on siinä. Selainpuoli: src/verkko-avoin.js. */
import { DurableObject } from 'cloudflare:workers';

const PELAAJIA_MAX = 8, VIESTI_MAX = 8192, VIESTEJA_SEKUNNISSA = 40;

export default {
  async fetch(pyynto, env) {
    const url = new URL(pyynto.url), m = /^\/huone\/([A-Z0-9]{3,6})$/.exec(url.pathname);
    if (!m) return env.ASSETS.fetch(pyynto);
    if (pyynto.headers.get('Upgrade') !== 'websocket') return new Response('Tarvitaan WebSocket', { status: 426 });
    // Vain tämän sivuston omat sivut saavat yhdistää
    let lahde = '';
    try { lahde = new URL(pyynto.headers.get('Origin') || '').host; } catch {}
    if (lahde !== url.host) return new Response('Väärä sivusto', { status: 403 });
    if (!/^[0-9a-f]{32}$/.test(url.searchParams.get('avain') || '')) return new Response('Avain puuttuu', { status: 400 });
    return env.HUONEET.get(env.HUONEET.idFromName(m[1])).fetch(pyynto);
  },
};

export class Huone extends DurableObject {
  tilat = new Map();   // peer -> viimeisin tila tekstinä (uusille tulijoille)
  tahti = new Map();   // peer -> [sekunti, viestejä]

  async fetch(pyynto) {
    // Pelaajan tunnus lasketaan hänen salaisesta avaimestaan: sama tunnus säilyy, kun yhteys katkeaa ja palaa,
    // eikä toinen pelaaja voi esiintyä hänenä pelkän tunnuksen perusteella.
    const avain = new TextEncoder().encode(new URL(pyynto.url).searchParams.get('avain'));
    const tiiviste = new Uint8Array(await crypto.subtle.digest('SHA-256', avain));
    const peer = [...tiiviste.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const [selain, oma] = Object.values(new WebSocketPair());
    const vanhat = this.ctx.getWebSockets(peer);
    const muut = this.pelaajat().filter((p) => p !== peer);
    this.ctx.acceptWebSocket(oma, [peer]);
    if (muut.length >= PELAAJIA_MAX) { oma.serializeAttachment({ ohi: true }); oma.send('{"t":"taynna"}'); oma.close(4001, 'täynnä'); return new Response(null, { status: 101, webSocket: selain }); }
    oma.serializeAttachment({ peer });
    for (const v of vanhat) { v.serializeAttachment({ ohi: true }); try { v.close(4002, 'korvattu'); } catch {} }
    oma.send(JSON.stringify({ t: 'tervetuloa', mina: peer, muut: muut.map((p) => [p, this.tila(p)]) }));
    if (!vanhat.length) this.muille(peer, JSON.stringify({ t: 'tuli', peer }));
    return new Response(null, { status: 101, webSocket: selain });
  }

  tila(p) { try { return JSON.parse(this.tilat.get(p) || '{}'); } catch { return {}; } }
  soketit() { return this.ctx.getWebSockets().filter((s) => s.readyState === 1 && s.deserializeAttachment()?.peer); }
  pelaajat() { return [...new Set(this.soketit().map((s) => s.deserializeAttachment().peer))]; }
  muille(peer, viesti) { for (const s of this.soketit()) if (s.deserializeAttachment().peer !== peer) try { s.send(viesti); } catch {} }

  webSocketMessage(s, viesti) {
    const peer = s.deserializeAttachment()?.peer;
    if (!peer) return;
    if (typeof viesti !== 'string' || viesti.length > VIESTI_MAX) { s.close(1009, 'liian iso'); return; }
    const nyt = Math.floor(Date.now() / 1000), t = this.tahti.get(peer);
    if (t && t[0] === nyt) { if (++t[1] > VIESTEJA_SEKUNNISSA) return; } else this.tahti.set(peer, [nyt, 1]);
    let tila;
    try { tila = JSON.parse(viesti); } catch { return; }
    if (!tila || typeof tila !== 'object' || Array.isArray(tila)) return;
    this.tilat.set(peer, viesti);
    this.muille(peer, `{"t":"tila","peer":"${peer}","tila":${viesti}}`);
  }

  poistui(s) {
    const peer = s.deserializeAttachment()?.peer;
    if (!peer) return;
    s.serializeAttachment({ ohi: true });
    if (this.pelaajat().includes(peer)) return;
    this.tilat.delete(peer); this.tahti.delete(peer);
    this.muille(peer, JSON.stringify({ t: 'lahti', peer }));
  }
  webSocketClose(s, koodi) { this.poistui(s); try { s.close(koodi === 1005 || koodi === 1006 ? 1000 : koodi); } catch {} }
  webSocketError(s) { this.poistui(s); }
}
