/* Al Misbah Ads — Creative Studio.
   A standalone control panel for the creative libraries that feed the motion-graphics engine.
   Every template and element is a JSON file in the engine repository (library/…); nothing here requires code changes in the engine.
   Uses the same GitHub connection as the main app (stored on this device only). */
'use strict';
const API = 'https://api.github.com', WF = 'misbah.yml';
const cfg = JSON.parse(localStorage.getItem('misbah_cfg') || '{}');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RAW = () => `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/main/`;
const ROLES = ['hook', 'hero', 'specs', 'price', 'cta'];
const ROLE_EN = { hook: 'Opening', hero: 'Product', specs: 'Features', price: 'Price', cta: 'Call to action' };
const INDUSTRIES = [['sale', 'Sales & Offers'], ['food', 'Food & Grocery'], ['electronics', 'Electronics'], ['restaurant', 'Restaurants'], ['realestate', 'Real Estate'], ['brand', 'Brand & Luxury'], ['cinematic', 'Cinematic'], ['modern', 'Modern & Trendy']];
const IND_AR = { sale: 'تخفيضات', food: 'أغذية', electronics: 'إلكترونيات', restaurant: 'مطاعم', realestate: 'عقارات', brand: 'علامة تجارية', cinematic: 'سينمائي', modern: 'عصري' };
const TAG_EN = { 'عام': 'General', 'حماسي': 'Energetic', 'جريء': 'Bold', 'مرح': 'Playful', 'ناعم': 'Soft', 'فخم': 'Luxury', 'سينمائي': 'Cinematic', 'عصري': 'Modern', 'تحريري': 'Editorial',
  'تقني': 'Tech', 'نيون': 'Neon', 'ليلي': 'Night', 'ألعاب': 'Gaming', 'تخفيضات': 'Sale', 'أغذية': 'Food', 'مطاعم': 'Restaurant', 'عقارات': 'Real estate', 'علامة تجارية': 'Brand',
  'إلكترونيات': 'Electronics', 'أطفال': 'Kids', 'رياضي': 'Sport', 'سرعة': 'Speed', 'دافئ': 'Warm', 'صحي': 'Healthy', 'منعش': 'Fresh', 'احتفال': 'Celebration', 'ريترو': 'Retro', 'عطور': 'Fragrance',
  'تراثي': 'Heritage', 'نظيف': 'Clean', 'داكن': 'Dark', 'فاتح': 'Light', 'سوشال': 'Social', 'أزياء': 'Fashion', 'معرض': 'Gallery', 'هادئ': 'Calm', 'خليجي': 'Khaleeji', 'كلاسيكي': 'Classic',
  'خط عربي': 'Calligraphy', 'أيقونة': 'Icon', 'سعر': 'Price', 'تصوير': 'Photography', 'فني': 'Artistic', 'ملحمي': 'Epic', 'غامض': 'Mysterious', 'هندسي': 'Architectural', 'استثمار': 'Investment',
  'عائلي': 'Family', 'صيفي': 'Summer', 'أصلي': 'Original', 'هدية': 'Gift', 'جودة': 'Quality', 'جديد': 'New', 'تقييم': 'Rating', 'طبيعي': 'Natural', 'تعليمي': 'Explainer', 'أثاث': 'Furniture' };
const tagEn = t => TAG_EN[t] || t;
const GROUPS = [
  { key: 'ads', name: 'Ad Templates', types: ['ad'], desc: 'Complete ad recipes' },
  { key: 'scenes', name: 'Scene Templates', types: ['scene'], desc: 'Standalone scenes per ad section' },
  { key: 'text', name: 'Text Animations', types: ['text_fx'], desc: 'How words enter and leave' },
  { key: 'product', name: 'Product Animations', types: ['product_fx'], desc: 'How the product moves' },
  { key: 'transitions', name: 'Scene Transitions', types: ['transition'], desc: 'Cuts between scenes' },
  { key: 'frames', name: 'Frames & Backgrounds', types: ['background', 'frame'], desc: 'Backdrops and borders' },
  { key: 'fx', name: 'Visual & Sound Effects', types: ['overlay', 'sound'], desc: 'Overlays and sound design' },
  { key: 'assets', name: 'Fonts, Icons & Graphics', types: ['font', 'icon', 'graphic'], desc: 'Typography and graphic elements' },
];
const TYPE_EN = { ad: 'Ad template', scene: 'Scene', text_fx: 'Text animation', product_fx: 'Product animation', transition: 'Transition', background: 'Background', frame: 'Frame', overlay: 'Visual effect', sound: 'Sound effect', font: 'Font', icon: 'Icon', graphic: 'Graphic' };
const TYPE_DIR = t => t;
const PAGE = 40;

// ------------------------------------------------------------------ helpers
function toast(msg, err) { $$('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 4000); }
function b64enc(str) { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
function sheet(html) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'sheet'; d.innerHTML = `<div class="in" dir="ltr">${html}</div>`; document.body.appendChild(d);
    d.onclick = e => { if (e.target === d) { d.remove(); res(null); } };
    $$('[data-v]', d).forEach(b => b.onclick = () => { const vals = {}; $$('input,select,textarea', d).forEach(x => vals[x.id || x.name] = x.type === 'checkbox' ? x.checked : x.value); d.remove(); res({ v: b.dataset.v, ...vals }); });
  });
}
const confirmBox = (msg, ok = 'Continue') => sheet(`<b style="font-size:16px">${esc(msg)}</b><div class="btns"><button class="btn sec" data-v="no">Cancel</button><button class="btn" data-v="yes">${esc(ok)}</button></div>`).then(r => r && r.v === 'yes');
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const displayName = it => it.name_en || (it.name && /[A-Za-z]/.test(it.name) ? it.name : null) || humanize(it.id);
function humanize(id) { return String(id || '').replace(/^(ad|sc|tx|pr|tr|bg|fr|ov|snd|font|ic|gr)-/, '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); }

// ------------------------------------------------------------------ GitHub
const repoPath = () => `/repos/${cfg.owner}/${cfg.repo}`;
async function gh(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('The GitHub token is invalid or expired.');
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.status === 204 ? {} : r.json();
}
async function raw(path) {
  const r = await fetch(`${API}${repoPath()}/contents/${path}?ref=main&t=${Date.now()}`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status} while reading ${path}`);
  return r.text();
}
const dispatch = (action, id = '', arg = '') => gh(`${repoPath()}/actions/workflows/${WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { action, id: String(id), arg: String(arg) } }) });

/* One commit for any number of files: create blobs, a tree on top of main, a commit, then move main.
   files: [{path, content (string) | base64, delete: true}] */
