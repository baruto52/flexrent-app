{
  const app = document.getElementById("app");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const klein = s => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/ß/g, "ss");
  const icon = (d, c = "i") => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    geri: icon('<path d="M15 5l-7 7 7 7"/>'), tik: icon('<path d="M5 13l5 5 9-11"/>'),
    ses: icon('<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'),
    mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>'),
    paylas: icon('<path d="M12 15V4M8 7.5L12 3.5l4 3.5M6 11H5v9h14v-9h-1"/>'),
    kilit: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
    dur: icon('<rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor"/>')
  };

  const alle = [];
  for (const k of KONULAR) k.liste = k.s.trim().split("\n").map((z, i) => {
    const [de, tr] = z.split("|"), s = { id: k.id + "-" + i, nr: i, k, de, tr };
    s.ara = klein(de + " " + tr); alle.push(s); return s;
  });
  Pruefen.kenne(alle.filter(s => s.k.tur === "kelime").map(s => s.de));
  const konu = id => KONULAR.find(k => k.id === id);
  const satz = new Map(alle.map(s => [s.id, s]));

  // Kayıt: bu tarayıcıda
  const KEY = "gunluk-almanca";
  const bos = () => ({ tamam: {}, zor: {}, test: {}, gizle: false, son: null });
  let v = bos();
  try { v = { ...v, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* kayıt yok */ }
  const kaydet = () => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* kayıt yok */ } };
  const kac = l => l.reduce((n, s) => n + (v.tamam[s.id] ? 1 : 0), 0);
  // Sıra kilidi: söylenen cümleler ve sıradaki ilk söylenmemiş cümle açıktır
  const siradaki = k => k.liste.find(s => !v.tamam[s.id]);
  const acik = s => v.tamam[s.id] || siradaki(s.k) === s;
  const zorlar = () => Object.keys(v.zor).map(i => satz.get(i)).filter(Boolean);

  const git = h => { if (location.hash === "#" + h) yonlendir(); else location.hash = h; };
  const $ = s => app.querySelector(s);
  const bas = (s, f) => { const e = $(s); if (e) e.onclick = f; };
  const ust = (baslik, sag, geri) => {
    setTimeout(() => bas("#geri", () => git(geri)));
    return `<header class="top"><div class="wrap"><button id="geri" aria-label="Geri">${I.geri}</button><h2>${esc(baslik)}</h2><span>${sag}</span></div></header>`;
  };
  const sesYok = () => { const e = $("#sesnot"); if (e) e.textContent = "Bu cihazda Almanca ses bulunamadı. Telefon ayarlarından Almanca sesi (metin okuma) yükleyebilirsin."; };

  const manzara = `<svg class="scene" viewBox="0 0 860 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="430" cy="150" r="74" fill="#f7a823"/>
    <path d="M0 150Q140 95 300 140T620 130T860 140V200H0z" fill="#0a5560"/>
    <g fill="#083f49"><path d="M118 176V92h34v84zM112 92h46l-4-10h-38zM116 82l19-42 19 42z"/><path d="M198 176v-40h84v40zM206 136a34 34 0 0168 0z"/><path d="M190 176V84l4-20 4 20v92zM282 176V84l4-20 4 20v92z"/><path d="M50 176v-34l22-16 22 16v34z"/></g>
    <g fill="#083f49"><path d="M566 176v-52h12v52zm24 0v-52h12v52zm24 0v-52h12v52zm24 0v-52h12v52zm24 0v-52h12v52zM558 124v-14h124v14zM590 110v-10h60v10z"/><path d="M738 176l5-92h6l5 92zM744 74V22h4v52z"/><circle cx="746" cy="78" r="13"/><path d="M784 176v-40l24-24 24 24v40z"/></g>
    <g fill="#ffcf0d"><path d="M128 104h6v10h-6zM138 104h6v10h-6zM66 148h12v12H66zM800 142h14v14h-14z"/></g>
    <path d="M0 174h860v26H0z" fill="#062f37"/><path d="M10 187h840" stroke="#fff" stroke-width="3" stroke-dasharray="26 20"/>
  </svg>`;

  function anasayfa() {
    const t = kac(alle), z = zorlar().length;
    app.innerHTML = `<section class="hero"><div class="wrap"><div class="sign"><img src="inhaber.jpg" width="104" height="104" alt="Uygulamanın sahibi"><p class="owner">Uygulamanın sahibi</p><h1>Günlük Almanca</h1><p>Türkçesini oku, Almancasını söyle</p></div><div class="posts"><i></i><i></i></div></div>${manzara}</section>
      <div class="wrap"><section class="start"><div><p class="big">${t} / ${alle.length}</p><p class="soft">cümle ve kelime söyledin</p></div>
      <div class="btns"><button class="main" id="devam">${t ? "Devam et" : "Başla"}</button><button id="karisik">Karışık test</button>${z ? `<button id="tekrar">Tekrar et (${z})</button>` : ""}${PAYLAS ? `<button id="paylas">${I.paylas} Paylaş</button>` : ""}</div></section>
      <section class="mikbox"><button class="mik${acikMik ? " on" : ""}" id="mikac">${MIKYAZI()}</button><p id="miknot" aria-live="polite"></p></section>
      <input class="search" id="ara" type="search" placeholder="Cümle veya kelime ara" aria-label="Cümle veya kelime ara" autocomplete="off">
      <ul class="rows" id="liste"></ul>
      <footer class="soft"><p>İlerlemen yalnızca bu cihazda, bu tarayıcıda saklanır. Konuşma tanıma için internet gerekir; sesin yazıya çevrilmek üzere tarayıcının konuşma hizmetine gönderilebilir.</p><button id="sifirla">İlerlemeyi sıfırla</button></footer></div>`;
    const ciz = () => {
      const a = klein($("#ara").value.trim()), l = $("#liste");
      if (a.length < 2) {
        const satirlar = tur => KONULAR.filter(k => k.tur === tur).map(k => { const n = kac(k.liste); return `<li><button data-git="konu-${k.id}"><b>${esc(k.tr)}</b><small lang="de">${esc(k.de)}</small><span class="n">${n} / ${k.liste.length}</span><span class="bar"><i style="width:${n / k.liste.length * 100}%"></i></span></button></li>`; }).join("");
        l.innerHTML = `<li class="bas"><h2>Cümleler</h2></li>${satirlar(undefined)}<li class="bas"><h2>Kelimeler</h2></li>${satirlar("kelime")}`;
      } else {
        const b = alle.filter(s => s.ara.includes(a));
        l.innerHTML = b.slice(0, 60).map(satirHtml).join("") || `<li><p class="soft">Bu kelimeyle cümle bulunamadı.</p></li>`;
      }
    };
    $("#ara").oninput = ciz; ciz();
    $("#liste").onclick = tikla;
    bas("#devam", () => {
      const s = satz.get(v.son), sira = s ? alle.slice(alle.indexOf(s)).concat(alle) : alle;
      const n = sira.find(x => !v.tamam[x.id]) || alle[0];
      git("soyle-" + n.id);
    });
    bas("#karisik", () => git("test-karisik"));
    bas("#tekrar", () => git("tekrar"));
    bas("#mikac", e => mikDene(e.currentTarget, t => { const n = $("#miknot"); if (n) n.textContent = t; }));
    bas("#paylas", async e => {
      const b = e.currentTarget, url = location.href.split("#")[0];
      try {
        if (navigator.share) await navigator.share({ title: "Günlük Almanca", text: "1000 cümleyle Almanca konuşmayı öğren:", url });
        else { await navigator.clipboard.writeText(url); b.textContent = "Link kopyalandı"; }
      } catch (x) { if (x.name !== "AbortError") b.textContent = url; }
    });
    bas("#sifirla", e => {
      const b = e.currentTarget;
      if (!b.dataset.emin) { b.dataset.emin = 1; b.textContent = "Emin misin? Hepsini sil"; return; }
      v = bos(); kaydet(); anasayfa();
    });
  }
  const satirHtml = s => `<li><button ${acik(s) ? `data-git="soyle-${s.id}"` : "disabled"}><b>${esc(s.tr)}</b><small lang="de">${esc(s.de)}</small><span class="n${v.tamam[s.id] ? " ok" : ""}">${v.tamam[s.id] ? I.tik : acik(s) ? "" : I.kilit}</span></button></li>`;
  const tikla = e => { const b = e.target.closest("[data-git]"); if (b) git(b.dataset.git); };

  function konuSayfasi(k) {
    const t = v.test[k.id];
    app.innerHTML = ust(k.tr, `${kac(k.liste)} / ${k.liste.length}`, "") + `<div class="wrap"><div class="pair"><button class="main" id="konus">${I.mic} Konuşma alıştırması</button><button id="test">${I.ses} Anlama testi${t != null ? ` (en iyi: ${t} / 10)` : ""}</button></div><ul class="rows">${k.liste.map(satirHtml).join("")}</ul></div>`;
    $(".rows").onclick = tikla;
    bas("#konus", () => git("soyle-" + (siradaki(k) || k.liste[0]).id));
    bas("#test", () => git("test-" + k.id));
  }

  // Konuşma alıştırması
  // Kendi web sitesinde mi, yoksa claude.ai içinde mi çalışıyor?
  const PAYLAS = window === window.top && /^https?:$/.test(location.protocol);
  const KAPALI = PAYLAS
    ? "Mikrofon kapalı, seni duyamıyorum. Tarayıcı ayarlarından mikrofona izin ver. Linki WhatsApp veya Instagram içinden açtıysan iPhone'da Safari, Android'de Chrome ile aç."
    : "Mikrofon kapalı, seni duyamıyorum. Claude uygulamasında mikrofon çalışmaz: linki kopyala, iPhone'da Safari'ye, Android'de Chrome'a yapıştır. Orada mikrofona izin ver.";
  addEventListener("mikrofon-kapali", () => { const f = $("#fb"); if (f && Stimme.kapali() && !Stimme.aktiv()) f.innerHTML = `<p>${KAPALI}</p>`; });
  // Mikrofon düğmesi: açıkken her cümlede kendiliğinden dinler
  let acikMik = false;
  const MIKYAZI = () => acikMik ? `${I.tik} Mikrofon açık` : `${I.mic} Mikrofonu aç`;
  const HATA = {
    get izin() { return KAPALI; },
    yok: "Bu tarayıcıda konuşma tanıma yok. Bilgisayarda Chrome veya Edge, iPhone'da Safari, Android'de Chrome kullan.",
    engel: "Mikrofon bu site için engellenmiş, bu yüzden soru gelmiyor. Adres çubuğunun solundaki simgeye tıkla, Mikrofon için İzin ver'i seç ve sayfayı yenile. Yine olmazsa bilgisayarın gizlilik ayarlarında mikrofonu aç.",
    tekrar: "Mikrofonu açmak için düğmeye bir kez daha bas.", ag: "Konuşma hizmetine ulaşılamadı. İnternetini kontrol et.",
    mikrofon: "Mikrofon bulunamadı.", ses: "Seni duyamadım. Mikrofonu aç ve biraz daha yüksek sesle söyle."
  };
  // Bilgisayarda izin sorusunu doğrudan tarayıcıya sordur; telefonda konuşma tanıma kendisi sorar
  let izinTamam = false;
  function izinAl(sonra, hata) {
    const masa = PAYLAS && navigator.mediaDevices?.getUserMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!masa || izinTamam) return sonra();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      a => { a.getTracks().forEach(t => t.stop()); izinTamam = true; sonra(); },
      e => hata(e.name === "NotFoundError" ? "mikrofon" : "engel"));
  }
  function mikDene(b, not) { // ana sayfa: izin iste, çalışıyorsa açık bırak
    if (acikMik) { acikMik = false; not(""); b.innerHTML = MIKYAZI(); b.classList.remove("on"); return; }
    not("Mikrofon açılıyor… İzin sorulursa izin ver.");
    izinAl(() => Stimme.starte({
      offen: () => { Stimme.abbrechen(); acikMik = true; b.innerHTML = MIKYAZI(); b.classList.add("on"); not("Hazır! Şimdi Başla düğmesine bas ve konuş."); },
      zwischen: () => false, falsch: () => {}, gestoppt: c => not(HATA[c] || "")
    }), c => not(HATA[c]));
  }
  let surdur = false; // mikrofon açık kalarak sonraki cümleye geç
  // Sonraki cümle ancak bu cümle doğru söylenince açılır
  function soyle(liste, p, baslik, geri, ilerle, soylendi) {
    const s = liste[p];
    let denendi = 0;
    if (geri !== "") v.son = s.id;
    kaydet();
    app.innerHTML = ust(baslik, `${p + 1} / ${liste.length}`, geri) + `<div class="wrap">
      <section class="card"><p class="q">Bunu Almanca söyle:</p><p class="big">${esc(s.tr)}</p><hr>
      <p class="de" lang="de" id="de"></p><div class="btns"><button id="dinle">${I.ses} Dinle</button><button id="yavas">Yavaş dinle</button><button class="quiet" id="gizle"></button></div></section>
      <p class="soft" id="sesnot"></p>
      <section class="talk"><button class="mic" id="mic" aria-label="Mikrofonu aç">${I.mic}</button><p><button class="mik" id="mikac"></button></p><div class="fb" id="fb" aria-live="polite"><p class="soft">Mikrofonu bir kez aç ve cümleyi söyle. Doğru söyleyince kendiliğinden devam eder.</p></div></section>
      <div class="nav"><button id="once" ${p ? "" : "disabled"}>Önceki</button><button id="sonra" ${soylendi(s) ? "" : "disabled"}>${p + 1 < liste.length ? "Sonraki" : "Bitir"}</button></div></div>`;
    const fb = $("#fb"), mic = $("#mic");
    let gizli = v.gizle;
    const cizDe = () => { $("#de").textContent = gizli ? "• • •" : s.de; $("#gizle").textContent = gizli ? "Almancasını göster" : "Almancasını gizle"; };
    cizDe();
    bas("#gizle", () => { gizli = v.gizle = !gizli; kaydet(); cizDe(); });
    const oku = (h, m = s.de) => { // mikrofon açıksa dinledikten sonra kendiliğinden devam eder
      durum(false); if (acikMik && m === s.de) not("Önce dinle, sonra söyle.");
      Stimme.sprich(m, h, () => { sesYok(); if (acikMik && fb.isConnected) ac(); }, () => { if (acikMik && fb.isConnected && !Stimme.aktiv()) ac(); });
    };
    bas("#dinle", () => oku(.95));
    bas("#yavas", () => oku(.6));
    fb.onclick = e => { const b = e.target.closest("[data-w]"); if (b && !mic.disabled) oku(.7, b.dataset.w.replace(/[.,!?]/g, "")); };
    bas("#once", () => ilerle(p - 1));
    bas("#sonra", () => ilerle(p + 1));
    const durum = acik => { mic.classList.toggle("on", acik); mic.innerHTML = acik ? I.dur : I.mic; mic.setAttribute("aria-label", acik ? "Mikrofonu kapat" : "Mikrofonu aç"); mikYaz(); };
    const mikYaz = () => { const b = $("#mikac"); b.innerHTML = MIKYAZI(); b.classList.toggle("on", acikMik); };
    const not = t => { fb.innerHTML = `<p>${esc(t)}</p>`; };

    function sonuc(vorschlaege) {
      const r = Pruefen.pruefe(s.de, vorschlaege);
      const kelimeler = `<p class="words" lang="de">${r.teile.map(t => `<button class="g${t.note}" data-w="${esc(t.wort)}">${esc(t.wort)}</button>`).join(" ")}</p>`;
      const duyulan = `<p class="soft">Duyulan: <span lang="de">${esc(r.gehoert || "–")}</span></p>`;
      if (r.richtig) {
        v.tamam[s.id] = 1; if (!denendi) delete v.zor[s.id]; kaydet();
        gizli = false; cizDe();
        fb.innerHTML = `<span class="tick">${I.tik}</span><p class="big">${r.perfekt ? "Mükemmel!" : "Doğru!"}</p>${r.perfekt ? "" : kelimeler + duyulan}`;
        durum(false); mic.disabled = $("#mikac").disabled = true;
        const kart = $(".card"); // sayfa değiştiyse ilerleme
        setTimeout(() => { if (kart.isConnected) { surdur = Stimme.aktiv(); if (!surdur) acikMik = false; ilerle(p + 1, true, s); } }, r.perfekt ? 900 : 1800);
      } else {
        denendi++; v.zor[s.id] = 1; kaydet();
        // Almancası gizliyse ilk denemede cevabı ele verme
        const goster = !gizli || denendi > 1;
        fb.innerHTML = `<p class="big">${r.punkte >= 60 ? "Az kaldı, tekrar dene" : "Tekrar dene"}</p>${goster ? kelimeler : ""}${duyulan}<p class="soft">${goster ? "Altı çizili kelimeye dokun ve dinle, sonra tekrar söyle." : "Takıldıysan önce dinle."}</p>`;
      }
    }
    const cb = {
      zwischen: v => {
        if (Pruefen.pruefe(s.de, v).richtig) { sonuc(v); return true; }
        fb.innerHTML = `<p class="words" lang="de">${esc(v[0])}</p><p class="soft">Dinliyorum…</p>`;
        return false;
      },
      offen: () => { if (/açılıyor/.test(fb.textContent)) not("Dinliyorum… şimdi konuş."); },
      falsch: sonuc,
      gestoppt: c => {
        acikMik = false; durum(false); mic.disabled = $("#mikac").disabled = false;
        if (c) not(HATA[c]);
        else if (/açılıyor|Dinliyorum|Kontrol ediyorum/.test(fb.textContent)) not("Durduruldu. Devam etmek için düğmeye bas.");
      }
    };
    mic.onclick = () => {
      if (acikMik && !Stimme.aktiv()) return cb.gestoppt("");
      if (Stimme.aktiv()) { acikMik = false; mikYaz(); mic.disabled = true; not("Kontrol ediyorum…"); return Stimme.stopp(); }
      ac();
    };
    const ac = () => { acikMik = true; durum(true); not("Mikrofon açılıyor… İzin sorulursa izin ver."); izinAl(() => { if (acikMik && fb.isConnected) Stimme.starte(cb); }, c => cb.gestoppt(c)); };
    bas("#mikac", mic.onclick); mikYaz();
    if (Stimme.kapali()) not(KAPALI);
    if (surdur) { surdur = false; durum(true); not("Mikrofon açılıyor…"); Stimme.weiter(cb); }
    else if (acikMik) ac();
  }

  // Tekrar listesi: başlarken sabitlenir, doğru söylenen cümle sayacı kaydırmaz
  function tekrar() {
    const l = zorlar();
    if (!l.length) { app.innerHTML = ust("Tekrar", "", "") + `<div class="wrap res"><p class="big">0</p><p>Tekrar edilecek cümle yok.</p></div>`; return; }
    const tamam = new Set();
    const ac = (p, _, s) => { if (s) tamam.add(s.id); if (p >= l.length) surdur = false; if (!surdur) Stimme.abbrechen(); Stimme.stopSprechen(); if (p >= l.length) git(""); else { soyle(l, p, "Tekrar", "", ac, x => tamam.has(x.id)); scrollTo(0, 0); } };
    ac(0);
  }

  // Anlama testi: Almanca dinle, Türkçesini seç
  const karistir = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function test(k) {
    const havuz = k ? k.liste : alle, sorular = karistir(havuz).slice(0, 10), geri = k ? "konu-" + k.id : "";
    let p = 0, puan = 0;
    const soru = () => {
      const s = sorular[p];
      const sec = karistir([s, ...karistir(s.k.liste.filter(x => x !== s)).slice(0, 3)]);
      app.innerHTML = ust(k ? k.tr : "Karışık test", `${p + 1} / 10`, geri) + `<div class="wrap"><section class="card"><p class="q">Ne duyuyorsun? Türkçesini seç.</p>
        <p class="de" lang="de" id="de" hidden>${esc(s.de)}</p><div class="btns"><button id="dinle">${I.ses} Dinle</button><button id="yavas">Yavaş dinle</button><button class="quiet" id="goster">Yazıyı göster</button></div></section>
        <p class="soft" id="sesnot"></p><div class="opts">${sec.map((x, i) => `<button data-i="${i}">${esc(x.tr)}</button>`).join("")}</div><div class="nav"><button id="sonra" class="main" disabled>${p < 9 ? "Sonraki" : "Sonucu gör"}</button></div></div>`;
      const ac = () => { $("#de").hidden = false; $("#goster").hidden = true; };
      const oku = h => Stimme.sprich(s.de, h, () => { sesYok(); if ($("#de")) ac(); });
      bas("#dinle", () => oku(.95)); bas("#yavas", () => oku(.6)); bas("#goster", ac);
      $(".opts").onclick = e => {
        const b = e.target.closest("button"); if (!b || b.disabled) return;
        const dogru = sec[b.dataset.i] === s;
        app.querySelectorAll(".opts button").forEach(x => { x.disabled = true; if (sec[x.dataset.i] === s) { x.classList.add("right"); x.insertAdjacentHTML("afterbegin", I.tik + " "); } });
        if (dogru) puan++; else { b.classList.add("wrong"); v.zor[s.id] = 1; kaydet(); }
        ac(); $("#sonra").disabled = false; $("#sonra").focus({ preventScroll: true });
      };
      bas("#sonra", () => { p++; if (p < 10) { soru(); scrollTo(0, 0); } else bitti(); });
      if (p) oku(.95); // ilk soruda tarayıcı dokunuş bekleyebilir
    };
    const bitti = () => {
      Stimme.stopSprechen();
      if (k) { v.test[k.id] = Math.max(puan, v.test[k.id] || 0); kaydet(); }
      app.innerHTML = ust(k ? k.tr : "Karışık test", "", geri) + `<div class="wrap res"><p class="big">${puan} / 10</p><p>${puan === 10 ? "Hepsi doğru!" : puan >= 7 ? "Çok iyi!" : "Yanlış cümleler tekrar listene eklendi."}</p><div class="pair"><button class="main" id="yine">Yeni test</button><button id="don">Bitir</button></div></div>`;
      bas("#yine", () => test(k)); bas("#don", () => git(geri));
    };
    soru();
  }

  function yonlendir() {
    if (!surdur) Stimme.abbrechen(); Stimme.stopSprechen();
    const [ne, a, b] = location.hash.slice(1).split("-"), k = konu(a);
    if (ne === "konu" && k) konuSayfasi(k);
    else if (ne === "soyle" && k && k.liste[b] && !acik(k.liste[b])) {
      history.replaceState(null, "", "#soyle-" + siradaki(k).id); return yonlendir();
    }
    else if (ne === "soyle" && k && k.liste[b]) soyle(k.liste, +b, k.tr, "konu-" + k.id, (p, dogru) => {
      if (dogru && p < k.liste.length && v.tamam[k.liste[p].id] && siradaki(k)) p = siradaki(k).nr;
      if (p >= k.liste.length) { surdur = false; git("konu-" + k.id); } else { history.replaceState(null, "", "#soyle-" + k.id + "-" + p); yonlendir(); }
    }, s => v.tamam[s.id]);
    else if (ne === "tekrar") tekrar();
    else if (ne === "test") test(k);
    else anasayfa();
    scrollTo(0, 0);
  }
  addEventListener("hashchange", yonlendir);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { Stimme.stopSprechen(); Stimme.stopp(); } });
  yonlendir();
}
