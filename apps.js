/* =====================================================================
   ProCentralize — senarai app (dikongsi oleh /, /iklan dan /admin)
   Harga, pautan, nama & tunjuk/sorok boleh ditukar di /admin.
   Nilai di bawah hanya nilai asal sebelum admin simpan.
   ===================================================================== */
(function () {
  var FIREBASE = {
    apiKey: "AIzaSyDIncQ3Nt6v6_WbMCs42t81DZVg6f35Hwc",
    authDomain: "kukusanmy.firebaseapp.com",
    projectId: "kukusanmy",
    storageBucket: "kukusanmy.firebasestorage.app",
    messagingSenderId: "710803283811",
    appId: "1:710803283811:web:4ceb3dbabf376b7a39fd56"
  };
  var DOC_PATH = "procentralize/apps"; // Firestore (default) database

  var CATS = {
    edu:    { ms: "Pendidikan", en: "Education" },
    biz:    { ms: "Bisnes",     en: "Business"  },
    create: { ms: "Kreatif",    en: "Creative"  }
  };

  /* plan: "free" = Percuma | "monthly" = RM/bulan | "" = tiada label */
  var APPS = [
    { id: "promulticam", name: "ProMultiCam", ini: "MC", cat: "create", c1: "#4c1d95", c2: "#ec4899",
      url: "https://promulticam.web.app", plan: "", price: 0, show: true,
      ms: "Rakam dari banyak telefon serentak.", en: "Record from many phones at once." },
    { id: "prokuiz", name: "ProKuiz+", ini: "PK", cat: "edu", c1: "#ff8a00", c2: "#e52e71",
      url: "https://prokuiz.web.app", plan: "monthly", price: 5, show: true,
      ms: "Dunia belajar 3D, Prasekolah hingga Tahun 6.", en: "3D learning world, Preschool to Year 6." },
    { id: "prokuizschool", name: "ProKuiz School", ini: "PKS", cat: "edu", c1: "#1e3a8a", c2: "#3b82f6",
      url: "https://prokuizschool.web.app", plan: "", price: 0, show: true,
      ms: "Peperiksaan online & papan juara.", en: "Online exams & champion board." },
    { id: "prosewa", name: "ProSewa", ini: "PS", cat: "biz", c1: "#14532d", c2: "#22c55e",
      url: "https://prosewa.web.app", plan: "", price: 0, show: true,
      ms: "Urus rumah sewa, bayaran & resit.", en: "Manage rentals, payments & receipts." },
    { id: "proattendance", name: "ProAttendance", ini: "PA", cat: "biz", c1: "#27272a", c2: "#a16207",
      url: "https://proattendancemy.web.app", plan: "", price: 0, show: true,
      ms: "Kehadiran pekerja dengan GPS, selfie atau QR.", en: "Staff attendance by GPS, selfie or QR." },
    { id: "proscreenrecord", name: "ProScreenRecord", ini: "SR", cat: "create", c1: "#0f172a", c2: "#ef4444",
      url: "https://alemmaxx.github.io/ProScreenRecord/", plan: "", price: 0, show: true,
      ms: "Rakam skrin telefon dengan suara jelas.", en: "Record your phone screen with clear sound." }
  ];

  function priceLabel(a, lang) {
    if (a.plan === "free") return lang === "en" ? "Free" : "Percuma";
    if (a.plan === "monthly" && a.price > 0) return "RM" + a.price + (lang === "en" ? "/month" : "/bulan");
    return "";
  }

  /* Firestore REST → objek biasa */
  function val(v) {
    if (!v) return undefined;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("mapValue" in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = val(f[k]); return o; }
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
    return undefined;
  }

  function merge(remote) {
    if (!remote) return;
    APPS.forEach(function (a) {
      var r = remote[a.id]; if (!r) return;
      ["name", "url", "plan", "price", "show", "ms", "en"].forEach(function (k) {
        if (r[k] !== undefined && r[k] !== null && r[k] !== "" || k === "plan" && r[k] === "") a[k] = r[k];
      });
    });
  }

  /* Muat tetapan admin (tanpa login, baca sahaja) */
  async function load() {
    try {
      var url = "https://firestore.googleapis.com/v1/projects/" + FIREBASE.projectId +
        "/databases/(default)/documents/" + DOC_PATH + "?key=" + FIREBASE.apiKey;
      var res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return APPS;
      var json = await res.json();
      var apps = json.fields && json.fields.apps ? val(json.fields.apps) : null;
      merge(apps);
    } catch (e) { /* guna nilai asal */ }
    return APPS;
  }

  window.PC = { FIREBASE: FIREBASE, DOC_PATH: DOC_PATH, CATS: CATS, APPS: APPS, load: load, priceLabel: priceLabel, merge: merge };
})();
