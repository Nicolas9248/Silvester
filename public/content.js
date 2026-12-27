// Alle Texte und Listen. Hier könnt ihr Sprüche, Fragen und Regeln frei anpassen.
export const PROGRAM = [
  { key: 'ankommen', time: '18:00–19:00', title: 'Ankommen und Essen', icon: '🍽️', mod: 'Alle sollen beitreten (Name + PIN). Jetzt die geheimen Missionen verteilen und das geheime Wort, falls ihr es spielt. Fehlende Fotos und Präsentationen hochladen lassen.' },
  { key: 'rueckblick', time: '19:00–19:30', title: 'Jahresrückblick 2026', icon: '📸', mod: 'Beamer an! Blättert durch die Bilder. Wer das Bild hochgeladen hat, erzählt kurz die Story dazu.' },
  { key: 'awards', time: '19:30–20:30', title: 'Awards 2026', icon: '🏆', mod: 'Kategorie starten → abstimmen lassen → schließen → enthüllen → Dankesrede → Gewinner stößt mit zwei Personen an → nächster Award.' },
  { key: 'spiele', time: '20:30–21:15', title: 'Trinkspiele', icon: '🍻', mod: 'Sucht euch Spiele aus. Alkoholfrei zählt immer genauso.' },
  { key: 'ppt', time: '21:15–22:15', title: 'PowerPoint Karaoke', icon: '🎤', mod: 'Zuordnung auslosen, dann pro Person: Start → Folie → Abstimmung → Ereignis → nächste Folie.' },
  { key: 'predictions', time: '22:15–23:00', title: 'Predictions 2027', icon: '🔮', mod: 'Erst Phase A (drei Fragen) abschließen, dann Phase B (persönliche Predictions). Danach vorlesen.' },
  { key: 'sidequests', time: '23:00–23:45', title: 'Sidequests und freie Zeit', icon: '🕵️', mod: 'Letzte Chance für die Missionen. Die Auflösung kommt nach Mitternacht.' },
  { key: 'mitternacht', time: '00:00', title: 'Neues Jahr 2027', icon: '🎆', mod: 'Gläser voll (womit auch immer), alle zum Countdown!' },
  { key: 'danach', time: 'Nach Mitternacht', title: 'Freies Programm und Auflösung der Sidequests', icon: '🎉', mod: 'Unter „Missionen“ das Raten starten, dann schließen und Person für Person aufdecken.' }
];

export const AWARDS = [
  ['Schlimmste Entscheidung des Jahres', 'Wer hat 2026 gedacht „Was soll schon passieren?“ – und dann ist es passiert.'],
  ['Größter Trinker', 'Der Durst. Die Legende. Die Leber mit Überstunden.'],
  ['Studium oder Ausbildung ist nur Side Hustle', 'Bei wem ist die Uni oder der Betrieb eher ein loses Hobby?'],
  ['Größter Fail des Jahres', 'So schlecht, dass es schon wieder Kunst war.'],
  ['Größtes Glow-up', 'Vorher: na ja. Nachher: WOW.'],
  ['Zitat des Jahres', 'Der eine Satz aus 2026, den wir nie wieder vergessen (leider).'],
  ['Mischmeister', 'Wer mixt die besten Getränke und ist der größte Experte an der Bar?'],
  ['Meistes Drama', 'Netflix hat angerufen. Die wollen die Rechte an deinem Jahr.'],
  ['Größter Ehrenmann', 'Wer hat sich für andere eingesetzt und war der beste Freund? (Ehrenfrauen ausdrücklich mitgemeint.)'],
  ['Wer kommt 2027 ins Gefängnis?', 'Rein hypothetisch: Wem trauen wir den absurdesten Ausrutscher zu?']
].map(([title, desc], i) => ({ id: i, title, desc }));

export const QUOTE_AWARD = 5;

