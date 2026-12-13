import * as T from 'three';
import { ArcBatch, ParticleField, Rune, clamp, random } from './primitives.js';
import { Flipbook, RefractionPass, ShockRing } from './composite.js';
import { RibbonField, StormVolume, qualityPresets } from './advanced.js';
import { PlasmaChannels, returnPulse } from './discharge.js';
import { GroundDischarge } from './impact.js';

export { emberGenAtlas } from './composite.js';
export const durations = Object.freeze({ charge: 1.45, release: .33, impact: .47, decay: 1.65 });
const zero = new T.Vector3();

class LightningCast {
  constructor(scene, poolIndex) {
    this.group = new T.Group();
    scene.add(this.group);
    this.arcs = new ArcBatch(this.group);
    this.particles = new ParticleField(this.group, 31721 + poolIndex);
    this.outer = new Rune(this.group, 0x9254d8);
    this.inner = new Rune(this.group, 0xad78f3);
    this.seal = new Rune(this.group, 0xcc8b6e);
    this.shock = new ShockRing(this.group);
    this.flipbook = new Flipbook(this.group);
    this.storm = new StormVolume(this.group);
    this.dust = new StormVolume(this.group, true);
    this.plasma = new PlasmaChannels(this.group);
    this.surface = new GroundDischarge(this.group);
    this.trails = new RibbonField(this.group,3184 + poolIndex);
    this.origin = new T.Vector3();
    this.aim = new T.Vector3();
    this.contact = new T.Vector3();
    this.ground = new T.Vector3();
    this.a = new T.Vector3();
    this.b = new T.Vector3();
    this.mark = new T.Vector3();
    this.branchStarts = Array.from({ length: 8 }, () => new T.Vector3());
    this.fans = new Float32Array(24);
    this.refract = { center: this.contact, radius: 0, strength: 0, time: 0 };
    this.clear();
  }

  clear() {
    this.phase = 'idle';
    this.preview = false;
    this.group.visible = false;
    this.flipbook.mesh.material.uniforms.uAtlas.value = null;
    this.refract.strength = 0;
    this.sourcePower = this.hitPower = this.floorPower = this.flash = this.shake = 0;
    this.config = null;
  }

  start(config, id) {
    this.id = id;
    this.config = config;
    this.origin.copy(config.origin);
    this.aim.copy(config.target);
    this.contact.copy(this.aim);
    this.ground.copy(this.contact).setY(config.groundY ?? 0);
    this.seed = config.seed ?? id;
    this.configure(config);
    this.plasma.bake(this.origin,this.contact,this.seed,this.branchCount,this.ground.y);
    const rng = random(this.seed);
    for (let i = 0; i < this.fans.length; i++) this.fans[i] = rng();
    this.phase = 'charge';
    this.age = 0;
    this.heldWeatherTime = 0;
    this.power = 0;
    this.hit = null;
    this.group.visible = true;
  }

  configure(options) {
    this.branchCount = Math.min(8, Math.max(1, Math.round(options.branches ?? 6)));
    this.useShake = options.shake ?? true;
    this.useRefraction = options.refraction ?? true;
  }

  resolve() {
    const { resolveHit, groundY } = this.config;
    this.hit = resolveHit?.(this.origin.clone(), this.aim.clone()) ?? null;
    this.contact.copy(this.hit?.point ?? this.aim);
    this.ground.copy(this.contact).setY(groundY ?? 0);
    if (!this.contact.equals(this.aim)) this.plasma.bake(this.origin,this.contact,this.seed,this.branchCount,this.ground.y);
  }

  release() {
    this.resolve();
    this.heldWeatherTime = this.age;
    this.power = Math.max(.15, this.power);
    this.phase = 'release';
    this.age = 0;
  }

  advance(dt) {
    if (this.preview || this.phase === 'idle') return;
    this.age += dt;
    if (this.phase === 'charge') {
      this.power = clamp(this.age / durations.charge);
      return;
    }
    if (this.phase === 'release' && this.age >= durations.release) {
      this.phase = 'impact';
      this.age -= durations.release;
      const { onImpact } = this.config;
      onImpact?.({ point: this.contact.clone(), hit: this.hit, charge: this.power, seed: this.seed, elapsed: this.age });
    }
    if (this.phase === 'impact' && this.age >= durations.impact) {
      this.phase = 'decay';
      this.age -= durations.impact;
    }
    if (this.phase === 'decay' && this.age >= durations.decay) this.clear();
  }

