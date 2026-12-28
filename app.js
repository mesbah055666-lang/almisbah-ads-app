/* المصباح إعلانات — the app. Talks to your private GitHub repo (data + GitHub Actions). Your key stays on this phone. */
'use strict';
const API = 'https://api.github.com';
const WF = 'misbah.yml';
let cfg = JSON.parse(localStorage.getItem('misbah_cfg') || '{}');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n || 0).toLocaleString('ar-SA');
const DAYS = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
const TPL = [['impact', 'صدمة', 'حماسي أزرق قوي'], ['studio', 'استوديو', 'فاتح وفخم'], ['neon', 'نيون', 'ليلي متوهج'], ['sale', 'تخفيضات', 'عروض صارخة'], ['magazine', 'مجلة', 'تحريري أنيق'], ['gallery', 'معرض', 'بطاقات تدور']];
const tplName = k => k === 'compose' ? 'مُركّب من المكتبة' : (TPL.find(x => x[0] === k) || [k, k || '—'])[1];
let LIBADS = null, PALETTES = [];
async function libAds() {     // full ad templates from the creative library (library/index.json in your repo)
  if (LIBADS) return LIBADS;
  try { const r = await fetch(`${API}${repoPath()}/contents/library/index.json?ref=main`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' } });
    if(!r.ok) return [];
    const items=(await r.json()).items;
    PALETTES=items.filter(x=>x.type==='collection' && x.colors?.bg && !x.disabled);
    LIBADS=items.filter(x=>x.type==='ad' && !x.legacy);
  } catch { return []; }
  return LIBADS;
}
const STATUS = { new: ['جديد', ''], making: ['قيد التجهيز', 'warn'], ready: ['بانتظار موافقتك', 'warn'], approved: ['تمت الموافقة', 'ok'],
  publishing: ['جارٍ النشر', 'warn'], published: ['منشور', 'ok'], failed: ['تعذّر', 'bad'], skipped: ['فات موعده', 'bad'] };
async function pickPalette() {
  const result=sheet(`<b>مجموعة الألوان لهذا الإعلان</b>
    <button class="btn" data-v="auto">تلقائي · يختار الاستوديو</button>
    <b>اختيار يدوي</b><input type="search" id="paletteSearch" placeholder="ابحث باسم المجموعة">
    <div id="paletteGrid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;overflow:auto;max-height:46dvh">جارٍ تحميل المجموعات…</div>
    <button class="linkBtn" data-v="">إلغاء</button>`);
  const grid=$('#paletteGrid'), input=$('#paletteSearch');
  // Resolve the same sheet for dynamically loaded swatches.
  const choose=grid.closest('.sheet').querySelector('[data-v="auto"]');
  Promise.all([libAds(),settings()]).then(([,s])=>{
    if(!grid.isConnected) return;
    const off=new Set([...(s.collections_off||[]),...(s.lib_disabled||[])]);
    const palettes=PALETTES.filter(c=>!off.has(c.id));
    function draw() {
      grid.innerHTML=palettes.filter(c=>c.name.toLowerCase().includes(input.value.trim().toLowerCase())).map(c=>{
        const colors=['bg','acc','acc2','card','ink'].map(k=>c.colors[k]).filter(v=>/^#[a-f0-9]{6}$/i.test(v));
        return `<button class="btn sec" data-palette="${esc(c.id)}" style="display:block;padding:8px;font-size:13px"><span style="display:flex;overflow:hidden;border-radius:9px;height:40px;margin-bottom:5px">${colors.map(v=>`<i style="flex:1;background:${v}"></i>`).join('')}</span>${esc(c.name)}</button>`;
      }).join('') || 'لا توجد مجموعات مطابقة.';
    }
    grid.onclick=e=>{const b=e.target.closest('[data-palette]');if(b){choose.dataset.v=b.dataset.palette;choose.click();}};
    input.oninput=draw;draw();
  }).catch(()=>grid.textContent='تعذّر تحميل مجموعات الألوان، أعد المحاولة.');
  return (await result)?.v;
}
const ACTION_AR = { voice_level:"تعديل مستوى المتحدثة", revoice: "تسجيل التعليق الصوتي", voices: 'تحديث قائمة الأصوات', add_text: 'إعلان من نص', diag: 'فحص الخدمات', lib_index: 'تحديث فهرس المكتبة', remix: 'تغيير الموسيقى', push_setup: 'تجهيز الإشعارات', push_test: 'إشعار تجريبي', oauth: 'إكمال الربط', sync: 'تحديث المنتجات من سلة', add_url: 'إعلان من رابط', make: 'إنشاء الإعلان', redo: 'إعادة إنشاء الإعلان', make_product: 'إنشاء إعلان لمنتج',
  prepare: 'تجهيز إعلان الموعد', publish: 'النشر على سناب', remind: 'تذكير', expire: 'موعد فائت', tick: 'فحص المواعيد', check: 'فحص المواعيد' };

// ------------------------------------------------------------------ appearance (saved on this device)
const THEMES = [
  { name: 'أزرق المصباح', vars: { '--acc': '#3120ff', '--acc2': '#4fe3ff', '--acc-d': '#1d0fb8' } },
  { name: 'بنفسجي', vars: { '--acc': '#6d28d9', '--acc2': '#c4b5fd', '--acc-d': '#4c1d95' } },
  { name: 'زمردي', vars: { '--acc': '#047857', '--acc2': '#6ee7b7', '--acc-d': '#064e3b' } },
  { name: 'برتقالي', vars: { '--acc': '#ea580c', '--acc2': '#fdba74', '--acc-d': '#9a3412' } },
  { name: 'وردي', vars: { '--acc': '#db2777', '--acc2': '#f9a8d4', '--acc-d': '#9d174d' } },
  { name: 'فحمي', vars: { '--acc': '#1f2937', '--acc2': '#38bdf8', '--acc-d': '#0b1220' } },
  { name: 'ذهبي', vars: { '--acc': '#a16207', '--acc2': '#fde68a', '--acc-d': '#713f12' } },
];
const DARK = { '--bg': '#0e0f1a', '--s1': '#171a2b', '--s2': '#23263d', '--line': '#2c3050', '--tx': '#eef0ff', '--mut': '#a3a7c7', '--okbg': '#0f2e24', '--warnbg': '#33210f', '--badbg': '#3a1620' };
const LIGHT = { '--bg': '#f2f3ff', '--s1': '#ffffff', '--s2': '#e8eaff', '--line': '#dcdffa', '--tx': '#14123a', '--mut': '#5f6190', '--okbg': '#e1f7ee', '--warnbg': '#fff1e6', '--badbg': '#ffe8ec' };
const FONTS = ['Tajawal', 'IBM Plex Sans Arabic', 'Cairo', 'Almarai', 'Noto Kufi Arabic', 'Readex Pro', 'El Messiri'];
const theme = () => { try { return JSON.parse(localStorage.getItem('misbah_theme') || '{}') || {}; } catch (e) { return {}; } };
function customVars(hex) {
  const n = parseInt((hex || '#3120ff').slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255];
  const mix = (to, k) => '#' + c.map((v, i) => Math.round(v + (to[i] - v) * k).toString(16).padStart(2, '0')).join('');
  return { '--acc': hex, '--acc2': mix([255, 255, 255], .55), '--acc-d': mix([0, 0, 0], .4) };
}
function applyTheme(t) {
  const base = t.name === 'مخصص' && t.custom ? { vars: customVars(t.custom) } : THEMES.find(x => x.name === t.name) || THEMES[0];
  const vars = { ...(t.dark ? DARK : LIGHT), ...base.vars };
  const r = document.documentElement.style; Object.entries(vars).forEach(([k, v]) => r.setProperty(k, v));
  const font = t.font || 'Tajawal'; r.setProperty('--font', `'${font}'`);
  const gf = document.getElementById('gf'); if (gf) gf.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;700;800&display=swap`;
  const mc = document.querySelector('meta[name=theme-color]'); if (mc) mc.content = vars['--acc'];
  localStorage.setItem('misbah_theme', JSON.stringify({ ...t, vars }));
  try { if (window.MisbahNative) window.MisbahNative.postMessage(JSON.stringify({ type: 'theme', color: vars['--acc'], nav: vars['--s1'], dark: !!t.dark })); } catch (e) { }
}
setTimeout(() => { const t = theme(); if (t && t.name) applyTheme(t); }, 300);     // tell the Android shell the saved colour at start

// ------------------------------------------------------------------ Android app bridge (when running inside the APK)
const NATIVE = () => !!(window.MisbahNative && window.MisbahNative.postMessage);
const native = m => { if (NATIVE()) window.MisbahNative.postMessage(JSON.stringify(m)); };
let cfgSent = false;
function sendCfg() { if (NATIVE() && cfg.token && !cfgSent) { native({ type: 'cfg', owner: cfg.owner, repo: cfg.repo, token: cfg.token }); cfgSent = true; } }
function checkSoon() { if (NATIVE()) [90, 180, 300].forEach(s => setTimeout(() => native({ type: 'check' }), s * 1000)); }

// ------------------------------------------------------------------ small helpers
function toast(msg, err) {
  $$('.toast').forEach(x => x.remove());
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
}
function chip(st) { const [t, c] = STATUS[st] || [st || '—', '']; return `<span class="chip ${c}">${esc(t)}</span>`; }
function b64enc(str) { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
function b64dec(b64) { const s = atob(b64.replace(/\n/g, '')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new TextDecoder().decode(b); }
function sheet(html) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'sheet'; d.innerHTML = `<div class="in">${html}</div>`;
    document.body.appendChild(d);
    d.onclick = e => { if (e.target === d) { d.remove(); res(null); } };
    $$('[data-v]', d).forEach(b => b.onclick = () => { const f = $('textarea', d) || $('input', d); d.remove(); res({ v: b.dataset.v, text: f ? f.value : '' }); });
  });
}
const ask = (msg, ok = 'أكمل', danger) => sheet(`<b style="font-size:17px">${esc(msg)}</b><div class="btns"><button class="btn sec" data-v="no">${danger ? 'رجوع' : 'إلغاء'}</button><button class="btn ${danger ? 'bad' : ''}" data-v="yes">${esc(ok)}</button></div>`).then(r => r && r.v === 'yes');

// ------------------------------------------------------------------ GitHub
const repoPath = () => `/repos/${cfg.owner}/${cfg.repo}`;
async function gh(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('مفتاح GitHub غير صالح أو منتهي الصلاحية');
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 150)}`);
  return r.status === 204 ? {} : r.json();
}
const SHA = {};
const CACHE = new Map();      // short-lived copies, so moving between pages doesn't refetch everything
async function getJSON(path, dflt = null) {
  if (path === 'catalog.json') {
    const hit = CACHE.get(path);
    if (hit && Date.now() - hit.at < 60000) return hit.v;
    const v = await mobileCatalog().catch(()=>null) || await gh(`${repoPath()}/contents/data/catalog.json?ref=main`, {headers:{Accept:'application/vnd.github.raw'}}) || dflt;
    CACHE.set(path,{at:Date.now(),v});
    return v;
  }
  const hit = CACHE.get(path); if (hit && Date.now() - hit.at < 20000) return JSON.parse(JSON.stringify(hit.v));
  const v = await getJSONfresh(path, dflt); CACHE.set(path, { at: Date.now(), v }); return JSON.parse(JSON.stringify(v));
}
async function getJSONfresh(path, dflt = null) {
  const r = await gh(`${repoPath()}/contents/data/${path}?ref=main&t=${Date.now()}`);
  if (!r) return dflt;
  SHA[path] = r.sha;
  if (!r.content && r.download_url) { const raw = await gh(`${repoPath()}/contents/data/${path}?ref=main`, { headers: { Accept: 'application/vnd.github.raw' } }); return raw; }
  return JSON.parse(b64dec(r.content));
}
async function putJSON(path, obj, msg) {
  CACHE.delete(path);
  const body = { message: msg || 'app: ' + path, content: b64enc(JSON.stringify(obj, null, 1)), branch: 'main' };
  if (SHA[path]) body.sha = SHA[path];
  try {
    const r = await gh(`${repoPath()}/contents/data/${path}`, { method: 'PUT', body: JSON.stringify(body) });
    SHA[path] = r.content.sha; return r;
  } catch (e) {
    if (/409|422/.test(e.message)) { await getJSONfresh(path); body.sha = SHA[path]; const r = await gh(`${repoPath()}/contents/data/${path}`, { method: 'PUT', body: JSON.stringify(body) }); SHA[path] = r.content.sha; return r; }
    throw e;
  }
}
async function updJSON(path, fn, dflt = {}) { const cur = await getJSONfresh(path, dflt); CACHE.delete(path); const nw = fn(cur) || cur; await putJSON(path, nw); return nw; }
// accepts #abc, abc, #aabbcc, aabbcc, rgb(1,2,3) and returns #aabbcc, or '' when it is not a colour
const normHex = t => { t = String(t || '').trim(); let m = t.match(/^rgba?\(\s*(\d+)\D+(\d+)\D+(\d+)/i); if (m) return '#' + m.slice(1, 4).map(x => Math.min(255, +x).toString(16).padStart(2, '0')).join('');
  t = t.replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(t)) t = t.split('').map(c => c + c).join(''); if (/^[0-9a-f]{8}$/i.test(t)) t = t.slice(0, 6); return /^[0-9a-f]{6}$/i.test(t) ? '#' + t.toLowerCase() : ''; };
const UNIQUE_ARG = ['add_url', 'add_text'];   // these differ by their link or text, so only the exact same request counts as a repeat
async function dispatch(action, id = '', arg = '') {
  const key = `${action}|${id}|${UNIQUE_ARG.includes(action) ? arg : ''}`, sent = JSON.parse(localStorage.getItem('misbah_sent') || '{}');
  if (Date.now() - (sent[key] || 0) < 90e3) throw new Error('هذه العملية طُلبت قبل لحظات وهي قيد التنفيذ.');
  if (!UNIQUE_ARG.includes(action)) {
    const r = await gh(`${repoPath()}/actions/workflows/${WF}/runs?per_page=10`).catch(() => null);
    const title = `${action} ${id}`.trim();
    if (r && (r.workflow_runs || []).some(x => x.status !== 'completed' && (x.display_title || '').trim() === title)) throw new Error('هذه العملية قيد التنفيذ بالفعل. يمكنك متابعتها أو إلغاؤها من الصفحة الرئيسية.');
  }
  Object.keys(sent).forEach(k => Date.now() - sent[k] > 600e3 && delete sent[k]); sent[key] = Date.now(); localStorage.setItem('misbah_sent', JSON.stringify(sent));
  CACHE.clear();
  await gh(`${repoPath()}/actions/workflows/${WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { action, id: String(id), arg: String(arg) } }) });
  localStorage.setItem('misbah_kick', Date.now()); setTimeout(watchJobs, 4000); checkSoon();
}
const VID = {};
async function videoURL(aid, full) {
  if (VID[aid]) return VID[aid];
  if (!full) return `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/media/${aid}/ad.mp4?t=${Date.now()}`;   // streams; private repos fall back below
  const r = await fetch(`${API}${repoPath()}/contents/${aid}/ad.mp4?ref=media`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' } });
  if (!r.ok) return null;
  return (VID[aid] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })));
}

// ------------------------------------------------------------------ music library (data/music in your repo)
async function tracks() {
  const d = await gh(`${repoPath()}/contents/data/music?ref=main&t=${Date.now()}`) || [];
  return d.filter(x => x.type === 'file' && /\.(mp3|m4a|wav|aac|ogg)$/i.test(x.name));
}
async function uploadTrack(file) {
  if (file.size > 15e6) throw new Error('حجم الملف كبير، يرجى ألا يتجاوز ١٥ ميجابايت');
  const name = file.name.replace(/[^\p{L}\p{N}._ -]/gu, '').replace(/\s+/g, '-').slice(-60) || ('track-' + Date.now() + '.mp3');
  const b = new Uint8Array(await file.arrayBuffer()); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  await gh(`${repoPath()}/contents/data/music/${encodeURIComponent(name)}`, { method: 'PUT', body: JSON.stringify({ message: 'app: music ' + name, content: btoa(s), branch: 'main' }) });
  return name;
}
async function trackURL(t) {
  const r = await fetch(`${API}${repoPath()}/contents/data/music/${encodeURIComponent(t.name)}?ref=main`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' } });
  return r.ok ? URL.createObjectURL(await r.blob()) : null;
}

// ------------------------------------------------------------------ data shortcuts
let S = null;   // settings
async function settings(fresh) { if (!S || fresh) S = await getJSON('settings.json', {}); return S; }
function tzNow(tz) { const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date()); const g = t => p.find(x => x.type === t).value; return { date: `${g('year')}-${g('month')}-${g('day')}`, hm: `${g('hour')}:${g('minute')}`, wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(g('weekday')) }; }
async function startMonitor(){
  const result=await gh(repoPath()+'/actions/workflows/schedule-watch.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main'})});
  if(!result) throw Error('تعذر العثور على مهمة المتابعة');
}
async function showMonitor(el){
  try {
    const r=(await gh(repoPath()+'/actions/workflows/schedule-watch.yml/runs?per_page=1'))?.workflow_runs?.[0];
    if(!r){el.textContent='لم يظهر تشغيل المتابعة بعد';return;}
    const when=new Date(r.created_at).toLocaleString('ar-SA-u-ca-gregory',{timeZone:'Asia/Riyadh',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
    const status=r.status==='in_progress'?'المتابعة تعمل':r.status!=='completed'?'في انتظار التشغيل':r.conclusion==='success'?'اكتمل الفحص':'توقفت المتابعة';
    el.textContent=status+' · آخر تشغيل '+when;
  } catch {el.textContent='تعذّر قراءة حالة المتابعة من GitHub';}
}
function nextSlots(s, n = 3, booked = {}) {
  const tz = s.timezone || 'Asia/Riyadh', now = tzNow(tz), out = [];
  const times = [...new Set(s.publish_times || ['18:00'])].sort(), days = s.days || [0, 1, 2, 3, 4, 5, 6];
  for (let k = 0; k < 8 && out.length < n; k++) {
    const d = new Date(now.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k);
    const wd = (now.wd + k) % 7; if (!days.includes(wd)) continue;
    const ds = d.toISOString().slice(0, 10);
    const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    for (const t of times) if (k > 0 || t >= now.hm || (booked[ds+' '+t] && mins(now.hm)-mins(t)<180)) out.push({ key: `${ds} ${t}`, day: k === 0 ? 'اليوم' : k === 1 ? 'غداً' : DAYS[wd], time: t });
  }
  return out.slice(0, n);
}
const fmtTime = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };

// ------------------------------------------------------------------ running jobs
let jobT = null;
const PHASE = { categories:'جلب التصنيفات', products:'تحديث المنتجات', product: 'قراءة بيانات المنتج', script: 'كتابة نص الإعلان', compose: 'اختيار التصميم', images: 'تجهيز صور المنتج', voice: 'تسجيل التعليق الصوتي',
  music: 'تأليف الموسيقى', draw: 'رسم الإطارات', mix: 'مزج الصوت', save: 'حفظ الفيديو', publish: 'النشر على سناب شات', sync: 'مزامنة النتيجة' };
const PHASE_ORDER = ['product', 'script', 'compose', 'images', 'voice', 'draw', 'music', 'mix', 'save'];
async function progressOf(run) {
  try {
    const r = await fetch(`${API}${repoPath()}/contents/current.json?ref=misbah-progress&t=${Date.now()}`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' }, cache: 'no-store' });
    if (!r.ok) return null;
    const p = await r.json(); return String(p.run) === String(run.id) ? p : null;
  } catch (e) { return null; }
}
function phaseHTML(p, run) {
  const steps = (p && p.steps) || [], cur = steps[steps.length - 1];
  const action = run.display_title.split(' ')[0];
  const keys = action === 'sync' ? (run.display_title.trim() === 'sync' ? ['categories','products','sync'] : ['products','sync'])
    : action==='voice_level'?['mix','save','sync'] : action === 'revoice' ? ['voice','mix','save','sync'] : PHASE_ORDER.filter(k => k !== 'music' || steps.some(x => x.key === 'music'));
  const idx = cur ? Math.max(0, keys.indexOf(cur.key)) : -1;
  let pct = idx < 0 ? 3 : Math.round(100 * idx / keys.length);
  if (cur && cur.total) pct += Math.round(100 / keys.length * cur.done / cur.total);
  if (cur && cur.key === 'publish') pct = 90;
  const sec = Math.max(0, Math.round((Date.now() - Date.parse(run.run_started_at || run.created_at)) / 1000));
  const t = sec < 60 ? `${sec} ث` : `${Math.floor(sec / 60)} د ${sec % 60} ث`;
  const stage = cur ? PHASE[cur.key] || 'التنفيذ' : run.status === 'queued' ? 'بانتظار جهاز متاح' : 'تجهيز بيئة العمل';
  const count = cur && cur.total ? ` · ${cur.done} من ${cur.total} ${action === 'sync' ? 'صفحة' : 'إطار'}` : '';
  return `<div class="phase"><div class="row"><div class="spin"></div><div class="grow"><b>${esc(ACTION_AR[run.display_title.split(' ')[0]] || run.display_title)}</b>
    <div class="mut small">${esc(stage)}${count} · ${t}</div></div><b class="pct">${pct}٪</b><button class="xjob" data-cancel="${run.id}" title="إلغاء العملية" aria-label="إلغاء العملية">✕</button></div>
    <div class="bar"><i style="width:${Math.min(99, pct)}%"></i></div>
    <div class="steps">${keys.map((k, i) => `<span class="${i < idx ? 'done' : i === idx ? 'cur' : ''}">${esc(PHASE[k])}</span>`).join('')}</div></div>`;
}
async function watchJobs() {
  clearTimeout(jobT);
  const box = $('#jobs'); if (!box || !cfg.token) return;
  try {
    const r = await gh(`${repoPath()}/actions/workflows/${WF}/runs?per_page=6`);
    const live = (r.workflow_runs || []).filter(x => x.status !== 'completed' && !/^(tick|check)/.test(x.display_title));
    const lastFail = (r.workflow_runs || []).find(x => x.status === 'completed' && !/^(tick|check)/.test(x.display_title));
    const parts = [];
    for (const x of live) parts.push(phaseHTML(x.status === 'in_progress' ? await progressOf(x) : null, x));
    box.innerHTML = parts.join('') +
      (!live.length && lastFail && lastFail.conclusion === 'failure' && Date.now() - new Date(lastFail.updated_at) < 3 * 3600e3 ?
        `<div class="busy" style="border-color:var(--bad)"><b style="color:var(--bad)">!</b><div class="grow"><b>تعذّر إكمال آخر عملية: ${esc(ACTION_AR[lastFail.display_title.split(' ')[0]] || lastFail.display_title)}</b><div class="mut small">يصلك السبب في الإشعار.</div></div></div>` : '');
    $$('[data-cancel]', box).forEach(b => b.onclick = async () => {
      const name = b.closest('.phase').querySelector('b').textContent;
      if (!await ask(`إلغاء عملية «${name}»؟ سيتوقف تنفيذها ولن يُحفظ ما لم يكتمل.`, 'إلغاء العملية', true)) return;
      b.disabled = true; b.textContent = '…';
      try { await gh(`${repoPath()}/actions/runs/${b.dataset.cancel}/cancel`, { method: 'POST' }); localStorage.removeItem('misbah_sent'); toast('أُلغيت العملية.'); b.closest('.phase').style.opacity = .45; setTimeout(watchJobs, 3000); }
      catch (e) { b.disabled = false; b.textContent = '✕'; toast('تعذّر الإلغاء: ' + e.message, 1); } });
    if (live.length || Date.now() - (+localStorage.getItem('misbah_kick') || 0) < 60e3) jobT = setTimeout(async () => { const was = !!$('#jobs .phase'); await watchJobs(); if (was && !$('#jobs .phase')) {
        CACHE.clear(); shopFiles.clear(); shopRefresh=true;
        await caches.delete('misbah-shop-3').catch(()=>{});
        if ($('#preview') && $('.stage').dataset.edited) return toast('انتهت العملية، احفظ تعديلات الصور قبل تحديث الصفحة');
        if ($('#adDock') && !$('#adDock').hidden) return toast('انتهت العملية. احفظ ترتيبك قبل تحديث الصفحة.');
        if ($('#tiles')) browse.y=window.scrollY;
        route();
      } }, live.length ? 5000 : 8000);
  } catch (e) { /* offline: ignore */ }
}

// ------------------------------------------------------------------ pages
function paint(html, tab) {
  $('#main').innerHTML = html; document.body.classList.toggle('nonav', tab === 'setup');
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.t === tab)); window.scrollTo(0, 0);
}
const hero = (title, sub) => `<div class="hero"><div class="brand"><img src="icon-192.png" alt=""><div><h1${String(title).length > 24 ? ' style="font-size:19px"' : ''}>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div></div></div>`;

function setupPage() {
  paint(hero('المصباح إعلانات', 'إعلانات منتجاتك على سناب شات تلقائياً') + `
  <div class="card"><b>ربط التطبيق بمستودعك</b>
   <label class="f">اسم حسابك في GitHub<input type="text" id="o" value="${esc(cfg.owner || '')}" autocapitalize="off" dir="ltr"></label>
   <label class="f">اسم المستودع<input type="text" id="r" value="${esc(cfg.repo || 'almisbah-ads')}" autocapitalize="off" dir="ltr"></label>
   <label class="f">المفتاح (Fine-grained token)<input type="password" id="k" value="" dir="ltr" placeholder="github_pat_…"><span class="mut small">يُحفظ على هذا الجهاز فقط. طريقة إنشائه موضحة في دليل الإعداد.</span></label>
   <button class="btn" id="go">دخول</button></div>`, 'setup');
  $('#go').onclick = async () => {
    cfg = { owner: $('#o').value.trim(), repo: $('#r').value.trim(), token: $('#k').value.trim() };
    if (!cfg.owner || !cfg.repo || !cfg.token) return toast('يرجى تعبئة الحقول الثلاثة', 1);
    try { const r = await gh(repoPath()); if (!r) throw new Error('لم يُعثر على المستودع'); localStorage.setItem('misbah_cfg', JSON.stringify(cfg)); location.hash = '#home'; route(); }
    catch (e) { toast(e.message, 1); }
  };
}

async function homePage() {
  paint(hero('المصباح إعلانات', 'جارٍ التجهيز والتحميل…'), 'home');
  const [s, st, q, selection] = await Promise.all([settings(true), getJSON('state.json', { slots: {} }), getJSON('queue.json', { items: [] }), getJSON('selection.json', {ids:[]})]);
  const slots = nextSlots(s, 3, st.slots);
  const today=tzNow(s.timezone || 'Asia/Riyadh').date;
  const older=Object.entries(st.slots||{}).filter(([k,a])=>k.startsWith(today+' ') && a && !['missed','none'].includes(a) && !slots.some(x=>x.key===k));
  const failures=(await Promise.all(older.map(([,a])=>getJSON('ads/'+a+'/meta.json')))).filter(m=>m?.status==='failed'&&!m.deleted);
  const metas = await Promise.all(slots.map(x => { const a = (st.slots || {})[x.key]; return a && !['none', 'missed'].includes(a) ? getJSON(`ads/${a}/meta.json`) : null; }));
  const pub = Object.keys(st.history || {}).length;
  const connected=s.snap_provider==='bulkpublish' ? st.connected?.bulkpublish && st.bp_channels?.[s.bp_channel] : st.connected?.snap;
  const modeTxt = !connected ? 'سناب غير مربوط' : !s.require_video_approval && s.mode === 'auto' ? 'النشر تلقائي' : 'النشر بعد موافقتك';
  let html = hero('المصباح إعلانات', `${s.paused ? '⏸ متوقف مؤقتاً' : modeTxt} · ${esc({ spotlight: 'سبوتلايت', story: 'القصة', both: 'سبوتلايت + القصة' }[s.snap_post] || '')}`) + '<div id="jobs"></div>';
  html += `<section class="card">
    <div class="row"><b class="grow">استوديو المصباح</b><a href="studio.html">كل المكتبات ←</a></div>
    <div class="mut small">${s.compose_mode === 'editions' ? 'مفعّل للإعلانات الجديدة' : 'اختر استوديو المصباح من الإعدادات لتفعيل التصاميم المرقّمة'}</div>
    <div class="btns"><a class="btn sec" href="studio.html#lib/ideas">الأفكار</a><a class="btn sec" href="studio.html#lib/ads">القوالب</a><a class="btn sec" href="studio.html#lib/collections">الألوان</a></div>
  </section>`;
  if(s.require_video_approval) html+='<section id="reviewInbox" class="card" aria-live="polite">جارٍ تحميل فيديوهات المراجعة…</section>';
  html+='<section class="card"><div class="row"><b class="grow">متابعة GitHub</b><button id="checkNow" class="btn sec" style="width:auto">فحص الآن</button></div><div id="monitorStatus" class="mut small" aria-live="polite">جارٍ قراءة الحالة…</div></section>';
  for(const m of failures) html+=`<a class="card" href="#ad/${esc(m.id)}"><b>تعثّر إعلان اليوم · ${esc(m.product?.name||'')}</b><div class="mut">${esc(m.error||'افتح الإعلان للتفاصيل')}</div></a>`;
  slots.forEach((x, i) => {
    const m = metas[i];
    html += `<div class="card"><div class="row"><div class="grow"><div class="mut small">${x.day}</div><b style="font-size:20px">${fmtTime(x.time)}</b></div>${m ? chip(m.status) : '<span class="chip">لم يُجهَّز بعد</span>'}</div>`;
    if(m?.status==='failed') html+='<div class="mut">'+esc(m.error||'تعذّر تنفيذ الإعلان')+'</div>';
    if (m) html += `<a class="row" href="#ad/${m.id}"><div class="thumb" style="display:flex;align-items:center;justify-content:center;color:#fff">▶</div><div class="grow"><div class="ttl">${esc(m.product.name)}</div><div class="mut small">${m.product.price ? num(m.product.price) + ' ر.س' : ''}</div></div></a>` +
      (m.status === 'ready' ? `<div class="btns"><a class="btn sec" href="#ad/${m.id}">عرض الإعلان</a></div>` : '');
    else if (i === 0) html += `<div class="mut">يبدأ تجهيزه قبل الموعد بـ ${num(s.prep_hours || 3)} ساعات، أو يمكنك تجهيزه الآن.</div><button class="btn" data-prep="${x.key}">تجهيز إعلان هذا الموعد الآن</button>`;
    html += '</div>';
  });
  if (!slots.length) html += '<div class="card"><b>لا توجد مواعيد نشر</b><a class="btn" href="#settings">تحديد المواعيد</a></div>';
  html += `<div class="card"><div class="row"><div class="grow"><b>${num(pub)}</b> <span class="mut">منتج أُعلن عنه</span></div><div><b>${num((q.items || []).length + selection.ids.length)}</b> <span class="mut">في القائمة</span></div></div>
    ${(s.categories || []).length ? '' : '<div class="mut">لم تُحدَّد تصنيفات للإعلان بعد. </div><a class="btn sec" href="#products">اختيار التصنيفات</a>'}</div>`;
  if (!NATIVE() && pushOK() && localStorage.getItem('misbah_push') === null) html += `<a class="card" href="#settings" style="flex-direction:row;align-items:center"><b class="grow">🔔 فعّل الإشعارات ليصلك تنبيه عند جاهزية كل إعلان</b><span class="chip">فعّل</span></a>`;
  paint(html, 'home'); watchJobs();
  $$('[data-prep]').forEach(b => b.onclick = async () => { b.disabled = true; try { await dispatch('prepare', b.dataset.prep); toast('بدأ تجهيز الإعلان، وسيصلك إشعار عند الانتهاء'); } catch (e) { toast(e.message, 1); b.disabled = false; } });
  const monitor=$('#monitorStatus'), check=$('#checkNow');
  showMonitor(monitor);
  check.onclick=async()=>{
    check.disabled=true;
    try{await startMonitor();toast('أُرسل طلب الفحص إلى GitHub');setTimeout(()=>showMonitor(monitor),4000);}
    catch(e){toast(e.message,1);}
    finally{check.disabled=false;}
  };
  const refresh=async()=>{
    if(!monitor.isConnected)return;
    if(!document.hidden){
      const snapshot=await getJSONfresh('state.json').catch(()=>null);
      if(!monitor.isConnected)return;
      const changed=metas.filter(m=>m && ['approved','ready','failed'].includes(m.status));
      const updated=await Promise.all(changed.map(m=>getJSONfresh('ads/'+m.id+'/meta.json').catch(()=>m)));
      if(!monitor.isConnected)return;
      if((snapshot && JSON.stringify(snapshot)!==JSON.stringify(st)) || updated.some((m,i)=>m?.status!==changed[i].status)){
        changed.forEach(m=>CACHE.delete('ads/'+m.id+'/meta.json'));
        CACHE.delete('state.json');return route();
      }
      showMonitor(monitor);
    }
    setTimeout(refresh,45000);
  };
  setTimeout(refresh,45000);
  const inbox=$('#reviewInbox');
  if(inbox) loadReviewInbox(inbox);
}

async function loadReviewInbox(inbox){
  try {
    const {all}=await adSnapshot();
    if(!inbox.isConnected) return;
    const ready=[...all.values()].filter(m=>m.status==='ready' || (m.status==='approved' && m.approved_version!==m.version))
      .sort((a,b)=>String(b.updated).localeCompare(String(a.updated)));
    inbox.innerHTML='<div class="row"><b class="grow">بانتظار موافقتك</b><span class="chip warn">'+num(ready.length)+'</span></div>'+
      (ready.length?'<div class="mut small">افتح الفيديو ووافق عليه ليُنشر تلقائيًا في موعده.</div><div style="max-height:260px;overflow:auto">'+
      ready.map(m=>`<a class="row" style="padding:10px 0" href="#ad/${esc(m.id)}"><div class="thumb" style="display:grid;place-items:center;color:white">▶</div><div class="grow"><div class="ttl">${esc(m.product.name)}</div><div class="mut small">${esc(m.slot || 'في قائمة الإعلانات')}</div></div><b>مراجعة</b></a>`).join('')+'</div>':'<div class="mut">لا توجد فيديوهات جديدة للمراجعة</div>');
  } catch {if(inbox.isConnected) inbox.innerHTML='<a href="#ads">تعذّر تحميل المراجعات · عرض الإعلانات</a>';}
}

async function approve(aid, on, version) {
  try {
    await updJSON(`ads/${aid}/meta.json`, m => {
      if(m.deleted || !['ready','approved'].includes(m.status) || m.version!==version) throw Error('تغيّرت نسخة الفيديو. افتحه مجددًا للمراجعة.');
      m.approved=on; m.status=on?'approved':'ready';
      if(on) m.approved_version=version; else delete m.approved_version;
    });
    toast(on ? 'تمت الموافقة، وسيُنشر في موعده' : 'أُلغيت الموافقة'); route();
  } catch (e) { toast(e.message, 1); }
}

async function adPage(aid) {
  paint(hero('الإعلان', 'جارٍ التحميل…'), 'ads');
  const [m,policy] = await Promise.all([getJSONfresh(`ads/${aid}/meta.json`),settings(true)]);
  const needsReview=policy.require_video_approval && (!m?.approved || m.approved_version!==m.version);
  if (!m) return paint(hero('الإعلان', '') + '<div class="empty">لم يُعثر على الإعلان</div>', 'ads');
  if (VID[aid]) { URL.revokeObjectURL(VID[aid]); delete VID[aid]; }
  const sc = m.script || {}, vo = sc.vo || {};
  const canVid = ['ready', 'approved', 'published', 'failed', 'skipped', 'publishing'].includes(m.status) && m.total;
  paint(hero(m.product.name.slice(0, 60), `${chip(m.status)} ${m.slot ? ' · موعده ' + esc(m.slot) : ''}`) + `<div id="jobs"></div>
   ${canVid ? '<video class="vid" id="v" controls playsinline poster=""></video>' : m.status === 'making' ? '<div class="busy"><div class="spin"></div><b>جارٍ تجهيز الإعلان…</b></div>' : ''}
   ${canVid ? '<button class="btn sec" id="savevid">⬇︎ حفظ الفيديو على الجهاز</button>' : ''}
   ${(m.warnings || []).length ? `<div class="card" style="border-color:var(--warn)"><b style="color:var(--warn)">ملاحظات على هذا الإعلان</b>${m.warnings.map(w => `<div class="mut small">• ${esc(w)}</div>`).join('')}<a class="btn sec" href="#settings">فحص الخدمات من الإعدادات</a></div>` : ''}
   ${m.error ? `<div class="card" style="border-color:var(--bad)"><b style="color:var(--bad)">حدث خطأ</b><div class="mut">${esc(m.error)}</div></div>` : ''}
   <div class="card">
    ${(m.status === 'ready' || (m.status==='approved' && needsReview)) ? '<button class="btn ok" id="ok">موافقة، والنشر في الموعد</button>' : ''}
    ${m.status === 'approved' && !needsReview && s0().mode !== 'auto' ? '<button class="btn sec" id="unok">إلغاء الموافقة</button>' : ''}
    ${canVid && ['ready','approved'].includes(m.status) && !m.bp_job && (!m.music_used||m.music_stem) ? `<div>
      ${levelSlider('voiceLevel','مستوى صوت المتحدثة',m.voice_percent||100)}
      <p class="mut small">١٠٠٪ هو الصوت الأصلي. يُعدّل الصوت فقط دون إعادة التسجيل، ويلزم اعتماد النسخة الجديدة.</p>
      <button class="btn sec" id="saveLevel" disabled>تطبيق مستوى الصوت</button></div>`:''}
    ${canVid && ['ready','approved'].includes(m.status) && m.scenes && vo.hook ? `<details><summary>إعادة تسجيل الصوت فقط</summary>
      <p class="mut">عدّل النطق أو أضف التشكيل عند الحاجة. تبقى الصورة والتوقيت كما هي، ويستهلك التسجيل رصيد مزوّد الصوت.</p>
      ${['hook','hero','specs','price','cta'].map(k=>vo[k]?`<textarea data-line="${k}" maxlength="1000">${esc(vo[k])}</textarea>`:'').join('')}
      <button class="btn" id="revoice">إعادة تسجيل الصوت فقط</button></details>`:''}
    <div class="btns">${m.status !== 'published' ? '<button class="btn sec" id="redo">إعادة الإنشاء بملاحظة</button><button class="btn" id="now">النشر الآن</button>' : ''}</div>
    ${m.bp_job && !m.published ? '<div class="mut">BulkPublish · '+Object.entries(m.bp_job.posts).map(([k,v])=>(k==='story'?'القصة':'سبوتلايت')+' #'+esc(v.id)+' · '+esc(v.status)).join(' / ')+'</div>' : ''}
    ${m.snap?.provider==='bulkpublish' ? `<div class="kv"><b>سناب</b><span>${m.snap.story_id?'القصة ✓ ':''}${m.snap.spotlight_id?'سبوتلايت ✓':''}</span></div>` : m.snap ? `<div class="kv"><b>سناب</b><span>${m.snap.spotlight_id ? 'سبوتلايت: ' + esc(m.snap.spotlight_status || 'SUBMITTED') : ''} ${m.snap.story_id ? '· القصة ✓' : ''}</span></div>` : ''}
   </div>
   ${canVid ? `<div class="card"><b>الموسيقى</b><div class="mut small">القالب: <b>${esc(tplName(m.template))}</b> · الفكرة: ${esc(((m.script || {}).angle) || '—')} · المؤثرات: ${esc({ punchy: 'قوية', soft: 'ناعمة', cinematic: 'سينمائية', retro: 'ريترو' }[m.sfx_pack] || '—')}</div><div class="mut small">الحالية: ${esc({ ai: 'موسيقى AI' }[m.music_used] || (String(m.music_used || '').startsWith('beat') ? 'إيقاع تلقائي (' + String(m.music_used).slice(6) + ')' : m.music_used) || 'بدون')} · المؤثرات: ${m.sfx ? 'موجودة' : 'بدون'}</div>
     <select id="mus"><option value="">جارٍ تحميل المقاطع…</option></select><button class="btn sec" id="remix">تغيير الموسيقى (دقيقة تقريباً)</button></div>` : ''}
   ${m.composition && !m.composition.legacy ? `<div class="card"><b>تركيبة الإعلان</b><div class="mut small">${m.composition.base_name ? 'مبني على قالب «' + esc(m.composition.base_name) + '»' : 'مركّب من الصفر'} · ${esc({ editions: 'استوديو المصباح', mix: 'مزج من قوالب مختلفة', free: 'تركيب حر', whole: 'قالب كامل' }[m.composition.mode] || m.composition.mode || '')}${m.compose_why ? '<br>' + esc(m.compose_why) : ''}</div><a class="btn sec" href="studio.html">افتح لوحة المكتبات</a></div>` : ''}
   <div class="card"><b>نص المنشور على سناب</b><textarea id="cap" maxlength="160">${esc(m.caption || '')}</textarea><button class="btn sec" id="savecap">حفظ النص</button></div>
   ${vo.hook ? `<div class="card"><b>نص التعليق الصوتي</b>${['hook', 'hero', 'specs', 'price', 'cta'].map(k => vo[k] ? `<div class="vo">${esc(vo[k])}</div>` : '').join('')}<div class="mut small">المعلّق: <b>${esc(m.speaker ? m.speaker.name : ({ eleven: 'ElevenLabs', elevenlabs: 'ElevenLabs', lahajati: 'لهجاتي', edge: 'المجاني' }[m.voice] || m.voice || '—'))}</b>${m.speaker ? ' (' + esc(m.speaker.provider) + ')' : ''} · الإيقاع: <b>${esc({ fast: 'سريع', medium: 'متوسط', slow: 'هادئ', fixed: 'ثابت' }[m.pace] || '—')}${m.speech_speed ? ' ×' + m.speech_speed : ''}</b> · المدة ${num(Math.round(m.total || 0))} ثانية</div></div>` : ''}
   <div class="card"><div class="kv"><b>المنتج</b><a href="${esc(m.product.url)}" target="_blank" rel="noopener">${esc(m.product.name)}</a><b>السعر</b><span>${m.product.price ? num(m.product.price) + ' ر.س' : '—'}</span><b>المصدر</b><span>${esc({ url: 'رابط', catalog: 'من التصنيفات', picked: 'اختيار يدوي' }[m.source] || m.source)}</span></div>
    <button class="btn bad" id="del">حذف الإعلان</button></div>`, 'ads');
  watchJobs();
  if (canVid) videoURL(aid).then(u => { const v = $('#v'); if (!u || !v) return; v.preload = 'metadata'; v.poster = `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/media/${aid}/ad.jpg`;
    v.onerror = () => { v.onerror = null; videoURL(aid, true).then(b => { if (b && $('#v')) $('#v').src = b; }); }; v.src = u; });
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('ok', () => approve(aid, true, m.version)); on('unok', () => approve(aid, false, m.version));
  on('savevid', async () => {
    const b = $('#savevid'); if (b.disabled) return;                          // one save at a time
    const name = (m.product.name || 'ad').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40) + '.mp4';
    if (NATIVE() && (window.misbahCaps || []).includes('savevid')) {        // the app downloads it straight to the phone
      const label = b.textContent; b.disabled = true; b.textContent = 'جارٍ الحفظ…';
      window.misbahSaveProgress = pc => { b.textContent = `جارٍ الحفظ… ${num(pc)}٪`; };
      window.misbahSaved = () => { b.disabled = false; b.textContent = label; };
      native({ type: 'savevid', name, url: `${API}${repoPath()}/contents/${aid}/ad.mp4?ref=media`, token: cfg.token });
      return;
    }
    if (NATIVE()) return sheet(`<b style="font-size:17px">حدّث التطبيق لحفظ الفيديو</b><div class="mut">هذه النسخة من التطبيق لا تستطيع حفظ الفيديوهات الكبيرة. نزّل آخر نسخة وثبّتها فوق الحالية، ولن تفقد إعداداتك.</div><div class="btns"><button class="btn sec" data-v="no">لاحقاً</button><button class="btn" data-v="yes">تنزيل آخر نسخة</button></div>`).then(r => { if (r && r.v === 'yes') native({ type: 'open', url: 'https://github.com/mesbah055666-lang/almisbah-ads-app/releases/latest/download/almisbah-ads.apk' }); });
    const u = await videoURL(aid, true); if (!u) return toast('تعذّر تحميل الفيديو', 1);
    const a = document.createElement('a'); a.href = u; a.download = name; a.click();
  });
  if ($('#mus')) tracks().then(list => { $('#mus').innerHTML = '<option value="ai">تأليف موسيقى جديدة بالذكاء الاصطناعي</option><option value="beat">إيقاع تلقائي مجاني</option><option value="none">بدون موسيقى</option>' + list.map(t => `<option value="${esc(t.name)}" ${t.name === m.music_used ? 'selected' : ''}>${esc(t.name)}</option>`).join(''); }).catch(() => {});
  if($('#voiceLevel')){
    const slider=$('#voiceLevel'), save=$('#saveLevel');
    bindLevel('voiceLevel',level=>{save.disabled=level===(m.voice_percent||100);});
    save.onclick=async()=>{
      save.disabled=true;
      try{
        if(m.approved){
          await updJSON(`ads/${aid}/meta.json`, current=>{
            if(current.status!=='approved'||current.version!==m.version) throw Error('تغيّرت النسخة. أعد فتح الفيديو.');
            current.approved=false;current.status='ready';delete current.approved_version;
          });
        }
        await dispatch('voice_level',aid,JSON.stringify({percent:Number(slider.value),version:m.version}));
        slider.disabled=true;
        for(const id of ['ok','unok','now']) if($('#'+id)) $('#'+id).disabled=true;
        toast('جارٍ ضبط الصوت، راجع النسخة الجديدة قبل النشر');
      }catch(e){save.disabled=false;toast(e.message,1);}
    };
  }
  on('revoice', async () => {
    const legacy = !!m.music_used && !m.music_stem;
    if (legacy && !await ask('لا يوجد مسار موسيقى منفصل لهذا الإعلان القديم. هل تتابع بالصوت الجديد والمؤثرات فقط؟','متابعة بدون موسيقى')) return;
    const lines = Object.fromEntries($$('[data-line]').map(t=>[t.dataset.line,t.value.trim()]));
    if (Object.values(lines).some(t=>!t)) return toast('أكمل نص كل مشهد',1);
    try {
      await dispatch('revoice', aid, JSON.stringify({lines,version:m.version,allowSilentMusic:legacy}));
      toast('جارٍ تسجيل الصوت بنفس توقيت المشاهد');
    } catch(err) { toast(err.message,1); }
  });
  on('remix', async () => { await dispatch('remix', aid, $('#mus').value || 'none'); toast('جارٍ تغيير الموسيقى، وسيصلك إشعار عند الانتهاء'); });
  on('savecap', async () => { const c = $('#cap').value.trim(); await updJSON(`ads/${aid}/meta.json`, x => { x.caption = c; }); toast('تم الحفظ'); });
  on('redo', async () => {
    let pickT = 'auto';
    const LA = await libAds();
    const shP = sheet('<b style="font-size:17px">إعادة إنشاء الإعلان</b><div class="mut small">القالب</div><input type="number" id="edition" min="1" max="1500000" step="1" placeholder="رقم تصميم استوديو المصباح من 1 إلى 1500000 (اختياري)" aria-label="رقم تصميم استوديو المصباح"><input type="search" id="findTemplate" placeholder="ابحث باسم القالب أو اللون أو الأسلوب" aria-label="بحث القوالب"><select id="rtpl"><option value="auto">تلقائي (تركيبة جديدة من المكتبة)</option><optgroup label="قوالب المكتبة">' + LA.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('') + '</optgroup><optgroup label="القوالب الأصلية · ألوان ثابتة">' + TPL.map(([k, n]) => `<option value="${k}">${n}</option>`).join('') + '</optgroup></select><textarea placeholder="ملاحظة (اختياري): مثلاً ركّز على مناسبته للأطفال، واجعل البداية أقوى"></textarea><div class="btns"><button class="btn sec" data-v="no">إلغاء</button><button class="btn" data-v="yes">إعادة إنشاء الإعلان</button></div>');
    const sel = $('#rtpl');
    const edition = $('#edition');
    const submit = sel.closest('.sheet').querySelector('[data-v="yes"]');
    edition.oninput = () => {
      submit.disabled = !edition.validity.valid;
      sel.disabled = Boolean(edition.value);
      pickT = edition.value ? 'edition-' + edition.valueAsNumber : sel.value;
    };
    sel.onchange = () => { pickT = sel.value; };
    const groups = [...sel.querySelectorAll('optgroup')].map(group => [group, [...group.children]]);
    const keywords = new Map(LA.map(a => [a.id, [a.name, a.desc, ...(a.tags || [])].join(' ')]));
    $('#findTemplate').oninput = event => {
      const query = event.target.value.trim().toLowerCase();
      for (const [group, options] of groups) {
        const matches = options.filter(o => o.value === pickT ||
          (keywords.get(o.value) || o.textContent).toLowerCase().includes(query));
        group.replaceChildren(...matches);
        group.disabled = !matches.length;
      }
      sel.value = pickT;
    };
    const r = await shP;
    if (r && r.v === 'yes') {
      const palette=TPL.some(([k])=>k===pickT)?'auto':await pickPalette();
      if(!palette) return;
      await dispatch('redo', aid, `template=${pickT} collection=${palette} ${r.text}`.trim()); toast('جارٍ إعادة إنشاء الإعلان، وسيصلك إشعار عند الانتهاء'); }
  });
  if ($('#now') && needsReview) $('#now').textContent='وافق على الفيديو أولًا';
  if ($('#now')) $('#now').disabled = needsReview || !(['approved','ready'].includes(m.status) || (m.status==='failed' && m.failed_action==='publish'));
  on('now', async () => {
    const b=$('#now'); b.disabled=true;
    try {
      const st=await getJSONfresh('state.json',{});
      const config=await getJSONfresh('settings.json',{});
      const bulk=config.snap_provider==='bulkpublish';
      const account=bulk && st.connected?.bulkpublish && st.bp_channels?.[config.bp_channel];
      if (bulk ? !account : !st.connected?.snap) {
        if (await ask('اربط ملف سناب العام أولًا ثم ارجع للإعلان للنشر اليدوي.','فتح الإعدادات')) location.hash='#settings';
      } else if (await ask('نشر هذا الإعلان على سناب الآن'+(bulk?' عبر BulkPublish لحساب '+esc(account):'')+' وإزالته من طابور الانتظار؟','نشر الآن')) {
        await dispatch('publish',aid);
        toast('بدأ إرسال الإعلان إلى سناب');
        return;
      }
    } catch(err) { toast(err.message,1); }
    b.disabled=false;
  });
  on('del', async () => { if (await ask('هل تريد حذف الإعلان؟', 'احذف', true)) { await updJSON(`ads/${aid}/meta.json`, x => { x.deleted = true; }); toast('تم الحذف'); location.hash = '#ads'; } });
}
const s0 = () => S || {};

const browse = { minimum: 0, query: '', category: '', filter: '', limit: 24, picked: new Set(), y: 0 };
const stock = p => p.status === 'sale' && (p.unlimited || Number(p.quantity) > 0);
const priceTag = p => p.price == null ? 'السعر غير محدد' : num(p.price) + ' ر.س';
function photos(p) {
  const urls = (p.images || []).filter(u => /^https:\/\//i.test(u));
  const high = new Set(urls.map(u => u.split('-1000x1000-')[1]).filter(Boolean));
  return [...new Set(urls.filter(u => !high.has(u.split('-500x500-')[1]) &&
    (!u.includes('-thumbnail.') || !urls.includes(u.replace('-thumbnail.', '-standard.')))))];
}

async function refreshStore(target = '') {
  try {
    await dispatch('sync', target);
    toast('بدأ التحديث، تقدر تتابع التصفح');
  } catch (err) { toast(err.message, 1); }
}

async function productsPage(id) {
  const requested = location.hash;
  const empty = { categories: [], products: {} };
  if (id && /^\d+$/.test(id)) {
    const card = CACHE.get('catalog.json')?.v.products[id];
    const shown = document.querySelector('[data-image="'+id+'"] img:not([hidden])')?.src;
    paint(`<div class="row detailTop"><a href="#products">‹ كل المنتجات</a></div>
      <div class="card">${shown ? '<div class="stage"><img alt="" src="'+esc(shown)+'"></div>' : '<div class="skeleton"></div>'}
      <b>${esc(card?.name)}</b><span class="mut">جارٍ تحميل التفاصيل…</span></div>`, 'products');
    const [full,art,custom,list,policy] = await Promise.all([detailFor(id).catch(()=>null),getJSON('art/'+id+'.json',{}),
      getJSON('features/'+id+'.json',{}),getJSON('selection.json',{ids:[]}),settings(true)]);
    const product = full || card || (await getJSON('catalog.json',empty)).products[id];
    if (requested !== location.hash) return;
    if (product) return productDetails(product, list, art, custom, !!policy.frame_originals);
  }
  if (!CACHE.has('catalog.json')) paint(hero('متجر الإعلانات', 'جارٍ تحميل المنتجات…')+'<div class="tiles">'+ '<div class="skeleton"></div>'.repeat(6)+'</div>', 'products');
  const [s, c, list, usage] = await Promise.all([getJSON('settings.json',{}), getJSON('catalog.json',empty),
    getJSON('selection.json', {ids: []}), getJSON('salla-usage.json', {})]);
  if (requested !== location.hash) return;
  shopRefresh=false;
  const pending = new Set(list.ids);
  const chosen = new Set((s.categories || []).map(String));
  const products = Object.values(c.products);
  for (const p of products) p.sallaCount=sallaDetails(p);
  const categories = new Map(c.categories.map(x => [String(x.id), x]));
  const groups = new Map();
  const paths = new Map();
  for (const x of categories.values()) {
    const parent = categories.has(x.parent) ? x.parent : '';
    if (!groups.has(parent)) groups.set(parent, []);
    groups.get(parent).push(x);
  }
  const counts = new Map();
  for (const p of products) {
    const ids = new Set();
    for (let cid of p.categories || []) {
      while (cid && !ids.has(cid)) {
        ids.add(cid);
        cid = categories.get(cid)?.parent;
      }
    }
    paths.set(p.id, ids);
    ids.forEach(cid => counts.set(cid, (counts.get(cid) || 0) + 1));
  }
  const options = [];
  function tree(parent, depth = 0) {
    return (groups.get(parent) || []).map(x => {
      const count = num(counts.get(x.id));
      options.push(`<option value="${esc(x.id)}">${'— '.repeat(depth)}${esc(x.name)} (${count})</option>`);
      const row = `<label class="cat"><input type="checkbox" value="${esc(x.id)}" ${chosen.has(x.id) ? 'checked' : ''}><span class="grow">${esc(x.name)}</span><span class="chip">${count}</span></label>`;
      return groups.has(x.id) ? `<details class="branch" open><summary>${esc(x.name)} · ${num(groups.get(x.id).length)} فروع</summary>${row}<div>${tree(x.id, depth + 1)}</div></details>` : row;
    }).join('');
  }
  const branches = tree('');
  const month = new Date().toISOString().slice(0, 7);
  paint(hero('متجر الإعلانات', num(products.length) + ' منتج من سلة' + (c.synced ? '  ·  آخر تحديث ' + new Date(c.synced).toLocaleDateString('ar-SA') : '')) + `
   <div id="jobs"></div>
   <div class="shopTools">
    <label class="row"><b>مواصفات سلة</b><select class="grow" id="minSpecs">${specChoices(browse.minimum)}</select></label>
    <input type="text" id="find" placeholder="ابحث باسم المنتج أو رمزه…" value="${esc(browse.query)}">
    <div class="row"><select class="grow" id="category"><option value="">كل التصنيفات</option>${options.join('')}</select><button class="btn sec compact" id="sync">↻ تحديث سلة</button></div>
    <div class="rail">${[['','الكل'],['stock','المتوفر'],['fresh','بدون إعلان'],['missing','بدون صور سلة'],['list','قائمتي · '+num(pending.size)],['chosen','المحددة']].map(([v,t])=>`<button data-filter="${v}">${t}</button>`).join('')}</div>
   </div>
   <details class="card folders"><summary>تصنيفات الإعلانات <span class="chip">${num(chosen.size)} مختارة</span></summary>
    <p class="mut">اختيار التصنيف يشمل كل فروعه في المواعيد المتكررة. لاختيار فرع فقط، أزل اختيار التصنيف الرئيسي.</p>
    ${branches || 'حدّث من سلة لجلب التصنيفات.'}
    <button class="btn" id="savecats">حفظ التصنيفات</button></details>
   <div class="row"><b id="result" class="grow"></b><button id="all" class="linkBtn">تحديد النتائج</button></div>
   <div class="tiles" id="tiles"></div><button class="btn sec" id="more">عرض المزيد</button>
   <div class="basket" hidden><button id="enqueue" class="btn"></button><button id="clear" class="linkBtn">إلغاء</button></div>
   <div class="mut">طلبات المحرك المسجّلة هذا الشهر · ${num(usage.month === month ? usage.count : 0)} من ١٠٬٠٠٠</div>
   <details><summary>إعلان من رابط أو نص</summary>
   <div class="card"><b>إعلان من رابط منتج</b><input type="url" id="url" placeholder="https://bluem.co/ar/…" dir="ltr"><button class="btn" id="addurl">إنشاء إعلان له</button><div class="mut small">يُجهَّز ويوضع في مقدمة القائمة للموعد القادم.</div></div>
   <div class="card"><b>إعلان من نص</b><div class="mut small">اكتب رسالتك (عرض، إعلان، مناسبة، خبر للعملاء)، ويحوّلها المحرك إلى إعلان فيديو بالتعليق الصوتي والتصميم. لا يلزم وجود منتج.</div>
    <textarea id="adtext" rows="4" placeholder="مثال: عروض نهاية السنة&#10;خصم ٢٥٪ على جميع الجوالات&#10;توصيل مجاني داخل ضباء"></textarea>
    <input type="url" id="adimg" placeholder="رابط صورة (اختياري) — بدونها يُستخدم شعار المتجر" dir="ltr">
    <button class="btn" id="addtext">إنشاء إعلان من النص</button></div>
   </details>`, 'products');
  watchJobs();
  $('#category').value = browse.category;
  const picked = browse.picked;
  let results;
  function basket() {
    $('.basket').hidden = !picked.size;
    $('#enqueue').textContent = 'إضافة إلى قائمة الإعلانات · ' + num(picked.size);
    $$('[data-check]').forEach(el => el.checked = picked.has(el.dataset.check));
  }
  const observer = watchCards($('#tiles'),c);
  function grid(reset = true, append = false) {
    if (reset) browse.limit = 24;
    const q = browse.query.trim().toLowerCase();
    const f = browse.filter;
    $$('[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === f));
    results = products.filter(p => p.sallaCount>=browse.minimum && (!browse.category || paths.get(p.id).has(browse.category))
      && (!q || [p.name,p.id,p.sku,p.brand].join(' ').toLowerCase().includes(q))
      && (!f || (f === 'stock' && stock(p)) || (f === 'fresh' && !p.last_ad && !p.last_made)
        || (f === 'missing' && !p.images?.length) || (f === 'list' && pending.has(p.id)) || (f === 'chosen' && picked.has(p.id))));
    if (f === 'list') {
      const order = new Map(list.ids.map((pid,i)=>[pid,i]));
      results.sort((a,b)=>order.get(a.id)-order.get(b.id));
    }
    $('#result').textContent = num(results.length) + ' منتج';
    const tiles = $('#tiles');
    if (!append) {observer.disconnect();tiles.replaceChildren();}
    const markup = results.slice(tiles.childElementCount,browse.limit).map(p => `
      <article class="tile">
       <label class="pick"><input type="checkbox" aria-label="تحديد ${esc(p.name)}" data-check="${esc(p.id)}"></label>
       <a href="#products/${encodeURIComponent(p.id)}">
        <div class="photo" ${p.images?.length ? 'data-image="'+esc(p.id)+'"':''}>${p.images?.length ? '<span class="loadingText">تحميل الصورة…</span><img hidden referrerpolicy="no-referrer" decoding="async" alt="">' : '<span>＋ أضف صورة للإعلان</span>'}
        <span class="chip ${stock(p)?'ok':'bad'}">${stock(p)?'متوفر':'غير متوفر'}</span></div>
        <b dir="auto">${esc(p.name)}</b><strong>${priceTag(p)}</strong>
        ${p.sallaCount?'<small>مواصفات سلة · '+num(p.sallaCount)+'</small>':''}
        <small>${pending.has(p.id)?'✓ في القائمة':p.last_ad?'آخر نشر '+esc(p.last_ad.slice(0,10)):p.last_made?'تم التجهيز':'لم يُعلن عنه'}</small>
       </a>${f==='list'?'<button class="linkBtn" data-drop="'+esc(p.id)+'">إزالة من القائمة</button>':''}
      </article>`).join('') || '<p class="mut">لا توجد منتجات مطابقة. جرّب تغيير البحث أو التصنيف.</p>';
    tiles.insertAdjacentHTML('beforeend', markup);
    for (const el of $$('[data-image]:not([data-watch])',tiles)) {
      el.dataset.watch='1';observer.observe(el);
    }
    $('#more').hidden = results.length <= browse.limit;
    basket();
  }
  $('#tiles').onchange = e => {
    const pid = e.target.dataset.check;
    if (e.target.checked) picked.add(pid); else picked.delete(pid);
    browse.filter === 'chosen' ? grid(false) : basket();
  };
  $('#tiles').onclick = async e => {
    browse.y = window.scrollY;
    const pid = e.target.dataset.drop;
    if (pid) {
      await updJSON('selection.json', x => { x.ids = x.ids.filter(i=>i!==pid); });
      pending.delete(pid); list.ids = [...pending];
      $('[data-filter=list]').textContent = 'قائمتي · '+num(pending.size);
      grid(false);
    }
  };
  let typing;
  $('#find').oninput = e => { browse.query = e.target.value; clearTimeout(typing); typing=setTimeout(()=>{if(e.target.isConnected) grid();},140); };
  $('#minSpecs').onchange=e=>{browse.minimum=Number(e.target.value);grid();};
  $('#category').onchange = e => { browse.category = e.target.value; grid(); };
  $$('[data-filter]').forEach(b => b.onclick = () => {
    browse.filter = b.dataset.filter;
    if (['list','chosen',''].includes(browse.filter)) {
      browse.minimum=0;$('#minSpecs').value='0';
      browse.query = $('#find').value = browse.category = $('#category').value = '';
    }
    grid();
  });
  $('#more').onclick = () => { browse.limit += 24; grid(false,true); };
  $('#all').onclick = () => { results.forEach(p=>picked.add(p.id)); basket(); };
  $('#clear').onclick = () => { picked.clear(); grid(false); };
  $('#enqueue').onclick = async e => {
    e.target.disabled = true;
    try {
      await queueProducts([...picked]); picked.clear(); browse.minimum=0; browse.filter = 'list';
      browse.query = browse.category = ''; await productsPage();
    } catch(err) { toast(err.message,1); } finally { e.target.disabled = false; }
  };
  $('#savecats').onclick = async () => {
    const ids = $$('.folders input:checked').map(x => x.value);
    await updJSON('settings.json', x => { x.categories = ids; }); S = null;
    $('.folders summary .chip').textContent = num(ids.length)+' مختارة';
    $('.folders').open = false; toast('تم حفظ تصنيفات الإعلانات');
  };
  grid(false);
  window.scrollTo(0,browse.y); browse.y = 0;
  $('#addtext').onclick = async () => { const t = $('#adtext').value.trim(), im = $('#adimg').value.trim(); if (t.length < 3) return toast('يرجى كتابة نص الإعلان', 1); if (im && !/^https?:\/\//.test(im)) return toast('رابط الصورة غير صحيح', 1);
    const palette=await pickPalette(); if(!palette) return;
    const arg = JSON.stringify({ text: t, image: im, collection:palette==='auto'?null:palette }); if (arg.length > 60000) return toast('النص طويل جداً', 1);
    await dispatch('add_text', '', arg); $('#adtext').value = ''; $('#adimg').value = ''; toast('بدأ تجهيز الإعلان، وسيصلك إشعار عند الانتهاء'); };
  $('#addurl').onclick = async () => { const u = $('#url').value.trim(); if (!/^https?:\/\//.test(u)) return toast('يرجى لصق رابط المنتج كاملاً', 1); const palette=await pickPalette(); if(!palette) return; await dispatch('add_url', '', 'collection='+palette+' '+u); $('#url').value = ''; toast('بدأ تجهيز الإعلان، وسيصلك إشعار عند الانتهاء'); };
  $('#sync').onclick = async () => {
    const cat = categories.get(browse.category);
    const r = await sheet(`<b>تحديث من سلة</b>
      ${cat ? `<button class="btn" data-v="category">تحديث ${esc(cat.name)} وفروعه</button>` : '<span class="mut">اختر تصنيفًا من القائمة لتحديثه وحده.</span>'}
      <button class="btn sec" data-v="store">تحديث المتجر بالكامل</button>
      <div class="mut">لتحديث منتج واحد افتح تفاصيله. التحديث الكامل يستهلك طلبات أكثر.</div>
      <button class="linkBtn" data-v="no">إلغاء</button>`);
    if (r && r.v !== 'no') await refreshStore(r.v === 'category' ? 'category-'+cat.id : '');
  };
}

async function queueProducts(ids) {
  await updJSON('selection.json', x => { x.ids = [...new Set([...(x.ids || []), ...ids])]; });
  toast('تمت الإضافة للمواعيد القادمة حسب ترتيب الاختيار');
}

function levelSlider(id,title,value){
  return `<label class="f">${title} <b id="${id}Text" style="color:var(--acc)">${num(value)}٪</b><input type="range" dir="ltr" min="50" max="250" step="10" id="${id}" value="${Number(value)}"></label>`;
}
function bindLevel(id,changed){
  const slider=$('#'+id);
  slider.oninput=()=>{
    $('#'+id+'Text').textContent=num(slider.value)+'٪';
    if(changed) changed(Number(slider.value));
  };
}
async function usagePanel(box){
  box.textContent='جارٍ قراءة الاستهلاك…';
  try{
    const data=await getJSONfresh('usage.json',{});
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Riyadh'}).format(new Date());
    function draw(period){
      const totals={};
      for(const [day,row] of Object.entries(data.days||{})){
        if(!day.startsWith(period==='day'?today:today.slice(0,7))) continue;
        for(const [k,v] of Object.entries(row)) totals[k]=(totals[k]||0)+Number(v);
      }
      const t=totals, tokens=(t.inputs||0)+(t.outputs||0)+(t.cached||0)+(t.cache_writes||0);
      box.innerHTML=`<div class="row"><b class="grow">استهلاك التطبيق</b><button class="linkBtn" id="reloadUsage">↻ تحديث</button></div>
        <div class="seg"><button data-period="month">هذا الشهر</button><button data-period="day">اليوم</button></div>
        <div class="row"><b class="grow">Claude</b><span class="chip">${num(tokens)} توكن</span></div>
        <div class="mut small">${num(t.inputs)} إدخال · ${num(t.outputs)} إخراج · ${num((t.cached||0)+(t.cache_writes||0))} تخزين مؤقت · ${num(t.claude_calls)} طلب</div>
        <div class="row"><b class="grow">ElevenLabs</b><span class="chip">${num(t.chars)} حرف</span></div>
        <div class="mut small">${num(t.voice_calls)} طلب صوت · ${num(Math.round((t.music_ms||0)/1000))} ثانية موسيقى مطلوبة${t.metered_calls?' · '+num(t.credits)+' وحدة حسب '+num(t.metered_calls)+' طلب أبلغ عن التكلفة':''}</div>
        <div class="mut small">${data.since?'بدأ العد '+esc(data.since)+' بتوقيت السعودية.':'يبدأ العد من أول استخدام بعد التحديث.'} الأرقام تخص طلبات التطبيق المسجّلة فقط.</div>`;
      $$('[data-period]',box).forEach(b=>{b.classList.toggle('on',b.dataset.period===period);b.onclick=()=>draw(b.dataset.period);});
      $('#reloadUsage',box).onclick=()=>usagePanel(box);
    }
    draw('month');
  }catch{box.textContent='تعذّر تحميل الاستهلاك. أعد فتح الإعدادات.';}
}

async function settingsPage() {
  paint(hero('الإعدادات', 'جارٍ التحميل…'), 'settings');
  const [s, st] = await Promise.all([settings(true), getJSON('state.json', {})]);
  const conn = (st && st.connected) || {};
  const seg = (id, val, opts) => `<div class="seg" data-seg="${id}">${opts.map(([v, t]) => `<button data-val="${v}" class="${String(val) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const sw = (id, t, on) => `<label class="switch">${t}<input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
  let times = [...(s.publish_times || ['18:00'])], days = [...(s.days || [0, 1, 2, 3, 4, 5, 6])];
  paint(hero('الإعدادات', esc(s.brand || '')) + `
   <section class="card" id="usagePanel"></section>
   <h2>مظهر التطبيق</h2>
   <div class="card">
    <b>اللون الرئيسي</b>
    <div class="swatches" id="sw">${THEMES.map((t, i) => `<button data-i="${i}" title="${esc(t.name)}" style="background:linear-gradient(135deg,${t.vars['--acc']} 55%,${t.vars['--acc2']} 55%)" class="${(theme().name || THEMES[0].name) === t.name ? 'on' : ''}"></button>`).join('')}
     <label class="custom ${theme().name === 'مخصص' ? 'on' : ''}" title="لون مخصص" style="background:${theme().name === 'مخصص' ? esc(theme().custom) : 'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)'}"><input type="color" id="th_custom" value="${esc(theme().custom || '#3120ff')}"></label></div>
    <div class="mut small">اختر لوناً جاهزاً، أو اضغط الدائرة الملوّنة الأخيرة لاختيار أي لون، أو الصق كود اللون.</div>
    <div class="row"><input type="text" id="th_hex" dir="ltr" maxlength="24" placeholder="#3120FF" value="${theme().name === 'مخصص' ? esc(theme().custom || '') : ''}" style="font-family:monospace;flex:1;min-width:0"><button class="btn sec" id="th_hexgo" style="width:auto;flex:none;white-space:nowrap;padding:0 18px">تطبيق</button></div>
    <label class="f">الخط<select id="th_font">${FONTS.map(f => `<option ${(theme().font || 'Tajawal') === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
    ${sw('th_dark', 'الوضع الداكن', !!theme().dark)}
    <div class="mut small">يُحفظ المظهر على هذا الجهاز فقط.</div>
   </div>
   <h2>الإشعارات</h2>
   <div class="card" id="pushcard"><div class="mut">جارٍ التحقق…</div></div>
   <h2>النشر</h2>
   <div class="card">
    <b>ربط سناب شات</b>
    ${seg('snap_provider',s.snap_provider || 'direct',[['bulkpublish','BulkPublish'],['direct','سناب مباشر']])}
    <div id="bpPanel" ${s.snap_provider==='bulkpublish'?'':'hidden'}>
      <div class="mut small">أضف مفتاح النشر في أسرار GitHub باسم <b dir="ltr">BULKPUBLISH_API_KEY</b>. الفحص يقرأ قنوات سناب فقط.</div>
      <button class="btn sec" id="checkBP">فحص اتصال BulkPublish</button>
      <p class="mut" id="bpResult" role="status"></p>
      <label class="f">حساب المتجر<select id="bpChannel"></select></label>
      <div class="mut small">اختر الحساب وطريقة النشر ثم احفظ الإعدادات. القصة وسبوتلايت معًا تُحسبان منشورين. مدة الفيديو من ٦ إلى ٦٠ ثانية للاثنين.</div>
      <button class="linkBtn" id="bpSave">حفظ الإعدادات</button>
    </div>
    <div class="row"><b class="grow">مواعيد النشر</b><span class="mut">بتوقيت السعودية</span></div>
    <div id="times"></div>
    <button class="btn sec" id="addt">＋ إضافة موعد</button>
    <section id="clockEdit" hidden aria-label="تحديد موعد النشر">
      <div class="row"><b class="grow" id="clockTitle"></b><button class="linkBtn" id="cancelClock">إلغاء</button></div>
      <div class="digits" dir="ltr">
        <label>الساعة<input id="hour" type="text" inputmode="numeric" maxlength="2" autocomplete="off"></label>
        <strong>:</strong>
        <label>الدقيقة<input id="minute" type="text" inputmode="numeric" maxlength="2" autocomplete="off"></label>
      </div>
      <div class="seg"><button data-period-clock="am">صباحًا</button><button data-period-clock="pm">مساءً</button></div>
      <div class="hourGrid">${Array.from({length:12},(_,i)=>`<button data-hour="${i+1}">${num(i+1)}</button>`).join('')}</div>
      <div class="mut">دقائق سريعة أو اكتب الدقيقة بالأعلى</div>
      <div class="minuteGrid">${['00','15','30','45'].map(v=>`<button data-minute="${v}">${v}</button>`).join('')}</div>
      <div id="clockError" role="alert" hidden></div>
      <button class="btn" id="applyClock">حفظ الموعد ومتابعته</button>
    </section>
    <b>الأيام</b><div class="days" id="days">${DAYS.map((d, i) => `<button data-d="${i}">${d.replace('ال', '').slice(0, 4)}</button>`).join('')}</div>
    ${s.require_video_approval ? '<b>النشر التلقائي بعد موافقتك</b><div class="mut">كل فيديو جديد أو معدّل ينتظر موافقتك، حتى عند النشر اليدوي. إذا فات الموعد، يمكن نشره خلال ٣ ساعات بعد الموافقة.</div>' : `    <b>طريقة النشر</b>${seg('mode', s.mode, [['approve', 'بعد موافقتي'], ['auto', 'تلقائي']])}
    <div id="noreview" style="${s.mode === 'auto' ? 'display:none' : ''}"><b>في حال عدم الموافقة قبل الموعد</b>${seg('if_no_review', s.if_no_review, [['skip', 'ينتظر موافقتي'], ['auto', 'يُنشر تلقائياً']])}</div>
`}
    <b>مكان النشر في سناب شات</b><div class="mut small">القصة العامة تستمر ٢٤ ساعة. اختيار الاثنين ينشئ منشورًا للقصة وآخر لسبوتلايت.</div>${seg('snap_post', s.snap_post, [['spotlight', 'سبوتلايت'], ['story', 'القصة'], ['both', 'الاثنين']])}
    <label class="f">مدة تجهيز الإعلان قبل الموعد (بالساعات)<input type="number" id="prep_hours" min="1" max="12" value="${esc(s.prep_hours || 3)}"></label>
    ${sw('paused', 'إيقاف مؤقت لكل النشر', s.paused)}
    <button class="btn" id="scheduleSave">حفظ الإعدادات</button>
   </div>
   <h2>اختيار المنتجات</h2>
   <div class="card">
    <label class="f">مواصفات سلة للاختيار التلقائي<select id="min_salla_specs">${specChoices(s.min_salla_specs||0)}</select></label>
    <div class="mut small">يُحسب عدد التفاصيل المختلفة من وصف سلة وخانات المواصفات تقديريًا. نستبعد «جاهز» وحدها. المنتجات التي تضيفها يدويًا تظل في القائمة.</div>
    <b>الترتيب</b>${seg('order', s.order, [['rotate', 'بالترتيب'], ['random', 'عشوائي']])}
    <label class="f">عدم تكرار المنتج نفسه قبل (يوم)<input type="number" id="repeat_after_days" min="1" value="${esc(s.repeat_after_days || 30)}"></label>
    <div class="mut">يتم التحقق من المخزون قبل التجهيز وتجاوز المنتج النافد تلقائيًا.</div>
   </div>
   <h2>القوالب والتنويع</h2>
   <div class="card">
    <div class="mut small">يظهر كل إعلان بقالب مختلف عن آخر إعلانين، ويختار Claude الأنسب للمنتج. أزل العلامة عن أي قالب لا ترغب فيه.</div>
    ${TPL.map(([k, n, d]) => `<label class="cat"><input type="checkbox" class="tplc" value="${k}" ${(s.templates || TPL.map(x => x[0])).includes(k) ? 'checked' : ''}><span class="grow"><b>${n}</b> <span class="mut small">${d}</span></span></label>`).join('')}
    ${sw('transitions', 'انتقال مختلف بين كل مشهد (١٢ نوع)', s.transitions !== false)}
   </div>
   <h2>فحص الخدمات</h2>
   <div class="card">
    <div class="mut small">يتحقق من مفتاح Claude ومفتاح ElevenLabs والأصوات المختارة والموسيقى، ويعرض سبب أي مشكلة. يستغرق قرابة دقيقة.</div>
    <div id="diagres" class="mut small"></div>
    <button class="btn sec" id="diagbtn">فحص الخدمات الآن</button>
   </div>
   <h2>المكتبات الإبداعية</h2>
   <div class="card">
    <div class="mut small">يركّب المحرك كل إعلان من مكتبة تضم القوالب والمشاهد والحركات والخلفيات والانتقالات والأصوات، ويمكنك الإضافة إليها والتعديل عليها من لوحة المكتبات دون أي برمجة.</div>
    <a class="btn" href="studio.html">افتح لوحة المكتبات</a><div class="mut small">تعمل اللوحة أيضاً من متصفح الحاسوب على الرابط: <b dir="ltr">${esc(location.origin + location.pathname.replace(/[^/]*$/, ''))}studio.html</b></div>
    ${sw('frame_originals', 'عرض الصور كاملة بإطار دون قص', !!s.frame_originals)}
    <div class="row"><div style="flex:none;padding:3px;border-radius:16px;background:linear-gradient(135deg,#3442e0,#6adefa,#1f2d87)"><div style="padding:7px;border-radius:13px;background:#f8faff"><img src="logo.png" alt="معاينة الإطار" style="display:block;width:66px;height:66px;object-fit:contain"></div></div>
    <div class="mut small">يحافظ على الخلفية وكل أطراف الصورة داخل إطار أزرق متدرّج. يتجاوز القص الذكي عند إنشاء الإعلانات. إذا تعذّر جلب الأصل تُستخدم النسخة المحفوظة.</div></div>
    <b>طريقة التركيب</b>${seg('compose_mode', s.compose_mode || 'editions', [['editions', 'استوديو المصباح'], ['mix', 'مزج'], ['free', 'حر'], ['whole', 'قالب كامل'], ['random', 'منوّع'], ['legacy', 'الأصلية']])}
    <div class="mut small">مزج: يبدأ من قالب ويستبدل مشاهد وحركات من قوالب أخرى · حر: يُختار كل جزء على حدة · قالب كامل: كما صُمّم · الأصلية: القوالب الستة الأولى فقط</div>
    <div class="mut small">استوديو المصباح ينسّق ١٬٥٠٠٬٠٠٠ تصميم مرقّم بحركة هادئة وبدون اهتزاز الشاشة. لإعادة استخدام تصميم، أدخل رقمه عند إعادة إنشاء الإعلان. يتولى هذا الوضع اختيار الخطوط والألوان والحركات.</div>
    <label class="f">نسبة المزج<select id="mix_rate">${[['0.25', 'خفيف'], ['0.45', 'متوسط'], ['0.7', 'عالي']].map(([v, t]) => `<option value="${v}" ${String(s.mix_rate || 0.45) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="f">مجال المتجر<select id="industry">${[['auto', 'تلقائي حسب المنتج'], ['electronics', 'إلكترونيات'], ['sale', 'تخفيضات'], ['food', 'أغذية'], ['restaurant', 'مطاعم'], ['realestate', 'عقارات'], ['brand', 'العلامات التجارية والفخامة'], ['cinematic', 'سينمائي'], ['modern', 'عصري']].map(([v, t]) => `<option value="${v}" ${(s.industry || 'auto') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <b>الألوان</b>${seg('palette_mode', s.palette_mode || 'collection', [['collection', 'مجموعات الألوان'], ['mix', 'مزيج'], ['template', 'ألوان القالب'], ['store', 'ألوان المتجر']])}
    <label class="f">ظهور القوالب الأصلية<select id="legacy_share">${[['0', 'أبداً'], ['0.1', 'أحياناً'], ['0.3', 'كثيراً']].map(([v, t]) => `<option value="${v}" ${String(s.legacy_share ?? 0.1) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${sw('ai_compose', 'Claude يختار التركيبة حسب المنتج (عند توفر المفتاح)', s.ai_compose !== false)}
   </div>
   <h2>الموسيقى والمؤثرات</h2>
   <div class="card">
    ${sw('sfx', 'مؤثرات صوتية (اندفاع، ضربات، رنين السعر…)', s.sfx !== false)}
    <label class="f">نوع المؤثرات<select id="sfx_pack">${[['random', 'متنوع (يتغير مع كل إعلان)'], ['punchy', 'قوية'], ['soft', 'ناعمة'], ['cinematic', 'سينمائية'], ['retro', 'ريترو (ألعاب قديمة)']].map(([v, t]) => `<option value="${v}" ${(s.sfx_pack || 'random') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <b>قوة المؤثرات</b>${seg('sfx_level', s.sfx_level || 'normal', [['light', 'خفيفة'], ['normal', 'متوسطة'], ['strong', 'قوية']])}
    <label class="f">الموسيقى في الخلفية<select id="music_mode">${[['auto', 'تلقائي: تأليف موسيقى لكل إعلان (موصى به)'], ['ai', 'موسيقى بالذكاء الاصطناعي من ElevenLabs'], ['beat', 'إيقاع مجاني يولّده البرنامج'], ['random', 'عشوائي من مقاطعي الصوتية'], ['fixed', 'مقطع ثابت من مقاطعي الصوتية'], ['none', 'بدون موسيقى']].map(([v, t]) => `<option value="${v}" ${(s.music_mode || 'auto') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
     <span class="mut small">«تلقائي»: عند توفر مفتاح ElevenLabs تُؤلَّف موسيقى تناسب المنتج ومدة الإعلان، وإلا يُولَّد إيقاع مجاني يتصاعد قبل السعر ويبلغ ذروته عنده.</span></label>
    <label class="f">علو الموسيقى<input type="range" id="music_volume" min="0.05" max="0.5" step="0.01" value="${esc(s.music_volume || 0.22)}"><span class="mut small">تنخفض تلقائياً أثناء حديث المعلّق وتعود بعده.</span></label>
    <b>مقاطعي</b><div id="tracks" class="list"><div class="mut">جارٍ التحميل…</div></div>
    <label class="btn sec" style="position:relative">＋ إضافة مقطع موسيقي<input type="file" id="addtrack" accept="audio/*,.mp3,.m4a,.wav" style="position:absolute;inset:0;opacity:0"></label>
    <div class="mut small">استخدم موسيقى مرخّصة للاستخدام في الإعلانات، إذ قد يرفض سناب شات الإعلان المتضمن موسيقى محمية.</div>
   </div>
   <h2>الصوت</h2>
   <div class="card">
    ${levelSlider('defaultVoice','مستوى المتحدثة للإعلانات الجديدة',s.voice_percent||100)}
    ${seg('voice_provider', s.voice_provider, [['elevenlabs', 'ElevenLabs'], ['lahajati', 'لهجاتي'], ['edge', 'مجاني'], ['none', 'بدون']])}
    <label class="f">سرعة الإلقاء: <b id="spv">×${Number(s.speech_speed || 1.25).toFixed(2)}</b><input type="range" id="speech_speed" min="0.9" max="1.8" step="0.05" value="${esc(s.speech_speed || 1.25)}"></label>
    <div class="mut small">١٫٠ سرعة الكلام الطبيعية، و١٫٢٥ أسرع بوضوح (الافتراضي)، و١٫٥ فما فوق سريع جداً.</div>
    ${sw('pace_vary', 'تنويع السرعة بين الإعلانات (أسرع وأبطأ قليلاً حول السرعة المحددة)', !!s.pace_vary)}
    <div data-show="elevenlabs">
     ${sw('voice_rotate', 'تنويع أصوات ElevenLabs بين الإعلانات', !!s.voice_rotate)}
     <div id="rotateBox" hidden><div class="mut small">اختر صوتين على الأقل. نستخدم كل الأصوات المختارة بالتناوب، بصوت واحد طوال الإعلان.</div>
     <div id="rotateList"></div><b id="rotateCount" aria-live="polite"></b></div>
     <label class="f">أصوات ElevenLabs (معرّف الصوت Voice ID، كل معرّف في سطر)<textarea id="eleven_voice_ids" dir="ltr" placeholder="voice id 1&#10;voice id 2&#10;voice id 3">${esc([...(s.eleven_voice_ids || []), ...(s.eleven_voice_id && !(s.eleven_voice_ids || []).includes(s.eleven_voice_id) ? [s.eleven_voice_id] : [])].join('\n'))}</textarea><span class="mut small">أضف معرّفات أصواتك هنا، ثم اختر الصوت الافتراضي من القائمة أدناه.</span></label>
     <div class="f"><b>الصوت الافتراضي</b><div id="voicelist" class="mut small">جارٍ تحميل أسماء الأصوات…</div></div>

     <button class="btn sec" id="voicesbtn" type="button">تحديث أسماء الأصوات وعيّناتها</button>
     <label class="f">النموذج<select id="eleven_model">${[['eleven_multilingual_v2', 'Multilingual v2 (ثابت)'], ['eleven_v3', 'v3 (أكثر تعبير)'], ['eleven_flash_v2_5', 'Flash 2.5 (أرخص)']].map(([v, t]) => `<option value="${v}" ${s.eleven_model === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <div data-show="lahajati"><label class="f">معرّفات أصوات لهجاتي (id_voice، كل معرّف في سطر)<textarea id="lahajati_voice_ids" dir="ltr">${esc([...(s.lahajati_voice_ids || []), ...(s.lahajati_voice_id && !(s.lahajati_voice_ids || []).includes(s.lahajati_voice_id) ? [s.lahajati_voice_id] : [])].join('\n'))}</textarea></label>
     <div class="btns"><label class="f">رقم اللهجة<input type="text" id="lahajati_dialect_id" dir="ltr" value="${esc(s.lahajati_dialect_id || '')}"></label><label class="f">رقم الأداء<input type="text" id="lahajati_performance_id" dir="ltr" value="${esc(s.lahajati_performance_id || '')}"></label></div>
     <span class="mut small">إذا تُرك حقلا اللهجة والأداء فارغين، يُطلب صوت معلن سعودي حماسي.</span></div>
    <div data-show="edge"><span class="mut">صوت مجاني من مايكروسوفت، أقل طبيعية.</span></div>
   </div>
   <h2>الكتابة والمتجر</h2>
   <div class="card">
    <label class="f">نموذج الكتابة<select id="claude_model"><option value="claude-haiku-5-5" ${s.claude_model === 'claude-haiku-5-5' ? 'selected' : ''}>Claude Haiku (أرخص)</option><option value="claude-sonnet-5-5" ${s.claude_model === 'claude-sonnet-5-5' ? 'selected' : ''}>Claude Sonnet (أذكى)</option></select></label>
    <label class="f">اسم المتجر<input type="text" id="brand" value="${esc(s.brand || '')}"></label>
    <label class="f">رابط المتجر في الإعلان<input type="text" id="store_url" dir="ltr" value="${esc(s.store_url || '')}"></label>
    <label class="f">زر الطلب<input type="text" id="cta" value="${esc(s.cta || 'اطلبه الآن')}"></label>
    <label class="f">ملاحظة التوصيل (اختياري)<input type="text" id="delivery_note" value="${esc(s.delivery_note || '')}" placeholder="مثال: التوصيل داخل ضباء"></label>
    <label class="f">هاشتاقات<input type="text" id="hashtags" value="${esc((s.hashtags || []).join(' '))}"></label>
    <div class="f"><b>تصنيفات التقسيط مع تمارا</b><div class="mut small">منتجات هذه التصنيفات يُذكر فيها التقسيط مع تمارا دائماً. تظهر التصنيفات بعد ربط سلة وتحديث المنتجات.</div><div id="tamcats" class="mut small">جارٍ التحميل…</div></div>
    ${sw('tamara', 'ذكر التقسيط مع تمارا لبقية المنتجات أيضاً', s.tamara)}
   </div>
   <h2>الربط</h2>
   <div class="card">
    <div class="mut small">رابط الرجوع (Redirect URI) الذي يُضاف في تطبيق سلة وتطبيق سناب:</div>
    <div class="vo" dir="ltr" style="font-size:13px;word-break:break-all">${esc(REDIRECT())}</div>
    <label class="f">Client ID لتطبيق سلة<input type="text" id="salla_client_id" dir="ltr" value="${esc(s.salla_client_id || '')}"></label>
    <button class="btn sec" id="c_salla">اربط سلة ${conn.salla ? '✓' : ''}</button>
    <label class="f">Client ID لتطبيق سناب (من Business Manager)<input type="text" id="snap_client_id" dir="ltr" value="${esc(s.snap_client_id || '')}"></label>
    <label class="f">معرّف ملفك العام في سناب (Profile ID)<input type="text" id="snap_profile_id" dir="ltr" value="${esc(s.snap_profile_id || '')}"></label>
    ${!conn.snap && !s.require_video_approval ? sw('autoOnLink','تشغيل النشر التلقائي عند ربط سناب',s.auto_on_snap_link !== false) : ''}
    <div class="mut">الربط المباشر مع سناب يتطلب صلاحيات النشر على الملف العام وإضافة SNAP_CLIENT_SECRET في أسرار GitHub.</div>
    <button class="btn sec" id="c_snap">اربط سناب ${conn.snap ? '✓' : ''}</button>
    <div class="mut small">تُضاف الأسرار (Client Secret) في GitHub فقط، وليس هنا.</div>
   </div>
   <button class="btn" id="save">حفظ الإعدادات</button>
   <div class="card"><div class="mut small">مربوط بـ ${esc(cfg.owner)}/${esc(cfg.repo)}</div><button class="btn sec" id="out">تسجيل الخروج من هذا الجهاز</button></div>`, 'settings');
  const clockPanel=$('#clockEdit'), hour=$('#hour'), minute=$('#minute'), error=$('#clockError');
  let editing=null, pm=true;
  function drawTimes(){
    $('#times').innerHTML=times.sort().map((t,i)=>`<div class="timeRow">
      <button data-edit-time="${i}"><bdi dir="ltr">${fmtTime(t)}</bdi><span>تعديل</span></button>
      <button data-rm="${i}" aria-label="حذف موعد ${fmtTime(t)}">حذف</button></div>`).join('');
    $$('[data-edit-time]').forEach(b=>b.onclick=()=>openClock(times[+b.dataset.editTime]));
    $$('[data-rm]').forEach(b=>b.onclick=()=>{
      if(times.length<=1) return toast('اترك موعدًا واحدًا على الأقل أو أوقف النشر مؤقتًا',1);
      times.splice(+b.dataset.rm,1);drawTimes();markTimes();
    });
  }
  function markTimes(){
    $('#scheduleSave').textContent='حفظ الإعدادات · تغييرات جديدة';
  }
  function highlightClock(){
    error.hidden=true;
    $$('button[data-hour],button[data-minute],button[data-period-clock]',clockPanel).forEach(b=>{
      const d=b.dataset;
      const active=d.hour ? hour.value!=='' && +d.hour===+hour.value : d.minute ? minute.value!=='' && +d.minute===+minute.value : (d.periodClock==='pm')===pm;
      b.setAttribute('aria-pressed',String(active));b.classList.toggle('on',active);
    });
  }
  function openClock(time){
    editing=time;
    const [h,m]=(time||'21:00').split(':');
    hour.value=String(+h%12 || 12); minute.value=m; pm=+h>=12;
    $('#clockTitle').textContent=time?'تعديل موعد النشر':'موعد نشر جديد';
    clockPanel.hidden=false;$('#times').hidden=true;$('#addt').hidden=true;
    highlightClock();
    clockPanel.scrollIntoView({block:'nearest'});
  }
  function closeClock(){
    clockPanel.hidden=true;$('#times').hidden=false;$('#addt').hidden=false;
  }
  for(const field of [hour,minute]){
    field.onfocus=()=>field.select();
    field.oninput=()=>{
      field.value=field.value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16)).replace(/\D/g,'').slice(0,2);
      highlightClock();
    };
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(field===hour) minute.focus();else $('#applyClock').click();}};
  }
  $$('[data-period-clock]').forEach(b=>b.onclick=()=>{pm=b.dataset.periodClock==='pm';highlightClock();});
  $$('[data-hour]').forEach(b=>b.onclick=()=>{hour.value=b.dataset.hour;highlightClock();});
  $$('[data-minute]').forEach(b=>b.onclick=()=>{minute.value=b.dataset.minute;highlightClock();});
  $('#addt').onclick=()=>openClock(null);
  $('#cancelClock').onclick=closeClock;
  function acceptClock(){
    const fail=msg=>{error.textContent=msg;error.hidden=false;clockPanel.scrollIntoView({block:'nearest'});return false;};
    if(!hour.value || +hour.value<1 || +hour.value>12) return fail('اختر ساعة بين ١ و١٢');
    if(!minute.value || +minute.value>59) return fail('أدخل دقيقة بين ٠ و٥٩');
    const value=String(+hour.value%12+(pm?12:0)).padStart(2,'0')+':'+minute.value.padStart(2,'0');
    if(value!==editing && times.includes(value)) return fail('هذا الموعد موجود مسبقًا');
    if(editing) times[times.indexOf(editing)]=value;
    else times.push(value);
    closeClock();drawTimes();markTimes();return true;
  }
  function writeTimes(x){
    if(!days.length) throw Error("اختر يوم نشر واحدًا على الأقل أو أوقف النشر مؤقتًا");
    const next=[...times].sort(), weekdays=[...days].sort();
    if(next.join()!==[...(x.publish_times||[])].sort().join() || weekdays.join()!==[...(x.days||[])].sort().join())
      x.schedule_since=new Date(Math.floor(Date.now()/60000)*60000).toISOString();
    x.publish_times=next;x.days=weekdays;
  }
  async function saved(msg){
    S=null;
    try{await startMonitor();toast(msg+' وإرسال طلب الفحص إلى GitHub');}
    catch{toast(msg+'، تعذر تأكيد بدء المتابعة. افحص من الرئيسية',1);}
  }
  $('#applyClock').onclick=async()=>{
    if(!acceptClock())return;
    const buttons=[$('#applyClock'),$('#save'),$('#scheduleSave')];
    buttons.forEach(b=>b.disabled=true);
    try{
      await updJSON('settings.json',writeTimes);
      $('#scheduleSave').textContent='حفظ الإعدادات';
      await saved('تم حفظ الموعد');
    }catch(e){toast(e.message,1);}
    finally{buttons.forEach(b=>b.disabled=false);}
  };
  $('#scheduleSave').onclick=()=>$('#save').click();
  const drawDays = () => $$('#days button').forEach(b => b.classList.toggle('on', days.includes(+b.dataset.d)));
  drawTimes(); drawDays();
  bindLevel('defaultVoice');
  usagePanel($('#usagePanel'));
  $$('#days button').forEach(b => b.onclick = () => { const d = +b.dataset.d; days = days.includes(d) ? days.filter(x => x !== d) : [...days, d]; drawDays(); });
  $$('#sw button').forEach(b => b.onclick = () => { $$('#sw button,#sw .custom').forEach(x => x.classList.remove('on')); b.classList.add('on'); applyTheme({ ...theme(), name: THEMES[+b.dataset.i].name }); });
  $('#th_hexgo').onclick = () => { const v = normHex($('#th_hex').value); if (!v) return toast('كود اللون غير صحيح. مثال صحيح: ‎#3120FF', 1); const c = $('#th_custom'); c.value = v; c.dispatchEvent(new Event('input')); toast('طُبّق اللون.'); };
  $('#th_hex').onkeydown = e => { if (e.key === 'Enter') $('#th_hexgo').click(); };
  $('#th_custom').oninput = e => { if ($('#th_hex')) $('#th_hex').value = e.target.value; $$('#sw button').forEach(x => x.classList.remove('on')); const l = $('#sw .custom'); l.classList.add('on'); l.style.background = e.target.value; applyTheme({ ...theme(), name: 'مخصص', custom: e.target.value }); };
  $('#th_font').onchange = e => applyTheme({ ...theme(), font: e.target.value });
  $('#th_dark').onchange = e => applyTheme({ ...theme(), dark: e.target.checked });
  $('#speech_speed').oninput = e => $('#spv').textContent = '×' + Number(e.target.value).toFixed(2);
  let voiceData;
  const rotation = new Set(s.eleven_rotation_ids || []);
  const allVoices = () => [...new Set($('#eleven_voice_ids').value.split(/[\s,،]+/).filter(Boolean))];
  if (!rotation.size) allVoices().forEach(id=>rotation.add(id));
  function rotationCount() {
    $('#rotateBox').hidden=!$('#voice_rotate').checked;
    const n=allVoices().filter(id=>rotation.has(id)).length;
    $('#rotateCount').textContent=n<2?'اختر صوتين أو أضف معرّفات جديدة أدناه':'عدد الأصوات المختارة · '+num(n);
  }
  $('#voice_rotate').onchange=rotationCount;
  $('#rotateList').onchange=e=>{
    const box=e.target;
    if(box.checked) rotation.add(box.value); else rotation.delete(box.value);
    rotationCount();
  };
  const showVoices = d => {
    if (!$('#voicelist')) return;
    voiceData=d;
    const ids = allVoices(), by = Object.create(null); ((d && d.voices) || []).forEach(v => by[v.id] = v);
    const current = $('[name=dvoice]:checked')?.value || s.eleven_voice_id;
    const cur = ids.includes(current) ? current : ids[0];
    $('#rotateList').innerHTML=ids.map(id=>`<label class="vrow"><input type="checkbox" value="${esc(id)}" ${rotation.has(id)?'checked':''}><span class="grow">${esc(by[id]?.name || id)}</span></label>`).join('');
    rotationCount();
    $('#voicelist').innerHTML = ids.length ? ids.map(id => { const v = by[id] || { id, name: id }; return `<label class="vrow"><input type="radio" name="dvoice" value="${esc(id)}" ${id === cur ? 'checked' : ''}><span class="grow"><b>${esc(v.name)}</b>${v.gender ? ` <span class="mut small">· ${esc({ female: 'نسائي', male: 'رجالي' }[v.gender] || v.gender)}${v.accent ? ' · ' + esc(v.accent) : ''}</span>` : ''}</span>${v.sample || v.preview ? `<span class="play">▶</span>` : ''}</label>`; }).join('') : 'أضف معرّف صوت واحداً على الأقل.';
    const src = v => v && v.sample ? `${API}${repoPath()}/contents/${v.sample}?ref=main` : v && v.preview;
    // one sample at a time: a new tap stops the one playing, tapping the playing voice stops it, and a slow download that is no longer wanted never starts
    const stopAll = () => { if (window._va) { window._va.pause(); window._va = null; } if (window._ma) { window._ma.pause(); window._ma = null; } $$('#voicelist .play').forEach(p => p.textContent = '▶'); $$('#voicelist .vrow').forEach(r => r.classList.remove('on')); };
    window._vurl = window._vurl || {};
    $$('#voicelist .vrow').forEach(row => row.onclick = async e => {       // tapping a voice picks it AND plays it
      if (e.target.tagName === 'INPUT') return;                             // the label's own echo click on its radio button
      e.preventDefault();
      const id = $('input', row).value, v = by[id]; $('input', row).checked = true;
      const wasPlaying = window._vid === id && window._va && !window._va.paused;
      const turn = window._vturn = (window._vturn || 0) + 1; stopAll(); window._vid = id;
      if (wasPlaying) { window._vid = null; return; }
      const pl = $('.play', row); if (!v || !(v.sample || v.preview)) { if (!d) toast('العيّنات تُجهَّز الآن، يرجى المحاولة بعد دقيقة'); return; }
      pl.textContent = '…'; row.classList.add('on');
      try {
        let url = window._vurl[id] || v.preview;
        if (!window._vurl[id] && v.sample) { const r = await fetch(src(v), { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' } }); if (r.ok) url = window._vurl[id] = URL.createObjectURL(await r.blob()); }
        if (turn !== window._vturn) return;                                 // another voice was tapped meanwhile
        const a = window._va = new Audio(url); a.onended = () => { pl.textContent = '▶'; row.classList.remove('on'); };
        await a.play(); if (turn !== window._vturn) { a.pause(); return; } pl.textContent = '■';
      } catch (err) { if (turn === window._vturn) { pl.textContent = '▶'; toast('تعذّر تشغيل العيّنة', 1); } }
    });
  };
  showVoices(null);
  $('#eleven_voice_ids').oninput=()=>showVoices(voiceData);
  getJSON('voices.json').then(d => { showVoices(d); if (!d || !(d.voices || []).some(v => v.sample)) dispatch('voices').catch(() => { }); }).catch(() => showVoices(null));
  $('#voicesbtn').onclick = async () => { try { await dispatch('voices'); toast('جارٍ جلب أسماء الأصوات وعيّناتها، تظهر خلال دقيقة تقريباً'); setTimeout(() => getJSONfresh('voices.json').then(showVoices), 60000); } catch (e) { toast(e.message, 1); } };
  getJSON('catalog.json', { categories: [] }).then(c => { const cats = (c && c.categories) || [], on = new Set((s.tamara_categories || []).map(String));
    $('#tamcats').innerHTML = cats.length ? `<div class="chips">${cats.map(x => `<label class="chipc"><input type="checkbox" name="tamcat" value="${esc(x.id)}" ${on.has(String(x.id)) ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}</div>` : 'لا توجد تصنيفات بعد.'; }).catch(() => { $('#tamcats').textContent = 'تعذّر تحميل التصنيفات.'; });
  const showVoice = () => { const v = $('[data-seg=voice_provider] .on').dataset.val; $$('[data-show]').forEach(x => x.style.display = x.dataset.show === v ? '' : 'none'); };
  $$('[data-seg]').forEach(g => $$('button', g).forEach(b => b.onclick = () => { $$('button', g).forEach(x => x.classList.remove('on')); b.classList.add('on'); if (g.dataset.seg === 'voice_provider') showVoice(); if (g.dataset.seg === 'mode') {
    $('#noreview').style.display = b.dataset.val === 'auto' ? 'none' : '';
    if ($('#autoOnLink')) $('#autoOnLink').checked=b.dataset.val==='auto';
  } }));
  showVoice(); pushCard(); drawTracks(s);
  const panel=$('#bpPanel'), result=$('#bpResult'), channel=$('#bpChannel'), check=$('#checkBP');
  $('[data-seg=snap_provider]').addEventListener('click',()=>{
    panel.hidden=$('[data-seg=snap_provider] .on').dataset.val!=='bulkpublish';
  });
  function showChannels(state){
    const options=Object.entries(state?.bp_channels || {});
    const prev=channel.value || s.bp_channel;
    channel.replaceChildren(new Option('اختر حساب سناب',''));
    for(const [id,name] of options) channel.add(new Option(name+' · '+id,id,false,id===String(prev)));
    result.textContent=state?.bp_error || (options.length?'✓ تم العثور على قنوات سناب':'اضغط فحص الاتصال لجلب حساباتك.');
  }
  showChannels(st);
  $('#bpSave').onclick=()=>$('#save').click();
  check.onclick=async()=>{
    check.disabled=true;
    try{
      const before=await getJSONfresh('state.json',{});
      await dispatch('bp_check');
      result.textContent='جارٍ فحص الاتصال… يمكنك العودة للإعدادات لاحقًا.';
      for(let i=0;i<30;i++){
        await new Promise(resolve=>setTimeout(resolve,6000));
        if(!panel.isConnected) return;
        const next=await getJSONfresh('state.json',{});
        if(next.bp_checked!==before.bp_checked){showChannels(next);return;}
      }
      result.textContent='تأخر الفحص. افتح الإعدادات بعد اكتمال مهمة GitHub.';
    } catch(e){result.textContent=e.message;}
    finally {check.disabled=false;}
  };
  $('#addtrack').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    toast('جارٍ رفع المقطع…');
    try { await uploadTrack(f); toast('أُضيف المقطع ✓'); drawTracks(await settings(true)); } catch (x) { toast(x.message, 1); }
    e.target.value = '';
  };
  const connect = async (prov) => {
    const id = $('#' + prov + '_client_id').value.trim();
    if (!id) return toast('يرجى إدخال Client ID أولاً', 1);

    await updJSON('settings.json', x => {
      x[prov + '_client_id'] = id;
      if (prov==='snap') {
        x.snap_profile_id = $('#snap_profile_id').value.trim();
        if ($('#autoOnLink')) x.auto_on_snap_link=$('#autoOnLink').checked;
        x.snap_post=$('[data-seg=snap_post] .on')?.dataset.val || x.snap_post;
      }
    }); S = null;
    const q = new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: REDIRECT(), state: prov + '-' + Math.random().toString(36).slice(2, 12),   // Salla needs a state of 8+ characters
      scope: prov === 'salla' ? 'offline_access' : 'snapchat-profile-api' });
    const url = (prov === 'salla' ? 'https://accounts.salla.sa/oauth2/auth?' : 'https://accounts.snapchat.com/login/oauth2/authorize?') + q;
    if (NATIVE()) {   // sign in from the phone's browser (Google sign-in and saved passwords work there), then come back with one tap
      if (!(await sheet(`<b style="font-size:17px">سيُفتح المتصفح لتسجيل الدخول</b><div class="mut">سجّل الدخول بحساب متجرك ووافق على الربط. بعدها تظهر لك صفحة فيها زر «إكمال الربط في التطبيق»، اضغطه ليرجعك هنا ويكمل الربط.</div><div class="btns"><button class="btn" data-v="yes">متابعة</button></div>`))) return;
      return native({ type: 'open', url });
    }
    location.href = url;
  };
  $('#c_salla').onclick = () => connect('salla'); $('#c_snap').onclick = () => connect('snap');
  const showDiag = d => { if (!d || !$('#diagres')) return; $('#diagres').innerHTML = `آخر فحص: ${esc(d.time ? new Date(d.time).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : '')}<br>` + (d.checks || []).map(c => `<div style="margin-top:6px;color:${c.ok ? 'var(--ok)' : 'var(--bad)'}"><b>${c.ok ? '✓' : '✗'} ${esc(c.name)}</b><br><span class="mut small" style="direction:ltr;unicode-bidi:plaintext">${esc(c.msg)}</span></div>`).join(''); };
  getJSON('diagnostics.json').then(showDiag).catch(() => { });
  $('#diagbtn').onclick = async () => {
    try { await dispatch('diag'); toast('بدأ الفحص، وستصلك النتيجة خلال دقيقة تقريباً'); $('#diagres').textContent = 'جارٍ الفحص…';
      const t0 = Date.now(), iv = setInterval(async () => { const d = await getJSON('diagnostics.json').catch(() => null); if (d && Date.parse(d.time) > t0 - 60000) { clearInterval(iv); showDiag(d); } if (Date.now() - t0 > 300000) clearInterval(iv); }, 15000);
    } catch (e) { toast(e.message, 1); }
  };
  $('#out').onclick = async () => { if (await ask('هل تريد تسجيل الخروج من هذا الجهاز؟', 'تسجيل الخروج')) { localStorage.removeItem('misbah_cfg'); native({ type: 'logout' }); cfgSent = false; cfg = {}; location.hash = '#setup'; route(); } };
  $('#save').onclick = async () => {
    if(!clockPanel.hidden && !acceptClock()) return;
    if (!times.length) return toast('يرجى إضافة موعد نشر واحد على الأقل', 1);
    const useBP=$('[data-seg=snap_provider] .on').dataset.val==='bulkpublish';
    if(useBP && !channel.value) return toast('افحص اتصال BulkPublish واختر حساب سناب',1);
    const selectedVoices=allVoices().filter(id=>rotation.has(id));
    if ($('#voice_rotate').checked && $('[data-seg=voice_provider] .on')?.dataset.val==='elevenlabs' && selectedVoices.length<2)
      return toast('اختر صوتين على الأقل للتنويع أو أوقف التنويع',1);
    const b = $('#save'); b.disabled = true;
    try {
      await updJSON('settings.json', x => {
        if(useBP){
          if(x.snap_provider!=='bulkpublish' || x.bp_channel!==channel.value) x.bp_since=new Date().toISOString();
          x.bp_channel=channel.value;
        }
        $$('[data-seg]').forEach(g => { const on = $('.on', g); if (on) x[g.dataset.seg] = on.dataset.val; });   // nothing picked = keep the saved value
        if ($('#autoOnLink')) x.auto_on_snap_link=$('#autoOnLink').checked;
        x.music_mode = $('#music_mode').value;
        x.lahajati_voice_ids=$('#lahajati_voice_ids').value.split(/[\s,،]+/).filter(Boolean);
        x.eleven_voice_ids=allVoices();
        x.eleven_rotation_ids=selectedVoices;
        x.min_salla_specs=Number($('#min_salla_specs').value);
        x.frame_originals=$('#frame_originals').checked;
        const dv = ($('[name=dvoice]:checked') || {}).value; x.eleven_voice_id = dv && x.eleven_voice_ids.includes(dv) ? dv : (x.eleven_voice_ids.includes(s.eleven_voice_id) ? s.eleven_voice_id : x.eleven_voice_ids[0] || '');
        if ($$('[name=tamcat]').length) x.tamara_categories = $$('[name=tamcat]:checked').map(c => c.value);
        x.voice_percent=Number($('#defaultVoice').value);
        x.speech_speed = Number($('#speech_speed').value); x.pace_vary = $('#pace_vary').checked; x.voice_rotate = $('#voice_rotate').checked; x.lahajati_voice_id = x.lahajati_voice_ids[0] || '';
        x.sfx_pack = $('#sfx_pack').value;
        x.mix_rate = Number($('#mix_rate').value); x.legacy_share = Number($('#legacy_share').value); x.industry = $('#industry').value; x.ai_compose = $('#ai_compose').checked;
        ['salla_client_id', 'snap_client_id', 'snap_profile_id', 'eleven_model', 'lahajati_dialect_id', 'lahajati_performance_id', 'claude_model', 'brand', 'store_url', 'cta', 'delivery_note'].forEach(k => x[k] = $('#' + k).value.trim());
        ['prep_hours', 'repeat_after_days', 'music_volume'].forEach(k => x[k] = Number($('#' + k).value) || x[k]);
        ['paused', 'tamara', 'sfx', 'transitions'].forEach(k => x[k] = $('#' + k).checked);
        const tp = $$('.tplc:checked').map(c => c.value); x.templates = tp.length ? tp : TPL.map(z => z[0]);
        const ft = $('input[name=fixedtrack]:checked'); if (ft) x.music_track = ft.value;
        x.hashtags = $('#hashtags').value.split(/\s+/).filter(Boolean).map(h => h.startsWith('#') ? h : '#' + h);
        writeTimes(x);
      });
      $('#scheduleSave').textContent='حفظ الإعدادات'; await saved('تم حفظ الإعدادات');
    } catch (e) { toast(e.message, 1); }
    b.disabled = false;
  };
}

async function drawTracks(s) {
  const box = $('#tracks'); if (!box) return;
  const list = await tracks().catch(() => []);
  if (!list.length) { box.innerHTML = '<div class="mut">لم تُضف مقاطع بعد، وبدونها يُنشأ الإعلان بالمؤثرات والتعليق الصوتي فقط.</div>'; return; }
  box.innerHTML = list.map(t => `<div class="item"><input type="radio" name="fixedtrack" value="${esc(t.name)}" ${s.music_track === t.name ? 'checked' : ''} title="المقطع الثابت" style="width:20px;height:20px;accent-color:var(--acc)">
    <div class="grow"><b style="font-size:14px;word-break:break-all">${esc(t.name)}</b><div class="mut small">${num((t.size / 1e6).toFixed(1))} ميجا</div></div>
    <button class="btn sec" style="width:auto;padding:8px 12px" data-play="${esc(t.name)}">▶</button>
    <button class="btn bad" style="width:auto;padding:8px 12px" data-rmt="${esc(t.name)}" data-sha="${esc(t.sha)}">حذف</button></div>`).join('') +
    '<div class="mut small">تحدد الدائرة «المقطع الثابت» عند اختياره أعلاه.</div>';
  let audio = null;
  $$('[data-play]', box).forEach(b => b.onclick = async () => {
    if (window._va) { window._va.pause(); window._va = null; }
    const turn = window._vturn = (window._vturn || 0) + 1;
    if (audio) { audio.pause(); if (audio.dataset.n === b.dataset.play) { audio = window._ma = null; b.textContent = '▶'; return; } audio = null; }
    $$('[data-play]', box).forEach(x => x.textContent = '▶'); b.textContent = '…';
    const u = await trackURL(list.find(t => t.name === b.dataset.play)); if (turn !== window._vturn) return; if (!u) { b.textContent = '▶'; return toast('تعذّر تشغيله', 1); }
    audio = window._ma = new Audio(u); audio.dataset.n = b.dataset.play; audio.onended = () => b.textContent = '▶'; audio.play(); b.textContent = '■';
  });
  $$('[data-rmt]', box).forEach(b => b.onclick = async () => {
    if (!await ask(`هل تريد حذف ${b.dataset.rmt}؟`, 'احذف', true)) return;
    await gh(`${repoPath()}/contents/data/music/${encodeURIComponent(b.dataset.rmt)}`, { method: 'DELETE', body: JSON.stringify({ message: 'app: remove music', sha: b.dataset.sha, branch: 'main' }) });
    toast('تم الحذف'); drawTracks(s);
  });
}

// ------------------------------------------------------------------ notifications from the app itself (Web Push)
const devId = () => localStorage.getItem('misbah_dev') || (localStorage.setItem('misbah_dev', Math.random().toString(36).slice(2, 10)), localStorage.getItem('misbah_dev'));
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function keyBytes(b64) { const p = '='.repeat((4 - b64.length % 4) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); }
async function pushState() {
  if (!pushOK()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 4000))]);
  if (!reg) return 'unsupported';
  const sub = await reg.pushManager.getSubscription();
  return sub && localStorage.getItem('misbah_push') === sub.endpoint ? 'on' : 'off';
}
async function pushCard() {
  const box = $('#pushcard'); if (!box) return;
  if (NATIVE()) {                                   // inside the Android app: native notifications, checked every 15 minutes
    window.misbahNotif = st => {
      box.innerHTML = `<div class="row"><b class="grow">إشعارات التطبيق</b>${st === 'on' ? '<span class="chip ok">مفعّلة</span>' : st === 'denied' ? '<span class="chip bad">مرفوضة</span>' : '<span class="chip warn">غير مفعّلة</span>'}</div>
        <div class="mut small">يتحقق التطبيق من الإشعارات الجديدة كل ربع ساعة، وفوراً بعد أي عملية تنفذها منه.</div>
        ${st === 'on' ? '<button class="btn sec" id="ptest">إرسال إشعار تجريبي</button>' : '<button class="btn" id="pon">السماح بالإشعارات</button>'}
        ${st === 'denied' ? '<div class="mut">إذا لم يظهر طلب الإذن: إعدادات الجهاز ← التطبيقات ← المصباح إعلانات ← الإشعارات ← سماح.</div>' : ''}`;
      const b1 = $('#pon'), b2 = $('#ptest');
      if (b1) b1.onclick = () => native({ type: 'notif' });
      if (b2) b2.onclick = async () => { await dispatch('push_test'); toast('يصلك خلال دقيقتين إلى خمس دقائق'); };
    };
    native({ type: 'notif_state' });
    return;
  }
  const [st, pj] = await Promise.all([pushState(), getJSON('push.json', {}).catch(() => ({}))]);
  if (!pj.public_key && !sessionStorage.getItem('misbah_pset')) { sessionStorage.setItem('misbah_pset', 1); dispatch('push_setup').catch(() => {}); }   // first time: make the keys in the background
  const msg = { on: '<span class="chip ok">مفعّلة على هذا الجهاز</span>', off: '<span class="chip warn">غير مفعّلة على هذا الجهاز</span>', denied: '<span class="chip bad">مرفوضة من إعدادات الجهاز</span>', unsupported: '<span class="chip bad">المتصفح لا يدعمها</span>' }[st];
  box.innerHTML = `<div class="row"><b class="grow">إشعارات التطبيق</b>${msg}</div>
    ${isIOS() && !standalone() ? '<div class="mut">على آيفون: أضف التطبيق إلى الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية) وافتحه منها، ثم فعّل الإشعارات.</div>' : ''}
    ${st === 'denied' ? '<div class="mut">افتح إعدادات الجهاز ← الإشعارات ← المتصفح أو التطبيق، واسمح بها.</div>' : ''}
    ${st === 'off' ? '<button class="btn" id="pon">تفعيل الإشعارات على هذا الجهاز</button>' : ''}
    ${st === 'on' ? '<div class="btns"><button class="btn sec" id="ptest">إرسال إشعار تجريبي</button><button class="btn sec" id="poff">إيقافها على هذا الجهاز</button></div>' : ''}
    ${!pj.public_key ? '<div class="mut small">يتطلب تجهيز مفاتيح الإشعارات أول مرة قرابة دقيقتين.</div>' : ''}`;
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('pon', async () => {
    const perm = await Notification.requestPermission();             // ask right away, while you tapped
    if (perm !== 'granted') return pushCard();
    const j = await getJSON('push.json', {});
    if (!j.public_key) return toast('جارٍ تجهيز مفاتيح الإشعارات، يرجى المحاولة بعد دقيقتين', 1);
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (sub && sub.options && sub.options.applicationServerKey) {
        const cur = btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        if (cur !== j.public_key) { await sub.unsubscribe(); sub = null; }
      }
      sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(j.public_key) });
      const name = isIOS() ? 'آيفون' : /android/i.test(navigator.userAgent) ? 'أندرويد' : 'كمبيوتر';
      await updJSON('push.json', x => { x.subs = (x.subs || []).filter(v => v.id !== devId() && v.sub.endpoint !== sub.endpoint); x.subs.push({ id: devId(), name, at: new Date().toISOString(), sub: sub.toJSON() }); });
      localStorage.setItem('misbah_push', sub.endpoint); toast('تم تفعيل الإشعارات ✓'); pushCard();
    } catch (e) { toast('تعذّر التفعيل: ' + e.message, 1); }
  });
  on('ptest', async () => { await dispatch('push_test'); toast('يصلك خلال دقيقة إلى دقيقتين'); });
  on('poff', async () => {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await updJSON('push.json', x => { x.subs = (x.subs || []).filter(v => v.sub.endpoint !== sub.endpoint); }); await sub.unsubscribe(); }
    localStorage.removeItem('misbah_push'); toast('أُوقفت الإشعارات على هذا الجهاز'); pushCard();
  });
}

// ------------------------------------------------------------------ router
const REDIRECT = () => location.origin + location.pathname;
async function finishConnect() {   // back from Salla / Snapchat with a one-time code
  const q = new URLSearchParams(location.search), code = q.get('code'), prov = (q.get('state') || '').startsWith('snap') ? 'snap' : 'salla';   // Salla's own install link comes back without our state
  if (!code && q.get('error')) {   // the store refused: show why instead of silently going home
    history.replaceState(null, '', REDIRECT() + '#settings');
    return sheet(`<b style="font-size:17px">لم يكتمل الربط</b><div class="mut" dir="auto">${esc(q.get('error_description') || q.get('error'))}</div><div class="btns"><button class="btn" data-v="yes">حسناً</button></div>`);
  }
  if (!code) return;
  history.replaceState(null, '', REDIRECT() + '#settings');
  try { await dispatch('oauth', prov, JSON.stringify({ code, redirect: REDIRECT() })); toast('جارٍ إكمال الربط، وسيصلك إشعار خلال دقيقتين'); }
  catch (e) { toast(e.message, 1); }
}
async function route() {
  const q0 = new URLSearchParams(location.search);
  if (!cfg.token && q0.get('code') && /Android/i.test(navigator.userAgent)) {   // the sign-in finished in the phone's browser instead of the app: hand the code to the app
    const st = (q0.get('state') || '').startsWith('snap') ? 'snap' : 'salla', link = `misbah://app/connect/${st}/${encodeURIComponent(q0.get('code'))}`;
    return paint(hero('المصباح إعلانات', '') + `<div class="card"><b>بقيت خطوة واحدة</b><div class="mut">تمت الموافقة على الربط. اضغط الزر ليفتح تطبيق المصباح إعلانات ويكمل الربط.</div><a class="btn" href="${esc(link)}">إكمال الربط في التطبيق</a><div class="mut small">إذا لم يفتح التطبيق، تأكد أنك ثبّت آخر نسخة منه.</div></div>`, 'setup');
  }
  if (!cfg.token) return setupPage();
  sendCfg();
  if (/[?&](code|error)=/.test(location.search)) await finishConnect();
  const [page, id, extra] = (location.hash || '#home').slice(1).split('/');
  if (page === 'connect' && id && extra) {   // code handed over from the browser
    history.replaceState(null, '', REDIRECT() + '#settings');
    try { await dispatch('oauth', id, JSON.stringify({ code: decodeURIComponent(extra), redirect: REDIRECT() })); toast('جارٍ إكمال الربط، وسيصلك إشعار خلال دقيقتين'); } catch (e) { toast(e.message, 1); }
    return settingsPage();
  }
  try {
    if (page === 'ad' && id) return await adPage(id);
    if (page === 'products') return await productsPage(id);
    return await ({ home: homePage, ads: adsPage, products: productsPage, settings: settingsPage, setup: setupPage }[page] || homePage)();
  } catch (e) {
    paint(hero('المصباح إعلانات', '') + `<div class="card"><b>تعذّرت قراءة البيانات</b><div class="mut">${esc(e.message)}</div><button class="btn" onclick="route()">إعادة المحاولة</button></div>`, page);
  }
}
window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', route);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

async function productDetails(p, list, saved, custom, framed=false) {
  const path = 'art/'+p.id+'.json';
  const featurePath='features/'+p.id+'.json';
  if (location.hash !== '#products/'+p.id) return;
  const sources = photos(p);
  const existing=(saved.frames || []).map(f=>({src:f.src || f.image,image:f.image,cut:f.cut}));
  let automatic=saved.automatic ?? !existing.length;
  const selected=automatic ? [] : [...existing];
  const excluded=new Set(saved.excluded || []), originals=new Set(saved.originals || []);
  const items=existing.map(f=>({src:f.src,saved:f,original:f.cut===false ? f.image : null}));
  for(const src of [...sources,...excluded]) if(!items.some(i=>i.src===src)) items.push({src});
  let current=items.find(x=>!excluded.has(x.src)) || items[0], dirty=false, working=false, saving=false;
  const back = '<a href="#products">‹ كل المنتجات</a>';
  paint(`<div class="row detailTop">${back}<span class="chip ${stock(p)?'ok':'bad'}">${stock(p)?p.unlimited?'متوفر':'المخزون · '+num(p.quantity):'غير متوفر'}</span></div>
   <div id="jobs"></div>
   <section class="card">
    <div class="row"><b class="grow" id="previewLabel">معاينة الصورة</b><button class="linkBtn" id="compare">مقارنة بالأصل</button></div>
    <div class="stage studioPreview" data-bg="green"><span id="imageState" role="status"></span><img hidden id="preview" referrerpolicy="no-referrer" alt="معاينة صورة الإعلان"></div>
    <div class="backdrops" role="group" aria-label="خلفية المعاينة">
      <span class="mut grow">خلفية المعاينة فقط</span>
      <button data-backdrop="green" aria-label="كروما خضراء"></button>
      <button data-backdrop="blue" aria-label="كروما زرقاء"></button>
      <button data-backdrop="grid" aria-label="شفافية"></button>
    </div>
    <div class="rail" id="thumbs"></div>
    <div class="photoRules">
      <label style="${framed?'display:none':''}"><input id="keepImage" type="checkbox">استخدام بدون قص</label>
      ${framed?'<b>الإطار دون قص مفعّل من الإعدادات</b>':''}
      <label><input id="excludeImage" type="checkbox">استبعاد الصورة</label>
    </div>
    <label class="switch">توزيع الصور تلقائيًا<input id="autoImages" type="checkbox"></label>
    <div class="mut" id="distribution"></div>
    <div id="cropHint" class="mut" aria-live="polite"></div>
    <div class="row extraActions"><button id="retryPhoto" class="linkBtn" hidden>إعادة المحاولة</button>
      <button class="linkBtn" id="framePhoto">إطار أزرق</button>
      <button class="linkBtn" id="smart">تجربة قص ذكي</button>
      <label class="linkBtn">＋ رفع صورة<input hidden type="file" accept="image/*" id="upload"></label></div>
    <div class="btns" id="manualPhotos"><button class="btn" id="primary">اجعلها الرئيسية</button><button class="btn sec" id="secondary">إضافة ثانوية</button></div>
    <div id="chosenPhotos" class="rail"></div>
    <button class="btn" id="saveArt">حفظ صور الإعلان</button>
    <div class="mut small" id="artNotice">الصور المحفوظة تظهر في المستودع العام.</div>
    <button class="linkBtn" id="restore">استعادة صور سلة والقص التلقائي</button>
   </section>
   <section class="card">
    <div class="row"><b class="grow">${esc(p.name)}</b><strong>${priceTag(p)}</strong></div>
    <div class="mut">${esc([p.brand,p.sku].filter(Boolean).join(' · '))}</div>
    <button class="btn sec" id="refreshOne">↻ تحديث هذا المنتج من سلة</button>
    <details><summary>تفاصيل المنتج والمواصفات · ${num(sallaDetails(p))}</summary><p style="white-space:pre-line">${esc(p.description || p.subtitle || 'لا يوجد وصف')}</p>
    ${(p.specs||[]).map(x=>`<p>${esc(x.label)} ${esc(x.value)}</p>`).join('')}
    ${/^https:\/\//.test(p.url)?`<a href="${esc(p.url)}" target="_blank" rel="noopener">فتح في المتجر ↗</a>`:''}</details>
   </section>
   <section class="card"><b>ميزات المنتج للإعلان</b>
    <label class="mut" for="featureText">الصق الميزات كنص أو اكتبها في الخانات. النص يساعد في كتابة الإعلان، والخانات تحدّد ما يظهر على الشاشة.</label>
    <textarea id="featureText" rows="4" maxlength="4000" placeholder="البطارية: ٥٠٠٠ ملّي أمبير&#10;التخزين: ١٢٨ جيجابايت&#10;شحن سريع"></textarea>
    <button class="btn sec" id="splitFeatures">توزيع النص على الخانات</button>
    <div class="mut">حتى ٤ ميزات قصيرة، كل ميزة في سطر. يمكنك حفظ النص الطويل مباشرة.</div>
    <div id="featureRows"></div>
    <div class="btns"><button class="btn sec" id="addFeature">＋ ميزة</button><button class="btn" id="saveFeatures">حفظ الميزات</button></div>
   </section>
   <button class="btn" id="single">${list.ids.includes(p.id)?'✓ في قائمة الإعلانات':'إضافة لقائمة الإعلانات'}</button>
   <button class="btn sec" id="instant">إنشاء إعلان الآن</button>`, 'products');
  const preview = $('#preview');
  let featuresDirty=false;
  const readFeatures=featureEditor(custom.specs || [],custom.text);
  $('#featureRows').oninput=()=>{featuresDirty=true;$('.stage').dataset.edited='1';};
  async function saveFeatures() {
    await putJSON(featurePath,{specs:readFeatures(),text:$('#featureText').value.trim()});
    featuresDirty=false;toast('تم حفظ ميزات المنتج');
  }
  action('#saveFeatures',saveFeatures);
  const imageState=$('#imageState'), hint=$('#cropHint');
  function background(value) {
    preview.parentElement.dataset.bg=value;
    $$('[data-backdrop]').forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.backdrop===value)));
  }
  background(localStorage.getItem('preview-bg') || 'green');
  $$('[data-backdrop]').forEach(b=>b.onclick=()=>{
    background(b.dataset.backdrop);
    localStorage.setItem('preview-bg',b.dataset.backdrop);
  });
  let sequence=0, shown=null, mode='auto';
  $('#refreshOne').onclick=()=>refreshStore('product-'+p.id);
  watchJobs();
  function draw() {
    if (!preview.isConnected) return;
    $('.stage').dataset.edited=dirty || featuresDirty ? '1':'';
    if($('#thumbs').childElementCount!==items.length) {
      $('#thumbs').innerHTML=items.map((x,i)=>`<button data-img="${i}"><img referrerpolicy="no-referrer" src="${esc(x.src)}" alt="صورة ${num(i+1)}"></button>`).join('');
      $$('[data-img]').forEach(b=>{
        b.onclick=()=>selectPhoto(items[b.dataset.img]);
        $('img',b).onerror=()=>{b.textContent='صورة '+num(+b.dataset.img+1);};
      });
    }
    $$('[data-img]').forEach(b=>{
      const x=items[b.dataset.img];
      b.classList.toggle('active',x===current);
      b.classList.toggle('excluded',excluded.has(x.src));
      b.dataset.badge=excluded.has(x.src)?'مستبعدة':originals.has(x.src)?'بدون قص':'';
      b.disabled=saving;
    });
    const omitted=excluded.has(current?.src), keep=originals.has(current?.src);
    const count=items.filter(x=>!excluded.has(x.src)).length;
    $('#autoImages').checked=automatic;
    $('#autoImages').disabled=saving;
    $('#excludeImage').checked=omitted;
    $('#excludeImage').disabled=!current || saving;
    $('#keepImage').checked=keep;
    $('#keepImage').disabled=!current || omitted || saving;
    $('#distribution').textContent=automatic
      ? 'متاحة للتوزيع: '+num(count)+' · يختار المحرك حتى ٤ صور حسب القالب. لإدارة الرئيسية والثانويات أوقف التوزيع التلقائي.'
      : 'اختيار يدوي · حدّد صورة رئيسية وحتى ٣ صور ثانوية.';
    $('#manualPhotos').hidden=automatic;
    $('#chosenPhotos').hidden=automatic;
    $('#chosenPhotos').innerHTML=selected.map((x,i)=>`<button data-remove="${i}" aria-label="حذف الصورة ${num(i+1)}"><img src="${esc(x.image)}" alt="">${i?'ثانوية '+num(i):'الرئيسية'} ×</button>`).join('');
    $$('[data-remove]').forEach(b=>b.onclick=()=>{if(saving)return;selected.splice(+b.dataset.remove,1);dirty=true;draw();});
    const idx=selected.findIndex(x=>x.src===current?.src);
    $('#primary').disabled=saving || omitted || !shown || (selected.length>=4 && idx<0);
    $('#secondary').disabled=saving || omitted || !shown || idx===0 || !selected.length || (idx<0 && selected.length>=4);
    $('#secondary').textContent=idx>0?'تحديث الثانوية':'إضافة ثانوية';
    $('#saveArt').disabled=saving || !dirty || working || (automatic?!count:!selected.length);
    $('#single').disabled=saving || list.ids.includes(p.id);
    $('#instant').disabled=saving;
    $('#upload').disabled=saving;
    if(!saving) $('#saveArt').textContent='حفظ خيارات الصور';
    $('#saveArt').hidden=!selected.length && !dirty;
    $('#artNotice').hidden=!dirty;
    $('#restore').hidden=!saved.frames?.length && !dirty;
    $('#restore').disabled=saving;
    if (list.ids.includes(p.id)) $('#single').textContent='✓ في قائمة الإعلانات';
    $('#compare').hidden=saving || omitted || keep || !current || current.transparent || !shown;
    $('#compare').textContent=mode==='original'?'عرض نتيجة القص':'مقارنة بالأصل';
    $('#smart').hidden=framed || saving || omitted || keep || !current || current.transparent || working || !shown;
    $('#framePhoto').hidden=$('#smart').hidden || mode==='framed' || (mode==='saved' && current?.saved?.cut==='frame');
    $('#smart').textContent=mode==='smart'?'تجربة قص سريع':'قص ذكي ✦';
    $('#previewLabel').textContent=!current?'لا توجد صورة':working?'تجهيز المعاينة…':!shown?'الأصل فقط':current.transparent?'شفافة من سلة' :
      mode==='framed' || (mode==='saved' && current.saved.cut==='frame')?'الصورة بإطار أزرق':mode==='original'?'الصورة الأصلية':mode==='saved'?'الصورة المعتمدة':mode==='smart'?'نتيجة القص الذكي':'نتيجة القص السريع';
    if(current?.transparent && !/^https:/.test(current.src)) $('#previewLabel').textContent='صورة شفافة';
    if(framed && shown && !omitted) $('#previewLabel').textContent=mode==='original'?'الصورة الأصلية':'إطار دون قص';
    else if(omitted || keep) $('#previewLabel').textContent=omitted?'مستبعدة من الإعلان':'الأصل بدون قص';
  }

  async function selectPhoto(x, requested) {
    const seq=++sequence;
    current=x;
    const omit=excluded.has(x?.src),keep=originals.has(x?.src);
    mode=framed && !omit ? (requested==='original'?'original':x?.saved?.cut==='frame' && x.saved.image===x.src?'saved':'framed') :
      omit || keep?'original':requested || (x?.saved?'saved':'smart');
    shown=null;
    working=!!x;
    preview.hidden=true;
    imageState.hidden=false;
    imageState.textContent=x?'جارٍ تجهيز الصورة…':'ارفع صورة للمنتج من جهازك';
    hint.textContent='';
    $('#retryPhoto').hidden=true;
    draw();
    if (!x) return;
    try {
      if(mode!=='saved') {
        const active=()=>seq===sequence && preview.isConnected;
        const result=await preparePhoto(x,mode,active,(msg,loadingModel)=>{
          if(!active()) return;
          imageState.textContent=msg;
          if(loadingModel && !localStorage.getItem('misbah-ai-used')) hint.textContent='أول استخدام يحمّل نموذج القص على جهازك (حوالي ١٥ م.ب).';
        });
        if(!active()) return;
        mode=result;
      }
      if(seq!==sequence || !preview.isConnected) return;
      const image=mode==='saved'?x.saved.image:mode==='framed'?x.framed:x.transparent?x.original:x[mode];
      const cut=mode==='saved'?x.saved.cut:mode==='framed'?'frame':x.transparent || mode==='original'?false:image===x.smart?'ai':true;
      preview.src=image;
      await preview.decode();
      if(seq!==sequence || !preview.isConnected) return;
      shown={src:x.src,image,cut};
      if(!framed && automatic && mode==='framed' && !x.saved) x.saved={...shown};
      imageState.hidden=true;
      preview.hidden=false;
      hint.textContent=omit?'لن تظهر هذه الصورة في الإعلان.':framed?'تُعرض الصورة كاملة بخلفيتها. لتفعيل القص أوقف الإطار من الإعدادات.':keep?'ستُستخدم الصورة كاملة بخلفيتها.':x.transparent?'الخلفية شفافة من البداية، ما تحتاج قص.':mode==='framed'?'حافظنا على الصورة كاملة داخل إطار. يمكنك مقارنتها بالأصل أو تجربة القص الذكي.':mode==='original'?'هذه الصورة قبل القص.':mode==='saved'?'هذه النسخة المحفوظة للإعلان.':'اختر دور الصورة ثم احفظها لاستخدامها في الإعلان.';
    } catch(err) {
      if(seq!==sequence || !preview.isConnected) return;
      imageState.hidden=true;
      preview.src=x.original || x.src;
      preview.hidden=false;
      preview.alt='تعذّر تحميل الصورة';
      if(x.original) shown={src:x.src,image:x.original,cut:false};
      mode='original';
      $('#retryPhoto').hidden=false;
      hint.textContent=x.original?'لم يكتمل القص. المعروض هو الأصل، ويمكنك اختياره كما هو.':'تعذّر فتح هذه الصورة للقص. أعد المحاولة أو اختر صورة أخرى.';
    } finally {
      if(seq===sequence){working=false;draw();}
    }
  }
  function action(id,fn) {
    $(id).onclick=async e=>{
      const b=e.currentTarget;
      b.disabled=true;
      try {await fn();} catch(err){toast(err.message || 'تعذّر إكمال العملية',1);}
      finally {b.disabled=false;if(b.isConnected) draw();}
    };
  }
  $('#retryPhoto').onclick=()=>selectPhoto(current,'smart');
  $('#compare').onclick=()=>{
    if(mode==='original') return selectPhoto(current,current.previous || 'smart');
    current.previous=mode;
    selectPhoto(current,'original');
  };
  $('#smart').onclick=()=>changeTreatment(mode==='smart'?'auto':'smart');
  $('#framePhoto').onclick=()=>changeTreatment('framed');
  async function changeTreatment(treatment){
    const x=current;
    await selectPhoto(x,treatment);
    if(automatic && current===x && shown && shown.cut) {
      x.saved={...shown};
      dirty=true;draw();
    }
  };
  function choose(primary) {
    if(!shown) return;
    const idx=selected.findIndex(x=>x.src===shown.src);
    if(idx>=0) selected.splice(idx,1);
    selected.splice(primary?0:idx<0?selected.length:idx,0,{...shown});
    dirty=true;
    hint.textContent='تم الاختيار. اضغط «حفظ خيارات الصور» لتثبيت النتيجة.';
    draw();
  }
  $('#autoImages').onchange=e=>{
    automatic=e.target.checked;
    dirty=true;draw();
  };
  $('#excludeImage').onchange=e=>{
    if(!current) return;
    if(e.target.checked) {
      if(items.filter(x=>!excluded.has(x.src)).length<=1){
        e.target.checked=false;return toast('اترك صورة واحدة على الأقل للإعلان',1);
      }
      excluded.add(current.src);
      const idx=selected.findIndex(f=>f.src===current.src);
      if(idx>=0) selected.splice(idx,1);
    } else excluded.delete(current.src);
    automatic=true;dirty=true;
    selectPhoto(current);
  };
  $('#keepImage').onchange=async e=>{
    const x=current;
    if(!x) return;
    if(e.target.checked) originals.add(x.src); else originals.delete(x.src);
    const idx=selected.findIndex(f=>f.src===x.src);
    if(idx<0) automatic=true;
    x.saved=null;dirty=true;
    await selectPhoto(x);
    if(current===x && shown && idx>=0 && selected[idx]?.src===x.src) selected[idx]={...shown};
  };
  $('#primary').onclick=()=>choose(true);
  $('#secondary').onclick=()=>choose(false);
  $('#upload').onchange=async e=>{
    const file=e.target.files[0];
    if(!file) return;
    const url=URL.createObjectURL(file);
    try {
      const canvas=await sourceCanvas(url);
      const src=canvas.toDataURL('image/webp',.97);
      const x={src,original:src,transparent:transparentBackground(canvas)};
      items.push(x);
      dirty=true;
      await selectPhoto(x);
    } catch {toast('تعذّرت قراءة الصورة',1);}
    finally {URL.revokeObjectURL(url);e.target.value='';}
  };
  async function save() {
    if(saving || working) throw Error('انتظر اكتمال المعاينة');
    const chosen=automatic?items.filter(x=>!excluded.has(x.src)):selected.map(f=>items.find(x=>x.src===f.src));
    if(!chosen.length) throw Error('اختر صورة رئيسية أو فعّل التوزيع التلقائي');
    saving=true;draw();
    try {
      const frames=[];
      for(const [index,x] of chosen.entries()){
        if(excluded.has(x.src)) throw Error('أزل الصورة المستبعدة من الاختيار');
        $('#saveArt').textContent='تجهيز الصورة '+num(index+1)+' من '+num(chosen.length);
        const keep=framed || originals.has(x.src);
        // Retain existing edits so turning the global frame off restores them.
        let frame=framed || automatic ? x.saved : selected[index];
        if(!frame || (!framed && keep)){
          const type=await preparePhoto(x,keep?'original':'smart',()=>preview.isConnected,()=>{});
          const image=keep||x.transparent?x.original:x[type];
          if(!image) throw Error('تعذّر تجهيز الصورة '+num(index+1)+'، استبعدها أو أعد المحاولة');
          frame={image,cut:keep||x.transparent?false:type==='framed'?'frame':type==='smart'?'ai':true};
        }
        frames.push({image:frame.image,src:x.src===frame.image?null:x.src,cut:frame.cut});
      }
      const prefs={frames,automatic,excluded:[...excluded],originals:[...originals]};
      await putJSON(path,prefs);
      Object.assign(saved,prefs);
      for(const x of items) x.saved=frames.find(f=>(f.src || f.image)===x.src);
      dirty=false;
      toast('تم حفظ خيارات الصور');
    } finally {saving=false;if(preview.isConnected) draw();}
  }
  action('#saveArt',save);
  action('#restore',async()=>{if(await ask('إزالة الاختيارات المحفوظة لهذا المنتج والعودة لصور سلة؟','استعادة')) {await putJSON(path,{frames:[]}); await productsPage(p.id);}});
  action('#single',async()=>{if(featuresDirty) await saveFeatures(); if(dirty) await save(); await queueProducts([p.id]); list.ids.push(p.id);});
  action('#instant',async()=>{const palette=await pickPalette();if(!palette)return;if(featuresDirty) await saveFeatures(); if(dirty) await save(); await dispatch('make_product',p.id,'collection='+palette);toast('بدأ التحقق من المخزون وتجهيز الإعلان');});
  selectPhoto(current);
}
