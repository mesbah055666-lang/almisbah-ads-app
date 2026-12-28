'use strict';
// Cache the small, compressed store listing across app launches. Only the opened
// product needs its detail shard. Never put a GitHub token in a cache key.
const shopFiles = new Map();
let shopRefresh = false;
async function mobileData(name) {
  const url = API + repoPath() + '/contents/data/mobile/' + name + '.gz?ref=main';
  if (!window.DecompressionStream) return null;
  const entry = shopFiles.get(url);
  if (entry && Date.now() - entry.at < 120000) return entry.value;
  const disk = await caches.open('misbah-shop-3').catch(()=>null);
  const old = await disk?.match(url);
  async function update() {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    let bytes;
    try {
      const res = await fetch(url,{headers:{Authorization:'Bearer '+cfg.token, Accept:'application/vnd.github.raw'},cache:'no-store',signal:controller.signal});
      if(!res.ok) throw Error('تعذّر تحديث بيانات المنتجات');
      bytes=await res.arrayBuffer();
    } finally { clearTimeout(timeout); }

    const copy = new Response(bytes,{headers:{'x-time':String(Date.now())}});
    const value = await unpack(copy.clone());
    if (disk) await disk.put(url,copy).catch(()=>{});
    return value;
  }
  async function unpack(res) {
    const value = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
    shopFiles.set(url,{at:Date.now(),value});
    return value;
  }
  if (old && !shopRefresh) {
    try {
      const value = await unpack(old.clone());
      if (Date.now()-Number(old.headers.get('x-time'))>120000) {
        update().then(()=>CACHE.delete('catalog.json')).catch(()=>{});
      }
      return value;
    } catch {}
  }
  try { return await update(); }
  catch { return old ? unpack(old) : null; }
}

async function mobileCatalog() {
  const data = await mobileData('list');
  if (!data || (data.rows.length && data.rows[0].length<13)) return null;
  const products = Object.create(null);
  for (const [id,name,sku,brand,categories,price,status,quantity,unlimited,last_ad,last_made,photo,sallaCount] of data.rows) {
    products[id]={id,name,sku,brand,categories,price,status,quantity,unlimited,last_ad,last_made,sallaCount,images:photo?[photo]:[]};
  }
  return {categories:data.categories,synced:data.synced,products,mobile:true};
}
const detailLoads = new Map();
function detailFor(id) {
  const key = String(Number(id)%32);
  if (!detailLoads.has(key)) detailLoads.set(key,mobileData(key).finally(()=>detailLoads.delete(key)));
  return detailLoads.get(key).then(data=>data?.[id]);
}

// Use a separate image for each attempt so a late event never completes a newer request.
const cardHits=new Map();
function cardImage(url, signal, timeout){
  return new Promise(resolve=>{
    const img=new Image();
    img.referrerPolicy='no-referrer';
    img.decoding='async';
    img.alt='';
    const stop=()=>finish(false);
    const timer=setTimeout(()=>finish(img.naturalWidth>0),timeout);
    function finish(ok){
      clearTimeout(timer);
      img.onload=img.onerror=null;
      signal.removeEventListener('abort',stop);
      if(!ok) img.removeAttribute('src');
      resolve(ok?img:null);
    }
    if(signal.aborted) return stop();
    signal.addEventListener('abort',stop,{once:true});
    img.onload=()=>finish(img.naturalWidth>0);
    img.onerror=stop;
    img.src=url;
  });
}

async function showCardPhoto(el,p,signal,retry){
  const label=el.querySelector('.loadingText');
  const key=p.images[0];
  const active=()=>el.isConnected && !signal.aborted;
  label.textContent='تحميل الصورة…';
  label.classList.remove('retryPhoto');
  label.removeAttribute('role');
  label.removeAttribute('tabindex');
  const tried=new Set();
  async function show(url,timeout){
    if(!active() || !url || tried.has(url)) return false;
    tried.add(url);
    const image=await cardImage(url,signal,timeout);
    if(!image || !active()) return false;
    cardHits.set(key,url);
    if(cardHits.size>400) cardHits.delete(cardHits.keys().next().value);
    label.hidden=true;
    el.querySelector('img').replaceWith(image);
    el.dataset.loaded='1';
    return true;
  }
  if(await show(cardHits.get(key)||key,6000) || !active()) return;
  label.textContent='تجربة نسخة أخرى…';
  let timer;
  const more=p.images.length>1?p:await Promise.race([
    detailFor(p.id).catch(()=>null),
    new Promise(resolve=>{timer=setTimeout(()=>resolve(null),3000);})
  ]);
  clearTimeout(timer);
  if(!active()) return;
  const copies=[...new Set([key,...(more?.images||[])])].filter(u=>!tried.has(u));
  for(const url of copies.slice(0,2)){
    if(await show(url,5000) || !active()) return;
  }
  if(!copies.length && await show(key+(key.includes('?')?'&':'?')+'card=retry',5000)) return;
  if(!active()) return;
  label.textContent='↻ إعادة التحميل';
  label.classList.add('retryPhoto');
  label.setAttribute('role','button');
  label.tabIndex=0;
  label.onclick=e=>{
    if(!label.classList.contains('retryPhoto')) return;
    e.preventDefault();e.stopPropagation();cardHits.delete(key);retry();
  };
  label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();label.click();}};
}

