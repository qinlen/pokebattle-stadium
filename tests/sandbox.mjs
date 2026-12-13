import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const mode=process.argv[2] ?? 'qa';
const origin=process.env.SANDBOX_ORIGIN ?? 'http://127.0.0.1:4173';
const workspace=resolve('.');
const output=resolve(process.env.SANDBOX_ARTIFACTS ?? 'artifacts/phase3');
const executablePath=process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync);
const size={width:1920,height:1080};
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg',
  '.wasm':'application/wasm','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'};

async function serveFiles(page,url,root,home) {
  await page.route(url+'/**',async route=>{
    const pathname=decodeURIComponent(new URL(route.request().url()).pathname);
    if(pathname==='/favicon.ico') return route.fulfill({status:204});
    const path=resolve(root,'.'+(pathname==='/'?home:pathname));
    if(!path.startsWith(root+sep)) return route.abort();
    try {
      return await route.fulfill({body:await readFile(path),contentType:types[extname(path)] ?? 'application/octet-stream'});
    } catch {
      return route.fulfill({status:404,body:''});
    }
  });
}
const percentile=(values,p)=>values.length ? +values.slice().sort((a,b)=>a-b)[Math.floor((values.length-1)*p)].toFixed(3):null;
function metrics(samples) {
  const result={frames:samples.length};
  for(const key of ['interval','cpu','physics','gpu','calls','active']) {
    const values=samples.map(sample=>sample[key]).filter(Number.isFinite);
    result[key]={n:values.length,p50:percentile(values,.5),p95:percentile(values,.95),p99:percentile(values,.99),
      max:values.length?Math.max(...values):null};
  }
  return result;
}