async function commitFiles(files, message) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh(`${repoPath()}/git/ref/heads/main`);
    const head = await gh(`${repoPath()}/git/commits/${ref.object.sha}`);
    const tree = [];
    for (const f of files) {
      if (f.delete) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
      const blob = await gh(`${repoPath()}/git/blobs`, { method: 'POST', body: JSON.stringify(f.base64 ? { content: f.base64, encoding: 'base64' } : { content: b64enc(f.content), encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const t = await gh(`${repoPath()}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
    const c = await gh(`${repoPath()}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [ref.object.sha] }) });
    try { await gh(`${repoPath()}/git/refs/heads/main`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) }); return c; }
    catch (e) { if (!/422|409/.test(e.message) || attempt === 2) throw e; }        // main moved meanwhile (an ad was saved): try again on top
  }
}

// ------------------------------------------------------------------ library data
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
const META = ['id', 'type', 'name', 'name_en', 'tags', 'industry', 'roles', 'desc', 'legacy', 'kind', 'keywords', 'family', 'author', 'updated'];
function entryOf(it, src) { const e = {}; META.forEach(k => { if (it[k] !== undefined) e[k] = it[k]; }); e.src = src; return e; }
function indexWith(changes) {           // changes: [{id, entry|null}]
  const items = (IDX.items || []).filter(x => !changes.some(c => c.id === x.id));
  changes.forEach(c => { if (c.entry) items.push(c.entry); });
  return { version: 1, updated: new Date().toISOString(), count: items.length, items };
}
async function saveItems(items, message) {
  await loadIndex(true);
  const files = [], changes = [];
  for (const it of items) {
    it.updated = new Date().toISOString().slice(0, 10);
    const path = `library/items/${TYPE_DIR(it.type)}/${it.id}.json`;
    files.push({ path, content: JSON.stringify(it, null, 1) }); changes.push({ id: it.id, entry: entryOf(it, path) }); ITEM[it.id] = it;
  }
  const idx = indexWith(changes);
  files.push({ path: 'library/index.json', content: JSON.stringify(idx) });
  await commitFiles(files, message); IDX = idx;
}
async function removeItem(it) {
  await loadIndex(true);
  const path = `library/items/${TYPE_DIR(it.type)}/${it.id}.json`;
  const e = byId(it.id);
  const files = [];
  if (e && e.src === path && !(await packHas(it.id))) files.push({ path, delete: true });   // own file and no pack copy: just delete it
  else files.push({ path, content: JSON.stringify({ id: it.id, type: it.type, disabled: true }) });   // hide a pack item
  const idx = indexWith([{ id: it.id, entry: null }]); files.push({ path: 'library/index.json', content: JSON.stringify(idx) });
  await commitFiles(files, `studio: remove ${it.id}`); IDX = idx; delete ITEM[it.id];
}
async function packHas(id) {
  const list = await gh(`${repoPath()}/contents/library/packs?ref=main`) || [];
  for (const f of list) { if (!f.name.endsWith('.json')) continue; const p = PACK[f.path] || (PACK[f.path] = JSON.parse(await raw(f.path) || '{"items":[]}')); if ((p.items || []).some(x => x.id === id)) return true; }
  return false;
}

