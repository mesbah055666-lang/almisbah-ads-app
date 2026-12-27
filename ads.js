'use strict';

// Match compact rows to the immutable Git tree. Only changed ads require full reads.
let lastAds, loadingAds;
function adSnapshot(){
  const base=repoPath();
  if(loadingAds?.base===base) return loadingAds.promise;
  const promise=readAdList(base).finally(()=>{if(loadingAds?.promise===promise) loadingAds=null;});
  loadingAds={base,promise};
  return promise;
}

async function readAdList(base) {
  const [head]=await gh(base+'/commits?sha=main&per_page=1&t='+Date.now());
  if(!head) throw Error('تعذّر قراءة قائمة الإعلانات');
  const prev=lastAds?.base===base?lastAds:null;
  if(prev?.head.sha===head.sha) return prev;
  const read=async path=>{
    const r=await gh(base+'/contents/data/'+path+'?ref='+head.sha);
    if(!r) return null;
    return r.content ? JSON.parse(b64dec(r.content)) : r;
  };
  const [queue,tree,index]=await Promise.all([
    read('queue.json'),gh(base+'/git/trees/'+head.commit.tree.sha+'?recursive=1'),
    gh(base+'/contents/data/ad-index.json?ref='+head.sha,{headers:{Accept:'application/vnd.github.raw'}}).catch(()=>null)
  ]);
  if(!tree || tree.truncated) throw Error('تعذّر تحميل قائمة الإعلانات كاملة');
  const all=new Map(), rows=new Map(), missing=[];
  const add=(id,oid,m)=>{
    if(!m || m.id!==id) throw Error('تعذّر قراءة بيانات الإعلان '+id);
    rows.set(oid,m);
    if(!m.deleted) all.set(id,m);
  };
  for(const entry of tree.tree){
    const match=/^data\/ads\/([^/]+)\/meta\.json$/.exec(entry.path);
    if(!match) continue;
    const id=match[1], oid=entry.sha;
    const m=prev?.rows.get(oid) || index?.[oid];
    if(m?.id===id) add(id,oid,m);
    else missing.push({id,oid});
  }
  for(let i=0;i<missing.length;i+=8){
    await Promise.all(missing.slice(i,i+8).map(async({id,oid})=>add(id,oid,await read('ads/'+id+'/meta.json'))));
  }
  lastAds={head,base,read,rows,all,queue:queue || {items:[]}};
  return lastAds;
}

async function commitAds(snapshot, order, removed) {
  const base=repoPath();
  async function write(path,body,method='POST') {
    const result=await gh(base+path,{method,body:JSON.stringify(body)});
    if(!result) throw Error('تعذّر الحفظ. تحقق من صلاحية الكتابة للمستودع.');
    return result;
  }
  const {head,queue,all}=snapshot;
  const file=(name,data)=>({path:'data/'+name,mode:'100644',type:'blob',content:JSON.stringify(data,null,1)});
  const tree=[file('queue.json',{...queue,items:order.filter(id=>!removed.has(id))})];
  // A list row omits scripts, media settings, and other private-to-detail fields.
  const ids=[...removed];
  for(let i=0;i<ids.length;i+=8) {
    const batch=await Promise.all(ids.slice(i,i+8).map(async id=>{
      const path='ads/'+id+'/meta.json', full=await snapshot.read(path);
      if(full?.id!==id) throw Error('تعذّر التحقق من الإعلان قبل الحذف');
      return file(path,{...full,deleted:true});
    }));
    tree.push(...batch);
  }
  const revision=await write('/git/trees',{base_tree:head.commit.tree.sha,tree});
  const commit=await write('/git/commits',{message:removed.size?'app: remove selected ads':'app: set ad priority',tree:revision.sha,parents:[head.sha]});
  try {
    await write('/git/refs/heads/main',{sha:commit.sha,force:false},'PATCH');
  } catch(err) {
    if(/409|422/.test(err.message)) throw Error('تغيّرت القائمة أثناء التعديل. حدّث الصفحة ثم أعد المحاولة.');
    throw err;
  }
  loadingAds=null;
  CACHE.delete('queue.json');
  for(const id of removed) CACHE.delete('ads/'+id+'/meta.json');
}