  chargeArcs(time, energy, fade = 1) {
    const { a, b, origin, seed } = this;
    const number = 2 + Math.floor(energy * 4);
    for (let i = 0; i < number; i++) {
      const angle = seed * .27 + i * 2.399 + time * (i % 2 ? -1.3 : 1.75);
      const r = (.51 + .24 * Math.sin(i * 33 + time * 2)) * (.59 + energy * .65);
      a.set(origin.x + Math.cos(angle) * r, origin.y + Math.sin(i * 4 + time) * .46, origin.z + Math.sin(angle) * r);
      b.set(origin.x + Math.cos(angle + 1.8) * r * .67, origin.y + .39 - Math.sin(i * 2) * .24, origin.z + Math.sin(angle + 1.8) * r * .67);
      this.arcs.add(a, b, { seed: seed + i * 9, time, width: .008 + .014 * energy, wild: .17 + .16 * energy,
        gain: (.38 + .53 * energy) * fade, lift: .19 * Math.cos(i + time * 2) });
    }
  }

  discharge(progress, time, power) {
    const { a, b, origin, contact, seed, branchStarts } = this;
    const front = Math.min(1.28, progress * 1.54);
    const tail = -.14 + clamp((progress - .53) * 2.14) * .60;
    b.copy(contact);
    const trunk = this.arcs.add(origin, b, { seed, time, width: .023 + .041 * power, wild: .32 + .64 * power,
      gain: .92, front, tail, lift: .74 + power * .52 });
    for (let i = 0; i < this.branchCount; i++) branchStarts[i].copy(trunk[5 + i * 3]);
    this.arcs.add(origin, b, { seed: seed + 105, time, width: .009 + .019 * power, wild: .47 + .70 * power,
      gain: .43 + .15 * power, front: front - .04, tail, lift: .57 + power * .83 });
    for (let i = 0; i < this.branchCount; i++) {
      a.copy(branchStarts[i]);
      const angle = i * 2.399 + seed * .22;
      const attach = (5 + i * 3) / 36;
      const reach = (.33 + 1.24 * this.fans[i * 3]) * (.6 + power * .56);
      b.copy(a).lerp(contact, .16 + this.fans[i * 3 + 2] * .22);
      b.y += Math.sin(angle) * reach;
      b.z += Math.cos(angle) * reach;
      this.arcs.add(a, b, { seed: seed + 43 + i * 9, time, width: .008 + .015 * power, wild: .36,
        gain: .66 * clamp((front - attach) * 10) * clamp((attach - tail + .15) * 7), front: (front - attach) * 5, lift: .28 });
    }
  }

