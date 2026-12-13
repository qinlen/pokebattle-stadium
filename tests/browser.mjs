import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.LAB_URL ?? 'http://127.0.0.1:4173';
const output = resolve(process.env.LAB_ARTIFACTS ?? 'artifacts');
mkdirSync(output, { recursive: true });
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find(existsSync);
const browser = await chromium.launch({
  executablePath: chrome, headless: process.env.LAB_HEADED !== '1',
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(10_000);
const errors = [];
const gpuResults = {};
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('response', (response) => { if (!response.ok()) errors.push(`${response.status()} ${response.url()}`); });
page.on('requestfailed', (request) => errors.push(`${request.failure()?.errorText} ${request.url()}`));

const tab = (phase) => page.locator(`button[data-phase="${phase}"]`);
const read = () => page.evaluate(() => window.vfxLab.read());
const pixels = () => page.evaluate(() => window.vfxLab.capture());
const wait = (phase) => page.waitForFunction((wanted) => window.vfxLab.phase() === wanted, phase);
const paint = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const inspector = page.locator('#settings > summary');
async function comparePixels(reference, current) {
  return page.evaluate(async ({reference,current})=>{
    const bitmap=async(data)=>createImageBitmap(await (await fetch(data)).blob());
    const [before,after]=await Promise.all([bitmap(reference),bitmap(current)]);
    const canvas=new OffscreenCanvas(before.width,before.height);
    const context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(before,0,0);
    const a=context.getImageData(0,0,before.width,before.height).data;
    context.clearRect(0,0,canvas.width,canvas.height);
    context.drawImage(after,0,0);
    const b=context.getImageData(0,0,after.width,after.height).data;
    before.close();
    after.close();
    let max=0, total=0;
    for(let i=0;i<a.length;i++) {
      const delta=Math.abs(a[i]-b[i]);
      max=Math.max(max,delta);
      total+=delta;
    }
    return {max,mean:total/a.length};
  },{reference,current});
}
async function stage(phase) {
  await tab(phase).click();
  await wait(phase);
  await paint();
}

async function visualStages() {
  const moments = [
    ['01-beklenti','charge',.18],['02-birikim','charge',.58],['03-tam-yuk','charge',.98],
    ['04-salim','release',.64],['05-temas','impact',.077],['06-ikincil','impact',.85],['07-sonum','decay',.43],
  ];
  for (const [name,phase,value] of moments) {
    await page.evaluate(({phase,value})=>window.vfxLab.seek(phase,value),{phase,value});
    await wait(phase);
    await paint();
    await page.screenshot({path:resolve(output,`${name}.png`)});
  }
}
async function sample(page, mode, ms) {
  const { buckets, gpu }=await page.evaluate(async ({ mode, ms }) => {
    const lab = window.vfxLab;
    const buckets = {};
    const collect = (t, last) => {
      const phase = lab.phase();
      const state = lab.read();
      (buckets[phase] ??= []).push([t - last, state.cpu, state.calls, state.triangles]);
    };
    lab.reset();
    const start = await new Promise(requestAnimationFrame);
    lab.gpuSamples();
    lab.profile(true);
    if (mode === 'live') document.querySelector('#play').click();
    let last = start, observed = false;
    await new Promise((done) => {
      function sampleFrame(t) {
        const phase=lab.phase();
        if (phase !== 'idle') observed=true;
        collect(t, last);
        last = t;
        if (t - start < ms || (mode === 'live' && (!observed || phase !== 'idle') && t-start < 15000)) {
          requestAnimationFrame(sampleFrame);
        }
        else done();
      }
      requestAnimationFrame(sampleFrame);
    });
    lab.profile(false);
    await new Promise((done)=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    return { buckets, gpu:lab.gpuSamples() };
  }, { mode, ms });
  if (mode==='live') {
    const group=await page.locator('#look').inputValue();
    (gpuResults[group] ??= []).push(...gpu);
  }
  return buckets;
}
function summarize(buckets) {
  const q = (values, fraction) => {
    const sorted = values.toSorted((a, b) => a - b);
    return +sorted[Math.floor((sorted.length - 1) * fraction)].toFixed(2);
  };
  return Object.fromEntries(Object.entries(buckets).map(([phase, frames]) => [phase, {
    frames: frames.length, medianFrameMs: q(frames.map((f) => f[0]), .5), p95FrameMs: q(frames.map((f) => f[0]), .95),
    p99FrameMs: q(frames.map((f) => f[0]), .99), over60Budget: frames.filter((frame)=>frame[0]>16.67).length,
    p95CpuSubmissionMs: q(frames.map((f) => f[1]), .95), maxDrawCalls: Math.max(...frames.map((f) => f[2])),
    maxTriangles: Math.max(...frames.map((f) => f[3])),
  }]));
}

function gpuSummary(samples) {
  const groups={};
  for(const {phase,ms} of samples) (groups[phase] ??= []).push(ms);
  return Object.fromEntries(Object.entries(groups).map(([phase,values])=>{
    values.sort((a,b)=>a-b);
    return [phase,{frames:values.length,p95GpuMs:+values[Math.floor((values.length-1)*.95)].toFixed(2)}];
  }));
}

try {
  await page.goto(`${base}/?qa&scene=${process.env.LAB_SCENE ?? 'original'}`);
  await page.waitForFunction(() => window.vfxLab?.read().paints >= 5);
  await wait('idle');
  await inspector.click();
  await page.locator('#quality').selectOption(process.env.LAB_QUALITY ?? '2');
  await inspector.click();
  await visualStages();
  assert.deepEqual(errors, []);
  if (process.env.LAB_VISUAL_ONLY === '1') process.exitCode = 0;
  else await acceptance();
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}

async function acceptance() {
  await stage('release');
  const advancedPixels=await pixels();
  await inspector.click();
  const environment=await page.locator('#environment').inputValue();
  await page.locator('#environment').selectOption(environment==='neutral'?'original':'neutral');
  assert.notEqual(await pixels(),advancedPixels,'The neutral evaluation scene must change the rendered environment');
  await page.locator('#environment').selectOption(environment);
  await page.locator('#exposure').fill('0.74');
  assert.notEqual(await pixels(),advancedPixels,'Exposure must change HDR output');
  await page.locator('#exposure').fill('1.08');
  await page.locator('#look').selectOption('baseline');
  await inspector.click();
  assert.notEqual(await pixels(),advancedPixels,'The baseline and enhanced views must render differently');
  await page.screenshot({path:resolve(output,'08-temel-salim.png')});
  const baseline=await sample(page,'live',4070);
  await inspector.click();
  await page.locator('#look').selectOption('enhanced');
  await inspector.click();
  await stage('release');
  const repeatability=await comparePixels(advancedPixels,await pixels());
  assert.ok(repeatability.max<=2 && repeatability.mean<.005,
    `A fixed seed and phase must reproduce the canvas within rounding. Delta ${JSON.stringify(repeatability)}`);
  await page.screenshot({path:resolve(output,'09-gelismis-salim.png')});

  await inspector.click();
  const screenshot = page.waitForEvent('download');
  await page.locator('#snapshot').click();
  assert.match((await screenshot).suggestedFilename(),/^yildirim-release-193\.png$/);
  await page.locator('#target').selectOption('floor');
  await page.locator('#speed').selectOption('0.25');
  await page.locator('#camera').fill('24');
  await page.locator('#camera-reset').click();
  assert.equal(await page.locator('#camera').inputValue(),'0');
  await page.locator('#ambient').uncheck();
  const dimPixels=await pixels();
  await page.locator('#ambient').check();
  assert.notEqual(await pixels(),dimPixels,'The light switch must affect the scene');
  await inspector.click();
  await page.locator('#play').click();
  await wait('charge');
  await page.locator('#pause').click();
  const frozen=await read();
  await page.waitForFunction((count)=>window.vfxLab.read().paints>count+8,frozen.paints);
  assert.equal((await read()).tick,frozen.tick);
  await page.locator('#step').click();
  assert.equal((await read()).tick,frozen.tick+1);
  await inspector.click();
  await page.locator('#speed').selectOption('1');
  await page.locator('#restart').click();
  await inspector.click();
  await wait('impact');
  assert.equal((await read()).lastContact.type,'floor');
  assert.ok((await read()).lastContact.point[1]<.04);
  await wait('idle');
  await inspector.click();
  await page.locator('#target').selectOption('stone');
  await page.locator('#repeat').check();
  await inspector.click();
  await page.locator('#charge').fill('0.15');
  const prior=(await read()).hits;
  await page.locator('#play').click();
  await page.waitForFunction((n)=>window.vfxLab.read().hits>=n+2,prior);
  assert.equal((await read()).lastContact.type,'stone');
  await inspector.click();
  await page.locator('#repeat').uncheck();
  await inspector.click();
  await page.locator('#reset').click();
  await page.locator('#charge').fill('1');

  await stage('impact');
  const refracted = await pixels();
  await page.locator('#refraction').uncheck();
  await paint();
  assert.notEqual(await pixels(), refracted, 'Refraction must change canvas pixels');
  await page.locator('#refraction').check();
  const fullCharge = await pixels();
  await page.locator('#charge').fill('0.25');
  await paint();
  assert.notEqual(await pixels(), fullCharge, 'Charge must change impact pixels');
  await page.locator('#charge').fill('1');
  await page.locator('#scrub').fill('62');
  assert.equal(await page.locator('#scrub').inputValue(), '62');

  await page.locator('#embergen > summary').click();
  for (const id of ['cols', 'rows', 'frames']) await page.locator(`#${id}`).fill('3');
  await page.locator('#atlas-fps').fill('12');
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const context = canvas.getContext('2d');
    for (let x = 0; x < 3; x++) {
      context.fillStyle = ['#ffb543', '#40b59a', '#f273b1'][x];
      context.fillRect(4 + x * 16, 4, 8, 8);
    }
    return canvas.toDataURL().split(',')[1];
  });
  await stage('impact');
  const atlasBefore = await pixels();
  await page.locator('#atlas-file').setInputFiles({ name: 'qa-atlas.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(() => window.vfxLab.read().flipbooks === 1);
  assert.notEqual(await pixels(), atlasBefore, 'The flipbook must change canvas pixels');
  await page.locator('#cols').fill('5');
  await page.locator('#cols').press('Tab');
  await page.waitForFunction(() => window.vfxLab.read().flipbooks === 0);
  await page.locator('#clear-atlas').click();
  await page.locator('#embergen > summary').click();

  await page.mouse.click(720, 100);
  await page.keyboard.down('Space');
  await wait('charge');
  await page.waitForFunction(() => +document.querySelector('#scrub').value >= 25);
  const hits = (await read()).hits;
  await page.keyboard.up('Space');
  await wait('release');
  await wait('impact');
  assert.equal((await read()).hits, hits + 1);
  assert.ok((await read()).lastCharge > .24 && (await read()).lastCharge < .9);
  await wait('decay');
  await wait('idle');

  const cast = await page.locator('#cast').boundingBox();
  await page.mouse.move(cast.x + cast.width / 2, cast.y + cast.height / 2);
  await page.mouse.down();
  await wait('charge');
  await page.mouse.move(10, 10);
  await page.mouse.up();
  await wait('release');
  await page.keyboard.press('Escape');
  await wait('idle');

  const pool = await page.evaluate(async () => {
    const { LightningVfx } = await import('/vfx/lightning.js');
    const T = await import('three');
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera();
    const origin = new T.Vector3(0, 1, 0), target = new T.Vector3(2, 1, 0);
    const fx = new LightningVfx(scene, { capacity: 2 });
    let hits = 0, freed = 0;
    const effects = { origin, target, onImpact: () => { hits++; } };
    const a = fx.begin(effects), b = fx.begin(effects), overflow = fx.begin(effects);
    a.release();
    b.release();
    fx.update(3, camera, 900);
    const next = fx.begin(effects);
    a.cancel();
    scene.traverse((item) => item.geometry?.addEventListener('dispose', () => { freed++; }));
    const stable = next.phase === 'charge';
    fx.dispose();
    fx.dispose();
    return { full: overflow === null, hits, stable, detached: scene.children.length, freed };
  });
  assert.deepEqual(pool, { full: true, hits: 2, stable: true, detached: 0, freed: 26 });

  const clocks=await page.evaluate(async()=>{
    const {FixedClock,QualityGovernor}=await import('/vfx/advanced.js');
    const count=(hz)=>{
      const clock=new FixedClock();
      let ticks=0;
      for(let i=0;i<hz;i++) clock.consume(1/hz,()=>ticks++);
      return ticks;
    };
    const governor=new QualityGovernor();
    for(let i=0;i<22;i++) governor.sample(34);
    const slow=governor.level;
    for(let i=0;i<1300;i++) governor.sample(6.1);
    return { slow, fast:governor.level, clocks:[count(30),count(60),count(144)] };
  });
  assert.deepEqual(clocks,{ slow:1, fast:2, clocks:[120,120,120] });

  const idle = await sample(page, 'idle', 1300);
  const stable = await read();
  const live = {};
  for (let i = 0; i < 3; i++) {
    const report = await sample(page, 'live', 4050);
    for (const [phase, rows] of Object.entries(report)) (live[phase] ??= []).push(...rows);
    await wait('idle');
  }
  const end = await read();
  assert.equal(end.active, 0);
  assert.equal(end.hits - stable.hits, 3);
  assert.equal(end.geometries, stable.geometries, 'Replay must reuse uploaded geometries');
  assert.equal(end.textures, stable.textures, 'Replay must reuse uploaded textures');

  const video=await page.evaluate(async()=>{
    const canvas=document.querySelector('#stage');
    if (!canvas.captureStream || !window.MediaRecorder) return null;
    const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find((value)=>MediaRecorder.isTypeSupported(value));
    if (!type) return null;
    const stream=canvas.captureStream(60);
    const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5_000_000});
    const chunks=[];
    recorder.ondataavailable=(event)=>chunks.push(event.data);
    const finished=new Promise((done,reject)=>{recorder.onstop=done;recorder.onerror=reject;});
    recorder.start();
    document.querySelector('#play').click();
    await new Promise((done)=>setTimeout(done,4400));
    recorder.stop();
    await finished;
    stream.getTracks().forEach((track)=>track.stop());
    return new Promise((done,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>done(reader.result.split(',')[1]);
      reader.onerror=reject;
      reader.readAsDataURL(new Blob(chunks,{type}));
    });
  });
  if (video) writeFileSync(resolve(output,'yildirim-muhru.webm'),Buffer.from(video,'base64'));

  await page.setViewportSize({ width: 420, height: 820 });
  await stage('release');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 420);
  await page.screenshot({ path: resolve(output,'10-mobil-salim.png') });

  const result = { resolution: stable.buffer, browser: browser.version(), mode: process.env.LAB_HEADED === '1' ? 'headed' : 'headless',
    gpu: stable.gpu, gpuTimer:stable.gpuTimer, gpuByPhase:Object.fromEntries(Object.entries(gpuResults).map(([name,rows])=>[name,gpuSummary(rows)])),
    hdr: stable.hdr, environment:stable.environment,fixedQuality: stable.level, baseline: summarize(baseline), idle: summarize(idle),
    consecutiveCasts: summarize(live), pool, clocks, repeatability, video: Boolean(video),
    afterReplay: { geometries: end.geometries, textures: end.textures }, errors };
  assert.deepEqual(errors, []);
  await page.evaluate(() => window.vfxLab.dispose());
  writeFileSync(resolve(output, 'performans.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}


