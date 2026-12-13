import * as T from 'three';
import { createStormRegions } from './storm.js';

const PI = Math.PI;
const TAU = PI * 2;
const UP = new T.Vector3(0, 1, 0);
const FORWARD = new T.Vector3(0, 0, 1);
const WHITE = new T.Color(1, .98, .86);
const ICE = new T.Color(.035, .42, 1.5);
const ASTRAL = new T.Color(.36, .094, 1.25);
const AMBER = new T.Color(1.20, .44, .076);
const MAX_CASTS = 3;
const MAX_NODES = 3500;
const MAX_SPARKS = 1100;

const saturate = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const t = saturate(x); return t * t * (3 - 2 * t); };
const pulse = (x, center, width) => Math.exp(-(((x - center) / width) ** 2));

function hash(seed, id) {
  let n = (seed ^ Math.imul(id + 1, 0x9e3779b9)) >>> 0;
  n = Math.imul(n ^ n >>> 16, 0x21f0aaad);
  n = Math.imul(n ^ n >>> 15, 0x735a2d97);
  return ((n ^ n >>> 15) >>> 0) / 4294967296;
}

function signed(seed, id) { return hash(seed, id) * 2 - 1; }
const nodes = (length) => Array.from({ length }, () => new T.Vector3());

class DischargeBatch {
  constructor(scene) {
    this.scene = scene;
    const geometry = new T.BufferGeometry();
    this.position = new T.BufferAttribute(new Float32Array(MAX_NODES * 6), 3).setUsage(T.DynamicDrawUsage);
    this.tangent = new T.BufferAttribute(new Float32Array(MAX_NODES * 6), 3).setUsage(T.DynamicDrawUsage);
    this.route = new T.BufferAttribute(new Float32Array(MAX_NODES * 8), 4).setUsage(T.DynamicDrawUsage);
    this.tint = new T.BufferAttribute(new Float32Array(MAX_NODES * 6), 3).setUsage(T.DynamicDrawUsage);
    this.index = new T.BufferAttribute(new Uint16Array(MAX_NODES * 6), 1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('aTangent', this.tangent);
    geometry.setAttribute('aRoute', this.route);
    geometry.setAttribute('aTint', this.tint);
    geometry.setIndex(this.index);
    geometry.setDrawRange(0, 0);
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec3 aTangent, aTint;
        attribute vec4 aRoute;
        varying vec3 vTint;
        varying vec3 vRoute;
        void main() {
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          vec3 direction = normalize(mat3(modelViewMatrix) * aTangent);
          vec3 right = normalize(cross(direction, normalize(-view.xyz)) + vec3(.00001));
          float width = max(aRoute.x, -view.z * .0015);
          view.xyz += right * aRoute.y * width;
          gl_Position = projectionMatrix * view;
          vRoute = aRoute.yzw;
          vTint = aTint;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vTint;
        varying vec3 vRoute;
        void main() {
          float d = abs(vRoute.x);
          float aa = min(.20, fwidth(vRoute.x) * .64);
          float whiteWidth = vRoute.z + aa;
          float core = exp(-pow(d / whiteWidth, 2.0)) * vRoute.z / whiteWidth;
          float plasma = exp(-pow(d / .34, 2.0));
          float corona = pow(max(0.0, 1.0 - d), 2.6);
          vec3 radiance = (vec3(2.43, 2.9, 3.30) * core + vTint * (plasma * .72 + corona * .66)) * vRoute.y;
          gl_FragColor = vec4(radiance, 1.0);
        }
      `,
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.direction = new T.Vector3();
    this.start();
    scene.add(this.mesh);
  }

  start() { this.count = this.indices = this.paths = 0; }

  path(points, count, progress, width, strength, tint, seed, travel = -1, core = .13) {
    if (progress < .02 || strength < .009 || this.count + count > MAX_NODES) return;
    const end = count - 1;
    const span = end * saturate(progress);
    const last = Math.ceil(span);
    for (let i = 0; i <= last; i++) {
      const f = Math.min(i, span);
      const s = f / end;
      const a = points[Math.floor(f)];
      const b = points[Math.ceil(f)];
      const k = f % 1;
      this.direction.subVectors(points[Math.min(end, i + 1)], points[Math.max(0, i - 1)]).normalize();
      const detail = .86 + .10 * Math.sin(s * 29 + seed * .1) + .11 * Math.cos(s * 58 - seed);
      const root = 1 - .55 * Math.pow(s, 1.5);
      const surge = travel < 0 ? 1 : .53 + .86 * pulse(s, travel, .16);
      const energy = strength * surge * (.77 + .23 * Math.sin(s * PI)) * (i === last && progress < .98 ? .32 : 1);
      for (let side = 0; side < 2; side++) {
        const v = (this.count + i) * 2 + side;
        this.position.setXYZ(v, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
        this.tangent.setXYZ(v, this.direction.x, this.direction.y, this.direction.z);
        this.route.setXYZW(v, width * detail * root, 2 * side - 1, energy, core);
        this.tint.setXYZ(v, tint.r, tint.g, tint.b);
      }
      if (i === last) continue;
      const v = (this.count + i) * 2;
      const index = this.index.array;
      index[this.indices++] = v;
      index[this.indices++] = v + 1;
      index[this.indices++] = v + 2;
      index[this.indices++] = v + 1;
      index[this.indices++] = v + 3;
      index[this.indices++] = v + 2;
    }
    this.count += last + 1;
    this.paths++;
  }

  flush() {
    this.mesh.visible = this.indices > 0;
    this.mesh.geometry.setDrawRange(0, this.indices);
    if (!this.indices) return;
    updateAttribute(this.position, this.count * 6);
    updateAttribute(this.tangent, this.count * 6);
    updateAttribute(this.route, this.count * 8);
    updateAttribute(this.tint, this.count * 6);
    updateAttribute(this.index, this.indices);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function updateAttribute(attribute, components) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, components);
  attribute.needsUpdate = true;
}

class Sparks {
  constructor(scene) {
    this.scene = scene;
    this.position = new T.BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3).setUsage(T.DynamicDrawUsage);
    this.tint = new T.BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3).setUsage(T.DynamicDrawUsage);
    this.style = new T.BufferAttribute(new Float32Array(MAX_SPARKS * 2), 2).setUsage(T.DynamicDrawUsage);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('aTint', this.tint);
    geometry.setAttribute('aStyle', this.style);
    geometry.setDrawRange(0, 0);
    this.mesh = new T.Points(geometry, new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      uniforms: { uHeight: { value: 1080 } },
      vertexShader: /* glsl */ `
        uniform float uHeight;
        attribute vec3 aTint;
        attribute vec2 aStyle;
        varying vec3 vColor;
        varying float vEnergy;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          gl_PointSize = clamp(aStyle.x * uHeight * projectionMatrix[1][1] / max(.3, -p.z), 1.5, 54.0);
          vColor = aTint;
          vEnergy = aStyle.y;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vEnergy;
        void main() {
          vec2 p = (gl_PointCoord - .5) * 2.0;
          float r = dot(p,p);
          float core = exp(-r * 18.0);
          float mist = exp(-r * 4.0) * (1.0 - smoothstep(.62, 1.0, r));
          gl_FragColor = vec4((vec3(1.9, 2.0, 2.3) * core + vColor * mist) * vEnergy, 1.0);
        }
      `,
    }));
    const size = new T.Vector2();
    this.mesh.onBeforeRender = (renderer) => {
      renderer.getDrawingBufferSize(size);
      this.mesh.material.uniforms.uHeight.value = size.y;
    };
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 21;
    this.count = 0;
    scene.add(this.mesh);
  }

  add(x, y, z, size, energy, tint) {
    if (energy < .015 || this.count >= MAX_SPARKS) return;
    const index = this.count++;
    this.position.setXYZ(index, x, y, z);
    this.tint.setXYZ(index, tint.r, tint.g, tint.b);
    this.style.setXY(index, size, energy);
  }

  flush() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.setDrawRange(0, this.count);
    if (!this.count) return;
    updateAttribute(this.position, this.count * 3);
    updateAttribute(this.tint, this.count * 3);
    updateAttribute(this.style, this.count * 2);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function spearGeometry() {
  const points = [];
  const ring = (radius, y) => Array.from({ length: 4 }, (_, i) => {
    const angle = i * PI / 2 + PI / 4;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });
  const tip = [0, .17, 0];
  const shoulder = ring(.16, -.53);
  const heel = ring(.045, -.75);
  const tail = ring(.023, -1.63);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    points.push(...shoulder[i], ...tip, ...shoulder[j]);
    points.push(...shoulder[i], ...shoulder[j], ...heel[i], ...shoulder[j], ...heel[j], ...heel[i]);
    points.push(...heel[i], ...heel[j], ...tail[i], ...heel[j], ...tail[j], ...tail[i]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.computeVertexNormals();
  return geo;
}

function createSpear() {
  return new T.ShaderMaterial({
    uniforms: { uEnergy: { value: 0 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vPos, vNormal, vEye;
      void main() {
        vPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        vEye = normalize(-v.xyz);
        gl_Position = projectionMatrix * v;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uEnergy, uTime;
      varying vec3 vPos, vNormal, vEye;
      void main() {
        float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vEye))), 2.2);
        float run = .52 + .48 * sin(vPos.y * 53.0 - uTime * 31.0 + vPos.x * 67.0);
        float vein = pow(.5 + .5 * sin(vPos.x * 103.0 + vPos.y * 10.0 - vPos.z * 83.0), 7.0);
        vec3 surface = vec3(.047, .22, .61) + vec3(.15, .49, 1.66) * edge;
        vec3 arcs = vec3(.88, 1.41, 2.18) * (run * vein * .44 + pow(edge, 4.0) * .60);
        gl_FragColor = vec4((surface + arcs) * uEnergy, 1.0);
      }
    `,
  });
}

function sampleHeight(surfaceAt, x, z) {
  const result = surfaceAt(x, z);
  return typeof result === 'number' ? result : result?.y ?? 0;
}

export function createThunderVfx(scene, { surfaceAt = () => 0, storm = false } = {}) {
  const stormRegions = storm ? createStormRegions(scene, MAX_CASTS) : null;
  const electric = new DischargeBatch(scene);
  const sparks = new Sparks(scene);
  const spearModel = spearGeometry();
  const spears = Array.from({ length: MAX_CASTS }, () => {
    const mesh = new T.Mesh(spearModel, createSpear());
    mesh.renderOrder = 19;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const primary = nodes(39);
  const secondary = nodes(14);
  const tertiary = nodes(7);
  const right = new T.Vector3();
  const binormal = new T.Vector3();
  const branchRight = new T.Vector3();
  const branchBinormal = new T.Vector3();
  const along = new T.Vector3();
  const end = new T.Vector3();
  const start = new T.Vector3();
  const axis = new T.Vector3();
  const hand = new T.Vector3();
  const chargeCenter = new T.Vector3();
  const projectileTip = new T.Vector3();
  const boltEntry = new T.Vector3();
  const ground = new T.Vector3();
  const face = new T.Vector3();

  function writeChannel(buffer, first, last, count, seed, jitter, age) {
    along.subVectors(last, first).normalize();
    right.crossVectors(along, Math.abs(along.y) < .92 ? UP : FORWARD).normalize();
    binormal.crossVectors(along, right);
    buffer[0].copy(first);
    buffer[count - 1].copy(last);
    for (let i = 1; i < count - 1; i++) {
      const s = i / (count - 1);
      const taper = Math.sin(s * PI) ** .62;
      const mean = .72 * Math.sin(s * 11.4 + seed % 37) + .25 * Math.sin(s * 31.5 - seed % 13);
      const high = .26 * signed(seed, i) + .105 * Math.sin(age * 23 + i * 1.96);
      const z = .49 * Math.sin(s * 17.7 + seed % 29) + .37 * signed(seed, i + 68) + .13 * Math.sin(age * 28 - i * 1.39);
      buffer[i].lerpVectors(first, last, s)
        .addScaledVector(right, (mean + high) * taper * jitter)
        .addScaledVector(binormal, z * taper * jitter);
    }
  }

  function branchLife(seed, id, age, onset = 0) {
    const beat = .39 + hash(seed, id + 219) * .42;
    const life = beat * (.48 + hash(seed, id + 189) * .43);
    const clock = age + beat * hash(seed, id + 246) - onset;
    const cycle = Math.floor(clock / beat);
    const t = clock - cycle * beat;
    if (clock < 0 || t > life) return null;
    return { cycle, growth: ease(t / (life * .48)), power: ease(t / .044) * (1 - ease((t / life - .51) / .49)) };
  }

  function growBranches(seed, age, power, length, pathSize, groundward, count) {
    branchRight.copy(right);
    branchBinormal.copy(binormal);
    for (let id = 0; id < count; id++) {
      const life = branchLife(seed, id, age, id * .011);
      if (!life || life.power < .021) continue;
      const phaseSeed = seed ^ Math.imul(id + 1, 317539) ^ Math.imul(life.cycle + 1, 6037);
      const junction = 1 + Math.floor(hash(seed, id + 211) * (pathSize - 3));
      const root = primary[junction];
      const azimuth = hash(seed, id + 262) * TAU + signed(phaseSeed, 9) * .72;
      const reach = length * (.19 + .81 * hash(phaseSeed, 23)) * (.46 + .57 * Math.sin(junction / pathSize * PI));
      end.copy(root).addScaledVector(branchRight, Math.cos(azimuth) * reach).addScaledVector(branchBinormal, Math.sin(azimuth) * reach);
      end.y += reach * (groundward ? -.66 : signed(phaseSeed, 26) * .36);
      const segmentCount = groundward ? 11 : 8;
      writeChannel(secondary, root, end, segmentCount, phaseSeed, reach * .29, age);
      electric.path(secondary, segmentCount, life.growth, .19 + reach * .03, power * life.power * (.22 + hash(seed, id + 283) * .36), id % 3 === 0 ? ASTRAL : ICE, phaseSeed, life.growth * 1.1, .092);
      if (life.growth < .65 || id % 3 === 2 || reach < .75) continue;
      const fork = secondary[3 + Math.floor(hash(phaseSeed, 35) * 2)];
      const forkAngle = azimuth + 1.22 * Math.sign(signed(phaseSeed, 57));
      end.copy(fork).addScaledVector(branchRight, Math.cos(forkAngle) * reach * .48).addScaledVector(branchBinormal, Math.sin(forkAngle) * reach * .48);
      end.y += groundward ? -reach * .45 : reach * .22;
      writeChannel(tertiary, fork, end, 7, phaseSeed ^ 14699, reach * .16, age);
      electric.path(tertiary, 7, ease((life.growth - .62) / .38), .125, power * life.power * .25, ICE, phaseSeed ^ 23, -1, .08);
    }
  }

  function coronaLoops(seed, elapsed, age, power) {
    for (let i = 0; i < 11; i++) {
      const cycle = branchLife(seed ^ 16369, i, elapsed, i * .014);
      if (!cycle) continue;
      const startAt = 2 + i * 3;
      const endAt = Math.min(38, startAt + 3 + ((i + cycle.cycle) % 4));
      const key = seed ^ (i + 1) * 31291 ^ (cycle.cycle + 1) * 4139;
      writeChannel(secondary, primary[startAt], primary[endAt], 11, key, .32 + .81 * hash(key, 72), age);
      electric.path(secondary, 11, cycle.growth, .155, power * cycle.power * .41, i % 2 ? ICE : ASTRAL, key, cycle.growth, .09);
    }
  }

  function chargeField(cast, p, age, spear) {
    const seed = cast.seed;
    const amount = cast.phase === 'anticipate' ? .16 * ease(p) : .16 + .84 * ease(p);
    hand.copy(cast.hand ?? cast.origin);
    axis.subVectors(cast.point, hand).normalize();
    chargeCenter.copy(hand).addScaledVector(axis, .42 + amount * .62);
    chargeCenter.y += .12 + amount * .16;
    const speed = age * (3.9 + amount * 2.2);
    for (let i = 0; i < 77; i++) {
      const interval = .62 + hash(seed, i) * .76;
      const t = ((age + hash(seed, i + 810) * interval) % interval) / interval;
      const visible = ease(t * 8) * (1 - ease((t - .80) * 5));
      const azimuth = hash(seed, i + 81) * TAU + speed * (.54 + hash(seed, i + 177));
      const radius = (1 - t) * (1.5 + amount * .65) * (.43 + hash(seed, i + 316) * .66) + .035;
      if (i / 76 > amount + .10) continue;
      const y = signed(seed, i + 257) * radius * .82;
      const color = i % 7 === 0 ? AMBER : i % 3 === 0 ? ASTRAL : ICE;
      sparks.add(chargeCenter.x + Math.cos(azimuth) * radius, chargeCenter.y + y, chargeCenter.z + Math.sin(azimuth) * radius, .025 + .045 * hash(seed, i + 701), visible * (.24 + amount * .84), color);
    }
    sparks.add(chargeCenter.x, chargeCenter.y, chargeCenter.z, .26 + amount * .69, amount * 2.15, ICE);
    for (let orbit = 0; orbit < 5; orbit++) {
      const phase = branchLife(seed, orbit + 40, age, orbit * .08);
      if (!phase) continue;
      const tilt = .49 + orbit * 1.44;
      const radius = (.64 + orbit * .18) * (.61 + amount * .39);
      for (let i = 0; i < 12; i++) {
        const s = i / 11;
        const angle = speed * (.76 + orbit * .16) + orbit * 2.41 + s * (1.48 + orbit * .2);
        const r = radius * (1 - s * .33) * (.95 + .05 * signed(seed ^ orbit, i));
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        secondary[i].set(chargeCenter.x + x * Math.cos(tilt), chargeCenter.y + y, chargeCenter.z + x * Math.sin(tilt));
      }
      electric.path(secondary, 12, phase.growth, .082 + amount * .058, phase.power * amount * .73, orbit % 2 ? ICE : ASTRAL, seed + orbit,
        phase.growth * .9, .09);
    }
    if (amount < .31) return;
    end.copy(chargeCenter).addScaledVector(axis, (.69 + amount * .6) * ease((amount - .31) / .69));
    const formed = ease((amount - .31) / .69);
    drawSpear(spear, end, axis, .36 + .92 * formed, (.25 + formed * 1.12) * amount, age);
    start.copy(hand);
    writeChannel(primary, start, end, 12, seed ^ 961, .31 * amount, age);
    electric.path(primary, 12, 1, .16, formed * .79, ICE, seed, (age * 2.84) % 1);
  }

  function drawSpear(mesh, at, direction, scale, power, age) {
    mesh.visible = true;
    mesh.position.copy(at);
    mesh.quaternion.setFromUnitVectors(UP, direction);
    mesh.rotateY(age * 3.8);
    mesh.scale.setScalar(scale);
    mesh.material.uniforms.uEnergy.value = power;
    mesh.material.uniforms.uTime.value = age;
  }

  function projectile(cast, p, age, spear) {
    const seed = cast.seed;
    const position = cast.spear ?? cast.point;
    const source = cast.initialHand ?? cast.origin ?? cast.hand;
    axis.subVectors(cast.point, source);
    const flightDistance = Math.max(axis.length(), .01);
    const ignition = (1 - p) ** 4;
    const at = projectileTip.copy(position).addScaledVector(axis, 2.33 * ignition / flightDistance);
    at.y += .28 * ignition;
    axis.y += 1.20 * PI * Math.cos(PI * p);
    axis.normalize();
    drawSpear(spear, at, axis, 1.3, 1.64, age);
    start.copy(at).addScaledVector(axis, -2.25 - 2.9 * ease(p));
    writeChannel(primary, start, at, 28, seed ^ 743, .34 + .34 * p, age);
    electric.path(primary, 28, 1, .22, .86, ICE, seed, .95);
    growBranches(seed ^ 120, age, .76, .78, 28, false, 9);
    sparks.add(at.x, at.y, at.z, .40, 2.65, ICE);
  }

  function chargeAttachment(cast, p, age, spear) {
    const at = cast.point;
    const seed = cast.seed;
    const origin = cast.initialHand ?? cast.origin ?? cast.hand;
    axis.subVectors(at, origin).normalize();
    const tension = cast.phase === 'tension';
    const charge = tension ? .49 + .51 * ease(p) : .29 + .2 * ease(p);
    const hit = tension ? 0 : Math.exp(-cast.phaseTime * 18);
    drawSpear(spear, at, axis, 1.27 - charge * .24, glideEnergy(age, charge) + hit * .47, age);
    sparks.add(at.x, at.y, at.z, .31 + charge * .61, charge * 1.62 + 2.2 * hit, ICE);
    face.copy(cast.normal ?? FORWARD).normalize();
    for (let i = 0; i < 9; i++) {
      const life = branchLife(seed ^ 262, i, age, i * .032);
      if (!life) continue;
      const branchSeed = seed ^ Math.imul(i + 1, 1889) ^ Math.imul(life.cycle, 2143);
      const radius = (.27 + .95 * charge) * (.34 + hash(branchSeed, 142) * .98);
      const angle = (i / 9) * TAU + signed(branchSeed, 72) * .23;
      right.crossVectors(face, Math.abs(face.y) < .94 ? UP : FORWARD).normalize();
      binormal.crossVectors(face, right);
      end.copy(at).addScaledVector(right, Math.cos(angle) * radius).addScaledVector(binormal, Math.sin(angle) * radius).addScaledVector(face, .08);
      writeChannel(secondary, at, end, 10, branchSeed, .22 + radius * .21, age);
      for (let node = 0; node < 10; node++) {
        const relative = (secondary[node].x - at.x) * face.x + (secondary[node].y - at.y) * face.y + (secondary[node].z - at.z) * face.z;
        secondary[node].addScaledVector(face, Math.max(0, .065 - relative));
      }
      electric.path(secondary, 10, life.growth, .135 + charge * .059, life.power * (.19 + 1.12 * charge) + hit * .3, i % 3 === 0 ? ASTRAL : ICE, branchSeed, life.growth);
    }
    if (tension && p > .37) {
      for (let i = 0; i < 4; i++) {
        const life = branchLife(seed ^ 387, i, age, i * .064);
        if (!life) continue;
        const branchSeed = seed ^ Math.imul(i + 1, 317) ^ Math.imul(life.cycle, 6271);
        end.copy(at).addScaledVector(UP, 1.44 + 3.55 * hash(branchSeed, 4) * charge);
        end.x += signed(branchSeed, 38) * 2.4;
        end.z += signed(branchSeed, 81) * 2.4;
        writeChannel(secondary, at, end, 13, branchSeed, 1.02 * charge, age);
        electric.path(secondary, 13, life.growth, .15, life.power * ease((p - .37) / .63) * .89, ICE, branchSeed, life.growth);
      }
    }
    const remaining = cast.phaseDuration - cast.phaseTime;
    if (tension && remaining < .079) {
      const leader = ease(1 - remaining / .079);
      mainRoute(seed, at, age);
      electric.path(primary, 39, leader, .29, .89 * leader, ICE, seed, leader, .11);
    }
  }

  function glideEnergy(age, charge) {
    return .47 + .62 * charge + .13 * Math.sin(age * 43) + .17 * Math.sin(age * 18.7 + Math.sin(age * 7.3));
  }

  function surfaceDischarge(cast, center, elapsed) {
    const seed = cast.seed ^ 74851;
    ground.copy(center);
    ground.y = sampleHeight(surfaceAt, ground.x, ground.z) + .06;
    face.copy(cast.normal ?? FORWARD).normalize();
    const radius = 2.8 + 5.7 * (1 - Math.exp(-elapsed * 2.2));
    const persistence = Math.exp(-elapsed * 1.48);
    if (center.y - ground.y > .42 && persistence > .036) {
      // The initial route hugs the struck face before joining the terrain network.
      end.copy(ground).addScaledVector(face, .48);
      end.y = sampleHeight(surfaceAt, end.x, end.z) + .063;
      start.copy(center).addScaledVector(face, .12);
      writeChannel(primary, start, end, 17, seed, .39, elapsed);
      for (let i = 0; i < 17; i++) {
        const d = (primary[i].x - center.x) * face.x + (primary[i].z - center.z) * face.z;
        if (d < .096) primary[i].addScaledVector(face, .096 - d);
      }
      electric.path(primary, 17, ease(elapsed * 6.2), .28, persistence * 1.45, ICE, seed, (elapsed * 1.78) % 1);
      ground.copy(end);
    }
    for (let i = 0; i < 17; i++) {
      const lifespan = .21 + hash(seed, i + 346) * 1.2;
      const startAt = .024 + i * .026;
      const localAge = elapsed - startAt;
      const repeated = branchLife(seed ^ 1533, i, elapsed * .72, .23 + i * .022);
      const initial = (1 - ease((localAge - .17) / lifespan)) * ease(localAge * 16);
      const strength = Math.max(initial * 1.43, (repeated?.power ?? 0) * persistence * .66);
      if (strength < .035) continue;
      const angle = (i + hash(seed, i + 180) * .78) / 17 * TAU;
      const r = radius * (.46 + .57 * hash(seed, i + 634));
      const branchSeed = seed ^ Math.imul(i + 1, 16381);
      for (let node = 0; node < 14; node++) {
        const s = node / 13;
        const offset = Math.sin(s * PI) * (signed(branchSeed, node + 28) * .49 + .38 * Math.sin(s * 15.3 + i));
        const x = ground.x + Math.cos(angle + offset) * r * s;
        const z = ground.z + Math.sin(angle + offset) * r * s;
        secondary[node].set(x, sampleHeight(surfaceAt, x, z) + .065 + Math.sin(s * PI) * .035, z);
      }
      const progress = ease(localAge * 3.18) * (.7 + .3 * (repeated?.growth ?? 1));
      electric.path(secondary, 14, progress, .19, strength, i % 4 === 0 ? ASTRAL : ICE, branchSeed, (elapsed * 2.2 + i * .1) % 1, .15);
      if (progress < .68 || i % 3 === 1) continue;
      const root = secondary[6];
      tertiary[0].copy(root);
      for (let node = 1; node < 7; node++) {
        const s = node / 6;
        const yaw = angle + signed(branchSeed, 33) * 1.57 + signed(branchSeed, node + 84) * .25;
        const x = root.x + Math.cos(yaw) * r * .32 * s;
        const z = root.z + Math.sin(yaw) * r * .32 * s;
        tertiary[node].set(x, sampleHeight(surfaceAt, x, z) + .068, z);
      }
      electric.path(tertiary, 7, ease((progress - .63) / .37), .125, strength * .46, ICE, branchSeed ^ 732, -1, .10);
    }
  }

  function contacts(cast, center, age, strength) {
    const points = cast.contacts;
    if (!points?.length) return;
    for (let i = 0; i < Math.min(points.length, 9); i++) {
      const contact = points[i].point ?? points[i];
      if (contact.distanceToSquared(center) < .15 || contact.distanceToSquared(center) > 74) continue;
      const key = cast.seed ^ Math.imul(i + 29, 28731);
      const startAt = i * .043;
      const phase = branchLife(key, i, age * .84, startAt);
      if (!phase) continue;
      writeChannel(secondary, center, contact, 10, key, .27, age);
      for (let index = 1; index < 10; index++) {
        const point = secondary[index];
        point.y = Math.max(point.y, sampleHeight(surfaceAt, point.x, point.z) + .063);
      }
      electric.path(secondary, 10, phase.growth, .16, phase.power * strength, i % 3 ? ICE : AMBER,
        key, phase.growth * .92, .15);
      sparks.add(contact.x, contact.y + .08, contact.z, .16, strength * phase.power * .61, ICE);
    }
  }

  function mainDischarge(cast, p, age) {
    const seed = cast.seed;
    const center = cast.impactPoint ?? cast.point;
    const elapsed = cast.phaseTime;
    const discharge = pulse(elapsed, .049, .062) * 2.45 + pulse(elapsed, .223, .036) * 1.04 + pulse(elapsed, .416, .057) * .64;
    const current = discharge + .32 * Math.exp(-elapsed * 3.5);
    if (current > .045) {
      mainRoute(seed, center, age);
      electric.path(primary, 39, 1, .57 + current * .19, current, ICE, seed, (elapsed * 4.07 + .83) % 1, .113);
      if (elapsed > .022) growBranches(seed ^ 1294, elapsed, current * (.85 + ease(p) * .15), 4.4, 39, true, 25);
      coronaLoops(seed, elapsed, age, current);
      if (elapsed > .098 && elapsed < .58) {
        const returnLife = pulse(elapsed, .223, .054) + pulse(elapsed, .416, .06) * .8;
        const root = primary[16];
        end.copy(center).addScaledVector(FORWARD, .26);
        writeChannel(secondary, root, end, 14, seed ^ 49621, 1.67, age);
        electric.path(secondary, 14, 1, .38, returnLife * 1.31, ASTRAL, seed, 1 - (elapsed * 3.7) % 1, .115);
      }
      for (let i = 0; i < 34; i++) {
        const source = primary[8 + Math.floor(hash(seed, i + 321) * 30)];
        const amount = .16 + hash(seed, i + 63) * 1.14;
        const x = source.x + signed(seed, i + 454) * amount * (.3 + elapsed * 2.25);
        const z = source.z + signed(seed, i + 672) * amount;
        sparks.add(x, source.y + elapsed * signed(seed, i + 135) * 2.5, z, .032 + amount * .043, current * amount * .70, ICE);
      }
    }
    sparks.add(center.x, center.y, center.z, .47 + current * .23, current * 3.0, ICE);
  }

  function mainRoute(seed, center, age) {
    boltEntry.copy(center).addScaledVector(UP, 16.3 + hash(seed, 113) * 1.4);
    boltEntry.x -= 4.0 + hash(seed, 92) * 1.65;
    boltEntry.z -= 3.4;
    writeChannel(primary, boltEntry, center, 39, seed ^ 48231, 2.12, age);
  }

  function fallout(cast, elapsed) {
    const seed = cast.seed;
    const center = cast.impactPoint ?? cast.point;
    for (let i = 0; i < 130; i++) {
      const startAt = hash(seed, i + 27) * .2;
      const t = elapsed - startAt;
      const life = .45 + hash(seed, i + 204) * 1.52;
      if (t < 0 || t >= life) continue;
      const theta = hash(seed, i + 362) * TAU;
      const velocity = .8 + hash(seed, i + 500) ** 1.8 * 10.6;
      const radial = velocity * t / (1 + t * 1.77);
      const x = center.x + Math.cos(theta) * radial;
      const z = center.z + Math.sin(theta) * radial;
      const arc = (1.2 + hash(seed, i + 844) * 5.7) * t - 3.95 * t * t;
      const y = center.y + arc;
      if (y < sampleHeight(surfaceAt, x, z) + .032) continue;
      const heat = 1 - ease(t / life);
      const color = i % 7 === 0 ? WHITE : i % 4 === 0 ? ASTRAL : AMBER;
      const glint = .62 + .38 * Math.sin(t * 51 + i * 6.7);
      sparks.add(x, y, z, .019 + .071 * heat * hash(seed, i + 698), heat * glint * (1.1 + velocity * .13), color);
    }
  }

  function update(casts) {
    stormRegions?.update(casts);
    electric.start();
    sparks.count = 0;
    for (const spear of spears) spear.visible = false;
    const count = Math.min(casts.length, MAX_CASTS);
    for (let i = 0; i < count; i++) {
      const cast = casts[i];
      const p = saturate(cast.phaseTime / Math.max(.001, cast.phaseDuration));
      const age = cast.age ?? cast.phaseTime;
      const spear = spears[i];
      switch (cast.phase) {
        case 'anticipate':
        case 'charge': chargeField(cast, p, age, spear); break;
        case 'flight': projectile(cast, p, age, spear); break;
        case 'attach':
        case 'tension': chargeAttachment(cast, p, age, spear); break;
        case 'impact': {
          const center = cast.impactPoint ?? cast.point;
          mainDischarge(cast, p, age);
          surfaceDischarge(cast, center, cast.phaseTime);
          contacts(cast, center, cast.phaseTime, 1.30 * Math.exp(-cast.phaseTime));
          fallout(cast, cast.phaseTime);
          break;
        }
        case 'aftermath': {
          const center = cast.impactPoint ?? cast.point;
          const elapsed = cast.phaseTime + (cast.timings?.impact ?? .85);
          const envelope = 1 - ease((p - .64) / .36);
          surfaceDischarge(cast, center, elapsed);
          contacts(cast, center, elapsed, .79 * Math.exp(-elapsed * 1.61) * envelope);
          fallout(cast, elapsed);
          sparks.add(center.x, center.y, center.z, .31, envelope * .6 * Math.exp(-cast.phaseTime * 2.3), ASTRAL);
          break;
        }
      }
    }
    electric.flush();
    sparks.flush();
  }

  return {
    update,
    stats: () => ({ paths: electric.paths, nodes: electric.count, sparks: sparks.count }),
    dispose() {
      stormRegions?.dispose();
      electric.dispose();
      sparks.dispose();
      for (const spear of spears) {
        scene.remove(spear);
        spear.material.dispose();
      }
      spearModel.dispose();
    },
  };
}
