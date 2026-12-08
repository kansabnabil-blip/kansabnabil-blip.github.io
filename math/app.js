/* Math library — front end.
   LIVE mode  : Supabase (login + list of files) + Cloudflare Worker/R2 (the PDFs).
   DEMO mode  : when config.js has no connection values; sample data, any password. */

const C = window.SITE_CONFIG;
const LIVE = Boolean(C.supabaseUrl && C.supabaseAnonKey && C.workerUrl);
const WORKER = (C.workerUrl || "").replace(/\/$/, "");
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

let sb = null;          // Supabase client
let session = null;     // current login
let isAdmin = false;
let docs = [];
let loading = true;
const state = { q: "", level: "", branch: "", type: "", sort: "new" };

/* ------------------------------------------------------------------ utils */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtSize = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(2) + " GB" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
const fmtDate = (d) => new Date(d).toLocaleDateString("ar-DZ", { year: "numeric", month: "long", day: "numeric" });
const norm = (s) => String(s || "").replace(/[ً-ْ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
function toast(msg, ms = 2800) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), ms); }
const fileUrl = (d, download) => d._blob ? d._blob : `${WORKER}/file/${d.file_key}${download ? `?dl=1&name=${encodeURIComponent(d.file_name || d.title)}` : ""}`;

/* --------------------------------------------------------------- demo data */
const DEMO = [
  ["ملخص درس الدوال المرجعية", "1", "جذع مشترك علوم وتكنولوجيا", "summary", 1.2],
  ["سلسلة تمارين: المعادلات والمتراجحات", "1", "جذع مشترك علوم وتكنولوجيا", "series", 0.8],
  ["الفرض الأول للفصل الأول مع الحل", "1", "جذع مشترك آداب", "test", 0.6],
  ["ملخص درس الاشتقاقية", "2", "علوم تجريبية", "summary", 1.5],
  ["ملخص درس المتتاليات العددية", "2", "رياضيات", "summary", 1.1],
  ["اختبار الفصل الأول في الرياضيات", "2", "تقني رياضي", "exam", 0.9],
  ["سلسلة تمارين: الجداء السلمي", "2", "رياضيات", "series", 0.7],
  ["ملخص درس الدالة الأسية", "3", "علوم تجريبية", "summary", 1.8],
  ["ملخص درس الأعداد المركبة", "3", "رياضيات", "summary", 2.1],
  ["موضوع بكالوريا 2025 مع الحل المفصل", "3", "علوم تجريبية", "bac", 2.4],
  ["موضوع بكالوريا 2025 مع الحل المفصل", "3", "رياضيات", "bac", 2.6],
  ["موضوع بكالوريا 2024 مع الحل", "3", "تسيير واقتصاد", "bac", 2.2],
  ["الفرض الأول: النهايات والاستمرارية", "3", "تقني رياضي", "test", 0.7],
  ["اختبار الفصل الأول مع التصحيح", "3", "تسيير واقتصاد", "exam", 1.0],
  ["ملخص درس الدالة اللوغاريتمية", "3", "آداب وفلسفة", "summary", 1.3],
].map(([title, level, branch, type, mb], i) => ({
  id: i + 1, title, level, branch, type, file_key: null, file_name: title + ".pdf",
  size_bytes: Math.round(mb * 1048576), created_at: new Date(Date.now() - (i * 5 + 2) * 864e5).toISOString(), _demo: true,
}));

