/* =====================================================================
   ProCentralize — Chat Sokongan
   Pengguna: pilih app → log masuk e-mel → pilih isu → chat (+ screenshot)
   Superadmin (PC.ADMIN_EMAIL): lihat semua tiket, balas, tutup/buka semula
   Data: Firestore (default) koleksi "pcSupport" + subkoleksi "messages"
   Gambar: Storage procentralize/support/<uid pemilik>/<tiket>/...
   ===================================================================== */
const V = "10.13.0";
const [{ initializeApp }, A, F, S] = await Promise.all([
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-storage.js`)
]);
const fb = initializeApp(PC.FIREBASE, "pc-admin");   // sama dengan pop-up admin: sesi log masuk dikongsi
const auth = A.getAuth(fb);
const db = F.getFirestore(fb);
const st = S.getStorage(fb);
const COL = "pcSupport";

/* ---------- Teks ---------- */
const T = {
  ms: {
    title: "Sokongan", pickApp: "Pilih app", pickAppSub: "App mana yang anda perlukan bantuan?",
    next: "Seterusnya", login: "Log masuk", loginSub: "Guna e-mel untuk sambung chat bila-bila masa.",
    email: "E-mel", pass: "Kata laluan", signin: "Log masuk", register: "Daftar akaun baru", haveAcc: "Sudah ada akaun? Log masuk",
    forgot: "Lupa kata laluan?", google: "Log masuk dengan Google", or: "atau", resetSent: "Pautan tukar kata laluan dihantar ke e-mel anda.",
    pickIssue: "Apa masalahnya?", pickIssueSub: "Pilih jenis isu.", detail: "Ceritakan masalah", detailPh: "Tulis butiran di sini…",
    attach: "Lampir screenshot", start: "Hantar", my: "Tiket saya", newT: "+ Tiket baru", none: "Tiada tiket lagi.",
    open: "Terbuka", closed: "Ditutup", all: "Semua", unread: "Belum dibaca", typing: "Tulis mesej…",
    closedInfo: "Tiket ini telah ditutup. Buat tiket baru jika perlu bantuan lagi.", support: "Sokongan",
    close: "Tutup tiket", reopen: "Buka semula", inbox: "Peti masuk", you: "Anda",
    started: "Tiket dibuka", errPass: "E-mel atau kata laluan salah.", errExist: "E-mel ini sudah didaftar. Sila log masuk.",
    errWeak: "Kata laluan minimum 6 aksara.", errEmail: "E-mel tidak sah.", errNet: "Tiada internet.",
    errNeed: "Tulis butiran masalah.", sending: "Menghantar…", imgTooBig: "Gambar terlalu besar.",
    issues: { payment: "Bayaran", login: "Log masuk", bug: "Ralat / Bug", account: "Akaun", idea: "Cadangan", other: "Lain-lain" }
  },
  en: {
    title: "Support", pickApp: "Choose app", pickAppSub: "Which app do you need help with?",
    next: "Next", login: "Sign in", loginSub: "Use your email so you can continue the chat anytime.",
    email: "Email", pass: "Password", signin: "Sign in", register: "Create new account", haveAcc: "Have an account? Sign in",
    forgot: "Forgot password?", google: "Sign in with Google", or: "or", resetSent: "Password reset link sent to your email.",
    pickIssue: "What's the problem?", pickIssueSub: "Choose the issue type.", detail: "Describe the problem", detailPh: "Write the details here…",
    attach: "Attach screenshot", start: "Send", my: "My tickets", newT: "+ New ticket", none: "No tickets yet.",
    open: "Open", closed: "Closed", all: "All", unread: "Unread", typing: "Type a message…",
    closedInfo: "This ticket is closed. Open a new ticket if you need more help.", support: "Support",
    close: "Close ticket", reopen: "Reopen", inbox: "Inbox", you: "You",
    started: "Ticket opened", errPass: "Wrong email or password.", errExist: "This email is already registered. Please sign in.",
    errWeak: "Password must be at least 6 characters.", errEmail: "Invalid email.", errNet: "No internet connection.",
    errNeed: "Please describe the problem.", sending: "Sending…", imgTooBig: "Image is too large.",
    issues: { payment: "Payment", login: "Login", bug: "Error / Bug", account: "Account", idea: "Suggestion", other: "Other" }
  }
};
const ICON = { payment: "💳", login: "🔑", bug: "🐞", account: "👤", idea: "💡", other: "💬" };
let lang = (() => { try { return localStorage.getItem("pc_lang") || "ms"; } catch (e) { return "ms"; } })();
const t = k => T[lang][k];

/* ---------- Utiliti ---------- */
const $ = s => document.querySelector(s);
const main = $("#main"), chatWrap = $("#chatWrap");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isAdmin = () => !!auth.currentUser && (auth.currentUser.email || "").toLowerCase() === PC.ADMIN_EMAIL.toLowerCase();
const appById = id => PC.APPS.find(a => a.id === id);
function logo(a, cls = "lg") {
  if (!a) return `<span class="${cls}" style="background:#33443b">?</span>`;
  return a.img ? `<span class="${cls}" style="background-image:url('${esc(a.img)}')"></span>`
               : `<span class="${cls}" style="background:linear-gradient(135deg,${a.c1},${a.c2})">${esc(a.ini)}</span>`;
}
function when(ts) {
  const d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : new Date());
  const now = new Date();
  const same = d.toDateString() === now.toDateString();
  return same ? d.toLocaleTimeString(lang === "en" ? "en-MY" : "ms-MY", { hour: "2-digit", minute: "2-digit" })
              : d.toLocaleDateString(lang === "en" ? "en-MY" : "ms-MY", { day: "numeric", month: "short" });
}
function authErr(e) {
  const c = (e && e.code) || "";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) return t("errPass");
  if (c.includes("email-already-in-use")) return t("errExist");
  if (c.includes("weak-password")) return t("errWeak");
  if (c.includes("invalid-email")) return t("errEmail");
  if (c.includes("network")) return t("errNet");
  if (c.includes("popup-closed") || c.includes("cancelled-popup")) return "";
  if (c.includes("unauthorized-domain")) return lang === "en" ? "Google sign-in is not enabled for this site yet. Use email for now." : "Log masuk Google belum diaktifkan untuk laman ini. Guna e-mel buat masa ini.";
  return c || String(e);
}
async function shrink(file, max = 1600) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
}
async function uploadImg(ownerUid, ticketId, file) {
  const blob = await shrink(file);
  if (!blob || blob.size > 8 * 1024 * 1024) throw new Error(t("imgTooBig"));
  const r = S.ref(st, `procentralize/support/${ownerUid}/${ticketId}/${Date.now()}.jpg`);
  await S.uploadBytes(r, blob, { contentType: "image/jpeg", cacheControl: "public, max-age=31536000, immutable" });
  return await S.getDownloadURL(r);
}

/* ---------- Navigasi ---------- */
let stack = [];             // fungsi paparan sebelum ini
let unsubs = [];            // pendengar Firestore aktif
function stop() { unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = []; }
function show(render, push = true) {
  if (push && current) stack.push(current);
  current = render; stop();
  chatWrap.classList.add("hide"); main.classList.remove("hide"); main.scrollTop = 0;
  render();
}
let current = null;
$("#back").onclick = () => {
  if (stack.length) { const prev = stack.pop(); current = null; show(prev, false); }
  else location.href = "../";
};
document.querySelectorAll(".lang button").forEach(b => b.onclick = () => {
  lang = b.dataset.l; try { localStorage.setItem("pc_lang", lang); } catch (e) {}
  document.documentElement.lang = lang;
  document.querySelectorAll(".lang button").forEach(x => x.classList.toggle("on", x === b));
  if (current) { const c = current; current = null; show(c, false); }
});
document.querySelectorAll(".lang button").forEach(x => x.classList.toggle("on", x.dataset.l === lang));
document.documentElement.lang = lang;
$("#out").onclick = async () => { stop(); await A.signOut(auth); stack = []; current = null; draft = {}; show(viewPickApp, false); };
$("#zoom").onclick = () => $("#zoom").classList.remove("show");
function title(s) { $("#title").textContent = s; }

/* ---------- Draf tiket baharu ---------- */
let draft = {};   // { app, issue }

/* 1. Pilih app */
function viewPickApp() {
  title(t("title"));
  const apps = PC.APPS.filter(a => a.show !== false);
  main.innerHTML = `
    <div class="h2">${t("pickApp")}</div><p class="sub">${t("pickAppSub")}</p>
    <div class="apps">${apps.map(a => `<button class="pick ${draft.app === a.id ? "on" : ""}" data-id="${esc(a.id)}">${logo(a)}<span>${esc(a.name)}</span></button>`).join("")}</div>`;
  main.querySelectorAll(".pick").forEach(b => b.onclick = () => {
    draft.app = b.dataset.id;
    show(auth.currentUser ? viewIssue : viewLogin);
  });
}

/* 2. Log masuk */
function viewLogin(mode = "in") {
  title(t("login"));
  const reg = mode === "reg";
  main.innerHTML = `
    <div class="h2">${t("login")}</div><p class="sub">${t("loginSub")}</p>
    <button class="btn gbtn full" id="g"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>${t("google")}</button>
    <div class="or">${t("or")}</div>
    <form id="f">
      <label class="lbl" for="em">${t("email")}</label><input class="in" id="em" type="email" autocomplete="username" required>
      <label class="lbl" for="pw">${t("pass")}</label><input class="in" id="pw" type="password" autocomplete="${reg ? "new-password" : "current-password"}" minlength="6" required>
      <button class="btn gold full" style="margin-top:18px" id="go">${reg ? t("register") : t("signin")}</button>
    </form>
    <div class="err" id="err"></div>
    <div class="row" style="margin-top:6px">
      <button class="link" id="sw">${reg ? t("haveAcc") : t("register")}</button>
      ${reg ? "" : `<button class="link" id="fg">${t("forgot")}</button>`}
    </div>`;
  const err = $("#err");
  $("#sw").onclick = () => { current = null; show(() => viewLogin(reg ? "in" : "reg"), false); };
  if (!reg) $("#fg").onclick = async () => {
    const em = $("#em").value.trim(); if (!em) { err.textContent = t("errEmail"); $("#em").focus(); return; }
    try { await A.sendPasswordResetEmail(auth, em); err.innerHTML = `<span class="ok">${t("resetSent")}</span>`; } catch (e) { err.textContent = authErr(e); }
  };
  $("#g").onclick = async () => { err.textContent = ""; try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); } catch (e) { err.textContent = authErr(e); } };
  $("#f").onsubmit = async e => {
    e.preventDefault(); err.textContent = ""; $("#go").disabled = true;
    const em = $("#em").value.trim(), pw = $("#pw").value;
    try { reg ? await A.createUserWithEmailAndPassword(auth, em, pw) : await A.signInWithEmailAndPassword(auth, em, pw); }
    catch (e2) { err.textContent = authErr(e2); $("#go").disabled = false; }
  };
}

/* 3. Pilih isu */
function viewIssue() {
  title(t("pickIssue"));
  const a = appById(draft.app);
  main.innerHTML = `
    <div class="tk" style="pointer-events:none">${logo(a)}<div class="t"><b>${esc(a ? a.name : "")}</b><small>${esc(auth.currentUser.email || "")}</small></div></div>
    <div class="h2" style="margin-top:8px">${t("pickIssue")}</div><p class="sub">${t("pickIssueSub")}</p>
    <div class="issues">${Object.keys(ICON).map(k => `<button class="issue ${draft.issue === k ? "on" : ""}" data-k="${k}"><i>${ICON[k]}</i>${T[lang].issues[k]}</button>`).join("")}</div>`;
  main.querySelectorAll(".issue").forEach(b => b.onclick = () => { draft.issue = b.dataset.k; show(viewDetail); });
}

/* 4. Butiran + screenshot → cipta tiket */
function viewDetail() {
  title(t("detail"));
  const a = appById(draft.app);
  main.innerHTML = `
    <div class="tk" style="pointer-events:none">${logo(a)}<div class="t"><b>${esc(a ? a.name : "")}</b><small>${ICON[draft.issue]} ${T[lang].issues[draft.issue]}</small></div></div>
    <label class="lbl" for="tx">${t("detail")}</label>
    <textarea class="in" id="tx" rows="6" maxlength="2000" placeholder="${t("detailPh")}"></textarea>
    <label class="btn line full" style="margin-top:12px">📎 ${t("attach")}<input type="file" id="fi" accept="image/*" hidden></label>
    <div id="pv" class="hide" style="margin-top:10px;display:flex;gap:10px;align-items:center"><img id="pvi" style="width:64px;height:64px;object-fit:cover;border-radius:10px"><button class="link" id="pvx">✕</button></div>
    <button class="btn gold full" style="margin-top:18px" id="go">${t("start")}</button>
    <div class="err" id="err"></div>`;
  let file = null;
  $("#fi").onchange = e => { file = e.target.files[0] || null; if (file) { $("#pvi").src = URL.createObjectURL(file); $("#pv").classList.remove("hide"); } };
  $("#pvx").onclick = () => { file = null; $("#pv").classList.add("hide"); $("#fi").value = ""; };
  $("#go").onclick = async () => {
    const text = $("#tx").value.trim(), err = $("#err");
    if (!text && !file) { err.textContent = t("errNeed"); return; }
    $("#go").disabled = true; $("#go").textContent = t("sending"); err.textContent = "";
    try {
      const u = auth.currentUser;
      const tref = F.doc(F.collection(db, COL));
      let img = "";
      if (file) img = await uploadImg(u.uid, tref.id, file);
      const preview = text || "📷";
      await F.setDoc(tref, {
        uid: u.uid, email: u.email || "", app: draft.app, appName: a ? a.name : draft.app, issue: draft.issue,
        status: "open", createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(),
        last: preview.slice(0, 120), lastFrom: "user", unreadAdmin: true, unreadUser: false
      });
      await F.addDoc(F.collection(db, COL, tref.id, "messages"), { from: "user", uid: u.uid, text, img, createdAt: F.serverTimestamp() });
      draft = {}; stack = [viewList]; current = null;
      openChat(tref.id);
    } catch (e) { err.textContent = e.message || String(e); $("#go").disabled = false; $("#go").textContent = t("start"); }
  };
}

/* ---------- Senarai tiket (pengguna) / Peti masuk (admin) ---------- */
let filter = "all";
function viewList() {
  const admin = isAdmin();
  title(admin ? t("inbox") : t("my"));
  main.innerHTML = `
    ${admin ? `<div class="filters" id="fl"></div>` : `<button class="btn gold full" id="nw" style="margin-bottom:16px">${t("newT")}</button>`}
    <div id="ls"><div class="spin"></div></div>`;
  if (!admin) $("#nw").onclick = () => { draft = {}; show(viewPickApp); };
  const q = admin ? F.query(F.collection(db, COL), F.orderBy("updatedAt", "desc"), F.limit(300))
                  : F.query(F.collection(db, COL), F.where("uid", "==", auth.currentUser.uid));
  let rows = [];
  const draw = () => {
    let list = rows.slice().sort((x, y) => ((y.updatedAt && y.updatedAt.toMillis && y.updatedAt.toMillis()) || Date.now()) - ((x.updatedAt && x.updatedAt.toMillis && x.updatedAt.toMillis()) || Date.now()));
    if (admin) {
      const appsIn = [...new Set(rows.map(r => r.app))];
      const unreadN = rows.filter(r => r.unreadAdmin).length;
      const chips = [["all", t("all")], ["unread", `${t("unread")}${unreadN ? " · " + unreadN : ""}`], ["open", t("open")], ["closed", t("closed")]]
        .concat(appsIn.map(id => ["app:" + id, (appById(id) || {}).name || id]));
      $("#fl").innerHTML = chips.map(([k, l]) => `<button class="chip ${filter === k ? "on" : ""}" data-k="${esc(k)}">${esc(l)}</button>`).join("");
      $("#fl").querySelectorAll(".chip").forEach(c => c.onclick = () => { filter = c.dataset.k; draw(); });
      if (filter === "unread") list = list.filter(r => r.unreadAdmin);
      else if (filter === "open") list = list.filter(r => r.status !== "closed");
      else if (filter === "closed") list = list.filter(r => r.status === "closed");
      else if (filter.startsWith("app:")) list = list.filter(r => r.app === filter.slice(4));
    }
    $("#ls").innerHTML = list.length ? list.map(r => {
      const a = appById(r.app), unread = admin ? r.unreadAdmin : r.unreadUser;
      const head = admin ? (r.email || "—") : (a ? a.name : r.appName);
      const sub = (admin ? `${a ? a.name : r.appName} · ` : "") + `${ICON[r.issue] || ""} ${(T[lang].issues[r.issue] || r.issue)} — ${r.lastFrom === "admin" ? (admin ? t("you") : t("support")) + ": " : ""}${r.last || ""}`;
      return `<button class="tk" data-id="${r.id}">${logo(a)}<div class="t"><b>${esc(head)}</b><small>${esc(sub)}</small></div>
        <div class="r"><time>${when(r.updatedAt)}</time>${unread ? `<span class="dot"></span>` : `<span class="pill ${r.status === "closed" ? "closed" : ""}">${r.status === "closed" ? t("closed") : t("open")}</span>`}</div></button>`;
    }).join("") : `<div class="empty">${t("none")}</div>`;
    $("#ls").querySelectorAll(".tk").forEach(b => b.onclick = () => { stack.push(viewList); openChat(b.dataset.id); });
  };
  unsubs.push(F.onSnapshot(q, snap => { rows = snap.docs.map(d => ({ id: d.id, ...d.data() })); draw(); },
    e => { $("#ls").innerHTML = `<div class="err">${e.code === "permission-denied" ? (lang === "en" ? "No access. Firestore rules for support chat are not installed yet." : "Tiada akses. Rules Firestore untuk chat sokongan belum dipasang.") : esc(e.code || e.message)}</div>`; }));
}

/* ---------- Chat ---------- */
function openChat(id) {
  stop(); current = () => openChat(id);
  main.innerHTML = ""; main.classList.add("hide"); chatWrap.classList.remove("hide");
  const admin = isAdmin();
  const tref = F.doc(db, COL, id);
  chatWrap.innerHTML = `
    <div class="chat" id="ch"><div class="spin"></div></div>
    <div class="preview hide" id="cpv"><img id="cpvi" alt=""><span style="flex:1">📷</span><button class="link" id="cpvx">✕</button></div>
    <div id="bottom"></div>`;
  let ticket = null, msgs = [], file = null;

  const drawBottom = () => {
    const closed = ticket && ticket.status === "closed";
    if (closed && !admin) { $("#bottom").innerHTML = `<div class="closedbar">${t("closedInfo")}</div>`; return; }
    if ($("#ctx")) return;  // jangan lukis semula (kekalkan teks sedang ditaip)
    $("#bottom").innerHTML = `
      <div class="compose">
        <label class="cb attach" title="${t("attach")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l9.2-9.2a3.4 3.4 0 0 1 4.8 4.8l-9.2 9.2a1.7 1.7 0 0 1-2.4-2.4l8.5-8.5"/></svg><input type="file" id="cfi" accept="image/*" hidden></label>
        <textarea class="in" id="ctx" rows="1" maxlength="2000" placeholder="${t("typing")}"></textarea>
        <button class="cb send" id="csd" aria-label="${t("start")}"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4l17.4-7.5a1 1 0 0 0 0-1.8L3.4 3.6a.9.9 0 0 0-1.2 1.1L4.5 12l-2.3 7.3a.9.9 0 0 0 1.2 1.1z"/></svg></button>
      </div>`;
    const tx = $("#ctx");
    tx.oninput = () => { tx.style.height = "auto"; tx.style.height = Math.min(120, tx.scrollHeight) + "px"; };
    $("#cfi").onchange = e => { file = e.target.files[0] || null; if (file) { $("#cpvi").src = URL.createObjectURL(file); $("#cpv").classList.remove("hide"); } };
    $("#csd").onclick = send;
    tx.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); send(); } };
  };
  $("#cpvx").onclick = () => { file = null; $("#cpv").classList.add("hide"); const fi = $("#cfi"); if (fi) fi.value = ""; };

  async function send() {
    const tx = $("#ctx"), text = tx.value.trim();
    if (!text && !file) return;
    const sd = $("#csd"); sd.disabled = true;
    try {
      let img = "";
      if (file) img = await uploadImg(ticket.uid, id, file);
      await F.addDoc(F.collection(db, COL, id, "messages"), { from: admin ? "admin" : "user", uid: auth.currentUser.uid, text, img, createdAt: F.serverTimestamp() });
      const upd = { updatedAt: F.serverTimestamp(), last: (text || "📷").slice(0, 120), lastFrom: admin ? "admin" : "user" };
      if (admin) { upd.unreadUser = true; upd.unreadAdmin = false; } else { upd.unreadAdmin = true; upd.unreadUser = false; }
      await F.updateDoc(tref, upd);
      tx.value = ""; tx.style.height = ""; file = null; $("#cpv").classList.add("hide"); const fi = $("#cfi"); if (fi) fi.value = "";
    } catch (e) { alert(e.message || e.code || e); }
    sd.disabled = false; tx.focus();
  }

  const drawMsgs = () => {
    const ch = $("#ch"); const atBottom = ch.scrollHeight - ch.scrollTop - ch.clientHeight < 80;
    const a = ticket ? appById(ticket.app) : null;
    ch.innerHTML = (ticket ? `<div class="info">${ICON[ticket.issue] || ""} ${T[lang].issues[ticket.issue] || ""} · ${esc(a ? a.name : ticket.appName)}${admin ? " · " + esc(ticket.email) : ""}</div>` : "") +
      msgs.map(m => {
        const mine = admin ? m.from === "admin" : m.from === "user";
        const who = !mine ? `<span class="who">${m.from === "admin" ? t("support") : esc(ticket ? ticket.email : "")}</span>` : "";
        return `<div class="msg ${mine ? "me" : "them"}">${who}${m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : ""}${esc(m.text)}<time>${when(m.createdAt)}</time></div>`;
      }).join("");
    ch.querySelectorAll(".msg img").forEach(i => i.onclick = () => { $("#zoom img").src = i.src; $("#zoom").classList.add("show"); });
    if (atBottom || msgs.length < 3) ch.scrollTop = ch.scrollHeight;
  };

  const headerBtns = () => {
    if (!admin || !ticket) return;
    let b = $("#stBtn");
    if (!b) { b = document.createElement("button"); b.id = "stBtn"; b.className = "chip"; b.style.marginRight = "4px"; $("header").insertBefore(b, $(".lang")); }
    b.textContent = ticket.status === "closed" ? t("reopen") : t("close");
    b.onclick = () => F.updateDoc(tref, { status: ticket.status === "closed" ? "open" : "closed", updatedAt: F.serverTimestamp() });
  };
  unsubs.push(() => { const b = $("#stBtn"); if (b) b.remove(); });

  unsubs.push(F.onSnapshot(tref, d => {
    if (!d.exists()) return;
    ticket = { id: d.id, ...d.data() };
    const a = appById(ticket.app);
    title(admin ? (ticket.email || "") : (a ? a.name : ticket.appName));
    // tanda sudah dibaca
    if (admin && ticket.unreadAdmin) F.updateDoc(tref, { unreadAdmin: false }).catch(() => {});
    if (!admin && ticket.unreadUser) F.updateDoc(tref, { unreadUser: false }).catch(() => {});
    if (ticket.status === "closed" && $("#ctx") && !admin) $("#bottom").innerHTML = "";
    drawBottom(); headerBtns(); drawMsgs();
  }, e => { $("#ch").innerHTML = `<div class="err">${esc(e.code || e.message)}</div>`; }));
  unsubs.push(F.onSnapshot(F.query(F.collection(db, COL, id, "messages"), F.orderBy("createdAt")), s => {
    msgs = s.docs.map(d => d.data()); drawMsgs();
  }, e => { $("#ch").innerHTML = `<div class="err">${esc(e.code || e.message)}</div>`; }));
}

/* ---------- Mula ---------- */
const params = new URLSearchParams(location.search);
if (params.get("app")) draft.app = params.get("app");
PC.load().then(() => { if (current === viewPickApp) { current = null; show(viewPickApp, false); } });
A.onAuthStateChanged(auth, user => {
  $("#out").classList.toggle("hide", !user);
  if (!user) { stack = []; current = null; show(draft.app ? viewLogin : viewPickApp, false); if (draft.app) stack = [viewPickApp]; return; }
  // Selepas log masuk: teruskan tiket baharu jika app dah dipilih, jika tidak tunjuk senarai/peti masuk
  if (isAdmin()) { stack = []; current = null; show(viewList, false); return; }
  if (draft.app && !draft.issue) { stack = [viewList, viewPickApp]; current = null; show(viewIssue, false); return; }
  stack = []; current = null; show(viewList, false);
});
