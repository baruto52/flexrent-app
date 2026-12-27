// Ses: Almanca okuma (dinle) ve konuşma tanıma (söyle).
var Stimme = (function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  let diktat = null, vorleser = null;   // nur in der claude.ai-Ansicht vorhanden
  let srGesperrt = !SR, laufend = null, jemals = false, erhalten = false;
  const hol = (name, f) => { try { window.claude?.use?.(name).then(f, () => {}); } catch { /* yok */ } };
  hol("dictation", d => { diktat = d; });
  // Sagt schon vor dem ersten Druck, ob das Mikrofon hier überhaupt freigegeben werden kann
  let gesperrt = false;
  hol("permissions", async p => {
    try { if (await p?.state("speech") !== "unavailable") return; } catch { return; }
    srGesperrt = gesperrt = true; dispatchEvent(new Event("mikrofon-kapali"));
  });
  const kapali = () => gesperrt && !diktat;
  hol("tts", t => { vorleser = t; });

  function deStimme() {
    const v = synth ? synth.getVoices().filter(x => /^de([-_]|$)/i.test(x.lang)) : [];
    return v.find(x => /google|premium|enhanced|natural/i.test(x.name)) || v.find(x => /^de[-_]de/i.test(x.lang)) || v[0];
  }
  if (synth) synth.getVoices(); // Stimmen früh anfordern

  function stopSprechen() { try { synth?.cancel(); vorleser?.stop(); } catch { /* yok */ } }
  // Meldet über fehler(), wenn kein deutscher Ton möglich ist
  function sprich(text, tempo, fehler, danach = () => {}) {
    abbrechen(); stopSprechen();
    const stimme = deStimme();
    const kannBrowser = synth && (stimme || !synth.getVoices().length);
    if (!kannBrowser || (!stimme && vorleser)) {
      if (vorleser) vorleser.speak(text, { language: "de", rate: Math.max(.7, tempo) }).then(danach).catch(e => { if (!/stopped|replaced/.test(e?.code || "")) fehler(); });
      else fehler();
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE"; u.rate = tempo; if (stimme) u.voice = stimme;
    u.onend = danach;
    u.onerror = e => { if (!/interrupted|canceled/.test(e.error)) fehler(); };
    sprich.aktuell = u; // sonst räumt Chrome das Objekt mitten im Satz weg
    synth.speak(u);
  }

  // Eine Sitzung läuft über viele Sätze: einmal drücken, sprechen, weiter – bis Stopp.
  // cb: zwischen(vorschlaege) -> true, wenn der Satz richtig ist
  //     falsch(vorschlaege)   Versuch zu Ende, war nicht richtig; es wird weiter zugehört
  //     gestoppt(fehler)      Sitzung ist aus
  const aktiv = () => !!laufend;
  function abbrechen() { const l = laufend; laufend = null; l?.abbruch(); }
  function stopp() { laufend?.stopp(); }
  function weiter(cb) { laufend?.weiter(cb); }
  function starte(cb) {
    abbrechen(); stopSprechen();
    if (!srGesperrt) return mitBrowser(cb);
    if (diktat) return mitDiktat(cb);
    cb.gestoppt(gesperrt ? "izin" : "yok");
  }

  function mitBrowser(cb) {
    let r = null, vor = [], err = "", leer = 0, ging = false, stoppt = false, pause = false, uhr, ruhe, neu, offen = false, hoert = false, tot = true;
    const an = () => laufend === ich;
    const uhrenAus = () => { clearTimeout(uhr); clearTimeout(ruhe); clearTimeout(neu); };
    const weg = () => { offen = hoert = false; uhrenAus(); try { r?.abort(); } catch { /* yok */ } };
    const aus = f => { weg(); if (an()) { laufend = null; cb.gestoppt(f); } };
    // Manche Handys melden das Ende nie: dann selbst abschließen
    const beende = ms => { try { r.stop(); } catch { /* yok */ } clearTimeout(uhr); uhr = setTimeout(rundeZuEnde, ms); };
    // Während der Haken zu sehen ist, wird das Mikrofon schon für den nächsten Satz geöffnet
    function richtig() { pause = true; weg(); vor = []; if (stoppt) laufend = null; else naechste(150); }
    // Erst neu starten, wenn das Handy die alte Aufnahme wirklich beendet hat (höchstens 1 s warten)
    function naechste(ms) {
      const t0 = Date.now();
      clearTimeout(neu);
      neu = setTimeout(function warte() {
        if (tot || Date.now() - t0 > 1000) runde(); else neu = setTimeout(warte, 60);
      }, ms);
    }
    function werten() {
      if (cb.zwischen(vor)) return richtig();
      clearTimeout(ruhe); ruhe = setTimeout(() => beende(1200), stoppt ? 300 : 2000);
    }

    function runde() {
      if (!an()) return;
      const meins = r = new SR();
      vor = []; err = ""; offen = true; tot = false;
      r.lang = "de-DE"; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
      r.onresult = e => {
        if (r !== meins || !offen || !an()) return;
        ging = jemals = erhalten = true; leer = 0;
        const res = Array.from(e.results), letzte = res[res.length - 1];
        vor = [res.map(x => x[0].transcript).join(" "), ...Array.from(letzte, a => a.transcript)].map(x => x.trim()).filter(Boolean);
        if (vor.length && !pause) werten();
      };
      r.onaudiostart = r.onstart = () => { if (r === meins && offen && an()) { hoert = jemals = true; if (!pause && !stoppt) cb.offen(); } };
      r.onerror = e => { if (r === meins) err = e.error; };
      r.onend = () => { if (r === meins) { tot = true; rundeZuEnde(); } };
      // Startet die Aufnahme nicht (kommt auf iPhones vor), gleich noch einmal versuchen
      uhr = setTimeout(() => {
        if (jemals && !hoert && offen && !stoppt) { weg(); leer++; if (leer < 8) naechste(300); else aus("tekrar"); }
        else uhr = setTimeout(() => beende(1200), 11000);
      }, 4000);
      try { r.start(); } catch { err = "start"; tot = true; rundeZuEnde(); }
    }
    function rundeZuEnde() {
      if (!offen || !an()) return;
      weg();
      if (pause) vor = []; else if (vor.length) cb.falsch(vor); else leer++;
      if (stoppt) return aus(vor.length || ging ? "" : "ses");
      if (/not-allowed|service-not-allowed|language-not-supported/.test(err) || (err === "network" && diktat)) {
        if (ging || erhalten) return aus("tekrar");
        if (diktat) { srGesperrt = true; return aus("tekrar"); }
        return aus("izin");
      }
      if (err === "network") return aus("ag");
      if (err === "audio-capture") return aus("mikrofon");
      if (leer >= 8) return aus("ses");
      naechste(200);
    }
    const ich = laufend = {
      abbruch: weg,
      stopp: () => {
        if (stoppt) return;
        stoppt = true;
        if (!offen || vor.length) { if (offen) rundeZuEnde(); else aus(""); }
        else beende(2000); // letzte Wörter noch abwarten
      },
      weiter: n => { cb = n; pause = false; if (hoert) cb.offen(); if (vor.length) werten(); }
    };
    runde();
  }

  function mitDiktat(cb) {
    let fest = "", live = "", ruhe, ab = [], pause = false, rest = false, stoppt = false, ging = false;
    const an = () => laufend === ich;
    const text = () => (fest + " " + live).replace(/\s+/g, " ").trim();
    // Was von diesem Satz noch nachkommt, gehört nicht zum nächsten
    const leeren = () => { rest = !!live; fest = live = ""; clearTimeout(ruhe); };
    const weg = () => { clearTimeout(ruhe); ab.forEach(f => f()); ab = []; diktat.stop().catch(() => {}); };
    const aus = f => { if (!an()) return; laufend = null; weg(); cb.gestoppt(f); };
    const urteil = () => { if (an() && text()) { const t = text(); leeren(); cb.falsch([t]); } };
    const neu = () => {
      if (!an() || pause || !text()) return;
      ging = true;
      if (cb.zwischen([text()])) { pause = true; leeren(); if (stoppt) { laufend = null; weg(); } return; }
      clearTimeout(ruhe); ruhe = setTimeout(urteil, 2000);
    };
    const ich = laufend = {
      abbruch: weg,
      stopp: () => {
        if (stoppt) return; stoppt = true;
        if (text() || pause) { urteil(); return aus(""); }
        diktat.stop().catch(() => {});
        setTimeout(() => { urteil(); aus(ging ? "" : "ses"); }, 2500);
      },
      weiter: n => { cb = n; pause = false; cb.offen(); }
    };
    const start = diktat.start({ language: "de" }); // direkt im Klick
    ab.push(
      diktat.onPartial(e => { if (rest) { if (!e.text) rest = false; return; } live = e.text; neu(); }),
      diktat.onFinal(e => { if (rest) { rest = false; return; } fest += e.text; live = ""; neu(); }),
      diktat.onState(e => { if (e.state === "idle") { urteil(); aus(code(e.reason)); } }));
    start.then(() => { if (an() && !stoppt) cb.offen(); }, () => {});
    start.catch(e => aus(code(e?.code)));
    function code(g) {
      return { not_granted: "izin", dismissed: "izin", unavailable: "yok", upstream_error: "ag", rate_limited: "ag" }[g] || (ging ? "" : "ses");
    }
  }

  return { sprich, stopSprechen, starte, stopp, weiter, abbrechen, aktiv, kapali };
})();
