import * as T from 'three';

export const clamp = (v) => Math.min(1, Math.max(0, v));
export function random(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), 1 | state);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), 61 | bits);
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
  };
}

export const noise = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(cell), hash(cell+vec2(1,0)),f.x),
             mix(hash(cell+vec2(0,1)),hash(cell+1.0),f.x),f.y);
}
`;

const segments = 36;
const sides = 8;
const TAU = Math.PI * 2;
const up = new T.Vector3(0, 1, 0);
const forward = new T.Vector3(0, 0, 1);
const radial = Array.from({ length: sides }, (_, j) => [Math.cos(j / sides * TAU), Math.sin(j / sides * TAU)]);

function strand(x, seed) {
  const cell = Math.floor(x);
  const f = x - cell;
  const a = Math.sin(cell * 78.233 + seed * 37.719) * 43758.5453;
  const b = Math.sin((cell + 1) * 78.233 + seed * 37.719) * 43758.5453;
  return 2 * ((a - Math.floor(a)) * (1 - f) + (b - Math.floor(b)) * f) - 1;
}

export class ArcBatch {
  constructor(scene) {
    const capacity = this.capacity = 30;
    const stride = (segments + 1) * sides * 2;
    const geometry = new T.BufferGeometry();
    for (const [name, size] of [['position', 3], ['aFlow', 4], ['aRadial', 3]]) {
      geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(capacity * stride * size), size).setUsage(T.DynamicDrawUsage));
    }
    this.perArc = segments * sides * 12;
    const index = new Uint16Array(capacity * this.perArc);
    let cursor = 0;
    for (let arc = 0; arc < capacity; arc++) {
      for (let skin = 0; skin < 2; skin++) {
        const base = arc * stride + skin * stride / 2;
        for (let i = 0; i < segments; i++) {
          for (let j = 0; j < sides; j++) {
            const a = base + i * sides + j;
            const b = base + i * sides + (j + 1) % sides;
            index.set([a, b, a + sides, b, b + sides, a + sides], cursor);
            cursor += 6;
          }
        }
      }
    }
    geometry.setIndex(new T.BufferAttribute(index, 1));
    const material = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRadiance: { value: 1 } },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aFlow;
        attribute vec3 aRadial;
        varying vec4 vFlow;
        varying vec3 vRadial,vEye;
        void main() {
          vFlow=aFlow;
          vec4 view=modelViewMatrix*vec4(position,1.0);
          vRadial=normalMatrix*aRadial;
          vEye=-view.xyz;
          gl_Position=projectionMatrix*view;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime,uRadiance;
        varying vec4 vFlow;
        varying vec3 vRadial,vEye;
        ${noise}
        void main() {
          float ripple=noise(vec2(vFlow.x*24.0-uTime*24.0,vFlow.w));
          vec3 cold=vec3(.135,.054,1.0), hot=vec3(.95,.89,1.0);
          vec3 core=mix(cold, hot, .58+.42*ripple);
          vec3 color=mix(core, mix(cold,vec3(.53,.16,1.0),ripple),vFlow.z);
          float facing=clamp(abs(dot(normalize(vRadial),normalize(vEye))),0.0,1.0);
          float corona=pow(facing,2.15)*.22;
          float alpha=vFlow.y*mix(.57+.43*ripple,corona*(.39+.61*ripple),vFlow.z);
          if (alpha<.006) discard;
          gl_FragColor=vec4(color*mix(uRadiance,1.0,vFlow.z),alpha);
          #include <colorspace_fragment>
        }
      `,
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.centers = Array.from({ length: segments + 1 }, () => new T.Vector3());
    this.axis = new T.Vector3();
    this.normal = new T.Vector3();
    this.binormal = new T.Vector3();
    this.tangent = new T.Vector3();
    this.ringX = new T.Vector3();
    this.ringY = new T.Vector3();
    this.begin(0);
    this.end();
  }

  begin(time) {
    this.count = 0;
    this.mesh.material.uniforms.uTime.value = time;
  }

  add(from, to, { seed, time, width, wild, gain, front = 1.2, tail = -.2, lift = 0 }) {
    const length = from.distanceTo(to);
    if (length < .001 || this.count >= this.capacity || gain <= .005) return null;
    const { axis, normal, binormal, tangent, ringX, ringY, centers } = this;
    axis.subVectors(to, from).divideScalar(length);
    normal.crossVectors(axis, Math.abs(axis.y) > .92 ? forward : up).normalize();
    binormal.crossVectors(axis, normal);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const envelope = Math.sin(t * Math.PI);
      const coarse = strand(t * 6.8 + time * 2.7, seed) * .86;
      const fine = strand(t * 32.0 - time * 5.2, seed + 84) * .44;
      const rise = strand(t * 8.2 - time * 2.9, seed + 155) * .82 + strand(t * 28.2 + time * 6.8, seed + 223) * .49;
      centers[i].lerpVectors(from, to, t).addScaledVector(normal, (coarse + fine) * wild * envelope)
        .addScaledVector(binormal, rise * wild * envelope);
      centers[i].y += lift * envelope;
    }
    const { position, aFlow, aRadial } = this.mesh.geometry.attributes;
    const stride = centers.length * sides;
    for (let i = 0; i <= segments; i++) {
      tangent.subVectors(centers[Math.min(i + 1, segments)], centers[Math.max(i - 1, 0)]).normalize();
      ringX.crossVectors(tangent, Math.abs(tangent.y) > .96 ? forward : up).normalize();
      ringY.crossVectors(tangent, ringX);
      const t = i / segments;
      const fade = clamp((front - t) * 24) * clamp((t - tail) * 19);
      const radius = width * (1 - .68 * t) * (.83 + .17 * Math.sin(t * 39 + seed + time * 22))
        * (.38 + .62 * clamp((front - t) * 17));
      const p = centers[i];
      for (let skin = 0; skin < 2; skin++) {
        const r = radius * (skin ? 3.05 : 1);
        for (let j = 0; j < sides; j++) {
          const c = radial[j][0] * r, s = radial[j][1] * r;
          const at = (this.count * 2 + skin) * stride + i * sides + j;
          position.setXYZ(at, p.x + c * ringX.x + s * ringY.x, p.y + c * ringX.y + s * ringY.y, p.z + c * ringX.z + s * ringY.z);
          aFlow.setXYZW(at, t, fade * gain, skin, seed % 31);
          const [x,y]=radial[j];
          aRadial.setXYZ(at,x*ringX.x+y*ringY.x,x*ringX.y+y*ringY.y,x*ringX.z+y*ringY.z);
        }
      }
    }
    this.count++;
    return centers;
  }

  end() {
    const { geometry } = this.mesh;
    geometry.setDrawRange(0, this.count * this.perArc);
    this.mesh.visible = this.count > 0;
    for (const attribute of Object.values(geometry.attributes)) {
      attribute.clearUpdateRanges();
      if (this.count) {
        attribute.addUpdateRange(0, attribute.array.length * this.count / this.capacity);
        attribute.needsUpdate = true;
      }
    }
  }
}