// ------------------------------------------------------------------ live preview (same runtime the engine renders with)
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
  if (!img) img = ['data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect x="90" y="40" width="420" height="720" rx="60" fill="#1b1b2f"/><rect x="115" y="80" width="370" height="640" rx="36" fill="#4fe3ff"/><circle cx="300" cy="400" r="120" fill="#3120ff"/></svg>')];
  SAMPLE = { img, name: name.slice(0, 40), price }; return SAMPLE;
}
const T0 = { hook: [0, 2.6], hero: [2.6, 3.4], specs: [6, 3], price: [9, 3.2], cta: [12.2, 3.4] };
async function resolveRecipe(rec) {
  const get = async (id, kind) => { if (!id) return null; const it = await loadItem(id); return it && it.type === kind ? it : null; };
  const plan = { scenes: {}, extra: {} };
  for (const r of ROLES) { const s = (rec.scenes || {})[r] || {}; plan.scenes[r] = { scene: await get(s.scene, 'scene'), text_fx: await get(s.text_fx, 'text_fx'), product_fx: await get(s.product_fx, 'product_fx'), bg: await get(s.bg, 'background'), params: s.params || {} }; }
  plan.bg = await get(rec.bg, 'background'); plan.frame = await get(rec.frame, 'frame');
  plan.overlays = (await Promise.all((rec.overlays || []).map(o => get(o, 'overlay')))).filter(Boolean);
  plan.transitions = (await Promise.all((rec.transitions || []).slice(0, 4).map(o => get(o, 'transition'))));
  plan.fonts = {};
  for (const k of ['head', 'body']) { const f = await get((rec.fonts || {})[k], 'font'); if (f && f.faces) plan.fonts[k] = { family: f.family, faces: f.faces.map(x => ({ ...x, src: RAW() + x.src })) }; }
  plan.palette = { ...(rec.palette || {}) }; plan.palette.ink = (plan.bg && plan.bg.ink) || '#ffffff';
  plan.assets = {}; plan.icon_keys = [];
  for (const e of [...ofType('icon'), ...ofType('graphic')].slice(0, 400)) { const it = await loadItem(e.id); if (it && it.svg) plan.assets[it.id] = it.svg; if (it && it.keywords) plan.icon_keys.push([it.id, it.keywords]); }
  return plan;
}
async function defaultRecipe() {
  const ads = ofType('ad').filter(a => !a.legacy); const pick = ads.find(a => a.id === 'ad-tech-blue') || ads[0];
  const a = pick ? await loadItem(pick.id) : null;
  return JSON.parse(JSON.stringify(a || { scenes: {} }));
}
/* Builds a preview recipe for any item: an ad as designed, or a default ad with this one part swapped in. Returns {rec, from, to}. */
async function previewRecipe(it) {
  if (it.type === 'ad') return { rec: JSON.parse(JSON.stringify(it)), from: 0, to: 15.6 };
  const rec = await defaultRecipe();
  const set = (k, v) => ROLES.forEach(r => { rec.scenes[r] = rec.scenes[r] || {}; rec.scenes[r][k] = v; });
  switch (it.type) {
    case 'scene': { const role = (it.roles || ['hero'])[0]; rec.scenes[role].scene = it.id; return { rec, from: Math.max(0, T0[role][0] - .2), to: T0[role][0] + T0[role][1] }; }
    case 'text_fx': set('text_fx', it.id); return { rec, from: 0, to: 6 };
    case 'product_fx': set('product_fx', it.id); return { rec, from: 2.4, to: 6 };
    case 'transition': rec.transitions = [it.id, it.id, it.id, it.id]; return { rec, from: 1.6, to: 3.6 };
    case 'background': rec.bg = it.id; return { rec, from: 0, to: 6 };
    case 'frame': rec.frame = it.id; return { rec, from: 0, to: 6 };
    case 'overlay': rec.overlays = [it.id]; return { rec, from: 0, to: 6 };
    case 'font': rec.fonts = { head: it.id, body: it.id }; return { rec, from: 0, to: 6 };
  }
  return null;
}
let previewStop = null;
async function preview(box, it, override) {
  if (previewStop) previewStop();
  box.innerHTML = '<div class="empty" style="color:#fff">Loading preview…</div>';
  const pr = await previewRecipe(override || it); if (!pr) { box.innerHTML = ''; return; }
  if (pr.rec.legacy) { box.innerHTML = '<div class="empty" style="color:#cfd2ff;padding-top:60%">Original template — preview it with “Test in a real ad”.</div>'; return; }
  const [rt, sm] = await Promise.all([runtime(), sample()]);
  const plan = await resolveRecipe(pr.rec);
  ROLES.forEach(r => { const s = plan.scenes[r]; if (!s.scene) { const any = ofType('scene').find(x => (x.roles || []).includes(r)); s.__fill = any && any.id; } });
  for (const r of ROLES) if (plan.scenes[r].__fill) plan.scenes[r].scene = await loadItem(plan.scenes[r].__fill);
  const scenes = {}; ROLES.forEach(r => scenes[r] = T0[r]);
  const ad = { scenes, total: 15.6, hook: ['منتج *جديد*', 'وصل الحين'], words: ['جديد', 'أصلي', 'ضمان', 'توصيل'], title: sm.name, subtitle: 'متوفر الحين في المتجر',
    specs: [{ label: 'شاشة', value: '10.1"' }, { label: 'ذاكرة', value: '64GB' }, { label: 'بطارية', value: '6000mAh' }, { label: 'شبكة', value: '4G' }],
    end: ['لا *تفوّته*', 'اطلبه اليوم'], imgs: sm.img.slice(0, 3), seed: 7, price_value: sm.price, price_text: String(sm.price), old_price: '', tamara: true, limited: false,
    labels: { specs_title: 'المواصفات', price_title: 'والسعر؟', price_note: 'شامل الضريبة', installment: 'وتقدر تقسّطها', cta: 'اطلبه الآن' }, cta: 'اطلبه الآن',
    brand: 'متجر المصباح الأزرق', url: 'bluem.co', logo: true, transitions: false, accent: (plan.palette.acc || '#3120ff'), accent2: (plan.palette.acc2 || '#4fe3ff'), plan };
  const doc = `<!DOCTYPE html><html lang="ar"><head><meta charset="utf-8"><base href="${RAW()}engine/template/"><style>${rt.css}</style><style>${rt.extra}</style></head><body><div id="cam" class="a"></div><script>${rt.base}<\/script><script>${rt.comp}<\/script></body></html>`;
  box.innerHTML = ''; const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts allow-same-origin'); box.appendChild(fr);
  const fit = () => { fr.style.transform = `scale(${box.clientWidth / 1080})`; }; fit(); window.addEventListener('resize', fit);
  fr.srcdoc = doc;
  await new Promise(r => fr.onload = r);
  const w = fr.contentWindow; let errs = [];
  w.onerror = (m) => errs.push(m);
  try { await w.setup(ad); } catch (e) { box.insertAdjacentHTML('beforeend', `<div class="toast err" style="position:absolute;bottom:10px">${esc(e.message)}</div>`); }
  let run = true, t0 = performance.now(), paused = false, tt = pr.from;
  const loop = () => { if (!run) return; if (!paused) { tt = pr.from + ((performance.now() - t0) / 1000) % (pr.to - pr.from + .6); } try { w.render(Math.min(tt, pr.to)); } catch (e) { } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  previewStop = () => { run = false; window.removeEventListener('resize', fit); };
  box.dataset.ok = 1;
  return { restart: () => { t0 = performance.now(); paused = false; }, toggle: () => { paused = !paused; if (!paused) t0 = performance.now() - (tt - pr.from) * 1000; return paused; } };
}

// sound preview: the same recipe format the engine synthesises (WebAudio approximation)
function playSound(it) {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  if (it.kind === 'file' && it.file) { const a = new Audio(RAW() + it.file); a.play(); return; }
  if (it.kind === 'pack') { [0, .35, .7, 1.1].forEach((t, i) => blip(ac, t, [180, 600, 900, 1300][i])); return; }
  for (const l of it.layers || []) {
    const st = ac.currentTime + (+l.start || 0), d = +l.dur || .3, g = ac.createGain();
    let src;
    if (l.wave === 'noise') { const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; src = ac.createBufferSource(); src.buffer = b; }
    else { src = ac.createOscillator(); src.type = { saw: 'sawtooth', tri: 'triangle' }[l.wave] || l.wave || 'sine'; src.frequency.setValueAtTime(+l.f0 || 440, st); src.frequency.exponentialRampToValueAtTime(Math.max(20, +l.f1 || +l.f0 || 440), st + d); }
    let node = src;
    if (l.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200 + l.lp * 6000; node.connect(f); node = f; }
    if (l.hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 200 + l.hp * 6000; node.connect(f); node = f; }
    node.connect(g); g.connect(ac.destination);
    const a = +l.attack || .004, peak = (+l.gain || .5) * .8;
    g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(peak, st + a); g.gain.setTargetAtTime(0.0001, st + a, 1 / Math.max(.5, +l.decay || 8));
    src.start(st); src.stop(st + d + .05);
  }
}
function blip(ac, t, f) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination); const s = ac.currentTime + t; g.gain.setValueAtTime(.3, s); g.gain.exponentialRampToValueAtTime(.001, s + .25); o.start(s); o.stop(s + .3); }

