// Vergleicht das Gehörte mit dem deutschen Zielsatz. Ohne DOM, damit testbar.
var Pruefen = (function () {
  const EINER = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf",
    "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
  const ZEHNER = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];
  function zahl(n) {
    if (n < 20) return EINER[n];
    if (n < 100) return (n % 10 ? EINER[n % 10] + "und" : "") + ZEHNER[Math.floor(n / 10)];
    if (n < 1000) return (n >= 200 ? EINER[Math.floor(n / 100)] : "ein") + "hundert" + (n % 100 ? zahl(n % 100) : "");
    if (n < 10000) return EINER[Math.floor(n / 1000)] + "tausend" + (n % 1000 ? zahl(n % 1000) : "");
    return String(n);
  }
  function ordnung(n) {
    const fest = { 1: "erste", 3: "dritte", 7: "siebte", 8: "achte" };
    return fest[n] || zahl(n) + (n < 20 ? "te" : "ste");
  }
  const stunde = h => zahl(((h + 11) % 12) + 1);

  // Spracherkennung schreibt oft Ziffern ("8:30 Uhr"), der Satz steht in Worten ("halb neun").
  function uhrzeit(h, m, gesprochen) {
    if (gesprochen) {
      if (m === 30) return "halb " + stunde(h + 1);
      if (m === 15) return "viertel nach " + stunde(h);
      if (m === 45) return "viertel vor " + stunde(h + 1);
      if (m && m < 30) return zahl(m) + " nach " + stunde(h);
      if (m > 30) return zahl(60 - m) + " vor " + stunde(h + 1);
      return stunde(h) + " uhr";
    }
    return zahl(h) + " uhr" + (m ? " " + zahl(m) : "");
  }
  function woerter(text, gesprochen) {
    const t = " " + text.toLowerCase()
      .replace(/\bgut(e|en)?\s+(8|acht)(?=$|[^\p{L}\d:.])/gu, "gute nacht") // so wird "Gute Nacht" oft verstanden
      .replace(/(\d{1,2})[:.](\d{2})(\s*uhr)?(?!\d)/g, (_, h, m) => " " + uhrzeit(+h, +m, gesprochen) + " ")
      .replace(/(\d|\s)kg\b/g, "$1 kilo").replace(/(\d)\s*g\b/g, "$1 gramm")
      .replace(/(\d)\s*min\b/g, "$1 minuten").replace(/(\d)\s*std\b/g, "$1 stunden").replace(/(\d)\s*x(?=\s)/g, "$1 mal")
      .replace(/(\d)\s*(m²|qm)/g, "$1 quadratmeter").replace(/(\d)\s*°c?/g, "$1 grad").replace(/€/g, " euro ")
      .replace(/½|\b1\/2/g, " halb ")
      .replace(/(\d+)\.(?=\s+\p{L})/gu, (_, n) => ordnung(+n))
      .replace(/\d+/g, n => " " + zahl(+n) + " ")
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/e-mail/g, "email")
      .replace(/[^\p{L}]+/gu, " ") + " ";
    const gleich = { eins: "ein", dass: "das", seid: "seit", okay: "ok", hab: "habe" };
    return t.replace(/ (geht|gibt|ist)s /g, " $1 es ").trim().split(/\s+/).filter(Boolean).map(w => gleich[w] || w);
  }

  const ARTIKEL = /^(der|die|das)$/;
  const EIN = /^ein(e|en|em|er|es)?$/, HALB = /^halb(e|en|es|er)?$/;
  function abstand(a, b) {
    let v = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const n = [i];
      for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      v = n;
    }
    return v[b.length];
  }
  // Kölner Phonetik: klingt gleich, auch wenn es anders geschrieben ist (fährt/fert)
  function klang(w) {
    let c = "";
    for (let i = 0; i < w.length; i++) {
      const x = w[i], n = w[i + 1] || "", v = w[i - 1] || "";
      c += /[aeiouyj]/.test(x) ? "0" : x === "h" ? "" : x === "b" ? "1" : x === "p" ? (n === "h" ? "3" : "1")
        : /[dt]/.test(x) ? (/[csz]/.test(n) ? "8" : "2") : /[fvw]/.test(x) ? "3" : /[gkq]/.test(x) ? "4"
        : x === "c" ? (/[sz]/.test(v) || !/[ahkloqrux]/.test(n) ? "8" : "4") : x === "x" ? "48"
        : x === "l" ? "5" : /[mn]/.test(x) ? "6" : x === "r" ? "7" : "8";
    }
    return c.replace(/(.)\1+/g, "$1").replace(/(?!^)0/g, "");
  }
  // 2 = gleich, 1 = fast gleich (z. B. andere Endung), 0 = anderes Wort
  function wortNote(a, b) {
    if (a === b) return 2;
    if (EIN.test(a) && EIN.test(b)) return 1; // geschrieben als "1"
    if (HALB.test(a) && HALB.test(b)) return 1;
    if (a.length >= 5 && b.length >= 5 && klang(a) === klang(b) && 1 - abstand(a, b) / Math.max(a.length, b.length) > 0.6) return 1;
    if (a[0] !== b[0]) return 0; // keine/meine, links/rechts
    const [k, l] = a.length < b.length ? [a, b] : [b, a];
    if (k.length >= 3 && l.startsWith(k) && /^[enmrs]$/.test(l.slice(k.length))) return 1;
    if (k.length >= 4 && abstand(a, b) === 1 && (k.length === l.length || l.startsWith(k))) return 1; // nach/nacht
    if (k.length < 5) return 0;
    return 1 - abstand(a, b) / l.length >= 0.78 ? 1 : 0;
  }

  const VERNEINT = /^(nicht|nichts|nie|niemals|kein(e|en|em|er|es)?)$/;
  // Nur diese kleinen Wörter dürfen in einem längeren Satz fehlen
  const KLEIN = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|es|sie|ich|wir|du|er|mir|mich|dir|sich|ja|bitte|danke|auch|noch|so|zu|zum|zur|im|in|am|an|um|und|ist|sind|mein|meine|meinen|meiner|ihr|ihre|ihren|kurz|sehr|gerade|hier)$/;
  const schatz = new Set();
  const kenne = liste => liste.forEach(x => woerter(x, false).forEach(w => { if (!ARTIKEL.test(w)) schatz.add(w); }));
  const verneinungen = w => w.filter(x => VERNEINT.test(x)).length;

  function einmal(ziel, gehoert, gesprochen) {
    // Anzeige-Wörter behalten, damit Satzzeichen und Großschreibung sichtbar bleiben
    const anzeige = ziel.split(/\s+/);
    const z = anzeige.flatMap((w, i) => woerter(w, false).map(n => ({ n, i })));
    const h = woerter(gehoert, gesprochen);
    const N = z.length, M = h.length;
    const best = Array.from({ length: N + 1 }, () => Array(M + 1).fill(0));
    const weg = Array.from({ length: N + 1 }, () => Array(M + 1).fill(null));
    for (let i = N; i >= 0; i--) for (let j = M; j >= 0; j--) {
      if (i < N && best[i + 1][j] >= best[i][j]) { best[i][j] = best[i + 1][j]; weg[i][j] = [1, 0, 0]; }
      if (j < M && best[i][j + 1] > best[i][j]) { best[i][j] = best[i][j + 1]; weg[i][j] = [0, 1, 0]; }
      // auch zusammengesetzte Wörter: "Kranken Karte" = "Krankenkarte"
      for (const [a, b] of [[1, 1], [1, 2], [1, 3], [2, 1], [3, 1]]) {
        if (i + a > N || j + b > M) continue;
        const za = z.slice(i, i + a).map(x => x.n).join("");
        const ha = h.slice(j, j + b).join("");
        let note = wortNote(za, ha);
        if (note === 1 && N <= 2 && schatz.has(ha)) note = 0; // Kirsche/Kirche: ein anderes Wort aus dem Kurs
        if (!note) continue;
        const p = za.length * (note === 2 ? 1 : 0.9) + best[i + a][j + b];
        if (p > best[i][j]) { best[i][j] = p; weg[i][j] = [a, b, note]; }
      }
    }
    const noten = Array(N).fill(0);
    let i = 0, j = 0, benutzt = 0;
    while (weg[i][j]) {
      const [a, b, note] = weg[i][j];
      if (note) { for (let k = 0; k < a; k++) noten[i + k] = note; benutzt += b; }
      i += a; j += b;
    }
    // "der Tisch": den kleinen Artikel hören Handys oft schlecht. Ein falscher Artikel zählt aber als Fehler.
    if (N === 2 && ARTIKEL.test(z[0].n) && !noten[0] && noten[1] && !h.some(w => ARTIKEL.test(w))) noten[0] = 1;
    const laenge = z.reduce((s, x) => s + x.n.length, 0) || 1;
    const punkte = z.reduce((s, x, k) => s + (noten[k] ? x.n.length : 0), 0) / laenge;
    const zuviel = M - benutzt > Math.max(1, Math.floor(N / 3));
    const sinnOk = verneinungen(z.map(x => x.n)) === verneinungen(h);
    const alleDa = noten.every(Boolean);
    const wichtigDa = noten.every((n, k) => n || KLEIN.test(z[k].n));
    const richtig = M > 0 && !zuviel && sinnOk && wichtigDa && (N <= 2 ? alleDa : punkte >= 0.8);
    const teile = anzeige.map((wort, k) => {
      const n = noten.filter((_, m) => z[m].i === k);
      return { wort, note: n.length ? Math.min(...n) : 2 };
    });
    return { richtig, perfekt: richtig && noten.every(n => n === 2), punkte: Math.round(punkte * 100), teile, gehoert };
  }

  // Bestes Ergebnis aus allen Vorschlägen der Spracherkennung
  function pruefe(ziel, vorschlaege) {
    let b = null;
    // Wer den Satz wiederholt oder sich verbessert, zählt mit dem letzten Versuch
    const n = ziel.split(/\s+/).length, alle = new Set();
    for (const v of vorschlaege) {
      alle.add(v);
      const w = v.trim().split(/\s+/);
      for (let k = Math.max(1, n - 1); k <= n + 1 && k < w.length; k++) alle.add(w.slice(-k).join(" "));
    }
    for (const v of alle) for (const g of [false, true]) {
      const r = einmal(ziel, v, g);
      const wert = x => (x.richtig ? 1000 : 0) + (x.perfekt ? 500 : 0) + x.punkte;
      if (!b || wert(r) > wert(b)) b = r;
    }
    if (b) b.gehoert = b.richtig ? b.gehoert : vorschlaege[0];
    return b;
  }
  return { pruefe, kenne, woerter, zahl };
})();
if (typeof module !== "undefined") module.exports = Pruefen;