function runePositions() {
  const positions = [];
  const polyline = (points, width) => {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [a, b] = points[i];
      const length = Math.hypot(a - x, b - y);
      const dx = (y - b) * width / length, dy = (a - x) * width / length;
      positions.push(x-dx,y-dy,0, x+dx,y+dy,0, a+dx,b+dy,0, x-dx,y-dy,0, a+dx,b+dy,0, a-dx,b-dy,0);
    }
  };
  const arc = (radius, a, b, n, w) => polyline(Array.from({ length: n + 1 }, (_, i) => {
    const angle = a + (b - a) * i / n;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  }), w);
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6;
    arc(1, a + .025, a + TAU / 6 - .025, 18, .006);
    arc(.69, a + .09, a + TAU / 6 - .09, 12, .005);
    polyline([[.60, -.055], [.65, 0], [.60, .055], [.55, 0], [.60, -.055]].map(([x,y]) =>
      [x*Math.cos(a)-y*Math.sin(a), x*Math.sin(a)+y*Math.cos(a)]), .008);
  }
  const marks = [
    [[-.037,-.045],[.04,.037],[0,.063],[-.029,.02],[.034,-.037]],
    [[-.036,.045],[.025,.047],[.033,-.027],[-.033,-.052],[.012,.018]],
    [[-.038,.063],[.022,-.037],[.041,.024]],
    [[-.035,-.035],[.006,.056],[.038,-.020],[-.015,.004]],
  ];
  for (let i = 0; i < 22; i++) {
    const a = TAU * i / 22;
    polyline(marks[(i * 7 + (i % 3)) % marks.length].map(([x,y]) =>
      [(y+.835)*Math.cos(a)-x*Math.sin(a), (y+.835)*Math.sin(a)+x*Math.cos(a)]), .008);
  }
  return positions;
}

