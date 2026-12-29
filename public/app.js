import { Idiomorph } from './vendor/idiomorph.esm.js';
import { PROGRAM, AWARDS, QUOTE_AWARD, PRED_QUESTIONS, MISSIONS, PHOTO_REQUIRED, PHOTO_THEMES, PPT_RULES, SPIELE } from './content.js';

const $ = id => document.getElementById(id);
const store = { get: k => { try { return localStorage.getItem('sv_' + k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('sv_' + k) : localStorage.setItem('sv_' + k, v); } catch { } } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const params = new URLSearchParams(location.search);
const TV = params.has('tv');
if (TV) document.body.classList.add('tv');

let token = TV ? null : store.get('token');
let tvCode = TV ? store.get('tvcode') : null;
let S = null, ws = null, offset = 0, lastFx = null, offline = false, retry = 1000;
let tab = 'live', sub = null, lobby = null, joinPid = null, showSecret = false, busy = false;
const drafts = {};

// ---------- Netzwerk ----------
async function api(path, body) {
  const res = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token && { 'x-token': token }) }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: 'Server nicht erreichbar.' }));
  if (!res.ok) throw new Error(data.error || 'Fehler');
  return data;
}
async function send(type, extra = {}) {
  try { return await api('action', { type, ...extra }); }
  catch (e) { toast(e.message === 'Failed to fetch' ? 'Keine Verbindung. Nochmal versuchen.' : e.message); return null; }
}
function connect() {
  if (ws) { ws.onclose = null; ws.close(); }
  const q = token ? 't=' + token : 'c=' + encodeURIComponent(tvCode);
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws?${q}`);
  ws.onopen = () => { retry = 1000; offline = false; };
  ws.onmessage = e => {
    if (e.data === 'pong') return;
    const d = JSON.parse(e.data);
    if (d.logout) return logout();
    S = d; offset = d.now - Date.now(); handleFx(); render();
  };
  ws.onclose = () => { offline = true; render(); setTimeout(() => (token || tvCode) && connect(), retry); retry = Math.min(retry * 2, 8000); };
}
function logout() { token = null; tvCode = null; store.set('token', null); store.set('tvcode', null); S = null; if (ws) { ws.onclose = null; ws.close(); ws = null; } lobby = null; joinPid = null; tab = 'live'; sub = null; showSecret = false; lastFx = null;
  for (const k of Object.keys(drafts)) delete drafts[k];
  render(); loadStatus();
}
setInterval(() => ws?.readyState === 1 && ws.send('ping'), 25000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (token || tvCode) && ws?.readyState !== 1) connect(); });

// ---------- Effekte ----------
let audio = null;
document.addEventListener('pointerdown', () => { try { audio ||= new AudioContext(); audio.resume(); } catch { } });
function tone(freqs, step = .12, type = 'triangle') {
  if (!audio) return;
  freqs.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * step; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .4); });
}
const fanfare = () => tone([523, 659, 784, 1047, 784, 1047], .13);
let parts = [], anim = false;
function confetti(n = 180) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('fx'); c.width = innerWidth; c.height = innerHeight;
  for (let i = 0; i < n; i++) parts.push({ x: Math.random() * c.width, y: -Math.random() * c.height * .6, vx: Math.random() * 4 - 2, vy: 2 + Math.random() * 4, s: 5 + Math.random() * 7, a: Math.random() * 6, col: ['#e9c46a', '#fff1c1', '#c9ced9', '#ff6b9d', '#7bdff2'][i % 5] });
  if (anim) return; anim = true;
  const g = c.getContext('2d');
  (function loop() {
    g.clearRect(0, 0, c.width, c.height);
    parts = parts.filter(p => p.y < c.height + 20);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.a += .1; g.fillStyle = p.col; g.fillRect(p.x, p.y, p.s, p.s * Math.abs(Math.cos(p.a)) + 1); }
    if (parts.length) requestAnimationFrame(loop); else anim = false;
  })();
}
function handleFx() {
  const f = S.fx;
  if (lastFx === null) { lastFx = f.n; return; }
  if (f.n === lastFx) return;
  lastFx = f.n;
  if (f.kind === 'reveal') { const aw = S.awards.list[S.awards.active]; const wait = aw?.status === 'revealed' ? Math.max(0, aw.revealAt - S.now) : 0; for (let i = 0; i < wait / 1000; i++) setTimeout(() => tone([220 + i * 60], .1, 'square'), i * 1000); setTimeout(() => { fanfare(); confetti(); render(); }, wait + 50); }
  else if (f.kind === 'midnight') { confetti(300); fanfare(); }
  else if (f.kind === 'toast') { tone([1568, 2093], .08, 'sine'); confetti(60); }
  else tone([440, 660], .12);
}

function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3500); }

// ---------- Bausteine ----------
const P = id => S.players.find(p => p.id === Number(id));
const N = id => esc(P(id)?.name ?? '?');
const names = list => list.map(N).join(' & ');
const img = id => `/api/img/${id}?${token ? 't=' + token : 'c=' + encodeURIComponent(tvCode)}`;
const catName = k => (PHOTO_REQUIRED.find(c => c[0] === k) || PHOTO_THEMES.find(c => c[0] === k))?.[1] ?? k;
const btn = (label, act, data = {}, cls = '', disabled = false) => `<button type="button" class="${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${disabled ? 'disabled' : ''}>${label}</button>`;
const srv = (label, type, extra = {}, cls = '', disabled = false) => btn(label, 'send', { msg: JSON.stringify({ type, ...extra }) }, cls, disabled);
const isMod = () => !!S.me?.mod && !TV;
const modBox = html => isMod() && html ? `<div class="card mod"><p class="muted">🎛️ Moderation</p>${html}</div>` : '';
const personButtons = (ids, act, data, sel) => `<div class="grid">${ids.map(id => btn(N(id), act, { ...data, id }, sel === id ? 'sel' : '')).join('')}</div>`;
const votedInfo = (voted, total) => `<p class="muted center">${voted} von ${total} haben abgestimmt</p><div class="bar"><i style="width:${total ? voted / total * 100 : 0}%"></i></div>`;
const options = (list, sel, ph) => `<option value="">${ph}</option>` + list.map(([v, l]) => `<option value="${esc(v)}" ${String(sel) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('');
const shotWord = id => (id === S.me?.id && P(id)?.noAlc) ? 'alkoholfreier Shot' : 'Shot (mit oder ohne Alkohol)';

function countdown() {
  return `<div class="count" data-countdown></div>`;
}
function tick() {
  const left = new Date(2027, 0, 1).getTime() - (Date.now() + offset);
  document.querySelectorAll('[data-countdown]').forEach(el => {
    if (left <= 0) { el.innerHTML = '<div><b>🎆 2027!</b><small>Frohes neues Jahr!</small></div>'; return; }
    const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
    el.innerHTML = [[d, 'Tage'], [h, 'Std'], [m, 'Min'], [s, 'Sek']].filter((x, i) => i || d).map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><small>${l}</small></div>`).join('');
  });
  // Die letzten 10 Sekunden groß, dann Feuerwerk. Das Programm selbst schaltet nicht weiter.
  const o = $('overlay');
  if (S && left > 0 && left <= 10000) { const n = Math.ceil(left / 1000); if (o.dataset.n !== String(n)) { o.dataset.n = n; o.innerHTML = `<div class="drum" style="font-size:40vmin">${n}</div>`; tone([880], .1, 'square'); } }
  else if (S && left <= 0 && left > -20000 && !o.dataset.done) { o.dataset.done = 1; o.innerHTML = '<div class="winner" style="font-size:14vmin">Frohes neues Jahr<br>2027! 🥂</div>'; confetti(500); fanfare(); let i = 0; const h = setInterval(() => { confetti(150); if (++i > 8) { clearInterval(h); o.innerHTML = ''; } }, 1500); }
  document.querySelectorAll('[data-reveal]').forEach(el => { const s = Math.ceil((Number(el.dataset.reveal) - Date.now() - offset) / 1000); if (s <= 0) render(); else el.textContent = s; });
}
setInterval(tick, 250);

