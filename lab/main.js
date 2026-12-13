import * as T from 'three';
import { LightningVfx, durations, emberGenAtlas } from '../vfx/lightning.js';
import { FixedClock, QualityGovernor, qualityPresets } from '../vfx/advanced.js';
import { HdrPipeline } from '../vfx/pipeline.js';
import { createLabScene } from './scene.js';

const byId = (id) => document.getElementById(id);
const buttons = [...document.querySelectorAll('[data-phase]')];
const scrub = byId('scrub');
const stage = byId('stage');
const status = byId('status').querySelector('span');
const labels = { idle: 'Hazır', charge: 'Yüklenme', release: 'Salım', impact: 'Temas', decay: 'Sönüm' };
const moments = { charge: .82, release: .64, impact: .30, decay: .31 };
const query = new URLSearchParams(location.search);
const qa = query.has('qa');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
byId('shake').checked = !reducedMotion;

let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: stage, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  status.textContent = 'WebGL 2 başlatılamadı';
  for (const control of document.querySelectorAll('button,input,select')) control.disabled = true;
  throw error;
}
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.info.autoReset = false;
renderer.shadowMap.type=T.PCFShadowMap;

const world = createLabScene();
if (query.get('scene') === 'neutral') byId('environment').value='neutral';
if (query.get('quality') === 'reference') byId('quality').value='3';
const vfx = new LightningVfx(world.scene);
const pipeline = new HdrPipeline(renderer);
const clock = new FixedClock();
const governor = new QualityGovernor();
world.camera.layers.enable(1);
vfx.setEffectLayer(1);
const buffer = new T.Vector2();
const zero = new T.Vector3();
const events = new AbortController();
let active = null, automatic = false, holding = null, preview = null, impact = null;
let atlasTexture = null, imgUrl = null, fileVersion = 0;
let time = 0, last = 0, frame = 0, paints = 0, hits = 0, lastCharge = 0;
let lastContact = null;
let disposed = false, paused = false, tick = 0, lastMetrics = -1000;
let shadowPose = null, shadowAge = -1, hadNeutralShadows = false;
let drag = null;
const captureFrames = [];
const stats = { calls: 0, triangles: 0, cpu: 0, particles: 0, fps: 0, ms: 0 };
const gpuTimer = qa ? makeGpuTimer(renderer.getContext()) : null;

function makeGpuTimer(gl) {
  const extension=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!extension) return null;
  const free=Array.from({length:6},()=>gl.createQuery()).filter(Boolean);
  const waiting=[];
  const measurements=[];
  let armed=false, activeQuery=null;
  function collect() {
    const disjoint=gl.getParameter(extension.GPU_DISJOINT_EXT);
    if (disjoint) for (const item of waiting) item.valid=false;
    while(waiting.length && gl.getQueryParameter(waiting[0].query,gl.QUERY_RESULT_AVAILABLE)) {
      const {query,phase,valid}=waiting.shift();
      const ns=gl.getQueryParameter(query,gl.QUERY_RESULT);
      if (valid) measurements.push({phase,ms:ns/1e6});
      free.push(query);
    }
  }
  return {
    enable(value){ armed=value; },
    begin(phase){
      if (!armed) return;
      collect();
      const query=free.pop();
      if (!query) return;
      gl.beginQuery(extension.TIME_ELAPSED_EXT,query);
      activeQuery={query,phase,valid:true};
    },
    end(){
      if (!activeQuery) return;
      gl.endQuery(extension.TIME_ELAPSED_EXT);
      waiting.push(activeQuery);
      activeQuery=null;
    },
    drain(){ collect();return measurements.splice(0); },
    dispose(){ for(const query of [...free,...waiting.map((item)=>item.query)]) gl.deleteQuery(query); },
  };
}