  impactArcs(time, power) {
    const { a, b, contact, ground, seed, fans } = this;
    const flare = Math.exp(-time * 6.8);
    const drift = Math.exp(-time * 3.9);
    a.copy(contact);
    for (let i = 0; i < this.branchCount + 4; i++) {
      const j = i % 8 * 3;
      const angle = i * 2.399 + seed * .22;
      const spread = (.8 + fans[j] * 2.7) * (.53 + power * .58);
      const airborne = i % 3 === 0;
      const crawl = i % 3 === 2;
      b.set(contact.x + Math.cos(angle) * spread, airborne ? contact.y + .52 + fans[j+2] * 1.56 : ground.y + .08,
        contact.z + Math.sin(angle) * spread);
      if (crawl) a.copy(ground).setY(ground.y + .075);
      else a.copy(contact);
      this.arcs.add(a, b, { seed: seed + 29 * i, time: time + .41, width: (.014 + .032 * power) * (airborne ? .79 : 1),
        wild: (.27 + fans[j+1] * .64) * (crawl ? .20 : 1), gain: (crawl ? drift : flare) * (.55 + fans[j+2] * .42),
        front: clamp(time * (airborne ? 15 : 10) + .32) + .04, tail: time * (crawl ? .59 : .86) - .23,
        lift: crawl ? .045 : .23 });
    }
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.399;
      const radius = (.23 + fans[i] * .55) * (.62 + power * .42);
      b.set(contact.x - .07 - fans[i+6] * radius, contact.y + Math.sin(angle) * radius, contact.z + Math.cos(angle) * radius);
      this.arcs.add(contact, b, { seed: seed + i * 71, time: time + .8, width: .006 + .023 * power,
        wild: .13, gain: Math.exp(-time * (3.4 + i * 1.12)) * (.33 + .64 * power), tail: -.16 });
    }
  }

  residualArcs(age, power) {
    const { a,b,ground,seed,fans }=this;
    for (let i=0;i<5;i++) {
      const start=.18+i*.10;
      const t=age-start;
      if (t<0 || t>.89) continue;
      const angle=i*2.399+.29*seed;
      const falloff=clamp(t*9)*Math.exp(-t*(2.85+i*.41));
      const reach=(.62+fans[i+8]*1.1)*(.55+power*.58);
      const pulse=.46+.54*Math.abs(Math.sin(t*18+i*1.7))**3;
      a.set(ground.x+Math.cos(angle)*.21,ground.y+.083,ground.z+Math.sin(angle)*.21);
      b.set(ground.x+Math.cos(angle)*reach,ground.y+.066,ground.z+Math.sin(angle)*reach);
      this.arcs.add(a,b,{seed:seed+i*47+441,time:age,width:.009+.008*power,wild:.19,
        gain:falloff*pulse*power*1.4,front:clamp(t*4.6)+.13,tail:t*.4-.17,lift:.085+fans[i]*.1});
    }
  }

  draw(camera, pixels, atlas, quality, enhanced) {
    if (this.phase === 'idle') return;
    const { phase, age, power, origin, contact, ground, mark, seed } = this;
    this.arcs.begin(age);
    this.arcs.mesh.material.uniforms.uRadiance.value = enhanced ? 1.83 : 1;
    this.particles.limit = enhanced ? quality.particles : 1;
    this.particles.set(-1);
    this.shock.set(ground, 0, 0, 0);
    this.refract.strength = 0;
    this.shake = this.sourcePower = this.hitPower = this.floorPower = this.flash = 0;
    const cloudMass = .08 + Math.pow(power,.67)*.92;
    let flipAge = -1, form = 0, pulse = 0, lead = 0, weatherTime = this.heldWeatherTime + age;
    if (phase === 'charge') {
      const p = power ** .73;
      form = cloudMass;
      pulse = (.56+.44*Math.sin(age*28)**4)*p*p*1.08;
      weatherTime=age;
      lead=-.64+p*.37;
      this.chargeArcs(age, p, (enhanced ? .49 : 1) * (.16 + .84*p));
      this.plasma.set(enhanced ? 0 : -1,age,p,power);
      this.particles.set(0, origin, age, p, pixels, seed);
      this.sourcePower = 4 + (enhanced ? 66*p*p : 21*p) * (.72 + .28 * Math.sin(age * (16+10*p))**2);
      this.outer.set(origin, .91 + p * .48, -1.19 + .25 * p, age * -.73, p * 1.45, .76 * p, age);
      this.inner.set(mark.set(origin.x, origin.y + .32, origin.z), .67 + p * .35, -.57, age * 1.14,
        (p - .23) * 1.72, .66 * p, age);
      this.seal.set(ground, .92 + p * .42, -Math.PI / 2, age * .40, (p - .39) * 2.1, .29 * p, age);
    } else if (phase === 'release') {
      const p = age / durations.release;
      form=cloudMass*(1+.055*Math.sin(p*Math.PI));
      pulse=(.58+.42*Math.sin(p*16)**4)*(.43+power*.68);
      lead=-.60+1.14*p;
      if (!enhanced) this.discharge(p, age, power);
      this.plasma.set(enhanced ? 1 : -1,age,p,power);
      const fade = Math.exp(-age * 11.4);
      this.sourcePower = (enhanced ? 108 : 40) * fade * power;
      this.hitPower = (enhanced ? 48 : 13) * p ** 4 * power;
      this.outer.set(origin, 1.21 + p * .29, -.94, -.9 - p, 1.21, fade * power * .76, age);
      this.inner.set(zero, 0, 0, 0, 0, 0, 0);
      this.seal.set(ground, 1.2, -Math.PI / 2, age + 1, 1.11, .26 * power, age);
      this.shake = .038 * fade * power;
    } else {
      const t = age + (phase === 'decay' ? durations.impact : 0);
      weatherTime=this.heldWeatherTime+durations.release+t;
      form=cloudMass*Math.exp(-t*.98)*(1-clamp((t-1.63)/.47));
      pulse=returnPulse(t)*power;
      lead=.52-.39*clamp(t*1.6);
      this.impactArcs(t, power*(enhanced ? .51 : 1));
      this.plasma.set(enhanced ? 2 : -1,t,1,power);
      if (enhanced) this.residualArcs(t,power*.72);
      this.particles.set(1, contact, t, power, pixels, seed, ground.y, enhanced);
      const radius = .30 + Math.pow(t, .72) * (3.0 + 2.5 * power);
      const wave = clamp(t * 41 + .29) * Math.exp(-t * 4.10) * (.52 + power * .46);
      if (!enhanced) this.shock.set(ground, radius, t, wave);
      this.refract.radius = radius;
      this.refract.strength = this.useRefraction ? wave * .026 : 0;
      this.refract.time = t;
      this.hitPower = enhanced ? pulse*152+21*power*Math.exp(-t*2.95) : power*(115*Math.exp(-t*13)+18*Math.exp(-t*2.9));
      this.floorPower = enhanced ? (pulse*62+19*power)*Math.exp(-t*2.42) : 0;
      this.flash = enhanced ? Math.min(.26,pulse*.096) : 0;
      this.shake = power * .17 * Math.exp(-t * 9);
      this.outer.set(zero, 0, 0, 0, 0, 0, 0);
      this.inner.set(zero, 0, 0, 0, 0, 0, 0);
      this.seal.set(ground, (1.38 + .54 * power) * (1 + t * .25), -Math.PI / 2, .8 + t * .39,
        1.21, power * (enhanced ? .24 : .56) * Math.exp(-t * 2.49), t);
      flipAge = t;
    }
    this.storm.set(origin,contact,weatherTime,enhanced ? form : 0,pulse,lead,seed,quality.volumeSteps);
    this.dust.setDust(ground,enhanced ? flipAge : -1,power,pulse,seed,quality.dustSteps ?? quality.volumeSteps);
    this.surface.set(ground,enhanced ? flipAge : -1,power,pulse,seed);
    this.trails.set(contact,enhanced ? flipAge : -1,power,seed,ground.y,quality.trails);
    if (enhanced && phase === 'charge' && power > .28) {
      const flicker=Math.max(0,Math.sin(age*31+seed*.59))**4;
      this.a.lerpVectors(origin,contact,.28+.13*Math.sin(age*2.0));
      this.a.y=Math.max(origin.y,contact.y)+2.33;
      this.a.z-=.28;
      this.b.copy(this.a).lerp(contact,.29);
      this.b.y+=.33;
      this.b.z+=.40;
      this.arcs.add(this.a,this.b,{seed:seed+157,time:weatherTime,width:.010+.009*power,wild:.57,
        gain:flicker*power*.53,front:.82,tail:.02,lift:.43});
    }
    this.arcs.end();
    mark.copy(contact);
    mark.y += .28 + Math.max(0, flipAge) * .35;
    this.flipbook.set(atlas, camera, mark, flipAge, (.78 + power * .78) * (1 + Math.max(0, flipAge) * .5), .75);
    if (!this.useShake) this.shake = 0;
  }
}

