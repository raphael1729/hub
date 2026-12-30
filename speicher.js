// Speicher: jeder Eintrag ist eine Markdown-Datei im privaten Daten-Repo.
// Alles liegt zusätzlich auf dem Gerät. Änderungen ohne Netz warten und werden nachgeholt.
export const ORDNER = {fach: 'faecher', klasse: 'klassen', kapitel: 'kapitel', phase: 'phasen', stunde: 'stundenplan', lektion: 'lektionen', todo: 'todos'};
const TYP = Object.fromEntries(Object.entries(ORDNER).map(([t, o]) => [o, t]));
const nfc = s => String(s ?? '').normalize('NFC');

/* ---------- Markdown mit Kopf ---------- */
const wert = v => { v = String(v).replace(/\s*\n\s*/g, ' '); return /^$|^[\s\-"'#&*!|>%@`{[]|: |\s#|\s$|:$/.test(v) ? JSON.stringify(v) : v; };
export function schreibeMd(f) {
  const z = ['---'];
  for (const [k, v] of Object.entries(f.kopf)) {
    if (Array.isArray(v)) { if (v.length) z.push(k + ':', ...v.map(x => '  - ' + wert(x))); }
    else if (v !== '' && v != null) z.push(k + ': ' + wert(v));
  }
  return z.join('\n') + '\n---\n' + (f.text ? '\n' + f.text.replace(/\s+$/, '') + '\n' : '');
}
const liesWert = s => { s = s.trim(); if (s[0] === '"') { try { return String(JSON.parse(s)); } catch {} } return s; };
export function liesMd(md) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(md);
  if (!m) return null;
  const kopf = {}; let liste = null;
  for (const z of m[1].split(/\r?\n/)) {
    let t;
    if (liste && (t = /^\s*-\s+(.*)$/.exec(z))) { if (!Array.isArray(kopf[liste])) kopf[liste] = []; kopf[liste].push(liesWert(t[1])); }
    else if ((t = /^([\p{L}\w-]+):(.*)$/u.exec(z)) && t[1] !== '__proto__') { liste = t[1]; kopf[liste] = liesWert(t[2]); }
  }
  return {kopf, text: m[2].replace(/^\s*\n/, '').replace(/\s+$/, '')};
}
export const kuerzel = s => nfc(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'eintrag';

/* ---------- Gerätespeicher ---------- */
let idb;
const offenDb = () => idb ||= new Promise((ok, nein) => {
  const r = indexedDB.open('hub', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('daten'); r.result.createObjectStore('blaetter'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
});
export async function lade(lager, k) { const d = await offenDb(); return new Promise((ok, nein) => { const r = d.transaction(lager).objectStore(lager).get(k); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }); }
export async function lege(lager, k, v) { const d = await offenDb(); return new Promise((ok, nein) => { const t = d.transaction(lager, 'readwrite'); v === undefined ? t.objectStore(lager).delete(k) : t.objectStore(lager).put(v, k); t.oncomplete = () => ok(); t.onerror = () => nein(t.error); t.onabort = () => nein(t.error); }); }
async function leere() { const d = await offenDb(); return new Promise(ok => { const t = d.transaction(['daten', 'blaetter'], 'readwrite'); t.objectStore('daten').clear(); t.objectStore('blaetter').clear(); t.oncomplete = ok; }); }

/* ---------- GitHub ---------- */
export class NetzFehler extends Error { constructor(art, status) { super(art); this.art = art; this.status = status; } }
const pfadUrl = p => p.split('/').map(encodeURIComponent).join('/');
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
export const G = {
  zugang: null,
  async ruf(weg, opt = {}, roh = false) {
    let r;
    try {
      r = await fetch('https://api.github.com' + weg, {...opt, cache: 'no-store', headers: {Accept: roh ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + this.zugang.token, ...(opt.body ? {'Content-Type': 'application/json'} : {})}});
    } catch { throw new NetzFehler('offline'); }
    if (r.ok) return roh ? r.arrayBuffer() : r.json();
    if (r.status === 401) throw new NetzFehler('schluessel', 401);
    if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw new NetzFehler('limit', r.status);
    if (r.status === 403) throw new NetzFehler('recht', 403);
    if (r.status === 404) throw new NetzFehler('fehlt', 404);
    if (r.status === 409 || r.status === 422) throw new NetzFehler('konflikt', r.status);
    throw new NetzFehler('server', r.status);
  },
  async baum(repo) {
    const zweig = (await this.ruf(`/repos/${repo}`)).default_branch;
    let t; try { t = await this.ruf(`/repos/${repo}/git/trees/${encodeURIComponent(zweig)}?recursive=1`); } catch (e) { if (e.art === 'konflikt') return {zweig, dateien: []}; throw e; } // 409: Repo noch ganz leer
    if (t.truncated) throw new NetzFehler('server');
    return {zweig, dateien: t.tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha])};
  },
  blob: (repo, sha) => G.ruf(`/repos/${repo}/git/blobs/${sha}`, {}, true),
  schreibe: (repo, pfad, bytes, sha, was) => G.ruf(`/repos/${repo}/contents/${pfadUrl(pfad)}`, {method: 'PUT', body: JSON.stringify({message: was, content: b64(bytes), ...(sha ? {sha} : {})})}),
  loesche: (repo, pfad, sha) => G.ruf(`/repos/${repo}/contents/${pfadUrl(pfad)}`, {method: 'DELETE', body: JSON.stringify({message: 'Entfernt: ' + pfad, sha})}),
  async sha(repo, pfad) { try { return (await this.ruf(`/repos/${repo}/contents/${pfadUrl(pfad)}`)).sha; } catch (e) { if (e.art === 'fehlt') return null; throw e; } }
};

/* ---------- Einträge ---------- */
const FRISCH = 90e3; // so lange kann GitHub nach dem Schreiben noch den alten Stand zeigen
const te = new TextEncoder(), td = new TextDecoder();
export const S = {
  d: new Map(), baeume: {}, status: 'ruhig', horcher: () => {}, frisch: new Map(), laeuft: null, nochmals: false,
  async start() {
    this.d = new Map((await lade('daten', 'eintraege') || []).map(f => [f.id, f]));
    this.baeume = await lade('daten', 'baeume') || {};
    G.zugang = await lade('daten', 'zugang') || null;
  },
  alle(typ) { return [...this.d.values()].filter(f => f.typ === typ && !f.weg); },
  hol(id) { const f = this.d.get(id); return f && !f.weg ? f : null; },
  warten() { return [...this.d.values()].filter(f => f.neu).length; },
  sichere() { return this.schreibt = (this.schreibt || Promise.resolve()).then(() => lege('daten', 'eintraege', [...this.d.values()])).catch(() => this.horcher('voll')); },
  neu(typ, kopf, basis) {
    let b = ORDNER[typ] + '/' + kuerzel(basis || kopf.titel), id = b, n = 2; while (this.d.has(id)) id = b + '-' + n++;
    const f = {id, typ, kopf, text: '', sha: null, basis: {}, neu: 1};
    this.d.set(id, f); this.geaendert(); return f;
  },
  aendere(id, kopf) {
    const f = this.d.get(id); if (!f) return;
    const k = {...f.kopf, ...kopf}; if (JSON.stringify(k) === JSON.stringify(f.kopf)) return f;
    const g = {...f, kopf: k, neu: (f.neu || 0) + 1}; this.d.set(id, g); this.geaendert(); return g;
  },
  entferne(id) { const f = this.d.get(id); if (!f) return null; this.d.set(id, {...f, weg: 1, neu: (f.neu || 0) + 1}); this.geaendert(); return f; },
  zurueck(f) { const j = this.d.get(f.id), {weg, ...g} = j || f; this.d.set(f.id, {...g, ...(j ? {} : {sha: null, basis: {}}), neu: (g.neu || 0) + 1}); this.geaendert(); },
  geaendert() { this.sichere(); this.horcher('daten'); clearTimeout(this.uhr); this.uhr = setTimeout(() => this.gleiche(), 1200); },
  gleiche() {
    if (!G.zugang) return Promise.resolve();
    if (this.laeuft) { this.nochmals = true; return this.laeuft; }
    return this.laeuft = this._gleiche().finally(() => { this.laeuft = null; if (this.nochmals) { this.nochmals = false; if (this.status === 'ruhig') this.gleiche(); } });
  },
  async _gleiche() {
    this.setze('gleicht');
    try { await this.sende(); await this.empfange(); this.setze('ruhig'); }
    catch (e) { this.setze(e instanceof NetzFehler ? e.art : 'server'); if (!(e instanceof NetzFehler)) console.error(e); }
  },
  setze(s) { if (this.status !== s) { this.status = s; this.horcher('status'); } },
  async sende() {
    const R = G.zugang.daten;
    for (const {id} of [...this.d.values()].filter(f => f.neu)) {
      for (let v = 0; ; v++) {
        const f = this.d.get(id); if (!f?.neu) break;
        const marke = f.neu, pfad = id + '.md';
        try {
          if (f.weg) { if (f.sha) await G.loesche(R, pfad, f.sha); if (this.d.get(id)?.neu === marke) this.d.delete(id); else this.d.set(id, {...this.d.get(id), sha: null, basis: {}}); this.frisch.set(id, {bis: Date.now() + FRISCH, alt: f.sha, weg: 1}); }
          else {
            const r = await G.schreibe(R, pfad, te.encode(schreibeMd(f)), f.sha, (f.sha ? 'Geändert: ' : 'Neu: ') + (f.kopf.titel || id));
            const j = this.d.get(id); this.d.set(id, {...j, sha: r.content.sha, basis: f.kopf, neu: j.neu === marke ? 0 : j.neu}); this.frisch.set(id, {bis: Date.now() + FRISCH, alt: f.sha});
          }
          await this.sichere(); break;
        } catch (e) {
          if (!['konflikt', 'fehlt'].includes(e.art) || v > 3) throw e;
          if (e.art === 'fehlt' && !f.weg) throw e; // Repo nicht erreichbar
          const sha = await G.sha(R, pfad), j = this.d.get(id);
          if (!sha) { this.d.set(id, {...j, sha: null, basis: {}}); continue; }
          if (f.weg) { this.d.set(id, {...j, sha}); continue; }
          // Anderes Gerät war schneller: dessen Stand nehmen, eigene geänderte Felder darüberlegen
          const fern = liesMd(td.decode(await G.blob(R, sha))) || {kopf: {}, text: j.text}, k = {...fern.kopf};
          for (const x of new Set([...Object.keys(j.kopf), ...Object.keys(j.basis || {})])) if (JSON.stringify(j.kopf[x]) !== JSON.stringify(j.basis?.[x])) k[x] = j.kopf[x];
          this.d.set(id, {...j, kopf: k, text: fern.text, basis: fern.kopf, sha}); this.horcher('daten');
        }
      }
    }
  },
  async empfange() {
    const R = G.zugang.daten, {dateien} = await G.baum(R), da = new Set(); let anders = false;
    const hol = [];
    for (const [pfad, sha] of dateien) {
      const m = /^([a-z]+)\/([^/]+)\.md$/.exec(pfad); if (!m || !TYP[m[1]]) continue;
      const id = pfad.slice(0, -3), f = this.d.get(id), fr = this.frisch.get(id); da.add(id);
      if (f?.neu || f?.sha === sha) continue;
      if (fr && fr.bis > Date.now() && fr.alt === sha) continue;
      hol.push([id, TYP[m[1]], sha]);
    }
    for (let i = 0; i < hol.length; i += 8) await Promise.all(hol.slice(i, i + 8).map(async ([id, typ, sha]) => {
      const x = liesMd(td.decode(await G.blob(R, sha))); if (!x || this.d.get(id)?.neu) return;
      this.d.set(id, {id, typ, ...x, sha, basis: x.kopf, neu: 0}); anders = true;
    }));
    for (const f of [...this.d.values()]) if (!da.has(f.id) && !f.neu && !(this.frisch.get(f.id)?.bis > Date.now())) { this.d.delete(f.id); anders = true; }
    if (anders) { await this.sichere(); this.horcher('daten'); }
  },
  async trenne() { G.zugang = null; this.d.clear(); this.baeume = {}; await leere(); }
};

/* ---------- Blätter aus den Material-Repos ---------- */
export const gitUrl = (repo, zweig, pfad) => `https://github.com/${repo}/blob/${encodeURIComponent(zweig)}/${pfadUrl(pfad)}`;
export function liesGit(url) {
  const m = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([^/]+)\/([^?#]+)/.exec(url || ''); if (!m) return null;
  try { return {repo: m[1], zweig: decodeURIComponent(m[2]), pfad: m[3].split('/').map(decodeURIComponent).join('/')}; } catch { return null; }
}
const shaVon = g => S.baeume[g.repo]?.dateien.find(x => nfc(x[0]) === nfc(g.pfad))?.[1];
export const B = {
  da: new Set(), fehler: new Map(),
  async start() { this.da = new Set(await new Promise(async ok => { const r = (await offenDb()).transaction('blaetter').objectStore('blaetter').getAllKeys(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); })); },
  async baeume(repos) { let anders = false; for (const r of new Set(repos.filter(Boolean))) { try { S.baeume[r] = await G.baum(r); this.fehler.delete(r); anders = true; } catch (e) { this.fehler.set(r, e.art || 'server'); if (e.art === 'offline') break; } } if (anders) await lege('daten', 'baeume', S.baeume); },
  offline(url) { const g = liesGit(url); return !!g && this.da.has(url); },
  async hol(url) {
    const g = liesGit(url); if (!g) throw new NetzFehler('fehlt');
    const alt = await lade('blaetter', url), sha = shaVon(g);
    if (alt && (!sha || alt.sha === sha)) return alt.daten;
    try {
      const s = sha || await G.sha(g.repo, g.pfad); if (!s) throw new NetzFehler('fehlt');
      const daten = await G.blob(g.repo, s); await lege('blaetter', url, {sha: s, daten}); this.da.add(url); return daten;
    } catch (e) { if (alt) return alt.daten; throw e; }
  },
  async alle(urls) { // alle verknüpften Blätter still herunterladen und Altes wegräumen
    let n = 0; for (const u of urls) { if (!liesGit(u)) continue; try { await this.hol(u); } catch (e) { n++; if (e.art === 'offline' || e.art === 'limit') return n; } }
    for (const u of [...this.da]) if (!urls.includes(u)) { await lege('blaetter', u, undefined); this.da.delete(u); }
    return n;
  }
};