function on(target, event, listener) {
  target.addEventListener(event, listener, { signal: events.signal });
}
function config() {
  return {
    origin: world.origin, target: byId('target').value === 'floor' ? world.floorTarget : world.target, resolveHit: world.resolveHit,
    seed: Math.round(Number(byId('seed').value)), branches: Number(byId('branches').value),
    shake: byId('shake').checked, refraction: byId('refraction').checked,
    onImpact: ({ point, hit, charge, elapsed }) => {
      hits++;
      lastCharge = charge;
      if (qa) lastContact={point:point.toArray(),type:hit?.ground ? 'floor' : hit?.object ? 'stone' : 'miss'};
      impact = { age: elapsed, charge, point, hit: Boolean(hit?.object) };
    },
  };
}
function resetCast() {
  vfx.reset();
  active = holding = preview = impact = null;
  automatic = false;
  world.displayImpact(-1);
}
function reset() {
  resetCast();
  clock.reset();
  time=0;
  tick=0;
  setPaused(false);
}
function begin(auto = false) {
  reset();
  active = vfx.begin(config());
  automatic = auto;
}
function seek(phase, value) {
  resetCast();
  const charge = Number(byId('charge').value);
  preview = { phase, value, charge };
  const args=config();
  vfx.seek(args, phase, value, charge);
  if (phase === 'impact' || phase === 'decay') {
    const hit = world.resolveHit(args.origin,args.target);
    impact = {
      age: durations[phase] * value + (phase === 'decay' ? durations.impact : 0),
      charge, point: hit?.point ?? args.target, hit: Boolean(hit?.object),
    };
  }
}
function setPaused(value) {
  paused=value;
  byId('pause').setAttribute('aria-pressed',String(value));
  byId('pause').textContent=value ? 'Sürdür' : 'Duraklat';
}

function simulate(dt) {
  time+=dt;
  tick++;
  if (impact) impact.age+=dt;
  const wasActive=active && active.phase !== 'idle';
  if (automatic && active?.phase === 'charge' && active.charge + 1e-8 >= Number(byId('charge').value)) {
    automatic=false;
    active.release();
  }
  vfx.advance(dt);
  if (wasActive && active.phase === 'idle' && byId('repeat').checked) {
    resetCast();
    time=0;
    active=vfx.begin(config());
    automatic=true;
  }
}

