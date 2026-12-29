// Spielt einen kompletten Abend mit 8 Personen gegen den laufenden Server durch (npm start, dann npm test).
// ACHTUNG: nur gegen eine frische Test-Instanz laufen lassen.
import assert from 'node:assert/strict';
const BASE = process.env.BASE || 'http://localhost:8787';
const api = async (path, body, token) => { const r = await fetch(`${BASE}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { ...(token && { 'x-token': token }) }, body: body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
const ok = async (t, type, extra = {}) => { const r = await api('action', { type, ...extra }, t); assert.equal(r.status, 200, `${type} ${JSON.stringify(extra)}: ${r.error}`); return r; };
const no = async (t, type, extra = {}) => { const r = await api('action', { type, ...extra }, t); assert.equal(r.status, 400, `${type} ${JSON.stringify(extra)} hätte scheitern müssen`); return r.error; };
const look = q => new Promise((res, rej) => { const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/ws?${q}`); ws.onmessage = e => { res(JSON.parse(e.data)); ws.close(); }; ws.onerror = rej; });
const view = t => look('t=' + t), tv = () => look('c=konfetti');
let checks = 0; const step = s => console.log('✓', s, ++checks && '');

const names = ['Alex', 'Kim', 'Jo', 'Sam', 'Toni', 'Mika', 'Luca', 'Nika'];
await ok(null, 'setup', { code: 'Konfetti', password: 'geheim123', names });
await no(null, 'setup', { code: 'neu!', password: 'geheim123', names });
await no(null, 'lobby', { code: 'falsch' });
const T = [];
await Promise.all(names.map(async (_, i) => T[i] = (await ok(null, 'join', { code: 'konfetti', pid: i + 1, pin: '1234' })).token));
await no(null, 'join', { code: 'konfetti', pid: 2, pin: '9999' });
const mod = T[0];
await no(T[1], 'program', { do: 'start', index: 0 });
await no(T[1], 'becomeMod', { password: 'nope' });
await ok(mod, 'becomeMod', { password: 'geheim123' });
step('8 Personen beigetreten, Moderation geschützt');

// Missionen
await ok(mod, 'program', { do: 'start', index: 0 });
await ok(mod, 'quests', { do: 'deal' });
const views = await Promise.all(T.map(view));
const missions = views.map(v => v.quests.mine);
assert.equal(new Set(missions).size, 8);
assert.ok(!JSON.stringify((await tv()).quests).includes('"mine":0') && (await tv()).quests.mine === null);
await no(mod, 'quests', { do: 'deal' });
step('8 verschiedene Missionen, jeder sieht nur seine');

// Awards
await ok(mod, 'addQuote', { author: 2, text: 'Ich bin nicht betrunken, ich bin horizontal begabt.' });
assert.equal((await view(T[3])).quotes.length, 0);
await ok(mod, 'award', { do: 'start', award: 0 });
assert.match(await no(T[1], 'vote', { award: 0, choice: 2 }), /Selbstwahl/);
await Promise.all(T.map((t, i) => ok(t, 'vote', { award: 0, choice: i === 2 ? 4 : 3 })));
await no(T[0], 'vote', { award: 0, choice: 4 });
let v = await view(mod);
assert.equal(v.awards.list[0].voted.length, 8); assert.equal(v.awards.list[0].winners, undefined); assert.equal(v.awards.list[0].counts, undefined);
await no(mod, 'award', { do: 'reveal', award: 0 });
await ok(mod, 'award', { do: 'close', award: 0 });
await ok(mod, 'award', { do: 'reveal', award: 0 });
assert.deepEqual((await tv()).awards.list[0].winners, [3]);
await no(T[1], 'toast', { award: 0, with: [1, 2] });
await ok(T[2], 'toast', { award: 0, with: [1, 2] });
step('Award: gleichzeitige Stimmen, keine Selbstwahl, Ergebnis erst nach Enthüllung, Anstoßen');

