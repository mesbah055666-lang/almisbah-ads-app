"""Run with python tests/photos.py using Playwright and Chromium."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()
    page.add_script_tag(path=str(Path(__file__).resolve().parents[1] / 'shop.js'))
    result = page.evaluate("""async () => {
        let calls=0;
        segment=async () => { calls++; throw Error('offline'); };
        const canvas=document.createElement('canvas');
        canvas.width=800; canvas.height=600;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white'; ctx.fillRect(0,0,800,600);
        ctx.fillStyle='navy'; ctx.fillRect(100,100,600,400);
        ctx.fillStyle='white'; ctx.fillRect(120,120,560,360);
        const src=canvas.toDataURL(), item={src};
        const prepare=(x,m)=>preparePhoto(x,m,()=>true,()=>{});
        const mode=await prepare(item,'smart');
        const cut=await sourceCanvas(item.smart);
        const center=cut.getContext('2d').getImageData(300,200,1,1).data[3];
        const skipped=calls===0;
        const manual=await prepare(item,'framed');
        ctx.fillStyle='orange'; ctx.fillRect(0,0,400,600);
        const busy={src:canvas.toDataURL()};
        const fallback=await prepare(busy,'smart');
        const card=await sourceCanvas(busy.framed);
        const original=await prepare(busy,'original');
        return [mode,cut.width,center,skipped,manual,fallback,calls,card.width,card.height,original];
    }""")
    assert result == ['smart', 640, 255, True, 'framed', 'framed', 1, 880, 680, 'original'], result
    # Exercise the actual controls and persistence without contacting a store.
    page = browser.new_page(service_workers='block', viewport={'width':390,'height':844})
    page.set_default_timeout(4000)
    page.route('**/*', lambda route: route.fulfill(content_type='text/html', body='<main id="main"></main>'))
    page.goto('http://localhost/#products/1')
    root = Path(__file__).resolve().parents[1]
    for name in ('shop.js', 'ads.js', 'app.js'):
        page.add_script_tag(path=str(root / name))
    page.evaluate("""async () => {
        watchJobs=()=>{};
        putJSON=async (path,prefs)=>{window.saved=prefs};
        await productDetails({id:'1',name:'جوال',images:[]},{ids:[]},{},{});
    }""")
    import base64
    image = page.evaluate('''() => {
        const c=document.createElement('canvas'), ctx=c.getContext('2d');
        ctx.fillStyle='white'; ctx.fillRect(0,0,300,150);
        ctx.fillStyle='navy'; ctx.fillRect(50,20,200,110);
        return c.toDataURL().split(',')[1];
    }''')
    page.set_input_files('#upload', dict(name='test.png', mimeType='image/png', buffer=base64.b64decode(image)))
    page.wait_for_selector('#preview')
    page.click('#framePhoto')
    page.wait_for_function("document.querySelector('#previewLabel').textContent.includes('إطار')")
    page.click('#compare')
    page.wait_for_function("document.querySelector('#previewLabel').textContent.includes('الأصلية')")
    page.click('#compare')
    page.wait_for_function("document.querySelector('#previewLabel').textContent.includes('إطار')")
    page.click('#saveArt')
    page.wait_for_function("window.saved?.frames[0].cut==='frame'")
    page.evaluate("""async () => {
        window.saved=null;
        removeBackdrop=()=>{throw Error('Unexpected segmentation')};
        await productDetails({id:'1',name:'جوال',images:[]},{ids:[]},{},{},true);
    }""")
    page.set_input_files('#upload', dict(name='test.png', mimeType='image/png', buffer=base64.b64decode(image)))
    page.wait_for_function("document.querySelector('#previewLabel').textContent.includes('إطار دون قص')")
    assert page.eval_on_selector('#preview','el=>el.naturalWidth')==330
    assert not page.is_visible('#smart')
    page.click('#saveArt')
    page.wait_for_function("window.saved?.frames[0].cut===false")
    page.evaluate("""async () => {
        let opts={eleven_voice_ids:['a','b','c'],voice_provider:'elevenlabs',snap_provider:'direct'};
        settings=async()=>opts;
        getJSON=async(path,def)=>path==='voices.json'?{voices:[{id:'a',name:'ألف',sample:'a'}]}:def;
        updJSON=async(path,fn)=>{fn(opts);window.opts=opts};
        startMonitor=async()=>{};
        dispatch=async()=>{};
        drawTracks=async()=>{};
        toast=msg=>window.msg=msg;
        await settingsPage();
    }""")
    page.check('#frame_originals')
    page.check('#voice_rotate')
    page.uncheck('#rotateList input[value=b]')
    page.click('#save')
    assert page.evaluate('window.opts?.frame_originals && opts.eleven_rotation_ids.join()==="a,c"'), page.evaluate('window.msg')
    page.evaluate('settingsPage()')
    assert page.is_checked('#frame_originals') and not page.is_checked('#rotateList input[value=b]')
    page.uncheck('#rotateList input[value=c]')
    page.click('#save')
    assert 'صوتين' in page.evaluate('window.msg')
    page.evaluate("""async () => {
        LIBADS=[];
        PALETTES=[{id:'col-a',name:'البحر',colors:{bg:'#123456'}},{id:'col-b',name:'الشمس',colors:{bg:'#123456'}}];
        dispatch=async(...args)=>window.request=args;
        await productDetails({id:'1',name:'جوال',images:[]},{ids:[]},{},{});
    }""")
    page.click('#instant')
    page.fill('#paletteSearch','الشمس')
    assert page.locator('[data-palette]').count()==1
    page.click('[data-palette=col-b]')
    assert page.evaluate('window.request')==['make_product','1','collection=col-b']
    page.click('#instant')
    page.click('[data-v=auto]')
    assert page.evaluate('window.request')==['make_product','1','collection=auto']
    page.evaluate("""async () => {
        getJSON=async(path,def)=>path==='catalog.json'?{categories:[],products:{
            a:{id:'1',name:'أول',description:'جاهز'},
            b:{id:'2',name:'ثان',description:'الطول: متر\\nاللون: أسود\\nالخامة: قماش'},
            c:{id:'3',name:'ثالث',sallaCount:7}}}:def;
        await productsPage();
    }""")
    page.select_option('#minSpecs','3')
    assert page.locator('.tile').count()==2
    page.select_option('#minSpecs','5')
    page.click('#all')
    assert page.evaluate('[...browse.picked]')==['3']
    browser.close()
    print('Photo checks passed')