function stepOnce() {
  setPaused(true);
  if (!preview) {
    simulate(clock.step);
    return;
  }
  const {phase,value}=preview;
  const next=value+clock.step/durations[phase];
  const phases=Object.keys(durations);
  const after=phases[phases.indexOf(phase)+1];
  if (next<1) seek(phase,next);
  else if (after) seek(after,(next-1)*durations[phase]/durations[after]);
  else resetCast();
}
function syncUI() {
  const phase = preview?.phase ?? active?.phase ?? 'idle';
  const progress = Math.round((preview?.value ?? active?.progress ?? 0) * 100);
  if (byId('lab').dataset.phase !== phase) {
    byId('lab').dataset.phase = phase;
    status.textContent = labels[phase];
    for (const button of buttons) {
      if (button.dataset.phase === phase) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
  }
  if (Number(scrub.value) !== progress) scrub.value = progress;
  scrub.disabled = phase === 'idle';
}
function render(now) {
  const start = performance.now();
  const elapsed = Math.max(0, now-(last || now));
  last = now;
  if (!paused && !preview) clock.consume(Math.min(.075,elapsed/1000)*Number(byId('speed').value),simulate);
  const enhanced=byId('look').value==='enhanced';
  const neutral=byId('environment').value==='neutral';
  world.setEnvironment(neutral);
  renderer.shadowMap.enabled=neutral;
  renderer.shadowMap.autoUpdate=false;
  renderer.toneMappingExposure=Number(byId('exposure').value);
  if (enhanced && !paused && !preview) governor.sample(elapsed);
  const qualityValue=byId('quality').value;
  const quality=qualityPresets[qualityValue==='auto' ? governor.level : Number(qualityValue)];
  vfx.setQuality(quality,enhanced);
  const orbit=Number(byId('camera').value)*Math.PI/180;
  const illumination=byId('ambient').checked;
  const worldTime=preview ? 1.21 : time;
  world.update(worldTime,zero,orbit,illumination);
  renderer.getDrawingBufferSize(buffer);
  vfx.update(0,world.camera,buffer.y);
  if (impact) world.displayImpact(impact.age, impact.point, impact.charge, impact.hit, enhanced);
  const currentShadowPose=impact && impact.age<2.12 ? impact : null;
  const currentShadowAge=currentShadowPose?.age ?? -1;
  if (neutral && (!hadNeutralShadows || shadowPose!==currentShadowPose || shadowAge!==currentShadowAge)) {
    renderer.shadowMap.needsUpdate=true;
  }
  hadNeutralShadows=neutral;
  shadowPose=currentShadowPose;
  shadowAge=currentShadowAge;
  world.update(worldTime,vfx.feedback,orbit,illumination);
  renderer.info.reset();
  gpuTimer?.begin(preview?.phase ?? active?.phase ?? 'idle');
  try {
    if (enhanced) pipeline.render(renderer,world.scene,world.camera,vfx,{bloom:byId('bloom').checked ? .15 : 0,bloomScale:quality.bloomScale});
    else {
      vfx.prepareDepth(null,buffer,world.camera);
      vfx.render(renderer,world.scene,world.camera);
    }
  } finally {
    gpuTimer?.end();
  }
  stats.calls = renderer.info.render.calls;
  stats.triangles = renderer.info.render.triangles;
  stats.cpu = performance.now() - start;
  stats.particles=vfx.particleCount;
  stats.ms=stats.ms>0 ? stats.ms*.95+elapsed*.05 : elapsed;
  stats.fps=stats.ms>0 ? 1000/stats.ms : 0;
  if (captureFrames.length) {
    const png=stage.toDataURL();
    for (const done of captureFrames.splice(0)) done(png);
  }
  paints++;
  syncUI();
  if (now-lastMetrics>320) {
    lastMetrics=now;
    byId('metrics').value=
      `${stats.fps.toFixed(0)} FPS · ${stats.ms.toFixed(1)} ms · ${stats.calls} çizim · ${stats.particles} parçacık`;
  }
  frame = requestAnimationFrame(render);
}
function resize() {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(width, height, false);
  world.resize(width / Math.max(1, height));
}
function release() {
  if (holding === null) return;
  holding = null;
  active?.release();
}
const press = byId('cast');
on(press, 'pointerdown', (event) => {
  if (event.button !== 0 || holding !== null) return;
  event.preventDefault();
  press.setPointerCapture(event.pointerId);
  begin();
  holding = event.pointerId;
});
on(press, 'pointerup', (event) => { if (holding === event.pointerId) release(); });
for (const event of ['lostpointercapture', 'pointercancel']) {
  on(press, event, (e) => { if (holding === e.pointerId) reset(); });
}
on(press, 'click', (event) => { if (event.detail === 0 && holding === null && !active) begin(true); });
on(byId('play'), 'click', () => begin(true));
on(byId('restart'), 'click', () => begin(true));
on(byId('reset'), 'click', reset);
on(byId('pause'), 'click', () => setPaused(!paused));
on(byId('step'), 'click', stepOnce);
on(window, 'keydown', (event) => {
  if (event.code === 'Escape') reset();
  if (event.code !== 'Space' || event.repeat || event.target.closest('button,input,summary,select')) return;
  event.preventDefault();
  begin();
  holding = 'keyboard';
});
on(window, 'keyup', (event) => {
  if (event.code === 'Space' && holding === 'keyboard') release();
});
on(window, 'blur', () => { if (holding !== null) reset(); });
for (const button of buttons) {
  const phase = button.dataset.phase;
  on(button, 'click', () => seek(phase, moments[phase]));
}
on(scrub, 'input', () => {
  const phase = preview?.phase ?? active?.phase;
  if (phase && phase !== 'idle') seek(phase, Number(scrub.value) / 100);
});
for (const id of ['charge','branches','shake','refraction','seed','target','spell']) {
  on(byId(id), 'input', () => {
    byId('charge-value').value = `${Math.round(Number(byId('charge').value) * 100)}%`;
    if (preview) seek(preview.phase, preview.value);
  });
}
on(byId('camera-reset'),'click',()=>{ byId('camera').value='0'; });
on(stage,'pointerdown',(event)=>{
  if(event.button!==0) return;
  drag={id:event.pointerId,x:event.clientX,angle:Number(byId('camera').value)};
  stage.setPointerCapture(event.pointerId);
});
on(stage,'pointermove',(event)=>{
  if(drag?.id!==event.pointerId) return;
  byId('camera').value=Math.min(36,Math.max(-36,drag.angle+(event.clientX-drag.x)*.17));
});
on(stage,'lostpointercapture',()=>{drag=null;});
for (const id of ['settings','embergen']) {
  on(byId(id),'toggle',()=>{
    if (byId(id).open) byId(id==='settings'?'embergen':'settings').open=false;
  });
}
function capture() {
  return new Promise((resolve)=>{captureFrames.push(resolve);});
}
on(byId('snapshot'),'click',async()=>{
  const png=await capture();
  const link=document.createElement('a');
  link.href=png;
  link.download=`yildirim-${byId('lab').dataset.phase}-${byId('seed').value}.png`;
  link.click();
});
function syncAtlas() {
  if (!atlasTexture) return;
  try {
    const params = { columns: Number(byId('cols').value), rows: Number(byId('rows').value),
      frames: Number(byId('frames').value), fps: Number(byId('atlas-fps').value) };
    vfx.setAtlas(emberGenAtlas(atlasTexture, params));
    byId('atlas-status').value = `${params.frames} kare · ${params.fps} FPS`;
  } catch (error) {
    vfx.setAtlas(null);
    byId('atlas-status').value = error.message;
  }
}
function clearAtlas() {
  ++fileVersion;
  if (imgUrl) URL.revokeObjectURL(imgUrl);
  imgUrl = null;
  vfx.setAtlas(null);
  atlasTexture?.dispose();
  atlasTexture = null;
  byId('atlas-status').value = '';
}
on(byId('atlas-file'), 'change', async (event) => {
  const file = event.target.files[0];
  clearAtlas();
  gpuTimer?.dispose();
  if (!file) return;
  const version = fileVersion;
  const url = URL.createObjectURL(file);
  imgUrl = url;
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (version !== fileVersion) return;
    if (Math.max(img.width, img.height) > renderer.capabilities.maxTextureSize) {
      throw new Error('Atlas GPU’nun doku boyutu sınırını aşıyor.');
    }
    atlasTexture = new T.Texture(img);
    syncAtlas();
  } catch (error) {
    if (version === fileVersion) byId('atlas-status').value = error.message;
  } finally {
    URL.revokeObjectURL(url);
    if (imgUrl === url) imgUrl = null;
  }
});
for (const id of ['cols','rows','frames','atlas-fps']) on(byId(id), 'change', syncAtlas);
on(byId('clear-atlas'), 'click', () => { clearAtlas(); byId('atlas-file').value = ''; });