function watchCards(tiles,catalog){
  const waiting=new Set(), running=new Map();
  function pump(){
    if(!tiles.isConnected) return;
    while(waiting.size && running.size<4){
      const el=waiting.values().next().value;
      waiting.delete(el);
      if(!el.isConnected || el.dataset.loaded || running.has(el)) continue;
      const controller=new AbortController();
      running.set(el,controller);
      showCardPhoto(el,catalog.products[el.dataset.image],controller.signal,()=>enqueue(el))
        .finally(()=>{
          if(running.get(el)===controller) running.delete(el);
          if(el.dataset.loaded) observer.unobserve(el);
          pump();
        });
    }
  }
  function enqueue(el){waiting.add(el);pump();}
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting){
        waiting.delete(target);
        running.get(target)?.abort();
        running.delete(target);
      }else if(!target.querySelector('.retryPhoto')) waiting.add(target);
    }
    pump();
  },{rootMargin:'150px'});
  return {observe:el=>observer.observe(el),disconnect(){
    observer.disconnect();waiting.clear();
    running.forEach(c=>c.abort());running.clear();
  }};
}

function featureEditor(initial, initialText) {
  const rows = $('#featureRows'), add = $('#addFeature');
  function insert(spec={}) {
    if (rows.childElementCount>=4) return;
    const row=document.createElement('div');
    row.className='featureRow';
    row.innerHTML=`<input type="text" maxlength="18" placeholder="البطارية" aria-label="اسم الميزة" value="${esc(spec.label)}">
      <input type="text" maxlength="28" placeholder="٥٠٠٠ ملّي أمبير" aria-label="القيمة" value="${esc(spec.value)}">
      <button class="linkBtn" aria-label="حذف الميزة">×</button>`;
    row.querySelector('button').onclick=()=>{row.remove();add.disabled=false;rows.dispatchEvent(new Event('input'));};
    rows.append(row);
    add.disabled=rows.childElementCount>=4;
  }
  const text=$('#featureText');
  text.value=initialText || '';
  text.oninput=()=>rows.dispatchEvent(new Event('input'));
  $('#splitFeatures').onclick=async()=>{
    const parsed=parseFeatures(text.value);
    if (!parsed.length) return toast('الصق الميزات في مربع النص أولًا',1);
    if(parsed.length>4 || parsed.some(s=>s.value.length>28 || s.label.length>18))
      return toast('للتوزيع استخدم ٤ أسطر قصيرة بحد أقصى. يمكنك حفظ النص كاملًا كما هو.',1);
    if ($$('input',rows).some(i=>i.value.trim()) && !await ask('استبدال الخانات الحالية بميزات النص؟','استبدال')) return;
    rows.replaceChildren();
    parsed.forEach(insert);
    text.value='';
    rows.dispatchEvent(new Event('input'));
  };
  initial.forEach(insert);
  if (!initial.length) insert();
  add.onclick=()=>{insert();rows.lastElementChild.querySelector('input').focus();};
  return ()=>Array.from(rows.children).flatMap(row=>{
    const [label,value]=Array.from(row.querySelectorAll('input'),i=>i.value.trim());
    if (label && !value) throw Error('اكتب قيمة الميزة أو احذف السطر');
    return value ? [{label,value}] : [];
  });
}