/* ------------------------------------------------------- static rendering */
function renderStatic() {
  const o = C.owner;
  document.title = `${o.tagline} | ${o.shortName}`;
  $("#brandName").textContent = o.shortName; $("#brandTag").textContent = o.tagline;
  $("#ownerName").textContent = o.name; $("#footName").textContent = o.shortName;
  if (o.avatar) { $("#avatar").src = o.avatar; }
  $("#bio").innerHTML = (o.bio || []).map((p) => `<p>${esc(p)}</p>`).join("");
  $("#year").textContent = new Date().getFullYear();
  $("#maxMb").textContent = C.maxUploadMB;

  const ct = o.contacts || {};
  const items = [
    ["email", "البريد الإلكتروني", "@", "#0f766e", (v) => `mailto:${v}`],
    ["phone", "الهاتف", "☎", "#16a34a", (v) => `tel:${v.replace(/\s/g, "")}`],
    ["facebook", "فيسبوك", "f", "#1877f2", (v) => v],
    ["instagram", "إنستغرام", "◎", "#e1306c", (v) => v],
    ["telegram", "تيليغرام", "➤", "#229ed9", (v) => v],
  ].filter(([k]) => ct[k]);
  $("#contacts").innerHTML = items.length
    ? items.map(([k, label, ico, col, href]) => `<a class="ct" href="${esc(href(ct[k]))}" target="_blank" rel="noopener"><span class="i" style="background:${col}">${ico}</span><span><b>${label}</b><small>${esc(ct[k].replace(/^https?:\/\/(www\.)?/, ""))}</small></span></a>`).join("")
    : `<p class="ct-empty">أضف بريدك وحساباتك في ملف <b dir="ltr">config.js</b> لتظهر هنا.</p>`;

  // quick searches
  $("#quick").innerHTML = ["بكالوريا", "الدالة الأسية", "الأعداد المركبة", "المتتاليات"].map((q) => `<button type="button" data-q="${q}">${q}</button>`).join("");

  // number line
  $("#numline").innerHTML = `<button class="nl on" data-level="" role="tab"><span class="pt">∀</span><span class="nm">كل المستويات</span></button>` +
    Object.entries(C.levels).map(([k, l]) => `<button class="nl" data-level="${k}" role="tab">${l.bac ? '<span class="bac">BAC</span>' : ""}<span class="pt">${k}</span><span class="nm">${l.name}</span></button>`).join("");

  // upload selects
  $("#uLevel").innerHTML = Object.entries(C.levels).map(([k, l]) => `<option value="${k}">${l.name}</option>`).join("");
  $("#uType").innerHTML = Object.entries(C.types).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join("");
  syncUploadBranches();

  $("#demoBar").hidden = LIVE;
  $("#modeBadge").textContent = LIVE ? "● متصل" : "○ وضع تجريبي";
}
function syncUploadBranches() { $("#uBranch").innerHTML = C.levels[$("#uLevel").value].branches.map((b) => `<option>${esc(b)}</option>`).join(""); }