// ---------- Programm ----------
function programHeader(full) {
  const pr = S.program, cur = pr.current;
  const doneN = pr.status.filter(x => x === 'fertig' || x === 'übersprungen').length;
  const next = PROGRAM.findIndex((_, i) => i > (cur ?? -1) && pr.status[i] === 'offen');
  const running = cur !== null && pr.status[cur] === 'läuft';
  return `<div class="card gold center"><p class="muted">${running ? 'JETZT' : cur !== null ? 'GERADE BEENDET' : 'GLEICH GEHT’S LOS'}</p>
    <h2>${cur !== null ? PROGRAM[cur].icon + ' ' + PROGRAM[cur].title : '🥂 Willkommen'}</h2>
    ${next >= 0 ? `<p class="muted">Als Nächstes: ${PROGRAM[next].icon} ${PROGRAM[next].title} (${esc(pr.times[next])})</p>` : ''}
    <div class="bar" style="margin-top:10px"><i style="width:${doneN / PROGRAM.length * 100}%"></i></div></div>${full ? countdown() : ''}`;
}
function programList() {
  const pr = S.program;
  return PROGRAM.map((p, i) => `<div class="card ${pr.current === i && pr.status[i] === 'läuft' ? 'gold' : ''}">
    <h3>${p.icon} ${p.title}</h3><p class="muted">${esc(pr.times[i])} · ${pr.status[i]}</p>
    ${isMod() ? `<p class="muted">💡 ${p.mod}</p>
      ${srv(pr.status[i] === 'offen' ? '▶ Start' : '↻ Erneut', 'program', { do: 'start', index: i }, 'small')}
      ${srv('■ Beenden', 'program', { do: 'end', index: i }, 'small', pr.status[i] !== 'läuft')}
      ${srv('⏭ Überspringen', 'program', { do: 'skip', index: i }, 'small')}
      ${btn('🕒 Zeit', 'time', { index: i }, 'small')}` : ''}
  </div>`).join('');
}

// ---------- Awards ----------
function awardStage(i) {
  const a = S.awards.list[i], info = AWARDS[i], me = S.me?.id;
  let html = `<div class="card gold center"><p class="muted">AWARD ${i + 1} VON ${AWARDS.length}</p><h2>🏆 ${info.title}</h2><p>${info.desc}</p></div>`;
  const quoteList = () => S.quotes.map(q => `<div class="row"><span>„${esc(q.text)}“<br><span class="muted">– ${N(q.author)}</span></span></div>`).join('');
  if (a.status === 'voting') {
    if (a.candidates) html += `<p class="center big">⚔️ Stichwahl: ${names(a.candidates)}</p>`;
    if (TV || me == null) html += `<div class="card">${i === QUOTE_AWARD ? quoteList() : ''}<p class="big">📱 Jetzt am Handy abstimmen!</p></div>`;
    else if (a.voted.includes(me)) html += `<div class="card center"><p class="big">✅ Stimme ist drin: ${N(a.mine)}</p></div>`;
    else if (i === QUOTE_AWARD && S.quotes.length) {
      const list = S.quotes.filter(q => q.author !== me && (!a.candidates || a.candidates.includes(q.author)));
      html += `<div class="card">${list.map(q => btn(`„${esc(q.text)}“<br><span class="muted">– ${N(q.author)}</span>`, 'awardVote', { award: i, id: q.author, quote: q.id })).join('') || '<p>Kein wählbares Zitat für dich.</p>'}</div>`;
    } else html += `<div class="card">${personButtons(S.players.map(p => p.id).filter(id => id !== me && (!a.candidates || a.candidates.includes(id))), 'awardVote', { award: i })}<p class="muted">Selbstwahl gibt’s nicht. Netter Versuch.</p></div>`;
    html += votedInfo(a.voted.length, S.players.length);
  } else if (a.status === 'closed') html += `<div class="card center"><div class="drum">✉️</div><p class="big">Die Abstimmung ist zu. Der Umschlag bitte …</p></div>`;
  else if (a.status === 'tie') html += `<div class="card center"><p class="big">⚖️ Gleichstand zwischen ${names(a.candidates)}!</p><p class="muted">Stichwahl oder geteilter Award?</p></div>`;
  else if (a.status === 'revealed') {
    if (a.revealAt > Date.now() + offset) return html + `<div class="card center"><p class="muted">Und der Award geht an …</p><div class="drum" data-reveal="${a.revealAt}">5</div></div>`;
    const top = Math.max(...Object.values(a.counts));
    html += `<div class="card gold center"><p class="muted">Und der Award geht an …</p><div class="winner">${names(a.winners)}</div>
      ${(a.quotes || []).map(q => `<p class="big">„${esc(q)}“</p>`).join('')}
      <p>🎤 Dankesrede! Jetzt. Keine Ausreden.</p><p>🥂 Danach mit <b>zwei Personen</b> anstoßen.</p>
      ${a.toast.length ? `<p class="green">Angestoßen wird mit ${names(a.toast)}!</p>` : ''}</div>
      <div class="card">${Object.entries(a.counts).sort((x, y) => y[1] - x[1]).map(([id, n]) => `<div class="row"><span>${N(id)}</span><div class="bar" style="flex:1"><i style="width:${n / top * 100}%"></i></div><b>${n}</b></div>`).join('')}</div>`;
    if (!TV && !a.toast.length && (a.winners.includes(me) || isMod())) {
      const pool = S.players.filter(p => !a.winners.includes(p.id)).map(p => [p.id, p.name]);
      html += `<div class="card"><h3>Mit wem wird angestoßen?</h3><select data-k="t1-${i}">${options(pool, drafts['t1-' + i], 'Person 1')}</select><select data-k="t2-${i}">${options(pool, drafts['t2-' + i], 'Person 2')}</select>${btn('🥂 Anstoßen', 'toastWith', { award: i }, 'primary')}</div>`;
    }
  }
  const c = (l, d, cls) => srv(l, 'award', { do: d, award: i }, cls);
  html += modBox(
    (a.status === 'voting' ? c('🔒 Abstimmung schließen', 'close', 'primary') : '') +
    (a.status === 'closed' ? c('✨ Gewinner enthüllen', 'reveal', 'primary') : '') +
    (a.status === 'tie' ? c('⚔️ Stichwahl starten', 'runoff', 'primary') + c('🤝 Beide/alle gewinnen', 'share') : '') +
    (a.status === 'revealed' ? (a.speech ? '<p class="green">✓ Dankesrede gehalten</p>' : c('🎤 Dankesrede gehalten', 'speech')) + c('➡️ Zur Übersicht / nächster Award', 'overview', 'primary') : '') +
    btn('↺ Kategorie zurücksetzen', 'confirm', { msg: JSON.stringify({ type: 'award', do: 'reset', award: i }), q: 'Stimmen dieser Kategorie löschen?' }, 'small'));
  return html;
}
function awardsPage() {
  const A = S.awards;
  if (A.active !== null && sub !== 'overview') return awardStage(A.active) + btn('📋 Alle Kategorien', 'sub', { sub: 'overview' }, 'small');
  let html = `<h2>🏆 Awards 2026</h2>` + (A.active !== null ? btn('← Zur laufenden Kategorie', 'sub', { sub: '' }) : '');
  if (A.list[QUOTE_AWARD].status === 'wait' && !TV) {
    const mine = S.quotes.filter(q => q.by === S.me.id);
    html += `<div class="card"><h3>💬 Zitat des Jahres einreichen</h3><p class="muted">Bis zu 3 Stück. Die anderen sehen sie erst bei der Abstimmung.</p>
      ${mine.map(q => `<div class="row"><span>„${esc(q.text)}“ – ${N(q.author)}</span>${srv('✕', 'delQuote', { id: q.id }, 'small')}</div>`).join('')}
      ${mine.length < 3 ? `<select data-k="qa">${options(S.players.map(p => [p.id, p.name]), drafts.qa, 'Wer hat’s gesagt?')}</select><input data-k="qt" maxlength="200" placeholder="Das legendäre Zitat" value="${esc(drafts.qt)}">${btn('Einreichen', 'quote')}` : ''}</div>`;
  }
  html += A.list.map((a, i) => `<div class="card ${a.status === 'revealed' ? 'gold' : ''}"><h3>${i + 1}. ${AWARDS[i].title}</h3>
    ${a.status === 'revealed' && a.revealAt <= Date.now() + offset ? `<p class="big">🏆 ${names(a.winners)}</p>` : `<p class="muted">${a.status === 'wait' ? 'Noch geheim' : 'Läuft gerade'}</p>`}
    ${isMod() && a.status === 'wait' ? srv('▶ Kategorie starten', 'award', { do: 'start', award: i }, 'primary') : ''}</div>`).join('');
  return html;
}