let segmentWorker, releaseWorker;
function segment(canvas) {
  const small=document.createElement('canvas');
  small.width=small.height=320;
  const ctx=small.getContext('2d');
  ctx.drawImage(canvas,0,0,320,320);
  const pixels=ctx.getImageData(0,0,320,320);
  return new Promise((resolve,reject)=>{
    clearTimeout(releaseWorker);
    segmentWorker ||= new Worker('cut/worker.js');
    function fail() {
      clearTimeout(timer);
      segmentWorker?.terminate();
      segmentWorker=null;
      reject(Error('لم يكتمل تحميل القص الذكي. جرّب القص السريع أو أعد المحاولة.'));
    }
    const timer=setTimeout(fail,90000);
    segmentWorker.onerror=fail;
    segmentWorker.onmessage=({data})=>{
      if (data.error) {console.warn(data.error);return fail();}
      clearTimeout(timer);
      for(let i=0;i<data.length;i++) pixels.data[4*i+3]=255*Math.max(0,Math.min(1,(data[i]-.15)/.7));
      ctx.putImageData(pixels,0,0);
      const large=document.createElement('canvas');
      large.width=canvas.width;large.height=canvas.height;
      const result=large.getContext('2d');
      result.drawImage(small,0,0,large.width,large.height);
      releaseWorker=setTimeout(()=>{segmentWorker?.terminate();segmentWorker=null;},60000);
      resolve(result.getImageData(0,0,large.width,large.height).data);
    };
    segmentWorker.postMessage(pixels.data);
  });
}

async function removeBackdrop(canvas, smart, progress) {
  const ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
  const pixels=ctx.getImageData(0,0,w,h), d=pixels.data;
  const count=w*h;
  const edge=[];
  for(let i=0;i<w;i++) edge.push(i,i+w*(h-1));
  for(let i=1;i<h-1;i++) edge.push(i*w,i*w+w-1);
  const med=a=>a.sort((a,b)=>a-b)[a.length>>1];
  const [r,g,b]=[0,1,2].map(k=>med(edge.map(i=>d[4*i+k])));
  const distance=i=>Math.max(Math.abs(d[4*i]-r),Math.abs(d[4*i+1]-g),Math.abs(d[4*i+2]-b));
  const plain=edge.filter(i=>distance(i)<18 || d[4*i+3]<16).length>edge.length*.8;
  let mask=null, clean=false, usable=false;
  const alpha=new Uint8ClampedArray(count);
  alpha.fill(255);
  if (plain) {
    const seen=new Uint8Array(count), queue=new Int32Array(count);
    let n=0;
    const visit=i=>{
      if (seen[i]) return;
      seen[i]=1;
      const diff=distance(i);
      if (diff>27 && d[i*4+3]>16) return;
      alpha[i]=d[i*4+3]<16?0:Math.max(0,(diff-9)*14);
      queue[n++]=i;
    };
    edge.forEach(visit);
    for(let k=0;k<n;k++){
      const i=queue[k];
      if(i%w) visit(i-1);
      if(i%w<w-1) visit(i+1);
      if(i>=w) visit(i-w);
      if(i<count-w) visit(i+w);
    }
    // A uniform studio border and a plausible foreground need no model download.
    usable=n>count*.025 && n<count*.975;
    clean = n>count*.08 && n<count*.95 && (edge.every(i=>distance(i)<12) || (Math.min(r,g,b)>240 && edge.filter(i=>distance(i)<12).length>edge.length*.8));
  } else if(!smart) throw Error('الخلفية متعددة الألوان، جرّب القص الذكي');
  if(smart && !clean) {
    progress?.('جارٍ تشغيل نموذج القص…',true);
    mask=await segment(canvas);
    try { localStorage.setItem('misbah-ai-used','1'); } catch {}
  }
  // Preserve a second device, accessories and light surfaces when the model
  // favours only the front screen on a studio backdrop.
  let left=w,top=h,right=-1,bottom=-1,kept=0,contrast=0,lost=0;
  if(mask && plain) for(let i=0;i<count;i++){
    const j=i*4+3;
    if(d[j]>128 && distance(i)>48){
      contrast++;
      if(mask[j]<64) lost++;
    }
  }
  const protect=plain && lost>contrast*.04;
  for(let i=0;i<count;i++){
    const j=i*4+3;
    // Keep a studio background transparent even if the low-resolution mask bleeds past its edge.
    // Never punch holes in highlights enclosed by the frame of a screen.
    // Only pixels connected to the external backdrop may become transparent.
    const a=plain && (usable || !mask) ? (protect || !mask || alpha[i]===255 ? alpha[i] : Math.min(alpha[i],mask[j])) : mask[j];
    d[j]=Math.min(d[j],a);
    if(d[j]>80){
      const x=i%w,y=(i/w)|0;
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);kept++;
    }
  }
  if (kept<count*.025 || kept>count*.985) throw Error('ما قدرنا نفصل المنتج بأمان. احتفظ بالأصل أو جرّب صورة ثانية.');
  ctx.putImageData(pixels,0,0);
  const out=document.createElement('canvas'),pad=Math.ceil(Math.max(w,h)*.025);
  out.width=right-left+1+2*pad;out.height=bottom-top+1+2*pad;
  out.getContext('2d').drawImage(canvas,pad-left,pad-top);
  return out;
}

