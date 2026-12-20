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
const STATUS = { new: ['جديد', ''], making: ['يتجهّز', 'warn'], ready: ['بانتظار موافقتك', 'warn'], approved: ['موافق عليه', 'ok'],
  publishing: ['ينشر الحين', 'warn'], published: ['منشور', 'ok'], failed: ['فشل', 'bad'], skipped: ['فات موعده', 'bad'] };
const ACTION_AR = { push_setup: 'تجهيز الإشعارات', push_test: 'إشعار تجربة', oauth: 'إكمال الربط', sync: 'تحديث المنتجات من سلة', add_url: 'إعلان من رابط', make: 'صنع الإعلان', redo: 'إعادة الإعلان', make_product: 'صنع إعلان لمنتج',
  prepare: 'تجهيز إعلان الموعد', publish: 'النشر على سناب', remind: 'تذكير', expire: 'موعد فائت', tick: 'فحص المواعيد', check: 'فحص المواعيد' };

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
    $$('[data-v]', d).forEach(b => b.onclick = () => { const f = $('textarea,input', d); d.remove(); res({ v: b.dataset.v, text: f ? f.value : '' }); });
  });
}
const ask = (msg, ok = 'أكمل', danger) => sheet(`<b style="font-size:17px">${esc(msg)}</b><div class="btns"><button class="btn sec" data-v="no">إلغاء</button><button class="btn ${danger ? 'bad' : ''}" data-v="yes">${esc(ok)}</button></div>`).then(r => r && r.v === 'yes');

// ------------------------------------------------------------------ GitHub
const repoPath = () => `/repos/${cfg.owner}/${cfg.repo}`;
async function gh(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) }, cache: 'no-store' });
  if (r.status === 404) return null;
  if (r.status === 401) throw new Error('مفتاح GitHub غلط أو منتهي');
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 150)}`);
  return r.status === 204 ? {} : r.json();
}
const SHA = {};
async function getJSON(path, dflt = null) {
  const r = await gh(`${repoPath()}/contents/data/${path}?ref=main&t=${Date.now()}`);
  if (!r) return dflt;
  SHA[path] = r.sha;
  if (!r.content && r.download_url) { const raw = await gh(`${repoPath()}/contents/data/${path}?ref=main`, { headers: { Accept: 'application/vnd.github.raw' } }); return raw; }
  return JSON.parse(b64dec(r.content));
}
async function putJSON(path, obj, msg) {
  const body = { message: msg || 'app: ' + path, content: b64enc(JSON.stringify(obj, null, 1)), branch: 'main' };
  if (SHA[path]) body.sha = SHA[path];
  try {
    const r = await gh(`${repoPath()}/contents/data/${path}`, { method: 'PUT', body: JSON.stringify(body) });
    SHA[path] = r.content.sha; return r;
  } catch (e) {
    if (/409|422/.test(e.message)) { await getJSON(path); body.sha = SHA[path]; const r = await gh(`${repoPath()}/contents/data/${path}`, { method: 'PUT', body: JSON.stringify(body) }); SHA[path] = r.content.sha; return r; }
    throw e;
  }
}
async function updJSON(path, fn, dflt = {}) { const cur = await getJSON(path, dflt); const nw = fn(cur) || cur; await putJSON(path, nw); return nw; }
async function dispatch(action, id = '', arg = '') {
  await gh(`${repoPath()}/actions/workflows/${WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { action, id: String(id), arg: String(arg) } }) });
  localStorage.setItem('misbah_kick', Date.now()); setTimeout(watchJobs, 4000); checkSoon();
}
const VID = {};
async function videoURL(aid) {
  if (VID[aid]) return VID[aid];
  const r = await fetch(`${API}${repoPath()}/contents/${aid}/ad.mp4?ref=media`, { headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github.raw' } });
  if (!r.ok) return null;
  return (VID[aid] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })));
}

// ------------------------------------------------------------------ data shortcuts
let S = null;   // settings
async function settings(fresh) { if (!S || fresh) S = await getJSON('settings.json', {}); return S; }
async function ads(limit = 25) {
  const dir = await gh(`${repoPath()}/contents/data/ads?ref=main&t=${Date.now()}`) || [];
  const ids = dir.filter(x => x.type === 'dir').map(x => x.name).sort().reverse().slice(0, limit);
  const ms = await Promise.all(ids.map(id => getJSON(`ads/${id}/meta.json`, null)));
  return ms.filter(m => m && !m.deleted);
}
function tzNow(tz) { const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date()); const g = t => p.find(x => x.type === t).value; return { date: `${g('year')}-${g('month')}-${g('day')}`, hm: `${g('hour')}:${g('minute')}`, wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(g('weekday')) }; }
function nextSlots(s, n = 3) {
  const tz = s.timezone || 'Asia/Riyadh', now = tzNow(tz), out = [];
  const times = [...new Set(s.publish_times || ['18:00'])].sort(), days = s.days || [0, 1, 2, 3, 4, 5, 6];
  for (let k = 0; k < 8 && out.length < n; k++) {
    const d = new Date(now.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k);
    const wd = (now.wd + k) % 7; if (!days.includes(wd)) continue;
    const ds = d.toISOString().slice(0, 10);
    for (const t of times) if (k > 0 || t > now.hm) out.push({ key: `${ds} ${t}`, day: k === 0 ? 'اليوم' : k === 1 ? 'بكرة' : DAYS[wd], time: t });
  }
  return out.slice(0, n);
}
const fmtTime = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };

