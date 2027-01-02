/* =====================================================================
   ProCentralize — pop-up admin
   Tekan logo → kata laluan → urus app (nama, gambar, harga, pautan / APK)
   Kata laluan TIDAK disimpan dalam kod: ia kata laluan akaun
   PC.ADMIN_EMAIL dalam Firebase Authentication (projek kukusanmy).
   ===================================================================== */
const V = "10.13.0";
const [{ initializeApp }, A, F, S] = await Promise.all([
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-storage.js`)
]);

const fbApp = initializeApp(PC.FIREBASE, "pc-admin");
const auth = A.getAuth(fbApp);
const db = F.getFirestore(fbApp);
const st = S.getStorage(fbApp);
const ref = F.doc(db, ...PC.DOC_PATH.split("/"));

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mb = n => n ? (n / 1048576).toFixed(1) + " MB" : "";
let root, list = [], editIdx = -1, dirty = false, onSavedCb = null, busy = 0;
/* Fail di Storage dinamakan unik (ada masa), jadi selamat disimpan lama dalam cache pelayar */
const LONG = "public, max-age=31536000, immutable";

/* Betulkan fail lama yang tiada cache (sekali sahaja, senyap) */
async function fixOldCache(items) {
  const urls = [];
  items.forEach(a => { if (a.img) urls.push(a.img); if (a.apk) urls.push(a.apk); });
  for (const u of urls) {
    if (!/firebasestorage\.googleapis\.com/.test(u)) continue;
    try {
      const r = S.ref(st, u);
      const m = await S.getMetadata(r);
      if (m.cacheControl !== LONG) await S.updateMetadata(r, { cacheControl: LONG });
    } catch (e) { /* abaikan */ }
  }
}

/* ---------- CSS + kerangka ---------- */
function mount() {
  if (root) return;
  const css = document.createElement("style");
  css.textContent = `
#pcA{position:fixed;inset:0;z-index:999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.65);backdrop-filter:blur(4px);font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#eef4f0;line-height:1.45}
#pcA.show{display:flex}
#pcA *{box-sizing:border-box}
#pcA h2{font-family:inherit;font-weight:800;text-align:left;letter-spacing:0;line-height:1.2;color:#eef4f0;margin:0}
#pcA button,#pcA input,#pcA select,#pcA textarea{font:inherit;color:inherit}
#pcA .box{background:#0f1d17;border:1px solid rgba(212,175,55,.2);border-radius:22px;width:min(560px,100%);max-height:min(92vh,900px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 60px rgba(0,0,0,.5)}
#pcA .pw-box{width:min(340px,100%);padding:26px}
#pcA .hd{display:flex;align-items:center;gap:10px;padding:16px 18px;border-bottom:1px solid rgba(255,255,255,.07)}
#pcA .hd h2{flex:1;font-size:18px;margin:0}
#pcA .x{width:34px;height:34px;border-radius:50%;border:0;background:#13241c;color:#9db3a7;cursor:pointer;font-size:16px}
#pcA .bd{padding:16px 18px;overflow:auto;flex:1}
#pcA .ft{display:flex;align-items:center;gap:10px;padding:12px 18px;border-top:1px solid rgba(255,255,255,.07)}
#pcA .msg{flex:1;font-size:13px;color:#9db3a7}#pcA .msg.ok{color:#6fe0a3}#pcA .msg.bad{color:#fca5a5}
#pcA .btn{border:0;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}
#pcA .gold{background:linear-gradient(180deg,#f1d27a,#d4af37);color:#1a1405}
#pcA .line{background:none;border:1px solid rgba(212,175,55,.25)}
#pcA .red{background:none;border:1px solid rgba(239,68,68,.45);color:#fca5a5}
#pcA .sm{padding:7px 11px;font-size:13px;border-radius:10px}
#pcA .btn:disabled{opacity:.5;cursor:default}
#pcA .in{width:100%;background:#0b1410;border:1px solid rgba(255,255,255,.1);border-radius:11px;padding:10px 12px;outline:0}
#pcA .in:focus{border-color:#d4af37}
#pcA textarea.in{resize:vertical;min-height:60px}
#pcA .f{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
#pcA .f>label{font-size:12.5px;font-weight:700;color:#9db3a7}
#pcA .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#pcA .seg{display:flex;gap:6px;flex-wrap:wrap}
#pcA .seg button{border:1px solid rgba(255,255,255,.1);background:#0b1410;border-radius:10px;padding:8px 12px;font-size:13.5px;font-weight:700;color:#9db3a7;cursor:pointer}
#pcA .seg button.on{background:#d4af37;border-color:#d4af37;color:#1a1405}
#pcA .err{color:#fca5a5;font-size:13px;min-height:18px;margin-top:8px}
#pcA .item{display:flex;align-items:center;gap:12px;background:#13241c;border:1px solid rgba(255,255,255,.07);border-radius:16px;padding:10px 12px;margin-bottom:10px}
#pcA .item.off>.t,#pcA .item.off>.ord,#pcA .item.off>img,#pcA .item.off>.th{opacity:.45}
#pcA .vis{flex:none;border:1px solid rgba(255,255,255,.18);background:#1d2b24;color:#9db3a7;border-radius:10px;padding:6px 8px;font-weight:800;font-size:12px;font-family:inherit;cursor:pointer;white-space:nowrap}
#pcA .vis.on{background:rgba(212,175,55,.15);border-color:rgba(212,175,55,.6);color:#f3d77a}
#pcA .th{flex:none;width:48px;height:48px;border-radius:13px;display:grid;place-items:center;font-weight:800;font-size:15px;color:#fff;background-size:cover;background-position:center}
#pcA .item .t{flex:1;min-width:0}
#pcA .item b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pcA .item{flex-wrap:wrap}
#pcA .stat{flex-basis:100%;padding-left:40px;display:flex;align-items:center;gap:6px;margin-top:-2px;font-size:11.5px;color:#9db3a7;white-space:nowrap;overflow:hidden}
#pcA .stat:empty{display:none}
#pcA .stat span.n{display:inline-flex;align-items:center;gap:3px;background:#0b1410;border-radius:7px;padding:2px 6px}
#pcA .stat span.n em{font-style:normal;font-weight:800;color:#f1d27a}
#pcA .bars{display:inline-flex;align-items:flex-end;gap:2px;height:14px;margin-left:2px}
#pcA .bars i{display:block;width:4px;background:#2fa86a;border-radius:2px 2px 0 0}
#pcA .item small{color:#9db3a7;font-size:12px}
#pcA .tag{display:inline-block;font-size:11px;font-weight:800;padding:2px 8px;border-radius:99px;background:#d4af37;color:#1a1405;margin-right:4px}
#pcA .tag.g{background:rgba(47,168,106,.2);color:#6fe0a3}#pcA .tag.b{background:rgba(96,140,255,.18);color:#a9bfff}
#pcA .ord{display:flex;flex-direction:column;gap:2px}
#pcA .ord button{border:0;background:#0b1410;border-radius:7px;width:28px;height:22px;cursor:pointer;color:#9db3a7;font-size:11px}
#pcA .img{display:flex;align-items:center;gap:12px}
#pcA .img .th{width:72px;height:72px;border-radius:16px}
#pcA .file{display:flex;align-items:center;gap:10px;background:#0b1410;border:1px dashed rgba(212,175,55,.3);border-radius:12px;padding:10px 12px;font-size:13.5px}
#pcA .file span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#9db3a7}
#pcA .bar{height:4px;border-radius:9px;background:#0b1410;overflow:hidden;margin-top:6px;display:none}
#pcA .bar i{display:block;height:100%;width:0;background:#2fa86a;transition:width .2s}
#pcA .sw{position:relative;display:inline-block;width:46px;height:26px;flex:none}
#pcA .sw input{opacity:0;width:0;height:0}
#pcA .sw span{position:absolute;inset:0;border-radius:99px;background:#33443b;cursor:pointer;transition:.2s}
#pcA .sw span:before{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:.2s}
#pcA .sw input:checked+span{background:#2fa86a}
#pcA .sw input:checked+span:before{transform:translateX(20px)}
#pcA .hide{display:none!important}
@media(max-width:520px){#pcA{align-items:flex-end}#pcA .box{border-radius:22px 22px 0 0;max-height:94vh}#pcA .pw-box{border-radius:22px;margin-bottom:30vh}}
`;
  document.head.appendChild(css);
  root = document.createElement("div");
  root.id = "pcA";
  document.body.appendChild(root);
  root.addEventListener("click", e => { if (e.target === root) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("show")) close(); });
}

function close() {
  if (dirty && !confirm("Ada perubahan belum disimpan. Tutup juga?")) return;
  dirty = false; root.classList.remove("show"); document.body.style.overflow = "";
}

/* ---------- Kata laluan ---------- */
function showLogin() {
  root.innerHTML = `
    <form class="box pw-box" id="pcLogin" autocomplete="off">
      <div style="display:flex;align-items:center;margin-bottom:14px"><h2 style="flex:1;margin:0;font-size:18px">Admin</h2><button type="button" class="x" data-close>✕</button></div>
      <input type="email" value="${esc(PC.ADMIN_EMAIL)}" autocomplete="username" hidden>
      <input class="in" id="pcPw" type="password" placeholder="Kata laluan" autocomplete="current-password" required autofocus>
      <button class="btn gold" style="width:100%;margin-top:12px" id="pcGo">Masuk</button>
      <div class="err" id="pcErr"></div>
    </form>`;
  root.querySelector("[data-close]").onclick = close;
  setTimeout(() => root.querySelector("#pcPw").focus(), 50);
  root.querySelector("#pcLogin").onsubmit = async e => {
    e.preventDefault();
    const go = root.querySelector("#pcGo"), err = root.querySelector("#pcErr");
    go.disabled = true; err.textContent = "";
    try { await A.signInWithEmailAndPassword(auth, PC.ADMIN_EMAIL, root.querySelector("#pcPw").value); await showPanel(); }
    catch (er) {
      const c = er.code || "";
      err.textContent = c.includes("too-many") ? "Terlalu banyak cubaan. Cuba sebentar lagi."
        : c.includes("network") ? "Tiada internet."
        : "Kata laluan salah.";
      go.disabled = false;
    }
  };
}

/* ---------- Panel ---------- */
async function showPanel() {
  root.innerHTML = `<div class="box"><div class="hd"><h2>Urus App</h2><button class="x" data-close>✕</button></div><div class="bd"><p style="color:#9db3a7">Memuat…</p></div></div>`;
  root.querySelector("[data-close]").onclick = close;
  try {
    const snap = await F.getDoc(ref);
    const l = snap.exists() ? snap.data().list : null;
    const u = snap.exists() && snap.data().updatedAt;
    PC.setList(l && l.length ? PC.withNew(l, u && u.toDate ? u.toDate().toISOString() : "") : null);
  } catch (e) { /* guna data semasa */ }
  list = PC.APPS.map(a => ({ ...a }));
  dirty = false;
  renderList();
  fixOldCache(list);
}

function thumb(a, cls = "th") {
  return a.img
    ? `<span class="${cls}" style="background:#0b1410 url('${esc(a.img)}') center/contain no-repeat"></span>`
    : `<span class="${cls}" style="background:linear-gradient(135deg,${a.c1},${a.c2})">${esc(PC.initials(a.name))}</span>`;
}
function tags(a) {
  const p = PC.priceLabel(a, "ms");
  return (p ? `<span class="tag ${a.plan === "free" ? "g" : ""}">${esc(p)}</span>` : "") +
    (a.type === "apk" ? `<span class="tag b">APK</span>` : "");
}

function renderList(msg = "", cls = "") {
  editIdx = -1;
  root.innerHTML = `
  <div class="box">
    <div class="hd"><h2>Urus App</h2><a class="btn gold sm" href="${new URL("support/", document.querySelector('script[src*="apps.js"]') ? document.querySelector('script[src*="apps.js"]').src : location.href).href}">💬 Chat</a><button class="btn line sm" id="pcOut">Log keluar</button><button class="x" data-close>✕</button></div>
    <div class="bd">
      ${list.map((a, i) => `
        <div class="item ${a.show === false ? "off" : ""}" data-i="${i}">
          <div class="ord"><button data-up title="Naik">▲</button><button data-down title="Turun">▼</button></div>
          ${thumb(a)}
          <div class="t"><b>${esc(a.name)}</b><small>${tags(a) || "Tiada harga"}</small></div>
          <button type="button" class="vis ${a.show === false ? "" : "on"}" data-show>${a.show === false ? "🚫 Sorok" : "👁 Tunjuk"}</button>
          <button class="btn line sm" data-edit>Ubah</button>
          <div class="stat" data-stat="${esc(a.id)}"></div>
        </div>`).join("") || `<p style="color:#9db3a7">Tiada app.</p>`}
      <button class="btn line" style="width:100%;margin-top:4px" id="pcAdd">+ Tambah App</button>
    </div>
    <div class="ft"><span class="msg ${cls}" id="pcMsg">${msg || (dirty ? "Ada perubahan" : "Tiada perubahan")}</span><button class="btn gold" id="pcSave">Simpan</button></div>
  </div>`;
  root.querySelector("[data-close]").onclick = close;
  root.querySelector("#pcOut").onclick = async () => { if (dirty && !confirm("Buang perubahan?")) return; dirty = false; await A.signOut(auth); showLogin(); };
  root.querySelector("#pcAdd").onclick = () => {
    const c = PC.COLORS[list.length % PC.COLORS.length];
    list.push({ id: "app" + Date.now().toString(36), name: "", cat: "biz", type: "web", url: "", apk: "", apkName: "", img: "",
      plan: "", price: 0, note: "", ms: "", en: "", show: true, c1: c[0], c2: c[1] });
    renderEdit(list.length - 1, true);
  };
  root.querySelector("#pcSave").onclick = save;
  loadStats();
  root.querySelectorAll(".item").forEach(el => {
    const i = +el.dataset.i;
    el.querySelector("[data-edit]").onclick = () => renderEdit(i);
    el.querySelector("[data-show]").onclick = e => {
      const on = list[i].show === false; list[i].show = on;
      const b = e.currentTarget; b.classList.toggle("on", on); b.textContent = on ? "👁 Tunjuk" : "🚫 Sorok";
      el.classList.toggle("off", !on); mark();
    };
    el.querySelector("[data-up]").onclick = () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; dirty = true; renderList(); } };
    el.querySelector("[data-down]").onclick = () => { if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; dirty = true; renderList(); } };
  });
}
/* Statistik: orang (telefon) unik sehari yang tekan app / iklan */
async function loadStats() {
  const today = PC.dayKey();
  const last7 = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return PC.dayKey(d); });
  for (const el of root.querySelectorAll("[data-stat]")) {
    try {
      const snap = await F.getDoc(F.doc(db, "pcStats", el.dataset.stat));
      const d = snap.exists() ? snap.data() : {};
      const days = d.days || {};
      const t = days[today] || {};
      const vals = last7.map(k => (days[k] && days[k].o) || 0), max = Math.max(1, ...vals);
      el.innerHTML = `<span class="n" title="Jumlah orang">👆<em>${d.open || 0}</em></span>` +
        `<span class="n" title="Hari ini">Hari ini<em>${t.o || 0}</em></span>` +
        `<span class="n" title="Klik iklan">▶<em>${d.ad || 0}</em></span>` +
        `<span class="bars" title="7 hari">${vals.map(v => `<i style="height:${Math.max(2, Math.round(v / max * 14))}px;opacity:${v ? 1 : .25}"></i>`).join("")}</span>`;
    } catch (e) {
      el.innerHTML = e && e.code === "permission-denied"
        ? `📊 <span style="color:#fca5a5">Tiada akses — tambah rules pcStats</span>`
        : `📊 <span style="color:#fca5a5">${esc((e && (e.code || e.message)) || "ralat")}</span>`;
    }
  }
}
function mark() { dirty = true; const m = root.querySelector("#pcMsg"); if (m) { m.textContent = "Ada perubahan"; m.className = "msg"; } }

/* ---------- Borang app ---------- */
function renderEdit(i, isNew = false) {
  editIdx = i;
  const a = list[i];
  const catOpts = Object.keys(PC.CATS).map(k => `<option value="${k}" ${a.cat === k ? "selected" : ""}>${PC.CATS[k].ms}</option>`).join("");
  root.innerHTML = `
  <div class="box">
    <div class="hd"><h2>${isNew ? "Tambah App" : "Ubah App"}</h2><button class="x" data-close>✕</button></div>
    <div class="bd" id="pcForm">
      <div class="f"><label>Gambar</label>
        <div class="img"><span id="pcThumb">${thumb(a)}</span>
          <div style="flex:1"><button class="btn line sm" data-pick="img">Pilih gambar</button>
          ${a.img ? `<button class="btn red sm" data-rmimg>Buang</button>` : ""}
          <div class="bar" id="barImg"><i></i></div></div></div>
        <input type="file" id="fImg" accept="image/*" hidden>
      </div>
      <div class="f"><label>Nama</label><input class="in" data-k="name" value="${esc(a.name)}" placeholder="cth ProSewa" maxlength="40"></div>
      <div class="f"><label>Kategori</label><select class="in" data-k="cat">${catOpts}</select></div>
      <div class="f"><label>Penerangan (BM)</label><textarea class="in" data-k="ms" maxlength="90" placeholder="Ringkas, satu ayat">${esc(a.ms)}</textarea></div>
      <div class="f"><label>Penerangan (EN)</label><textarea class="in" data-k="en" maxlength="90" placeholder="Short, one line">${esc(a.en)}</textarea></div>
      <div class="f"><label>Harga</label>
        <div class="seg" data-seg="plan">
          <button data-v="free" class="${a.plan === "free" ? "on" : ""}">Percuma</button>
          <button data-v="monthly" class="${a.plan === "monthly" ? "on" : ""}">Sebulan</button>
          <button data-v="lifetime" class="${a.plan === "lifetime" ? "on" : ""}">Bayar sekali</button>
          <button data-v="" class="${!a.plan ? "on" : ""}">Tiada</button>
        </div></div>
      <div class="row2 ${a.plan === "monthly" || a.plan === "lifetime" ? "" : "hide"}" id="pcRm">
        <div class="f"><label id="pcRmL">${a.plan === "lifetime" ? "RM (bayar sekali)" : "RM / bulan"}</label><input class="in" type="number" min="0" step="0.5" inputmode="decimal" data-k="price" value="${a.price || ""}"></div>
      </div>
      <div class="f"><label>Nota harga</label><input class="in" data-k="note" value="${esc(a.note)}" maxlength="40" placeholder="cth 7 hari percuma"></div>
      <div class="f"><label>Jenis</label>
        <div class="seg" data-seg="type">
          <button data-v="web" class="${a.type !== "apk" ? "on" : ""}">Laman web</button>
          <button data-v="apk" class="${a.type === "apk" ? "on" : ""}">APK</button>
        </div></div>
      <div class="f ${a.type === "apk" ? "hide" : ""}" id="pcUrl"><label>Pautan</label><input class="in" type="url" data-k="url" value="${esc(a.url)}" placeholder="https://"></div>
      <div class="f ${a.type === "apk" ? "hide" : ""}" id="pcOpen"><label>Buka</label>
        <div class="seg" data-seg="frame">
          <button data-v="" class="${a.frame !== true ? "on" : ""}">Skrin penuh</button>
          <button data-v="1" class="${a.frame === true ? "on" : ""}">Dalam app</button>
        </div></div>
      <div class="f ${a.type === "apk" ? "" : "hide"}" id="pcApk"><label>Pautan APK</label>
        <input class="in" type="url" id="apkUrl" value="${esc(a.apk)}" placeholder="https://procentralizeapp.web.app/apk/NamaApp">
        <div id="pcApkX" style="margin-top:10px">${apkRows(a)}</div>
      </div>
      <div class="f"><label>Pautan iklan (pilihan)</label><input class="in" type="url" data-k="ad" value="${esc(a.ad)}" placeholder="https://"></div>
      <button class="btn red" style="width:100%" data-del>Padam app ini</button>
    </div>
    <div class="ft"><span class="msg" id="pcMsg"></span><button class="btn gold" id="pcDone">Siap</button></div>
  </div>`;

  const q = s => root.querySelector(s);
  q("[data-close]").onclick = close;
  q("#pcForm").addEventListener("input", e => {
    const el = e.target.closest("[data-k]"); if (!el) return;
    const k = el.dataset.k;
    a[k] = k === "price" ? Math.max(0, parseFloat(el.value) || 0) : el.value;
    if (k === "name" && !a.img) q("#pcThumb").innerHTML = thumb(a);
    dirty = true;
  });
  root.querySelectorAll("[data-seg]").forEach(seg => seg.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    a[seg.dataset.seg] = seg.dataset.seg === "frame" ? b.dataset.v === "1" : b.dataset.v;
    seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    q("#pcRm").classList.toggle("hide", a.plan !== "monthly" && a.plan !== "lifetime");
    q("#pcRmL").textContent = a.plan === "lifetime" ? "RM (bayar sekali)" : "RM / bulan";
    q("#pcUrl").classList.toggle("hide", a.type === "apk");
    q("#pcOpen").classList.toggle("hide", a.type === "apk");
    q("#pcApk").classList.toggle("hide", a.type !== "apk");
    dirty = true;
  });
  q("#apkUrl").oninput = e => { a.apk = e.target.value.trim(); a.apkName = ""; a.apkSize = 0; dirty = true; };
  const apkX = q("#pcApkX");
  apkX.addEventListener("input", e => {
    const el = e.target; if (el.id === "apkLbl") { a.apkLabel = el.value; dirty = true; return; }
    const r = el.closest("[data-r]"); if (!r) return;
    a.apks = Array.isArray(a.apks) ? a.apks : [];
    const o = a.apks[+r.dataset.r]; if (!o) return;
    o[el.dataset.f] = el.value.trim(); dirty = true;
  });
  apkX.addEventListener("click", e => {
    a.apks = Array.isArray(a.apks) ? a.apks : [];
    if (e.target.closest("[data-addapk]")) { if (a.apks.length < 3) a.apks.push({ label: "", url: "" }); }
    else { const d = e.target.closest("[data-delapk]"); if (!d) return; a.apks.splice(+d.dataset.delapk, 1); }
    dirty = true; apkX.innerHTML = apkRows(a);
  });
  root.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => q("#fImg").click());
  const rm = q("[data-rmimg]"); if (rm) rm.onclick = () => { a.img = ""; dirty = true; renderEdit(i, isNew); };
  q("#fImg").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const blob = await shrink(f, 512);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      a.img = await upload(`procentralize/img/${a.id}-${Date.now()}.${ext}`, blob, { contentType: blob.type, cacheControl: LONG }, "#barImg");
      dirty = true; renderEdit(i, isNew);
    } catch (er) { say("Gagal muat naik gambar: " + (er.code || er.message), "bad"); }
  };
  q("[data-del]").onclick = () => {
    if (!confirm(`Padam ${a.name || "app ini"}?`)) return;
    list.splice(i, 1); dirty = true; renderList("Dipadam — tekan Simpan");
  };
  q("#pcDone").onclick = () => {
    if (busy) { say("Tunggu muat naik selesai", "bad"); return; }
    const p = problem(a); if (p) { say(p, "bad"); return; }
    renderList(dirty ? "Ada perubahan — tekan Simpan" : "");
  };
}
function apkRows(a) {
  const x = Array.isArray(a.apks) ? a.apks : [];
  return `${x.length ? `<input class="in" id="apkLbl" value="${esc(a.apkLabel || "")}" placeholder="Nama pilihan ini (cth: Telefon)" style="margin-bottom:10px">` : ""}` +
    x.map((o, k) => `<div data-r="${k}" style="border:1px dashed rgba(212,175,55,.3);border-radius:12px;padding:10px;margin-bottom:8px">
      <div style="display:flex;gap:8px;margin-bottom:8px"><input class="in" data-f="label" value="${esc(o.label)}" placeholder="Nama (cth: Android TV)" style="flex:1">
      <button type="button" class="btn red" data-delapk="${k}" style="padding:0 12px">✕</button></div>
      <input class="in" type="url" data-f="url" value="${esc(o.url)}" placeholder="https://procentralizeapp.web.app/apk/NamaApp"></div>`).join("") +
    (x.length < 3 ? `<button type="button" class="btn line" data-addapk style="width:100%">＋ Tambah pilihan APK</button>` : "");
}
function say(t, cls = "") { const m = root.querySelector("#pcMsg"); if (m) { m.textContent = t; m.className = "msg " + cls; } }
function problem(a) {
  if (!a.name.trim()) return "Isi nama app";
  if ((a.plan === "monthly" || a.plan === "lifetime") && !(a.price > 0)) return a.name + ": isi harga RM";
  if (a.type === "apk" && !/^https?:\/\/\S+/.test(a.apk || "")) return a.name + ": isi pautan APK";
  if (a.type === "apk" && (a.apks || []).some(o => !/^https?:\/\/\S+/.test(o.url || ""))) return a.name + ": isi pautan untuk setiap pilihan APK";
  if (a.type !== "apk" && !/^https?:\/\/\S+/.test(a.url)) return a.name + ": pautan mesti bermula https://";
  if ((a.ad || "").trim() && !/^https?:\/\/\S+/.test(a.ad.trim())) return a.name + ": pautan iklan mesti bermula https://";
  return "";
}

/* ---------- Muat naik ---------- */
function upload(path, data, meta, barSel) {
  busy++;
  const bar = root.querySelector(barSel);
  if (bar) bar.style.display = "block";
  return new Promise((res, rej) => {
    const task = S.uploadBytesResumable(S.ref(st, path), data, meta);
    task.on("state_changed",
      s => { const b = root.querySelector(barSel + " i"); if (b) b.style.width = (s.bytesTransferred / s.totalBytes * 100) + "%"; },
      e => { busy--; rej(e); },
      async () => { busy--; res(await S.getDownloadURL(task.snapshot.ref)); });
  });
}
function shrink(file, max) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => {
        if (b && b.type === "image/webp") return res(b);
        c.toBlob(j => j ? res(j) : rej(new Error("gambar")), "image/jpeg", 0.85);
      }, "image/webp", 0.85);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => rej(new Error("Fail gambar tidak sah"));
    img.src = URL.createObjectURL(file);
  });
}

/* ---------- Simpan ---------- */
async function save() {
  for (const a of list) { const p = problem(a); if (p) { say(p, "bad"); return; } }
  const btn = root.querySelector("#pcSave"); btn.disabled = true; say("Menyimpan…");
  const clean = list.map(a => ({
    id: a.id, name: a.name.trim(), cat: a.cat, type: a.type === "apk" ? "apk" : "web",
    url: a.type === "apk" ? "" : a.url.trim(), apk: a.apk || "", apkName: a.apkName || "", apkSize: a.apkSize || 0, apkLabel: a.type === "apk" && (a.apks || []).length ? (a.apkLabel || "").trim() : "",
    apks: a.type === "apk" ? (a.apks || []).slice(0, 3).map(o => ({ label: (o.label || "").trim(), url: (o.url || "").trim() })) : [],
    img: a.img || "", plan: a.plan || "", price: (a.plan === "monthly" || a.plan === "lifetime") ? a.price : 0, note: (a.note || "").trim(),
    ms: (a.ms || "").trim(), en: (a.en || "").trim(), show: a.show !== false, frame: a.frame === true, ad: (a.ad || "").trim(), c1: a.c1, c2: a.c2
  }));
  try {
    await F.setDoc(ref, { list: clean, updatedAt: F.serverTimestamp() });
    dirty = false; PC.setList(clean); PC.remember(clean); list = PC.APPS.map(a => ({ ...a }));
    renderList("Disimpan ✓", "ok");
    if (onSavedCb) onSavedCb();
  } catch (e) {
    btn.disabled = false;
    say(e.code === "permission-denied" ? "Tiada kebenaran — semak Firestore rules." : "Gagal simpan: " + (e.code || e.message), "bad");
  }
}

/* ---------- Pintu masuk ---------- */
export async function open(onSaved) {
  onSavedCb = onSaved || null;
  mount();
  root.classList.add("show");
  document.body.style.overflow = "hidden";
  await auth.authStateReady();
  const u = auth.currentUser;
  if (u && (u.email || "").toLowerCase() === PC.ADMIN_EMAIL.toLowerCase()) await showPanel();
  else showLogin();
}
