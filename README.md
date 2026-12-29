# Silvester 2026 – Die Show

## 1. Online stellen (einmalig, ca. 10 Minuten, kostenlos)
Du brauchst einen Computer, [Node.js](https://nodejs.org) (Version 22 oder neuer) und ein kostenloses Konto bei [Cloudflare](https://dash.cloudflare.com/sign-up).

ZIP entpacken, im Ordner `silvester` ein Terminal öffnen:

    npm install
    npx wrangler login
    npx wrangler deploy

Am Ende steht die Adresse (`https://silvester-2026.….workers.dev`). Beim ersten Mal fragt Cloudflare eventuell nach einem Namen für deine workers.dev-Adresse.

**Sofort danach selbst öffnen** und die Party einrichten: Wer zuerst kommt, legt Party-Code und Moderator-Passwort fest.
Dann mit Code + Namen + PIN beitreten und unter **Ich → Moderation übernehmen** das Passwort eingeben.

### Alternative: direkt aus GitHub, ohne Installation
1. Bei [Cloudflare](https://dash.cloudflare.com) anmelden → **Workers & Pages** → **Create application** → **Import a repository**.
2. GitHub verbinden und dieses Repo auswählen.
3. Als Projektname **`silvester-2026`** eintragen (muss genau so heißen wie in `wrangler.jsonc`), Deploy-Befehl `npx wrangler deploy` lassen, **Save and Deploy**.

Danach wird bei jeder Änderung im Repo automatisch neu veröffentlicht.

**GitHub Pages funktioniert nicht:** Pages liefert nur fertige Dateien aus. Diese App braucht einen Server für Synchronisierung, Geheimnisse und Speicherung.

## 2. Vor Silvester
Schickt allen Adresse und Party-Code. Jede Person:
- tritt bei und merkt sich ihre PIN
- **Rückblick:** 3 lustige Bilder, 1 peinliches, 1 Erinnerung, 1 Chat-Screenshot (Themen wie „Beste Partynacht“ optional)
- **Karaoke:** 5–8 Folien bauen, in PowerPoint als **PDF exportieren**, unter „Karaoke“ hochladen (Animationen und Videos gehen dabei verloren)
- **Awards:** bis zu 3 Zitate einreichen (ohne Zitate wird bei „Zitat des Jahres“ für eine Person gestimmt)

## 3. Generalprobe
Mit 2–3 Handys kurz alles anklicken. Danach **Ich → Nach der Generalprobe alles zurücksetzen**. Namen, PINs, Bilder, Präsentationen und Zitate bleiben.

Ganz neu anfangen (andere Namen, neuer Code, neues Passwort): **Ich → Party komplett löschen**. Das entfernt wirklich alles, danach die Party sofort neu einrichten.

## 4. Am Abend
- Fernseher/Beamer: Laptop mit `…/?tv` öffnen, Party-Code eingeben, Vollbild (F11). Für Ton einmal hineinklicken.
- Die Moderation spielt normal mit. Sie sieht keine fremden Missionen, Predictions oder Folien.
- Nichts schaltet von allein weiter. Auf der Seite „Live“ gibt es den Knopf „Weiter zu: …“.
- Um Mitternacht läuft auf jedem offenen Gerät der Countdown mit Feuerwerk.

## 5. Spielregeln, die ich festgelegt habe (bitte prüfen)
| Frage | Regel |
|---|---|
| Wann ist man „enttarnt“? | Mindestens die Hälfte der anderen tippt die Mission richtig. Moderation kann korrigieren. |
| Enttarnt **und** nicht erfüllt? | Ein Shot, nicht zwei. |
| Gleichstand bei Awards | Moderation wählt Stichwahl oder geteilter Award. |
| Für sich selbst stimmen | Bei Awards nie. Bei den drei Prediction-Fragen erlaubt. |
| Missionen | 8 zufällige, verschiedene aus allen 11. |

Alkoholfrei: Unter „Ich“ kann jede Person „Ich trinke alkoholfrei“ einschalten. Niemand muss trinken.

## 6. Für Silvester 2027
Alles bleibt auf dem Server, solange du ihn nicht löschst. Sicherer ist zusätzlich: am Ende alle Predictions aufdecken und **Ergebnisse herunterladen** (HTML-Datei, gut aufheben).

## Notfälle
- **PIN vergessen:** Moderation → Ich → Verwaltung → „PIN neu“.
- **Seite hängt:** neu laden, die Anmeldung bleibt.
- **Kein Cloudflare:** `npm start` auf einem Laptop; alle im selben WLAN öffnen `http://<IP-des-Laptops>:8787`. Die Daten liegen dann nur auf diesem Laptop (Ordner `.wrangler`). Online- und Laptop-Version teilen sich keine Daten.

## Anpassen
Sprüche, Fragen, Ereignisse und Trinkregeln stehen in `public/content.js`. Danach erneut `npx wrangler deploy`.

`npm test` spielt einen ganzen Abend durch, aber **nur gegen eine leere lokale Instanz** (`npm start`).
