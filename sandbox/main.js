import * as T from 'three';
import { createLandscape, fieldLimit, groundHeight, spawn, towerCenter } from './terrain.js';
import { createWizard } from './wizard.js';
import { createPhysics } from './physics.js';
import { createThunderVfx } from './thunder-vfx.js';
import { createSandboxRenderer } from './render.js';
import { createThunderAudio } from './audio.js';
import { createDebrisDust } from './dust.js';

const timeline = [
  ['anticipate', 'Hazırlık', .48], ['charge', 'Yüklenme', 1.42], ['flight', 'Mızrak uçuşu', .52],
  ['attach', 'Temas', .31], ['tension', 'Yıldırım yaklaşıyor', .91],
  ['impact', 'Ana darbe', .84], ['aftermath', 'Artçı enerji', 1.68]
];
const fixedStep=1/120;
const cap=3;
const params=new URLSearchParams(location.search);
const qa=params.has('qa');
const el=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
const smooth=T.MathUtils.smoothstep;
const easing=(dt,rate)=>1-Math.exp(-dt*rate);
const vector=()=>new T.Vector3();
const timings=Object.fromEntries(timeline.map(([phase,,duration])=>[phase,duration]));

async function boot() {
  const canvas=el('world'), status=el('status'), castButton=el('cast');
  const scene=new T.Scene();
  const renderer=createSandboxRenderer(canvas);
  const camera=new T.PerspectiveCamera(53,1,.12,240);
  const audio=createThunderAudio();
  const landscape=createLandscape(scene);
  const wizard=createWizard(scene);
  const thunder=createThunderVfx(scene,{surfaceAt:groundHeight,storm:params.get('storm')==='1'});
  const dust=createDebrisDust(scene,groundHeight);
  const casts=[];
  const castLights=Array.from({length:cap},()=>{
    const light=new T.PointLight(0xc4d6ff,0,32,2);
    scene.add(light);
    return light;
  });
  const player=spawn.clone();
  const velocity=vector(), goal=vector(), input=vector(), playerStep=vector();
  const lookAt=vector(), eye=vector(), cameraBase=vector(), forward=vector(), right=vector();
  const ray=vector(), frameRecoil=vector();
  const keyboard=new Set();
  const trace=[];
  const measurements=[];
  let runMeasurements=false, lastGpuSample=-1;
  let lastTimestamp, simulationTime=0, carry=0, animationId, disposed=false;
  let serial=0, launched=0, landed=0, dischargeCount=0, rejects=0, maxOverlap=0;
  let contactCount=0, lastContactAudio=-10, frameGate=null, held=false;
  let yaw=Math.atan2(spawn.x-towerCenter.x,spawn.z-towerCenter.z), pitch=.017;
  let usedAim=false, pointer=null, aimHit;
  let reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hemi=new T.HemisphereLight(0xc7ddf3,0x777441,1.68);
  const sun=new T.DirectionalLight(0xffe4be,2.68);
  sun.position.set(-19,25,8);
  sun.target.position.set(0,0,-8);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-25,right:25,top:24,bottom:-26,near:.1,far:75});
  sun.shadow.bias=-.00024;
  sun.shadow.normalBias=.035;
  sun.shadow.radius=2.5;
  scene.add(hemi,sun,sun.target);

  const physics=await createPhysics(scene,{
    onContact({point,intensity}){
      contactCount++;
      dust.emit(point,clamp(intensity,0,1));
      if(simulationTime-lastContactAudio>.055) {
        audio.stone(intensity);
        lastContactAudio=simulationTime;
      }
      for(const cast of casts) {
        if (!cast.impactPoint || point.distanceToSquared(cast.impactPoint)>52) continue;
        if(cast.contacts.length>=8) cast.contacts.shift();
        cast.contacts.push(point.clone());
      }
    },
    onFracture({point,intensity,amount}){
      dust.emit(point,clamp(intensity,0,1),true);
      audio.stone(Math.max(.35, intensity, amount/22),true);
    }
  });

  function syncCamera(dt) {
    forward.set(-Math.sin(yaw),0,-Math.cos(yaw));
    right.set(Math.cos(yaw),0,-Math.sin(yaw));
    const distance=Number(el('distance').value);
    eye.copy(player).addScaledVector(forward,-distance).addScaledVector(right,distance*.27);
    eye.y+=1.94+distance*.105;
    eye.y=Math.max(eye.y,groundHeight(eye.x,eye.z)+.65);
    if(!usedAim) {
      lookAt.copy(player).addScaledVector(forward,17.8).addScaledVector(right,.68);
      lookAt.y=3.51+player.y+.035*distance;
    } else {
      lookAt.copy(player).addScaledVector(forward,18);
      lookAt.y=eye.y+Math.tan(pitch)*(18+distance);
    }
    frameRecoil.set(0,0,0);
    if(!reduce) {
      for(const cast of casts) {
        const t=cast.phaseTime;
        if(cast.phase==='impact') {
          const scale=.36*Math.exp(-t*6)*Math.exp(-cast.point.distanceTo(player)*.022);
          frameRecoil.x+=Math.sin(t*57+cast.seed)*scale;
          frameRecoil.y+=(.55*Math.sin(t*63)+.48)*scale;
          frameRecoil.z+=Math.cos(t*51)*scale*.41;
        } else if(cast.phase==='flight') {
          frameRecoil.z+=.16*Math.exp(-t*11);
        }
      }
      frameRecoil.clampLength(0,.55);
    }
    if(dt===0) cameraBase.copy(eye);
    else cameraBase.lerp(eye,easing(dt,10));
    camera.position.copy(cameraBase);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
    camera.getWorldDirection(ray);
    aimHit=physics.castRay(camera.position,ray,95);
    el('reticle').dataset.hit=aimHit?.stone ? 'stone' : 'ground';
    camera.position.add(frameRecoil);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
  }

  function emit(cast) {
    const phase=cast.phase;
    if(phase==='flight') {
      cast.initialHand.copy(wizard.hand);
      cast.origin.copy(wizard.hand);
      cast.spear.copy(wizard.hand);
      launched++;
    }
    if(phase==='attach') {
      cast.spear.copy(cast.point);
      cast.contacts.push(cast.point.clone());
      landed++;
      dust.emit(cast.point,.28);
    }
    if(phase==='impact') {
      cast.impactPoint=cast.point.clone();
      const result=physics.strike(cast.impactPoint,cast.seed,{radius:3.28,power:1.27,normal:cast.normal});
      if(result.amount===0) dust.emit(cast.impactPoint,.74,true);
      dischargeCount++;
    }
    audio.phase(phase,cast);
    if(qa) trace.push({id:cast.id,phase,time:simulationTime,stone:cast.hit.stone,point:cast.point.toArray()});
  }

  function createCast(fromButton=false) {
    if(casts.length>=cap || disposed) { rejects++; return false; }
    if(fromButton) void audio.unlock();
    const hit=aimHit ?? {
      point:player.clone().addScaledVector(forward,25),
      normal:new T.Vector3(0,1,0), stone:false, body:null
    };
    if(!aimHit) hit.point.y=groundHeight(hit.point.x,hit.point.z);
    const ownTimings={...timings};
    const cast={
      id:++serial, seed: 19759+serial*2311, age:0, phaseTime:0, phaseIndex:0,
      phase:timeline[0][0], phaseDuration:ownTimings[timeline[0][0]],
      timings:ownTimings, fullDuration:Object.values(ownTimings).reduce((sum,n)=>sum+n,0),
      origin:wizard.hand.clone(), hand:wizard.hand.clone(), spear:wizard.hand.clone(), initialHand:wizard.hand.clone(),
      point:hit.point.clone(), normal:hit.normal.clone(), hit, contacts:[], attachment:physics.attach(hit),
      light:castLights.find(light=>!casts.some(c=>c.light===light))
    };
    casts.push(cast);
    maxOverlap=Math.max(maxOverlap,casts.length);
    emit(cast);
    return true;
  }

  function updateSpell(cast,dt) {
    cast.hand.copy(wizard.hand);
    cast.age+=dt;
    cast.phaseTime+=dt;
    if(cast.attachment && !cast.impactPoint) cast.attachment(cast.point);
    while(cast.phaseTime>=cast.phaseDuration) {
      cast.phaseTime-=cast.phaseDuration;
      cast.phaseIndex++;
      if(cast.phaseIndex===timeline.length) {
        cast.light.intensity=0;
        return false;
      }
      cast.phase=timeline[cast.phaseIndex][0];
      cast.phaseDuration=cast.timings[cast.phase];
      emit(cast);
    }
    const u=clamp(cast.phaseTime/cast.phaseDuration,0,1);
    const light=cast.light;
    light.color.setHex(0xb4c9ff);
    light.distance=15;
    switch(cast.phase) {
      case 'anticipate':
      case 'charge':
        light.position.copy(cast.hand);
        light.intensity=cast.phase==='charge' ? 2+31*u*u+5*Math.sin(cast.age*39)*u : u*2;
        light.distance=10;
        break;
      case 'flight':
        cast.spear.lerpVectors(cast.initialHand,cast.point,Math.pow(u,.94));
        cast.spear.y+=Math.sin(u*Math.PI)*1.20;
        light.position.copy(cast.spear);
        light.intensity=26;
        break;
      case 'attach':
      case 'tension':
        light.position.copy(cast.point).addScaledVector(cast.normal,.45);
        light.intensity=cast.phase==='tension' ? 14+50*u*u+9*Math.sin(cast.age*58)*u : 9+42*Math.exp(-u*8);
        break;
      case 'impact':
        light.position.copy(cast.impactPoint).addScaledVector(cast.normal,.58);
        light.position.y+=1.35;
        light.distance=39;
        light.intensity=7+260*Math.exp(-u*8.8)+67*Math.max(0,Math.sin(u*23))*Math.exp(-u*3.7);
        light.color.setHex(0xccd7ff);
        break;
      default:
        light.position.copy(cast.impactPoint);
        light.position.y+=.45;
        light.intensity=9*(1-u)*(1+Math.sin(cast.age*38)*.46);
    }
    return true;
  }

  function step(dt) {
    simulationTime+=dt;
    const longitudinal=Number(keyboard.has('KeyW')||keyboard.has('ArrowUp'))-Number(keyboard.has('KeyS')||keyboard.has('ArrowDown'));
    const lateral=Number(keyboard.has('KeyD')||keyboard.has('ArrowRight'))-Number(keyboard.has('KeyA')||keyboard.has('ArrowLeft'));
    input.copy(forward).multiplyScalar(longitudinal).addScaledVector(right,lateral).normalize();
    const current=casts.at(-1);
    const drawing=current && (current.phase==='anticipate' || current.phase==='charge');
    const movementSpeed=keyboard.has('ShiftLeft') ? 6.8 : 4.25;
    goal.copy(input).multiplyScalar(movementSpeed*(drawing?.56:1));
    velocity.lerp(goal,easing(dt,13));
    playerStep.copy(velocity).multiplyScalar(dt);
    if(velocity.lengthSq()>.0001 || Math.abs(player.y-groundHeight(player.x,player.z))>.025) {
      playerStep.x=clamp(player.x+playerStep.x,-fieldLimit,fieldLimit)-player.x;
      playerStep.z=clamp(player.z+playerStep.z,-47,22)-player.z;
      physics.playerMove(player,playerStep);
    }
    wizard.animate(dt,simulationTime,player,velocity,drawing ? current.point : null,current);
    for(let index=casts.length-1;index>=0;index--) {
      if(!updateSpell(casts[index],dt)) casts.splice(index,1);
    }
    physics.step(dt);
    dust.step(dt);
  }

  function updateHud() {
    const active=casts.at(-1);
    const label=active ? timeline[active.phaseIndex][1]+(casts.length>1?' · '+casts.length+' atış':'') : 'Hazır';
    if(status.textContent!==label) status.textContent=label;
    castButton.disabled=casts.length===cap;
    el('progress').style.setProperty('--progress', (active ? 100*active.age/active.fullDuration : 0)+'%');
  }

  function loop(timestamp) {
    if(disposed) return;
    const cpuStart=performance.now();
    const interval=lastTimestamp===undefined ? 0 : timestamp-lastTimestamp;
    lastTimestamp=timestamp;
    const real=Math.min(interval*.001,.12);
    if(!held) carry+=real;
    let physicsMs=0;
    while(!held && carry>=fixedStep) {
      step(fixedStep);
      physicsMs+=physics.stats().ms;
      carry-=fixedStep;
      if(frameGate && casts.some(cast=>cast.phase===frameGate.phase && cast.phaseTime>=frameGate.time)) held=true;
    }
    syncCamera(real);
    landscape.update(simulationTime);
    thunder.update(casts,simulationTime);
    dust.sync(canvas.height,camera);
    updateHud();
    renderer.render(scene,camera);
    if(runMeasurements && interval>0) {
      const render=renderer.stats();
      const freshGpu=lastGpuSample!==render.gpuSampleId;
      lastGpuSample=render.gpuSampleId;
      measurements.push({interval,cpu:performance.now()-cpuStart,physics:physicsMs,gpu:freshGpu?render.gpuMs:null,
        calls:render.drawCalls,active:physics.stats().active,casts:casts.length});
    }
    animationId=requestAnimationFrame(loop);
  }

  function reset() {
    casts.length=0;
    for(const light of castLights) light.intensity=0;
    physics.reset();
    audio.reset();
    dust.reset();
    thunder.update(casts,simulationTime);
    player.copy(spawn);
    player.y=groundHeight(player.x,player.z);
    velocity.set(0,0,0);
    usedAim=false;
    yaw=Math.atan2(spawn.x-towerCenter.x,spawn.z-towerCenter.z);
    pitch=.017;
    syncCamera(0);
    wizard.animate(.2,simulationTime,player,velocity,towerCenter,null);
    serial=0;
    contactCount=0;
    lastContactAudio=-10;
    launched=0;
    landed=0;
    dischargeCount=0;
    rejects=0;
    maxOverlap=0;
    trace.length=0;
    held=false;
    frameGate=null;
  }
  const eventScope=new AbortController();
  const listen=(target,event,handler,options={})=>target.addEventListener(event,handler,{signal:eventScope.signal,...options});
  function resize() {
    const bounds=canvas.getBoundingClientRect();
    camera.aspect=bounds.width/bounds.height;
    camera.updateProjectionMatrix();
    renderer.resize(Math.round(bounds.width),Math.round(bounds.height),Math.min(devicePixelRatio,1.5));
  }
  listen(window,'resize',resize);
  listen(window,'keydown',e=>{
    if(e.target.closest?.('button,input,select,summary,a')) return;
    if(e.code.startsWith('Arrow') || e.code==='Space') e.preventDefault();
    keyboard.add(e.code);
    if(e.repeat) return;
    if(e.code==='Space') createCast(true);
    if(e.code==='KeyR') reset();
  });
  listen(window,'keyup',e=>keyboard.delete(e.code));
  listen(window,'blur',()=>keyboard.clear());
  listen(canvas,'contextmenu',e=>e.preventDefault());
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0 && e.button!==2) return;
    pointer={id:e.pointerId, x:e.clientX, y:e.clientY, distance:0, click:e.button===0};
    canvas.setPointerCapture(e.pointerId);
    void audio.unlock();
  });
  listen(canvas,'pointermove',e=>{
    if(pointer?.id!==e.pointerId) return;
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    pointer.x=e.clientX;
    pointer.y=e.clientY;
    pointer.distance+=Math.hypot(dx,dy);
    if(pointer.distance<4) return;
    if(!usedAim) pitch=Math.atan2(lookAt.y-eye.y,lookAt.distanceTo(eye));
    usedAim=true;
    yaw-=dx*.0062;
    pitch=clamp(pitch+dy*.0049,-.65,.53);
  });
  listen(canvas,'pointerup',e=>{
    if(pointer?.id!==e.pointerId) return;
    if(pointer.click && pointer.distance<5) createCast(true);
    pointer=null;
  });
  listen(canvas,'pointercancel',()=>{pointer=null;});
  listen(canvas,'wheel',e=>{
    e.preventDefault();
    el('distance').value=clamp(Number(el('distance').value)+Math.sign(e.deltaY)*.53,5,14);
  },{passive:false});
  listen(castButton,'click',()=>createCast(true));
  listen(el('reset'),'click',reset);
  listen(el('volume'),'input',e=>audio.setVolume(Number(e.target.value)));
  listen(el('exposure'),'input',e=>renderer.setExposure(Number(e.target.value)));
  listen(el('bloom'),'change',e=>renderer.setBloom(e.target.value));
  listen(el('motion'),'change',e=>{reduce=e.target.checked;});
  el('motion').checked=reduce;
  audio.setVolume(Number(el('volume').value));
  for(const [phase,label,duration] of timeline) {
    const l=document.createElement('label'), field=document.createElement('input');
    l.textContent=label+' (sn)';
    field.type='number';
    field.min='.1';
    field.max='6';
    field.step='.01';
    field.value=duration;
    field.id='time-'+phase;
    listen(field,'change',()=>{
      timings[phase]=Number.isFinite(field.valueAsNumber) ? clamp(field.valueAsNumber,.1,6) : duration;
      field.value=timings[phase];
    });
    l.append(field);
    el('timings').append(l);
  }

  function dispose() {
    if(disposed) return;
    disposed=true;
    runMeasurements=false;
    cancelAnimationFrame(animationId);
    eventScope.abort();
    audio.dispose();
    dust.dispose();
    thunder.dispose();
    physics.dispose();
    wizard.dispose();
    landscape.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  }
  listen(window,'pagehide',e=>{if(!e.persisted) dispose();});
  if(qa) window.sandboxQA={
    stats:()=>({casts:casts.length,lights:castLights.filter(light=>light.intensity>0).length,launched,landed,dischargeCount,
      rejects,maxOverlap,contactCount,sim:simulationTime,player:player.toArray(),camera:camera.position.toArray(),
      lightPositions:castLights.filter(light=>light.intensity>0).map(light=>light.position.toArray()),
      aim:aimHit && {stone:aimHit.stone,point:aimHit.point.toArray()},phases:casts.map(cast=>[cast.phase,cast.phaseTime]),
      physics:physics.stats(),render:renderer.stats(),vfx:thunder.stats()}),
    trace:()=>trace.slice(), reset, dispose,
    holdAt(phase,time){frameGate={phase,time};held=false;carry=0;},
    isHeld:()=>held,
    resume(){frameGate=null;held=false;},
    beginMeasure(){measurements.length=0;runMeasurements=true;},
    endMeasure(){runMeasurements=false;return measurements.slice();},
    capture(){
      const stream=canvas.captureStream(60);
      const audioStream=audio.captureStream();
      for(const track of audioStream?.getAudioTracks() ?? []) stream.addTrack(track);
      return stream;
    }
  };
  resize();
  reset();
  castButton.disabled=false;
  animationId=requestAnimationFrame(loop);
}

boot().catch(error=>{
  console.error(error);
  el('status').textContent='Sahne başlatılamadı';
});
