import { PROGRAM, AWARDS, QUOTE_AWARD, PRED_QUESTIONS, MISSIONS, PHOTO_REQUIRED, PHOTO_THEMES, PPT_EVENTS, WUERDE_EHER, KENNT_FRAGEN, MUSIK, WOERTER, ANKLAGEN, KINGS } from '../public/content.js';

export class Fail extends Error {}
const need = (cond, msg) => { if (!cond) throw new Fail(msg); };

const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const pick = a => a[rand(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const text = (v, max, what = 'Text') => { const t = String(v ?? '').trim(); need(t, `${what} fehlt.`); need(t.length <= max, `${what} ist zu lang (max. ${max} Zeichen).`); return t; };

async function hash(salt, v) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + v));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const freshAward = () => ({ status: 'wait', votes: {}, candidates: null, winners: [], toast: [], speech: false, revealAt: 0 });
const freshAwards = () => ({ active: null, list: AWARDS.map(freshAward) });
const freshPred = () => ({ a: { status: 'wait', votes: PRED_QUESTIONS.map(() => ({})) }, b: { status: 'wait', texts: {}, revealed: [], current: null } });
const freshQuests = () => ({ status: 'none', assign: {}, done: {}, guesses: {}, shown: [], override: {} });
const freshPptRun = () => ({ run: null, finished: {} });
const freshGames = () => ({ eher: null, musik: null, kings: { deck: [], card: null, rules: { ...KINGS } }, words: {}, kennt: null, anklage: null, teams: null, score: {} });

export function fresh() {
  return {
    party: null, players: [], sessions: {}, locks: {}, uploads: {},
    program: { current: null, status: PROGRAM.map(() => 'offen'), times: PROGRAM.map(p => p.time) },
    awards: freshAwards(), quotes: [], pred: freshPred(), quests: freshQuests(),
    ppt: { decks: {}, assign: {}, ...freshPptRun() },
    photos: [], show: { id: null, started: false }, games: freshGames(), fx: { n: 0, kind: null }
  };
}

const fx = (s, kind) => { s.fx = { n: s.fx.n + 1, kind, at: Date.now() }; };
const ids = s => s.players.map(p => p.id);
const nameOf = (s, id) => s.players.find(p => p.id === id)?.name ?? '?';
const isPlayer = (s, id) => s.players.some(p => p.id === id);
const tally = votes => { const t = {}; for (const v of Object.values(votes)) t[v] = (t[v] || 0) + 1; return t; };
const leaders = t => { const max = Math.max(0, ...Object.values(t)); return max ? Object.keys(t).filter(k => t[k] === max).map(Number) : []; };