function dispose() {
  if (disposed) return;
  disposed = true;
  cancelAnimationFrame(frame);
  events.abort();
  clearAtlas();
  pipeline.dispose();
  vfx.dispose();
  world.dispose();
  renderer.dispose();
}
on(window, 'resize', resize);
on(window, 'pagehide', (event) => { if (!event.persisted) dispose(); });
resize();
if (qa) {
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  window.vfxLab = {
    phase: () => byId('lab').dataset.phase,
    seek, reset, dispose,
    capture, stepOnce,
    profile: (enabled)=>gpuTimer?.enable(enabled),
    gpuSamples: ()=>gpuTimer?.drain() ?? [],
    read: () => ({
      paints, hits, lastCharge, lastContact, tick, paused, ...stats, ...renderer.info.memory,
      hdr: pipeline.hdr, gpuTimer: Boolean(gpuTimer), environment:byId('environment').value,
      level: byId('quality').value==='auto' ? governor.level : Number(byId('quality').value),
      flipbooks: vfx.slots.filter(({ flipbook }) => flipbook.mesh.visible).length,
      active: vfx.slots.filter((cast) => cast.phase !== 'idle').length,
      gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      buffer: [buffer.x, buffer.y],
    }),
  };
}
frame = requestAnimationFrame(render);