/* ---------------------------------------------------- hero construction */
function drawConstruction() {
  const svg = $("#geo"), O = { x: 210, y: 205 }, R = 150;
  const P = (deg) => ({ x: O.x + R * Math.cos(deg * Math.PI / 180), y: O.y - R * Math.sin(deg * Math.PI / 180) });
  const A = P(102), B = P(212), Cc = P(332);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const f = (n) => n.toFixed(1);
  let out = "", t = 0;
  const line = (p, q, cls, d = .7) => { out += `<line class="g-draw ${cls}" pathLength="1" x1="${f(p.x)}" y1="${f(p.y)}" x2="${f(q.x)}" y2="${f(q.y)}" style="--t:${t.toFixed(2)}s;--d:${d}s"/>`; };
  const arc = (c, r, a0, a1, cls) => { // a0,a1 in radians (svg coords)
    const s = { x: c.x + r * Math.cos(a0), y: c.y + r * Math.sin(a0) }, e = { x: c.x + r * Math.cos(a1), y: c.y + r * Math.sin(a1) };
    out += `<path class="g-draw ${cls}" pathLength="1" d="M${f(s.x)} ${f(s.y)} A${f(r)} ${f(r)} 0 0 1 ${f(e.x)} ${f(e.y)}" style="--t:${t.toFixed(2)}s;--d:.5s"/>`;
  };
  const pt = (p, cls = "") => { out += `<circle class="g-pt ${cls}" cx="${f(p.x)}" cy="${f(p.y)}" r="${cls ? 5.5 : 4.5}" style="--t:${t.toFixed(2)}s"/>`; };
  const lbl = (p, txt, dx, dy, cls = "") => { out += `<text class="g-lbl ${cls}" x="${f(p.x + dx)}" y="${f(p.y + dy)}" text-anchor="middle" style="--t:${t.toFixed(2)}s">${txt}</text>`; };

  // 1. triangle
  [A, B, Cc].forEach((p) => pt(p));
  lbl(A, "A", -4, -14); lbl(B, "B", -16, 14); lbl(Cc, "C", 16, 14);
  t += .3; line(A, B, "g-tri"); t += .5; line(B, Cc, "g-tri"); t += .5; line(Cc, A, "g-tri"); t += .7;

  // 2. compass arcs + perpendicular bisectors of two sides
  [[A, B], [B, Cc]].forEach(([p, q]) => {
    const d = Math.hypot(q.x - p.x, q.y - p.y), r = d * .6, M = mid(p, q), h = Math.sqrt(r * r - (d / 2) ** 2);
    const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, nx = -uy, ny = ux;
    const X1 = { x: M.x + nx * h, y: M.y + ny * h }, X2 = { x: M.x - nx * h, y: M.y - ny * h };
    [X1, X2].forEach((X) => [p, q].forEach((c) => { const a = Math.atan2(X.y - c.y, X.x - c.x); arc(c, r, a - .18, a + .18, "g-arc"); }));
    t += .5;
    // extend the bisector through O
    const k1 = { x: X1.x + (X1.x - X2.x) * .08, y: X1.y + (X1.y - X2.y) * .08 }, k2 = { x: X2.x + (X2.x - X1.x) * .08, y: X2.y + (X2.y - X1.y) * .08 };
    line(k1, k2, "g-bis", .8);
    // right-angle mark at M
    const s = 9, m1 = { x: M.x + ux * s, y: M.y + uy * s }, m2 = { x: m1.x + nx * s, y: m1.y + ny * s }, m3 = { x: M.x + nx * s, y: M.y + ny * s };
    out += `<path class="g-draw g-mark" pathLength="1" d="M${f(m1.x)} ${f(m1.y)} L${f(m2.x)} ${f(m2.y)} L${f(m3.x)} ${f(m3.y)}" style="--t:${(t + .5).toFixed(2)}s;--d:.3s"/>`;
    t += .8;
  });

  // 3. center O, rays and the circumscribed circle
  pt(O, "g-o"); lbl(O, "O", 14, -8, "o"); t += .4;
  line(O, B, "g-ray", .4); line(O, Cc, "g-ray", .4); t += .4;
  out += `<circle class="g-draw g-circ" pathLength="1" cx="${O.x}" cy="${O.y}" r="${R}" transform="rotate(-90 ${O.x} ${O.y})" style="--t:${t.toFixed(2)}s;--d:1.6s"/>`;
  t += 1.4;
  // 4. angle marks: BAC at A and BOC at O
  const angArc = (c, p, q, r) => { const a0 = Math.atan2(p.y - c.y, p.x - c.x), a1 = Math.atan2(q.y - c.y, q.x - c.x);
    let s = a0, e = a1; let diff = e - s; while (diff < 0) diff += 2 * Math.PI;
    if (diff > Math.PI) { [s, e] = [e, s]; }
    arc(c, r, s, e < s ? e + 2 * Math.PI : e, "g-ang"); };
  angArc(A, B, Cc, 30); angArc(O, B, Cc, 26);

  svg.innerHTML = out;
}