await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath,headless:false,args:[
  '--start-maximized','--disable-background-timer-throttling','--disable-renderer-backgrounding','--ignore-gpu-blocklist'
]});
try {
  const page=await browser.newPage({viewport:size,deviceScaleFactor:1});
  await page.bringToFront();
  const errors=[], warnings=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
  page.on('console',m=>{
    const licensedReferenceAsset=mode==='reference' && m.location().url===origin+'/people/wizard.glb' && m.text().includes('404');
    if(licensedReferenceAsset) return;
    if(m.type()==='error') { errors.push(m.text());console.error(m.text()); }
    if(m.type()==='warning') warnings.push(m.text());
  });
  if(mode==='reference') {
    const reference=process.env.SMALL_MAGIC_DIST;
    assert(reference,'Set SMALL_MAGIC_DIST to the locally built Small Magic v2.2.1 dist');
    page.on('response',response=>{
      if(response.status()>=400) console.log('Reference request',response.status(),new URL(response.url()).pathname);
    });
    await serveFiles(page,origin,resolve(reference),'/index.html');
    await page.goto(origin+'/?capture&nopad&nomusic');
    await page.waitForFunction(()=>window.lab?.ready,null,{timeout:35000});
    const controls=await page.evaluate(()=>({body:document.body.innerText.slice(0,600),walker:Object.keys(lab.walker??{}),
      lab:Object.keys(lab),phys:Object.keys(lab.phys??{})}));
    await page.evaluate(()=>{
      lab.teleport(2,41,-10,30);
      lab.walker.pitch=.02;
      lab.step(1/60,24);
    });
    await page.screenshot({path:join(output,'reference-mit-start.png')});
    await page.evaluate(()=>{
      lab.spells.select(4);
      lab.spells.press();
      lab.step(1/60,106);
    });
    await page.screenshot({path:join(output,'reference-mit-explosion.png')});
    await page.evaluate(()=>lab.spells.release());
    console.log(controls);
  } else {
    if(process.env.SANDBOX_ROUTE==='files') await serveFiles(page,origin,workspace,'/index.html');
    await page.goto(origin+'/sandbox.html?qa');
    await page.waitForFunction(()=>window.sandboxQA?.stats().render.width===1920,null,{timeout:25000});
    const read=()=>page.evaluate(()=>sandboxQA.stats());
    const wait=fn=>page.waitForFunction(fn,null,{timeout:22000});
    const cast=()=>page.keyboard.press('Space');
    const shot=name=>page.screenshot({path:join(output,name+'.png')});
    const start=await read();
    assert(start.aim?.stone,'The opening camera should aim at tower masonry');
    assert(start.physics.bodies>=150 && start.physics.bodies<=300);
    assert(start.render.hdr);
    if(mode==='capture') {
      // A real pointer gesture starts the audio context before capturing the mix.
      await page.mouse.move(650,440);
      await page.mouse.down({button:'right'});
      await page.mouse.up({button:'right'});
      await page.evaluate(() => {
        const mix=sandboxQA.capture();
        const options={mimeType:'video/webm;codecs=vp9,opus',videoBitsPerSecond:14500000,audioBitsPerSecond:144000};
        const recording=new MediaRecorder(mix,options), blobs=[];
        const probe=new AudioContext();
        const analyser=probe.createAnalyser();
        const audio=new MediaStream(mix.getAudioTracks());
        const probeSource=probe.createMediaStreamSource(audio);
        probeSource.connect(analyser);
        void probe.resume();
        const data=new Float32Array(analyser.fftSize);
        const peaks={};
        const timer=setInterval(()=>{
          const name=sandboxQA.stats().phases[0]?.[0] ?? 'idle';
          analyser.getFloatTimeDomainData(data);
          let peak=0;
          for(const v of data) peak=Math.max(peak,Math.abs(v));
          peaks[name]=Math.max(peaks[name]||0,peak);
        },24);
        window.capture={recording,mix,blobs,peaks,probe,timer,started:performance.now()};
        recording.ondataavailable=e=>{if(e.data.size)blobs.push(e.data);};
        recording.start(250);
      });
      await page.waitForTimeout(650);
      await cast();
      await wait(()=>sandboxQA.stats().dischargeCount===1 && sandboxQA.stats().casts===0);
      await page.waitForTimeout(1400);
      const result=await page.evaluate(async () => {
        const {recording,mix,blobs,peaks,probe,timer,started}=window.capture;
        const seconds=(performance.now()-started)/1000;
        await new Promise(resolve=>{recording.onstop=resolve;recording.stop();});
        clearInterval(timer);
        for(const track of mix.getVideoTracks())track.stop();
        await probe.close();
        const blob=new Blob(blobs,{type:recording.mimeType});
        const video=document.createElement('video');
        video.muted=true;
        const url=URL.createObjectURL(blob);
        video.src=url;
        await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=reject;});
        const metadata={width:video.videoWidth,height:video.videoHeight,seconds,audioTracks:mix.getAudioTracks().length,peaks,bytes:blob.size};
        URL.revokeObjectURL(url);
        const reader=new FileReader();
        const base64=await new Promise((resolve,reject)=>{
          reader.onload=()=>{
            const marker=';base64,';
            const start=reader.result.indexOf(marker);
            if(start<0) return reject(new Error('The recording data URL has no Base64 payload'));
            resolve(reader.result.slice(start+marker.length));
          };
          reader.onerror=reject;
          reader.readAsDataURL(blob);
        });
        return {base64,metadata};
      });
      assert.equal(result.metadata.audioTracks,1);
      assert.equal(result.metadata.width,1920);
      assert(result.metadata.peaks.impact>.03 && result.metadata.peaks.impact<1);
      const encoded=Buffer.from(result.base64,'base64');
      assert.equal(encoded.length,result.metadata.bytes);
      assert.equal(encoded.subarray(0,4).toString('hex'),'1a45dfa3');
      await writeFile(join(output,'Astral-Thunderfall.webm'),encoded);
      await writeFile(join(output,'video.json'),JSON.stringify(result.metadata,null,2));
      console.log(result.metadata);
    } else if(mode==='stills') {
      await shot('01-ready');
      let initialCast=true;
      for(const [file,phase,time] of [['02-charge','charge',1.06],['03-flight','flight',.22],['04-attach','attach',.045],
        ['05-tension','tension',.75],['06-impact','impact',.13],['07-aftermath','aftermath',.40]]) {
        await page.evaluate(([phase,time])=>sandboxQA.holdAt(phase,time),[phase,time]);
        if(initialCast) { await cast(); initialCast=false; }
        await wait(()=>sandboxQA.isHeld());
        await shot(file);
        if(phase==='impact') {
          for(const mode of ['single','off','multi']) {
            await page.evaluate(mode=>{
              const input=document.getElementById('bloom');
              input.value=mode;
              input.dispatchEvent(new Event('change'));
            },mode);
            await page.waitForFunction(mode=>sandboxQA.stats().render.bloom===mode,mode);
            if(mode!=='multi') await shot('bloom-'+mode);
          }
        }
      }
      await page.evaluate(()=>sandboxQA.resume());
      await wait(()=>sandboxQA.stats().casts===0);
      await page.waitForTimeout(950);
      await shot('08-persistent-damage');
      console.log(await read());
    } else {
      const gpu=await page.evaluate(()=>{
        const gl=document.getElementById('world').getContext('webgl2');
        const ex=gl.getExtension('WEBGL_debug_renderer_info');
        return {renderer:gl.getParameter(ex.UNMASKED_RENDERER_WEBGL),version:gl.getParameter(gl.VERSION),
          dpr:devicePixelRatio,agent:navigator.userAgent};
      });
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(460);
      await page.keyboard.up('KeyW');
      assert((await read()).player[2]<start.player[2]-.65,'W must move the wizard');
      await page.mouse.move(1000,670);
      await page.mouse.down();
      await page.mouse.move(1070,655,{steps:5});
      await page.mouse.up();
      assert.notDeepEqual((await read()).camera,start.camera);
      await page.keyboard.press('KeyR');
      await cast();
      await wait(()=>sandboxQA.stats().dischargeCount>=1&&sandboxQA.stats().casts===0);
      const warmed=await read();
      await page.evaluate(()=>sandboxQA.beginMeasure());
      for(let i=1;i<=10;i++) {
        await cast();
        const expected=warmed.dischargeCount+i;
        try {
          await page.waitForFunction(expected=>sandboxQA.stats().dischargeCount===expected&&sandboxQA.stats().casts===0,expected,{timeout:22000});
        } catch(error) {
          console.error('Consecutive cast',i,'expected discharge',expected,await read());
          throw error;
        }
      }
      const sequential=await read();
      const order=await page.evaluate(()=>sandboxQA.trace().filter(e=>e.id===2).map(e=>e.phase));
      assert.deepEqual(order,['anticipate','charge','flight','attach','tension','impact','aftermath']);
      const seqSamples=await page.evaluate(()=>sandboxQA.endMeasure());
      assert(sequential.physics.broken>15 && sequential.physics.dislodged>10);
      await page.keyboard.press('KeyR');
      await wait(()=>sandboxQA.stats().aim?.stone);
      await page.evaluate(()=>sandboxQA.beginMeasure());
      for(let i=0;i<3;i++) {
        await cast();
        await page.waitForTimeout(460);
      }
      await wait(()=>sandboxQA.stats().lights===3);
      await cast();
      assert.equal((await read()).casts,3);
      await wait(()=>sandboxQA.stats().lightPositions.some((a,i,list)=>list.some(b=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>2)));
      await wait(()=>sandboxQA.stats().dischargeCount===3&&sandboxQA.stats().casts===0);
      const overlap=await read();
      const overlapSamples=await page.evaluate(()=>sandboxQA.endMeasure());
      assert.equal(overlap.maxOverlap,3);
      assert.equal(overlap.rejects,1);
      assert(overlap.physics.dislodged>20);
      await page.waitForTimeout(2600);
      const settled=await read();
      assert(settled.physics.dislodged>=overlap.physics.dislodged);
      assert.equal(settled.render.geometries,overlap.render.geometries);
      assert.equal(settled.render.textures,overlap.render.textures);

      await page.locator('#settings > summary').click();
      const comparisons={};
      for(const bloom of ['single','off','multi']) {
        await page.locator('#bloom').selectOption(bloom);
        await page.waitForTimeout(300);
        await page.evaluate(()=>sandboxQA.beginMeasure());
        await page.waitForTimeout(1700);
        comparisons[bloom]=metrics(await page.evaluate(()=>sandboxQA.endMeasure()));
      }
      assert(comparisons.multi.calls.p50>comparisons.single.calls.p50);
      await page.locator('#motion').check();
      await page.locator('#reset').click();
      assert.equal((await read()).physics.broken,0);
      await page.setViewportSize({width:800,height:600});
      await wait(()=>sandboxQA.stats().render.width===800);
      await shot('sandbox-800x600');
      await page.evaluate(()=>sandboxQA.dispose());
      const result={gpu,start,sequential,overlap,settled,comparisons,errors,warnings,
        sequentialMetrics:metrics(seqSamples),sequentialActive:metrics(seqSamples.filter(s=>s.active>1)),
        overlapMetrics:metrics(overlapSamples),overlapActive:metrics(overlapSamples.filter(s=>s.active>1))};
      await writeFile(join(output,'measurements.json'),JSON.stringify(result,null,2));
      console.log(JSON.stringify({gpu,sequential:result.sequentialMetrics,overlap:result.overlapMetrics,errors,warnings},null,2));
    }
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
