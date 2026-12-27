// Ses: Almanca okuma (dinle) ve konuşma tanıma (söyle).
var Stimme = (function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  let diktat = null, vorleser = null;   // nur in der claude.ai-Ansicht vorhanden
  let srGesperrt = !SR, laufend = null;
  const hol = (name, f) => { try { window.claude?.use?.(name).then(f, () => {}); } catch { /* yok */ } };
  hol("dictation", d => { diktat = d; });
  hol("tts", t => { vorleser = t; });

  function deStimme() {
    const v = synth ? synth.getVoices().filter(x => /^de([-_]|$)/i.test(x.lang)) : [];
    return v.find(x => /google|premium|enhanced|natural/i.test(x.name)) || v.find(x => /^de[-_]de/i.test(x.lang)) || v[0];
  }
  if (synth) synth.getVoices(); // Stimmen früh anfordern

  function stopSprechen() { try { synth?.cancel(); vorleser?.stop(); } catch { /* yok */ } }
  // Meldet über fehler(), wenn kein deutscher Ton möglich ist
  function sprich(text, tempo, fehler) {
    abbrechen(); stopSprechen();
    const stimme = deStimme();
    const kannBrowser = synth && (stimme || !synth.getVoices().length);
    if (!kannBrowser || (!stimme && vorleser)) {
      if (vorleser) vorleser.speak(text, { language: "de", rate: Math.max(.7, tempo) }).catch(e => { if (!/stopped|replaced/.test(e?.code || "")) fehler(); });
      else fehler();
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE"; u.rate = tempo; if (stimme) u.voice = stimme;
    u.onerror = e => { if (!/interrupted|canceled/.test(e.error)) fehler(); };
    sprich.aktuell = u; // sonst räumt Chrome das Objekt mitten im Satz weg
    synth.speak(u);
  }

  const kannHoeren = () => !srGesperrt || !!diktat;
  function abbrechen() { const l = laufend; laufend = null; l?.abbruch(); }
  function fertig() { laufend?.stop(); }

  // cb: zwischen(text), ende(vorschlaege), fehler(code); passt(text) = Satz schon richtig?
  function hoere(cb) {
    abbrechen(); stopSprechen();
    if (!srGesperrt) return mitBrowser(cb);
    if (diktat) return mitDiktat(cb);
    cb.fehler("yok");
  }

  function mitBrowser(cb) {
    const r = new SR();
    let vor = [], err = "";
    r.lang = "de-DE"; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    const uhr = setTimeout(() => { try { r.stop(); } catch { /* yok */ } }, 15000);
    const ich = laufend = {
      stop: () => { try { r.stop(); } catch { /* yok */ } },
      abbruch: () => { clearTimeout(uhr); try { r.abort(); } catch { /* yok */ } }
    };
    r.onresult = e => {
      if (laufend !== ich) return;
      const res = Array.from(e.results), letzte = res[res.length - 1];
      const alles = res.map(x => x[0].transcript).join(" ").trim();
      vor = [alles, ...Array.from(letzte, a => a.transcript.trim())].filter(Boolean);
      // Richtig gesagt: sofort fertig, nicht auf die Sprechpause warten
      if (vor.some(cb.passt)) { laufend = null; ich.abbruch(); return cb.ende(vor); }
      cb.zwischen(alles);
    };
    r.onerror = e => { err = e.error; };
    r.onend = () => {
      clearTimeout(uhr);
      if (laufend !== ich) return;
      laufend = null;
      if (vor.length) return cb.ende(vor);
      if (/not-allowed|service-not-allowed|language-not-supported/.test(err) || (err === "network" && diktat)) {
        if (diktat) { srGesperrt = true; return cb.fehler("tekrar"); }
        return cb.fehler("izin");
      }
      cb.fehler(err === "network" ? "ag" : err === "audio-capture" ? "mikrofon" : "ses");
    };
    try { r.start(); } catch { laufend = null; clearTimeout(uhr); cb.fehler("ses"); }
  }

  function mitDiktat(cb) {
    let fest = "", live = "", ruhe, ab = [], zu = false;
    const text = () => (fest + " " + live).replace(/\s+/g, " ").trim();
    const stop = () => { diktat.stop().catch(() => {}); };
    const schluss = grund => {
      if (zu) return; zu = true;
      clearTimeout(ruhe); clearTimeout(uhr); ab.forEach(f => f());
      if (laufend !== ich) return;
      laufend = null;
      if (text()) cb.ende([text()]);
      else cb.fehler({ not_granted: "izin", dismissed: "izin", unavailable: "yok", upstream_error: "ag", rate_limited: "ag" }[grund] || "ses");
    };
    const neu = () => {
      if (laufend !== ich || !text()) return;
      if (cb.passt(text())) { stop(); return schluss(); }
      cb.zwischen(text());
      clearTimeout(ruhe); ruhe = setTimeout(stop, 1800);
    };
    const uhr = setTimeout(stop, 15000);
    const ich = laufend = { stop, abbruch: () => { stop(); schluss(); } };
    const start = diktat.start({ language: "de" }); // direkt im Klick
    ab.push(diktat.onPartial(e => { live = e.text; neu(); }), diktat.onFinal(e => { fest += e.text; live = ""; neu(); }),
      diktat.onState(e => { if (e.state === "idle") schluss(e.reason); }));
    start.catch(e => schluss(e?.code));
  }

  return { sprich, stopSprechen, hoere, fertig, abbrechen, kannHoeren };
})();