export class LightningVfx {
  constructor(scene, { capacity = 3 } = {}) {
    this.slots = Array.from({ length: capacity }, (_, i) => new LightningCast(scene, i));
    this.nextId = 0;
    this.atlas = null;
    this.sourceLight = new T.PointLight(0xb384ff, 0, 7);
    this.impactLight = new T.PointLight(0xd7abff, 0, 12);
    this.floorLight = new T.PointLight(0x9dbaff, 0, 10);
    scene.add(this.sourceLight, this.impactLight, this.floorLight);
    this.pass = new RefractionPass();
    this.quality = qualityPresets[2];
    this.enhanced = false;
    this.shock = null;
    this.flash = 0;
    this.feedback = new T.Vector3();
    this.disposed = false;
  }

  begin(config) {
    if (this.disposed) return null;
    const slot = this.slots.find((cast) => cast.phase === 'idle');
    if (!slot) return null;
    const id = ++this.nextId;
    slot.start(config, id);
    const valid = () => slot.id === id && slot.phase !== 'idle';
    return {
      release: () => { if (valid() && slot.phase === 'charge') slot.release(); },
      cancel: () => { if (valid()) slot.clear(); },
      get phase() { return valid() ? slot.phase : 'idle'; },
      get progress() { return valid() ? clamp(slot.age / durations[slot.phase]) : 0; },
      get charge() { return valid() ? slot.power : 0; },
    };
  }

