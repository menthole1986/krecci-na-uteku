// Závod na dvou telefonech. Telefony se najdou podle čtyřmístného kódu přes veřejný server a knihovnu PeerJS (MIT),
// pak už si posílají data přímo mezi sebou (WebRTC). Posílá se jen poloha křečka a události závodu, žádná jména ani zprávy.
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', SUM = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR', PRE = 'kh5vq-';
const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : null);
const ms = () => performance.now();

// stav závodu, čte ho bonus 6
export const net = { on: false, host: false, me: 'lili', t0: null, peer: null, peerDone: 0, round: 0, mine: false, his: false, seeds: [], quiet: false, now: () => ms() + off };
let me = null, ev = null, st = null, cb = {}, ver = '', gen = 0, off = 0, samples = [], seen = 0, watch = 0, limit = 0, sent = 0, readyMe = false, readyHis = false;

const fresh = () => { Object.assign(net, { t0: null, peer: null, peerDone: 0, mine: false, his: false, seeds: [], quiet: false }); readyMe = readyHis = false; sent = 0; };
const say = (o) => { if (ev && ev.open) ev.send(JSON.stringify(o)); };
const fast = (o) => { if (st && st.readyState === 'open') { if (st.bufferedAmount < 20000) st.send(JSON.stringify(o)); } };

// knihovna se stáhne, až když někdo otevře závod na dvou telefonech
let lib = null;
const load = () => lib || (lib = new Promise((ok, no) => { if (window.Peer) { ok(window.Peer); return; } const s = document.createElement('script'); s.src = LIB; s.integrity = SUM; s.crossOrigin = 'anonymous'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; s.remove(); no(); }; document.head.append(s); }));
export const prepare = () => { load().catch(() => {}); };

function stop() { gen++; clearInterval(watch); clearTimeout(limit); const a = me; me = ev = st = null; net.on = false; if (a) a.destroy(); }
// konec: druhý telefon se to hned dozví
export function close() { if (!me) { gen++; return; } say({ k: 'bye' }); const a = me; if (net.on) { me = null; setTimeout(() => a.destroy(), 400); } stop(); fresh(); }
function lost(why) { const was = net.on, c = cb; stop(); if (was) c.lost(why); else c.fail(why); }
addEventListener('pagehide', () => say({ k: 'bye' }));

// přihlášení k serveru; když čekání na druhý telefon přeruší výpadek, přihlásí se znovu pod stejným kódem
function sign(id, onOpen, onTaken) {
  const g = gen; let tries = 0;
  load().then((Peer) => {
    if (g !== gen) return; const opt = { debug: 0 }; if (net.relay) opt.config = { ...new Peer().options.config, iceTransportPolicy: 'relay' };
    const a = me = id ? new Peer(id, opt) : new Peer(opt), back = () => { if (g !== gen || a !== me || net.on || a.destroyed) return; if (++tries > 6) { lost('server'); return; } setTimeout(() => { if (g === gen && a === me && !net.on && a.disconnected && !a.destroyed) a.reconnect(); }, 500 + tries * 900); };
    a.on('open', () => { tries = 0; if (g === gen && onOpen) { const f = onOpen; onOpen = null; f(a); } });
    a.on('disconnected', back);
    a.on('error', (e) => {
      if (g !== gen || a !== me || net.on) return;
      if (e.type === 'unavailable-id' && onTaken) { me = null; a.destroy(); onTaken(); } else if (e.type === 'peer-unavailable') lost('none'); else if (e.type === 'webrtc' || e.type === 'browser-incompatible') lost('path'); else if (a.destroyed) lost('server');
    });
  }).catch(() => { if (g === gen) lost('server'); });
}
// dvě cesty: spolehlivá na události a rychlá na polohu, kde se ztracená zpráva už neopakuje
function wire(c) {
  const g = gen;
  c.on('open', () => {
    if (g !== gen) { c.close(); return; } if (ev && ev !== c) { c.send('{"k":"busy"}'); setTimeout(() => c.close(), 500); return; }   // závod je jen pro dva
    ev = c; st = c.peerConnection.createDataChannel('s', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); const d = st;
    d.onmessage = (e) => { if (d === st) read(e.data); }; const hi = () => { if (d !== st || d.hi) return; d.hi = true; say({ k: 'hi', v: ver, who: net.me }); if (!net.host) ping(); };
    if (d.readyState === 'open') hi(); else d.onopen = hi;
  });
  c.on('data', (d) => { if (c === ev) read(d); });
  const end = () => { if (c !== ev || g !== gen) return; if (net.on || !net.host) lost(net.on ? 'drop' : 'path'); else { ev = st = null; } };
  c.on('close', end); c.on('error', end);
}
function read(text) { if (typeof text !== 'string' || text.length > 600) return; let m; try { m = JSON.parse(text); } catch { return; } if (m && typeof m === 'object') { seen = ms(); net.quiet = false; take(m); } }
// společné hodiny: druhý telefon si dopočítá čas prvního z nejrychlejší odpovědi
const ping = () => fast({ k: 'p', a: ms() });