// ------------------------------------------------------------------ running jobs
let jobT = null;
async function watchJobs() {
  clearTimeout(jobT);
  const box = $('#jobs'); if (!box || !cfg.token) return;
  try {
    const r = await gh(`${repoPath()}/actions/workflows/${WF}/runs?per_page=6`);
    const live = (r.workflow_runs || []).filter(x => x.status !== 'completed' && !/^tick/.test(x.display_title));
    const lastFail = (r.workflow_runs || []).find(x => x.status === 'completed' && !/^tick/.test(x.display_title));
    box.innerHTML = live.map(x => `<div class="busy"><div class="spin"></div><div class="grow"><b>${esc(ACTION_AR[x.display_title.split(' ')[0]] || x.display_title)}</b><div class="mut small">يشتغل على GitHub… عادة ٢ إلى ٤ دقايق</div></div></div>`).join('') +
      (!live.length && lastFail && lastFail.conclusion === 'failure' && Date.now() - new Date(lastFail.updated_at) < 3 * 3600e3 ?
        `<div class="busy" style="border-color:var(--bad)"><b style="color:var(--bad)">!</b><div class="grow"><b>آخر عملية فشلت: ${esc(ACTION_AR[lastFail.display_title.split(' ')[0]] || lastFail.display_title)}</b><div class="mut small">السبب يوصلك في الإشعار، أو شوف Actions في GitHub</div></div></div>` : '');
    if (live.length || Date.now() - (+localStorage.getItem('misbah_kick') || 0) < 60e3) jobT = setTimeout(async () => { await watchJobs(); if (!$('#jobs .spin')) route(); }, 8000);
  } catch (e) { /* offline: ignore */ }
}

// ------------------------------------------------------------------ pages
function paint(html, tab) {
  $('#main').innerHTML = html; document.body.classList.toggle('nonav', tab === 'setup');
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.t === tab)); window.scrollTo(0, 0);
}
const hero = (title, sub) => `<div class="hero"><div class="brand"><img src="icon-192.png" alt=""><div><h1${String(title).length > 24 ? ' style="font-size:19px"' : ''}>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div></div></div>`;

function setupPage() {
  paint(hero('المصباح إعلانات', 'إعلانات منتجاتك على سناب، تلقائي') + `
  <div class="card"><b>ربط التطبيق بمستودعك</b>
   <label class="f">اسم حسابك في GitHub<input type="text" id="o" value="${esc(cfg.owner || '')}" autocapitalize="off" dir="ltr"></label>
   <label class="f">اسم المستودع<input type="text" id="r" value="${esc(cfg.repo || 'almisbah-ads')}" autocapitalize="off" dir="ltr"></label>
   <label class="f">المفتاح (Fine-grained token)<input type="password" id="k" value="" dir="ltr" placeholder="github_pat_…"><span class="mut small">ينحفظ في جوالك بس. طريقة إنشائه في دليل التركيب.</span></label>
   <button class="btn" id="go">ادخل</button></div>`, 'setup');
  $('#go').onclick = async () => {
    cfg = { owner: $('#o').value.trim(), repo: $('#r').value.trim(), token: $('#k').value.trim() };
    if (!cfg.owner || !cfg.repo || !cfg.token) return toast('اكتب الثلاث خانات', 1);
    try { const r = await gh(repoPath()); if (!r) throw new Error('ما لقيت المستودع'); localStorage.setItem('misbah_cfg', JSON.stringify(cfg)); location.hash = '#home'; route(); }
    catch (e) { toast(e.message, 1); }
  };
}