// ---------- Aktionen ----------
export async function act(s, me, a, removed) {
  const t = a.type;

  if (t === 'setup') {
    need(!s.party, 'Die Party ist schon eingerichtet.');
    const code = text(a.code, 30, 'Party-Code').toLowerCase();
    need(code.length >= 4, 'Party-Code braucht mindestens 4 Zeichen.');
    const pw = text(a.password, 60, 'Moderator-Passwort');
    need(pw.length >= 6, 'Moderator-Passwort braucht mindestens 6 Zeichen.');
    const names = (a.names || []).map(n => String(n).trim()).filter(Boolean);
    need(names.length >= 3 && names.length <= 11, 'Bitte 3 bis 11 Namen eintragen (es gibt 11 Missionen).');
    need(new Set(names.map(n => n.toLowerCase())).size === names.length, 'Jeder Name nur einmal.');
    const salt = crypto.randomUUID();
    s.party = { code, salt, mod: await hash(salt, pw) };
    s.players = names.map((n, i) => ({ id: i + 1, name: text(n, 24, 'Name'), pin: null, noAlc: false }));
    return;
  }
  need(s.party, 'Noch nicht eingerichtet.');

  // Ratesperre: nach 5 Fehlversuchen 60 Sekunden Pause.
  const guard = async (key, ok, msg) => {
    const l = s.locks[key] || { n: 0, until: 0 };
    need(Date.now() >= l.until, 'Zu viele Fehlversuche. Warte eine Minute.');
    if (await ok()) { delete s.locks[key]; return; }
    const n = l.n + 1;
    throw Object.assign(new Fail(msg), { lock: { key, value: n >= 5 ? { n: 0, until: Date.now() + 60000 } : { n, until: 0 } } });
  };
  const codeOk = () => guard('code', () => String(a.code || '').trim().toLowerCase() === s.party.code, 'Falscher Party-Code.');

  if (t === 'lobby') { await codeOk(); return { players: s.players.map(p => ({ id: p.id, name: p.name, claimed: !!p.pin })) }; }
  if (t === 'join') {
    await codeOk();
    const p = s.players.find(p => p.id === a.pid);
    need(p, 'Unbekannter Name.');
    const pin = String(a.pin || '');
    need(/^\d{4}$/.test(pin), 'PIN = genau 4 Ziffern.');
    if (!p.pin) p.pin = await hash(s.party.salt, `${p.id}:${pin}`);
    else await guard('pin' + p.id, async () => p.pin === await hash(s.party.salt, `${p.id}:${pin}`), 'Falsche PIN.');
    const token = crypto.randomUUID();
    s.sessions[token] = { pid: p.id, mod: false };
    return { token };
  }

  const pid = me.pid;
  need(pid != null && isPlayer(s, pid), 'Bitte neu anmelden.');
  const meP = s.players.find(p => p.id === pid);
  const other = target => { need(isPlayer(s, target), 'Person nicht gefunden.'); need(target !== pid, 'Selbstwahl ist nicht erlaubt!'); return target; };
  const Q = s.quests, P = s.pred, A = s.awards, K = s.ppt, G = s.games;

  // ----- Aktionen für alle -----
  switch (t) {
    case 'becomeMod':
      await guard('mod', async () => s.party.mod === await hash(s.party.salt, String(a.password || '')), 'Falsches Passwort.');
      s.sessions[me.token].mod = true; return;
    case 'logout': delete s.sessions[me.token]; return;
    case 'noAlc': meP.noAlc = !!a.value; return;

    case 'vote': {
      const aw = A.list[a.award];
      need(aw && aw.status === 'voting' && A.active === a.award, 'Diese Abstimmung läuft nicht.');
      need(!(pid in aw.votes), 'Du hast schon abgestimmt.');
      let choice = a.choice;
      if (a.award === QUOTE_AWARD && s.quotes.length) {
        const q = s.quotes.find(q => q.id === a.quote);
        need(q, 'Bitte ein Zitat wählen.');
        choice = q.author; aw.quoteVotes = { ...aw.quoteVotes, [pid]: q.id };
      }
      other(choice);
      need(!aw.candidates || aw.candidates.includes(choice), 'In der Stichwahl stehen nur die Gleichplatzierten.');
      aw.votes[pid] = choice; return;
    }
    case 'addQuote': {
      need(A.list[QUOTE_AWARD].status === 'wait', 'Zitate sind nicht mehr möglich.');
      need(isPlayer(s, a.author), 'Von wem ist das Zitat?');
      need(s.quotes.filter(q => q.by === pid).length < 3, 'Maximal 3 Zitate pro Person.');
      s.quotes.push({ id: crypto.randomUUID(), by: pid, author: a.author, text: text(a.text, 200, 'Zitat') }); return;
    }
    case 'delQuote': need(A.list[QUOTE_AWARD].status === 'wait', 'Zu spät.'); s.quotes = s.quotes.filter(q => !(q.id === a.id && (q.by === pid || me.mod))); return;
    case 'toast': {
      const aw = A.list[a.award];
      need(aw?.status === 'revealed', 'Noch nicht enthüllt.');
      need(aw.winners.includes(pid) || me.mod, 'Nur Gewinner oder Moderation.');
      const two = [...new Set(a.with || [])].filter(x => isPlayer(s, x) && !aw.winners.includes(x));
      need(two.length === 2, 'Wähle genau zwei Personen.');
      aw.toast = two; fx(s, 'toast'); return;
    }
    case 'predVote': {
      need(P.a.status === 'voting', 'Phase A läuft nicht.');
      need(PRED_QUESTIONS[a.q] && isPlayer(s, a.choice), 'Ungültige Wahl.');
      need(!(pid in P.a.votes[a.q]), 'Du hast schon abgestimmt.');
      P.a.votes[a.q][pid] = a.choice; return;
    }
    case 'predText': {
      need(P.b.status === 'writing', 'Phase B ist nicht offen.');
      other(a.to);
      (P.b.texts[pid] ||= {})[a.to] = text(a.text, 400, 'Prediction'); return;
    }
    case 'questDone': need(Q.status === 'guessing' || Q.status === 'running', 'Gerade nicht möglich.'); need(pid in Q.assign, 'Du hast keine Mission.'); Q.done[pid] = !!a.value; return;
    case 'guess': {
      need(Q.status === 'guessing', 'Die Raterunde läuft nicht.');
      other(a.target); need(MISSIONS[a.mission], 'Unbekannte Mission.');
      (Q.guesses[pid] ||= {})[a.target] = a.mission; return;
    }
    case 'deck': {
      const slides = a.slides || [];
      need(!K.finished[Object.keys(K.assign).find(p => K.assign[p] === pid)] && K.run?.owner !== pid, 'Deine Präsentation läuft schon oder ist vorbei.');
      need(slides.length >= 1 && slides.length <= 12, 'Zwischen 1 und 12 Folien (ideal 5–8).');
      need(slides.every(id => s.uploads[id] === pid), 'Upload unvollständig, bitte nochmal.');
      for (const id of K.decks[pid]?.slides || []) if (!slides.includes(id)) { removed.push(id); delete s.uploads[id]; }
      K.decks[pid] = { title: text(a.title, 80, 'Titel'), slides }; return;
    }
    case 'photo': {
      need(s.uploads[a.id] === pid && !s.photos.some(p => p.id === a.id), 'Upload fehlgeschlagen.');
      const req = PHOTO_REQUIRED.find(c => c[0] === a.cat);
      need(req || PHOTO_THEMES.some(c => c[0] === a.cat), 'Kategorie fehlt.');
      if (req) need(s.photos.filter(p => p.by === pid && p.cat === a.cat).length < req[2], `Davon hast du schon ${req[2]} hochgeladen.`);
      else need(s.photos.filter(p => p.by === pid && p.cat === a.cat).length < 5, 'Maximal 5 pro Thema.');
      s.photos.push({ id: a.id, by: pid, cat: a.cat, caption: String(a.caption || '').slice(0, 120) }); return;
    }
    case 'delPhoto': {
      const p = s.photos.find(p => p.id === a.id);
      need(p && (p.by === pid || me.mod), 'Nicht dein Bild.');
      s.photos = s.photos.filter(x => x !== p); removed.push(p.id); delete s.uploads[p.id]; return;
    }
    case 'pptVote': {
      const r = K.run;
      need(r?.phase === 'voting', 'Gerade keine Abstimmung.');
      need(r.presenter !== pid, 'Du kannst dich nicht selbst bewerten.');
      need([1, 2, 3].includes(a.value), 'Ungültig.');
      need(!(pid in r.votes), 'Schon abgestimmt.');
      r.votes[pid] = a.value; return;
    }
    case 'kenntAnswer': {
      need(G.kennt?.phase === 'write', 'Gerade nicht offen.');
      G.kennt.answers[pid] = text(a.text, 160, 'Antwort'); return;
    }
    case 'anklageVote': {
      const x = G.anklage;
      need(x?.phase === 'voting', 'Keine Abstimmung offen.');
      need(![x.accused, x.prosecutor, x.defender].includes(pid), 'Beteiligte stimmen nicht mit ab.');
      need(!(pid in x.votes), 'Schon abgestimmt.');
      x.votes[pid] = !!a.guilty; return;
    }
  }

  // ----- Ab hier nur Moderation -----
  need(me.mod, 'Das darf nur die Moderation.');
  switch (t) {
    case 'program': {
      const i = a.index, pr = s.program;
      need(PROGRAM[i], 'Unbekannt.');
      if (a.do === 'start') {
        if (pr.current !== null && pr.current !== i && pr.status[pr.current] === 'läuft') pr.status[pr.current] = 'fertig';
        pr.current = i; pr.status[i] = 'läuft'; fx(s, PROGRAM[i].key === 'mitternacht' ? 'midnight' : 'program');
      } else if (a.do === 'end') { pr.status[i] = 'fertig'; }
      else if (a.do === 'skip') { pr.status[i] = 'übersprungen'; if (pr.current === i) pr.current = null; }
      else if (a.do === 'time') pr.times[i] = text(a.value, 30, 'Zeit');
      return;
    }
    case 'award': {
      const aw = A.list[a.award];
      need(aw, 'Unbekannt.');
      if (a.do === 'start') {
        need(aw.status === 'wait', 'Schon gestartet. Erst zurücksetzen.');
        need(A.active === null || !['voting', 'closed'].includes(A.list[A.active].status), 'Erst den laufenden Award abschließen.');
        A.active = a.award; aw.status = 'voting'; fx(s, 'start');
      } else if (a.do === 'close') { need(aw.status === 'voting', 'Läuft nicht.'); aw.status = 'closed'; }
      else if (a.do === 'reveal') {
        need(aw.status === 'closed', 'Erst die Abstimmung schließen.');
        const top = leaders(tally(aw.votes));
        need(top.length, 'Noch keine Stimmen. Bitte Kategorie zurücksetzen.');
        aw.status = top.length > 1 ? 'tie' : 'revealed';
        if (top.length > 1) aw.candidates = top;
        else { aw.winners = top; aw.revealAt = Date.now() + 5000; fx(s, 'reveal'); }
      } else if (a.do === 'runoff') { need(aw.status === 'tie', 'Kein Gleichstand.'); aw.status = 'voting'; aw.votes = {}; aw.quoteVotes = {}; fx(s, 'start'); }
      else if (a.do === 'share') { need(aw.status === 'tie', 'Kein Gleichstand.'); aw.status = 'revealed'; aw.winners = aw.candidates; aw.revealAt = Date.now() + 5000; fx(s, 'reveal'); }
      else if (a.do === 'speech') aw.speech = true;
      else if (a.do === 'reset') { A.list[a.award] = freshAward(); if (A.active === a.award) A.active = null; }
      else if (a.do === 'overview') A.active = null;
      return;
    }
    case 'predA': {
      if (a.do === 'start') { need(P.a.status === 'wait', 'Schon gestartet.'); P.a.status = 'voting'; fx(s, 'start'); }
      else if (a.do === 'close') { need(P.a.status === 'voting', 'Läuft nicht.'); P.a.status = 'closed'; }
      else if (a.do === 'reveal') { need(P.a.status === 'closed', 'Erst schließen.'); P.a.status = 'revealed'; fx(s, 'reveal'); }
      else if (a.do === 'reset') { need(P.b.status === 'wait', 'Erst Phase B zurücksetzen.'); s.pred.a = freshPred().a; }
      return;
    }
    case 'predB': {
      if (a.do === 'start') { need(P.a.status === 'revealed', 'Zuerst Phase A abschließen und Ergebnisse zeigen.'); P.b.status = 'writing'; fx(s, 'start'); }
      else if (a.do === 'close') { need(P.b.status === 'writing', 'Läuft nicht.'); P.b.status = 'reading'; }
      else if (a.do === 'reopen') { need(P.b.status === 'reading', 'Nicht geschlossen.'); P.b.status = 'writing'; }
      else if (a.do === 'next') {
        need(P.b.status === 'reading', 'Erst Eingabe schließen.');
        const open = [];
        for (const to of ids(s)) { const from = shuffle(ids(s)).filter(f => P.b.texts[f]?.[to] && !P.b.revealed.includes(`${f}>${to}`)); if (from.length) { open.push(`${from[0]}>${to}`); break; } }
        need(open.length, 'Alles aufgedeckt!');
        P.b.revealed.push(open[0]); P.b.current = open[0];
      } else if (a.do === 'all') { need(P.b.status === 'reading', 'Erst Eingabe schließen.'); P.b.revealed = Object.entries(P.b.texts).flatMap(([f, m]) => Object.keys(m).map(to => `${f}>${to}`)); P.b.current = null; }
      else if (a.do === 'reset') s.pred.b = freshPred().b;
      return;
    }
    case 'quests': {
      if (a.do === 'deal') {
        need(Q.status === 'none', 'Missionen sind schon verteilt.');
        const m = shuffle(MISSIONS.map(m => m.id));
        ids(s).forEach((p, i) => Q.assign[p] = m[i]);
        Q.status = 'running'; fx(s, 'start');
      } else if (a.do === 'guess') { need(Q.status === 'running', 'Erst Missionen verteilen.'); Q.status = 'guessing'; fx(s, 'start'); }
      else if (a.do === 'close') { need(Q.status === 'guessing', 'Raterunde läuft nicht.'); Q.status = 'reveal'; }
      else if (a.do === 'next') {
        need(Q.status === 'reveal', 'Erst Raterunde schließen.');
        const next = ids(s).find(p => p in Q.assign && !Q.shown.includes(p));
        need(next, 'Alle aufgedeckt!');
        Q.shown.push(next); fx(s, 'reveal');
      } else if (a.do === 'override') {
        need(Q.status === 'reveal' && Q.shown.includes(a.target), 'Erst aufdecken.');
        need(['unmasked', 'done'].includes(a.field), 'Ungültig.');
        (Q.override[a.target] ||= {})[a.field] = !!a.value;
      } else if (a.do === 'reset') s.quests = freshQuests();
      return;
    }
    case 'ppt': {
      if (a.do === 'assign') {
        need(!K.run && !Object.keys(K.finished).length, 'Karaoke läuft schon. Erst zurücksetzen.');
        const order = shuffle(ids(s)); // Ringtausch: niemand bekommt sich selbst
        K.assign = Object.fromEntries(order.map((p, i) => [p, order[(i + 1) % order.length]]));
      } else if (a.do === 'swap') {
        // Zuordnung von Hand: zwei Vortragende tauschen ihre Präsentationen.
        const x = K.assign[a.a], y = K.assign[a.b];
        need(x && y && !K.run && !K.finished[a.a] && !K.finished[a.b], 'Tausch nicht möglich.');
        need(y !== a.a && x !== a.b, 'Dann hätte jemand die eigene Präsentation.');
        K.assign[a.a] = y; K.assign[a.b] = x;
      } else if (a.do === 'start') {
        need(K.assign[a.presenter], 'Erst zuordnen.');
        const owner = K.assign[a.presenter];
        const count = K.decks[owner]?.slides.length || Math.min(12, Math.max(1, a.count || 6));
        K.run = { presenter: a.presenter, owner, slide: 0, count, phase: 'talk', votes: {}, scores: [], event: null };
        delete K.finished[a.presenter]; fx(s, 'start');
      } else if (a.do === 'vote') { need(K.run?.phase === 'talk', 'Nicht möglich.'); K.run.phase = 'voting'; K.run.votes = {}; }
      else if (a.do === 'result') {
        const r = K.run; need(r?.phase === 'voting', 'Keine Abstimmung offen.');
        const v = Object.values(r.votes); need(v.length, 'Noch keine Stimmen.');
        const avg = v.reduce((x, y) => x + y, 0) / v.length;
        const tier = avg >= 2.5 ? 'top' : avg < 1.7 ? 'low' : 'mid';
        const x = pick(ids(s).filter(p => p !== r.presenter));
        const ev = pick(PPT_EVENTS[tier]).replaceAll('{p}', nameOf(s, r.presenter)).replaceAll('{x}', nameOf(s, x));
        r.scores.push(avg); r.event = { avg, tier, text: ev }; r.phase = 'result'; fx(s, 'event');
      } else if (a.do === 'next') {
        const r = K.run; need(r && r.phase !== 'voting', 'Erst Abstimmung beenden.');
        if (r.slide + 1 < r.count) { r.slide++; r.phase = 'talk'; }
        else { K.finished[r.presenter] = r.scores.length ? r.scores.reduce((x, y) => x + y, 0) / r.scores.length : 0; K.run = null; fx(s, 'reveal'); }
      } else if (a.do === 'abort') K.run = null;
      else if (a.do === 'reset') Object.assign(K, freshPptRun(), { assign: {} });
      return;
    }
    case 'show': {
      s.show.started = true;
      const list = photoOrder(s);
      if (a.do === 'open') s.show.id = a.id ?? list[0]?.id ?? null;
      else if (a.do === 'step') { const i = list.findIndex(p => p.id === s.show.id); s.show.id = list.length ? list[(i + a.d + list.length) % list.length].id : null; }
      else if (a.do === 'grid') s.show.id = null;
      else if (a.do === 'hide') s.show = { id: null, started: false };
      return;
    }
    case 'game': {
      if (a.do === 'tv') G.tv = String(a.key).slice(0, 20);
      else if (a.do === 'eher') G.eher = pick(WUERDE_EHER.filter(q => q !== G.eher));
      else if (a.do === 'musik') G.musik = pick(MUSIK.filter(q => q !== G.musik));
      else if (a.do === 'point') { need(isPlayer(s, a.target), '?'); G.score[a.target] = (G.score[a.target] || 0) + 1; }
      else if (a.do === 'kings') { const K2 = G.kings; if (!K2.deck.length) K2.deck = shuffle(Object.keys(KINGS).flatMap(r => ['♠', '♥', '♦', '♣'].map(c => r + c))); K2.card = K2.deck.pop(); }
      else if (a.do === 'kingsRule') { need(KINGS[a.rank], '?'); G.kings.rules[a.rank] = text(a.text, 200, 'Regel'); }
      else if (a.do === 'words') { const w = shuffle(WOERTER); G.words = Object.fromEntries(ids(s).map((p, i) => [p, w[i]])); }
      else if (a.do === 'kennt') G.kennt = { q: pick(KENNT_FRAGEN.filter(q => q !== G.kennt?.q)), phase: 'write', answers: {}, order: [] };
      else if (a.do === 'kenntShow') { need(G.kennt?.phase === 'write', '?'); G.kennt.order = shuffle(Object.keys(G.kennt.answers).map(Number)); G.kennt.phase = 'guess'; }
      else if (a.do === 'kenntSolve') { need(G.kennt?.phase === 'guess', '?'); G.kennt.phase = 'solved'; }
      else if (a.do === 'anklage') { need(ids(s).length >= 4, 'Ab 4 Personen.'); const [accused, prosecutor, defender] = shuffle(ids(s)); G.anklage = { accused, prosecutor, defender, charge: pick(ANKLAGEN), phase: 'plea', votes: {} }; fx(s, 'start'); }
      else if (a.do === 'anklageVote') { need(G.anklage, '?'); G.anklage.phase = 'voting'; }
      else if (a.do === 'anklageEnd') { need(G.anklage?.phase === 'voting', '?'); G.anklage.phase = 'done'; fx(s, 'reveal'); }
      else if (a.do === 'teams') { const o = shuffle(ids(s)); G.teams = { game: a.game === 'flipcup' ? 'Flip Cup' : 'Beer Pong', a: a.game === 'flipcup' ? o.filter((_, i) => i % 2 === 0) : o.slice(0, 2), b: a.game === 'flipcup' ? o.filter((_, i) => i % 2 === 1) : o.slice(2, 4) }; }
      return;
    }
    case 'resetPin': {
      const p = s.players.find(p => p.id === a.target); need(p, '?');
      p.pin = null; delete s.locks['pin' + p.id];
      for (const [k, v] of Object.entries(s.sessions)) if (v.pid === p.id && k !== me.token) delete s.sessions[k];
      return;
    }
    case 'rename': {
      const p = s.players.find(p => p.id === a.target); need(p, '?');
      const n = text(a.name, 24, 'Name');
      need(!s.players.some(o => o !== p && o.name.toLowerCase() === n.toLowerCase()), 'Name gibt es schon.');
      p.name = n; return;
    }
    case 'addPlayer': {
      need(s.players.length < 11, 'Maximal 11 (so viele Missionen gibt es).');
      const n = text(a.name, 24, 'Name');
      need(!s.players.some(o => o.name.toLowerCase() === n.toLowerCase()), 'Name gibt es schon.');
      const id = Math.max(0, ...ids(s)) + 1;
      s.players.push({ id, name: n, pin: null, noAlc: false });
      if (Q.status !== 'none') Q.assign[id] = pick(MISSIONS.map(m => m.id).filter(m => !Object.values(Q.assign).includes(m)));
      return;
    }
    case 'rehearsalReset': {
      // Nach der Generalprobe: Ergebnisse löschen, Namen/PINs/Bilder/Präsentationen/Zitate behalten.
      need(a.confirm === 'LÖSCHEN', 'Zum Bestätigen LÖSCHEN eintippen.');
      const f = fresh();
      s.program = f.program; s.awards = f.awards; s.pred = f.pred; s.quests = f.quests; s.games = f.games; s.show = f.show;
      Object.assign(s.ppt, freshPptRun(), { assign: {} });
      return;
    }
    case 'wipeParty': {
      // Alles weg: Namen, Codes, PINs, Ergebnisse, Bilder. Danach wird neu eingerichtet.
      need(a.confirm === 'ALLES LÖSCHEN', 'Zum Bestätigen ALLES LÖSCHEN eintippen.');
      removed.push(...Object.keys(s.uploads));
      Object.assign(s, fresh());
      return;
    }
    default: throw new Fail('Unbekannte Aktion.');
  }
}