/* ------------------------------------------------------------- library */
function filtered() {
  const q = norm(state.q.trim());
  return docs.filter((d) =>
    (!state.level || d.level === state.level) &&
    (!state.branch || d.branch === state.branch) &&
    (!q || norm(d.title).includes(q) || norm(d.branch).includes(q) || norm(C.types[d.type]?.name).includes(q)));
}
function render() {
  // number line + branches
  $$(".nl").forEach((b) => b.classList.toggle("on", b.dataset.level === state.level));
  const list = state.level ? C.levels[state.level].branches : [...new Set(Object.values(C.levels).flatMap((l) => l.branches))];
  $("#branches").innerHTML = [`<button class="chip ${!state.branch ? "on" : ""}" data-branch="">كل الشعب</button>`]
    .concat(list.map((b) => `<button class="chip ${state.branch === b ? "on" : ""}" data-branch="${esc(b)}">${esc(b)}</button>`)).join("");

  const base = filtered();
  $("#types").innerHTML = [["", { plural: "الكل", sym: "∀", color: "" }], ...Object.entries(C.types)].map(([k, t]) => {
    const n = k ? base.filter((d) => d.type === k).length : base.length;
    return `<button class="type ${state.type === k ? "on" : ""}" data-type="${k}" style="${t.color ? `--tc:${t.color}` : ""}"><span class="s">${t.sym}</span>${t.plural}<span class="n">${n}</span></button>`;
  }).join("");

  let rows = base.filter((d) => !state.type || d.type === state.type);
  rows.sort(state.sort === "az" ? (a, b) => a.title.localeCompare(b.title, "ar") : state.sort === "old" ? (a, b) => a.created_at.localeCompare(b.created_at) : (a, b) => b.created_at.localeCompare(a.created_at));

  $("#sDocs").textContent = docs.length;
  $("#sBac").textContent = docs.filter((d) => d.type === "bac").length;

  if (loading) { $("#count").textContent = "جارٍ التحميل…"; $("#docs").innerHTML = '<div class="skel"></div>'.repeat(6); return; }
  const parts = [`${rows.length} ملف`];
  if (state.level) parts.push(C.levels[state.level].name);
  if (state.branch) parts.push(state.branch);
  if (state.q) parts.push(`«${state.q}»`);
  $("#count").textContent = parts.join(" · ");

  if (!rows.length) {
    $("#docs").innerHTML = `<div class="empty"><div class="big">∅</div><p>${docs.length ? "لا توجد ملفات مطابقة — جرّب مستوى أو شعبة أخرى." : "لا توجد ملفات بعد."}</p></div>`;
    return;
  }
  const fresh = Date.now() - 7 * 864e5;
  $("#docs").innerHTML = rows.map((d) => {
    const t = C.types[d.type] || { name: d.type, sym: "•", color: "#888" };
    return `<article class="doc" style="--tc:${t.color}">
      ${new Date(d.created_at) > fresh ? '<span class="new">جديد</span>' : ""}
      <div class="doc-type"><span class="s">${t.sym}</span>${t.name}</div>
      <h3>${esc(d.title)}</h3>
      <div class="doc-meta"><span>${esc(C.levels[d.level]?.short || d.level)}</span><span>${esc(d.branch)}</span></div>
      <div class="doc-foot">
        <small>${fmtDate(d.created_at)} · <span dir="ltr">${fmtSize(d.size_bytes)}</span></small>
        <div class="acts">
          <a class="btn btn-outline" href="${d._demo ? "#" : fileUrl(d, false)}" target="_blank" rel="noopener" data-open="${d.id}">قراءة</a>
          <a class="btn btn-solid" href="${d._demo ? "#" : fileUrl(d, true)}" ${d._blob ? `download="${esc(d.file_name)}"` : ""} data-open="${d.id}">تحميل ⤓</a>
          ${isAdmin ? `<button class="btn btn-outline del" data-del="${d.id}" title="حذف">✕</button>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");
  updateQuota();
}

/* ---------------------------------------------------------------- data */
async function loadDocs() {
  loading = true; render();
  const { data, error } = await sb.from("documents").select("*").order("created_at", { ascending: false });
  loading = false;
  if (error) { console.error(error); toast("تعذّر تحميل قائمة الملفات — حاول لاحقاً"); docs = []; }
  else docs = data;
  render();
}

/* ---------------------------------------------------------------- auth */
async function onSession(s) {
  session = s; isAdmin = false;
  if (s && LIVE) {
    const { data, error } = await sb.rpc("is_admin");
    isAdmin = !error && data === true;
    if (!isAdmin) { await sb.auth.signOut(); toast("هذا الحساب ليس حساب مشرف."); }
  } else if (s) isAdmin = true; // demo
  document.body.classList.toggle("is-admin", isAdmin);
  $("#admin").hidden = !isAdmin;
  $("#loginBtn").querySelector(".lbl").textContent = isAdmin ? "لوحة المشرف" : "دخول المشرف";
  if (isAdmin) $("#adminHello").textContent = `مرحباً ${C.owner.shortName.split(" ")[0]} 👋 — يمكنك رفع ملفات جديدة أو حذفها.`;
  render();
}
async function login(email, password) {
  if (!LIVE) { await onSession({ user: { email } }); return null; }
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return /invalid/i.test(error.message) ? "البريد أو كلمة المرور غير صحيحة." : "تعذّر تسجيل الدخول: " + error.message;
  return null;
}
async function logout() {
  if (LIVE) await sb.auth.signOut(); else await onSession(null);
  toast("تم تسجيل الخروج — أنت الآن ترى الموقع كتلميذ.");
}
async function freshToken() { const { data } = await sb.auth.getSession(); return data.session?.access_token; }

/* -------------------------------------------------------------- upload */
let picked = null;
function pickFile(f) {
  if (!f) return;
  if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) { toast("يُقبل فقط ملف PDF."); return; }
  if (f.size > C.maxUploadMB * 1048576) { toast(`الملف أكبر من ${C.maxUploadMB} MB.`); return; }
  picked = f;
  $("#drop").classList.add("has");
  $("#dropTitle").textContent = f.name;
  $("#dropSub").textContent = fmtSize(f.size) + " — اضغط لتغيير الملف";
  if (!$("#uTitle").value.trim()) $("#uTitle").value = f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").slice(0, 200);
}
function putFile(file, onProgress) {
  return new Promise(async (resolve, reject) => {
    const token = await freshToken();
    const x = new XMLHttpRequest();
    x.open("PUT", `${WORKER}/file`);
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.setRequestHeader("Content-Type", "application/pdf");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} x.status < 300 ? resolve(j) : reject(new Error(j.error || `HTTP ${x.status}`)); };
    x.onerror = () => reject(new Error("network error"));
    x.send(file);
  });
}
async function deleteRemote(key) {
  const token = await freshToken();
  const r = await fetch(`${WORKER}/file/${key}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}
function setProgress(p) { $("#progress").hidden = false; $("#progressBar").style.width = Math.round(p * 100) + "%"; $("#progressTxt").textContent = Math.round(p * 100) + "%"; }

async function submitUpload(e) {
  e.preventDefault();
  if (!picked) { toast("اختر ملف PDF أولاً."); return; }
  const meta = { title: $("#uTitle").value.trim(), level: $("#uLevel").value, branch: $("#uBranch").value, type: $("#uType").value };
  if (meta.title.length < 3) { toast("العنوان قصير جداً."); return; }
  const btn = $("#uBtn"); btn.disabled = true; btn.textContent = "جارٍ الرفع…"; setProgress(0);
  try {
    if (!LIVE) {
      for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 70)); setProgress(i / 10); }
      docs.unshift({ id: Date.now(), ...meta, file_key: null, file_name: picked.name, size_bytes: picked.size, created_at: new Date().toISOString(), _blob: URL.createObjectURL(picked) });
    } else {
      const up = await putFile(picked, setProgress);
      const { data, error } = await sb.from("documents").insert({ ...meta, file_key: up.key, file_name: picked.name, size_bytes: up.size }).select().single();
      if (error) { deleteRemote(up.key).catch(() => {}); throw new Error(error.message); }
      docs.unshift(data);
    }
    toast("✓ تم رفع الملف — أصبح متاحاً للتلاميذ.");
    resetUpload();
    state.level = state.branch = state.type = state.q = ""; $("#q").value = "";
    render();
  } catch (err) {
    console.error(err);
    toast(/admins only|login|expired/.test(err.message) ? "انتهت الجلسة أو الحساب ليس مشرفاً — سجّل الدخول من جديد." : "فشل الرفع: " + err.message, 4500);
  } finally { btn.disabled = false; btn.textContent = "رفع الملف"; setTimeout(() => ($("#progress").hidden = true), 800); }
}
function resetUpload() {
  picked = null; $("#uploadForm").reset(); syncUploadBranches(); $("#file").value = "";
  $("#drop").classList.remove("has"); $("#dropTitle").textContent = "اسحب ملف PDF إلى هنا";
  $("#dropSub").innerHTML = `أو اضغط لاختيار ملف — الحد الأقصى <span id="maxMb">${C.maxUploadMB}</span> MB`;
}
async function removeDoc(id) {
  const d = docs.find((x) => String(x.id) === String(id)); if (!d) return;
  if (!confirm(`حذف «${d.title}» نهائياً؟`)) return;
  try {
    if (LIVE) {
      const { error } = await sb.from("documents").delete().eq("id", d.id);
      if (error) throw new Error(error.message);
      deleteRemote(d.file_key).catch((e) => console.warn("file not deleted from R2", e));
    } else if (d._blob) URL.revokeObjectURL(d._blob);
    docs = docs.filter((x) => x !== d); render(); toast("تم حذف الملف.");
  } catch (err) { toast("تعذّر الحذف: " + err.message); }
}
function updateQuota() {
  if (!isAdmin) return;
  const used = docs.reduce((a, d) => a + (d.size_bytes || 0), 0), quota = C.storageQuotaGB * 1073741824;
  $("#quotaTxt").textContent = `${fmtSize(used)} / ${C.storageQuotaGB} GB`;
  $("#quotaBar").style.width = Math.min(100, Math.max(1, used / quota * 100)) + "%";
}

/* ------------------------------------------------------------- binding */
function bindUI() {
  // theme
  const setIcon = () => ($("#themeBtn").textContent = document.documentElement.dataset.theme === "dark" ? "☀" : "☾");
  setIcon();
  $("#themeBtn").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; localStorage.setItem("ml-theme", t); setIcon(); };
  $("#menuBtn").onclick = () => $("#links").classList.toggle("open");
  $$("#links a").forEach((a) => (a.onclick = () => $("#links").classList.remove("open")));

  // search
  const goSearch = (q) => { state.q = q; $("#q").value = q; render(); $("#library").scrollIntoView({ behavior: "smooth" }); };
  $("#heroSearch").onsubmit = (e) => { e.preventDefault(); goSearch($("#heroQ").value); };
  $("#quick").onclick = (e) => { const b = e.target.closest("[data-q]"); if (b) { $("#heroQ").value = b.dataset.q; goSearch(b.dataset.q); } };
  $("#q").oninput = (e) => { state.q = e.target.value; render(); };
  $("#sort").onchange = (e) => { state.sort = e.target.value; render(); };

  // filters (event delegation)
  $("#numline").onclick = (e) => { const b = e.target.closest(".nl"); if (b) { state.level = b.dataset.level; state.branch = ""; render(); } };
  $("#branches").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { state.branch = b.dataset.branch; render(); } };
  $("#types").onclick = (e) => { const b = e.target.closest(".type"); if (b) { state.type = b.dataset.type; render(); } };
  $("#docs").onclick = (e) => {
    const del = e.target.closest("[data-del]"); if (del) { removeDoc(del.dataset.del); return; }
    const a = e.target.closest("[data-open]");
    if (a && a.getAttribute("href") === "#") { e.preventDefault(); toast("هذا ملف تجريبي — بعد الربط سيفتح ملف PDF الحقيقي."); }
  };

  // login modal
  const open = () => { $("#loginModal").hidden = false; $("#loginErr").hidden = true; setTimeout(() => $("#lEmail").focus(), 50); };
  const close = () => ($("#loginModal").hidden = true);
  $("#loginBtn").onclick = () => (isAdmin ? $("#admin").scrollIntoView({ behavior: "smooth" }) : open());
  $$("[data-close]").forEach((b) => (b.onclick = close));
  $("#loginModal").onclick = (e) => { if (e.target.id === "loginModal") close(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  $("#loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("#loginSubmit"); btn.disabled = true; btn.textContent = "…";
    const err = await login($("#lEmail").value.trim(), $("#lPass").value);
    btn.disabled = false; btn.textContent = "دخول";
    if (err) { $("#loginErr").textContent = err; $("#loginErr").hidden = false; return; }
    close(); $("#lPass").value = "";
    setTimeout(() => { if (isAdmin) { toast("تم الدخول ✓"); $("#admin").scrollIntoView({ behavior: "smooth" }); } }, 400);
  };
  $("#logoutBtn").onclick = logout;

  // upload
  $("#uLevel").onchange = syncUploadBranches;
  $("#file").onchange = (e) => pickFile(e.target.files[0]);
  const drop = $("#drop");
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => pickFile(e.dataTransfer.files[0]));
  $("#uploadForm").onsubmit = submitUpload;
}

/* ---------------------------------------------------------------- start */
async function init() {
  renderStatic(); bindUI(); drawConstruction();
  if (!LIVE) { docs = DEMO.slice(); loading = false; render(); return; }
  render();
  try {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    sb = createClient(C.supabaseUrl, C.supabaseAnonKey);
    // Never await Supabase calls inside this callback (it can lock) — defer them.
    sb.auth.onAuthStateChange((_event, s) => setTimeout(() => onSession(s), 0));
    await loadDocs();
  } catch (err) {
    console.error(err); loading = false; render(); toast("تعذّر الاتصال بالخادم.");
  }
}
init();