async function homePage() {
  paint(hero('المصباح إعلانات', 'يجهّز ويحمّل…'), 'home');
  const [s, st, q] = await Promise.all([settings(true), getJSON('state.json', { slots: {} }), getJSON('queue.json', { items: [] })]);
  const slots = nextSlots(s, 3);
  const metas = await Promise.all(slots.map(x => { const a = (st.slots || {})[x.key]; return a && !['none', 'missed'].includes(a) ? getJSON(`ads/${a}/meta.json`) : null; }));
  const pub = Object.keys(st.history || {}).length;
  const modeTxt = s.mode === 'auto' ? 'ينشر تلقائي' : 'ينشر بعد موافقتك';
  let html = hero('المصباح إعلانات', `${s.paused ? '⏸ متوقف مؤقتاً' : modeTxt} · ${esc({ spotlight: 'سبوتلايت', story: 'القصة', both: 'سبوتلايت + القصة' }[s.snap_post] || '')}`) + '<div id="jobs"></div>';
  slots.forEach((x, i) => {
    const m = metas[i];
    html += `<div class="card"><div class="row"><div class="grow"><div class="mut small">${x.day}</div><b style="font-size:20px">${fmtTime(x.time)}</b></div>${m ? chip(m.status) : '<span class="chip">لسا ما تجهّز</span>'}</div>`;
    if (m) html += `<a class="row" href="#ad/${m.id}"><div class="thumb" style="display:flex;align-items:center;justify-content:center;color:#fff">▶</div><div class="grow"><div class="ttl">${esc(m.product.name)}</div><div class="mut small">${m.product.price ? num(m.product.price) + ' ر.س' : ''}</div></div></a>` +
      (m.status === 'ready' ? `<div class="btns"><a class="btn sec" href="#ad/${m.id}">شوف الإعلان</a><button class="btn ok" data-ok="${m.id}">موافق</button></div>` : '');
    else if (i === 0) html += `<div class="mut">يبدأ يجهّزه قبل الموعد بـ ${num(s.prep_hours || 3)} ساعات، أو جهّزه الحين.</div><button class="btn" data-prep="${x.key}">جهّز إعلان هذا الموعد الحين</button>`;
    html += '</div>';
  });
  if (!slots.length) html += '<div class="card"><b>ما فيه مواعيد نشر</b><a class="btn" href="#settings">حدّد المواعيد</a></div>';
  html += `<div class="card"><div class="row"><div class="grow"><b>${num(pub)}</b> <span class="mut">منتج انعلن عنه</span></div><div><b>${num((q.items || []).length)}</b> <span class="mut">في القائمة</span></div></div>
    ${(s.categories || []).length ? '' : '<div class="mut">ما اخترت تصنيفات للإعلان. </div><a class="btn sec" href="#products">اختر التصنيفات</a>'}</div>`;
  if (!NATIVE() && pushOK() && localStorage.getItem('misbah_push') === null) html += `<a class="card" href="#settings" style="flex-direction:row;align-items:center"><b class="grow">🔔 فعّل الإشعارات عشان يوصلك كل إعلان جاهز</b><span class="chip">فعّل</span></a>`;
  paint(html, 'home'); watchJobs();
  $$('[data-prep]').forEach(b => b.onclick = async () => { b.disabled = true; try { await dispatch('prepare', b.dataset.prep); toast('بدأ يجهّز الإعلان. يجيك إشعار أول ما يخلص'); } catch (e) { toast(e.message, 1); b.disabled = false; } });
  $$('[data-ok]').forEach(b => b.onclick = () => approve(b.dataset.ok, true));
}

async function approve(aid, on) {
  try {
    await updJSON(`ads/${aid}/meta.json`, m => { m.approved = on; if (['ready', 'approved'].includes(m.status)) m.status = on ? 'approved' : 'ready'; });
    toast(on ? 'تمت الموافقة. ينشر في موعده' : 'انشالت الموافقة'); route();
  } catch (e) { toast(e.message, 1); }
}

async function adsPage() {
  paint(hero('الإعلانات', 'كل اللي تجهّز وانتشر'), 'ads');
  const list = await ads(30);
  paint(hero('الإعلانات', `${num(list.length)} إعلان`) + '<div id="jobs"></div>' + (list.length ? `<div class="card list">${list.map(m => `
    <a class="item" href="#ad/${m.id}"><div class="thumb" style="display:flex;align-items:center;justify-content:center;color:#fff">▶</div>
    <div class="grow"><div class="ttl">${esc(m.product.name)}</div><div class="mut small">${m.slot ? 'موعده ' + esc(m.slot) : esc((m.created || '').slice(0, 10))}</div></div>${chip(m.status)}</a>`).join('')}</div>`
    : '<div class="empty">ما فيه إعلانات للحين.<br>اختر التصنيفات من «المنتجات» أو الصق رابط منتج.</div>'), 'ads');
  watchJobs();
}