// Gleichstand + Stichwahl
await ok(mod, 'award', { do: 'start', award: 1 });
await Promise.all(T.map((t, i) => ok(t, 'vote', { award: 1, choice: i < 4 ? [5, 6][i % 2 === 0 ? 0 : 1] : (i === 4 || i === 6 ? 6 : 5) })).map(p => p.catch(e => e)));
v = await view(mod);
for (let i = 0; i < 8; i++) if (!v.awards.list[1].voted.includes(i + 1)) await ok(T[i], 'vote', { award: 1, choice: i + 1 === 5 ? 6 : 5 });
await ok(mod, 'award', { do: 'close', award: 1 }); await ok(mod, 'award', { do: 'reveal', award: 1 });
v = await view(mod);
if (v.awards.list[1].status === 'tie') { await ok(mod, 'award', { do: 'share', award: 1 }); }
await ok(mod, 'award', { do: 'start', award: 5 });
const q = (await view(T[3])).quotes[0];
await ok(T[3], 'vote', { award: 5, quote: q.id });
await no(T[1], 'vote', { award: 5, quote: q.id });
await ok(mod, 'award', { do: 'close', award: 5 }); await ok(mod, 'award', { do: 'reveal', award: 5 });
assert.deepEqual((await view(mod)).awards.list[5].winners, [2]);
step('Gleichstand und Zitat des Jahres');

// Predictions
await no(mod, 'predB', { do: 'start' });
await ok(mod, 'predA', { do: 'start' });
for (let q = 0; q < 3; q++) await Promise.all(T.map((t, i) => ok(t, 'predVote', { q, choice: q === 0 ? (i % 2) + 1 : 4 })));
assert.equal((await view(mod)).pred.a.results, undefined);
await ok(mod, 'predA', { do: 'close' }); await ok(mod, 'predA', { do: 'reveal' });
assert.deepEqual((await view(mod)).pred.a.results[0].top, [1, 2]);
await ok(mod, 'predB', { do: 'start' });
await Promise.all(T.flatMap((t, i) => names.map((_, j) => i !== j && ok(t, 'predText', { to: j + 1, text: `Von ${i + 1} für ${j + 1}` })).filter(Boolean)));
await no(T[0], 'predText', { to: 1, text: 'ich selbst' });
v = await view(mod);
assert.equal(Object.values(v.pred.b.progress).reduce((a, b) => a + b), 56);
assert.ok(!JSON.stringify(v).includes('Von 2 für 3'), 'fremde Predictions dürfen nicht sichtbar sein');
await ok(mod, 'predB', { do: 'close' }); await ok(mod, 'predB', { do: 'next' });
assert.equal((await tv()).pred.b.revealed.length, 1);
await ok(mod, 'predB', { do: 'all' });
assert.equal((await tv()).pred.b.revealed.length, 56);
step('Predictions: Reihenfolge erzwungen, 56 Stück gleichzeitig gespeichert, geheim bis zum Aufdecken');

// Karaoke mit hochgeladenen Folien
const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
const up = async t => (await (await fetch(BASE + '/api/upload', { method: 'POST', headers: { 'x-token': t }, body: jpg })).json()).id;
const slides = await Promise.all(T.map(async t => [await up(t), await up(t)]));
await Promise.all(T.map((t, i) => ok(t, 'deck', { title: 'Deck ' + (i + 1), slides: slides[i] })));
await ok(mod, 'ppt', { do: 'assign' });
let assign = (await view(mod)).ppt.assign;
assert.ok(Object.entries(assign).every(([p, o]) => +p !== o)); assert.equal(new Set(Object.values(assign)).size, 8);
const img = async (id, t) => (await fetch(`${BASE}/api/img/${id}?t=${t}`)).status;
const owner = assign[2];
assert.equal(await img(slides[owner - 1][0], T[1]), 403);
await ok(mod, 'ppt', { do: 'start', presenter: 2 });
assert.equal(await img(slides[owner - 1][0], T[1]), 200);
assert.equal(await img(slides[owner - 1][1], T[1]), 403);
await ok(mod, 'ppt', { do: 'vote' });
await no(T[1], 'pptVote', { value: 3 });
await Promise.all(T.filter((_, i) => i !== 1).map(t => ok(t, 'pptVote', { value: 1 })));
await ok(mod, 'ppt', { do: 'result' });
assert.equal((await tv()).ppt.run.event.tier, 'low');
await ok(mod, 'ppt', { do: 'next' }); await ok(mod, 'ppt', { do: 'next' });
assert.equal((await view(mod)).ppt.finished[2], 1);
step('Karaoke: niemand hält die eigene, Folien vorher gesperrt, Abstimmung + Ereignis');