  seek(config, phase, progress, charge = 1) {
    this.reset();
    if (this.disposed || !Object.hasOwn(durations, phase) || !this.begin(config)) return;
    const slot = this.slots[0];
    slot.preview = true;
    slot.phase = phase;
    slot.age = durations[phase] * clamp(progress);
    slot.power = phase === 'charge' ? clamp(charge) * clamp(progress) : clamp(charge);
    slot.heldWeatherTime = durations.charge * clamp(charge);
    slot.resolve();
  }

  setAtlas(atlas) {
    this.atlas = atlas;
  }

  setQuality(quality, enhanced = true) {
    this.quality = quality;
    this.enhanced = enhanced;
  }

  setEffectLayer(layer) {
    for (const { group } of this.slots) group.traverse((object) => { object.layers.set(layer); });
  }

  prepareDepth(texture, size, camera) {
    for (const { storm, dust, particles } of this.slots) {
      storm.depth(texture,size);
      dust.depth(texture,size);
      particles.depth(texture,size,camera);
    }
  }

  get particleCount() {
    let count=0;
    for (const { phase, particles, trails } of this.slots) {
      if (phase === 'idle') continue;
      if (particles.mesh.visible) count+=particles.mesh.geometry.drawRange.count;
      if (trails.mesh.visible) count+=trails.mesh.geometry.instanceCount;
    }
    return count;
  }

  advance(dt) {
    for (const cast of this.slots) cast.advance(dt);
  }

  update(dt, camera, drawingBufferHeight) {
    if (dt > 0) this.advance(dt);
    this.sourceLight.intensity = this.impactLight.intensity = this.floorLight.intensity = 0;
    this.shock = null;
    this.flash = 0;
    this.feedback.set(0, 0, 0);
    for (const cast of this.slots) {
      if (cast.phase === 'idle') continue;
      cast.draw(camera, drawingBufferHeight, this.atlas, this.quality, this.enhanced);
      if (cast.sourcePower > this.sourceLight.intensity) {
        this.sourceLight.position.copy(cast.origin);
        this.sourceLight.intensity = cast.sourcePower;
      }
      if (cast.hitPower > this.impactLight.intensity) {
        this.impactLight.position.copy(cast.contact).lerp(cast.origin, .055);
        this.impactLight.position.y += .24;
        this.impactLight.intensity = cast.hitPower;
      }
      if (cast.floorPower > this.floorLight.intensity) {
        this.floorLight.position.copy(cast.ground).lerp(cast.origin,.04);
        this.floorLight.position.y+=.49;
        this.floorLight.intensity=cast.floorPower;
      }
      this.flash=Math.max(this.flash,cast.flash);
      if (cast.refract.strength > (this.shock?.strength ?? 0)) this.shock = cast.refract;
      const t = cast.age;
      this.feedback.x += Math.sin(t * 86 + cast.seed) * cast.shake;
      this.feedback.y += Math.sin(t * 101) * cast.shake * .69;
      this.feedback.z += Math.sin(t * 52 + 1.5) * cast.shake * .25;
    }
    this.feedback.clampScalar(-.22, .22);
  }

  render(renderer, scene, camera) {
    this.pass.render(renderer, scene, camera, this.shock);
  }

  reset() {
    for (const cast of this.slots) cast.clear();
    this.feedback.set(0, 0, 0);
    this.sourceLight.intensity = this.impactLight.intensity = this.floorLight.intensity = 0;
    this.shock = null;
    this.flash = 0;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.reset();
    for (const { group } of this.slots) {
      group.traverse((item) => {
        item.geometry?.dispose();
        item.material?.dispose();
      });
      group.removeFromParent();
    }
    this.sourceLight.removeFromParent();
    this.impactLight.removeFromParent();
    this.floorLight.removeFromParent();
    this.pass.dispose();
    this.atlas = null;
  }
}
