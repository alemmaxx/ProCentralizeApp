/* ProCentralize — rekod halaman ini ke dalam Sejarah (butang 🕘 di laman utama).
   Guna: <script src="/history.js" data-name="Nama" data-icon="/path/logo.png" defer></script> */
(function () {
  try {
    var me = document.currentScript || document.querySelector('script[src*="history.js"]');
    var name = (me && me.getAttribute("data-name")) || document.title.replace(/\s*[—|-]\s*ProCentralize.*$/i, "").trim() || location.pathname;
    var icon = me && me.getAttribute("data-icon") ? new URL(me.getAttribute("data-icon"), location.href).href : "";
    var url = location.origin + location.pathname;
    var KEY = "pc_history", l = [];
    try { l = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) {}
    l = l.filter(function (h) { return h.url !== url; });
    l.unshift({ id: "page:" + location.pathname, kind: "page", url: url, name: name, icon: icon, t: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(l.slice(0, 50)));
  } catch (e) {}
})();