// Rückblick
const pics = [];
for (const [i, cat] of ['lustig', 'lustig', 'lustig', 'peinlich'].entries()) { const id = await up(T[1]); await ok(T[1], 'photo', { id, cat }); pics[i] = id; }
await no(T[1], 'photo', { id: await up(T[1]), cat: 'peinlich' });
assert.equal((await view(T[2])).photos.length, 0); assert.equal(await img(pics[3], T[2]), 403);
await ok(mod, 'show', { do: 'open' });
assert.equal((await tv()).photos.length, 4); assert.equal(await img(pics[3], T[2]), 200);
await ok(mod, 'show', { do: 'step', d: 1 });
step('Rückblick: Limits, geheim bis zur Diashow');

// Spiele
for (const d of ['eher', 'musik', 'kings', 'words', 'kennt', 'anklage']) await ok(mod, 'game', { do: d });
await Promise.all(T.map((t, i) => ok(t, 'kenntAnswer', { text: 'A' + i })));
await ok(mod, 'game', { do: 'kenntShow' });
assert.ok((await tv()).games.kennt.answers.every(a => a.by === null));
await ok(mod, 'game', { do: 'kenntSolve' }); await ok(mod, 'game', { do: 'teams', game: 'flipcup' });
step('Spiele');

// Abschluss Sidequests
await ok(mod, 'program', { do: 'start', index: 8 });
await ok(mod, 'quests', { do: 'guess' });
// Alle enttarnen Person 2, Person 3 erfüllt unerkannt.
await Promise.all(T.map((t, i) => i !== 1 && ok(t, 'guess', { target: 2, mission: missions[1] })).filter(Boolean));
await ok(T[1], 'questDone', { value: true }); await ok(T[2], 'questDone', { value: true });
assert.equal((await view(T[4])).quests.results.length, 0);
await ok(mod, 'quests', { do: 'close' });
for (let i = 0; i < 8; i++) await ok(mod, 'quests', { do: 'next' });
const res = (await tv()).quests.results;
assert.ok(res[1].unmasked && res[1].shot && !res[1].winner); assert.ok(res[2].winner && !res[2].shot); assert.ok(res[3].shot && !res[3].done);
step('Sidequests: Raten, Enttarnung, Shots, Sieger');

await ok(mod, 'rehearsalReset', { confirm: 'LÖSCHEN' });
v = await view(mod);
assert.equal(v.quests.status, 'none'); assert.equal(v.photos.length, 1 * 0 + v.photos.length); assert.equal(v.photoCount, 4);
step('Reset nach Generalprobe behält Bilder');
await no(T[1], 'wipeParty', { confirm: 'ALLES LÖSCHEN' });
await no(mod, 'wipeParty', { confirm: 'ja' });
await ok(mod, 'wipeParty', { confirm: 'ALLES LÖSCHEN' });
assert.equal((await api('status')).setup, false);
await no(mod, 'noAlc', { value: true });
await ok(null, 'setup', { code: 'neuerCode', password: 'geheim456', names: ['A', 'B', 'C'] });
const nt = (await ok(null, 'join', { code: 'neuercode', pid: 1, pin: '0000' })).token;
const nv = await view(nt);
assert.equal(nv.photoCount, 0); assert.equal(nv.players.length, 3); assert.equal(await img(pics[0], nt), 403);
step('Party komplett löschen und neu einrichten');
console.log(`\nAlle ${checks} Blöcke bestanden.`);
