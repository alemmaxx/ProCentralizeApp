// Bina pautan /apk/<NamaApp> -> fail APK dalam Release terbaru setiap repo.
// Dijalankan oleh GitHub Actions; hasilnya ditulis ke firebase.json & apk-map.json sebelum deploy.
import fs from "node:fs";

const OWNER = "alemmaxx";
const SITE = "https://procentralizeapp.web.app";
const H = { "Accept": "application/vnd.github+json", "User-Agent": "procentralize" };
if (process.env.GITHUB_TOKEN) H.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
const gh = async (path) => { const r = await fetch(`https://api.github.com${path}`, { headers: H }); return r.ok ? r.json() : null; };

const repos = [];
for (let page = 1; page < 10; page++) {
  const list = await gh(`/users/${OWNER}/repos?per_page=100&page=${page}`);
  if (!list || !list.length) break;
  repos.push(...list.filter(r => !r.fork && !r.archived));
}

const map = {};
for (const r of repos) {
  const rel = await gh(`/repos/${OWNER}/${r.name}/releases/latest`);
  if (!rel || !rel.assets) continue;
  const apks = rel.assets.filter(a => /\.apk$/i.test(a.name));
  if (!apks.length) continue;
  const best = apks.find(a => /v?\d+\.\d+/.test(a.name)) || apks[0];
  map[r.name] = { tag: rel.tag_name || "", file: best.name, url: best.browser_download_url };
}

// firebase.json: pautan khusus dahulu, kemudian sandaran umum
const fb = JSON.parse(fs.readFileSync("firebase.json", "utf8"));
// pautan lain (cth /sumbangan/...) ditulis dengan tangan dalam firebase.json dan mesti kekal
const redirects = (fb.hosting.redirects || []).filter((r) => !String(r.source).startsWith("/apk/"));
for (const [name, v] of Object.entries(map)) {
  for (const src of new Set([name, name.toLowerCase()])) {
    redirects.push({ source: `/apk/${src}`, destination: v.url, type: 302 });
  }
}
redirects.push({ source: "/apk/:app/:tag/:file", destination: `https://github.com/${OWNER}/:app/releases/download/:tag/:file`, type: 302 });
redirects.push({ source: "/apk/:app", destination: `https://github.com/${OWNER}/:app/releases/latest/download/:app.apk`, type: 302 });
fb.hosting.redirects = redirects;
fs.writeFileSync("firebase.json", JSON.stringify(fb, null, 2));

// apk-map.json (awam): hanya nama app, versi & nama fail — tiada pautan GitHub
const pub = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, { tag: v.tag, file: v.file }]));
fs.writeFileSync("apk-map.json", JSON.stringify(pub, null, 2));

// Bandingkan dengan yang sedang live
let live = null;
try { const r = await fetch(`${SITE}/apk-map.json?t=${Date.now()}`); if (r.ok) live = await r.json(); } catch {}
const changed = JSON.stringify(live) !== JSON.stringify(pub);
console.log("APK:", Object.entries(pub).map(([k, v]) => `${k} ${v.tag} (${v.file})`).join(", ") || "tiada");
console.log("Berubah:", changed);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