async function adPage(aid) {
  paint(hero('الإعلان', 'يحمّل…'), 'ads');
  const m = await getJSON(`ads/${aid}/meta.json`);
  if (!m) return paint(hero('الإعلان', '') + '<div class="empty">ما لقيت الإعلان</div>', 'ads');
  const sc = m.script || {}, vo = sc.vo || {};
  const canVid = ['ready', 'approved', 'published', 'failed', 'skipped', 'publishing'].includes(m.status) && m.total;
  paint(hero(m.product.name.slice(0, 60), `${chip(m.status)} ${m.slot ? ' · موعده ' + esc(m.slot) : ''}`) + `<div id="jobs"></div>
   ${canVid ? '<video class="vid" id="v" controls playsinline poster=""></video>' : m.status === 'making' ? '<div class="busy"><div class="spin"></div><b>يتجهّز الإعلان…</b></div>' : ''}
   ${canVid ? '<button class="btn sec" id="savevid">⬇︎ احفظ الفيديو في الجوال</button>' : ''}
   ${m.error ? `<div class="card" style="border-color:var(--bad)"><b style="color:var(--bad)">صار خطأ</b><div class="mut">${esc(m.error)}</div></div>` : ''}
   <div class="card">
    ${m.status === 'ready' ? '<button class="btn ok" id="ok">موافق، انشره في موعده</button>' : ''}
    ${m.status === 'approved' && s0().mode !== 'auto' ? '<button class="btn sec" id="unok">شيل الموافقة</button>' : ''}
    <div class="btns">${m.status !== 'published' ? '<button class="btn sec" id="redo">أعده بملاحظة</button><button class="btn" id="now">انشره الحين</button>' : ''}</div>
    ${m.snap ? `<div class="kv"><b>سناب</b><span>${m.snap.spotlight_id ? 'سبوتلايت: ' + esc(m.snap.spotlight_status || 'SUBMITTED') : ''} ${m.snap.story_id ? '· القصة ✓' : ''}</span></div>` : ''}
   </div>
   <div class="card"><b>نص المنشور على سناب</b><textarea id="cap" maxlength="160">${esc(m.caption || '')}</textarea><button class="btn sec" id="savecap">احفظ النص</button></div>
   ${vo.hook ? `<div class="card"><b>كلام المعلّق</b>${['hook', 'hero', 'specs', 'price', 'cta'].map(k => vo[k] ? `<div class="vo">${esc(vo[k])}</div>` : '').join('')}<div class="mut small">الصوت: ${esc({ elevenlabs: 'ElevenLabs', lahajati: 'لهجاتي', edge: 'المجاني' }[m.voice] || m.voice || '—')} · المدة ${num(Math.round(m.total || 0))} ثانية</div></div>` : ''}
   <div class="card"><div class="kv"><b>المنتج</b><a href="${esc(m.product.url)}" target="_blank" rel="noopener">${esc(m.product.name)}</a><b>السعر</b><span>${m.product.price ? num(m.product.price) + ' ر.س' : '—'}</span><b>المصدر</b><span>${esc({ url: 'رابط', catalog: 'من التصنيفات', picked: 'اخترته' }[m.source] || m.source)}</span></div>
    <button class="btn bad" id="del">احذف الإعلان</button></div>`, 'ads');
  watchJobs();
  if (canVid) videoURL(aid).then(u => { if (u && $('#v')) $('#v').src = u; });
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('ok', () => approve(aid, true)); on('unok', () => approve(aid, false));
  on('savevid', async () => {
    const u = await videoURL(aid); if (!u) return toast('الفيديو ما تحمّل', 1);
    const name = (m.product.name || 'ad').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40) + '.mp4';
    if (NATIVE()) {
      toast('يحفظ في المعرض…');
      const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = '';
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      native({ type: 'save', name, data: btoa(s) });
    } else { const a = document.createElement('a'); a.href = u; a.download = name; a.click(); }
  });
  on('savecap', async () => { const c = $('#cap').value.trim(); await updJSON(`ads/${aid}/meta.json`, x => { x.caption = c; }); toast('انحفظ'); });
  on('redo', async () => {
    const r = await sheet('<b style="font-size:17px">وش تبي يتغيّر؟</b><textarea placeholder="مثلاً: ركّز على إنه مناسب للأطفال، وخلّ البداية أقوى"></textarea><div class="btns"><button class="btn sec" data-v="no">إلغاء</button><button class="btn" data-v="yes">أعد الإعلان</button></div>');
    if (r && r.v === 'yes') { await dispatch('redo', aid, r.text); toast('يعيد الإعلان. يجيك إشعار أول ما يخلص'); }
  });
  on('now', async () => { if (await ask('ينشر الإعلان على سناب الحين؟', 'انشر')) { await dispatch('publish', aid); toast('بدأ النشر'); } });
  on('del', async () => { if (await ask('تحذف الإعلان؟', 'احذف', true)) { await updJSON(`ads/${aid}/meta.json`, x => { x.deleted = true; }); toast('انحذف'); location.hash = '#ads'; } });
}
const s0 = () => S || {};