function shiftPriority(order, selected, direction) {
  const ids=order.slice();
  if(direction==='first'||direction==='last') {
    const rest=ids.filter(id=>!selected.has(id));
    const block=ids.filter(id=>selected.has(id));
    return direction==='first' ? block.concat(rest) : rest.concat(block);
  }
  if(direction==='down') ids.reverse();
  for(let i=1;i<ids.length;i++) {
    if(selected.has(ids[i]) && !selected.has(ids[i-1])) [ids[i-1],ids[i]]=[ids[i],ids[i-1]];
  }
  return direction==='down' ? ids.reverse() : ids;
}

async function adsPage() {
  paint(hero('الإعلانات','جارٍ تحميل ترتيب المواعيد…'),'ads');
  const snapshot=await adSnapshot();
  if(location.hash!=='#ads') return;
  const {queue,all}=snapshot;
  const eligible=m=>!m.slot && ['new','ready','approved','failed'].includes(m.status) && m.failed_action!=='publish';
  // Jobs time out in 60 minutes. An abandoned 'making' entry may be removed.
  const editable=m=>m.status!=='publishing' && (m.status!=='making' ||
    Date.now()-Date.parse(m.updated || m.created)>2*3600000);
  const active=[...new Set(queue.items)].filter(id=>all.has(id)&&eligible(all.get(id)));
  const inactive=queue.items.filter(id=>all.has(id)&&!eligible(all.get(id)));
  let order=active.slice(), busy=false, query='';
  const chosen=new Set();
  paint(hero('الإعلانات',num(all.size)+' إعلان')+`<div id="jobs"></div>
    <input type="text" id="adSearch" placeholder="ابحث باسم الإعلان…" aria-label="بحث في الإعلانات">
    <div class="row"><b class="grow">أولوية المواعيد</b><button class="linkBtn" id="selectAds">تحديد الكل</button></div>
    <div class="mut">الأول يُحجز للموعد القادم غير المحجوز. حدّد إعلانًا أو أكثر لنقلها أو حذفها.</div>
    <div id="adRows"></div>
    <div id="adDock" hidden>
      <div class="row"><b class="grow" id="adCount" aria-live="polite"></b><button class="linkBtn" id="resetAds">إلغاء</button></div>
      <div class="adMoves"><button data-move="first">للأول</button><button data-move="up">↑ أعلى</button><button data-move="down">↓ أسفل</button><button data-move="last">للآخر</button></div>
      <div class="row"><button id="saveOrder" class="btn grow">حفظ الترتيب</button><button id="deleteAds" class="btn bad compact">حذف المحدد</button></div>
    </div>`,'ads');
  const root=$('#adRows'), dock=$('#adDock');
  function label(m) {return m.product?.name || 'إعلان';}
  const archive=[...all.values()].sort((a,b)=>(b.created||'').localeCompare(a.created||'')).map(m=>m.id);
  function ids() {
    const inOrder=new Set(order);
    return [...order,...archive.filter(id=>!inOrder.has(id))].filter(id=>label(all.get(id)).toLowerCase().includes(query));
  }
  const changed=()=>JSON.stringify(order)!==JSON.stringify(active);
  function redraw() {
    const visible=ids();
    const ranks=new Map(order.map((id,i)=>[id,i]));
    const rows=visible.map(id=>{
      const m=all.get(id),rank=ranks.get(id)??-1,name=esc(label(m));
      const extra=m.slot?'موعد '+esc(m.slot):rank<0?'خارج الطابور':esc((m.created||'').slice(0,10));
      return `<article class="adRow">
        <label><input type="checkbox" data-pick-ad="${esc(id)}" aria-label="تحديد ${name}" ${editable(m)?'':'disabled'} ${chosen.has(id)?'checked':''}></label>
        <a class="row grow" href="#ad/${esc(id)}">
          <span class="adRank">${rank>=0?num(rank+1):'—'}</span>
          <div class="grow"><div class="ttl">${name}</div><div class="mut small">${extra}</div>${chip(m.status)}</div>
          <span class="playAd" aria-label="فتح الإعلان"><svg width="16" height="16" viewBox="0 0 16 16"><path fill="currentColor" d="M4 2v12L14 8z"/></svg></span>
        </a></article>`;
    });
    const queued=visible.filter(id=>ranks.has(id)).length;
    root.innerHTML=rows.length ? (queued?'<div class="card adGroup">'+rows.slice(0,queued).join('')+'</div>':'')+
      (queued<rows.length?'<h2>باقي الإعلانات</h2><div class="card adGroup">'+rows.slice(queued).join('')+'</div>':'') : '<div class="empty">لا توجد إعلانات مطابقة</div>';
    controls();
  }
  function controls() {
    const visible=ids().filter(id=>editable(all.get(id)));
    const selected=[...chosen];
    const movable=selected.length && selected.every(id=>eligible(all.get(id)));
    const outside=selected.some(id=>!order.includes(id));
    const hidden=selected.filter(id=>!visible.includes(id)).length;
    dock.hidden=!chosen.size&&!changed();
    root.classList.toggle('editing',!dock.hidden);
    $('#adCount').textContent=chosen.size ? num(chosen.size)+' محدد'+(hidden?' · '+num(hidden)+' خارج البحث':'')+(changed()?' · لم يُحفظ الترتيب':'') : 'ترتيب غير محفوظ';
    $('#selectAds').textContent=visible.length && visible.every(id=>chosen.has(id))?'إلغاء تحديد الكل':query?'تحديد النتائج':'تحديد الكل';
    $('#selectAds').disabled=busy||!visible.length;
    $('#saveOrder').disabled=busy||!changed();
    $('#deleteAds').disabled=busy||!chosen.size;
    $('#resetAds').disabled=busy;
    $$('[data-move]').forEach(b=>{
      const dir=b.dataset.move;
      b.disabled=busy||!movable||(outside && ['up','down'].includes(dir));
      if(dir==='first'||dir==='last') b.textContent=(outside && movable?'إضافة ':'')+(dir==='first'?'للأول':'للآخر');
    });
    $$('[data-pick-ad]').forEach(el=>{
      el.checked=chosen.has(el.dataset.pickAd);
      el.disabled=busy||!editable(all.get(el.dataset.pickAd));
    });
  }
  root.onchange=e=>{
    const id=e.target.dataset.pickAd;
    if(!id) return;
    if(e.target.checked) chosen.add(id); else chosen.delete(id);
    controls();
  };
  $('#adSearch').oninput=e=>{query=e.target.value.trim().toLowerCase();redraw();};
  $('#selectAds').onclick=()=>{
    const visible=ids().filter(id=>editable(all.get(id)));
    const clear=visible.every(id=>chosen.has(id));
    visible.forEach(id=>clear?chosen.delete(id):chosen.add(id));
    controls();
  };
  $('#resetAds').onclick=()=>{chosen.clear();order=active.slice();redraw();};
  $$('[data-move]').forEach(b=>b.onclick=()=>{
    const extra=ids().filter(id=>chosen.has(id)&&!order.includes(id));
    for(const id of chosen) if(!order.includes(id)&&!extra.includes(id)) extra.push(id);
    order=shiftPriority([...order,...extra],chosen,b.dataset.move);
    redraw();
    const first=$$('[data-pick-ad]').find(el=>el.checked);
    if(first) first.closest('article').scrollIntoView({block:'center',behavior:'smooth'});
  });
  async function persist(deleting) {
    if(busy) return;
    const removed=new Set(deleting ? chosen : []);
    if(deleting && !await ask('حذف '+num(removed.size)+' إعلان من التطبيق وطابور المواعيد؟ لن تتأثر منشورات سناب.'+(changed()?' سيُحفظ الترتيب الحالي أيضًا.':''),'تأكيد الحذف',true)) return;
    busy=true;controls();
    try {
      await commitAds(snapshot,[...order,...inactive],removed);
      toast(deleting?'حُذفت الإعلانات المحددة':'تم حفظ أولوية المواعيد');
      if(root.isConnected) await adsPage();
    } catch(err) {toast(err.message,1);}
    finally {busy=false;if(root.isConnected) controls();}
  }
  $('#saveOrder').onclick=()=>persist(false);
  $('#deleteAds').onclick=()=>persist(true);
  redraw();
  watchJobs();
}
