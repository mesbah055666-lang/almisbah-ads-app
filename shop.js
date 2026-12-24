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
  const disk = await caches.open('misbah-shop-1').catch(()=>null);
  const old = await disk?.match(url);
  async function update() {
    const res = await fetch(url,{headers:{Authorization:'Bearer '+cfg.token, Accept:'application/vnd.github.raw'},cache:'no-store'});
    if (!res.ok) throw Error('تعذّر تحديث بيانات المنتجات');
    const bytes = await res.arrayBuffer();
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
  if (!data) return null;
  const products = Object.create(null);
  for (const [id,name,sku,brand,categories,price,status,quantity,unlimited,last_ad,last_made,photo] of data.rows) {
    products[id]={id,name,sku,brand,categories,price,status,quantity,unlimited,last_ad,last_made,images:photo?[photo]:[]};
  }
  return {categories:data.categories,synced:data.synced,products,mobile:true};
}
const detailLoads = new Map();
function detailFor(id) {
  const key = String(Number(id)%32);
  if (!detailLoads.has(key)) detailLoads.set(key,mobileData(key).finally(()=>detailLoads.delete(key)));
  return detailLoads.get(key).then(data=>data?.[id]);
}

function showCardPhoto(el, p) {
  const img = el.querySelector('img'), label=el.querySelector('.loadingText');
  let urls = [...p.images], expanded=false, timer, attempt=0;
  async function next() {
    clearTimeout(timer);
    if (!el.isConnected) return;
    const n=++attempt;
    if (!urls.length && !expanded) {
      expanded=true;
      const more=await detailFor(p.id).catch(()=>null);
      urls=(more?.images || []).filter(u=>!p.images.includes(u));
    }
    if (!urls.length) {
      img.hidden=true;
      label.textContent='افتح المنتج لإضافة صورة';
      return;
    }
    img.onload=()=>{if(n===attempt){clearTimeout(timer);label.hidden=true;img.hidden=false;}};
    img.onerror=()=>{if(n===attempt) next();};
    img.src=urls.shift();
    timer=setTimeout(()=>{if(n===attempt && !img.naturalWidth) next();},5500);
  }
  next();
}

function watchCards(tiles, catalog) {
  const observer = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      showCardPhoto(target,catalog.products[target.dataset.image]);
    }
  },{rootMargin:'300px'});
  return observer;
}

function featureEditor(initial) {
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
  initial.forEach(insert);
  if (!initial.length) insert();
  add.onclick=()=>{insert();rows.lastElementChild.querySelector('input').focus();};
  return ()=>Array.from(rows.children).flatMap(row=>{
    const [label,value]=Array.from(row.querySelectorAll('input'),i=>i.value.trim());
    if (label && !value) throw Error('اكتب قيمة الميزة أو احذف السطر');
    return value ? [{label,value}] : [];
  });
}

let segmentWorker;
function segment(canvas) {
  const small=document.createElement('canvas');
  small.width=small.height=320;
  const ctx=small.getContext('2d');
  ctx.drawImage(canvas,0,0,320,320);
  const pixels=ctx.getImageData(0,0,320,320);
  return new Promise((resolve,reject)=>{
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
      resolve(result.getImageData(0,0,large.width,large.height).data);
    };
    segmentWorker.postMessage(pixels.data);
  });
}

async function removeBackdrop(canvas, smart) {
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
  const mask=smart ? await segment(canvas) : null;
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
  } else if(!smart) throw Error('الخلفية متعددة الألوان، جرّب القص الذكي');
  // Preserve a second device, accessories and light surfaces when the model
  // favours only the front screen on a studio backdrop.
  let left=w,top=h,right=-1,bottom=-1,kept=0,contrast=0,lost=0;
  for(let i=0;i<count;i++){
    const j=i*4+3;
    if(mask && d[j]>128 && distance(i)>48){
      contrast++;
      if(mask[j]<64) lost++;
    }
  }
  const protect=plain && lost>contrast*.04;
  for(let i=0;i<count;i++){
    const j=i*4+3;
    const a=!mask || protect ? alpha[i] : plain ? Math.max(alpha[i],mask[j]) : mask[j];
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
