import { DurableObject } from 'cloudflare:workers';
import { fresh, view, act, canSeeImage, Fail } from './game.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    return env.PARTY.get(env.PARTY.idFromName('silvester2026')).fetch(req);
  }
};

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

export class Party extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS img (id TEXT PRIMARY KEY, data BLOB NOT NULL)');
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('state')) || fresh(); });
    this.queue = Promise.resolve();
    this.wrongCodes = 0;
    this.blockedUntil = 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  // Wer fragt? Spieler per Token, Beamer per Party-Code.
  who(token, code) {
    const sess = token && this.s.sessions[token];
    if (sess) return { pid: sess.pid, mod: sess.mod, token };
    if (code && this.s.party && Date.now() > this.blockedUntil) {
      if (code === this.s.party.code) return { pid: null, mod: false };
      if (++this.wrongCodes >= 30) { this.wrongCodes = 0; this.blockedUntil = Date.now() + 60000; }
    }
    return null;
  }

  enqueue(job) {
    const run = this.queue.then(job).catch(async e => {
      // Fehlversuche bei PIN/Passwort trotzdem merken (Ratesperre).
      if (e.lock) { this.s.locks[e.lock.key] = e.lock.value; await this.ctx.storage.put('state', this.s); }
      throw e;
    });
    this.queue = run.catch(() => {});
    return run;
  }

  online() {
    return [...new Set(this.ctx.getWebSockets().map(ws => ws.deserializeAttachment()?.pid).filter(p => p != null))];
  }

  broadcast() {
    const online = this.online();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      const me = a && this.who(a.token, a.code);
      try {
        if (!me) { ws.send(JSON.stringify({ logout: true })); ws.close(4001, 'abgemeldet'); }
        else ws.send(JSON.stringify(view(this.s, me, online)));
      } catch { /* Verbindung ist schon weg */ }
    }
  }

  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname.slice(5);
    const token = req.headers.get('x-token') || url.searchParams.get('t');
    const code = url.searchParams.get('c');
    try {
      if (path === 'status') return json({ setup: !!this.s.party });
      if (path === 'ws') {
        const me = this.who(token, code);
        if (!me) {
          // Veraltete Anmeldung (z. B. Party gelöscht, PIN zurückgesetzt): dem Gerät sagen, dass es sich neu anmelden muss.
          // Ein bloßes Ablehnen kann der Browser nicht unterscheiden, er stünde ewig auf "Verbinde …".
          const [client, server] = Object.values(new WebSocketPair());
          server.accept();
          server.send(JSON.stringify({ logout: true }));
          server.close(4001, 'abgemeldet');
          return new Response(null, { status: 101, webSocket: client });
        }
        const [client, server] = Object.values(new WebSocketPair());
        this.ctx.acceptWebSocket(server);
        server.serializeAttachment({ token: me.token || null, code: me.token ? null : code, pid: me.pid });
        this.broadcast();
        return new Response(null, { status: 101, webSocket: client });
      }
      if (path.startsWith('img/')) {
        const id = path.slice(4);
        const me = this.who(token, code);
        if (!me || !canSeeImage(this.s, me, id)) return json({ error: 'Noch geheim' }, 403);
        const row = this.ctx.storage.sql.exec('SELECT data FROM img WHERE id = ?', id).toArray()[0];
        if (!row) return json({ error: 'Nicht gefunden' }, 404);
        return new Response(row.data, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=86400' } });
      }
      if (req.method !== 'POST') return json({ error: 'Unbekannt' }, 404);

      if (path === 'upload') {
        const data = await req.arrayBuffer();
        const head = new Uint8Array(data.slice(0, 2));
        if (head[0] !== 0xff || head[1] !== 0xd8) throw new Fail('Nur Bilder möglich.');
        if (data.byteLength > 1_500_000) throw new Fail('Bild ist zu groß.');
        // Läuft in derselben Warteschlange wie die Aktionen, sonst ginge der Eintrag verloren.
        return json(await this.enqueue(async () => {
          const me = this.who(token);
          if (!me) throw new Fail('Bitte neu anmelden.');
          const n = this.ctx.storage.sql.exec('SELECT COUNT(*) AS n FROM img').one().n;
          if (n >= 800) throw new Fail('Bilderspeicher voll.');
          const id = crypto.randomUUID();
          this.ctx.storage.sql.exec('INSERT INTO img (id, data) VALUES (?, ?)', id, data);
          this.s.uploads[id] = me.pid;
          await this.ctx.storage.put('state', this.s);
          return { id };
        }));
      }

      const body = await req.json();
      // Aktionen nacheinander abarbeiten, damit sich gleichzeitige Klicks nicht überschreiben.
      const result = await this.enqueue(async () => {
        const me = this.who(token) || { pid: null, mod: false, code: body.code };
        const draft = structuredClone(this.s);
        const removed = [];
        const result = await act(draft, me, body, removed);
        await this.ctx.storage.put('state', draft);
        this.s = draft;
        for (const id of removed) this.ctx.storage.sql.exec('DELETE FROM img WHERE id = ?', id);
        this.broadcast();
        return result;
      });
      return json(result || { ok: true });
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, 400);
      console.error(e);
      return json({ error: 'Serverfehler, bitte nochmal versuchen.' }, 500);
    }
  }

  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close(); } catch {} this.broadcast(); }
  webSocketError() { this.broadcast(); }
}