// ---------- Sichten: Jede Person bekommt nur, was sie sehen darf ----------
const CAT_ORDER = [...PHOTO_REQUIRED.map(c => c[0]), ...PHOTO_THEMES.map(c => c[0])];
const photoOrder = s => [...s.photos].sort((a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat));

export function canSeeImage(s, me, id) {
  if (s.uploads[id] === me.pid && me.pid != null) return true;
  if (s.photos.some(p => p.id === id)) return s.show.started;
  const r = s.ppt.run;
  if (r && s.ppt.decks[r.owner]?.slides.indexOf(id) >= 0) return s.ppt.decks[r.owner].slides.indexOf(id) <= r.slide;
  // Gehaltene Präsentationen dürfen nachträglich angesehen werden.
  return Object.keys(s.ppt.finished).some(p => s.ppt.decks[s.ppt.assign[p]]?.slides.includes(id));
}

function questResult(s, p) {
  const Q = s.quests, others = Object.keys(Q.assign).map(Number).filter(o => o !== p);
  const right = others.filter(o => Q.guesses[o]?.[p] === Q.assign[p]);
  // Enttarnt = mindestens die Hälfte der anderen hat richtig getippt (Moderation kann korrigieren).
  const unmasked = Q.override[p]?.unmasked ?? right.length >= Math.ceil(others.length / 2);
  const done = Q.override[p]?.done ?? !!Q.done[p];
  return { pid: p, mission: Q.assign[p], right, of: others.length, unmasked, done, winner: done && !unmasked, shot: unmasked || !done };
}