// Load a readable copy independently of the WebView's display-only image cache.
// The original URL is preserved for stored artwork and signed links.
async function sourceCanvas(src) {
  let objectURL;
  const img=new Image();
  img.referrerPolicy='no-referrer';
  if (/^https:\/\//.test(src)) {
    const url=new URL(src);
    const copies=[src];
    if (['cdn.salla.sa','cdn.files.salla.network'].includes(url.hostname)) {
      url.searchParams.set('misbah','preview');
      copies.unshift(url.href);
    }
    for (const address of copies) {
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),7500);
      try {
        const r=await fetch(address,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal});
        if(!r.ok) continue;
        objectURL=URL.createObjectURL(await r.blob());
        img.src=objectURL;
        await img.decode();
        break;
      } catch {
        if(objectURL) URL.revokeObjectURL(objectURL);
        objectURL=null;
      } finally { clearTimeout(timer); }
    }
    if(!objectURL) throw Error('تعذّرت قراءة الصورة للقص. جرّب إعادة التحميل أو اختر صورة ثانية.');
    URL.revokeObjectURL(objectURL);
  } else {
    img.src=src;
    await img.decode();
  }
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  canvas.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,canvas.width,canvas.height);
  return canvas;
}

function transparentBackground(canvas) {
  const {width:w,height:h}=canvas;
  const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
  let transparent=0,border=0;
  for(let i=0;i<w*h;i++){
    if(rgba[i*4+3]>24) continue;
    transparent++;
    if(i<w || i>=w*(h-1) || i%w===0 || i%w===w-1) border++;
  }
  return transparent>w*h*.01 && transparent<w*h*.99 && border>(w+h)*.25;
}

// Serialise requests to the single inference worker even if the user moves
// between products while a previous mask is still computing.
let inference=Promise.resolve();
function aiBackdrop(canvas,active,progress) {
  const next=inference.then(()=>active()?removeBackdrop(canvas,true,progress):null);
  inference=next.catch(()=>{});
  return next;
}

// Bounded local reuse for immutable Salla CDN assets. No uploads, product IDs
// or authentication headers go into this cache.
async function maskCache(src, output) {
  if (!/^https:\/\/(cdn\.salla\.sa|cdn\.files\.salla\.network)\//.test(src)) return;
  try {
    const cache=await caches.open('misbah-mask-2');
    if (!output) {
      const response=await cache.match(src);
      return response?.text();
    }
    await cache.put(src,new Response(output));
    const keys=await cache.keys();
    for (const key of keys.slice(0,Math.max(0,keys.length-40))) await cache.delete(key);
  } catch { /* private browsing or storage quota */ }
}

// Keep every source pixel inside a white mat with a blue gradient rim.
function framePhoto(canvas) {
  const out=document.createElement('canvas');
  const pad=Math.max(10,Math.round(Math.max(canvas.width,canvas.height)*.05));
  out.width=canvas.width+2*pad;
  out.height=canvas.height+2*pad;
  const ctx=out.getContext('2d');
  const rim=ctx.createLinearGradient(0,0,out.width,out.height);
  rim.addColorStop(0,'#3442e0');
  rim.addColorStop(.5,'#6adefa');
  rim.addColorStop(1,'#1f2d87');
  function layer(inset,fill) {
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(inset,inset,out.width-2*inset,out.height-2*inset,pad-inset);
    else ctx.rect(inset,inset,out.width-2*inset,out.height-2*inset);
    ctx.fillStyle=fill;
    ctx.fill();
  }
  layer(0,rim);
  layer(Math.max(2,Math.round(pad*.18)),'#f8faff');
  ctx.drawImage(canvas,pad,pad);
  return out.toDataURL('image/webp',.95);
}

async function preparePhoto(item, mode, active, progress) {
  if (mode==='smart' && !item.smart && !item.transparent)
    item.smart=await maskCache(item.src);
  if (item[mode] || mode!=='framed' && item.transparent && item.original || !active()) return mode;
  const canvas=await sourceCanvas(item.original || item.src);
  if(!active()) return mode;
  if (!item.original) {
    item.transparent=transparentBackground(canvas);
    item.original=canvas.toDataURL('image/webp',.97);
  }
  if(mode==='original' || (mode!=='framed' && item.transparent)) return mode;
  if(mode==='framed') {
    item.framed=framePhoto(canvas);
    return mode;
  }
  if(mode==='smart') {
    progress('جارٍ القص الذكي…');
    try {
      const result=await aiBackdrop(canvas,active,progress);
      if(!result || !active()) return mode;
      item.smart=result.toDataURL('image/webp',.97);
      maskCache(item.src,item.smart);
      return mode;
    } catch {
      if (!active()) return mode;
      progress('جارٍ تجربة القص السريع…');
    }
  }
  try {
    item.auto=(await removeBackdrop(canvas,false)).toDataURL('image/webp',.97);
    return 'auto';
  } catch (err) {
    if(mode!=='smart') throw err;
    item.framed=framePhoto(canvas);
    return 'framed';
  }
}

function parseFeatures(text) {
  return text.split(/[\n;؛•]+/).map(s=>s.trim().replace(/^(?:[-*✓✔]|[0-9٠-٩]+[.)-])\s*/u,'').trim())
    .filter(Boolean).map(line=>{
      const pair=line.match(/^(.{1,18}?)(?:\s*[:：=]\s*|\s+[-–—]\s+)(.+)$/u);
      return pair ? {label:pair[1].trim(),value:pair[2].trim()} : {label:'',value:line};
    });
}