// ------------------------------------------------------------------ starters for new items (documented contracts)
const STARTERS = {
  scene: { roles: ['hero'], params: {}, css: '.X .title{color:var(--ink);font-family:var(--fh)}', code:
`// Scene: draws one section of the ad. "api" gives you the data and helpers.
// api.A = ad data (title, subtitle, hook, specs, price_text, end, cta, brand, url, labels)
// api.text(node, text, {at}) animates text with the chosen text animation
// api.product(node, {img, at}) shows the product with the chosen product animation
// api.on((t, lt) => {...}) runs every frame. t = ad time, lt = time since this scene began.
const {A, el, text, product, s, d, on, sfx, fit} = api;
const t1 = el('div', 'a big title'); t1.style.top = '300px';
text(t1, A.title, {at: s + .3}); fit(t1, 96, 46, 14);
const box = el('div', 'a'); Object.assign(box.style, {left: '140px', top: '560px', width: '800px', height: '900px'});
product(box, {at: s + .1});
sfx(s + .1, 'whoosh', .6);` },
  text_fx: { params: { stagger: .07, dur: .5 }, code: `// n = one word (or line). q: 0→1 entering, x: 0→1 leaving, i = word index, P = params, t = time.\nconst e = eo(q);\nS(n, e * (1 - x), \`translateY(\${(1 - e) * 80}px) scale(\${.8 + .2 * e})\`);` },
  product_fx: { params: { dur: .8 }, code: `// n = product wrapper. q: 0→1 entering, lt = seconds since it appeared, x: 0→1 leaving.\nconst e = back(q);\nS(n, cl(q * 3) * (1 - x), \`translateY(\${(1 - e) * 300 + Math.sin(lt * 2) * 12}px) scale(\${.7 + .3 * e})\`);` },
  transition: { code: `// Return a function of time. c = the cut time, col = a colour from the palette. Cover the screen around c.\nconst {el} = api; const d = el('div', 'a'); Object.assign(d.style, {inset: 0, background: col});\nreturn t => { const a = eio(p(t, c - .3, .3)), b = eio(p(t, c, .3)); d.style.transform = \`translateX(\${(1 - a) * 1100 - b * 1100}px)\`; };` },
  background: { code: `// Full-screen background behind every scene. Return a function of time for motion.\nconst {el, root} = api; root.style.background = 'linear-gradient(180deg,var(--acc),#000)';\nconst g = el('div', 'a'); Object.assign(g.style, {inset: 0, background: 'radial-gradient(circle at 50% 40%,var(--acc2),transparent 60%)', opacity: .5});\nreturn t => g.style.transform = \`scale(\${1 + .05 * Math.sin(t)})\`;` },
  frame: { code: `// Drawn above the scenes (borders, bars, badges).\nconst {el} = api; const d = el('div', 'a'); Object.assign(d.style, {left: '30px', top: '30px', width: '1020px', height: '1860px', border: '4px solid var(--acc2)', borderRadius: '40px'});\nreturn t => d.style.opacity = .6 + .4 * Math.sin(t * 2);` },
  overlay: { code: `// Visual effect on top of everything (particles, light, grain).\nconst {el} = api; const ps = [];\nfor (let i = 0; i < 30; i++) { const d = el('div', 'a'); Object.assign(d.style, {width: '8px', height: '8px', borderRadius: '50%', background: '#fff'}); ps.push([d, rnd(i) * 1080, rnd(i + 1) * 1920]); }\nreturn t => ps.forEach(([d, x, y], i) => d.style.transform = \`translate(\${x}px,\${(y - t * 100) % 1920}px)\`);` },
  sound: { kind: 'synth', replaces: 'whoosh', layers: [{ wave: 'noise', dur: .4, attack: .2, decay: 6, gain: .5, lp: .3 }] },
  font: { family: '', faces: [] }, icon: { keywords: [], svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>' },
  graphic: { svg: '<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><circle cx="100" cy="100" r="90" fill="currentColor"/></svg>' },
  ad: { industry: [], palette: { acc: '#3120ff', acc2: '#4fe3ff' }, fonts: { head: 'font-cairo', body: 'font-cairo' }, bg: 'bg-aurora', frame: null, overlays: [], transitions: ['tr-iris', 'tr-tiles', 'tr-flash', 'tr-split'], sounds: ['snd-pack-punchy'], music: 'trap',
    scenes: { hook: { scene: 'sc-hook-big', text_fx: 'tx-rise', product_fx: 'pr-float' }, hero: { scene: 'sc-hero-center', text_fx: 'tx-rise', product_fx: 'pr-float' }, specs: { scene: 'sc-specs-chips', text_fx: 'tx-pop', product_fx: 'pr-float' }, price: { scene: 'sc-price-card', text_fx: 'tx-pop', product_fx: 'pr-float' }, cta: { scene: 'sc-cta-button', text_fx: 'tx-rise', product_fx: 'pr-float' } } },
};

// ------------------------------------------------------------------ pages
const main = () => $('#main');
function hero(title, sub, back) {
  return `<div class="hero"><div class="top">${back ? `<a class="back" href="${back}">←</a>` : ''}<div class="grow"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div></div>`;
}
function iconOf(e) {
  if (e.type === 'ad') return '🎬'; if (e.type === 'scene') return '▣'; if (e.type === 'text_fx') return 'Aa'; if (e.type === 'product_fx') return '◈'; if (e.type === 'transition') return '⇄';
  if (e.type === 'background') return '▦'; if (e.type === 'frame') return '▢'; if (e.type === 'overlay') return '✦'; if (e.type === 'sound') return '♪'; if (e.type === 'font') return 'ع';
  return '◆';
}
const st = { group: 'ads', q: '', ind: '', tag: '', type: '', page: 1 };

async function home() {
  main().innerHTML = hero('Creative Studio', 'Libraries that feed the motion-graphics engine', './index.html#settings') + '<div class="busy"><div class="spin"></div>Loading the libraries…</div>';
  await loadIndex();
  const g = GROUPS.find(x => x.key === st.group) || GROUPS[0];
  let list = (IDX.items || []).filter(e => g.types.includes(e.type));
  const tagCount = {}; list.forEach(e => (e.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
  const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[0]);
  if (st.type) list = list.filter(e => e.type === st.type);
  if (st.ind) list = list.filter(e => (e.industry || []).includes(st.ind) || (e.tags || []).includes(IND_AR[st.ind]));
  if (st.tag) list = list.filter(e => (e.tags || []).includes(st.tag));
  if (st.q) { const q = st.q.toLowerCase(); list = list.filter(e => [e.id, e.name, e.name_en, e.desc, ...(e.tags || []).map(tagEn), ...(e.tags || [])].join(' ').toLowerCase().includes(q)); }
  const shown = list.slice(0, st.page * PAGE);
  main().innerHTML = hero('Creative Studio', `${IDX.count || IDX.items.length} items across 8 libraries`, './index.html#settings') + `
  <div class="libs">${GROUPS.map(x => `<button class="lib ${x.key === g.key ? 'on' : ''}" data-g="${x.key}"><span class="n">${(IDX.items || []).filter(e => x.types.includes(e.type)).length}</span><b>${x.name}</b><span class="mut small">${x.desc}</span></button>`).join('')}</div>
  <div class="card">
    <div class="row"><input type="text" id="q" placeholder="Search ${esc(g.name.toLowerCase())}…" value="${esc(st.q)}"><button class="btn" id="new" style="width:auto;white-space:nowrap">+ New</button></div>
    ${g.types.length > 1 ? `<div class="tabs" id="types"><button data-t="" class="${!st.type ? 'on' : ''}">All</button>${g.types.map(t => `<button data-t="${t}" class="${st.type === t ? 'on' : ''}">${TYPE_EN[t]}</button>`).join('')}</div>` : ''}
    ${['ads', 'scenes', 'frames', 'text', 'product', 'transitions', 'fx'].includes(g.key) ? `<div class="tabs" id="inds"><button data-i="" class="${!st.ind ? 'on' : ''}">All industries</button>${INDUSTRIES.map(([k, n]) => `<button data-i="${k}" class="${st.ind === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
    <div class="tabs" id="tags"><button data-tag="" class="${!st.tag ? 'on' : ''}">All styles</button>${topTags.map(t => `<button data-tag="${esc(t)}" class="${st.tag === t ? 'on' : ''}">${esc(tagEn(t))}</button>`).join('')}</div>
    <div class="mut small">${list.length} result${list.length === 1 ? '' : 's'}</div>
  </div>
  <div class="grid">${shown.map(card).join('') || '<div class="empty">Nothing matches these filters.</div>'}</div>
  ${list.length > shown.length ? '<button class="btn sec" id="more">Show more</button>' : ''}
  <div class="card"><b>Library tools</b>
    <div class="btns"><button class="btn sec" id="imp">Import</button><button class="btn sec" id="exp">Export ${st.q || st.tag || st.ind || st.type ? 'filtered' : 'this library'}</button></div>
    <div class="btns"><button class="btn sec" id="expall">Export everything</button><button class="btn sec" id="reidx">Rebuild index</button></div>
    <div class="mut small">Items are JSON files in <b>library/</b> of ${esc(cfg.owner)}/${esc(cfg.repo)}. Adding a file adds a template — no code changes needed.</div>
  </div>`;
  $$('[data-g]').forEach(b => b.onclick = () => { Object.assign(st, { group: b.dataset.g, type: '', tag: '', page: 1 }); home(); });
  $$('#types [data-t]').forEach(b => b.onclick = () => { st.type = b.dataset.t; st.page = 1; home(); });
  $$('#inds [data-i]').forEach(b => b.onclick = () => { st.ind = b.dataset.i; st.page = 1; home(); });
  $$('#tags [data-tag]').forEach(b => b.onclick = () => { st.tag = b.dataset.tag; st.page = 1; home(); });
  let tm; $('#q').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { st.q = e.target.value; st.page = 1; home().then(() => { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 350); };
  $$('[data-id]').forEach(b => b.onclick = () => location.hash = '#item/' + b.dataset.id);
  if ($('#more')) $('#more').onclick = () => { st.page++; home(); };
  $('#new').onclick = async () => {
    const t = g.types.length === 1 ? g.types[0] : (await sheet(`<b>New item</b><select id="t">${g.types.map(x => `<option value="${x}">${TYPE_EN[x]}</option>`).join('')}</select><div class="btns"><button class="btn sec" data-v="no">Cancel</button><button class="btn" data-v="yes">Create</button></div>`) || {}).t;
    if (t) location.hash = '#new/' + t;
  };
  $('#imp').onclick = importFlow;
  $('#exp').onclick = () => exportItems(list.map(e => e.id), `${g.key}${st.tag ? '-' + slug(tagEn(st.tag)) : ''}`);
  $('#expall').onclick = () => exportItems((IDX.items || []).map(e => e.id), 'misbah-library');
  $('#reidx').onclick = async () => { await dispatch('lib_index'); toast('Rebuilding the index on GitHub. It takes about a minute.'); };
}
function card(e) {
  const sw = e.type === 'ad' && e.palette ? '' : '';
  return `<div class="it" data-id="${esc(e.id)}"><div class="ic">${iconOf(e)}</div><div class="grow"><div class="ttl">${esc(displayName(e))}</div>
    <div class="mut small">${TYPE_EN[e.type]}${e.roles ? ' · ' + e.roles.map(r => ROLE_EN[r]).join(', ') : ''}${e.industry ? ' · ' + e.industry.map(i => (INDUSTRIES.find(x => x[0] === i) || [0, i])[1]).join(', ') : ''}</div>
    <div>${(e.tags || []).slice(0, 4).map(t => `<span class="tg">${esc(tagEn(t))}</span>`).join('')}${e.legacy ? '<span class="tg">Original</span>' : ''}</div></div></div>`;
}

// ------------------------------------------------------------------ item page (view / edit / create)
async function itemPage(id, newType) {
  await loadIndex();
  let it, isNew = !!newType;
  if (isNew) it = { id: '', type: newType, name: '', name_en: '', tags: [], ...JSON.parse(JSON.stringify(STARTERS[newType] || {})) };
  else { main().innerHTML = hero('Loading…', '', '#') + '<div class="busy"><div class="spin"></div>Opening the item…</div>'; it = await loadItem(id); if (!it) { main().innerHTML = hero('Not found', '', '#') + '<div class="empty">This item does not exist.</div>'; return; } it = JSON.parse(JSON.stringify(it)); }
  const T = it.type, g = GROUPS.find(x => x.types.includes(T));
  const canPreview = ['ad', 'scene', 'text_fx', 'product_fx', 'transition', 'background', 'frame', 'overlay', 'font'].includes(T);
  const opts = (type, cur, none) => (none ? `<option value="">— none —</option>` : '') + ofType(type).filter(e => !e.legacy).map(e => `<option value="${esc(e.id)}" ${e.id === cur ? 'selected' : ''}>${esc(displayName(e))}</option>`).join('');
  const multi = (type, cur, name) => `<div class="chk">${ofType(type).map(e => `<label><input type="checkbox" name="${name}" value="${esc(e.id)}" ${(cur || []).includes(e.id) ? 'checked' : ''}>${esc(displayName(e))}</label>`).join('')}</div>`;
  const sceneOpts = (role, cur) => ofType('scene').filter(e => (e.roles || []).includes(role)).map(e => `<option value="${esc(e.id)}" ${e.id === cur ? 'selected' : ''}>${esc(displayName(e))}</option>`).join('');
  main().innerHTML = hero(isNew ? `New ${TYPE_EN[T].toLowerCase()}` : displayName(it), isNew ? g.name : `${TYPE_EN[T]} · ${it.id}`, '#') + `
  ${canPreview ? `<div class="card"><div class="pv" id="pv"></div><div class="pvbar"><button id="rp">↺ Replay</button><button id="pp">❚❚ Pause</button><button id="rf">⟳ Refresh with my edits</button></div><div class="mut small" style="text-align:center">Live preview with the same runtime the engine uses for real videos.</div></div>` : ''}
  ${T === 'sound' ? `<div class="card"><button class="btn" id="play">▶ Play sound</button><div class="mut small">${it.kind === 'pack' ? 'A built-in sound pack. The engine uses it as the base kit for the ad.' : 'Browser approximation of the sound the engine will synthesise.'}</div></div>` : ''}
  ${['icon', 'graphic'].includes(T) ? `<div class="card"><div class="svgbox"><div id="svgpv">${it.svg || ''}</div><div style="color:#ff2d55">${it.svg || ''}</div><div style="background:#111;color:#4fe3ff">${it.svg || ''}</div></div></div>` : ''}
  ${it.legacy ? '<div class="card"><b>Original template</b><div class="mut">One of the six built-in templates. It can be enabled, disabled or tested, but its design lives in the engine code.</div></div>' : ''}
  <div class="card">
    <b>Details</b>
    <div class="two"><label class="f">Name (English)<input type="text" id="name_en" value="${esc(it.name_en || '')}" placeholder="${esc(humanize(it.id) || 'e.g. Neon Price Box')}"></label>
    <label class="f">Name (Arabic)<input type="text" id="name" dir="rtl" value="${esc(it.name || '')}"></label></div>
    <label class="f">ID <span class="mut">${isNew ? 'lowercase letters, numbers and dashes — permanent' : 'permanent'}</span><input type="text" id="iid" value="${esc(it.id)}" ${isNew ? '' : 'disabled'} placeholder="${{ ad: 'ad-', scene: 'sc-', text_fx: 'tx-', product_fx: 'pr-', transition: 'tr-', background: 'bg-', frame: 'fr-', overlay: 'ov-', sound: 'snd-', font: 'font-', icon: 'ic-', graphic: 'gr-' }[T]}my-item"></label>
    <label class="f">Style tags <span class="mut">comma-separated (Arabic or English)</span><input type="text" id="tags" value="${esc((it.tags || []).join(', '))}"></label>
    ${['ad', 'scene'].includes(T) || it.industry ? `<div class="f"><b style="font-size:14px">Industries</b><div class="chk">${INDUSTRIES.map(([k, n]) => `<label><input type="checkbox" name="ind" value="${k}" ${(it.industry || []).includes(k) ? 'checked' : ''}>${n}</label>`).join('')}</div></div>` : ''}
    ${T === 'scene' ? `<div class="f"><b style="font-size:14px">Ad sections this scene can fill</b><div class="chk">${ROLES.map(r => `<label><input type="checkbox" name="role" value="${r}" ${(it.roles || []).includes(r) ? 'checked' : ''}>${ROLE_EN[r]}</label>`).join('')}</div></div>` : ''}
    <label class="f">Description<input type="text" id="desc" value="${esc(it.desc || '')}"></label>
    ${['scene', 'text_fx', 'product_fx'].includes(T) ? `<label class="switch">Needs a dark background (glow / neon)<input type="checkbox" id="dark" ${it.dark_only ? 'checked' : ''}></label>` : ''}
  </div>
  ${T === 'ad' && !it.legacy ? `<div class="card"><b>Composition</b>
    <div class="roles"><b></b><b>Scene</b><b>Text</b><b>Product</b>${ROLES.map(r => { const s = (it.scenes || {})[r] || {}; return `<span>${ROLE_EN[r]}</span><select data-r="${r}" data-k="scene">${sceneOpts(r, s.scene)}</select><select data-r="${r}" data-k="text_fx">${opts('text_fx', s.text_fx)}</select><select data-r="${r}" data-k="product_fx">${opts('product_fx', s.product_fx)}</select>`; }).join('')}</div>
    <div class="two"><label class="f">Background<select id="a_bg">${opts('background', it.bg)}</select></label><label class="f">Frame<select id="a_frame">${opts('frame', it.frame, true)}</select></label></div>
    <div class="two"><label class="f">Heading font<select id="a_fh">${opts('font', (it.fonts || {}).head)}</select></label><label class="f">Body font<select id="a_fb">${opts('font', (it.fonts || {}).body)}</select></label></div>
    <div class="two"><label class="f">Primary colour<input type="color" id="a_acc" value="${esc((it.palette || {}).acc || '#3120ff')}" style="width:100%;height:44px"></label><label class="f">Accent colour<input type="color" id="a_acc2" value="${esc((it.palette || {}).acc2 || '#4fe3ff')}" style="width:100%;height:44px"></label></div>
    <div class="f"><b style="font-size:14px">Transitions (one per cut)</b><div class="two">${[0, 1, 2, 3].map(i => `<select data-tx="${i}">${opts('transition', (it.transitions || [])[i])}</select>`).join('')}</div></div>
    <div class="f"><b style="font-size:14px">Visual effects</b>${multi('overlay', it.overlays, 'ov')}</div>
    <div class="f"><b style="font-size:14px">Sound</b>${multi('sound', it.sounds, 'snd')}</div>
    <label class="f">Free music style<select id="a_music">${['trap', 'house', 'khaleeji', 'lofi'].map(m => `<option ${it.music === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
  </div>` : ''}
  ${'code' in it || STARTERS[T] && 'code' in STARTERS[T] ? `<div class="card"><b>Code</b><div class="mut small">JavaScript run by the renderer. See the comments in a new item for the contract.</div><textarea class="code" id="code" spellcheck="false">${esc(it.code || '')}</textarea>
    ${['scene', 'background', 'frame', 'overlay', 'transition'].includes(T) ? `<b>CSS</b><div class="mut small">Use <code>.X</code> for “this item” so styles never collide.</div><textarea class="code" id="css" spellcheck="false" style="min-height:90px">${esc(it.css || '')}</textarea>` : ''}
    <b>Parameters (JSON)</b><textarea class="code" id="params" spellcheck="false" style="min-height:60px">${esc(JSON.stringify(it.params || {}, null, 1))}</textarea></div>` : ''}
  ${['icon', 'graphic'].includes(T) ? `<div class="card"><b>SVG</b><textarea class="code" id="svg" spellcheck="false">${esc(it.svg || '')}</textarea><label class="btn sec">Upload SVG file<input type="file" id="svgf" accept=".svg,image/svg+xml" hidden></label>${T === 'icon' ? `<label class="f">Match keywords <span class="mut">spec words that should show this icon</span><input type="text" id="kw" dir="auto" value="${esc((it.keywords || []).join(', '))}"></label>` : ''}</div>` : ''}
  ${T === 'font' ? `<div class="card"><b>Font files</b><label class="f">Family name<input type="text" id="family" value="${esc(it.family || '')}"></label><div class="mut small">${(it.faces || []).map(f => `${esc(f.src.split('/').pop())} · ${f.weight}${f.range ? ' · Arabic' : ''}`).join('<br>') || 'No files yet.'}</div><label class="btn sec">Upload .woff2 / .ttf files<input type="file" id="fontf" accept=".woff2,.woff,.ttf,.otf" multiple hidden></label><label class="f">Weight of uploaded files<input type="number" id="fw" value="700"></label><label class="switch">Display font (headings only)<input type="checkbox" id="disp" ${it.display_only ? 'checked' : ''}></label></div>` : ''}
  ${T === 'sound' && it.kind !== 'pack' ? `<div class="card"><b>Sound recipe</b><div class="mut small">Layers of noise / sine / square / saw / tri with sweeps (f0→f1), attack, decay, filters (lp/hp 0–1) and drive. Or upload a recorded file.</div><label class="f">Replaces built-in sound<select id="repl">${['', 'whoosh', 'hit', 'hit_soft', 'pop', 'riser', 'ding', 'shimmer', 'tick'].map(k => `<option ${it.replaces === k ? 'selected' : ''} value="${k}">${k || '— none (scenes call it by ID) —'}</option>`).join('')}</select></label><textarea class="code" id="layers" spellcheck="false">${esc(JSON.stringify(it.layers || [], null, 1))}</textarea><label class="btn sec">Upload a sound file (.wav / .mp3)<input type="file" id="sndf" accept="audio/*" hidden></label>${it.file ? `<div class="mut small">File: ${esc(it.file)}</div>` : ''}</div>` : ''}
  <div class="card"><b>Advanced: full JSON</b><textarea class="code" id="json" spellcheck="false" style="min-height:120px"></textarea><button class="btn sec" id="applyjson">Apply JSON to the form</button></div>
  <div class="card">
    <div class="btns"><button class="btn" id="save">${isNew ? 'Create' : 'Save changes'}</button><button class="btn sec" id="try">Test in a real ad</button></div>
    ${isNew ? '' : '<div class="btns"><button class="btn sec" id="dup">Duplicate</button><button class="btn sec" id="exp1">Export</button></div><button class="btn bad" id="del">Delete</button>'}
    <div class="mut small">Saving writes one commit to GitHub. The next ads can use it straight away.</div>
  </div>`;
  const pending = {};       // uploads to commit with the item
  $('#json').value = JSON.stringify(it, null, 1);
  function collect() {
    const x = JSON.parse(JSON.stringify(it));
    x.name_en = $('#name_en').value.trim(); x.name = $('#name').value.trim() || x.name_en;
    if (isNew) x.id = slug($('#iid').value) || slug(x.name_en);
    x.tags = $('#tags').value.split(',').map(s => s.trim()).filter(Boolean);
    const inds = $$('[name=ind]:checked').map(c => c.value); if ($$('[name=ind]').length) x.industry = inds;
    if (T === 'scene') x.roles = $$('[name=role]:checked').map(c => c.value);
    x.desc = $('#desc').value.trim();
    if ($('#dark')) { if ($('#dark').checked) x.dark_only = true; else delete x.dark_only; }
    if ($('#code')) x.code = $('#code').value;
    if ($('#css')) x.css = $('#css').value;
    if ($('#params')) { try { x.params = JSON.parse($('#params').value || '{}'); } catch (e) { throw new Error('Parameters are not valid JSON.'); } }
    if ($('#svg')) x.svg = $('#svg').value.trim();
    if ($('#kw')) x.keywords = $('#kw').value.split(',').map(s => s.trim()).filter(Boolean);
    if ($('#family')) { x.family = $('#family').value.trim(); if ($('#disp').checked) x.display_only = true; else delete x.display_only; }
    if ($('#layers')) { try { x.layers = JSON.parse($('#layers').value || '[]'); } catch (e) { throw new Error('Sound layers are not valid JSON.'); } x.replaces = $('#repl').value || undefined; }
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
  if (canPreview) { ctl = await (isNew ? draftPreview(collect()) : preview($('#pv'), it)).catch(e => { $('#pv').innerHTML = `<div class="empty" style="color:#fff">Preview unavailable: ${esc(e.message)}</div>`; }); }
  if ($('#rp')) $('#rp').onclick = () => ctl && ctl.restart();
  if ($('#pp')) $('#pp').onclick = () => { if (ctl) $('#pp').textContent = ctl.toggle() ? '▶ Play' : '❚❚ Pause'; };
  if ($('#rf')) $('#rf').onclick = async () => { try { ctl = await draftPreview(collect()); } catch (e) { toast(e.message, 1); } };
  if ($('#play')) $('#play').onclick = () => { try { playSound(collect()); } catch (e) { toast(e.message, 1); } };
  if ($('#svg')) $('#svg').oninput = () => $$('.svgbox div').forEach(d => d.innerHTML = $('#svg').value);
  if ($('#svgf')) $('#svgf').onchange = async e => { const f = e.target.files[0]; if (f) { $('#svg').value = (await f.text()).replace(/<\?xml[^>]*>/, '').trim(); $('#svg').oninput(); } };
  if ($('#fontf')) $('#fontf').onchange = async e => {
    for (const f of e.target.files) { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); const path = `library/assets/fonts/${slug(f.name.replace(/\.[^.]+$/, ''))}.${f.name.split('.').pop().toLowerCase()}`; pending[path] = btoa(s); it.faces = (it.faces || []).concat([{ src: path, weight: +$('#fw').value || 700 }]); }
    toast(`${e.target.files.length} file(s) ready. Save to upload.`);
  };
  if ($('#sndf')) $('#sndf').onchange = async e => { const f = e.target.files[0]; if (!f) return; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); const path = `library/assets/sounds/${slug(f.name.replace(/\.[^.]+$/, ''))}.${f.name.split('.').pop().toLowerCase()}`; pending[path] = btoa(s); it.kind = 'file'; it.file = path; toast('Sound file ready. Save to upload.'); };
  $('#applyjson').onclick = () => { try { const x = JSON.parse($('#json').value); if (!isNew && x.id !== it.id) throw new Error('The ID cannot change. Use Duplicate instead.'); it = x; ITEM[it.id] = it; itemPage(it.id, isNew ? it.type : null); toast('Applied. Review, then save.'); } catch (e) { toast(e.message, 1); } };
  $('#save').onclick = async () => {
    let x; try { x = collect(); } catch (e) { return toast(e.message, 1); }
    if (!x.id || !/^[a-z0-9][a-z0-9-]{1,60}$/.test(x.id)) return toast('Please enter a valid ID (lowercase letters, numbers, dashes).', 1);
    if (isNew && byId(x.id) && byId(x.id).src !== '__draft') return toast('This ID already exists. Choose another one.', 1);
    if (T === 'scene' && !(x.roles || []).length) return toast('Choose at least one ad section for this scene.', 1);
    if (x.code) { try { new Function('api', 'n', 'q', 'x', 'i', 'P', 't', 'lt', 'c', 'col', x.code); } catch (e) { return toast('Code error: ' + e.message, 1); } }
    $('#save').disabled = true; $('#save').textContent = 'Saving…';
    try {
      if (Object.keys(pending).length) await commitFiles(Object.entries(pending).map(([path, base64]) => ({ path, base64 })), `studio: upload files for ${x.id}`);
      IDX.items = IDX.items.filter(e => e.src !== '__draft');
      await saveItems([x], `studio: ${isNew ? 'add' : 'update'} ${x.id}`); toast('Saved to the library.'); location.hash = '#item/' + x.id; if (!isNew) itemPage(x.id);
    } catch (e) { toast(e.message, 1); $('#save').disabled = false; $('#save').textContent = isNew ? 'Create' : 'Save changes'; }
  };
  $('#try').onclick = () => tryInAd(isNew ? null : it);
  if ($('#dup')) $('#dup').onclick = async () => { const x = collect(); let n = 2; while (byId(`${x.id}-${n}`)) n++; x.id = `${x.id}-${n}`; x.name_en = (x.name_en || humanize(it.id)) + ' (copy)'; x.name = (x.name || '') + ' (نسخة)'; delete x.legacy; try { await saveItems([x], `studio: duplicate ${it.id}`); toast('Copy created.'); location.hash = '#item/' + x.id; } catch (e) { toast(e.message, 1); } };
  if ($('#exp1')) $('#exp1').onclick = () => exportItems([it.id], it.id);
  if ($('#del')) $('#del').onclick = async () => {
    const users = T !== 'ad' ? ofType('ad').length : 0;
    if (!await confirmBox(`Delete “${displayName(it)}”? Ad templates that use it will receive a replacement part automatically.`, 'Delete')) return;
    try { await removeItem(it); toast('Deleted.'); location.hash = '#'; } catch (e) { toast(e.message, 1); }
  };
}

async function tryInAd(it) {
  if (!it) return toast('Save the item first.', 1);
  let products = [];
  try { const c = JSON.parse(await raw('data/catalog.json') || '{}'); products = Object.values(c.products || {}).slice(0, 200); } catch (e) { }
  if (!products.length) return toast('No products synced yet. Sync products from Salla in the main app first.', 1);
  const r = await sheet(`<b style="font-size:16px">Test in a real ad</b><div class="mut">The engine will make a complete ad with ${it.type === 'ad' ? 'this template' : 'this element'} and notify you when it is ready (3–5 minutes).</div>
    <select id="pid">${products.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
    <div class="btns"><button class="btn sec" data-v="no">Cancel</button><button class="btn" data-v="yes">Make the ad</button></div>`);
  if (!r || r.v !== 'yes') return;
  const note = it.type === 'ad' ? `template=${it.id}` : `part=${it.id}`;
  try { await dispatch('make_product', r.pid, note); toast('Started. You will get a notification when the ad is ready.'); } catch (e) { toast(e.message, 1); }
}

// ------------------------------------------------------------------ import / export
async function exportItems(ids, name) {
  toast(`Preparing ${ids.length} item(s)…`);
  const items = [];
  for (const id of ids) { const it = await loadItem(id); if (it) items.push(it); }
  const pack = { format: 'misbah-pack', version: 1, name, exported: new Date().toISOString(), items };
  const text = JSON.stringify(pack, null, 1);
  const r = await sheet(`<b style="font-size:16px">Export ${items.length} item(s)</b><div class="mut">A pack file can be imported into any Al Misbah Ads studio.</div>
    <button class="btn" data-v="dl">Download file</button><button class="btn sec" data-v="copy">Copy to clipboard</button><button class="btn sec" data-v="repo">Save to the repository (library/exports)</button>`);
  if (!r) return;
  if (r.v === 'dl') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = `${slug(name) || 'library'}.misbah.json`; document.body.appendChild(a); a.click(); a.remove(); }
  if (r.v === 'copy') { try { await navigator.clipboard.writeText(text); toast('Copied.'); } catch (e) { if (window.MisbahNative) { window.MisbahNative.postMessage(JSON.stringify({ type: 'copy', text })); toast('Copied.'); } else toast('Copy failed. Use download instead.', 1); } }
  if (r.v === 'repo') { const path = `library/exports/${slug(name) || 'library'}-${new Date().toISOString().slice(0, 10)}.json`; try { await commitFiles([{ path, content: text }], `studio: export ${name}`); toast('Saved to ' + path); } catch (e) { toast(e.message, 1); } }
}
const TYPES = ['ad', 'scene', 'text_fx', 'product_fx', 'transition', 'background', 'frame', 'overlay', 'sound', 'font', 'icon', 'graphic'];
async function importFlow() {
  const r = await sheet(`<b style="font-size:16px">Import</b><div class="mut">A pack exported from a studio (.json), a single item, or a list of items. You can also paste JSON.</div>
    <label class="btn sec">Choose file<input type="file" id="f" accept=".json,application/json" hidden></label><textarea id="txt" class="code" placeholder="…or paste JSON here"></textarea>
    <div class="btns"><button class="btn sec" data-v="no">Cancel</button><button class="btn" data-v="yes">Continue</button></div>`.replace('<input type="file" id="f"', '<input type="file" id="f" onchange="this.files[0].text().then(t=>document.getElementById(\'txt\').value=t)"'));
  if (!r || r.v !== 'yes' || !r.txt) return;
  let data; try { data = JSON.parse(r.txt); } catch (e) { return toast('This is not valid JSON.', 1); }
  let items = Array.isArray(data) ? data : data.items || [data];
  const bad = items.filter(x => !x || !x.id || !TYPES.includes(x.type));
  items = items.filter(x => x && x.id && TYPES.includes(x.type)).map(x => ({ ...x, id: slug(x.id) || x.id }));
  if (!items.length) return toast('No valid items were found (each needs an id and a known type).', 1);
  await loadIndex(true);
  const clash = items.filter(x => byId(x.id));
  let mode = 'replace';
  if (clash.length) {
    const c = await sheet(`<b style="font-size:16px">${clash.length} item(s) already exist</b><div class="mut">${clash.slice(0, 8).map(x => esc(x.id)).join(', ')}${clash.length > 8 ? '…' : ''}</div>
      <button class="btn" data-v="replace">Replace existing</button><button class="btn sec" data-v="copy">Keep both (rename imported)</button><button class="btn sec" data-v="skip">Skip existing</button>`);
    if (!c) return; mode = c.v;
  }
  if (mode === 'skip') items = items.filter(x => !byId(x.id));
  if (mode === 'copy') items.forEach(x => { if (byId(x.id)) { let n = 2; while (byId(`${x.id}-${n}`) || items.some(y => y.id === `${x.id}-${n}`)) n++; x.id = `${x.id}-${n}`; } });
  const codeItems = items.filter(x => x.code);
  if (codeItems.length && !await confirmBox(`${codeItems.length} imported item(s) contain code that will run while videos are rendered. Import only packs from sources you trust.`, 'I trust this source')) return;
  try {
    toast(`Importing ${items.length} item(s)…`);
    if (items.length > 5) {        // big imports become one pack file: one commit, fast, scales to thousands
      const name = slug(data.name || 'import') || 'import', path = `library/packs/${name}-${Date.now().toString(36)}.json`;
      const idx = indexWith(items.map(x => ({ id: x.id, entry: entryOf(x, path) })));
      await commitFiles([{ path, content: JSON.stringify({ format: 'misbah-pack', version: 1, name: data.name || name, items }, null, 1) }, { path: 'library/index.json', content: JSON.stringify(idx) }], `studio: import ${items.length} items`);
      IDX = idx; PACK[path] = { items };
    } else await saveItems(items, `studio: import ${items.length} items`);
    toast(`Imported ${items.length} item(s)${bad.length ? `, skipped ${bad.length} invalid` : ''}.`); home();
  } catch (e) { toast(e.message, 1); }
}

// ------------------------------------------------------------------ router
async function route() {
  if (previewStop) { previewStop(); previewStop = null; }
  if (!cfg.token) { main().innerHTML = hero('Creative Studio', 'Not connected') + '<div class="card"><div class="mut">Open the main app first and connect your GitHub repository. The studio uses the same connection.</div><a class="btn" href="./index.html">Open the app</a></div>'; return; }
  const h = location.hash.slice(1);
  try {
    if (h.startsWith('item/')) await itemPage(decodeURIComponent(h.slice(5)));
    else if (h.startsWith('new/')) await itemPage(null, h.slice(4));
    else await home();
  } catch (e) { main().innerHTML = hero('Creative Studio', '') + `<div class="card"><b>Something went wrong</b><div class="mut">${esc(e.message)}</div><button class="btn" onclick="location.reload()">Try again</button></div>`; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();
