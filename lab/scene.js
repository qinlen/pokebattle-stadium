import * as T from 'three';
import { clamp, noise, random } from '../vfx/primitives.js';
import { createEvaluation, weatheredStone } from './evaluation.js';

const rng = random(9020);
const TAU = Math.PI * 2;
const dummy = new T.Object3D();

function stone(color, scale = 4) {
  const material = new T.MeshStandardMaterial({ color, roughness: .94, flatShading: true });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <project_vertex>', `
        vec4 stonePosition=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          stonePosition=instanceMatrix*stonePosition;
        #endif
        vRock=(modelMatrix*stonePosition).xyz;
        #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRock;
      ${noise.replaceAll('noise', 'rockNoise').replaceAll('hash', 'rockHash')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 rock=vRock.xz*.78+vec2(vRock.y*.91,-vRock.y*.61);
        float mineral=rockNoise(rock*${scale.toFixed(2)})*.54+rockNoise(rock*${(scale*4.6).toFixed(2)})*.29+
          rockNoise(rock*${(scale*19.0).toFixed(2)})*.17;
        float strata=sin(vRock.y*19.0+vRock.x*5.0+mineral*6.0);
        diffuseColor.rgb*=.42+mineral*.98+strata*.07;`);
  };
  material.customProgramCacheKey = () => `rock-${scale}`;
  return material;
}

function blockBatch(scene, geometry, material, layout) {
  const batch = new T.InstancedMesh(geometry, material, layout.length);
  const color = new T.Color();
  layout.forEach(([x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, shade = 1], i) => {
    dummy.position.set(x,y,z);
    dummy.rotation.set(rx,ry,rz);
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    batch.setMatrixAt(i,dummy.matrix);
    batch.setColorAt(i,color.setRGB(shade * (1.00 + (i % 7 === 0 ? .11 : 0)),shade*.98,shade*1.07));
  });
  scene.add(batch);
  return batch;
}

function shard(radius, height, seed) {
  const randomize = random(seed);
  const g = new T.CylinderGeometry(radius * .76, radius, height, 6, 3);
  const pos = g.attributes.position;
  const shifts = Array.from({ length: 4 }, () => [randomize()*.38-.19,randomize()*.26-.13,randomize()*.29+.88]);
  for (let i = 0; i < pos.count; i++) {
    const [x,y,z] = [pos.getX(i),pos.getY(i),pos.getZ(i)];
    const band = Math.min(3, Math.max(0, Math.round((y/height+.5)*3)));
    const [dx,dz,s] = shifts[band];
    const tilt = (Math.abs(x)+Math.abs(z) > .01 ? Math.cos(Math.atan2(z,x)*3+seed)*.10 : 0);
    pos.setXYZ(i,x*s+dx,y+(band >= 2 ? x*.28+z*.14+tilt : 0),z*s+dz);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function sky(scene) {
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { uHorizon: {value:scene.fog.color} },
    vertexShader: /* glsl */`
      varying vec3 vSky;
      void main() { vSky=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uHorizon;
      varying vec3 vSky;
      ${noise}
      void main() {
        vec3 d=normalize(vSky);
        vec2 uv=d.xy/(.65+abs(d.z));
        float clouds=noise(uv*4.1)*.46+noise(uv*9.3+2.0)*.24+noise(uv*21.0)*.18+noise(uv*46.0-3.0)*.12;
        float sweep=smoothstep(.04,.69,clouds+uv.y*.33);
        float horizon=exp(-abs(d.y-.14)*5.4);
        float moon=pow(max(0.0,dot(d,normalize(vec3(-.39,.46,-1.0)))),36.0)*.59;
        vec3 c=mix(vec3(.015,.014,.023),vec3(.078,.066,.102),sweep*horizon+.20);
        c+=moon*vec3(.065,.057,.078)*(.29+clouds);
        gl_FragColor=vec4(mix(uHorizon,c,smoothstep(-.025,.32,d.y)),1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const globe = new T.Mesh(new T.SphereGeometry(58, 24, 16), material);
  globe.renderOrder = -8;
  scene.add(globe);
  return globe;
}

export function createLabScene() {
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x393342, .048);
  const originalBackdrop=[sky(scene)];
  const camera = new T.PerspectiveCamera(39, 1, .2, 115);
  const eye = new T.Vector3(), lookAt = new T.Vector3(0, 1.65, -.65);
  const lighting = new T.DirectionalLight(0xa8a3d7, 2.15);
  lighting.position.set(-4, 9, -6);
  const hemisphere = new T.HemisphereLight(0xaaa0b9, 0x322333, 1.43);
  scene.add(lighting, hemisphere);

  const floor = new T.Mesh(new T.BoxGeometry(105, .25, 105), stone(0x24222d, 7));
  floor.position.set(0, -.21, -11);
  scene.add(floor);
  originalBackdrop.push(floor);
  const masonry = stone(0x44404b, 5);
  const paving = [];
  for (let z = 0; z < 19; z++) {
    for (let x = 0; x < 19; x++) {
      const far = Math.hypot((x-9)*.82,(z-11)*.73);
      if (rng() < .11 + .46 * clamp((far-4)/7)) continue;
      paving.push([(x-9)*.82+(z%2)*.41+(rng()-.5)*.05,-.06-rng()*.014,(z-11)*.73,
        .77-rng()*.08,.13,.67-rng()*.08,0,(rng()-.5)*.16,0,.54+rng()*.53]);
    }
  }
  const box = new T.BoxGeometry();
  originalBackdrop.push(blockBatch(scene, box, masonry, paving));

  const walls = [];
  for (const [x,z,h] of [[-9,-9,5.1],[-7.4,-12,6.2],[-3,-14,5.8],[3.3,-14.7,4.5],[7.1,-11,6.9],[9.2,-8.2,4.7]]) {
    const base = .79 + rng()*.33;
    walls.push([x,.17,z,1.72,.34,1.57], [x,.52,z,1.38,.38,1.31]);
    for (let y = .91; y < h; y += .56) {
      walls.push([x+(rng()-.5)*.10,y,z,base+(rng()-.5)*.16,.53,base,0,(rng()-.5)*.22,(rng()-.5)*.08,.63+rng()*.30]);
      if (rng() > .84) walls.push([x-.65,y-.12,z+.07,.54,.39,.62,0,0,.16,.73]);
    }
    walls.push([x,h+.16,z,base*1.22,.28,base*1.25,0,0,.07,.70]);
  }
  for (const [center,z,r,spring] of [[0,-14.3,3.23,4.16],[-6.4,-17,2.35,3.66],[7.4,-19.4,3.4,4.2]]) {
    for (let j=0;j<25;j++) {
      const a=Math.PI*j/24;
      if ((j > 8 && j < 13 && center < 0) || (j > 2 && j < 6 && center > 5)) continue;
      walls.push([center+Math.cos(a)*r,spring+Math.sin(a)*r*1.24,z,.68,.48,.83,0,0,a,.60+rng()*.31]);
    }
  }
  for (let i=0;i<160;i++) {
    const x=(rng()-.5)*37, z=rng()*-26+3;
    if (Math.abs(x)<5.4 && z>-5) continue;
    const size=.14+rng()*.44;
    walls.push([x,.06+size*.16,z,size*(1.18+rng()),size*.54,size,.29,rng()*TAU,.38,.53+rng()*.35]);
  }
  originalBackdrop.push(blockBatch(scene, box, stone(0x4d4553, 2.7), walls));

  const sourceX = -3.67, sourceZ = .52, targetX = 3.45, targetZ = -.53;
  const origin = new T.Vector3(sourceX, 1.77, sourceZ);
  const target = new T.Vector3(targetX, 1.94, targetZ);
  const floorTarget = new T.Vector3(2.50, .024, 1.04);
  const altar = new T.Group();
  altar.position.set(sourceX, 0, sourceZ);
  scene.add(altar);
  for (const [rt, rb, h, y] of [[1.24,1.38,.21,.11],[1.11,1.21,.18,.295],[.79,.95,.32,.53],[.93,.79,.17,.77]]) {
    const part = new T.Mesh(new T.CylinderGeometry(rt,rb,h,8), masonry);
    part.rotation.y = Math.PI/8;
    part.position.y = y;
    altar.add(part);
  }
  const iron = new T.MeshStandardMaterial({ color: 0x62566c, metalness: .72, roughness: .43, flatShading: true });
  const patina = new T.MeshStandardMaterial({ color: 0x917151, metalness: .59, roughness: .43 });
  for (let i=0;i<7;i++) {
    const a=i*TAU/7;
    const ring = new T.Mesh(new T.BoxGeometry(.10,.044,.13),patina);
    ring.position.set(.80*Math.cos(a),.878,.80*Math.sin(a));
    ring.rotation.y = -a;
    altar.add(ring);
  }
  const holder = new T.Mesh(new T.CylinderGeometry(.24,.39,.29,7),iron);
  holder.position.y=1.02;
  altar.add(holder);
  const core = new T.Mesh(shard(.26,.94,21),stone(0x40364d,6));
  core.position.y=1.43;
  core.rotation.z=-.16;
  altar.add(core);
  for (let i=0;i<4;i++) {
    const a=i*TAU/4+.23;
    const tooth=new T.Mesh(new T.ConeGeometry(.13,.68,4),iron);
    tooth.position.set(Math.cos(a)*.37,1.22,Math.sin(a)*.37);
    tooth.rotation.set(-Math.sin(a)*.25,0,Math.cos(a)*.25);
    altar.add(tooth);
  }

  const targetStand = new T.Mesh(new T.CylinderGeometry(.99,1.21,.25,7),masonry);
  targetStand.position.set(targetX,.13,targetZ);
  scene.add(targetStand);
  const targetStone = new T.Mesh(shard(.76,2.86,804),stone(0x39333e,5.6));
  targetStone.position.set(targetX,1.66,targetZ);
  targetStone.rotation.y=.36;
  scene.add(targetStone);
  for (let i=0;i<4;i++) {
    const rubble = new T.Mesh(shard(.20+rng()*.22,.5+rng()*.47,31+i),masonry);
    const a=i*TAU/4+.30;
    rubble.position.set(targetX+Math.cos(a)*.87,.29,targetZ+Math.sin(a)*.87);
    rubble.rotation.set(.36,rng()*TAU,.40);
    scene.add(rubble);
  }
  scene.updateMatrixWorld(true);

  const candle = new T.MeshStandardMaterial({ color: 0xb67852, emissive: 0xff9340, emissiveIntensity: 2.2 });
  const candles = [];
  const flames = [];
  const lanterns = [];
  for (const [x,z,spread] of [[-5.3,-.85,1.5],[4.85,-.47,1],[-5.9,-6.5,1.7],[5.5,-8.7,1.6],[-7.8,1.2,.7],[7.4,1.8,1]]) {
    if (lanterns.length < 4) {
      const light = new T.PointLight(0xffa354, 12, 6, 2);
      light.position.set(x,.57,z);
      scene.add(light);
      lanterns.push(light);
    }
    for(let i=0;i<5;i++){
      const a=rng()*TAU, d=(.08+rng()*.44)*spread, h=.075+rng()*.15;
      const cx=x+Math.cos(a)*d, cz=z+Math.sin(a)*d;
      candles.push([cx,h*.50,cz,.056,h,.052,0,0,0,.9]);
      flames.push([cx,h+.038,cz,1,1.4+rng()*.8,1,0,a,0,.9]);
    }
  }
  originalBackdrop.push(blockBatch(scene, box, stone(0xa17e64, 8), candles));
  originalBackdrop.push(blockBatch(scene, new T.TetrahedronGeometry(.04,0), candle, flames));

  const raycaster = new T.Raycaster();
  const direction = new T.Vector3();
  function resolveHit(from, aim) {
    direction.subVectors(aim,from);
    const distance=direction.length();
    if (distance < .001) return null;
    raycaster.far=distance+.05;
    raycaster.set(from,direction.normalize());
    targetStone.updateMatrixWorld(true);
    const hit = raycaster.intersectObject(targetStone)[0];
    return hit ? { point: hit.point, object: targetStone } : aim.y < .04 ? { point: aim.clone(), ground: true } : null;
  }

  const debris = new T.InstancedMesh(shard(.18,.51,628),stone(0x4b3d50, 4), 28);
  debris.frustumCulled=false;
  debris.visible=false;
  scene.add(debris);
  const trajectory = Array.from({length:debris.count}, (_, i) => {
    const a=i*2.399+rng(), speed=.65+rng()*4.3;
    return { x:Math.cos(a)*speed,z:Math.sin(a)*speed, lift:.6+rng()*2.25, size:.27+rng()*.71, spin:(rng()-.5)*18,
      delay:(i%8)*.009, wall:i%4===0 };
  });
  const scarLayout=[];
  for(let i=0;i<8;i++){
    const a=i*2.399, length=.52+rng()*1.30;
    let px=0,pz=0;
    for(let j=1;j<=5;j++){
      const jitter=(rng()-.5)*.19;
      const x=Math.cos(a)*j/5*length+Math.sin(a)*jitter, z=Math.sin(a)*j/5*length-Math.cos(a)*jitter;
      const w=(.023-.003*j)*(i%3===0?1.4:1);
      const d=Math.hypot(x-px,z-pz);
      const dx=(z-pz)/d*w,dz=(px-x)/d*w;
      scarLayout.push(px+dx,.019,pz+dz,px-dx,.019,pz-dz,x+dx,.019,z+dz,
        x+dx,.019,z+dz,px-dx,.019,pz-dz,x-dx,.019,z-dz);
      px=x; pz=z;
    }
  }
  const scarGeometry=new T.BufferGeometry();
  scarGeometry.setAttribute('position',new T.Float32BufferAttribute(scarLayout,3));
  const scar=new T.Mesh(scarGeometry,new T.ShaderMaterial({
    uniforms:{uAge:{value:0},uPower:{value:0}},
    vertexShader:`varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      varying vec3 vP; uniform float uAge,uPower;
      ${noise}
      void main(){
        float n=noise(vP.xz*27.0);
        float glow=exp(-uAge*1.55)*uPower*(.44+.56*n);
        vec3 c=mix(vec3(.018,.008,.024),vec3(.91,.27,.15),glow);
        gl_FragColor=vec4(c,uPower*(1.0-smoothstep(1.3,2.12,uAge))*(.59+.41*n));
        #include <colorspace_fragment>
      }`,
    transparent:true,side:T.DoubleSide,depthWrite:false,
  }));
  scar.visible=false;
  scar.renderOrder=3;
  scene.add(scar);
  const evaluation=createEvaluation(scene,origin,target);
  const originalMonolith=targetStone.material;
  const evaluationMonolith=weatheredStone(0x686874,3.93);
  const originalDebris=debris.material;
  const evaluationDebris=weatheredStone(0x86817e,4.20);
  const shadowFixtures=[altar,targetStand,targetStone,debris];
  let neutral=false;

  function setEnvironment(evaluate) {
    if (neutral===evaluate) return;
    neutral=evaluate;
    for(const object of originalBackdrop) object.visible=!neutral;
    evaluation.stage.visible=evaluation.key.visible=evaluation.fill.visible=neutral;
    lighting.visible=hemisphere.visible=!neutral;
    for(const light of lanterns) light.visible=!neutral;
    scene.fog.color.set(neutral ? evaluation.fogColor : 0x393342);
    scene.fog.density=neutral ? .032 : .048;
    targetStone.material=neutral ? evaluationMonolith : originalMonolith;
    debris.material=neutral ? evaluationDebris : originalDebris;
    for(const root of shadowFixtures) root.traverse((object)=>{
      if (object.isMesh) object.castShadow=object.receiveShadow=neutral;
    });
  }

  function displayImpact(t, point = target, energy = 1, hitTarget = true, enhanced = false) {
    debris.visible=t>=0 && t<2.12;
    scar.visible=debris.visible && !enhanced;
    const strain = hitTarget && debris.visible ? energy*Math.exp(-t*5)*Math.sin(t*38) : 0;
    targetStone.rotation.z=strain*(enhanced ? .136 : .078);
    targetStone.position.x=targetX+strain*(enhanced ? .24 : .17);
    if (!debris.visible) return;
    scar.position.set(point.x,0,point.z);
    scar.material.uniforms.uAge.value=t;
    scar.material.uniforms.uPower.value=energy;
    debris.count=Math.floor(trajectory.length*(.45+.55*energy));
    for(let i=0;i<debris.count;i++){
      const { x,z,lift,size,spin,delay,wall }=trajectory[i];
      const local=enhanced ? Math.max(0,t-delay) : t;
      const y0=enhanced ? hitTarget && wall ? point.y*.87 : .12+i*.006 : Math.min(point.y,.63)+i*.004;
      const gravity=10.5, impulse=lift*(enhanced ? 1.28+.49*energy : 1);
      const hit=(impulse+Math.sqrt(impulse*impulse+2*gravity*y0))/gravity;
      const bt=Math.max(0,local-hit);
      const bounce=Math.max(0,(gravity*hit-impulse)*.28*bt-gravity*bt*bt*.5);
      const slide=(1-Math.exp(-local*2.2))/2.2*(.53+energy*(enhanced ? 1.06 : .63));
      dummy.position.set(point.x+x*slide,Math.max(.04,y0+impulse*local-.5*gravity*local*local)+bounce,point.z+z*slide);
      dummy.rotation.set(local*spin,i+local*spin*.58,local*spin*.95);
      const visible=enhanced ? Number(t>=delay) : .67;
      dummy.scale.setScalar(size*visible*(1-.84*clamp((t-1.54)/.58)));
      dummy.updateMatrix();
      debris.setMatrixAt(i,dummy.matrix);
    }
    debris.instanceMatrix.needsUpdate=true;
  }

  function resize(aspect) {
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    const distance = 12 + Math.max(0, 1.33 - aspect) * 11.5 + Math.max(0, .86 - aspect) * 15;
    eye.set(.30, 5.25 + Math.max(0, 1.15 - aspect) * 2, distance);
  }

  function update(time, feedback, angle = 0, illumination = true) {
    camera.position.copy(eye).applyAxisAngle(T.Object3D.DEFAULT_UP,angle).add(feedback);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
    lighting.intensity=illumination ? 2.15 : .46;
    hemisphere.intensity=illumination ? 1.43 : .68;
    evaluation.key.intensity=illumination ? 2.52 : .52;
    evaluation.fill.intensity=illumination ? 1.07 : .61;
    for(let i=0;i<lanterns.length;i++) lanterns[i].intensity=illumination ? 11+.9*Math.sin(time*7+i*9)+.7*Math.sin(time*13+i*7) : 0;
  }

  function dispose() {
    const geometry = new Set(), material = new Set();
    for (const skin of [originalMonolith,evaluationMonolith,originalDebris,evaluationDebris]) material.add(skin);
    scene.traverse((item) => {
      if (item.geometry) geometry.add(item.geometry);
      if (item.material) material.add(item.material);
      item.dispose?.();
    });
    for (const g of geometry) g.dispose();
    for (const m of material) m.dispose();
    scene.clear();
  }

  return { scene,camera,origin,target,floorTarget,resolveHit,resize,update,setEnvironment,displayImpact,dispose };
}