// Full catalog fallback for devices without gzip support. See engine/spec_count.py.
const sallaEmpty = new Set(["na", "none", "null", "ready", "بدون", "جاهز", "جاهزة", "غيرمتوفر", "لا", "لايوجد", "متاح", "متوفر", "نعم"]);
function sallaDetails(p) {
  if (Number.isInteger(p.sallaCount)) return p.sallaCount;
  const key=x=>String(x||'').toLowerCase().replace(/[^a-z0-9ء-غف-ي٠-٩]/g,'');
  const desc=p.description||'', seen=new Set();
  if(sallaEmpty.has(key(desc))) return 0;
  function add(label='',value='') {
    const v=key(value);
    if(!v || sallaEmpty.has(v) || /توصيل|شحن مجاني|اطلب|تسوّق|تسوق الآن|خصم|ريال|للطلب|https?:\/\/|واتساب|السعر|اشتر الآن/.test(label+' '+value)) return;
    if(label && !['الحالة','حالةالمنتج','التوفر','السعر','المخزون'].includes(key(label))) seen.add(key(label)+v);
    else if(!label && v.length>=5 && /شاشة|ذاكرة|تخزين|سعة|بطاري|معالج|كاميرا|دقة|وزن|مقاس|حجم|أبعاد|لون|خامة|قماش|مادة|منشأ|صنع|موديل|إصدار|نظام|شبكة|منفذ|شحن|قوة|واط|سرعة|مكونات|محتويات|عدد|طول|ارتفاع|النوع|الماركة|بلد|يدعم|تدعم|بلوتوث|ميكروفون|لاسلكي|مقاوم|مصنوع|اتصال|مزوّد|مزود|مجهز|تقنية|منافذ|طاقة|قدرة|جهد|مقبض|مؤشر|[0-9٠-٩]\s*(?:متر|سم|ساعة|بوصة|مل|لتر|جيجا|gb|mah|hz|w)/i.test(value)) seen.add(v);
  }
  for(const x of p.store_specs||p.specs||[]) add(x.label,x.value);
  for(let line of desc.split(/\r?\n/)) {
    line=line.replace(/^[ •*–✓✔▪◆-]+|[ •*–✓✔▪◆-]+$/g,'');
    const m=line.match(/^([^:：|]{2,30})[:：|](.+)$/);
    if(m) add(m[1],m[2]); else if(!line.endsWith(':')) add('',line);
  }
  return seen.size;
}
function specChoices(minimum) {
  return [0,3,5,8].map(n=>`<option value="${n}" ${n===minimum?'selected':''}>${n?num(n)+' مواصفات فأكثر':'بدون حد أدنى'}</option>`).join('');
}