export const PRED_QUESTIONS = ['Wer wird 2027 reich?', 'Wer wird 2027 immer noch keinen Job haben?', 'Wer wird sich 2027 komplett verändern?'];

export const MISSIONS = [
  ['Der Influencer', 'Mache möglichst viele Gruppenfotos im Laufe des Abends. Halte möglichst viele unterschiedliche Situationen und Konstellationen fest.'],
  ['Der Philosoph', 'Bringe möglichst viele Personen dazu, mit dir über den Sinn des Lebens, die Zukunft oder andere tiefgründige Themen zu diskutieren.'],
  ['Der Manipulator', 'Überzeuge möglichst viele Personen von einer völlig erfundenen Geschichte oder absurden Behauptung. Möglichst glaubwürdig!'],
  ['Der Diplomat', 'Sorge dafür, dass sich möglichst viele Personen gegenseitig Komplimente machen oder Positives übereinander sagen.'],
  ['Der NPC', 'Benutze mindestens fünfmal denselben Satz in unterschiedlichen Situationen, ohne dass jemand merkt, dass es Absicht ist.'],
  ['Der Nostalgiker', 'Erzähle alte Geschichten oder Erinnerungen aus der Gruppe, die mindestens drei Personen bereits vergessen haben.'],
  ['Der Regisseur', 'Organisiere möglichst viele unnötige, absurde oder ungewöhnliche Gruppenfotos und bringe die anderen dazu, mitzumachen.'],
  ['Der Detektiv', 'Finde heraus, welche geheimen Missionen andere haben, ohne deine eigene zu verraten.'],
  ['Der Shot-Motivator', 'Motiviere möglichst viele, gemeinsam mit dir auf etwas anzustoßen, und starte immer wieder Shot- bzw. Anstoß-Runden. Alkoholfreie Shots und andere Getränke zählen voll. Niemand darf zum Alkohol gedrängt werden!'],
  ['Der Akrobat', 'Bringe möglichst viele zu einer spontanen Körper-Challenge: Rad schlagen, Handstand versuchen, auf einem Bein stehen, absurde Tanzbewegung … Nur sicher und freiwillig: genug Platz, und nach ein paar Drinks keine Überkopf-Aktionen.'],
  ['Der Chaos-Stifter', 'Sorge möglichst oft für spontane, völlig unnötige und lustige Aktionen. Bring die anderen zu absurden Ideen und Gruppenaktionen und lass Situationen (harmlos!) eskalieren.']
].map(([name, task], i) => ({ id: i, name, task }));

export const PHOTO_REQUIRED = [['lustig', 'Lustiges Bild', 3], ['peinlich', 'Peinliches Bild', 1], ['erinnerung', 'Besondere Erinnerung', 1], ['chat', 'Legendärer Chat (Screenshot)', 1]];
export const PHOTO_THEMES = [['gruppenfoto', 'Lustigstes Gruppenfoto'], ['partynacht', 'Beste Partynacht'], ['ausflug', 'Unnötigster Ausflug'], ['insider', 'Größter Insider'], ['moment', 'Legendärster Moment'], ['ueberraschung', 'Größte Überraschung des Jahres']];