export function view(s, me, online) {
  const pid = me.pid, A = s.awards, P = s.pred, Q = s.quests, K = s.ppt, G = s.games;
  const all = ids(s);

  const awards = A.list.map((aw, i) => {
    const o = { status: aw.status, voted: Object.keys(aw.votes).map(Number), mine: aw.votes[pid] ?? null, myQuote: aw.quoteVotes?.[pid] ?? null, candidates: aw.candidates, speech: aw.speech };
    if (aw.status === 'revealed') {
      o.winners = aw.winners; o.counts = tally(aw.votes); o.toast = aw.toast; o.revealAt = aw.revealAt;
      if (i === QUOTE_AWARD) o.quotes = s.quotes.filter(q => aw.winners.includes(q.author) && Object.values(aw.quoteVotes || {}).includes(q.id)).map(q => q.text);
    }
    return o;
  });
  const showQuotes = A.list[QUOTE_AWARD].status !== 'wait';

  const predA = { status: P.a.status, voted: P.a.votes.map(v => Object.keys(v).map(Number)), mine: P.a.votes.map(v => v[pid] ?? null) };
  if (P.a.status === 'revealed') predA.results = P.a.votes.map(v => ({ counts: tally(v), top: leaders(tally(v)) }));
  const item = key => { const [from, to] = key.split('>').map(Number); return { key, from, to, text: P.b.texts[from]?.[to] }; };
  const predB = {
    status: P.b.status,
    mine: P.b.texts[pid] || {},
    progress: Object.fromEntries(all.map(p => [p, Object.keys(P.b.texts[p] || {}).length])),
    revealed: P.b.revealed.map(item),
    current: P.b.current ? item(P.b.current) : null
  };

  const quests = {
    status: Q.status,
    mine: pid in Q.assign ? Q.assign[pid] : null,
    myDone: Q.done[pid] ?? null,
    myGuesses: Q.guesses[pid] || {},
    progress: Object.fromEntries(all.map(p => [p, { guesses: Object.keys(Q.guesses[p] || {}).length, answered: p in Q.done }])),
    results: Q.status === 'reveal' ? Q.shown.map(p => questResult(s, p)) : [],
    total: Object.keys(Q.assign).length
  };

  const r = K.run;
  const ppt = {
    assign: K.assign,
    decks: Object.fromEntries(all.map(p => [p, K.decks[p] ? K.decks[p].slides.length : 0])),
    myDeck: K.decks[pid] || null,
    finished: K.finished,
    run: r && {
      presenter: r.presenter, owner: r.owner, slide: r.slide, count: r.count, phase: r.phase,
      image: K.decks[r.owner]?.slides[r.slide] || null,
      title: K.decks[r.owner]?.title || null,
      voted: Object.keys(r.votes).map(Number), mine: r.votes[pid] ?? null,
      event: r.phase === 'result' ? r.event : null
    }
  };

  const k = G.kennt, x = G.anklage;
  const games = {
    tv: G.tv || null, eher: G.eher, musik: G.musik, score: G.score, teams: G.teams,
    kings: { card: G.kings.card, left: G.kings.deck.length, rules: G.kings.rules },
    word: G.words[pid] || null, wordsDealt: Object.keys(G.words).length > 0,
    kennt: k && { q: k.q, phase: k.phase, mine: k.answers[pid] || null, count: Object.keys(k.answers).length, answers: k.phase === 'write' ? [] : k.order.map(p => ({ text: k.answers[p], by: k.phase === 'solved' ? p : null })) },
    anklage: x && { accused: x.accused, prosecutor: x.prosecutor, defender: x.defender, charge: x.charge, phase: x.phase, mine: x.votes[pid] ?? null, count: Object.keys(x.votes).length, yes: x.phase === 'done' ? Object.values(x.votes).filter(Boolean).length : null }
  };

  return {
    now: Date.now(),
    me: pid == null ? null : { id: pid, mod: me.mod },
    players: s.players.map(p => ({ id: p.id, name: p.name, claimed: !!p.pin, noAlc: p.id === pid ? p.noAlc : undefined, online: online.includes(p.id) })),
    program: s.program,
    awards: { active: A.active, list: awards },
    // Vor der Abstimmung sieht jeder nur die eigenen Zitate (Überraschung bleibt).
    quotes: s.quotes.filter(q => showQuotes || q.by === pid),
    quoteCount: s.quotes.length,
    pred: { a: predA, b: predB },
    quests,
    ppt,
    photos: photoOrder(s).filter(p => p.by === pid || s.show.started),
    photoCount: s.photos.length,
    show: s.show,
    games,
    fx: s.fx
  };
}
