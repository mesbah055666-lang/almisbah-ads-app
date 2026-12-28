/* المصباح إعلانات — استوديو المصباح (لوحة تحكم تعمل من المتصفح).
   كل قالب وعنصر ملف JSON في مستودع المحرك (library/…)، فإضافة القوالب لا تتطلب أي تعديل في الكود.
   الاتصال بـ GitHub يُحفظ على هذا الجهاز فقط (نفس اتصال تطبيق الجوال إن كان على نفس المتصفح). */
'use strict';
const API = 'https://api.github.com', WF = 'misbah.yml';
let cfg = JSON.parse(localStorage.getItem('misbah_cfg') || '{}');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n || 0).toLocaleString('ar-SA');
const RAW = () => `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/main/`;
const ROLES = ['hook', 'hero', 'specs', 'price', 'cta'];
const ROLE_AR = { hook: 'الافتتاحية', hero: 'عرض المنتج', specs: 'المميزات', price: 'السعر', cta: 'الدعوة للشراء' };
const INDUSTRIES = [['sale', 'التخفيضات والعروض'], ['food', 'المنتجات الغذائية'], ['electronics', 'الإلكترونيات'], ['restaurant', 'المطاعم'], ['realestate', 'العقارات'], ['brand', 'العلامات التجارية'], ['cinematic', 'الإعلانات السينمائية'], ['modern', 'التصاميم العصرية']];
const IND_AR = { sale: 'تخفيضات', food: 'أغذية', electronics: 'إلكترونيات', restaurant: 'مطاعم', realestate: 'عقارات', brand: 'علامة تجارية', cinematic: 'سينمائي', modern: 'عصري' };
const indName = k => (INDUSTRIES.find(x => x[0] === k) || [k, k])[1];
const GROUPS = [
  { key: 'ideas', name: 'أفكار الإعلان', types: ['idea'], ico: '✦', desc: 'مواقف وأسئلة حقيقية لاختيار افتتاحية تناسب المنتج' },
  { key: 'ads', name: 'قوالب الإعلانات الكاملة', types: ['ad'], ico: '▤', desc: 'وصفات إعلان متكاملة' },
  { key: 'scenes', name: 'قوالب المشاهد', types: ['scene'], ico: '▣', desc: 'مشاهد مستقلة لكل جزء من الإعلان' },
  { key: 'text', name: 'حركات النصوص', types: ['text_fx'], ico: 'ع', desc: 'طريقة ظهور الكلمات واختفائها' },
  { key: 'product', name: 'حركات المنتجات', types: ['product_fx'], ico: '◈', desc: 'طريقة حركة المنتج' },
  { key: 'transitions', name: 'انتقالات المشاهد', types: ['transition'], ico: '⇄', desc: 'الانتقال بين المشاهد' },
  { key: 'frames', name: 'الإطارات والخلفيات', types: ['background', 'frame'], ico: '▢', desc: 'الخلفيات والحدود' },
  { key: 'fx', name: 'المؤثرات البصرية والصوتية', types: ['overlay', 'sound'], ico: '✦', desc: 'المؤثرات والتصميم الصوتي' },
  { key: 'assets', name: 'الخطوط والأيقونات والعناصر', types: ['font', 'icon', 'graphic'], ico: '◆', desc: 'الطباعة والعناصر الجرافيكية' },
  { key: 'collections', name: 'مجموعات الألوان', types: ['collection'], ico: '◐', desc: 'لوحات متناسقة للنصوص والخلفيات والبطاقات' },
  { key: 'fontsets', name: 'مجموعات الخطوط', types: ['fontset'], ico: 'خ', desc: 'خط للعناوين وخط للنصوص يتناسقان معاً' },
  { key: 'logos', name: 'الشعارات', types: ['logo'], ico: '✪', desc: 'أنماط الشعار وموضعه في الفيديو' },
];
const TYPE_AR = { idea: 'فكرة', fontset: 'مجموعة خطوط', collection: 'مجموعة ألوان', logo: 'شعار', ad: 'قالب إعلان', scene: 'مشهد', text_fx: 'حركة نص', product_fx: 'حركة منتج', transition: 'انتقال', background: 'خلفية', frame: 'إطار', overlay: 'مؤثر بصري', sound: 'مؤثر صوتي', font: 'خط', icon: 'أيقونة', graphic: 'عنصر جرافيكي' };
const PREFIX = { idea: 'idea-', fontset: 'fs-', collection: 'col-', logo: 'logo-', ad: 'ad-', scene: 'sc-', text_fx: 'tx-', product_fx: 'pr-', transition: 'tr-', background: 'bg-', frame: 'fr-', overlay: 'ov-', sound: 'snd-', font: 'font-', icon: 'ic-', graphic: 'gr-' };
const TYPES = Object.keys(TYPE_AR);
const PAGE = 25;
const fam = id => 'LIB-' + id;
const FONTS_LOADED = {};
async function loadFontFace(id) {   // draws the sample in the real font files from the library
  if (!id || FONTS_LOADED[id]) return; const it = await loadItem(id); if (!it) return;
  const faces = it.faces || (it.file ? [{ src: it.file }] : []);
  await Promise.all(faces.map(f => { const ff = new FontFace(fam(id), `url(${/^https?:/.test(f.src) ? f.src : RAW() + f.src})`, { weight: String(f.weight || 400), ...(f.range ? { unicodeRange: f.range } : {}) }); return ff.load().then(x => document.fonts.add(x)).catch(() => null); }));
  FONTS_LOADED[id] = 1;
}
const cRGB = c => [1, 3, 5].map(i => parseInt(String(c || '#000000').slice(i, i + 2), 16) || 0);
const cLum = c => { const [r, g, b] = cRGB(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const cContrast = (a, b) => { const x = cLum(a), y = cLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const mixC = (a, b, t) => { const A = cRGB(a), B = cRGB(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// reads colours from a Color Hunt / Coolors link or any list of codes, and gives each element a colour that reads well
function paletteFrom(txt) {
  txt = String(txt || ''); const out = [];
  const url = txt.match(/(?:colorhunt\.co\/palette|coolors\.co(?:\/palette)?)\/([0-9a-f-]+)/i);
  if (url) { const h = url[1].replace(/-/g, ''); for (let i = 0; i + 6 <= h.length; i += 6) out.push('#' + h.slice(i, i + 6)); }
  else (txt.match(/rgba?\([^)]*\)|#?\b[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || []).forEach(t => { const v = normHex(t); if (v) out.push(v); });
  const cs = [...new Set(out.map(c => c.toLowerCase()))]; if (cs.length < 2) return null;
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const lum = c => { const [r, g, b] = rgb(c).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const sat = c => { const v = rgb(c), mx = Math.max(...v), mn = Math.min(...v); return mx === 0 ? 0 : (mx - mn) / mx; };
  const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const byL = [...cs].sort((a, b) => lum(a) - lum(b)), dark = byL[0], light = byL[byL.length - 1];
  const darkBg = cs.reduce((n, c) => n + (lum(c) < .25), 0) >= cs.length / 2 || lum(dark) < .05;
  const bg = darkBg ? dark : light, bg2 = cs.length > 2 ? (darkBg ? byL[1] : byL[byL.length - 2]) : bg;
  const rest = cs.filter(c => c !== bg && c !== bg2).sort((a, b) => sat(b) - sat(a));
  const acc = rest[0] || (darkBg ? light : dark), acc2 = rest[1] || acc;
  const ink = darkBg ? (con(light, bg) >= 4.5 ? light : '#ffffff') : (con(dark, bg) >= 4.5 ? dark : '#111111');
  const head = [acc, acc2, ink].find(c => con(c, bg) >= 3) || ink;
  return { acc, acc2, bg, bg2, ink, head, card: darkBg ? (lum(light) > .7 ? light : '#ffffff') : '#ffffff', card_ink: lum(dark) < .1 ? dark : '#111111', tx1: acc, tx2: acc2 };
}
// accepts #abc, abc, #aabbcc, aabbcc, rgb(1,2,3) and returns #aabbcc, or '' when it is not a colour
const normHex = t => { t = String(t || '').trim(); let m = t.match(/^rgba?\(\s*(\d+)\D+(\d+)\D+(\d+)/i); if (m) return '#' + m.slice(1, 4).map(x => Math.min(255, +x).toString(16).padStart(2, '0')).join('');
  t = t.replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(t)) t = t.split('').map(c => c + c).join(''); if (/^[0-9a-f]{8}$/i.test(t)) t = t.slice(0, 6); return /^[0-9a-f]{6}$/i.test(t) ? '#' + t.toLowerCase() : ''; };
const COLF = [['acc', 'اللون الأساسي (الأزرار والألواح)'], ['acc2', 'اللون المساعد (التمييز واللمعات)'], ['head', 'لون العناوين', 1], ['ink', 'لون النصوص', 1],
  ['bg', 'لون الخلفية', 1], ['bg2', 'لون الخلفية الثاني (للتدرّج)', 1], ['card', 'لون البطاقات', 1], ['card_ink', 'لون نص البطاقات', 1], ['tx1', 'لون الانتقال الأول', 1], ['tx2', 'لون الانتقال الثاني', 1]];
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const nameOf = it => it.name || it.name_en || it.id;

// ------------------------------------------------------------------ أدوات الواجهة
function toast(msg, err) { $$('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 4500); }
function b64enc(str) { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
async function fileB64(f) { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
function modal(html) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'modal'; d.innerHTML = `<div class="in">${html}</div>`; document.body.appendChild(d);
    d.onclick = e => { if (e.target === d) { d.remove(); res(null); } };
    $$('[data-v]', d).forEach(b => b.onclick = () => { const vals = {}; $$('input,select,textarea', d).forEach(x => vals[x.id || x.name] = x.type === 'checkbox' ? x.checked : x.value); d.remove(); res({ v: b.dataset.v, ...vals }); });
  });
}
const confirmBox = (title, msg, ok = 'متابعة', danger) => modal(`<h4>${esc(title)}</h4>${msg ? `<div class="hint" style="margin:0">${esc(msg)}</div>` : ''}<div class="row"><button class="btn ${danger ? 'bad' : ''}" data-v="yes">${esc(ok)}</button><button class="btn sec" data-v="no">إلغاء</button></div>`).then(r => r && r.v === 'yes');
const content = () => $('#content');
function frame(title, crumbs, top = '') { $('#ttl').textContent = title; $('#crumbs').innerHTML = crumbs || ''; $('#topact').innerHTML = top; $('#actions').innerHTML = ''; document.title = `${title} — استوديو المصباح`; }
const loading = msg => `<div class="loading"><div class="spin"></div>${esc(msg || 'جارٍ التحميل…')}</div>`;

// ------------------------------------------------------------------ GitHub
const repoPath = () => `/repos/${cfg.owner}/${cfg.repo}`;
async function gh(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('مفتاح GitHub غير صالح أو منتهي الصلاحية.');
  if (!r.ok) throw new Error(`تعذّر الاتصال بـ GitHub (${r.status}): ${(await r.text()).slice(0, 140)}`);
  return r.status === 204 ? {} : r.json();
}
async function raw(path) {
  const r = await fetch(`${API}${repoPath()}/contents/${path}?ref=main&t=${Date.now()}`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('مفتاح GitHub غير صالح أو منتهي الصلاحية.');
  if (!r.ok) throw new Error(`تعذّرت قراءة ${path} (${r.status})`);
  return r.text();
}
const dispatch = (action, id = '', arg = '') => gh(`${repoPath()}/actions/workflows/${WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { action, id: String(id), arg: String(arg) } }) });

/* حفظ أي عدد من الملفات في عملية حفظ (commit) واحدة. files: [{path, content | base64, delete}] */
async function commitFiles(files, message) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh(`${repoPath()}/git/ref/heads/main`);
    const head = await gh(`${repoPath()}/git/commits/${ref.object.sha}`);
    const tree = [];
    for (const f of files) {
      if (f.delete) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
      const blob = await gh(`${repoPath()}/git/blobs`, { method: 'POST', body: JSON.stringify({ content: f.base64 || b64enc(f.content), encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const t = await gh(`${repoPath()}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
    const c = await gh(`${repoPath()}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [ref.object.sha] }) });
    try { await gh(`${repoPath()}/git/refs/heads/main`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) }); return c; }
    catch (e) { if (!/422|409/.test(e.message) || attempt === 2) throw e; }
  }
}

// ------------------------------------------------------------------ إعدادات المحرك (data/settings.json)
async function getSettings() { return JSON.parse(await raw('data/settings.json') || '{}'); }
async function saveSettings(patch, msg) {
  const cur = await getSettings(); const next = { ...cur, ...patch };
  await commitFiles([{ path: 'data/settings.json', content: JSON.stringify(next, null, 1) }], msg || 'studio: settings'); return next;
}

// ------------------------------------------------------------------ بيانات المكتبة
let IDX = null; const PACK = {}, ITEM = {};
async function loadIndex(force) {
  if (IDX && !force) return IDX;
  const t = await raw('library/index.json');
  IDX = t ? JSON.parse(t) : { version: 1, items: [] };
  return IDX;
}
const byId = id => (IDX.items || []).find(x => x.id === id);
const ofType = t => (IDX.items || []).filter(x => x.type === t);
async function loadItem(id) {
  if (ITEM[id]) return ITEM[id];
  const e = byId(id); if (!e) return null;
  if (e.src.includes('/packs/')) {
    if (!PACK[e.src]) PACK[e.src] = JSON.parse(await raw(e.src) || '{"items":[]}');
    const it = (PACK[e.src].items || []).find(x => x.id === id); if (it) ITEM[id] = it; return it;
  }
  const t = await raw(e.src); if (!t) return null; ITEM[id] = JSON.parse(t); return ITEM[id];
}
const META = ['id', 'type', 'name', 'name_en', 'colors', 'suits', 'file', 'tags', 'industry', 'roles', 'desc', 'legacy', 'kind', 'keywords', 'family', 'author', 'updated'];
function entryOf(it, src) { const e = {}; META.forEach(k => { if (it[k] !== undefined) e[k] = it[k]; }); e.src = src; return e; }
function indexWith(changes) {
  const items = (IDX.items || []).filter(x => !changes.some(c => c.id === x.id) && x.src !== '__draft');
  changes.forEach(c => { if (c.entry) items.push(c.entry); });
  return { version: 1, updated: new Date().toISOString(), count: items.length, items };
}
async function saveItems(items, message) {
  await loadIndex(true);
  const files = [], changes = [];
  for (const it of items) {
    it.updated = new Date().toISOString().slice(0, 10);
    const path = `library/items/${it.type}/${it.id}.json`;
    files.push({ path, content: JSON.stringify(it, null, 1) }); changes.push({ id: it.id, entry: entryOf(it, path) }); ITEM[it.id] = it;
  }
  const idx = indexWith(changes);
  files.push({ path: 'library/index.json', content: JSON.stringify(idx) });
  await commitFiles(files, message); IDX = idx;
}
async function packHas(id) {
  const list = await gh(`${repoPath()}/contents/library/packs?ref=main`) || [];
  for (const f of list) { if (!f.name.endsWith('.json')) continue; const p = PACK[f.path] || (PACK[f.path] = JSON.parse(await raw(f.path) || '{"items":[]}')); if ((p.items || []).some(x => x.id === id)) return true; }
  return false;
}
async function removeItem(it) {
  await loadIndex(true);
  const path = `library/items/${it.type}/${it.id}.json`, e = byId(it.id), files = [];
  if (e && e.src === path && !(await packHas(it.id))) files.push({ path, delete: true });
  else files.push({ path, content: JSON.stringify({ id: it.id, type: it.type, disabled: true }) });
  const idx = indexWith([{ id: it.id, entry: null }]); files.push({ path: 'library/index.json', content: JSON.stringify(idx) });
  await commitFiles(files, `studio: remove ${it.id}`); IDX = idx; delete ITEM[it.id];
}

// ------------------------------------------------------------------ المعاينة الحية (نفس محرك الفيديو)
let RT = null;
async function runtime() {
  if (RT) return RT;
  const [css, base, comp, page] = await Promise.all(['engine/template/base.css', 'engine/template/base.js', 'engine/template/compose.js', 'engine/template/compose.html'].map(raw));
  const extra = (page || '').match(/<style>([\s\S]*?)<\/style>/); RT = { css, base, comp, extra: extra ? extra[1] : '' }; return RT;
}
let SAMPLE = null;
async function sample() {
  if (SAMPLE) return SAMPLE;
  let img = null, name = 'BRAVE TAB T4 LITE', price = 530;
  try {
    const c = JSON.parse(await raw('data/catalog.json') || '{}'); const ps = Object.values(c.products || {}).filter(p => (p.images || []).length);
    if (ps.length) { const p = ps[Math.floor(Math.random() * Math.min(ps.length, 30))]; img = p.images; name = p.name; price = p.price || price; }
  } catch (e) { }
  if (!img) img = ['data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect x="90" y="40" width="420" height="720" rx="60" fill="#3a3a3a"/><rect x="115" y="80" width="370" height="640" rx="36" fill="#d6d6d6"/><circle cx="300" cy="400" r="120" fill="#9a9a9a"/></svg>')];
  SAMPLE = { img, name: name.slice(0, 40), price }; return SAMPLE;
}
const T0 = { hook: [0, 2.6], hero: [2.6, 3.4], specs: [6, 3], price: [9, 3.2], cta: [12.2, 3.4] };
async function resolveRecipe(rec) {
  const get = async (id, kind) => { if (!id) return null; const it = await loadItem(id); return it && it.type === kind ? it : null; };
  const plan = { scenes: {}, extra: {} };
  for (const r of ROLES) { const s = (rec.scenes || {})[r] || {}; plan.scenes[r] = { scene: await get(s.scene, 'scene'), text_fx: await get(s.text_fx, 'text_fx'), product_fx: await get(s.product_fx, 'product_fx'), bg: await get(s.bg, 'background'), params: s.params || {} }; }
  plan.bg = await get(rec.bg, 'background'); plan.frame = await get(rec.frame, 'frame');
  plan.overlays = (await Promise.all((rec.overlays || []).map(o => get(o, 'overlay')))).filter(Boolean);
  plan.transitions = await Promise.all((rec.transitions || []).slice(0, 4).map(o => get(o, 'transition')));
  plan.fonts = {};
  for (const k of ['head', 'body']) { const f = await get((rec.fonts || {})[k], 'font'); if (f && f.faces) plan.fonts[k] = { family: f.family, faces: f.faces.map(x => ({ ...x, src: RAW() + x.src })) }; }
  plan.palette = { ...(rec.palette || {}) }; plan.palette.ink = (plan.bg && plan.bg.ink) || rec.ink || plan.palette.ink || '#ffffff';
  plan.assets = {}; plan.icon_keys = [];
  for (const e of [...ofType('icon'), ...ofType('graphic')].slice(0, 400)) { const it = await loadItem(e.id); if (it && it.svg) plan.assets[it.id] = it.svg; if (it && it.keywords) plan.icon_keys.push([it.id, it.keywords]); }
  for (const r of ROLES) if (!plan.scenes[r].scene) { const any = ofType('scene').find(x => (x.roles || []).includes(r)); if (any) plan.scenes[r].scene = await loadItem(any.id); }
  for (const k of ['text_fx', 'product_fx']) for (const r of ROLES) if (!plan.scenes[r][k]) { const any = ofType(k)[0]; if (any) plan.scenes[r][k] = await loadItem(any.id); }
  if (!plan.bg) { const any = ofType('background')[0]; if (any) plan.bg = await loadItem(any.id); }
  return plan;
}
async function defaultRecipe() {
  const ads = ofType('ad').filter(a => !a.legacy); const pick = ads.find(a => a.id === 'ad-tech-blue') || ads[0];
  const a = pick ? await loadItem(pick.id) : null;
  return JSON.parse(JSON.stringify(a || { scenes: {} }));
}
async function previewRecipe(it) {
  if (it.type === 'ad') return { rec: JSON.parse(JSON.stringify(it)), from: 0, to: 15.6 };
  const rec = await defaultRecipe(); rec.scenes = rec.scenes || {};
  const set = (k, v) => ROLES.forEach(r => { rec.scenes[r] = rec.scenes[r] || {}; rec.scenes[r][k] = v; });
  switch (it.type) {
    case 'scene': { const role = (it.roles || ['hero'])[0] || 'hero'; rec.scenes[role] = rec.scenes[role] || {}; rec.scenes[role].scene = it.id; return { rec, from: Math.max(0, T0[role][0] - .2), to: T0[role][0] + T0[role][1] }; }
    case 'text_fx': set('text_fx', it.id); return { rec, from: 0, to: 6 };
    case 'product_fx': set('product_fx', it.id); return { rec, from: 2.4, to: 6 };
    case 'transition': rec.transitions = [it.id, it.id, it.id, it.id]; return { rec, from: 1.6, to: 3.6 };
    case 'background': rec.bg = it.id; return { rec, from: 0, to: 6 };
    case 'frame': rec.frame = it.id; return { rec, from: 0, to: 6 };
    case 'overlay': rec.overlays = [it.id]; return { rec, from: 0, to: 6 };
    case 'font': rec.fonts = { head: it.id, body: it.id }; return { rec, from: 0, to: 6 };
    case 'fontset': rec.fonts = { ...(it.fonts || {}) }; return { rec, from: 0, to: 15.6 };
    case 'collection': { const c = it.colors || {}; rec.palette = { acc: c.acc, acc2: c.acc2, head: c.head, card: c.card, card_ink: c.card_ink, tx: (c.tx || []).length ? c.tx : [c.acc, c.acc2].filter(Boolean), bg: c.bg, bg2: c.bg2, fixed: true }; if (c.ink) rec.ink = c.ink;
      const mode = it.bg_mode || 'palette'; if (c.acc && !c.bg) { rec.palette.bg = mixC(c.acc, '#000000', .75); rec.palette.bg2 = mixC(c.acc, '#000000', .45); } const pb = ofType('background').filter(e => /^bg-palette/.test(e.id)).map(e => e.id); if (mode !== 'library' && pb.length && (mode === 'palette' || !(it.backgrounds || []).length || Math.random() < .5)) { rec.bg = pb[Math.floor(Math.random() * pb.length)];
        const P = rec.palette, mid = mixC(P.bg, P.bg2 || P.bg, .5), light = cLum(mid) > .4;   // the same readability fixes the video engine makes
        rec.ink = rec.ink && cContrast(rec.ink, mid) >= 3 ? rec.ink : (light ? '#16161d' : '#ffffff'); rec.light = light;
        if (P.head && cContrast(P.head, mid) < 2.5) delete P.head; if (P.card && P.card_ink && cContrast(P.card, P.card_ink) < 3.5) delete P.card_ink;
        rec.fonts = { ...(rec.fonts || {}), ...(it.fonts || {}) }; if (it.overlays && it.overlays[0]) rec.overlays = [it.overlays[0]]; return { rec, from: 0, to: 15.6 }; } rec.fonts = { ...(rec.fonts || {}), ...(it.fonts || {}) }; if ((it.backgrounds || [])[0]) rec.bg = it.backgrounds[Math.floor(Math.random() * it.backgrounds.length)]; if ((it.overlays || [])[0]) rec.overlays = [it.overlays[0]]; return { rec, from: 0, to: 15.6 }; }
  }
  return null;
}
let previewStop = null;
async function preview(box, it) {
  if (previewStop) { previewStop(); previewStop = null; }
  box.innerHTML = `<div class="loading" style="color:#cfd2ff;justify-content:center;padding-top:70%"><div class="spin"></div>جارٍ تجهيز المعاينة…</div>`;
  const pr = await previewRecipe(it); if (!pr) { box.innerHTML = ''; return null; }
  if (pr.rec.legacy) { box.innerHTML = '<div class="empty" style="color:#cfd2ff;padding-top:60%">هذا من القوالب الأصلية، ويمكن معاينته من خلال «تجربة في إعلان حقيقي».</div>'; return null; }
  const [rt, sm] = await Promise.all([runtime(), sample()]);
  const plan = await resolveRecipe(pr.rec);
  const scenes = {}; ROLES.forEach(r => scenes[r] = T0[r]);
  const ad = { scenes, total: 15.6, hook: ['منتج *جديد*', 'وصل الآن'], words: ['جديد', 'أصلي', 'ضمان', 'توصيل'], title: sm.name, subtitle: 'متوفر الآن في المتجر',
    specs: [{ label: 'شاشة', value: '10.1"' }, { label: 'ذاكرة', value: '64GB' }, { label: 'بطارية', value: '6000mAh' }, { label: 'شبكة', value: '4G' }],
    end: ['لا *تفوّته*', 'اطلبه اليوم'], imgs: sm.img.slice(0, 3), seed: 7, price_value: sm.price, price_text: String(sm.price), old_price: '', tamara: true, limited: false,
    labels: { specs_title: 'المواصفات', price_title: 'والسعر؟', price_note: 'شامل الضريبة', installment: 'ويمكن تقسيطه', cta: 'اطلبه الآن' }, cta: 'اطلبه الآن',
    brand: 'متجر المصباح الأزرق', url: 'bluem.co', logo: { src: RAW() + 'library/assets/logos/misbah-classic.png', style: 'card', pos: 'tr', size: 'm' }, transitions: false, accent: plan.palette.acc || '#3120ff', accent2: plan.palette.acc2 || '#4fe3ff', plan };
  const doc = `<!DOCTYPE html><html lang="ar"><head><meta charset="utf-8"><base href="${RAW()}engine/template/"><style>${rt.css}</style><style>${rt.extra}</style></head><body><div id="cam" class="a"></div><script>${rt.base}<\/script><script>${rt.comp}<\/script></body></html>`;
  box.innerHTML = ''; const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts allow-same-origin'); box.appendChild(fr);
  const fit = () => { fr.style.transform = `scale(${box.clientWidth / 1080})`; }; fit(); window.addEventListener('resize', fit);
  fr.srcdoc = doc; await new Promise(r => fr.onload = r);
  const w = fr.contentWindow;
  try { await w.setup(ad); } catch (e) { toast('خطأ في المعاينة: ' + e.message, 1); }
  let run = true, t0 = performance.now(), paused = false, tt = pr.from;
  const loop = () => { if (!run) return; if (!paused) tt = pr.from + ((performance.now() - t0) / 1000) % (pr.to - pr.from + .6); try { w.render(Math.min(tt, pr.to)); } catch (e) { } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  previewStop = () => { run = false; window.removeEventListener('resize', fit); };
  return { restart: () => { t0 = performance.now(); paused = false; }, toggle: () => { paused = !paused; if (!paused) t0 = performance.now() - (tt - pr.from) * 1000; return paused; } };
}
function playSound(it) {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  if (it.kind === 'file' && it.file) { new Audio(RAW() + it.file).play(); return; }
  if (it.kind === 'pack') { [0, .35, .7, 1.1].forEach((t, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = [180, 600, 900, 1300][i]; o.connect(g); g.connect(ac.destination); const s = ac.currentTime + t; g.gain.setValueAtTime(.3, s); g.gain.exponentialRampToValueAtTime(.001, s + .25); o.start(s); o.stop(s + .3); }); return; }
  for (const l of it.layers || []) {
    const st = ac.currentTime + (+l.start || 0), d = +l.dur || .3, g = ac.createGain(); let src;
    if (l.wave === 'noise') { const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; src = ac.createBufferSource(); src.buffer = b; }
    else { src = ac.createOscillator(); src.type = { saw: 'sawtooth', tri: 'triangle' }[l.wave] || l.wave || 'sine'; src.frequency.setValueAtTime(+l.f0 || 440, st); src.frequency.exponentialRampToValueAtTime(Math.max(20, +l.f1 || +l.f0 || 440), st + d); }
    let node = src;
    if (l.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200 + l.lp * 6000; node.connect(f); node = f; }
    if (l.hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 200 + l.hp * 6000; node.connect(f); node = f; }
    node.connect(g); g.connect(ac.destination);
    const a = +l.attack || .004; g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime((+l.gain || .5) * .8, st + a); g.gain.setTargetAtTime(0.0001, st + a, 1 / Math.max(.5, +l.decay || 8));
    src.start(st); src.stop(st + d + .05);
  }
}

// ------------------------------------------------------------------ قوالب البداية للعناصر الجديدة
const STARTERS = {
  idea: { requires: 'عام', keywords: [], desc: '' },
  fontset: { fonts: { head: 'font-readex-pro', body: 'font-tajawal' }, tags: [] },
  collection: { colors: { acc: '#3120ff', acc2: '#4fe3ff', bg: '#0b0930', bg2: '#2a1f9e', ink: '#ffffff', head: '#4fe3ff', card: '#ffffff', card_ink: '#14123a', tx: ['#3120ff', '#4fe3ff'] }, bg_mode: 'palette', fonts: { head: 'font-tajawal', body: 'font-tajawal' }, backgrounds: [], overlays: [] },
  scene: { roles: ['hero'], params: {}, css: '.X .title{color:var(--ink);font-family:var(--fh)}', code:
`// المشهد: يرسم جزءاً واحداً من الإعلان. api يوفّر البيانات والأدوات.
// api.A: بيانات الإعلان (title, subtitle, hook, specs, price_text, end, cta, brand, url, labels)
// api.text(node, text, {at}): يحرّك النص بحركة النص المختارة
// api.product(node, {img, at}): يعرض المنتج بحركة المنتج المختارة
// api.on((t, lt) => {...}): يعمل في كل إطار. t زمن الإعلان، lt الزمن منذ بداية المشهد
const {A, el, text, product, s, d, on, sfx, fit} = api;
const t1 = el('div', 'a big title'); t1.style.top = '300px';
text(t1, A.title, {at: s + .3}); fit(t1, 96, 46, 14);
const box = el('div', 'a'); Object.assign(box.style, {left: '140px', top: '560px', width: '800px', height: '900px'});
product(box, {at: s + .1});
sfx(s + .1, 'whoosh', .6);` },
  text_fx: { params: { stagger: .07, dur: .5 }, code: `// n: كلمة أو سطر. q من 0 إلى 1 أثناء الدخول، x من 0 إلى 1 أثناء الخروج، i رقم الكلمة، P المعاملات، t الزمن\nconst e = eo(q);\nS(n, e * (1 - x), \`translateY(\${(1 - e) * 80}px) scale(\${.8 + .2 * e})\`);` },
  product_fx: { params: { dur: .8 }, code: `// n: غلاف المنتج. q من 0 إلى 1 أثناء الدخول، lt الثواني منذ ظهوره، x من 0 إلى 1 أثناء الخروج\nconst e = back(q);\nS(n, cl(q * 3) * (1 - x), \`translateY(\${(1 - e) * 300 + Math.sin(lt * 2) * 12}px) scale(\${.7 + .3 * e})\`);` },
  transition: { code: `// أعِد دالة للزمن. c لحظة الانتقال، col لون من ألوان الإعلان. غطِّ الشاشة حول اللحظة c\nconst {el} = api; const d = el('div', 'a'); Object.assign(d.style, {inset: 0, background: col});\nreturn t => { const a = eio(p(t, c - .3, .3)), b = eio(p(t, c, .3)); d.style.transform = \`translateX(\${(1 - a) * 1100 - b * 1100}px)\`; };` },
  background: { code: `// خلفية كاملة خلف جميع المشاهد. أعِد دالة للزمن للحركة\nconst {el, root} = api; root.style.background = 'linear-gradient(180deg,var(--acc),#000)';\nconst g = el('div', 'a'); Object.assign(g.style, {inset: 0, background: 'radial-gradient(circle at 50% 40%,var(--acc2),transparent 60%)', opacity: .5});\nreturn t => g.style.transform = \`scale(\${1 + .05 * Math.sin(t)})\`;` },
  frame: { code: `// يُرسم فوق المشاهد (حدود، أشرطة، شارات)\nconst {el} = api; const d = el('div', 'a'); Object.assign(d.style, {left: '30px', top: '30px', width: '1020px', height: '1860px', border: '4px solid var(--acc2)', borderRadius: '40px'});\nreturn t => d.style.opacity = .6 + .4 * Math.sin(t * 2);` },
  overlay: { code: `// مؤثر بصري فوق كل شيء (جزيئات، إضاءة، حبيبات)\nconst {el} = api; const ps = [];\nfor (let i = 0; i < 30; i++) { const d = el('div', 'a'); Object.assign(d.style, {width: '8px', height: '8px', borderRadius: '50%', background: '#fff'}); ps.push([d, rnd(i) * 1080, rnd(i + 1) * 1920]); }\nreturn t => ps.forEach(([d, x, y]) => d.style.transform = \`translate(\${x}px,\${(y - t * 100) % 1920}px)\`);` },
  sound: { kind: 'synth', replaces: 'whoosh', layers: [{ wave: 'noise', dur: .4, attack: .2, decay: 6, gain: .5, lp: .3 }] },
  font: { family: '', faces: [] }, icon: { keywords: [], svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>' },
  graphic: { svg: '<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><circle cx="100" cy="100" r="90" fill="currentColor"/></svg>' },
  ad: { industry: [], palette: { acc: '#3120ff', acc2: '#4fe3ff' }, fonts: { head: 'font-cairo', body: 'font-cairo' }, bg: 'bg-aurora', frame: null, overlays: [], transitions: ['tr-iris', 'tr-tiles', 'tr-flash', 'tr-split'], sounds: ['snd-pack-punchy'], music: 'trap',
    scenes: { hook: { scene: 'sc-hook-big', text_fx: 'tx-rise', product_fx: 'pr-float' }, hero: { scene: 'sc-hero-center', text_fx: 'tx-rise', product_fx: 'pr-float' }, specs: { scene: 'sc-specs-chips', text_fx: 'tx-pop', product_fx: 'pr-float' }, price: { scene: 'sc-price-card', text_fx: 'tx-pop', product_fx: 'pr-float' }, cta: { scene: 'sc-cta-button', text_fx: 'tx-rise', product_fx: 'pr-float' } } },
};

// ------------------------------------------------------------------ القائمة الجانبية
function sidebar(active) {
  const cnt = g => IDX ? (IDX.items || []).filter(e => g.types.includes(e.type)).length : '';
  $('#side').innerHTML = `<div class="brand"><img src="logo.png" alt=""><div><b>استوديو المصباح</b><span>المصباح إعلانات</span></div></div>
  <nav class="nav">
    <a href="#" class="${active === 'home' ? 'on' : ''}"><span class="ico">⌂</span>نظرة عامة</a>
    <div class="sec">المكتبات</div>
    ${GROUPS.map(g => `<a href="#lib/${g.key}" class="${active === g.key ? 'on' : ''}"><span class="ico">${g.ico}</span>${g.name}<span class="cnt">${cnt(g)}</span></a>`).join('')}
    <div class="sec">الأدوات</div>
    <a href="#import" class="${active === 'import' ? 'on' : ''}"><span class="ico">⭳</span>استيراد</a>
    <a href="#export" class="${active === 'export' ? 'on' : ''}"><span class="ico">⭱</span>تصدير</a>
    <a href="#settings" class="${active === 'settings' ? 'on' : ''}"><span class="ico">⚙</span>إعدادات الاتصال</a>
    <a href="./index.html"><span class="ico">↩</span>العودة إلى التطبيق</a>
  </nav>
  <div class="who">${cfg.owner ? `متصل بالمستودع<br><span class="code-id">${esc(cfg.owner)}/${esc(cfg.repo)}</span>` : 'غير متصل'}</div>`;
}

// ------------------------------------------------------------------ نظرة عامة
async function homePage() {
  frame('نظرة عامة', 'استوديو المصباح');
  content().innerHTML = loading('جارٍ تحميل المكتبات…');
  await loadIndex(); sidebar('home');
  const items = IDX.items || [];
  const byInd = INDUSTRIES.map(([k, n]) => [n, items.filter(e => e.type === 'ad' && (e.industry || []).includes(k)).length]);
  const mx = Math.max(1, ...byInd.map(x => x[1]));
  const own = items.filter(e => (e.src || '').includes('/items/')).length;
  const recent = items.filter(e => e.updated).sort((a, b) => (b.updated || '').localeCompare(a.updated || '')).slice(0, 8);
  frame('نظرة عامة', 'استوديو المصباح', '<a class="btn" href="#new">+ إضافة عنصر</a>');
  content().innerHTML = `
  <div class="stats">${GROUPS.map(g => `<div class="stat" data-go="#lib/${g.key}"><div class="n">${num(items.filter(e => g.types.includes(e.type)).length)}</div><div class="t">${g.name}</div><div class="d">${g.desc}</div></div>`).join('')}</div>
  <div class="two">
    <div class="card"><h3>قوالب الإعلانات حسب المجال</h3><div class="bars">${byInd.map(([n, c]) => `<div class="b"><span>${n}</span><div class="tr"><div class="fl" style="width:${c / mx * 100}%"></div></div><b>${num(c)}</b></div>`).join('')}</div></div>
    <div class="card"><h3>ملخص المكتبة</h3>
      <table><tr><td>إجمالي العناصر</td><td><b>${num(items.length)}</b></td></tr><tr><td>عناصر أضفتها أو عدّلتها</td><td><b>${num(own)}</b></td></tr><tr><td>آخر تحديث للفهرس</td><td><b>${esc((IDX.updated || '').slice(0, 16).replace('T', ' '))}</b></td></tr></table>
      <div class="hint" style="margin:14px 0 0">يركّب المحرك كل إعلان من هذه المكتبات تلقائياً، ويختار ما يناسب مجال المنتج ونبرة النص. تُضبط طريقة التركيب من إعدادات التطبيق.</div>
      <div class="row" style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><a class="btn sec" href="#import">استيراد حزمة</a><a class="btn sec" href="#export">تصدير المكتبة</a><button class="btn sec" id="reidx">إعادة بناء الفهرس</button></div>
    </div>
  </div>
  <div class="card tbl"><div style="padding:16px 18px 6px"><h3 style="margin:0">آخر التعديلات</h3></div>${recent.length ? table(recent) : '<div class="empty">لا توجد تعديلات بعد.</div>'}</div>`;
  $$('[data-go]').forEach(b => b.onclick = () => location.hash = b.dataset.go);
  bindRows(); $('#reidx').onclick = reindex;
}
async function reindex() { try { await dispatch('lib_index'); toast('بدأت إعادة بناء الفهرس، وتستغرق قرابة دقيقة.'); } catch (e) { toast(e.message, 1); } }

// ------------------------------------------------------------------ صفحة المكتبة
// Keep imported colours out of inline styles until they are validated.
function paletteStrips(entry) {
  const c = entry.colors || {};
  const colors = [c.bg, c.acc, c.acc2, c.ink, c.card, c.card_ink, c.bg2, c.head];
  return [...new Set(colors.filter(v => /^#[a-f0-9]{6}$/i.test(v)).map(v => v.toUpperCase()))].slice(0, 4);
}

function paletteGallery(entries) {
  return `<div class="paletteGallery">${entries.map(entry => {
    const colors = paletteStrips(entry);
    const swatches = colors.map(hex => {
      const ink = cContrast(hex, '#ffffff') >= 4.5 ? '#ffffff' : '#10101b';
      return `<button type="button" data-copy="${hex}" aria-label="نسخ ${hex}" style="background:${hex};color:${ink}"><bdi>${hex}</bdi></button>`;
    }).join('');
    return `<article class="paletteTile">
      <div class="paletteBars">${swatches || '<span>ألوان تلقائية</span>'}</div>
      <a href="#item/${encodeURIComponent(entry.id)}"><strong>${esc(nameOf(entry))}</strong><span>معاينة ←</span></a>
    </article>`;
  }).join('')}</div>`;
}

function bindGallery() {
  $$('[data-copy]').forEach(button => button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      toast('تم نسخ ' + button.dataset.copy);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(button);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      toast('انسخ الرمز المحدّد ' + button.dataset.copy);
    }
  });
}

const LS = {};
function table(list) {
  return `<table><thead><tr><th style="width:44px"></th><th>الاسم</th><th class="hide-sm">المعرّف</th><th>النوع</th><th class="hide-sm">المجالات / الأجزاء</th><th class="hide-sm">الأسلوب</th><th>المصدر</th><th class="hide-sm">آخر تحديث</th></tr></thead><tbody>
  ${list.map(e => `<tr class="row" data-id="${esc(e.id)}"><td>${e.type === 'collection' && e.colors ? `<span class="ti" style="background:linear-gradient(135deg,${[e.colors.bg, e.colors.acc, e.colors.acc2, e.colors.head || e.colors.ink].filter(Boolean).map((c, i, a) => `${esc(c)} ${i * 100 / a.length}% ${(i + 1) * 100 / a.length}%`).join(',')})"></span>` : e.type === 'logo' && e.file ? `<span class="ti" style="background:#fff;border:1px solid var(--line)"><img src="${RAW()}${esc(e.file)}" style="max-width:30px;max-height:30px"></span>` : `<span class="ti">${(GROUPS.find(g => g.types.includes(e.type)) || {}).ico || '◆'}</span>`}</td>
    <td class="nm"><b>${esc(nameOf(e))}</b>${e.type === 'idea' ? `<small>${esc(e.desc)}</small>` : e.name_en && e.name_en !== e.name ? `<small>${esc(e.name_en)}</small>` : ''}</td>
    <td class="hide-sm"><span class="code-id">${esc(e.id)}</span></td><td>${TYPE_AR[e.type]}</td>
    <td class="hide-sm">${e.roles ? e.roles.map(r => `<span class="tag">${ROLE_AR[r]}</span>`).join('') : (e.industry || []).map(i => `<span class="tag">${indName(i)}</span>`).join('') || '—'}</td>
    <td class="hide-sm">${(e.tags || []).slice(0, 3).map(t => `<span class="tag">${esc(t)}</span>`).join('') || '—'}</td>
    <td>${e.legacy ? '<span class="badge leg">أصلي</span>' : (e.src || '').includes('/items/') ? '<span class="badge own">مخصص</span>' : '<span class="badge core">أساسي</span>'}</td>
    <td class="hide-sm">${esc(e.updated || '—')}</td></tr>`).join('')}</tbody></table>`;
}
function bindRows() { $$('tr.row').forEach(r => r.onclick = () => location.hash = '#item/' + r.dataset.id); }

async function libPage(key) {
  const g = GROUPS.find(x => x.key === key) || GROUPS[0];
  const st = LS[key] = LS[key] || { q: '', ind: '', tag: '', type: '', page: 1 };
  frame(g.name, `<a href="#">الاستوديو</a> / المكتبات`);
  content().innerHTML = loading();
  await loadIndex(); sidebar(g.key);
  let all = (IDX.items || []).filter(e => g.types.includes(e.type));
  const tagCount = {}; all.forEach(e => (e.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
  const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  let list = all;
  if (st.type) list = list.filter(e => e.type === st.type);
  if (st.ind) list = list.filter(e => (e.industry || []).includes(st.ind) || (e.tags || []).includes(IND_AR[st.ind]));
  if (st.tag) list = list.filter(e => (e.tags || []).includes(st.tag));
  if (key === 'collections') list = [...list].sort((a, b) =>
    Number(b.id.startsWith('col-atlas-')) - Number(a.id.startsWith('col-atlas-')));
  if (st.q) { const q = st.q.toLowerCase(); list = list.filter(e => [e.id, e.name, e.name_en, e.desc, ...(e.tags || []), ...paletteStrips(e)].join(' ').toLowerCase().includes(q)); }
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); st.page = Math.min(st.page, pages);
  const shown = list.slice((st.page - 1) * PAGE, st.page * PAGE);
  frame(g.name, `<a href="#">الاستوديو</a> / المكتبات / ${g.name}`, `<button class="btn sec" id="expf">تصدير النتائج</button><button class="btn" id="new">+ إضافة ${g.types.length === 1 ? TYPE_AR[g.types[0]] : 'عنصر'}</button>`);
  let extra = '';
  if (key === 'collections' || key === 'logos' || key === 'fontsets') {
    const SET = await getSettings().catch(() => ({}));
    if (key === 'collections') extra = `<div class="card"><h3>طريقة تلوين الإعلانات</h3><div class="hint">يختار المحرك في كل فيديو مجموعة ألوان من المجموعات المفعّلة (ألوان النصوص والعناوين والخلفية والبطاقات والانتقالات)، فيبقى التصميم متناسقاً ويتنوع من فيديو لآخر. جميع المجموعات مفعّلة افتراضياً، ويمكنك تعطيل أي مجموعة أو حذفها أو إضافة مجموعة جديدة.</div>
      <div class="fg"><label class="f">مصدر الألوان<select id="pmode">${[['collection', 'مجموعة واحدة متناسقة لكل فيديو'], ['mix', 'مزيج بين المجموعات وألوان القوالب'], ['template', 'ألوان القالب نفسه'], ['store', 'ألوان المتجر الثابتة']].map(([v, n]) => `<option value="${v}" ${(SET.palette_mode || 'collection') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="f">المجموعات المعطّلة<div class="hint" style="margin:0">${(SET.collections_off || []).length ? num(SET.collections_off.length) + ' مجموعة' : 'لا يوجد'}</div></div></div>
      <div style="margin-top:12px"><button class="btn" id="savep">حفظ</button></div></div>`;
    else if (key === 'fontsets') extra = `<div class="card"><h3>خطوط الإعلانات</h3><div class="hint">يختار المحرك في كل فيديو مجموعة خطوط من المجموعات المفعّلة: خط للعناوين وخط للنصوص مختاران ليتناسقا معاً، ويتغيّر من فيديو لآخر. جميع المجموعات مفعّلة افتراضياً، ويمكنك تعطيل أي مجموعة أو حذفها أو إضافة مجموعة جديدة.</div>
      <label class="switch">استخدام مجموعات الخطوط في الإعلانات<input type="checkbox" id="fsuse" ${SET.fontsets_use !== false ? 'checked' : ''}></label>
      <div class="hint" style="margin:0">عند الإيقاف تُستخدم خطوط القالب أو مجموعة الألوان. المجموعات المعطّلة: ${(SET.fontsets_off || []).length ? num(SET.fontsets_off.length) : 'لا يوجد'}</div>
      <div style="margin-top:12px"><button class="btn" id="savefs">حفظ</button></div></div>`;
    else extra = `<div class="card"><h3>إعدادات الشعار في الفيديو</h3><div class="hint">يختار المحرك في كل فيديو أحد الشعارات المستخدمة بما يناسب لون الخلفية، ويضعه في أحد المواضع المختارة.</div>
      <div class="stack"><div class="f">المواضع المسموحة<div class="chk">${[['tr', 'أعلى اليمين'], ['tl', 'أعلى اليسار'], ['tc', 'أعلى الوسط'], ['br', 'أسفل اليمين'], ['bl', 'أسفل اليسار']].map(([v, n]) => `<label><input type="checkbox" name="lpos" value="${v}" ${(SET.logo_positions || ['tr']).includes(v) ? 'checked' : ''}>${n}</label>`).join('')}</div></div>
      <div class="fg"><label class="f">الحجم<select id="lsize">${[['s', 'صغير'], ['m', 'متوسط'], ['l', 'كبير']].map(([v, n]) => `<option value="${v}" ${(SET.logo_size || 'm') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="f">طريقة العرض<select id="lstyle">${[['auto', 'تلقائي حسب الشعار والخلفية'], ['plain', 'شفاف دائماً'], ['card', 'على بطاقة بيضاء دائماً'], ['glow', 'شفاف مع توهج']].map(([v, n]) => `<option value="${v}" ${(SET.logo_style || 'auto') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <label class="switch">إظهار الشعار في الفيديوهات<input type="checkbox" id="lshow" ${SET.show_logo !== false ? 'checked' : ''}></label>
      <div><button class="btn" id="savel">حفظ</button></div></div></div>`;
  }
  content().innerHTML = extra + `
  <div class="card"><div class="filters">
    <input type="search" id="q" placeholder="${key === 'collections' ? 'ابحث بالاسم أو اللون أو رمز HEX…' : 'ابحث بالاسم أو المعرّف أو الأسلوب…'}" value="${esc(st.q)}">
    ${g.types.length > 1 ? `<select id="ft"><option value="">جميع الأنواع</option>${g.types.map(t => `<option value="${t}" ${st.type === t ? 'selected' : ''}>${TYPE_AR[t]}</option>`).join('')}</select>` : ''}
    ${!['assets','collections','fontsets','ideas'].includes(key) ? `<select id="fi"><option value="">جميع المجالات</option>${INDUSTRIES.map(([k, n]) => `<option value="${k}" ${st.ind === k ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}
    <select id="fg"><option value="">جميع الأساليب</option>${tags.map(t => `<option ${st.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    ${st.q || st.ind || st.tag || st.type ? '<button class="btn sec sm" id="clr">مسح الفلاتر</button>' : ''}
  </div><div class="hint" style="margin:10px 0 0">${num(list.length)} عنصر من أصل ${num(all.length)}</div></div>
  <div class="card tbl">${shown.length ? (key === 'collections' ? paletteGallery(shown) : table(shown)) : '<div class="empty">لا توجد عناصر مطابقة للفلاتر الحالية.</div>'}
  ${pages > 1 ? `<div class="pager"><button data-p="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''}>السابق</button>${Array.from({ length: pages }, (_, i) => i + 1).filter(p => p === 1 || p === pages || Math.abs(p - st.page) < 3).map(p => `<button data-p="${p}" class="${p === st.page ? 'on' : ''}">${num(p)}</button>`).join('')}<button data-p="${st.page + 1}" ${st.page === pages ? 'disabled' : ''}>التالي</button></div>` : ''}</div>`;
  bindRows();
  if (key === 'collections') bindGallery();
  if ($('#savefs')) $('#savefs').onclick = async () => { try { await saveSettings({ fontsets_use: $('#fsuse').checked }, 'studio: font sets'); toast('حُفظت الإعدادات.'); } catch (e) { toast(e.message, 1); } };
  if ($('#savep')) $('#savep').onclick = async () => { try { await saveSettings({ palette_mode: $('#pmode').value }, 'studio: colour mode'); toast('حُفظت الإعدادات.'); } catch (e) { toast(e.message, 1); } };
  if ($('#savel')) $('#savel').onclick = async () => { const pos = $$('[name=lpos]:checked').map(c => c.value); if (!pos.length) return toast('يرجى اختيار موضع واحد على الأقل.', 1); try { await saveSettings({ logo_positions: pos, logo_size: $('#lsize').value, logo_style: $('#lstyle').value, show_logo: $('#lshow').checked }, 'studio: logo settings'); toast('حُفظت إعدادات الشعار.'); } catch (e) { toast(e.message, 1); } };
  let tm; $('#q').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { st.q = e.target.value; st.page = 1; libPage(key).then(() => { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 350); };
  if ($('#ft')) $('#ft').onchange = e => { st.type = e.target.value; st.page = 1; libPage(key); };
  if ($('#fi')) $('#fi').onchange = e => { st.ind = e.target.value; st.page = 1; libPage(key); };
  $('#fg').onchange = e => { st.tag = e.target.value; st.page = 1; libPage(key); };
  if ($('#clr')) $('#clr').onclick = () => { Object.assign(st, { q: '', ind: '', tag: '', type: '', page: 1 }); libPage(key); };
  $$('[data-p]').forEach(b => b.onclick = () => { st.page = +b.dataset.p; libPage(key); window.scrollTo(0, 0); });
  $('#expf').onclick = () => exportItems(list.map(e => e.id), g.key);
  $('#new').onclick = async () => {
    const t = g.types.length === 1 ? g.types[0] : (await modal(`<h4>إضافة عنصر جديد</h4><label class="f">النوع<select id="t">${g.types.map(x => `<option value="${x}">${TYPE_AR[x]}</option>`).join('')}</select></label><div class="row"><button class="btn" data-v="yes">متابعة</button><button class="btn sec" data-v="no">إلغاء</button></div>`) || {}).t;
    if (t) location.hash = '#new/' + t;
  };
}

// ------------------------------------------------------------------ صفحة العنصر (عرض / تعديل / إنشاء)
async function itemPage(id, newType) {
  await loadIndex();
  let it; const isNew = !!newType;
  if (isNew) it = { id: '', type: newType, name: '', name_en: '', tags: [], ...JSON.parse(JSON.stringify(STARTERS[newType] || {})) };
  else { frame('جارٍ الفتح…', ''); content().innerHTML = loading('جارٍ فتح العنصر…'); it = await loadItem(id); if (!it) { frame('العنصر غير موجود', '<a href="#">الاستوديو</a>'); content().innerHTML = '<div class="card empty">لم يُعثر على هذا العنصر، وربما حُذف.</div>'; return; } it = JSON.parse(JSON.stringify(it)); }
  const T = it.type, g = GROUPS.find(x => x.types.includes(T)); sidebar(g.key);
  frame(isNew ? `إضافة ${TYPE_AR[T]}` : nameOf(it), `<a href="#">الاستوديو</a> / <a href="#lib/${g.key}">${g.name}</a> / ${isNew ? 'عنصر جديد' : `<span class="code-id">${esc(it.id)}</span>`}`);
  const canPreview = ['ad', 'scene', 'text_fx', 'product_fx', 'transition', 'background', 'frame', 'overlay', 'font', 'collection', 'fontset'].includes(T);
  const opts = (type, cur, none) => (none ? '<option value="">— بدون —</option>' : '') + ofType(type).filter(e => !e.legacy).map(e => `<option value="${esc(e.id)}" ${e.id === cur ? 'selected' : ''}>${esc(nameOf(e))}</option>`).join('');
  const multi = (type, cur, name) => `<div class="chk scroll">${ofType(type).map(e => `<label><input type="checkbox" name="${name}" value="${esc(e.id)}" ${(cur || []).includes(e.id) ? 'checked' : ''}>${esc(nameOf(e))}</label>`).join('')}</div>`;
  const sceneOpts = (role, cur) => ofType('scene').filter(e => (e.roles || []).includes(role)).map(e => `<option value="${esc(e.id)}" ${e.id === cur ? 'selected' : ''}>${esc(nameOf(e))}</option>`).join('');
  const hasCode = 'code' in it && !it.legacy;
  content().innerHTML = `<div class="edit"><div class="stack">
  ${it.legacy ? '<div class="card"><h3>قالب أصلي</h3><div class="hint" style="margin:0">هذا أحد القوالب الستة الأصلية، وتصميمه مضمّن في المحرك. يمكن تفعيله أو تعطيله من إعدادات التطبيق، أو تجربته في إعلان حقيقي.</div></div>' : ''}
  <div class="card"><h3>البيانات الأساسية</h3><div class="stack">
    <div class="fg"><label class="f">الاسم<input type="text" id="name" value="${esc(it.name || '')}" placeholder="مثال: صندوق سعر نيون"></label>
    <label class="f">الاسم بالإنجليزية <span class="m">اختياري</span><input type="text" id="name_en" dir="ltr" value="${esc(it.name_en || '')}"></label></div>
    <div class="fg"><label class="f">المعرّف <span class="m">${isNew ? 'حروف إنجليزية صغيرة وأرقام وشرطات، ولا يمكن تغييره لاحقاً' : 'ثابت لا يتغير'}</span><input type="text" id="iid" dir="ltr" value="${esc(it.id)}" ${isNew ? '' : 'disabled'} placeholder="${PREFIX[T]}my-item"></label>
    <label class="f">الأساليب <span class="m">مفصولة بفواصل، مثل: فخم، سينمائي</span><input type="text" id="tags" value="${esc((it.tags || []).join('، '))}"></label></div>
    ${['ad', 'scene'].includes(T) || it.industry ? `<div class="f">المجالات المناسبة<div class="chk">${INDUSTRIES.map(([k, n]) => `<label><input type="checkbox" name="ind" value="${k}" ${(it.industry || []).includes(k) ? 'checked' : ''}>${n}</label>`).join('')}</div></div>` : ''}
    ${T === 'scene' ? `<div class="f">أجزاء الإعلان التي يصلح لها المشهد<div class="chk">${ROLES.map(r => `<label><input type="checkbox" name="role" value="${r}" ${(it.roles || []).includes(r) ? 'checked' : ''}>${ROLE_AR[r]}</label>`).join('')}</div></div>` : ''}
    <label class="f">${T === 'idea' ? 'الجملة الافتتاحية' : 'الوصف'}<input type="text" id="desc"  value="${esc(it.desc || '')}"></label>
    ${T === 'idea' ? `<label class="f">شروط الفكرة<select id="requires">${['عام','سعر','مواصفة','خصم'].map(v=>`<option ${it.requires===v?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="f">كلمات المنتج المناسبة، افصل بينها بفواصل<input type="text" id="ideaKeys" value="${esc((it.keywords||[]).join('، '))}"></label>
    <div class="hint">اترك الكلمات فارغة للفكرة العامة. يتطلب استخدام فكرة الخصم وجود سعر سابق أعلى من الحالي.</div>` : ''}
    ${['scene', 'text_fx', 'product_fx'].includes(T) ? `<label class="switch">يتطلب خلفية داكنة (عناصر متوهجة)<input type="checkbox" id="dark" ${it.dark_only ? 'checked' : ''}></label>` : ''}
  </div></div>
  ${T === 'ad' && !it.legacy ? `<div class="card"><h3>تركيبة القالب</h3><div class="hint">اختر لكل جزء من الإعلان المشهد وحركة النص وحركة المنتج، ثم الخلفية والإطار والخطوط والألوان والانتقالات والأصوات. لا حاجة لكتابة أي كود.</div>
    <table class="roles"><tr><th>الجزء</th><th>المشهد</th><th>حركة النص</th><th>حركة المنتج</th></tr>${ROLES.map(r => { const s = (it.scenes || {})[r] || {}; return `<tr><td><b>${ROLE_AR[r]}</b></td><td><select data-r="${r}" data-k="scene">${sceneOpts(r, s.scene)}</select></td><td><select data-r="${r}" data-k="text_fx">${opts('text_fx', s.text_fx)}</select></td><td><select data-r="${r}" data-k="product_fx">${opts('product_fx', s.product_fx)}</select></td></tr>`; }).join('')}</table>
    <div class="stack" style="margin-top:14px">
    <div class="fg"><label class="f">الخلفية<select id="a_bg">${opts('background', it.bg)}</select></label><label class="f">الإطار<select id="a_frame">${opts('frame', it.frame, true)}</select></label></div>
    <div class="fg"><label class="f">خط العناوين<select id="a_fh">${opts('font', (it.fonts || {}).head)}</select></label><label class="f">خط النصوص<select id="a_fb">${opts('font', (it.fonts || {}).body)}</select></label></div>
    <div class="fg"><label class="f">اللون الأساسي<input type="color" id="a_acc" value="${esc((it.palette || {}).acc || '#3120ff')}" style="width:100%;height:42px;border:1px solid var(--line);border-radius:9px"></label><label class="f">اللون المساعد<input type="color" id="a_acc2" value="${esc((it.palette || {}).acc2 || '#4fe3ff')}" style="width:100%;height:42px;border:1px solid var(--line);border-radius:9px"></label></div>
    <div class="f">الانتقالات (واحد لكل انتقال بين مشهدين)<div class="fg">${[0, 1, 2, 3].map(i => `<select data-tx="${i}">${opts('transition', (it.transitions || [])[i])}</select>`).join('')}</div></div>
    <div class="f">المؤثرات البصرية${multi('overlay', it.overlays, 'ov')}</div>
    <div class="f">المؤثرات الصوتية${multi('sound', it.sounds, 'snd')}</div>
    <label class="f">نمط الموسيقى المجانية<select id="a_music">${[['trap', 'تراب'], ['house', 'هاوس'], ['khaleeji', 'خليجي'], ['lofi', 'لو-فاي']].map(([v, n]) => `<option value="${v}" ${it.music === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </div></div>` : ''}
  ${T === 'collection' ? `<div class="card"><h3>ألوان المجموعة</h3><div class="hint">حدّد ألوان كل عنصر في الإعلان. يطبّقها المحرك على القالب كما هو، ويختار مجموعة مختلفة لكل فيديو. أي لون تتركه «تلقائي» يختاره المحرك بنفسه، ويصحّح أي لون لا يُقرأ بوضوح على خلفيته.</div>
    <div class="stack">
    <div class="f">لصق سريع لمجموعة ألوان<span class="m">الصق رابط لوحة من Color Hunt أو Coolors، أو عدة أكواد ألوان مرة واحدة (مثل: ‎#222831 #393E46 #00ADB5 #EEEEEE). يوزّعها النظام على العناصر تلقائياً، ويمكنك تعديل أي لون بعدها.</span>
      <div style="display:flex;gap:8px"><input type="text" id="c_paste" dir="ltr" placeholder="https://colorhunt.co/palette/222831393e4600adb5eeeeee" style="flex:1;min-width:0;font-family:monospace"><button type="button" class="btn sec" id="c_pastego" style="flex:none;white-space:nowrap">توزيع الألوان</button></div></div>
    <div class="f">عينة الألوان<span class="m">تتغير مباشرة مع كل لون تختاره، وتُظهر ألوان الخطوط كما ستبدو في الفيديو.</span><div id="c_sample"></div><div id="c_warn" class="hint" style="margin:0"></div></div>
    <div class="fg">${COLF.map(([k, label, opt]) => { const v = k === 'tx1' ? ((it.colors || {}).tx || [])[0] : k === 'tx2' ? ((it.colors || {}).tx || [])[1] : (it.colors || {})[k]; return `<div class="f">${label}<div style="display:flex;gap:8px;align-items:center"><input type="color" data-col="${k}" value="${esc(v || (k === 'acc' ? '#3120ff' : k === 'acc2' ? '#4fe3ff' : '#ffffff'))}" style="width:64px;height:42px;border:1px solid var(--line);border-radius:9px;flex:none" ${opt && !v ? 'disabled' : ''}><input type="text" data-hex="${k}" value="${esc(v || (k === 'acc' ? '#3120ff' : k === 'acc2' ? '#4fe3ff' : '#ffffff'))}" dir="ltr" maxlength="9" placeholder="#RRGGBB" style="width:110px;font-family:monospace" ${opt && !v ? 'disabled' : ''}>${opt ? `<label class="m" style="display:flex;gap:4px;align-items:center"><input type="checkbox" data-auto="${k}" ${!v ? 'checked' : ''}>تلقائي</label>` : ''}</div></div>`; }).join('')}</div>
    <label class="f">الخلفية<span class="m">«ألوان المجموعة فقط» يعني لا يدخل الفيديو أي لون غير ألوانك. الخلفيات الجاهزة لها ألوانها الخاصة.</span><select id="c_bgmode">${[['palette', 'ألوان المجموعة فقط (مستحسن)'], ['both', 'ألوان المجموعة مع خلفيات جاهزة من المكتبة'], ['library', 'خلفيات جاهزة من المكتبة فقط']].map(([v, n]) => `<option value="${v}" ${(it.bg_mode || 'palette') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="hint" style="margin:0">الخطوط تأتي من «مجموعات الخطوط». خطوط هذه المجموعة تُستخدم فقط إذا أوقفت مجموعات الخطوط.</div><div class="fg"><label class="f">خط العناوين<select id="c_fh">${opts('font', (it.fonts || {}).head)}</select></label><label class="f">خط النصوص<select id="c_fb">${opts('font', (it.fonts || {}).body)}</select></label></div>
    <div class="f" id="c_libbg" style="${(it.bg_mode || 'palette') === 'palette' ? 'display:none' : ''}">خلفيات جاهزة من المكتبة<span class="m">لها ألوانها الخاصة، ويختار المحرك واحدة منها في بعض الفيديوهات</span>${multi('background', (it.backgrounds || []), 'cbg')}</div>
    <div class="f">المؤثرات المناسبة${multi('overlay', it.overlays, 'cov')}</div>
    <label class="switch">المجموعة مفعّلة (تُستخدم في الإعلانات)<input type="checkbox" id="c_on"></label></div></div>` : ''}
  ${T === 'fontset' ? `<div class="card"><h3>الخطوط</h3><div class="hint">اختر خطاً للعناوين وخطاً للنصوص يتناسقان معاً. العينة تتغيّر مباشرة.</div>
    <div class="stack"><div class="fg"><label class="f">خط العناوين<select id="fs_h">${opts('font', (it.fonts || {}).head)}</select></label><label class="f">خط النصوص<select id="fs_b">${opts('font', (it.fonts || {}).body)}</select></label></div>
    <div id="fs_sample" style="border:1px solid var(--line);border-radius:14px;padding:22px;text-align:center;background:var(--s2,#f6f7fb)"></div>
    <label class="switch">المجموعة مفعّلة (تُستخدم في الإعلانات)<input type="checkbox" id="fs_on"></label></div></div>` : ''}
  ${T === 'logo' ? `<div class="card"><h3>ملف الشعار</h3><div class="hint">ارفع الشعار بصيغة PNG بخلفية شفافة (أو SVG). يمكنك إضافة أكثر من نمط، ويختار المحرك نمطاً مناسباً لخلفية كل فيديو.</div>
    <div class="stack"><div class="row" style="display:flex;gap:8px"><label class="btn sec">رفع ملف الشعار<input type="file" id="logof" accept="image/png,image/svg+xml,image/webp" hidden></label></div>${it.file ? `<div class="hint code-id" style="margin:0">${esc(it.file)}</div>` : ''}
    <div class="fg"><label class="f">يناسب الخلفيات<select id="l_suits">${[['any', 'جميع الخلفيات'], ['light', 'الخلفيات الفاتحة'], ['dark', 'الخلفيات الداكنة']].map(([v, n]) => `<option value="${v}" ${(it.suits || 'any') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f">طريقة العرض<select id="l_style">${[['plain', 'شفاف بدون خلفية'], ['card', 'على بطاقة بيضاء'], ['glow', 'شفاف مع توهج']].map(([v, n]) => `<option value="${v}" ${(it.style || 'plain') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <label class="switch">ضمن الشعارات المستخدمة في الفيديوهات<input type="checkbox" id="l_on"></label></div></div>` : ''}
  ${hasCode || (isNew && STARTERS[T] && 'code' in STARTERS[T]) ? `<div class="card"><h3>الكود</h3><div class="hint">كود JavaScript يشغّله محرك الفيديو. توضّح التعليقات في العنصر الجديد طريقة الكتابة.</div><textarea class="code" id="code" spellcheck="false">${esc(it.code || '')}</textarea>
    ${['scene', 'background', 'frame', 'overlay', 'transition'].includes(T) ? `<div class="f" style="margin-top:14px">التنسيق (CSS) <span class="m">استخدم <code>.X</code> للإشارة إلى هذا العنصر حتى لا تتعارض التنسيقات</span><textarea class="code" id="css" spellcheck="false" style="min-height:100px">${esc(it.css || '')}</textarea></div>` : ''}
    <div class="f" style="margin-top:14px">المعاملات (JSON)<textarea class="code" id="params" spellcheck="false" style="min-height:70px">${esc(JSON.stringify(it.params || {}, null, 1))}</textarea></div></div>` : ''}
  ${['icon', 'graphic'].includes(T) ? `<div class="card"><h3>الرسم (SVG)</h3><textarea class="code" id="svg" spellcheck="false" style="min-height:140px">${esc(it.svg || '')}</textarea><div class="row" style="display:flex;gap:8px;margin-top:10px"><label class="btn sec">رفع ملف SVG<input type="file" id="svgf" accept=".svg,image/svg+xml" hidden></label></div>${T === 'icon' ? `<label class="f" style="margin-top:12px">كلمات المطابقة <span class="m">تظهر الأيقونة بجانب أي ميزة تحتوي هذه الكلمات</span><input type="text" id="kw" value="${esc((it.keywords || []).join('، '))}"></label>` : ''}</div>` : ''}
  ${T === 'font' ? `<div class="card"><h3>ملفات الخط</h3><div class="stack"><label class="f">اسم العائلة<input type="text" id="family" dir="ltr" value="${esc(it.family || '')}"></label><div class="hint" style="margin:0">${(it.faces || []).map(f => `${esc(f.src.split('/').pop())} · الوزن ${f.weight}${f.range ? ' · عربي' : ''}`).join('<br>') || 'لم تُرفع ملفات بعد.'}</div>
    <div class="fg"><label class="f">وزن الملفات المرفوعة<input type="number" id="fw" value="700"></label><label class="btn sec" style="align-self:end">رفع ملفات الخط (woff2 / ttf)<input type="file" id="fontf" accept=".woff2,.woff,.ttf,.otf" multiple hidden></label></div>
    <label class="switch">خط عناوين فقط (لا يُستخدم للنصوص الطويلة)<input type="checkbox" id="disp" ${it.display_only ? 'checked' : ''}></label></div></div>` : ''}
  ${T === 'sound' && it.kind !== 'pack' ? `<div class="card"><h3>وصفة الصوت</h3><div class="hint">طبقات من الأنواع noise / sine / square / saw / tri، مع انزلاق التردد (f0 إلى f1)، والبداية (attack)، والتلاشي (decay)، والمرشحات lp وhp (من 0 إلى 1)، والتشبع (drive). ويمكن بدلاً من ذلك رفع ملف صوتي مسجّل.</div>
    <div class="stack"><label class="f">يحلّ محل الصوت المدمج<select id="repl">${[['', '— لا شيء (تستدعيه المشاهد بالمعرّف) —'], ['whoosh', 'هواء (whoosh)'], ['hit', 'ضربة (hit)'], ['hit_soft', 'ضربة خفيفة'], ['pop', 'فرقعة (pop)'], ['riser', 'تصاعد (riser)'], ['ding', 'رنّة (ding)'], ['shimmer', 'لمعان'], ['tick', 'نقرة (tick)']].map(([k, n]) => `<option ${it.replaces === k ? 'selected' : ''} value="${k}">${n}</option>`).join('')}</select></label>
    <textarea class="code" id="layers" spellcheck="false">${esc(JSON.stringify(it.layers || [], null, 1))}</textarea>
    <div class="row" style="display:flex;gap:8px"><label class="btn sec">رفع ملف صوتي (wav / mp3)<input type="file" id="sndf" accept="audio/*" hidden></label></div>${it.file ? `<div class="hint" style="margin:0">الملف: <span class="code-id">${esc(it.file)}</span></div>` : ''}</div></div>` : ''}
  <div class="card"><h3>متقدم: ملف JSON الكامل</h3><textarea class="code" id="json" spellcheck="false" style="min-height:140px"></textarea><div style="margin-top:10px"><button class="btn sec" id="applyjson">تطبيق JSON على النموذج</button></div></div>
  </div>
  <div class="side-sticky">
    ${canPreview ? `<div class="card"><h3>المعاينة الحية</h3><div class="pv" id="pv"></div><div class="pvbar"><button class="btn sec sm" id="rp">إعادة التشغيل</button><button class="btn sec sm" id="pp">إيقاف مؤقت</button><button class="btn sec sm" id="rf">تحديث بالتعديلات</button></div><div class="hint" style="margin:10px 0 0;text-align:center">تعمل المعاينة بنفس محرك إنتاج الفيديو.</div></div>` : ''}
    ${T === 'sound' ? `<div class="card"><h3>الاستماع</h3><button class="btn" id="play" style="width:100%">▶ تشغيل الصوت</button><div class="hint" style="margin:10px 0 0">${it.kind === 'pack' ? 'حزمة أصوات مدمجة يستخدمها المحرك أساساً لمؤثرات الإعلان.' : 'تقريب للصوت الذي سيولّده المحرك.'}</div></div>` : ''}
    ${T === 'logo' ? `<div class="card"><h3>المعاينة</h3><div class="svgbox" id="lgpv">${['#ffffff', '#0b0930', '#c1121f'].map(c => `<div style="background:${c};display:flex;align-items:center;justify-content:center">${it.file ? `<img src="${RAW()}${esc(it.file)}" style="max-width:100%;max-height:100%">` : ''}</div>`).join('')}</div></div>` : ''}
    ${['icon', 'graphic'].includes(T) ? `<div class="card"><h3>المعاينة</h3><div class="svgbox"><div>${it.svg || ''}</div><div style="background:#ffe8ee;color:#ff2d55">${it.svg || ''}</div><div style="background:#111;color:#4fe3ff">${it.svg || ''}</div></div></div>` : ''}
  </div></div>`;
  $('#actions').innerHTML = `<div class="actions"><button class="btn" id="save">${isNew ? 'إنشاء العنصر' : 'حفظ التعديلات'}</button><button class="btn sec" id="try">تجربة في إعلان حقيقي</button><div class="sp"></div>${isNew ? '<a class="btn sec" href="#lib/' + g.key + '">إلغاء</a>' : '<button class="btn sec" id="dup">إنشاء نسخة</button><button class="btn sec" id="exp1">تصدير</button><button class="btn bad" id="del">حذف</button>'}</div>`;
  const pending = {};
  $('#json').value = JSON.stringify(it, null, 1);
  const split = v => v.split(/[,،]/).map(s => s.trim()).filter(Boolean);
  function collect() {
    const x = JSON.parse(JSON.stringify(it));
    x.name = $('#name').value.trim(); x.name_en = $('#name_en').value.trim(); if (!x.name) x.name = x.name_en;
    if (isNew) x.id = slug($('#iid').value) || slug(x.name_en);
    x.tags = split($('#tags').value);
    if ($$('[name=ind]').length) x.industry = $$('[name=ind]:checked').map(c => c.value);
    if (T === 'scene') x.roles = $$('[name=role]:checked').map(c => c.value);
    x.desc = $('#desc').value.trim();
    if (T === 'idea') {
      if (!x.desc) throw Error('اكتب الجملة الافتتاحية.');
      x.requires = $('#requires').value;
      x.keywords = split($('#ideaKeys').value);
    }
    if ($('#dark')) { if ($('#dark').checked) x.dark_only = true; else delete x.dark_only; }
    if ($('#code')) x.code = $('#code').value;
    if ($('#css')) x.css = $('#css').value;
    if ($('#params')) { try { x.params = JSON.parse($('#params').value || '{}'); } catch (e) { throw new Error('المعاملات ليست بصيغة JSON صحيحة.'); } }
    if ($('#svg')) x.svg = $('#svg').value.trim();
    if ($('#kw')) x.keywords = split($('#kw').value);
    if ($('#family')) { x.family = $('#family').value.trim(); if ($('#disp').checked) x.display_only = true; else delete x.display_only; }
    if ($('#layers')) { try { x.layers = JSON.parse($('#layers').value || '[]'); } catch (e) { throw new Error('طبقات الصوت ليست بصيغة JSON صحيحة.'); } x.replaces = $('#repl').value || undefined; }
    if (T === 'fontset') x.fonts = { head: $('#fs_h').value, body: $('#fs_b').value };
    if (T === 'collection') {
      const cv = k => { const a = $(`[data-auto="${k}"]`); return a && a.checked ? '' : $(`[data-col="${k}"]`).value; };
      x.colors = {}; ['acc', 'acc2', 'head', 'ink', 'bg', 'bg2', 'card', 'card_ink'].forEach(k => { const v = cv(k); if (v) x.colors[k] = v; });
      const tx = [cv('tx1'), cv('tx2')].filter(Boolean); if (tx.length) x.colors.tx = tx;
      x.bg_mode = $('#c_bgmode').value; x.fonts = { head: $('#c_fh').value, body: $('#c_fb').value };
      x.backgrounds = $$('[name=cbg]:checked').map(c => c.value); x.overlays = $$('[name=cov]:checked').map(c => c.value);
    }
    if (T === 'logo') { x.suits = $('#l_suits').value; x.style = $('#l_style').value; }
    if (T === 'ad' && !x.legacy) {
      x.scenes = x.scenes || {}; $$('[data-r]').forEach(s => { x.scenes[s.dataset.r] = x.scenes[s.dataset.r] || {}; x.scenes[s.dataset.r][s.dataset.k] = s.value; });
      x.bg = $('#a_bg').value; x.frame = $('#a_frame').value || null; x.fonts = { head: $('#a_fh').value, body: $('#a_fb').value };
      x.palette = { ...(x.palette || {}), acc: $('#a_acc').value, acc2: $('#a_acc2').value };
      x.transitions = $$('[data-tx]').map(s => s.value); x.overlays = $$('[name=ov]:checked').map(c => c.value); x.sounds = $$('[name=snd]:checked').map(c => c.value); x.music = $('#a_music').value;
    }
    x.author = x.author || 'studio';
    return x;
  }
  let ctl = null;
  const draftPreview = async x => { x.id = x.id || '__draft'; ITEM[x.id] = x; if (!byId(x.id)) IDX.items.push(entryOf(x, '__draft')); return preview($('#pv'), x); };
  if (canPreview) { try { ctl = await (isNew ? draftPreview(collect()) : preview($('#pv'), it)); } catch (e) { $('#pv').innerHTML = `<div class="empty" style="color:#fff">تعذّرت المعاينة: ${esc(e.message)}</div>`; } }
  if ($('#rp')) $('#rp').onclick = () => ctl && ctl.restart();
  if ($('#pp')) $('#pp').onclick = () => { if (ctl) $('#pp').textContent = ctl.toggle() ? 'تشغيل' : 'إيقاف مؤقت'; };
  if ($('#rf')) $('#rf').onclick = async () => { try { ctl = await draftPreview(collect()); } catch (e) { toast(e.message, 1); } };
  if ($('#play')) $('#play').onclick = () => { try { playSound(collect()); } catch (e) { toast(e.message, 1); } };
  if ($('#svg')) $('#svg').oninput = () => $$('.svgbox div').forEach(d => d.innerHTML = $('#svg').value);
  if ($('#svgf')) $('#svgf').onchange = async e => { const f = e.target.files[0]; if (f) { $('#svg').value = (await f.text()).replace(/<\?xml[^>]*>/, '').trim(); $('#svg').oninput(); } };
  if ($('#fontf')) $('#fontf').onchange = async e => { for (const f of e.target.files) { const path = `library/assets/fonts/${slug(f.name.replace(/\.[^.]+$/, ''))}.${f.name.split('.').pop().toLowerCase()}`; pending[path] = await fileB64(f); it.faces = (it.faces || []).concat([{ src: path, weight: +$('#fw').value || 700 }]); } toast(`جُهّز ${num(e.target.files.length)} ملف، وسيُرفع عند الحفظ.`); };
  if ($('#sndf')) $('#sndf').onchange = async e => { const f = e.target.files[0]; if (!f) return; const path = `library/assets/sounds/${slug(f.name.replace(/\.[^.]+$/, ''))}.${f.name.split('.').pop().toLowerCase()}`; pending[path] = await fileB64(f); it.kind = 'file'; it.file = path; toast('جُهّز الملف الصوتي، وسيُرفع عند الحفظ.'); };
  const drawSample = () => {
    const box = $('#c_sample'); if (!box) return;
    const g = k => { const a = $(`[data-auto="${k}"]`); return a && a.checked ? '' : $(`[data-col="${k}"]`).value; };
    const acc = g('acc'), acc2 = g('acc2'), bg = g('bg') || mixC(acc, '#000000', .75), bg2 = g('bg2') || mixC(acc, '#000000', .45);
    const bgL = (cLum(bg) + cLum(bg2)) / 2, fix = c => cContrast(c, bg) >= 3 ? c : (bgL > .4 ? '#111111' : '#ffffff');
    let ink = g('ink') || (bgL > .4 ? '#111111' : '#ffffff'); const inkBad = cContrast(ink, bg) < 3; ink = fix(ink);
    let head = g('head') || [acc2, ink].find(c => cContrast(c, bg) >= 3) || ink; const headBad = cContrast(head, bg) < 2.5; if (headBad) head = ink;
    const card = g('card') || '#ffffff'; let cink = g('card_ink') || (cLum(card) > .4 ? '#111111' : '#ffffff'); const cBad = cContrast(cink, card) < 3.5; if (cBad) cink = cLum(card) > .4 ? '#111111' : '#ffffff';
    const tx = [g('tx1') || acc, g('tx2') || acc2];
    box.innerHTML = `<div style="border-radius:14px;padding:18px;background:linear-gradient(160deg,${bg},${bg2});display:flex;flex-direction:column;gap:10px;align-items:center;text-align:center;border:1px solid var(--line)">
      <div style="font:800 26px var(--font,inherit);color:${head}">عنوان الإعلان</div>
      <div style="font-size:15px;color:${ink}">هذا لون النصوص العادية في الفيديو</div>
      <div style="background:${card};color:${cink};border-radius:12px;padding:10px 18px;font-weight:700">بطاقة السعر · 199 ر.س</div>
      <div style="background:${acc};color:${cLum(acc) > .4 ? '#111' : '#fff'};border-radius:999px;padding:8px 22px;font-weight:700;box-shadow:0 0 0 3px ${acc2}">زر الطلب</div>
      <div style="display:flex;gap:6px;align-items:center;font-size:12px;color:${ink}">الانتقالات<span style="width:46px;height:14px;border-radius:7px;background:${tx[0]}"></span><span style="width:46px;height:14px;border-radius:7px;background:${tx[1]}"></span></div></div>`;
    const w = []; if (inkBad) w.push('لون النصوص غير واضح على الخلفية'); if (headBad) w.push('لون العناوين غير واضح على الخلفية'); if (cBad) w.push('لون نص البطاقات غير واضح على البطاقة');
    $('#c_warn').innerHTML = w.length ? `<span style="color:#c2410c">⚠ ${w.join('، ')}؛ سيصحّحه المحرك تلقائياً كما في العينة.</span>` : '';
  };
  $$('[data-col],[data-auto]').forEach(x => { x.addEventListener('input', drawSample); x.addEventListener('change', drawSample); }); setTimeout(drawSample);
  if ($('#c_bgmode')) $('#c_bgmode').onchange = () => { $('#c_libbg').style.display = $('#c_bgmode').value === 'palette' ? 'none' : ''; if ($('#rf')) $('#rf').click(); };
  if ($('#c_pastego')) $('#c_pastego').onclick = () => {
    const P = paletteFrom($('#c_paste').value); if (!P) return toast('لم أجد ألواناً كافية. الصق رابط اللوحة أو لونين على الأقل.', 1);
    Object.entries(P).forEach(([k, v]) => { const pk = $(`[data-col="${k}"]`), h = $(`[data-hex="${k}"]`), a = $(`[data-auto="${k}"]`); if (!pk) return;
      if (a) a.checked = false; pk.disabled = false; pk.value = v; if (h) { h.disabled = false; h.value = v; h.style.borderColor = ''; } });
    drawSample(); toast('وُزّعت الألوان على العناصر وحُدّثت المعاينة. احفظ إذا أعجبتك.'); if ($('#rf')) $('#rf').click(); };
  $$('[data-auto]').forEach(c => c.onchange = () => { $(`[data-col="${c.dataset.auto}"]`).disabled = c.checked; $(`[data-hex="${c.dataset.auto}"]`).disabled = c.checked; });
  $$('[data-hex]').forEach(h => { const pk = $(`[data-col="${h.dataset.hex}"]`);
    h.oninput = () => { const v = normHex(h.value); h.style.borderColor = v || !h.value ? '' : 'var(--bad,#d33)'; if (v) { pk.value = v; pk.dispatchEvent(new Event('change')); } };
    pk.addEventListener('input', () => { h.value = pk.value; h.style.borderColor = ''; }); });
  if ($('#fs_sample')) { const drawFs = async () => { const h = $('#fs_h').value, b = $('#fs_b').value; await Promise.all([h, b].map(id => loadFontFace(id).catch(() => null)));
      $('#fs_sample').innerHTML = `<div style="font:700 40px '${esc(fam(h))}',sans-serif;line-height:1.3">عرض اليوم فقط</div><div style="font:400 20px '${esc(fam(b))}',sans-serif;margin-top:8px;line-height:1.7">شاشة 10.1 بوصة · ذاكرة 64GB · بطارية 6000mAh<br>اطلبه الآن من المتجر</div><div style="font:700 46px '${esc(fam(h))}',sans-serif;margin-top:6px">530 ر.س</div>`; };
    $('#fs_h').onchange = $('#fs_b').onchange = () => { drawFs(); if ($('#rf')) $('#rf').click(); }; drawFs(); }
  let SET = null;
  if ($('#c_on') || $('#l_on') || $('#fs_on')) { SET = await getSettings().catch(() => ({})); if ($('#fs_on')) $('#fs_on').checked = isNew || !(SET.fontsets_off || []).includes(it.id); if ($('#c_on')) $('#c_on').checked = isNew || !(SET.collections_off || []).includes(it.id); if ($('#l_on')) $('#l_on').checked = !(SET.logos || []).length || (SET.logos || []).includes(it.id); }
  if ($('#logof')) $('#logof').onchange = async e => { const f = e.target.files[0]; if (!f) return; const ext = f.name.split('.').pop().toLowerCase(); const path = `library/assets/logos/${slug(f.name.replace(/\.[^.]+$/, '')) || 'logo'}-${Date.now().toString(36)}.${ext}`; pending[path] = await fileB64(f); it.file = path; const url = URL.createObjectURL(f); $$('#lgpv div').forEach(d => d.innerHTML = `<img src="${url}" style="max-width:100%;max-height:100%">`); toast('جُهّز الشعار، وسيُرفع عند الحفظ.'); };
  async function saveToggles(id) {
    if (!SET) return;
    const patch = {};
    if ($('#c_on')) { const l = new Set(SET.collections_off || []); $('#c_on').checked ? l.delete(id) : l.add(id); patch.collections_off = [...l]; patch.collections = []; }
    if ($('#fs_on')) { const l = new Set(SET.fontsets_off || []); $('#fs_on').checked ? l.delete(id) : l.add(id); patch.fontsets_off = [...l]; }
    if ($('#l_on')) { let l = new Set((SET.logos || []).length ? SET.logos : ofType('logo').map(e => e.id)); $('#l_on').checked ? l.add(id) : l.delete(id); patch.logos = [...l]; }
    if (JSON.stringify(patch.fontsets_off || null) !== JSON.stringify(SET.fontsets_off || null) || JSON.stringify(patch.collections_off || null) !== JSON.stringify(SET.collections_off || null) || JSON.stringify(patch.logos || null) !== JSON.stringify(SET.logos || null)) await saveSettings(patch, `studio: use ${id}`);
  }
  $('#applyjson').onclick = () => { try { const x = JSON.parse($('#json').value); if (!isNew && x.id !== it.id) throw new Error('لا يمكن تغيير المعرّف. استخدم «إنشاء نسخة» بدلاً من ذلك.'); ITEM[x.id] = x; if (isNew) { STARTERS[T] = x; itemPage(null, T); } else itemPage(x.id); toast('طُبّق الملف. راجع التعديلات ثم احفظ.'); } catch (e) { toast(e.message, 1); } };
  $('#save').onclick = async () => {
    let x; try { x = collect(); } catch (e) { return toast(e.message, 1); }
    if (!x.name) return toast('يرجى إدخال اسم العنصر.', 1);
    if (!x.id || !/^[a-z0-9][a-z0-9-]{1,60}$/.test(x.id)) return toast('يرجى إدخال معرّف صحيح (حروف إنجليزية صغيرة وأرقام وشرطات).', 1);
    if (isNew && byId(x.id) && byId(x.id).src !== '__draft') return toast('هذا المعرّف مستخدم مسبقاً، يرجى اختيار معرّف آخر.', 1);
    if (T === 'scene' && !(x.roles || []).length) return toast('يرجى اختيار جزء واحد على الأقل من أجزاء الإعلان.', 1);
    if (x.code) { try { new Function('api', 'n', 'q', 'x', 'i', 'P', 't', 'lt', 'c', 'col', x.code); } catch (e) { return toast('خطأ في الكود: ' + e.message, 1); } }
    const b = $('#save'); b.disabled = true; b.textContent = 'جارٍ الحفظ…';
    try {
      if (Object.keys(pending).length) await commitFiles(Object.entries(pending).map(([path, base64]) => ({ path, base64 })), `studio: upload files for ${x.id}`);
      if (T === 'logo' && !x.file) throw new Error('يرجى رفع ملف الشعار أولاً.');
      await saveItems([x], `studio: ${isNew ? 'add' : 'update'} ${x.id}`); await saveToggles(x.id); toast('حُفظ العنصر في المكتبة، وأصبح متاحاً للإعلانات القادمة.');
      if (isNew) location.hash = '#item/' + x.id; else itemPage(x.id);
    } catch (e) { toast(e.message, 1); b.disabled = false; b.textContent = isNew ? 'إنشاء العنصر' : 'حفظ التعديلات'; }
  };
  $('#try').onclick = () => tryInAd(isNew ? null : it);
  if ($('#dup')) $('#dup').onclick = async () => { const x = collect(); let n = 2; while (byId(`${x.id}-${n}`)) n++; x.id = `${x.id}-${n}`; x.name = (x.name || '') + ' (نسخة)'; if (x.name_en) x.name_en += ' (copy)'; delete x.legacy; try { await saveItems([x], `studio: duplicate ${it.id}`); toast('أُنشئت نسخة من العنصر.'); location.hash = '#item/' + x.id; } catch (e) { toast(e.message, 1); } };
  if ($('#exp1')) $('#exp1').onclick = () => exportItems([it.id], it.id);
  if ($('#del')) $('#del').onclick = async () => {
    if (!await confirmBox(`حذف «${nameOf(it)}»؟`, 'القوالب التي تستخدم هذا العنصر ستأخذ بديلاً مناسباً تلقائياً.', 'حذف', true)) return;
    try { await removeItem(it); toast('حُذف العنصر.'); location.hash = '#lib/' + g.key; } catch (e) { toast(e.message, 1); }
  };
}

async function tryInAd(it) {
  if (!it) return toast('يرجى حفظ العنصر أولاً.', 1);
  let products = [];
  try { const c = JSON.parse(await raw('data/catalog.json') || '{}'); products = Object.values(c.products || {}).slice(0, 300); } catch (e) { }
  if (!products.length) return toast('لا توجد منتجات متزامنة بعد. يرجى مزامنة المنتجات من سلة في التطبيق أولاً.', 1);
  const policy=await getSettings().catch(()=>({}));
  const off=new Set([...(policy.collections_off||[]),...(policy.lib_disabled||[])]);
  const palettes=ofType('collection').filter(c=>!off.has(c.id) && c.colors?.bg);
  const pending = modal(`<h4>تجربة في إعلان حقيقي</h4><div class="hint" style="margin:0">سيصنع المحرك إعلاناً كاملاً ${it.type === 'ad' ? 'بهذا القالب' : 'يتضمن هذا العنصر'}، وستصلك إشعار عند جاهزيته خلال ٣ إلى ٥ دقائق.</div>
    ${it.legacy||it.type==='collection'?'':`<label class="f">مجموعة الألوان<select id="onePalette"><option value="auto">تلقائي</option>${palettes.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label><div id="oneStrip" style="display:flex;border-radius:12px;overflow:hidden"></div>`}
    <label class="f">المنتج<select id="pid">${products.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
    <div class="row"><button class="btn" data-v="yes">إنشاء الإعلان</button><button class="btn sec" data-v="no">إلغاء</button></div>`);
  const select=$('#onePalette');
  if(select) select.onchange=()=>{
    const c=palettes.find(x=>x.id===select.value);
    $('#oneStrip').innerHTML=c?paletteStrips(c).map(v=>`<i style="background:${v};flex:1;height:36px"></i>`).join(''):'';
  };
  const r=await pending;
  if (!r || r.v !== 'yes') return;
  const pin=it.type==='collection'?`collection=${it.id}`:`collection=${r.onePalette||'auto'} ${it.type==='ad'?'template':'part'}=${it.id}`;
  try { await dispatch('make_product', r.pid, pin); toast('بدأ إنشاء الإعلان، وسيصلك إشعار عند الانتهاء.'); } catch (e) { toast(e.message, 1); }
}

// ------------------------------------------------------------------ الاستيراد والتصدير
async function exportItems(ids, name) {
  toast(`جارٍ تجهيز ${num(ids.length)} عنصر…`);
  const items = []; for (const id of ids) { const it = await loadItem(id); if (it) items.push(it); }
  const text = JSON.stringify({ format: 'misbah-pack', version: 1, name, exported: new Date().toISOString(), items }, null, 1);
  const r = await modal(`<h4>تصدير ${num(items.length)} عنصر</h4><div class="hint" style="margin:0">يمكن استيراد ملف الحزمة في أي استوديو للمصباح إعلانات.</div>
    <div class="row"><button class="btn" data-v="dl">تنزيل الملف</button><button class="btn sec" data-v="copy">نسخ إلى الحافظة</button><button class="btn sec" data-v="repo">حفظ في المستودع</button></div>`);
  if (!r) return;
  if (r.v === 'dl') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = `${slug(name) || 'library'}.misbah.json`; document.body.appendChild(a); a.click(); a.remove(); }
  if (r.v === 'copy') { try { await navigator.clipboard.writeText(text); toast('نُسخ إلى الحافظة.'); } catch (e) { toast('تعذّر النسخ، يرجى استخدام التنزيل.', 1); } }
  if (r.v === 'repo') { const path = `library/exports/${slug(name) || 'library'}-${new Date().toISOString().slice(0, 10)}.json`; try { await commitFiles([{ path, content: text }], `studio: export ${name}`); toast('حُفظ الملف في ' + path); } catch (e) { toast(e.message, 1); } }
}
async function exportPage() {
  frame('تصدير', '<a href="#">الاستوديو</a> / الأدوات'); sidebar('export'); await loadIndex();
  content().innerHTML = `<div class="card"><h3>تصدير المكتبات</h3><div class="hint">اختر المكتبات المراد تصديرها في ملف حزمة واحد، يمكن الاحتفاظ به نسخةً احتياطية أو استيراده في متجر آخر.</div>
    <div class="chk">${GROUPS.map(g => `<label><input type="checkbox" name="eg" value="${g.key}" checked>${g.name}</label>`).join('')}</div>
    <label class="switch" style="margin-top:14px">العناصر التي أضفتها أو عدّلتها فقط<input type="checkbox" id="onlyown"></label>
    <div style="margin-top:14px"><button class="btn" id="go">تصدير</button></div></div>`;
  $('#go').onclick = () => { const ks = $$('[name=eg]:checked').map(c => c.value), types = GROUPS.filter(g => ks.includes(g.key)).flatMap(g => g.types); let l = (IDX.items || []).filter(e => types.includes(e.type)); if ($('#onlyown').checked) l = l.filter(e => (e.src || '').includes('/items/')); if (!l.length) return toast('لا توجد عناصر للتصدير.', 1); exportItems(l.map(e => e.id), 'misbah-library'); };
}
async function importPage() {
  frame('استيراد', '<a href="#">الاستوديو</a> / الأدوات'); sidebar('import'); await loadIndex();
  content().innerHTML = `<div class="card"><h3>استيراد قوالب وعناصر</h3><div class="hint">يقبل الاستوديو ملف حزمة مُصدَّراً من الاستوديو، أو عنصراً واحداً، أو قائمة عناصر بصيغة JSON. الحزم الكبيرة تُحفظ في ملف واحد، فتستوعب المكتبة آلاف العناصر.</div>
    <div class="stack"><label class="btn sec" style="align-self:flex-start">اختيار ملف<input type="file" id="f" accept=".json,application/json" hidden></label>
    <textarea class="code" id="txt" placeholder="أو الصق محتوى JSON هنا" style="min-height:220px"></textarea>
    <div><button class="btn" id="go">متابعة الاستيراد</button></div></div></div>`;
  $('#f').onchange = async e => { const f = e.target.files[0]; if (f) $('#txt').value = await f.text(); };
  $('#go').onclick = () => importData($('#txt').value);
}
async function importData(txt) {
  if (!txt.trim()) return toast('يرجى اختيار ملف أو لصق محتوى.', 1);
  let data; try { data = JSON.parse(txt); } catch (e) { return toast('المحتوى ليس بصيغة JSON صحيحة.', 1); }
  let items = Array.isArray(data) ? data : data.items || [data];
  const bad = items.filter(x => !x || !x.id || !TYPES.includes(x.type));
  items = items.filter(x => x && x.id && TYPES.includes(x.type)).map(x => ({ ...x, id: slug(x.id) || x.id }));
  if (!items.length) return toast('لم يُعثر على عناصر صالحة (كل عنصر يحتاج معرّفاً ونوعاً معروفاً).', 1);
  await loadIndex(true);
  const clash = items.filter(x => byId(x.id)); let mode = 'replace';
  if (clash.length) {
    const c = await modal(`<h4>${num(clash.length)} عنصر موجود مسبقاً</h4><div class="hint code-id" style="margin:0">${clash.slice(0, 8).map(x => esc(x.id)).join('، ')}${clash.length > 8 ? '…' : ''}</div>
      <div class="row"><button class="btn" data-v="replace">استبدال الموجود</button><button class="btn sec" data-v="copy">الاحتفاظ بالاثنين</button><button class="btn sec" data-v="skip">تخطي الموجود</button></div>`);
    if (!c) return; mode = c.v;
  }
  if (mode === 'skip') items = items.filter(x => !byId(x.id));
  if (mode === 'copy') items.forEach(x => { if (byId(x.id)) { let n = 2; while (byId(`${x.id}-${n}`) || items.some(y => y.id === `${x.id}-${n}`)) n++; x.id = `${x.id}-${n}`; } });
  if (!items.length) return toast('لا توجد عناصر جديدة للاستيراد.');
  const codeItems = items.filter(x => x.code);
  if (codeItems.length && !await confirmBox('تنبيه أمني', `يحتوي ${num(codeItems.length)} عنصر على كود يُشغَّل أثناء إنتاج الفيديو. يُنصح باستيراد الحزم من مصادر موثوقة فقط.`, 'المصدر موثوق، متابعة')) return;
  try {
    toast(`جارٍ استيراد ${num(items.length)} عنصر…`);
    if (items.length > 5) {
      const name = slug(data.name || 'import') || 'import', path = `library/packs/${name}-${Date.now().toString(36)}.json`;
      const idx = indexWith(items.map(x => ({ id: x.id, entry: entryOf(x, path) })));
      await commitFiles([{ path, content: JSON.stringify({ format: 'misbah-pack', version: 1, name: data.name || name, items }, null, 1) }, { path: 'library/index.json', content: JSON.stringify(idx) }], `studio: import ${items.length} items`);
      IDX = idx; PACK[path] = { items };
    } else await saveItems(items, `studio: import ${items.length} items`);
    toast(`اكتمل استيراد ${num(items.length)} عنصر${bad.length ? `، وتُجوهل ${num(bad.length)} غير صالح` : ''}.`); location.hash = '#';
  } catch (e) { toast(e.message, 1); }
}

// ------------------------------------------------------------------ الاتصال
function loginPage(err) {
  frame('الاتصال بالمستودع', 'استوديو المصباح'); sidebar('settings');
  content().innerHTML = `<div class="card login"><h3>الاتصال بمستودع المحرك على GitHub</h3><div class="hint">أدخل بيانات المستودع ومفتاح الوصول نفسه المستخدم في التطبيق. يُحفظ المفتاح على هذا المتصفح فقط.</div>
    ${err ? `<div class="hint" style="color:var(--bad);margin:0 0 12px">${esc(err)}</div>` : ''}
    <div class="stack"><label class="f">اسم الحساب<input type="text" id="o" dir="ltr" value="${esc(cfg.owner || '')}" placeholder="mesbah055666-lang"></label>
    <label class="f">اسم المستودع<input type="text" id="r" dir="ltr" value="${esc(cfg.repo || 'almisbah-ads')}"></label>
    <label class="f">مفتاح الوصول (Fine-grained token)<input type="password" id="k" dir="ltr" value="${esc(cfg.token || '')}"></label>
    <div style="display:flex;gap:8px"><button class="btn" id="go">اتصال</button>${cfg.token ? '<button class="btn bad" id="out">تسجيل الخروج من هذا المتصفح</button>' : ''}</div></div></div>`;
  $('#go').onclick = async () => {
    const c = { owner: $('#o').value.trim(), repo: $('#r').value.trim(), token: $('#k').value.trim() };
    if (!c.owner || !c.repo || !c.token) return toast('يرجى تعبئة جميع الحقول.', 1);
    const old = cfg; cfg = c;
    try { const r = await gh(repoPath()); if (!r) throw new Error('لم يُعثر على المستودع، أو لا يملك المفتاح صلاحية الوصول إليه.'); localStorage.setItem('misbah_cfg', JSON.stringify(cfg)); IDX = null; toast('تم الاتصال بنجاح.'); location.hash = '#'; route(); }
    catch (e) { cfg = old; toast(e.message, 1); }
  };
  if ($('#out')) $('#out').onclick = () => { localStorage.removeItem('misbah_cfg'); cfg = {}; IDX = null; loginPage(); };
}

// ------------------------------------------------------------------ التوجيه
async function route() {
  if (previewStop) { previewStop(); previewStop = null; }
  $('#side').classList.remove('open');
  const h = decodeURIComponent(location.hash.slice(1));
  if (!cfg.token || h === 'settings') return loginPage();
  try {
    if (h.startsWith('item/')) await itemPage(h.slice(5));
    else if (h.startsWith('new/')) await itemPage(null, h.slice(4));
    else if (h === 'new') { await loadIndex(); const r = await modal(`<h4>إضافة عنصر جديد</h4><label class="f">النوع<select id="t">${TYPES.map(x => `<option value="${x}">${TYPE_AR[x]}</option>`).join('')}</select></label><div class="row"><button class="btn" data-v="yes">متابعة</button><button class="btn sec" data-v="no">إلغاء</button></div>`); location.hash = r && r.v === 'yes' ? '#new/' + r.t : '#'; }
    else if (h.startsWith('lib/')) await libPage(h.slice(4));
    else if (h === 'import') await importPage();
    else if (h === 'export') await exportPage();
    else await homePage();
  } catch (e) {
    if (/مفتاح GitHub/.test(e.message)) return loginPage(e.message);
    frame('تعذّر التحميل', ''); content().innerHTML = `<div class="card"><h3>حدث خطأ</h3><div class="hint">${esc(e.message)}</div><button class="btn" onclick="location.reload()">إعادة المحاولة</button></div>`;
  }
  window.scrollTo(0, 0);
}
$('#menu').onclick = () => $('#side').classList.toggle('open');
window.addEventListener('hashchange', route);
route();