export class Rune {
  constructor(scene, tint) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(runePositions(), 3));
    this.mesh = new T.Mesh(geometry, new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(tint) }, uWrite: { value: 0 }, uGain: { value: 0 }, uTime: { value: 0 } },
      side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
        varying vec2 vLocal;
        void main() { vLocal=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        uniform float uWrite,uGain,uTime;
        varying vec2 vLocal;
        void main() {
          float angle=fract(atan(vLocal.y,vLocal.x)/6.283185+.76);
          float write=uWrite-(1.0-length(vLocal))*.36;
          float ink=1.0-smoothstep(write-.04,write+.014,angle);
          float head=exp(-42.0*abs(angle-write));
          float breath=.65+.30*cos(angle*35.0-uTime*6.0);
          gl_FragColor=vec4(mix(uColor,vec3(.99,.89,1.0),head),uGain*ink*(breath+head*.42));
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }

  set(position, radius, x, z, write, gain, time) {
    const { mesh } = this;
    mesh.visible = gain > .008;
    if (!mesh.visible) return;
    mesh.position.copy(position);
    mesh.scale.setScalar(radius);
    mesh.rotation.set(x, 0, z);
    const u = mesh.material.uniforms;
    u.uWrite.value = write;
    u.uGain.value = gain;
    u.uTime.value = time;
  }
}