// PowerPoint-Karaoke: Ereignisse je nach Publikumsurteil. {p} = Vortragende Person, {x} = zufällige andere Person.
export const PPT_EVENTS = {
  top: ['Zu überzeugend! Alle im Publikum nehmen einen Schluck.', '{p} darf einen Schluck an eine Person verteilen.', 'Standing Ovations! Alle stehen auf und klatschen.', '{x} muss {p} ein übertrieben ernstes Kompliment machen.', '{p} darf für die nächste Folie eine Regel für {x} bestimmen (z. B. bei jedem Satz nicken).'],
  mid: ['Nächste Folie mit französischem Akzent.', 'Nächste Folie als Nachrichtensprecher:in.', '{x} stellt eine kritische Fachfrage. {p} muss antworten.', 'Auf der nächsten Folie muss das Wort „Synergie“ dreimal fallen.', '{x} wird Praktikant:in und muss pantomimisch die nächste Folie mitspielen.', 'Nächste Folie flüsternd, als wäre es ein Geheimnis.', 'Nächste Folie wie ein Influencer mit Rabattcode.', '{p} und {x} stoßen auf die Wissenschaft an.'],
  low: ['Völliger Quatsch! {p} nimmt einen Schluck.', '{p} muss sich beim Publikum dramatisch entschuldigen.', 'Nächste Folie auf einem Bein.', 'Nächste Folie komplett gereimt (Versuch zählt).', '{p} muss eine erfundene Studie mit Prozentzahl zitieren, sonst ein Schluck.', '{x} darf die nächste Folie in einem Satz ansagen, {p} muss daran anknüpfen.']
};
export const PPT_RULES = [
  'Niemand hält seine eigene Präsentation, und niemand kennt seine Folien vorher.',
  'Nach jeder Folie stimmt das Publikum ab: 🔥 überzeugt (3), 🤨 naja (2), 💩 Quatsch (1).',
  'Schnitt ab 2,5: Belohnungs-Ereignis. Unter 1,7: Straf-Ereignis. Dazwischen: Zufalls-Aufgabe.',
  '„Ein Schluck“ heißt: ein kleiner Schluck von dem, was du sowieso trinkst. Alkoholfrei zählt genauso, Aussetzen ist immer okay.',
  'Am Ende zählt der Gesamtschnitt: Wer ihn anführt, ist Keynote-Speaker des Jahres.'
];