// ---------- Predictions ----------
function predPage() {
  const { a, b } = S.pred, me = S.me?.id;
  let html = `<h2>🔮 Predictions 2027</h2><p class="muted">Phase A: Gruppenabstimmung · Phase B: persönliche Predictions</p>`;
  if (b.status !== 'reading') {
    html += PRED_QUESTIONS.map((q, i) => {
      let body = '';
      if (a.status === 'wait') body = '<p class="muted">Startet gleich.</p>';
      else if (a.status === 'revealed') { const r = a.results[i]; body = r.top.length ? `<div class="winner" style="font-size:1.8em">${names(r.top)}</div><p class="center muted">${r.top.length > 1 ? '⚖️ Gleichstand! Das Schicksal kann sich nicht entscheiden.' : ''} ${r.counts[r.top[0]]} Stimme(n)</p>` : '<p>Keine Stimmen.</p>'; }
      else if (a.status === 'closed') body = '<p>🔒 Abstimmung beendet.</p>';
      else if (TV) body = votedInfo(a.voted[i].length, S.players.length);
      else if (a.voted[i].includes(me)) body = `<p>✅ Deine Wahl: ${N(a.mine[i])}</p>`;
      else body = personButtons(S.players.map(p => p.id), 'predVote', { q: i });
      return `<div class="card"><h3>${q}</h3>${body}</div>`;
    }).join('');
  }
  if (b.status === 'writing') {
    const total = S.players.length - 1;
    html += `<div class="card gold"><h3>✍️ Phase B: Deine Predictions</h3>`;
    if (!TV) {
      html += `<p class="muted">Schreib jeder Person eine. Du kannst bis zum Schluss ändern. Bleibt geheim bis zum Vorlesen.</p>` + S.players.filter(p => p.id !== me).map(p => `<label>Für ${esc(p.name)} ${b.mine[p.id] ? '✅' : ''}</label><textarea data-k="pr${p.id}" maxlength="400" placeholder="Ich glaube, dass du 2027 …">${esc(drafts['pr' + p.id] ?? b.mine[p.id] ?? '')}</textarea>${btn(b.mine[p.id] ? 'Änderung speichern' : 'Speichern', 'predText', { to: p.id }, 'small')}`).join('');
    }
    html += `</div><div class="card">${S.players.map(p => `<span class="tag ${b.progress[p.id] >= total ? 'on' : ''}">${esc(p.name)} ${b.progress[p.id]}/${total}</span>`).join('')}</div>`;
  }
  if (b.status === 'reading') {
    if (b.current) html += `<div class="card gold center"><p class="muted">Prediction für</p><div class="winner">${N(b.current.to)}</div><p class="big">„${esc(b.current.text)}“</p><p class="muted">– von ${N(b.current.from)}</p></div>`;
    else if (!b.revealed.length) html += `<div class="card center"><p class="big">📜 Alle Predictions sind versiegelt. Gleich wird vorgelesen.</p></div>`;
    if (!TV) html += S.players.map(p => { const got = b.revealed.filter(x => x.to === p.id); return got.length ? `<div class="card"><h3>Für ${esc(p.name)}</h3>${got.map(x => `<div class="row"><span>${esc(x.text)}<br><span class="muted">– ${N(x.from)}</span></span></div>`).join('')}</div>` : ''; }).join('');
  }
  const c = (l, t, d, cls) => srv(l, t, { do: d }, cls);
  html += modBox(
    (a.status === 'wait' ? c('▶ Phase A starten', 'predA', 'start', 'primary') : '') +
    (a.status === 'voting' ? c('🔒 Phase A schließen', 'predA', 'close', 'primary') : '') +
    (a.status === 'closed' ? c('✨ Ergebnisse zeigen', 'predA', 'reveal', 'primary') : '') +
    (a.status === 'revealed' && b.status === 'wait' ? c('▶ Phase B starten', 'predB', 'start', 'primary') : '') +
    (b.status === 'writing' ? c('🔒 Eingabe schließen', 'predB', 'close', 'primary') : '') +
    (b.status === 'reading' ? c('📖 Nächste Prediction aufdecken', 'predB', 'next', 'primary') + c('Alle auf einmal aufdecken', 'predB', 'all') + c('Eingabe wieder öffnen', 'predB', 'reopen', 'small') + btn('💾 Für 2027 herunterladen', 'export', {}, 'small') : '') +
    (b.status !== 'wait' ? btn('↺ Phase B löschen', 'confirm', { msg: '{"type":"predB","do":"reset"}', q: 'ALLE persönlichen Predictions löschen?' }, 'small') : a.status !== 'wait' ? btn('↺ Phase A löschen', 'confirm', { msg: '{"type":"predA","do":"reset"}', q: 'Phase A zurücksetzen?' }, 'small') : ''));
  return html;
}