export class ParticleField {
  constructor(scene, seed, count = 280) {
    this.limit = 1;
    const rng = random(seed);
    const points = new Float32Array(count * 3), traits = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < 3; j++) points[i * 3 + j] = rng();
      for (let j = 0; j < 4; j++) traits[i * 4 + j] = rng();
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(points, 3));
    geometry.setAttribute('aTrait', new T.BufferAttribute(traits, 4));
    this.mesh = new T.Points(geometry, new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOrigin: { value: new T.Vector3() }, uPower: { value: 0 }, uMode: { value: 0 },
        uPixels: { value: 720 }, uSeed: { value: 0 }, uGround: { value: 0 }, uDepthOn: {value:0},
        uDepth: {value:null}, uResolution: {value:new T.Vector2(1,1)}, uClip: {value:new T.Vector2(.2,115)}, uDense:{value:0} },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 aTrait;
        uniform float uTime,uPower,uMode,uPixels,uSeed,uGround,uDense;
        uniform vec3 uOrigin;
        varying vec2 vDirection;
        varying float vKind,vAlpha,vTwist;
        void main() {
          float a=position.x*6.283185+uSeed*1.618;
          float delay=aTrait.x*(aTrait.z>.77?.40:.11);
          float t=max(0.0,uTime-delay);
          float kind=aTrait.z;
          float size;
          vec3 p, velocity;
          if (uMode<.5) {
            float cycle=fract(position.y-uTime*(.61+aTrait.y*.38));
            float rad=(.24+cycle*1.24)*(.55+uPower*.48);
            a+=uTime*(2.2+aTrait.x*.8);
            p=vec3(cos(a)*rad,(position.z-.43)*rad*1.3,sin(a)*rad)+uOrigin;
            velocity=vec3(-sin(a),-.18,cos(a));
            size=.065+.052*aTrait.w;
            vAlpha=(1.0-smoothstep(.72,1.0,cycle))*smoothstep(0.0,.18,cycle)*(.35+.65*uPower);
            kind=kind*.69;
          } else {
            vec3 dir=vec3(cos(a),0.0,sin(a));
            float dust=step(.77,kind);
            float floorPack=step(.71,aTrait.w)*uDense;
            float speed=mix(.42+position.y*6.8,.44+position.y*1.1,dust)*(.48+uPower*.66);
            float lift=mix((.3+position.z*3.2)*(.72+uPower*.38),.32+position.z*.85,dust);
            speed*=1.0+floorPack*.42;
            lift*=1.0-floorPack*.56;
            float elapsed=(1.0-exp(-t*(1.65+dust)))/(1.65+dust);
            float gravity=8.0;
            float height=mix(max(.02,uOrigin.y-uGround),.094,floorPack);
            float floorTime=(lift+sqrt(lift*lift+2.0*gravity*height))/gravity;
            float bounceT=max(0.0,t-floorTime);
            float bounce=max(0.0,(gravity*floorTime-lift)*.27*bounceT-5.0*bounceT*bounceT);
            p=uOrigin+dir*speed*elapsed;
            p.y=uGround+mix(max(.026,height+lift*t-gravity*t*t*.5)+bounce, max(.06,height*.35+lift*t),dust);
            velocity=dir*speed*exp(-t*1.65)+vec3(0,lift-gravity*t,0);
            size=mix(.047+aTrait.w*.093,.17+aTrait.w*.56+t*.31,dust);
            size*=mix(1.0,.71+.19*dust,uDense);
            float life=mix(.22+position.z*.88,1.0+aTrait.w*1.06,dust);
            vAlpha=step(delay,uTime)*(1.0-smoothstep(life*.11,life,t))*mix(.95,.36,dust);
            vAlpha*=1.0-dust*uDense*.72;
            vAlpha*=step(aTrait.y,mix(.35,1.0,uPower));
          }
          vec4 view=modelViewMatrix*vec4(p,1.0);
          vec4 clip=projectionMatrix*view;
          vec4 next=projectionMatrix*(view+modelViewMatrix*vec4(velocity*.07,0.0));
          vDirection=normalize((next.xy/max(next.w,.01)-clip.xy/max(clip.w,.01))*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1)+.00001);
          gl_Position=clip;
          gl_PointSize=clamp(size*uPixels*projectionMatrix[1][1]/max(1.0,-view.z),1.0,90.0);
          vKind=kind; vTwist=aTrait.w;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uDepth;
        uniform vec2 uResolution,uClip;
        uniform float uDepthOn;
        varying vec2 vDirection;
        varying float vKind,vAlpha,vTwist;
        ${noise}
        void main() {
          vec2 p=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*2.0;
          float d=length(p);
          vec2 q=vec2(dot(p,vDirection),dot(p,vec2(-vDirection.y,vDirection.x)));
          float streak=(1.0-smoothstep(.06,.31,abs(q.y)))*(1.0-smoothstep(.0,.95,abs(q.x)));
          float chip=1.0-smoothstep(.23,.51,abs(q.x)+abs(q.y)*1.7);
          float grit=noise(p*4.6+vTwist*31.0)*.62+noise(p*11.0-vTwist*39.0)*.38;
          float dust=1.0-smoothstep(.13,.89,d+.55*(.55-grit));
          vec3 cold=mix(vec3(.28,.055,.74),vec3(.92,.63,1.0),streak);
          vec3 hot=mix(vec3(.43,.082,.026),vec3(1.,.55,.22),chip);
          vec3 color=vKind<.52?cold:(vKind<.77?hot:mix(vec3(.047,.039,.055),vec3(.16,.116,.19),grit));
          float alpha=vAlpha*(vKind<.52?streak:(vKind<.77?chip:dust));
          if (uDepthOn>.5 && vKind>.69) {
            float near=uClip.x,far=uClip.y;
            float z=texture2D(uDepth,gl_FragCoord.xy/uResolution).r;
            float sceneZ=near*far/(far-z*(far-near));
            float particleZ=near*far/(far-gl_FragCoord.z*(far-near));
            alpha*=smoothstep(0.0,.61,sceneZ-particleZ);
          }
          if (alpha<.012) discard;
          gl_FragColor=vec4(color,alpha);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
  }

  set(mode, origin, time, power, pixels, seed, ground = 0, dense = false) {
    this.mesh.visible = mode >= 0;
    if (mode < 0) return;
    const u = this.mesh.material.uniforms;
    u.uMode.value = mode;
    u.uOrigin.value.copy(origin);
    u.uTime.value = time;
    u.uPower.value = power;
    u.uPixels.value = pixels;
    u.uSeed.value = seed % 1024;
    u.uGround.value = ground;
    u.uDense.value = Number(dense);
    const total = mode === 0 ? 68 : this.mesh.geometry.attributes.position.count;
    this.mesh.geometry.setDrawRange(0, Math.round(total * this.limit));
  }

  depth(texture, size, camera) {
    const u = this.mesh.material.uniforms;
    u.uDepth.value = texture;
    u.uDepthOn.value = Number(Boolean(texture));
    u.uResolution.value.copy(size);
    u.uClip.value.set(camera.near,camera.far);
  }
}