async function productsPage() {
  paint(hero('المنتجات', 'يحمّل…'), 'products');
  const [s, c] = await Promise.all([settings(true), getJSON('catalog.json', { categories: [], products: {} })]);
  const chosen = new Set(s.categories || []);
  const prods = Object.values(c.products || {});
  const count = id => prods.filter(p => (p.categories || []).includes(id)).length;
  const kids = p => c.categories.filter(x => x.parent === p);
  const tree = (p, depth) => kids(p).map(x => `<label class="cat" style="padding-right:${4 + depth * 22}px"><input type="checkbox" value="${esc(x.id)}" ${chosen.has(x.id) ? 'checked' : ''}><span class="grow">${esc(x.name)}</span>${chosen.has(x.id) ? `<span class="chip">${num(count(x.id))}</span>` : ''}</label>` + tree(x.id, depth + 1)).join('');
  paint(hero('المنتجات', c.synced ? 'آخر تحديث من سلة ' + new Date(c.synced).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' }) : 'لسا ما تحدّثت من سلة') + `<div id="jobs"></div>
   <div class="card"><b>إعلان من رابط منتج</b><input type="url" id="url" placeholder="https://bluem.co/ar/…" dir="ltr"><button class="btn" id="addurl">سوّ له إعلان</button><div class="mut small">يجهّزه ويحطه أول القائمة للموعد الجاي.</div></div>
   <div class="card"><div class="row"><b class="grow">التصنيفات اللي ينعلن عنها</b><button class="btn sec" id="sync" style="width:auto">حدّث من سلة</button></div>
    ${c.categories.length ? `<div>${tree(null, 0)}</div><button class="btn" id="savecats">احفظ الاختيار</button>` : '<div class="mut">اضغط «حدّث من سلة» يجيب تصنيفاتك. لازم ربط سلة يكون جاهز (دليل التركيب).</div>'}</div>
   ${prods.length ? `<h2>منتجات التصنيفات المختارة (${num(prods.length)})</h2><div class="card list">${prods.sort((a, b) => (a.last_ad || '').localeCompare(b.last_ad || '')).slice(0, 60).map(p => `
     <div class="item"><div class="grow"><div class="ttl">${esc(p.name)}</div><div class="mut small">${p.price ? num(p.price) + ' ر.س' : ''} · ${p.last_ad ? 'آخر إعلان ' + esc(p.last_ad.slice(0, 10)) : 'ما انعلن عنه'}${p.status !== 'sale' || p.quantity === 0 ? ' · <span style="color:var(--bad)">غير متوفر</span>' : ''}</div></div>
     <button class="btn sec" style="width:auto;padding:10px 12px" data-mk="${esc(p.id)}">إعلان</button></div>`).join('')}</div>` : ''}`, 'products');
  watchJobs();
  $('#addurl').onclick = async () => { const u = $('#url').value.trim(); if (!/^https?:\/\//.test(u)) return toast('الصق رابط المنتج كامل', 1); await dispatch('add_url', '', u); $('#url').value = ''; toast('بدأ يجهّز الإعلان. يجيك إشعار أول ما يخلص'); };
  $('#sync').onclick = async () => { await dispatch('sync'); toast('يحدّث من سلة… دقيقة وارجع'); };
  if ($('#savecats')) $('#savecats').onclick = async () => {
    const ids = $$('.cat input:checked').map(x => x.value);
    await updJSON('settings.json', x => { x.categories = ids; }); S = null;
    await dispatch('sync'); toast('انحفظ، ويجيب منتجاتها الحين');
  };
  $$('[data-mk]').forEach(b => b.onclick = async () => { b.disabled = true; await dispatch('make_product', b.dataset.mk); toast('يجهّز إعلانه ويحطه أول القائمة'); });
}

async function settingsPage() {
  paint(hero('الإعدادات', 'يحمّل…'), 'settings');
  const [s, st] = await Promise.all([settings(true), getJSON('state.json', {})]);
  const conn = (st && st.connected) || {};
  const seg = (id, val, opts) => `<div class="seg" data-seg="${id}">${opts.map(([v, t]) => `<button data-val="${v}" class="${String(val) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const sw = (id, t, on) => `<label class="switch">${t}<input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
  let times = [...(s.publish_times || ['18:00'])], days = [...(s.days || [0, 1, 2, 3, 4, 5, 6])];
  paint(hero('الإعدادات', esc(s.brand || '')) + `
   <h2>الإشعارات</h2>
   <div class="card" id="pushcard"><div class="mut">يتأكد…</div></div>
   <h2>النشر</h2>
   <div class="card">
    <b>مواعيد النشر كل يوم</b><div class="times" id="times"></div>
    <div class="row"><input type="time" id="newt" value="21:00"><button class="btn sec" id="addt" style="width:auto">أضف موعد</button></div>
    <b>الأيام</b><div class="days" id="days">${DAYS.map((d, i) => `<button data-d="${i}">${d.replace('ال', '').slice(0, 4)}</button>`).join('')}</div>
    <b>كيف ينشر؟</b>${seg('mode', s.mode, [['approve', 'بعد موافقتي'], ['auto', 'تلقائي']])}
    <div id="noreview" style="${s.mode === 'auto' ? 'display:none' : ''}"><b>لو ما وافقت قبل الموعد</b>${seg('if_no_review', s.if_no_review, [['skip', 'ينتظرني'], ['auto', 'ينشر لحاله']])}</div>
    <b>وين ينشر في سناب؟</b>${seg('snap_post', s.snap_post, [['spotlight', 'سبوتلايت'], ['story', 'القصة'], ['both', 'الاثنين']])}
    <label class="f">يجهّز الإعلان قبل الموعد بكم ساعة؟<input type="number" id="prep_hours" min="1" max="12" value="${esc(s.prep_hours || 3)}"></label>
    ${sw('paused', 'إيقاف مؤقت لكل النشر', s.paused)}
   </div>
   <h2>اختيار المنتجات</h2>
   <div class="card">
    <b>الترتيب</b>${seg('order', s.order, [['rotate', 'بالدور'], ['random', 'عشوائي']])}
    <label class="f">ما يكرر نفس المنتج قبل (يوم)<input type="number" id="repeat_after_days" min="1" value="${esc(s.repeat_after_days || 30)}"></label>
    ${sw('skip_out_of_stock', 'تجاهل المنتجات النافدة', s.skip_out_of_stock !== false)}
   </div>
   <h2>الصوت</h2>
   <div class="card">
    ${seg('voice_provider', s.voice_provider, [['elevenlabs', 'ElevenLabs'], ['lahajati', 'لهجاتي'], ['edge', 'مجاني'], ['none', 'بدون']])}
    <div data-show="elevenlabs"><label class="f">Voice ID من ElevenLabs<input type="text" id="eleven_voice_id" dir="ltr" value="${esc(s.eleven_voice_id || '')}"><span class="mut small">من مكتبة الأصوات في ElevenLabs، اختر صوت سعودي وانسخ الـ ID.</span></label>
     <label class="f">النموذج<select id="eleven_model">${[['eleven_multilingual_v2', 'Multilingual v2 (ثابت)'], ['eleven_v3', 'v3 (أكثر تعبير)'], ['eleven_flash_v2_5', 'Flash 2.5 (أرخص)']].map(([v, t]) => `<option value="${v}" ${s.eleven_model === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <div data-show="lahajati"><label class="f">رقم الصوت (id_voice)<input type="text" id="lahajati_voice_id" dir="ltr" value="${esc(s.lahajati_voice_id || '')}"></label>
     <div class="btns"><label class="f">رقم اللهجة<input type="text" id="lahajati_dialect_id" dir="ltr" value="${esc(s.lahajati_dialect_id || '')}"></label><label class="f">رقم الأداء<input type="text" id="lahajati_performance_id" dir="ltr" value="${esc(s.lahajati_performance_id || '')}"></label></div>
     <span class="mut small">لو تركت اللهجة والأداء فاضيين، يطلب منه صوت معلن سعودي حماسي.</span></div>
    <div data-show="edge"><span class="mut">صوت مجاني من مايكروسوفت، فصحى وأقل طبيعية.</span></div>
   </div>
   <h2>الكتابة والمتجر</h2>
   <div class="card">
    <label class="f">نموذج الكتابة<select id="claude_model"><option value="claude-haiku-5-5" ${s.claude_model === 'claude-haiku-5-5' ? 'selected' : ''}>Claude Haiku (أرخص)</option><option value="claude-sonnet-5-5" ${s.claude_model === 'claude-sonnet-5-5' ? 'selected' : ''}>Claude Sonnet (أذكى)</option></select></label>
    <label class="f">اسم المتجر<input type="text" id="brand" value="${esc(s.brand || '')}"></label>
    <label class="f">رابط المتجر في الإعلان<input type="text" id="store_url" dir="ltr" value="${esc(s.store_url || '')}"></label>
    <label class="f">زر الطلب<input type="text" id="cta" value="${esc(s.cta || 'اطلبه الآن')}"></label>
    <label class="f">ملاحظة التوصيل (اختياري)<input type="text" id="delivery_note" value="${esc(s.delivery_note || '')}" placeholder="مثلاً: توصيل داخل ضباء"></label>
    <label class="f">هاشتاقات<input type="text" id="hashtags" value="${esc((s.hashtags || []).join(' '))}"></label>
    ${sw('tamara', 'اذكر التقسيط مع تمارا', s.tamara)}
   </div>
   <h2>الربط</h2>
   <div class="card">
    <div class="mut small">رابط الرجوع (Redirect URI) اللي تحطه في تطبيق سلة وتطبيق سناب:</div>
    <div class="vo" dir="ltr" style="font-size:13px;word-break:break-all">${esc(REDIRECT())}</div>
    <label class="f">Client ID لتطبيق سلة<input type="text" id="salla_client_id" dir="ltr" value="${esc(s.salla_client_id || '')}"></label>
    <button class="btn sec" id="c_salla">اربط سلة ${conn.salla ? '✓' : ''}</button>
    <label class="f">Client ID لتطبيق سناب (من Business Manager)<input type="text" id="snap_client_id" dir="ltr" value="${esc(s.snap_client_id || '')}"></label>
    <label class="f">معرّف ملفك العام في سناب (Profile ID)<input type="text" id="snap_profile_id" dir="ltr" value="${esc(s.snap_profile_id || '')}"></label>
    <button class="btn sec" id="c_snap">اربط سناب ${conn.snap ? '✓' : ''}</button>
    <div class="mut small">الأسرار (Client Secret) تنحط في GitHub بس، مو هنا.</div>
   </div>
   <button class="btn" id="save">احفظ الإعدادات</button>
   <div class="card"><div class="mut small">مربوط بـ ${esc(cfg.owner)}/${esc(cfg.repo)}</div><button class="btn sec" id="out">تسجيل خروج من هذا الجوال</button></div>`, 'settings');
  const drawTimes = () => { $('#times').innerHTML = times.sort().map(t => `<span class="t">${fmtTime(t)}<button data-rm="${t}">×</button></span>`).join('') || '<span class="mut">ما فيه مواعيد</span>'; $$('[data-rm]').forEach(b => b.onclick = () => { times = times.filter(x => x !== b.dataset.rm); drawTimes(); }); };
  const drawDays = () => $$('#days button').forEach(b => b.classList.toggle('on', days.includes(+b.dataset.d)));
  drawTimes(); drawDays();
  $('#addt').onclick = () => { const v = $('#newt').value; if (v && !times.includes(v)) times.push(v); drawTimes(); };
  $$('#days button').forEach(b => b.onclick = () => { const d = +b.dataset.d; days = days.includes(d) ? days.filter(x => x !== d) : [...days, d]; drawDays(); });
  const showVoice = () => { const v = $('[data-seg=voice_provider] .on').dataset.val; $$('[data-show]').forEach(x => x.style.display = x.dataset.show === v ? '' : 'none'); };
  $$('[data-seg]').forEach(g => $$('button', g).forEach(b => b.onclick = () => { $$('button', g).forEach(x => x.classList.remove('on')); b.classList.add('on'); if (g.dataset.seg === 'voice_provider') showVoice(); if (g.dataset.seg === 'mode') $('#noreview').style.display = b.dataset.val === 'auto' ? 'none' : ''; }));
  showVoice(); pushCard();
  const connect = async (prov) => {
    const id = $('#' + prov + '_client_id').value.trim();
    if (!id) return toast('اكتب الـ Client ID أول', 1);
    await updJSON('settings.json', x => { x[prov + '_client_id'] = id; if (prov === 'snap') x.snap_profile_id = $('#snap_profile_id').value.trim(); }); S = null;
    const q = new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: REDIRECT(), state: prov,
      scope: prov === 'salla' ? 'offline_access' : 'snapchat-profile-api' });
    location.href = (prov === 'salla' ? 'https://accounts.salla.sa/oauth2/auth?' : 'https://accounts.snapchat.com/login/oauth2/authorize?') + q;
  };
  $('#c_salla').onclick = () => connect('salla'); $('#c_snap').onclick = () => connect('snap');
  $('#out').onclick = async () => { if (await ask('تطلع من التطبيق في هذا الجوال؟', 'اطلع')) { localStorage.removeItem('misbah_cfg'); native({ type: 'logout' }); cfgSent = false; cfg = {}; location.hash = '#setup'; route(); } };
  $('#save').onclick = async () => {
    if (!times.length) return toast('أضف موعد نشر واحد على الأقل', 1);
    const b = $('#save'); b.disabled = true;
    try {
      await updJSON('settings.json', x => {
        $$('[data-seg]').forEach(g => { x[g.dataset.seg] = $('.on', g).dataset.val; });
        ['salla_client_id', 'snap_client_id', 'snap_profile_id', 'eleven_voice_id', 'eleven_model', 'lahajati_voice_id', 'lahajati_dialect_id', 'lahajati_performance_id', 'claude_model', 'brand', 'store_url', 'cta', 'delivery_note'].forEach(k => x[k] = $('#' + k).value.trim());
        ['prep_hours', 'repeat_after_days'].forEach(k => x[k] = Number($('#' + k).value) || x[k]);
        ['paused', 'skip_out_of_stock', 'tamara'].forEach(k => x[k] = $('#' + k).checked);
        x.hashtags = $('#hashtags').value.split(/\s+/).filter(Boolean).map(h => h.startsWith('#') ? h : '#' + h);
        x.publish_times = times.sort(); x.days = days.sort();
      });
      S = null; toast('انحفظت الإعدادات');
    } catch (e) { toast(e.message, 1); }
    b.disabled = false;
  };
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
        <div class="mut small">التطبيق يشيّك على الإشعارات الجديدة كل ربع ساعة، وفوراً بعد أي عملية تسويها منه.</div>
        ${st === 'on' ? '<button class="btn sec" id="ptest">أرسل إشعار تجربة</button>' : '<button class="btn" id="pon">اسمح بالإشعارات</button>'}
        ${st === 'denied' ? '<div class="mut">لو ما طلع لك سؤال: إعدادات الجوال ← التطبيقات ← المصباح إعلانات ← الإشعارات ← سماح.</div>' : ''}`;
      const b1 = $('#pon'), b2 = $('#ptest');
      if (b1) b1.onclick = () => native({ type: 'notif' });
      if (b2) b2.onclick = async () => { await dispatch('push_test'); toast('يوصلك خلال دقيقتين إلى خمس'); };
    };
    native({ type: 'notif_state' });
    return;
  }
  const [st, pj] = await Promise.all([pushState(), getJSON('push.json', {}).catch(() => ({}))]);
  if (!pj.public_key && !sessionStorage.getItem('misbah_pset')) { sessionStorage.setItem('misbah_pset', 1); dispatch('push_setup').catch(() => {}); }   // first time: make the keys in the background
  const msg = { on: '<span class="chip ok">مفعّلة على هذا الجوال</span>', off: '<span class="chip warn">غير مفعّلة على هذا الجوال</span>', denied: '<span class="chip bad">مرفوضة من إعدادات الجوال</span>', unsupported: '<span class="chip bad">المتصفح ما يدعمها</span>' }[st];
  box.innerHTML = `<div class="row"><b class="grow">إشعارات التطبيق</b>${msg}</div>
    ${isIOS() && !standalone() ? '<div class="mut">في الآيفون: أضف التطبيق للشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية) وافتحه من هناك، بعدها فعّل الإشعارات.</div>' : ''}
    ${st === 'denied' ? '<div class="mut">افتح إعدادات الجوال ← الإشعارات ← المتصفح أو التطبيق، واسمح بها.</div>' : ''}
    ${st === 'off' ? '<button class="btn" id="pon">فعّل الإشعارات على هذا الجوال</button>' : ''}
    ${st === 'on' ? '<div class="btns"><button class="btn sec" id="ptest">أرسل إشعار تجربة</button><button class="btn sec" id="poff">أوقفها هنا</button></div>' : ''}
    ${!pj.public_key ? '<div class="mut small">أول مرة يجهّز مفاتيح الإشعارات، تاخذ دقيقتين.</div>' : ''}`;
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('pon', async () => {
    const perm = await Notification.requestPermission();             // ask right away, while you tapped
    if (perm !== 'granted') return pushCard();
    const j = await getJSON('push.json', {});
    if (!j.public_key) return toast('ثواني، يجهّز مفاتيح الإشعارات. جرّب بعد دقيقتين', 1);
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
      localStorage.setItem('misbah_push', sub.endpoint); toast('تفعّلت الإشعارات ✓'); pushCard();
    } catch (e) { toast('ما قدرت أفعّلها: ' + e.message, 1); }
  });
  on('ptest', async () => { await dispatch('push_test'); toast('يوصلك خلال دقيقة إلى دقيقتين'); });
  on('poff', async () => {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await updJSON('push.json', x => { x.subs = (x.subs || []).filter(v => v.sub.endpoint !== sub.endpoint); }); await sub.unsubscribe(); }
    localStorage.removeItem('misbah_push'); toast('وقفت الإشعارات في هذا الجوال'); pushCard();
  });
}

// ------------------------------------------------------------------ router
const REDIRECT = () => location.origin + location.pathname;
async function finishConnect() {   // back from Salla / Snapchat with a one-time code
  const q = new URLSearchParams(location.search), code = q.get('code'), prov = q.get('state');
  if (!code || !['salla', 'snap'].includes(prov)) return;
  history.replaceState(null, '', REDIRECT() + '#settings');
  try { await dispatch('oauth', prov, JSON.stringify({ code, redirect: REDIRECT() })); toast('يكمّل الربط… يجيك إشعار خلال دقيقتين'); }
  catch (e) { toast(e.message, 1); }
}
async function route() {
  if (!cfg.token) return setupPage();
  sendCfg();
  if (location.search.includes('code=')) await finishConnect();
  const [page, id] = (location.hash || '#home').slice(1).split('/');
  try {
    if (page === 'ad' && id) return await adPage(id);
    return await ({ home: homePage, ads: adsPage, products: productsPage, settings: settingsPage, setup: setupPage }[page] || homePage)();
  } catch (e) {
    paint(hero('المصباح إعلانات', '') + `<div class="card"><b>ما قدرت أقرأ البيانات</b><div class="mut">${esc(e.message)}</div><button class="btn" onclick="route()">جرّب مرة ثانية</button></div>`, page);
  }
}
window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', route);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