export const WUERDE_EHER = ['nachts um 3 noch Döner bestellen', 'aus Versehen dem Chef eine private Sprachnachricht schicken', 'bei einer Zombie-Apokalypse als Erstes draufgehen', 'eine Sekte gründen (und Erfolg damit haben)', 'im Urlaub den Flug verpassen', 'mit dem Ex bzw. der Ex wieder schreiben', 'bei Wer wird Millionär an der 500-Euro-Frage scheitern', 'im Reality-TV landen', 'sich ein peinliches Tattoo stechen lassen', 'eine Woche ohne Handy nicht überleben', 'auf der eigenen Party einschlafen', 'von einer Gans in die Flucht geschlagen werden', 'spontan auswandern', 'beim Lügen sofort auffliegen', 'Lotto gewinnen und den Schein verlieren', 'für 100 € etwas Ekliges essen', 'heimlich Schlager hören', 'als Letzter noch tanzen', 'die Polizei nach dem Weg fragen, während es gerade ungünstig ist', 'aus Geiz drei Stunden laufen', 'eine Zimmerpflanze verdursten lassen', 'bei einem Film weinen und es abstreiten', 'den eigenen Geburtstag vergessen', 'mit einem Fremden beste Freunde werden', 'in einer WG nie den Müll rausbringen'];
export const KENNT_FRAGEN = ['Was würdest du mit 10.000 € als Erstes machen?', 'Dein größter irrationaler Hass?', 'Welches Essen könntest du jeden Tag essen?', 'Dein peinlichster Lieblingssong?', 'Wenn du morgen den Job wechseln müsstest: was wirst du?', 'Was war dein bester Moment 2026?', 'Wovor hast du heimlich Angst?', 'Welches Tier wärst du auf einer Party?', 'Dein nutzlosestes Talent?', 'Wofür gibst du viel zu viel Geld aus?', 'Wohin würdest du sofort auswandern?', 'Was steht zuletzt in deiner Suchleiste (jugendfrei)?'];
export const MUSIK = ['Ein Song, der auf eurer Abschlussparty lief', 'Ein Sommerhit aus 2026', 'Ein Titelsong einer Serie aus eurer Kindheit', 'Ein Song, der 2026 auf TikTok nervte', 'Ein Hit aus eurer Grundschulzeit', 'Ein Deutschrap-Song, den alle mitgrölen', 'Ein Song aus einem Animationsfilm eurer Kindheit', 'Der meistgehörte Song 2026 von der Person links neben dir', 'Ein Ballermann-Klassiker', 'Ein One-Hit-Wonder aus den 2010ern', 'Ein Song, den jemand aus der Gruppe totgehört hat', 'Ein Neujahrs- oder Partyklassiker'];
export const WOERTER = ['Pinguin', 'Steuererklärung', 'Ananas', 'quasi', 'Kernfusion', 'Gartenzwerg', 'Lasagne', 'Vertragsverlängerung', 'Dinosaurier', 'Waschmaschine', 'legendär', 'Kartoffel', 'Astronaut', 'Bausparvertrag', 'Flamingo', 'Staubsauger', 'Mallorca', 'Käsekuchen', 'Algorithmus', 'Regenschirm'];
export const ANKLAGEN = ['hat die letzte Pizza genommen, ohne zu fragen', 'antwortet in der Gruppe erst nach drei Werktagen', 'hat „bin in 5 Minuten da“ gesagt und lag noch im Bett', 'ist der wahre Grund, warum Pläne nie zustande kommen', 'schickt 4-minütige Sprachnachrichten', 'hat heimlich die Playlist sabotiert', 'behauptet seit Monaten, „bald“ mit Sport anzufangen', 'hat beim Spieleabend die Regeln zu eigenen Gunsten erfunden'];
export const KINGS = { A: 'Wasserfall: Alle trinken, erst wenn die Person vor dir aufhört, darfst du aufhören. Nippen reicht.', 2: 'Du: Verteile zwei Schlücke.', 3: 'Ich: Du trinkst.', 4: 'Boden: Alle berühren den Boden, die letzte Person trinkt.', 5: 'Daumen-Meister: Du darfst jederzeit den Daumen auf den Tisch legen.', 6: 'Reim: Nenne ein Wort, reihum reimen.', 7: 'Himmel: Alle zeigen nach oben, die letzte Person trinkt.', 8: 'Partner: Wähle jemanden, ihr trinkt zusammen.', 9: 'Kategorie: Nenne eine Kategorie, reihum aufzählen.', 10: 'Ich hab noch nie …', J: 'Regel: Erfinde eine neue Gruppenregel.', Q: 'Fragemeister: Wer auf deine Fragen antwortet, trinkt.', K: 'König: Kipp etwas in den Königsbecher. Beim vierten König: Becher-Challenge (freiwillig, Inhalt wählt ihr).' };
export const SPIELE = [
  ['beerpong', 'Beer Pong', '2 gegen 2, wechselnde Teams. Ball im Becher = Gegner trinkt und stellt ihn weg. Wasser oder Limo geht genauso.'],
  ['kings', 'King’s Cup / Circle of Death', 'Karten im Kreis, jede Karte hat eine Regel. Hier digital ziehen. Die Moderation kann Regeln anpassen.'],
  ['eher', 'Wer würde eher …?', 'Frage vorlesen, auf 3 zeigen alle auf eine Person.'],
  ['flipcup', 'Flip Cup', 'Zwei Teams in Reihe: austrinken, Becher an die Tischkante, umflippen, erst dann die nächste Person. Alkoholfrei genauso gut.'],
  ['musik', 'Musik-Quiz', 'Eine Person spielt laut Karte einen Song an (ein paar Sekunden), wer ihn zuerst erkennt, bekommt den Punkt.'],
  ['kennt', 'Wer kennt wen am besten?', 'Alle beantworten geheim eine Frage. Dann raten: Wer hat was geschrieben?'],
  ['wort', 'Das geheime Wort', 'Jeder bekommt ein Wort und baut es unauffällig in Gespräche ein. Erwischt = Schluck.'],
  ['anklage', 'Die Anklage', 'Jemand wird wegen etwas Absurdem angeklagt. Zwei Plädoyers, dann urteilt die Gruppe.']
];