// ---------- Missionen ----------
function questPage() {
  const q = S.quests, me = S.me?.id;
  let html = `<h2>🕵️ Geheime Sidequests</h2>`;
  if (q.status === 'none') html += `<div class="card center"><p class="big">Die Missionen sind noch unter Verschluss.</p></div>`;
  if (q.status !== 'none' && q.status !== 'reveal' && !TV) {
    html += q.mine === null ? '<div class="card">Du hast noch keine Mission.</div>' : `<div class="card secret">${showSecret ? `<p class="muted">DEINE MISSION</p><h2>${MISSIONS[q.mine].name}</h2><p>${MISSIONS[q.mine].task}</p>` : '<p class="big">🤫 Schaut dir jemand über die Schulter?</p>'}${btn(showSecret ? '🙈 Verstecken' : '👁️ Mission ansehen', 'secret', {}, 'primary')}<p class="muted">Tauschen ist nicht drin.</p></div>`;
  }
  if (q.status === 'running') html += `<div class="card"><p>Erfülle deine Mission unauffällig. Am Ende wird geraten.</p><p class="muted">Niemand muss trinken. Alkoholfrei zählt immer.</p></div>`;
  if (q.status === 'guessing') {
    if (TV) html += `<div class="card"><p class="big">🔍 Wer hatte welche Mission? Jetzt am Handy raten!</p>${S.players.map(p => `<span class="tag ${q.progress[p.id].guesses >= q.total - 1 && q.progress[p.id].answered ? 'on' : ''}">${esc(p.name)}</span>`).join('')}</div>`;
    else html += `<div class="card gold"><h3>Hast du deine Mission erfüllt?</h3><div class="grid">${srv('✅ Ja', 'questDone', { value: true }, q.myDone === true ? 'sel' : '')}${srv('❌ Nein', 'questDone', { value: false }, q.myDone === false ? 'sel' : '')}</div></div>
      <div class="card"><h3>Errate die anderen</h3>${S.players.filter(p => p.id !== me).map(p => `<label>${esc(p.name)} hatte …</label><select data-guess="${p.id}">${options(MISSIONS.map(m => [m.id, m.name]), q.myGuesses[p.id] ?? '', 'Mission wählen')}</select>`).join('')}<p class="muted">Wird sofort gespeichert.</p></div>
      <details class="card"><summary>Alle 11 Missionen nachlesen</summary>${MISSIONS.map(m => `<p><b>${m.name}:</b> <span class="muted">${m.task}</span></p>`).join('')}</details>`;
  }
  if (q.status === 'reveal') {
    if (!q.results.length) html += `<div class="card center"><p class="big">🥁 Die Akten liegen bereit …</p></div>`;
    const card = (r, big) => `<div class="card ${r.winner ? 'gold' : ''} center"><div class="${big ? 'winner' : 'big'}">${N(r.pid)}</div><h3>${MISSIONS[r.mission].name}</h3>${big ? `<p class="muted">${MISSIONS[r.mission].task}</p>` : ''}
      <p class="${r.unmasked ? 'red' : 'green'}">${r.unmasked ? '🚨 Enttarnt' : '🥷 Unenttarnt'} <span class="muted">(${r.right.length}/${r.of} richtig geraten)</span></p>
      <p class="${r.done ? 'green' : 'red'}">${r.done ? '✅ Mission erfüllt' : '❌ Nicht erfüllt'}</p>
      <p class="big">${r.winner ? '🏆 GEWONNEN!' : `🥃 Ein ${shotWord(r.pid)}`}</p>
      ${isMod() ? srv(r.unmasked ? 'Doch nicht enttarnt' : 'Als enttarnt werten', 'quests', { do: 'override', target: r.pid, field: 'unmasked', value: !r.unmasked }, 'small') + srv(r.done ? 'Als nicht erfüllt werten' : 'Als erfüllt werten', 'quests', { do: 'override', target: r.pid, field: 'done', value: !r.done }, 'small') : ''}</div>`;
    const list = [...q.results].reverse();
    if (list.length) html += card(list[0], true) + list.slice(1).map(r => card(r, false)).join('');
    if (q.results.length === q.total) html += `<div class="card gold center"><h2>Sieger:innen</h2><p class="big">${q.results.filter(r => r.winner).map(r => N(r.pid)).join(', ') || 'Niemand. Ihr seid alle furchtbare Agenten.'}</p></div>`;
  }
  const c = (l, d, cls) => srv(l, 'quests', { do: d }, cls);
  html += modBox(
    (q.status === 'none' ? c('🎲 Missionen zufällig verteilen', 'deal', 'primary') : '') +
    (q.status === 'running' ? c('🔍 Abschluss: Raterunde starten', 'guess', 'primary') : '') +
    (q.status === 'guessing' ? c('🔒 Raterunde schließen', 'close', 'primary') : '') +
    (q.status === 'reveal' && q.results.length < q.total ? c('🎭 Nächste Person aufdecken', 'next', 'primary') : '') +
    (q.status !== 'none' ? btn('↺ Missionen komplett zurücksetzen', 'confirm', { msg: '{"type":"quests","do":"reset"}', q: 'Missionen und Tipps löschen und neu verteilbar machen?' }, 'small') : '<p class="muted">Enttarnt = mindestens die Hälfte der anderen tippt richtig. Du kannst jedes Urteil korrigieren.</p>'));
  return html;
}

// ---------- PowerPoint Karaoke ----------
function pptPage() {
  const k = S.ppt, r = k.run, me = S.me?.id;
  let html = `<h2>🎤 PowerPoint Karaoke</h2>`;
  if (r) {
    html += `<div class="card gold center run"><p class="muted">ES PRÄSENTIERT</p><div class="winner">${N(r.presenter)}</div>
      <p class="muted">Folie ${r.slide + 1} von ${r.count}${r.title ? ' · ' + esc(r.title) : ''}</p>
      ${TV && r.event ? '' : r.image ? `<img class="slide" src="${img(r.image)}" alt="Folie ${r.slide + 1}">` : `<p class="big">Folien von ${N(r.owner)} bitte direkt am Fernseher öffnen.</p>`}</div>`;
    if (r.phase === 'voting') {
      if (!TV && r.presenter !== me && r.mine === null) html += `<div class="card"><h3>Wie überzeugend war das?</h3>${srv('🔥 Überzeugt!', 'pptVote', { value: 3 })}${srv('🤨 Naja', 'pptVote', { value: 2 })}${srv('💩 Völliger Quatsch', 'pptVote', { value: 1 })}</div>`;
      else if (!TV) html += `<div class="card center">${r.presenter === me ? '😬 Das Publikum urteilt über dich …' : '✅ Bewertet'}</div>`;
      html += votedInfo(r.voted.length, S.players.length - 1);
    }
    if (r.event) html += `<div class="card center ${r.event.tier === 'low' ? '' : 'gold'}"><p class="muted">Überzeugungs-O-Meter: ${r.event.avg.toFixed(1)} / 3</p><div class="bar"><i style="width:${(r.event.avg - 1) * 50}%"></i></div><h2 class="event" style="margin-top:12px">${esc(r.event.text)}</h2></div>`;
    const c = (l, d, cls) => srv(l, 'ppt', { do: d }, cls);
    html += modBox((r.phase === 'talk' ? c('🗳️ Publikum abstimmen lassen', 'vote', 'primary') : '') + (r.phase === 'voting' ? c('⚡ Ergebnis & Ereignis', 'result', 'primary') : '') + (r.phase !== 'voting' ? c(r.slide + 1 < r.count ? '➡️ Nächste Folie' : '🏁 Vortrag beenden', 'next', r.phase === 'result' ? 'primary' : '') : '') + c('Abbrechen', 'abort', 'small'));
    return html;
  }
  const assigned = Object.keys(k.assign).length;
  html += `<div class="card"><h3>Wer stellt was vor?</h3>${assigned ? S.players.filter(p => k.assign[p.id]).map(p => `<div class="row"><span><b>${esc(p.name)}</b> hält die von ${N(k.assign[p.id])}<br><span class="muted">${p.id in k.finished ? `Note: ${k.finished[p.id].toFixed(1)} / 3` : k.decks[k.assign[p.id]] ? k.decks[k.assign[p.id]] + ' Folien bereit' : '⚠️ keine Folien hochgeladen'}</span></span>${isMod() ? srv(p.id in k.finished ? '↻' : '▶', 'ppt', { do: 'start', presenter: p.id }, 'small') : ''}</div>`).join('') : '<p class="muted">Noch nicht ausgelost.</p>'}</div>`;
  const done = Object.entries(k.finished).sort((a, b) => b[1] - a[1]);
  if (done.length) html += `<div class="card gold center"><h3>${done.length === assigned ? 'Keynote-Speaker des Jahres' : 'Aktuell vorne'}</h3><div class="winner">${names(done.filter(d => d[1] === done[0][1]).map(d => d[0]))}</div></div>`;
  html += `<div class="card"><h3>📏 Regeln</h3>${PPT_RULES.map(x => `<p>• ${x}</p>`).join('')}</div>`;
  if (!TV) {
    const d = k.myDeck;
    html += `<div class="card"><h3>📤 Deine Präsentation</h3><p class="muted">5–8 Folien. In PowerPoint: „Exportieren → PDF“, dann hier hochladen. Die Folien sieht vorher niemand außer dir.</p>
      ${d ? `<p class="green">✓ „${esc(d.title)}“ · ${d.slides.length} Folien</p><div class="gallery">${d.slides.map(s => `<figure><img src="${img(s)}" style="aspect-ratio:16/9" alt=""></figure>`).join('')}</div>` : ''}
      <input data-k="decktitle" maxlength="80" placeholder="Titel der Präsentation" value="${esc(drafts.decktitle)}"><label class="btn">${busy ? '⏳ Lädt hoch …' : d ? 'Neue PDF wählen' : 'PDF wählen'}<input type="file" accept="application/pdf" data-upload="deck" hidden></label></div>`;
  }
  html += modBox(srv('🎲 Zuordnung auslosen', 'ppt', { do: 'assign' }, 'primary') +
    (assigned ? `<p class="muted">Von Hand ändern: Zwei Vortragende tauschen.</p>${['sw1', 'sw2'].map(key => `<select data-k="${key}">${options(S.players.map(p => [p.id, p.name]), drafts[key], 'Person')}</select>`).join('')}${btn('Tauschen', 'swap', {}, 'small')}` : '') +
    btn('↺ Karaoke zurücksetzen', 'confirm', { msg: '{"type":"ppt","do":"reset"}', q: 'Zuordnung und Noten löschen?' }, 'small'));
  return html;
}

