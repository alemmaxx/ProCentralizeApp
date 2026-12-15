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

  var APPS = [];
  function setList(list) {
    APPS.length = 0;
    (list || DEFAULTS).forEach(function (a, i) {
      var c = COLORS[i % COLORS.length];
      APPS.push(Object.assign({ show: true, img: "", apk: "", apkName: "", c1: c[0], c2: c[1] }, a, {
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
        if (list && list.length) { remember(list); return setList(list); }
      }
    } catch (e) { /* guna DEFAULTS */ }
    return APPS;
  }

  /* Buka pop-up admin (dimuat hanya bila logo ditekan) */
  async function openAdmin(onSaved) {
    var m = await import(BASE + "admin.js?v=" + Date.now());
    m.open(onSaved);
  }

  setList(null);
  cached();
  window.PC = { FIREBASE: FIREBASE, DOC_PATH: DOC_PATH, ADMIN_EMAIL: ADMIN_EMAIL, CATS: CATS, COLORS: COLORS,
    DEFAULTS: DEFAULTS, APPS: APPS, load: load, setList: setList, priceLabel: priceLabel, link: link,
    initials: initials, openAdmin: openAdmin, remember: remember };
})();