function begin(opts, kind) { close(); stop(); fresh(); cb = opts; ver = opts.version; net.host = !!kind; net.me = kind || 'faflik'; net.round = 0; off = 0; samples = []; }
export function create(kind, opts) {
  begin(opts, kind);
  const open = () => { const code = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000); sign(PRE + code, (a) => { a.on('connection', wire); cb.code(code); }, open); };
  open();
}
export function join(code, opts) {
  begin(opts, null); const g = gen;
  limit = setTimeout(() => { if (g === gen && !net.on) lost(me && me.open ? 'path' : 'server'); }, 20000);
  sign(null, (a) => wire(a.connect(PRE + code, { reliable: true, serialization: 'raw' })));
}

function connected() {
  net.on = true; clearTimeout(limit); seen = ms(); let last = ms(), n = 0;
  watch = setInterval(() => {
    const t = ms(); if (t - last > 3000) seen = t; last = t;   // telefon spal, druhému se musí dát čas ozvat
    if (!net.host && (n++ < 8 || n % 3 === 0)) ping(); if (net.host && n++ % 3 === 0) fast({ k: 'h' });
    net.quiet = t - seen > 2000; if (t - seen > 20000) lost('drop');
  }, 330);
  cb.ready(net.me);
}
function go() { if (net.host && readyMe && readyHis && net.t0 == null) { net.t0 = net.now() + 600; say({ k: 'go', t: net.t0 }); } }
function rematch() { if (!net.mine || !net.his) return; fresh(); net.round++; cb.again(); }

function take(m) {
  switch (m.k) {
    case 'hi': if (net.on) return; if (m.v !== ver) { say({ k: 'old' }); setTimeout(() => lost('version'), 300); return; } if (!net.host) net.me = m.who === 'faflik' ? 'lili' : 'faflik'; connected(); return;
    case 'old': lost('version'); return;
    case 'busy': if (!net.on) lost('busy'); return;
    case 'p': if (net.host && num(m.a, -1e15, 1e15) != null) fast({ k: 'q', a: m.a, b: ms() }); return;
    case 'q': { const t = ms(), a = num(m.a, 0, t), b = num(m.b, -1e15, 1e15); if (net.host || a == null || b == null) return; samples.push([t - a, b - (a + t) / 2]); if (samples.length > 12) samples.shift(); off = samples.reduce((x, y) => (y[0] < x[0] ? y : x))[1]; net.rtt = Math.min(...samples.map((x) => x[0])); return; }
    case 'bye': if (net.on) lost('bye'); return;
  }
  if (!net.on) return;
  switch (m.k) {
    case 's': { if (m.r !== net.round || !Array.isArray(m.d) || (net.peer && !(m.t > net.peer.t))) return; const d = m.d.map((v) => num(v, -5000, 5000)), t = num(m.t, -1e15, 1e15); if (d.length !== 7 || d.includes(null) || t == null) return; net.peer = { t, x: d[0], y: d[1], z: d[2], vx: d[3], vy: d[4], vz: d[5], my: d[6] }; return; }
    case 'ready': readyHis = true; go(); return;
    case 'go': if (!net.host) net.t0 = num(m.t, -1e15, 1e15); return;
    case 'seed': if (Number.isInteger(m.i) && net.seeds.length < 200) net.seeds.push(m.i); return;
    case 'done': net.peerDone = num(m.t, 1, 3600) || 0; return;
    case 'pause': cb.pause(!!m.on); return;
    case 'again': net.his = true; cb.wants(); rematch(); return;
  }
}
// ---------- co volá závod
net.ready = () => { if (readyMe || !net.on || (!net.host && !samples.length)) return; readyMe = true; say({ k: 'ready' }); go(); };
net.send = (p, my) => { const t = ms(); if (t - sent < 32) return; sent = t; const r = (v) => Math.round(v * 100) / 100; fast({ k: 's', r: net.round, t: net.now(), d: [p.x, p.y, p.z, p.vx, p.vy, p.vz, my].map(r) }); };
net.seed = (i) => say({ k: 'seed', i });
net.done = (t) => say({ k: 'done', t });
net.pause = (on) => say({ k: 'pause', on });
net.again = () => { if (net.mine || !net.on) return; net.mine = true; say({ k: 'again' }); rematch(); };
