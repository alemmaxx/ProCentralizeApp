/* =====================================================================
   ProCentralize — data app (dikongsi oleh / dan /iklan)
   Semua app diurus dari pop-up admin (tekan logo).
   DEFAULTS hanya dipakai sebelum admin simpan kali pertama.
   ===================================================================== */
(function () {
  var BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  var FIREBASE = {
    apiKey: "AIzaSyDIncQ3Nt6v6_WbMCs42t81DZVg6f35Hwc",
    authDomain: "kukusanmy.firebaseapp.com",
    projectId: "kukusanmy",
    storageBucket: "kukusanmy.firebasestorage.app",
    messagingSenderId: "710803283811",
    appId: "1:710803283811:web:4ceb3dbabf376b7a39fd56"
  };
  var DOC_PATH = "procentralize/apps";                       // Firestore (default)
  var ADMIN_EMAIL = "admin@procentralizeapp.web.app";        // akaun admin dalam Firebase Auth

  var CATS = {
    edu:    { ms: "Pendidikan", en: "Education" },
    biz:    { ms: "Bisnes",     en: "Business"  },
    create: { ms: "Kreatif",    en: "Creative"  },
    life:   { ms: "Gaya Hidup", en: "Lifestyle" },
    game:   { ms: "Game",       en: "Games"     }
  };

  var COLORS = [["#4c1d95","#ec4899"],["#ff8a00","#e52e71"],["#1e3a8a","#3b82f6"],["#14532d","#22c55e"],
                ["#27272a","#a16207"],["#0f172a","#ef4444"],["#0f766e","#14b8a6"],["#c2410c","#facc15"]];

  /* type: "web" = buka laman | "apk" = muat turun APK
     plan: "free" | "monthly" | "" (tiada label)               */
  var DEFAULTS = [
    { id: "promulticam", name: "ProMultiCam", cat: "create", type: "web", url: "https://promulticam.web.app",
      plan: "", price: 0, note: "", ms: "Rakam dari banyak telefon serentak.", en: "Record from many phones at once." },
    { id: "prokuiz", name: "ProKuiz+", cat: "edu", type: "web", url: "https://prokuiz.web.app",
      plan: "monthly", price: 5, note: "", ms: "Dunia belajar 3D, Prasekolah hingga Tahun 6.", en: "3D learning world, Preschool to Year 6." },
    { id: "prokuizschool", name: "ProKuiz School", cat: "edu", type: "web", url: "https://prokuizschool.web.app",
      plan: "", price: 0, note: "", ms: "Peperiksaan online & papan juara.", en: "Online exams & champion board." },
    { id: "prosewa", name: "ProSewa", cat: "biz", type: "web", url: "https://prosewa.web.app",
      plan: "", price: 0, note: "", ms: "Urus rumah sewa, bayaran & resit.", en: "Manage rentals, payments & receipts." },
    { id: "proattendance", name: "ProAttendance", cat: "biz", type: "web", url: "https://proattendancemy.web.app",
      plan: "", price: 0, note: "", ms: "Kehadiran pekerja dengan GPS, selfie atau QR.", en: "Staff attendance by GPS, selfie or QR." },
    { id: "proscreenrecord", name: "ProScreenRecord", cat: "create", type: "apk", url: "",
      plan: "", price: 0, note: "", ms: "Rakam skrin telefon dengan suara jelas.", en: "Record your phone screen with clear sound." }
  ];

  /* App baharu yang ditambah dari kod. Masuk sendiri ke senarai yang disimpan SEBELUM tarikh `since`.
     Selepas admin tekan Simpan, senarai admin yang dipakai (boleh ubah, sorok atau susun macam biasa). */
  var NEW = [
    { since: "2026-12-28T08:41:58Z", id: "promyday", name: "ProMyDay", cat: "life", type: "apk", url: "", apk: "https://procentralizeapp.web.app/apk/ProMyDay",
      ad: "https://procentralizeapp.web.app/iklan/promyday/", img: "https://procentralizeapp.web.app/iklan/promyday/logo.png",
      plan: "free", price: 0, note: "", ms: "Urusan keluarga, alarm, solat, stok rumah dan bil dalam satu app.", en: "Family tasks, alarms, prayers, home stock and bills in one app.", c1: "#0f5cb8", c2: "#3f9a78" }
  ];
  function withNew(list, updatedAt) {
    var t = Date.parse(updatedAt || "") || 0;
    return list.concat(NEW.filter(function (n) {
      return t < Date.parse(n.since) && !list.some(function (a) { return a.id === n.id || String(a.name).toLowerCase() === n.name.toLowerCase(); });
    }).map(function (n) { var o = Object.assign({}, n); delete o.since; return o; }));
  }

  var APPS = [];
  function setList(list) {
    APPS.length = 0;
    (list || DEFAULTS).forEach(function (a, i) {
      var c = COLORS[i % COLORS.length];
      APPS.push(Object.assign({ show: true, frame: false, ad: "", img: "", apk: "", apkName: "", apkLabel: "", apks: [], c1: c[0], c2: c[1] }, a, {
        ini: initials(a.name), c1: a.c1 || c[0], c2: a.c2 || c[1]
      }));
    });
    return APPS;
  }
  function initials(name) {
    var s = String(name || "?").replace(/^Pro/, "").replace(/[^A-Za-z0-9 ]/g, " ").trim();
    var w = s.split(/\s+/).filter(Boolean);
    var t = w.length > 1 ? w[0][0] + w[1][0] : (s.match(/[A-Z0-9]/g) || [s[0] || "?"]).slice(0, 2).join("");
    t = String(t).toUpperCase();
    return t.length < 2 ? ("P" + t) : t.slice(0, 3);
  }

  function priceLabel(a, lang) {
    if (a.plan === "free") return lang === "en" ? "Free" : "Percuma";
    if (a.plan === "monthly" && a.price > 0) return "RM" + a.price + (lang === "en" ? "/month" : "/bulan");
    if (a.plan === "lifetime" && a.price > 0) return "RM" + a.price + (lang === "en" ? " one-time" : " bayar sekali");
    return "";
  }
  /* Pautan yang dibuka bila kad ditekan */
  function link(a) { return a.type === "apk" ? (a.apk || "") : (a.url || ""); }

  /* Firestore REST → objek biasa */
  function val(v) {
    if (!v) return undefined;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("nullValue" in v) return null;
    if ("timestampValue" in v) return v.timestampValue;
    if ("mapValue" in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = val(f[k]); return o; }
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
    return undefined;
  }

  var LS = "pc_apps_v1";
  function cached() {
    try { var l = JSON.parse(localStorage.getItem(LS) || "null"); if (l && l.length) setList(l); } catch (e) {}
  }
  function remember(list) { try { localStorage.setItem(LS, JSON.stringify(list)); } catch (e) {} }

  async function load() {
    try {
      var url = "https://firestore.googleapis.com/v1/projects/" + FIREBASE.projectId +
        "/databases/(default)/documents/" + DOC_PATH + "?key=" + FIREBASE.apiKey;
      var res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        var json = await res.json();
        var list = json.fields && json.fields.list ? val(json.fields.list) : null;
        if (list && list.length) { list = withNew(list, val(json.fields.updatedAt)); remember(list); return setList(list); }
      }
    } catch (e) { /* guna DEFAULTS */ }
    return APPS;
  }

  /* Buka pop-up admin (dimuat hanya bila logo ditekan) */
  async function openAdmin(onSaved) {
    var m = await import(BASE + "admin.js?v=" + Date.now());
    m.open(onSaved);
  }


  /* ===== Panduan pasang APK (pop-up) ===== */
  var G = {
    ms: { t: "Cara pasang", note: "Untuk telefon Android sahaja.", dl: "Muat turun APK", close: "Tutup", ver: "Versi terkini", pick: "Pilih versi:",
      s: ["Tekan <b>Download anyway</b>", "Buka fail, tekan <b>Install</b>", "Jika keluar Play Protect, tekan <b>More details</b>",
          "Tekan <b>Install without scanning</b>", "Siap! Tekan <b>Open</b>"] },
    en: { t: "How to install", note: "For Android phones only.", dl: "Download APK", close: "Close", ver: "Latest version", pick: "Choose version:",
      s: ["Tap <b>Download anyway</b>", "Open the file, tap <b>Install</b>", "If Play Protect appears, tap <b>More details</b>",
          "Tap <b>Install without scanning</b>", "Done! Tap <b>Open</b>"] }
  };
  function apkGuide(url, name, opts) {
    var L = (document.documentElement.lang === "en") ? "en" : "ms", g = G[L];
    var box = document.getElementById("pcApkG");
    if (!box) {
      var css = document.createElement("style");
      css.textContent =
        "#pcApkG{position:fixed;inset:0;z-index:900;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.7);font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#eef4f0}" +
        "#pcApkG.show{display:flex}#pcApkG *{box-sizing:border-box}" +
        "#pcApkG .bx{width:min(460px,100%);max-height:92vh;display:flex;flex-direction:column;background:#0f1d17;border:1px solid rgba(212,175,55,.2);border-radius:22px 22px 0 0;overflow:hidden}" +
        "#pcApkG .hd{display:flex;align-items:center;gap:10px;padding:16px 18px;border-bottom:1px solid rgba(255,255,255,.07)}" +
        "#pcApkG .hd b{flex:1;font-size:17px}#pcApkG .x{width:34px;height:34px;border:0;border-radius:50%;background:#13241c;color:#9db3a7;font-size:16px;cursor:pointer}" +
        "#pcApkG .bd{overflow:auto;padding:14px 18px 6px}#pcApkG .nt{font-size:13px;color:#9db3a7;margin:0 0 14px}" +
        "#pcApkG .st{margin-bottom:18px}#pcApkG .st p{display:flex;gap:10px;align-items:center;margin:0 0 8px;font-size:15px}" +
        "#pcApkG .st i{flex:none;width:26px;height:26px;border-radius:50%;background:#d4af37;color:#1a1405;font-style:normal;font-weight:800;font-size:13px;display:grid;place-items:center}" +
        "#pcApkG .st img{display:block;width:100%;border-radius:14px;border:1px solid rgba(255,255,255,.08)}" +
        "#pcApkG .ft{padding:12px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid rgba(255,255,255,.07)}" +
        "#pcApkG .dl{display:block;text-align:center;padding:14px;border-radius:14px;font-weight:800;font-size:16px;text-decoration:none;background:linear-gradient(180deg,#f1d27a,#d4af37);color:#1a1405}" +
        "#pcApkG .op{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}#pcApkG .op button{flex:1 1 40%;padding:11px 10px;border-radius:12px;border:1px solid rgba(212,175,55,.35);background:#13241c;color:#eef4f0;font:800 14px inherit;font-family:inherit;cursor:pointer}" +
        "#pcApkG .op button.on{background:#d4af37;color:#1a1405;border-color:#d4af37}#pcApkG .ol{font-size:13px;color:#9db3a7;margin:0 0 8px;font-weight:700}" +
        "@media(min-width:600px){#pcApkG{align-items:center}#pcApkG .bx{border-radius:22px}}";
      document.head.appendChild(css);
      box = document.createElement("div"); box.id = "pcApkG";
      document.body.appendChild(box);
      box.addEventListener("click", function (e) { if (e.target === box || e.target.closest("[data-x]")) { box.classList.remove("show"); document.body.style.overflow = ""; } });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") { box.classList.remove("show"); document.body.style.overflow = ""; } });
    }
    var esc = function (s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
    box.innerHTML =
      '<div class="bx"><div class="hd"><b>' + g.t + " " + esc(name) + '</b><button class="x" data-x aria-label="' + g.close + '">✕</button></div>' +
      '<div class="bd"><p class="nt">' + g.note + ' <span id="pcVer"></span></p>' +
      g.s.map(function (t, i) { return '<div class="st"><p><i>' + (i + 1) + "</i><span>" + t + '</span></p><img src="' + BASE + "img/apk-" + (i + 1) + '.jpg" alt="" loading="lazy"></div>'; }).join("") +
      '</div><div class="ft">' +
      (opts && opts.length > 1 ? '<p class="ol">' + g.pick + '</p><div class="op">' + opts.map(function (o, i) { return '<button type="button" data-o="' + i + '"' + (i === 0 ? ' class="on"' : "") + ">" + esc(o.label || ("APK " + (i + 1))) + "</button>"; }).join("") + "</div>" : "") +
      '<a class="dl" href="' + esc(url) + '" download>⬇ ' + g.dl + "</a></div></div>";
    box.classList.add("show"); document.body.style.overflow = "hidden";
    var cur = 0;
    function pick(u, i) {
      cur = i;
      var dl = box.querySelector(".dl"); dl.href = u; dl.textContent = "⬇ " + g.dl;
      var v = box.querySelector("#pcVer"); v.textContent = "";
      resolveApk(u).then(function (r) {
        if (!r || cur !== i) return;
        dl.href = r.url; dl.textContent = "⬇ " + g.dl + " " + r.tag;
        v.textContent = "· " + g.ver + ": " + r.tag;
      });
    }
    box.querySelectorAll("[data-o]").forEach(function (b) {
      b.onclick = function () {
        var i = +b.getAttribute("data-o");
        box.querySelectorAll("[data-o]").forEach(function (x) { x.classList.toggle("on", x === b); });
        pick(opts[i].url, i);
      };
    });
    pick(url, 0);
  }
  /* Senarai pilihan APK sesuatu app: utama + tambahan (maks 4) */
  function apkOpts(a) {
    if (!a || a.type !== "apk") return [];
    var l = [{ label: a.apkLabel || "", url: a.apk || "" }].concat(Array.isArray(a.apks) ? a.apks : []);
    return l.filter(function (o) { return o && /^https?:\/\//.test(o.url || ""); }).slice(0, 4);
  }

  /* Versi APK terkini: disemak terus dari GitHub bila app ditekan (sentiasa terkini).
     Pautan muat turun tetap melalui domain sendiri: /apk/NamaApp/versi/fail.apk */
  var OWNER = "alemmaxx", apkMap = null, apkCache = {};
  function siteRoot(url) { return String(url).replace(/\/apk\/.*$/, "/apk/"); }
  function fromMap(app) {
    if (!apkMap) apkMap = fetch(BASE + "apk-map.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return apkMap.then(function (map) {
      var k = Object.keys(map).find(function (n) { return n.toLowerCase() === app.toLowerCase(); });
      return k ? { app: k, tag: map[k].tag, file: map[k].file } : null;
    });
  }
  function resolveApk(url) {
    var m = String(url).match(/\/apk\/([\w.-]+)\/?$/);
    if (!m) return Promise.resolve(null);
    var app = m[1], root = siteRoot(url);
    if (!apkCache[app]) apkCache[app] = fetch("https://api.github.com/repos/" + OWNER + "/" + app + "/releases/latest", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var apks = j && j.assets ? j.assets.filter(function (a) { return /\.apk$/i.test(a.name); }) : [];
        var best = apks.find(function (a) { return /v?\d+\.\d+/.test(a.name); }) || apks[0];
        return best ? { app: app, tag: j.tag_name, file: best.name } : fromMap(app);
      })
      .catch(function () { return fromMap(app); })
      .then(function (v) {
        if (!v) return null;
        return { url: root + encodeURIComponent(v.app) + "/" + encodeURIComponent(v.tag) + "/" + encodeURIComponent(v.file), tag: v.tag };
      });
    return apkCache[app];
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-apk]");
    if (!a || !a.getAttribute("href")) return;
    e.preventDefault();
    var id = a.getAttribute("data-apkid"), app = id && APPS.find(function (x) { return x.id === id; });
    apkGuide(a.href, a.getAttribute("data-apk"), apkOpts(app));
  });

  /* ===== Statistik klik (1 kiraan / telefon / app / jenis / hari) =====
     Disimpan di Firestore pcStats/<appId>: open, ad, days.<YYYYMMDD>.o / .a */
  function dayKey(d) { d = d || new Date(); return "" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); }
  function track(appId, kind) {               // kind: "o" (buka/muat turun) | "a" (iklan)
    try {
      if (!appId) return;
      var day = dayKey(), k = "pc_seen_" + appId + "_" + kind + "_" + day;
      if (localStorage.getItem(k)) return;
      localStorage.setItem(k, "1");
      var docPath = "projects/" + FIREBASE.projectId + "/databases/(default)/documents/pcStats/" + appId;
      var one = { integerValue: "1" };
      fetch("https://firestore.googleapis.com/v1/projects/" + FIREBASE.projectId + "/databases/(default)/documents:commit?key=" + FIREBASE.apiKey, {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ writes: [{ transform: { document: docPath, fieldTransforms: [
          { fieldPath: kind === "a" ? "ad" : "open", increment: one },
          { fieldPath: "days.`" + day + "`." + kind, increment: one }
        ] } }] })
      }).catch(function () {});
    } catch (e) {}
  }
  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-track]");
    if (el) track(el.getAttribute("data-track"), el.getAttribute("data-kind") || "o");
  }, true);

  setList(null);
  cached();
  window.PC = { FIREBASE: FIREBASE, DOC_PATH: DOC_PATH, ADMIN_EMAIL: ADMIN_EMAIL, CATS: CATS, COLORS: COLORS,
    DEFAULTS: DEFAULTS, APPS: APPS, load: load, setList: setList, withNew: withNew, priceLabel: priceLabel, link: link,
    initials: initials, openAdmin: openAdmin, remember: remember, apkGuide: apkGuide, apkOpts: apkOpts, track: track, dayKey: dayKey };
})();