// ---------- Jahresrückblick ----------
function figure(p, clickable) {
  return `<figure ${clickable ? `data-act="send" data-msg='${esc(JSON.stringify({ type: 'show', do: 'open', id: p.id }))}'` : ''}><img loading="lazy" src="${img(p.id)}" alt=""><figcaption>${catName(p.cat)} · ${N(p.by)}${p.caption ? '<br>' + esc(p.caption) : ''}</figcaption></figure>`;
}
function reviewPage() {
  const list = S.photos, cur = S.show.started && S.show.id && list.find(p => p.id === S.show.id);
  let html = `<h2>📸 Jahresrückblick 2026</h2>`;
  if (cur) html += `<div class="card gold center"><h3>${catName(cur.cat)}</h3><img class="photo stage" src="${img(cur.id)}" alt=""><p class="big">${esc(cur.caption)}</p><p class="muted">von ${N(cur.by)} · ${list.indexOf(cur) + 1}/${list.length}</p></div>`;
  html += modBox(cur ? `<div class="grid">${srv('◀ Zurück', 'show', { do: 'step', d: -1 })}${srv('Weiter ▶', 'show', { do: 'step', d: 1 }, 'primary')}</div>${srv('▦ Übersicht', 'show', { do: 'grid' }, 'small')}` : srv('▶ Diashow starten', 'show', { do: 'open' }, 'primary', !S.photoCount) + (S.show.started ? '' : srv('Galerie für alle freigeben', 'show', { do: 'grid' })) + (S.show.started ? srv('Wieder verstecken', 'show', { do: 'hide' }, 'small') : ''));
  if (!TV) {
    const mine = list.filter(p => p.by === S.me.id);
    const have = k => mine.filter(p => p.cat === k).length;
    html += `<div class="card"><h3>📤 Deine Bilder</h3>${PHOTO_REQUIRED.map(([k, l, n]) => `<span class="tag ${have(k) >= n ? 'on' : ''}">${l} ${have(k)}/${n}</span>`).join('')}
      <p class="muted">Bis zum Rückblick sieht die nur jeder selbst. Chat-Screenshots bitte nur, wenn alle darin Vorkommenden damit okay sind.</p>
      <select data-k="cat">${options([...PHOTO_REQUIRED, ...PHOTO_THEMES].map(c => [c[0], c[1]]), drafts.cat, 'Kategorie wählen')}</select>
      <input data-k="cap" maxlength="120" placeholder="Bildunterschrift (optional)" value="${esc(drafts.cap)}">
      <label class="btn">${busy ? '⏳ Lädt hoch …' : '📷 Bild wählen'}<input type="file" accept="image/*" data-upload="photo" hidden></label>
      <div class="gallery">${mine.map(p => `<div>${figure(p, false)}${btn('🗑 Löschen', 'confirm', { msg: JSON.stringify({ type: 'delPhoto', id: p.id }), q: 'Bild löschen?' }, 'small')}</div>`).join('')}</div></div>`;
  }
  if (S.show.started && !(TV && cur)) {
    html += [...PHOTO_THEMES, ...PHOTO_REQUIRED].map(([k, l]) => { const g = list.filter(p => p.cat === k); return g.length ? `<div class="card"><h3>${l}</h3><div class="gallery">${g.map(p => figure(p, isMod())).join('')}</div></div>` : ''; }).join('');
  } else if (!S.show.started) html += `<div class="card center muted">${S.photoCount} Bilder warten auf ihren großen Auftritt.</div>`;
  return html;
}

// ---------- Spiele ----------
function gameBody(key) {
  const g = S.games, me = S.me?.id, G = (label, d, extra = {}, cls = 'primary') => srv(label, 'game', { do: d, ...extra }, cls);
  const card = t => `<div class="card gold center"><p class="big">${t}</p></div>`;
  const teams = name => (g.teams?.game === name ? `<div class="grid"><div class="card center"><h3>Team Gold</h3>${g.teams.a.map(N).join('<br>')}</div><div class="card center"><h3>Team Silber</h3>${g.teams.b.map(N).join('<br>')}</div></div>` : '') + (isMod() ? G('🔀 Teams auslosen', 'teams', { game: name === 'Flip Cup' ? 'flipcup' : 'beerpong' }) : '');
  switch (key) {
    case 'beerpong': return teams('Beer Pong');
    case 'flipcup': return teams('Flip Cup');
    case 'eher': return (g.eher ? card(`Wer würde eher …<br><b>${esc(g.eher)}?</b>`) : '') + (isMod() ? G('🃏 Neue Frage', 'eher') : '');
    case 'musik': return (g.musik ? card('🎵 ' + esc(g.musik)) : '') + (isMod() ? G('🃏 Neue Karte', 'musik') + `<p class="muted">Punkt an:</p><div class="grid">${S.players.map(p => G(esc(p.name), 'point', { target: p.id }, '')).join('')}</div>` : '') + Object.entries(g.score).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<div class="row"><span>${N(id)}</span><b>${n}</b></div>`).join('');
    case 'kings': { const c = g.kings.card, rank = c?.slice(0, -1); return (c ? `<div class="card gold center"><div class="playing ${'♥♦'.includes(c.slice(-1)) ? 'red' : ''}">${c}</div><p class="big">${esc(g.kings.rules[rank])}</p><p class="muted">Noch ${g.kings.left} Karten</p></div>` : '') + (isMod() ? G('🂠 Karte ziehen', 'kings') + `<details><summary class="muted">Eigene Gruppenregeln</summary>${Object.entries(g.kings.rules).map(([r, t]) => `<label>${r}</label><input data-k="rule${r}" value="${esc(drafts['rule' + r] ?? t)}">${btn('Speichern', 'rule', { rank: r }, 'small')}`).join('')}</details>` : ''); }
    case 'wort': return (g.word && !TV ? `<div class="card secret">${showSecret ? `<div class="winner">${esc(g.word)}</div>` : '<p class="big">🤫</p>'}${btn(showSecret ? 'Verstecken' : 'Mein Wort ansehen', 'secret', {})}</div>` : card(g.wordsDealt ? 'Die Wörter sind verteilt. Augen und Ohren auf!' : 'Noch keine Wörter.')) + (isMod() ? G('🎲 Wörter (neu) verteilen', 'words') : '');
    case 'kennt': {
      const k = g.kennt; let h = '';
      if (k) { h += card(esc(k.q));
        if (k.phase === 'write') h += (TV ? '' : `<input data-k="ka" maxlength="160" placeholder="Deine geheime Antwort" value="${esc(drafts.ka ?? k.mine ?? '')}">${btn(k.mine ? 'Ändern' : 'Abschicken', 'kennt', {}, 'primary')}`) + votedInfo(k.count, S.players.length);
        else h += k.answers.map((x, i) => `<div class="card"><p class="big">${i + 1}. ${esc(x.text)}</p>${x.by ? `<p class="green">– ${N(x.by)}</p>` : ''}</div>`).join('') + (k.phase === 'guess' ? '<p class="center muted">Ratet laut: Wer war’s?</p>' : ''); }
      return h + (isMod() ? (k?.phase === 'write' ? G('👀 Antworten zeigen', 'kenntShow') : '') + (k?.phase === 'guess' ? G('✨ Auflösen', 'kenntSolve') : '') + G('🃏 Neue Frage', 'kennt', {}, k && k.phase !== 'solved' ? '' : 'primary') : '');
    }
    case 'anklage': {
      const x = g.anklage; let h = '';
      if (x) { h += `<div class="card gold center"><p class="muted">ANGEKLAGT</p><div class="winner">${N(x.accused)}</div><p class="big">… ${esc(x.charge)}.</p><p>👩‍⚖️ Anklage: <b>${N(x.prosecutor)}</b> · 🛡️ Verteidigung: <b>${N(x.defender)}</b></p><p class="muted">Je eine Minute Plädoyer.</p></div>`;
        if (x.phase === 'voting') h += (!TV && ![x.accused, x.prosecutor, x.defender].includes(me) && x.mine === null ? `<div class="grid">${srv('⚖️ Schuldig', 'anklageVote', { guilty: true })}${srv('🕊️ Unschuldig', 'anklageVote', { guilty: false })}</div>` : '') + votedInfo(x.count, S.players.length - 3);
        if (x.phase === 'done') h += card(x.yes * 2 > x.count ? '🔨 SCHULDIG! Strafe: ein Schluck oder eine Aufgabe eurer Wahl.' : '🎉 FREISPRUCH! Die Anklage nimmt einen Schluck.'); }
      return h + (isMod() ? (x?.phase === 'plea' ? G('🗳️ Urteil abstimmen', 'anklageVote') : '') + (x?.phase === 'voting' ? G('🔨 Urteil verkünden', 'anklageEnd') : '') + G('📜 Neue Anklage', 'anklage', {}, x && x.phase !== 'done' ? '' : 'primary') : '');
    }
  }
}
function gamesPage() {
  const sel = SPIELE.find(s => s[0] === sub);
  if (sel) return btn('← Alle Spiele', 'sub', { sub: '' }, 'small') + (isMod() ? srv(S.games.tv === sel[0] ? '📺 Läuft auf dem Beamer' : '📺 Auf dem Beamer zeigen', 'game', { do: 'tv', key: sel[0] }, 'small') : '') + `<h2>${sel[1]}</h2><p>${sel[2]}</p><p class="muted">Alkoholfrei spielen ist immer voll gültig.</p>${gameBody(sel[0])}`;
  return `<h2>🍻 Spiele</h2><p class="muted">Alkoholfreie Varianten gehen immer. Niemand muss.</p>` + SPIELE.map(s => `<div class="card" data-act="sub" data-sub="${s[0]}"><h3>${s[1]} ›</h3><p class="muted">${s[2]}</p></div>`).join('');
}

// ---------- Ich ----------
function mePage() {
  const me = S.me.id, q = S.quests;
  const won = S.awards.list.map((a, i) => a.status === 'revealed' && a.revealAt <= Date.now() + offset && a.winners.includes(me) ? AWARDS[i].title : null).filter(Boolean);
  const got = S.pred.b.revealed.filter(x => x.to === me);
  const res = q.results.find(r => r.pid === me);
  return `<h2>👤 ${N(me)}</h2>
    <div class="card"><h3>Deine Awards</h3>${won.map(w => `<p>🏆 ${w}</p>`).join('') || '<p class="muted">Noch keine. Bleib dran (oder benimm dich schlechter).</p>'}</div>
    <div class="card"><h3>Predictions über dich</h3>${got.map(x => `<p>„${esc(x.text)}“ <span class="muted">– ${N(x.from)}</span></p>`).join('') || '<p class="muted">Noch versiegelt.</p>'}</div>
    <div class="card"><h3>Von dir geschrieben</h3>${Object.entries(S.pred.b.mine).map(([to, t]) => `<p><b>${N(to)}:</b> ${esc(t)}</p>`).join('') || '<p class="muted">Noch nichts.</p>'}</div>
    <div class="card"><h3>Deine Mission</h3>${res ? `<p>${MISSIONS[res.mission].name}: ${res.winner ? '🏆 gewonnen' : '🥃 ' + shotWord(me)}</p>` : '<p class="muted">Siehe „Missionen“.</p>'}${me in S.ppt.finished ? `<p>🎤 Karaoke-Note: ${S.ppt.finished[me].toFixed(1)} / 3</p>` : ''}</div>
    <div class="card">${srv(P(me).noAlc ? '🧃 Alkoholfrei: AN' : '🧃 Ich trinke alkoholfrei', 'noAlc', { value: !P(me).noAlc }, P(me).noAlc ? 'sel' : '')}
      ${S.me.mod ? '' : `<input type="password" data-k="modpw" placeholder="Moderator-Passwort" value="${esc(drafts.modpw)}">${btn('🎛️ Moderation übernehmen', 'becomeMod')}`}
      ${srv('Abmelden', 'logout', {}, 'small')}</div>
    ${S.me.mod ? `<div class="card mod"><h3>🎛️ Verwaltung</h3>
      ${S.players.map(p => `<div class="row"><span>${esc(p.name)} ${p.claimed ? '✓' : '<span class="muted">(noch nicht da)</span>'} ${p.online ? '🟢' : ''}</span><span>${btn('✏️', 'rename', { id: p.id }, 'small')}${btn('PIN neu', 'confirm', { msg: JSON.stringify({ type: 'resetPin', target: p.id }), q: `PIN von ${p.name} zurücksetzen?` }, 'small')}</span></div>`).join('')}
      <input data-k="newname" placeholder="Nachzügler: Name" value="${esc(drafts.newname)}">${btn('Person hinzufügen', 'addPlayer', {}, 'small')}
      <p class="muted">Beamer-Ansicht: ${esc(location.origin)}/?tv</p>
      ${btn('💾 Ergebnisse herunterladen', 'export')}
      ${btn('🧹 Nach der Generalprobe alles zurücksetzen', 'rehearsal', {}, 'small')}
      ${btn('🗑️ Party komplett löschen', 'wipe', {}, 'small')}</div>` : ''}`;
}

function exportResults() {
  const b = S.pred.b, lines = ['<!doctype html><meta charset="utf-8"><title>Silvester 2026</title><body style="font:16px sans-serif;max-width:700px;margin:auto;padding:20px"><h1>Silvester 2026 – Ergebnisse</h1><h2>Awards</h2>'];
  S.awards.list.forEach((a, i) => a.status === 'revealed' && lines.push(`<p><b>${AWARDS[i].title}:</b> ${names(a.winners)}</p>`));
  lines.push('<h2>Gruppen-Predictions</h2>');
  (S.pred.a.results || []).forEach((r, i) => lines.push(`<p><b>${PRED_QUESTIONS[i]}</b> ${names(r.top)}</p>`));
  lines.push('<h2>Persönliche Predictions (Check an Silvester 2027!)</h2>');
  S.players.forEach(p => { const g = b.revealed.filter(x => x.to === p.id); if (g.length) lines.push(`<h3>${esc(p.name)}</h3>` + g.map(x => `<p>☐ ${esc(x.text)} <i>– ${N(x.from)}</i></p>`).join('')); });
  lines.push('<h2>Sidequests</h2>'); S.quests.results.forEach(r => lines.push(`<p>${N(r.pid)}: ${MISSIONS[r.mission].name} – ${r.done ? 'erfüllt' : 'nicht erfüllt'}, ${r.unmasked ? 'enttarnt' : 'unenttarnt'}</p>`));
  lines.push('<h2>PowerPoint-Zuordnung</h2>'); Object.entries(S.ppt.assign).forEach(([p, o]) => lines.push(`<p>${N(p)} hielt die von ${N(o)}</p>`));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('')], { type: 'text/html' })); a.download = 'silvester-2026-ergebnisse.html'; a.click();
}

// ---------- Beamer ----------
function tvPage() {
  const cur = S.program.current, key = cur !== null && S.program.status[cur] === 'läuft' ? PROGRAM[cur].key : null;
  const head = `<h1>${key ? PROGRAM[cur].icon + ' ' + PROGRAM[cur].title : 'Silvester 2026'}</h1>`;
  if (S.ppt.run) return pptPage();
  if (key === 'rueckblick') return reviewPage();
  if (key === 'awards') return S.awards.active !== null ? awardStage(S.awards.active) : awardsPage();
  if (key === 'ppt') return pptPage();
  if (key === 'predictions') return predPage();
  if (key === 'sidequests' || key === 'danach') return S.quests.status === 'none' || S.quests.status === 'running' ? head + programHeader(true) : questPage();
  if (key === 'spiele') { const g = SPIELE.find(x => x[0] === S.games.tv); return head + (g ? `<h2>${g[1]}</h2><p class="muted">${g[2]}</p>` + gameBody(g[0]) : '<p class="big">Sucht euch ein Spiel aus!</p>'); }
  if (key === 'mitternacht') return head + countdown();
  return head + programHeader(true) + `<p class="muted">Handy raus: <b>${esc(location.host)}</b></p>`;
}

// ---------- Anmeldung ----------
let setupDone = null;
function loginPage() {
  if (setupDone === null) return '<p class="center muted">Lädt …</p>';
  const input = (k, ph, type = 'text', extra = '') => `<input data-k="${k}" type="${type}" placeholder="${ph}" value="${esc(drafts[k])}" ${extra}>`;
  if (!setupDone) return `<h1 class="center">Silvester 2026</h1><div class="card"><h2>Party einrichten</h2><p class="muted">Macht einmalig die Moderation.</p>
    <label>Party-Code (bekommen alle)</label>${input('code', 'z. B. konfetti')}
    <label>Moderator-Passwort (nur für dich)</label>${input('pw', 'mind. 6 Zeichen', 'password')}
    <label>Teilnehmer, ein Name pro Zeile</label><textarea data-k="names" style="min-height:220px" placeholder="Alex&#10;Kim&#10;…">${esc(drafts.names)}</textarea>${btn('🎉 Party erstellen', 'setup', {}, 'primary')}</div>`;
  if (TV) return `<h1>Silvester 2026</h1><div class="card">${input('code', 'Party-Code')}${btn('📺 Beamer-Ansicht starten', 'tvLogin', {}, 'primary')}</div>`;
  if (!lobby) return `<h1 class="center">Silvester 2026</h1><p class="center muted">Die einzige Award-Show ohne Budget.</p>${countdown()}<div class="card">${input('code', 'Party-Code', 'text', 'autocapitalize="none"')}${btn('Rein da', 'lobby', {}, 'primary')}</div>`;
  if (!joinPid) return `<h2 class="center">Wer bist du?</h2><div class="grid">${lobby.map(p => btn(esc(p.name) + (p.claimed ? ' 🔒' : ''), 'pickName', { id: p.id })).join('')}</div>`;
  const p = lobby.find(x => x.id === joinPid);
  return `<h2 class="center">Hi ${esc(p.name)}!</h2><div class="card"><p>${p.claimed ? 'Gib deine PIN ein.' : 'Denk dir eine 4-stellige PIN aus. Sie schützt deine Geheimnisse.'}</p>${input('pin', 'PIN', 'password', 'inputmode="numeric" maxlength="4"')}${btn('Los geht’s', 'join', {}, 'primary')}${btn('← Zurück', 'pickName', { id: 0 }, 'small')}</div>`;
}

// ---------- Rendern ----------
const TABS = [['live', '✨', 'Live'], ['awards', '🏆', 'Awards'], ['pred', '🔮', '2027'], ['quest', '🕵️', 'Mission'], ['ppt', '🎤', 'Karaoke'], ['review', '📸', 'Rückblick'], ['games', '🍻', 'Spiele'], ['me', '👤', 'Ich']];
function livePage() {
  const cur = S.program.current, key = cur !== null && S.program.status[cur] === 'läuft' ? PROGRAM[cur].key : null;
  let body = '';
  if (key === 'rueckblick') body = reviewPage();
  else if (key === 'awards') body = awardsPage();
  else if (key === 'ppt') body = pptPage();
  else if (key === 'predictions') body = predPage();
  else if (key === 'spiele') body = gamesPage();
  else if (key === 'sidequests' || key === 'danach') body = questPage();
  const next = PROGRAM.findIndex((_, i) => i > (cur ?? -1) && S.program.status[i] === 'offen');
  const quick = isMod() ? `<div class="card mod"><p class="muted">🎛️ ${PROGRAM[cur ?? 0].mod}</p>${next >= 0 ? srv(`▶ Weiter zu: ${PROGRAM[next].title}`, 'program', { do: 'start', index: next }) : ''}</div>` : '';
  return programHeader(!body || key === 'sidequests') + body + quick + (body ? '' : programList());
}
const PAGES = { live: livePage, awards: awardsPage, pred: predPage, quest: questPage, ppt: pptPage, review: reviewPage, games: gamesPage, me: mePage };

let lastHtml = '';
function render() {
  const app = $('app');
  let html;
  if (!S) html = token || tvCode ? '<p class="center muted">Verbinde …</p>' : loginPage();
  else if (TV) html = tvPage();
  else html = PAGES[tab]() + `<nav>${TABS.map(([k, i, l]) => `<button type="button" class="${tab === k ? 'sel' : ''}" data-act="tab" data-tab="${k}"><span>${i}</span>${l}</button>`).join('')}</nav>`;
  if (offline && S) html = '<div class="offline">Verbindung weg – verbinde neu …</div>' + html;
  if (html === lastHtml) return;
  lastHtml = html;
  // Nur Geändertes austauschen: Wer gerade tippt oder auswählt, wird nicht unterbrochen.
  // Ein angetippter Button darf nicht als "aktiv" gelten, sonst behielte er die alte Beschriftung.
  const f = document.activeElement;
  if (f && !['INPUT', 'TEXTAREA', 'SELECT'].includes(f.tagName)) f.blur();
  Idiomorph.morph(app, html, { morphStyle: 'innerHTML', ignoreActiveValue: true });
  tick();
}

// ---------- Bilder & PDF ----------
async function toJpeg(source, w, h) {
  const scale = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(source, 0, 0, c.width, c.height);
  for (let q = .85; ; q -= .15) { const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (blob.size < 1_200_000 || q < .3) return blob; }
}
async function upload(blob) {
  const res = await fetch('/api/upload', { method: 'POST', headers: { 'x-token': token, 'content-type': 'image/jpeg' }, body: blob });
  const d = await res.json(); if (!res.ok) throw new Error(d.error); return d.id;
}
async function handleFile(kind, file) {
  if (kind === 'photo' && !drafts.cat) return toast('Erst eine Kategorie wählen.');
  if (kind === 'deck' && !drafts.decktitle?.trim()) return toast('Erst einen Titel eingeben.');
  busy = true; render();
  try {
    if (kind === 'photo') {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Dieses Format kann dein Handy nicht lesen. Nimm JPG oder PNG.'); });
      const id = await upload(await toJpeg(bmp, bmp.width, bmp.height));
      if (await send('photo', { id, cat: drafts.cat, caption: drafts.cap || '' })) { drafts.cap = ''; toast('Bild ist drin ✓'); }
    } else {
      const pdfjs = await import('./vendor/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
      if (doc.numPages > 12) throw new Error('Maximal 12 Folien (ideal 5–8).');
      const slides = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i), base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 1600 / Math.max(base.width, base.height) });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        slides.push(await upload(await toJpeg(c, c.width, c.height)));
      }
      if (await send('deck', { title: drafts.decktitle, slides })) toast('Präsentation gespeichert ✓');
    }
  } catch (e) { toast(e.message || 'Upload fehlgeschlagen.'); }
  busy = false; render();
}

// ---------- Eingaben ----------
const CLICK = {
  send: d => send(JSON.parse(d.msg).type, JSON.parse(d.msg)),
  confirm: d => confirm(d.q) && send(JSON.parse(d.msg).type, JSON.parse(d.msg)),
  tab: d => { tab = d.tab; sub = null; showSecret = false; scrollTo(0, 0); },
  sub: d => { sub = d.sub || null; showSecret = false; scrollTo(0, 0); },
  secret: () => { showSecret = !showSecret; },
  awardVote: d => confirm(`Stimme für ${P(d.id).name}? Ändern geht nicht.`) && send('vote', { award: +d.award, choice: +d.id, quote: d.quote }),
  predVote: d => send('predVote', { q: +d.q, choice: +d.id }),
  predText: async d => { if (await send('predText', { to: +d.to, text: drafts['pr' + d.to] ?? S.pred.b.mine[d.to] ?? '' })) { delete drafts['pr' + d.to]; toast('Gespeichert ✓'); } },
  quote: async () => { if (await send('addQuote', { author: +drafts.qa, text: drafts.qt })) drafts.qt = ''; },
  toastWith: d => send('toast', { award: +d.award, with: [+drafts['t1-' + d.award], +drafts['t2-' + d.award]] }),
  swap: () => send('ppt', { do: 'swap', a: +drafts.sw1, b: +drafts.sw2 }),
  kennt: async () => { if (await send('kenntAnswer', { text: drafts.ka ?? S.games.kennt?.mine })) { delete drafts.ka; toast('Abgeschickt ✓'); } },
  rule: async d => { if (await send('game', { do: 'kingsRule', rank: d.rank, text: drafts['rule' + d.rank] ?? S.games.kings.rules[d.rank] })) toast('Regel gespeichert ✓'); },
  becomeMod: async () => { if (await send('becomeMod', { password: drafts.modpw })) { drafts.modpw = ''; toast('Du bist jetzt Moderation 🎛️'); } },
  time: d => { const v = prompt('Neue Uhrzeit:', S.program.times[d.index]); if (v) send('program', { do: 'time', index: +d.index, value: v }); },
  rename: d => { const v = prompt('Neuer Name:', P(d.id).name); if (v) send('rename', { target: +d.id, name: v }); },
  addPlayer: async () => { if (await send('addPlayer', { name: drafts.newname })) drafts.newname = ''; },
  rehearsal: () => { const v = prompt('Alle Ergebnisse löschen (Bilder, Präsentationen, Zitate und Namen bleiben). Tippe LÖSCHEN:'); if (v) send('rehearsalReset', { confirm: v }); },
  wipe: () => { const v = prompt('ALLES wird gelöscht: Namen, Party-Code, PINs, Ergebnisse, Predictions, Bilder und Präsentationen. Das kann man nicht rückgängig machen. Tippe ALLES LÖSCHEN:'); if (v) send('wipeParty', { confirm: v.trim() }); },
  export: () => exportResults(),
  setup: async () => { if (await send('setup', { code: drafts.code, password: drafts.pw, names: (drafts.names || '').split('\n') })) { setupDone = true; toast('Party steht! Jetzt selbst beitreten und unter „Ich“ die Moderation übernehmen.'); } },
  lobby: async () => { const r = await send('lobby', { code: drafts.code }); if (r) lobby = r.players; },
  pickName: d => { joinPid = +d.id || null; drafts.pin = ''; },
  join: async () => { const r = await send('join', { code: drafts.code, pid: joinPid, pin: drafts.pin }); if (r) { token = r.token; store.set('token', token); drafts.pin = ''; lastFx = null; connect(); } },
  tvLogin: () => { tvCode = (drafts.code || '').trim().toLowerCase(); store.set('tvcode', tvCode); connect(); setTimeout(() => { if (!S) { logout(); toast('Falscher Code?'); } }, 4000); }
};
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  await CLICK[el.dataset.act](el.dataset);
  render();
});
document.addEventListener('input', e => { if (e.target.dataset.k) drafts[e.target.dataset.k] = e.target.value; });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.upload && t.files[0]) handleFile(t.dataset.upload, t.files[0]);
  else if (t.dataset.guess && t.value !== '') send('guess', { target: +t.dataset.guess, mission: +t.value });
});
function loadStatus() { api('status').then(d => { setupDone = d.setup; render(); }).catch(() => toast('Server nicht erreichbar.')); }
loadStatus();
if (token || tvCode) connect();
render();
