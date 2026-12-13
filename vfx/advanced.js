import * as T from 'three';
import { random } from './primitives.js';

export const flowGLSL = /* glsl */ `
float hash3(vec3 p) {
  p=fract(p*.3183099+vec3(.31,.17,.13))*17.0;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise3(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  vec4 lo=vec4(hash3(i),hash3(i+vec3(1,0,0)),hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)));
  vec4 hi=vec4(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),hash3(i+vec3(0,1,1)),hash3(i+1.0));
  vec4 n=mix(lo,hi,f.z);
  return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
}
float fbm3(vec3 p) {
  return .57*noise3(p)+.29*noise3(p.yzx*2.09+4.1)+.14*noise3(p.zxy*4.17-2.6);
}
vec3 warp3(vec3 p) {
  return vec3(noise3(p*.73+4.1),noise3(p*.76-13.7),noise3(p*.81+7.4))-.5;
}
vec3 curlXZ(vec3 p) {
  const float k=.07;
  float dx=(noise3(p+vec3(k,0,0))-noise3(p-vec3(k,0,0)))/(2.0*k);
  float dz=(noise3(p+vec3(0,0,k))-noise3(p-vec3(0,0,k)))/(2.0*k);
  return vec3(dz,0.0,-dx);
}
`;

export class StormVolume {
  constructor(scene, dust = false) {
    this.inverse = new T.Matrix4();
    this.mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.ShaderMaterial({
      uniforms: {
        uEye: { value: new T.Vector3() }, uInvModelViewProjection: { value: new T.Matrix4() },
        uDepth: { value: null }, uResolution: { value: new T.Vector2(1, 1) },
        uDepthOn: { value: 0 }, uForm: { value: 0 }, uTime: { value: 0 }, uPulse: { value: 0 },
        uLead: { value: 0 }, uSeed: { value: 0 }, uSteps: { value: 20 }, uDust:{value:Number(dust)},
      },
      transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: T.BackSide,
      vertexShader: /* glsl */ `
        varying vec3 vExit;
        void main() { vExit=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uDepth;
        uniform mat4 uInvModelViewProjection;
        uniform vec3 uEye;
        uniform vec2 uResolution;
        uniform float uForm,uTime,uPulse,uLead,uSeed,uDepthOn,uDust;
        uniform int uSteps;
        varying vec3 vExit;
        ${flowGLSL}
        float mass(vec3 p) {
          p.x-=p.y*.23;
          p.y+=.16*sin(p.x*3.8+p.z*2.4)+.14*cos(p.x*5.4-p.z*1.9)+.058*sin(p.x*10.6+p.z*7.0);
          float taper=1.0-.42*max(0.0,.32-p.y);
          vec2 footprint=p.xz/vec2(.97,taper*.94);
          float edge=dot(footprint,footprint)+pow(abs(p.y)*1.12,1.63);
          return 1.0-smoothstep(.28,.99,edge);
        }
        float density(vec3 p, vec3 drift) {
          vec3 q=p*vec3(3.9,3.35,3.75)+drift;
          if(uDust>.5) {
            float r=length(p.xz+vec2(p.y*.19,0.0));
            float front=1.0-smoothstep(.4,.95,r);
            float cap=1.0-smoothstep(-.48,.91,p.y+(.20-.12*noise3(q))*(.5+r));
            return max(0.0,front*cap+(fbm3(q*1.54)-.55)*.75-.28)*2.6;
          }
          float envelope=mass(p);
          float billow=fbm3(q);
          float ridge=abs(1.0-2.0*noise3(q*1.43+vec3(1.1,3.0,6.7)));
          float erosion=(.56-billow)*1.72+ridge*.17;
          return max(0.0,envelope-erosion-(.37-.20*uForm))*3.3;
        }
        void main() {
          vec3 ray=normalize(vExit-uEye);
          vec3 recip=sign(ray+1e-7)/max(abs(ray),vec3(.0001));
          vec3 a=(-1.0-uEye)*recip,b=(1.0-uEye)*recip;
          vec3 lo=min(a,b),hi=max(a,b);
          float nearT=max(0.0,max(lo.x,max(lo.y,lo.z)));
          float farT=min(hi.x,min(hi.y,hi.z));
          if (uDepthOn>.5) {
            vec2 screen=gl_FragCoord.xy/uResolution;
            float z=texture2D(uDepth,screen).x;
            vec4 surface=uInvModelViewProjection*vec4(screen*2.0-1.0,z*2.0-1.0,1.0);
            farT=min(farT,dot(surface.xyz/surface.w-uEye,ray));
          }
          if (farT<=nearT) discard;
          float stepT=(farT-nearT)/float(uSteps);
          float offset=hash3(vec3(mod(gl_FragCoord.xy,17.0),2.7))*.65+.18;
          vec3 tint=vec3(.223,.237,.280);
          vec3 sum=vec3(0.0);
          float trans=1.0;
          for (int i=0;i<64;i++) {
            if (i>=uSteps || trans<.024) break;
            vec3 p=uEye+ray*(nearT+(float(i)+offset)*stepT);
            vec3 bend=warp3(p*1.63+vec3(uTime*.29,-uTime*.11,uSeed));
            p+=bend*vec3(.24,.41,.43);
            vec3 drift=vec3(-uTime*.51,uTime*.29,uTime*.27+uSeed);
            float fog=density(p,drift);
            float absorb=1.0-exp(-fog*stepT*uForm*3.6);
            if (absorb<.003) continue;
            vec3 key=vec3(-.34,.44,-.16);
            float blocked=density(p+key*.45,drift)*.58+mass(p+key*1.27)*.58;
            float daylight=exp(-blocked*2.4);
            float edge=smoothstep(.03,.63,fog)*(1.0-smoothstep(.45,1.84,fog));
            vec3 source=vec3(uLead,-.48,.21);
            vec3 delta=p-source;
            vec3 secondDelta=(p-vec3(-uLead*.81,.11,-.31))*vec3(1.40,1.40,1.18);
            float body=exp(-dot(delta*vec3(1.26,1.75,1.24),delta*vec3(1.26,1.75,1.24))*2.55);
            float second=exp(-dot(secondDelta,secondDelta)*3.5)*pow(.5+.5*sin(uTime*22.0-p.x*2.2),3.0);
            float rim=daylight*(.42+.58*noise3(p*8.1+drift));
            vec3 light=tint*(.105+daylight*.42+.16*edge+.34*rim)*(.78+.42*max(0.0,p.y+.31));
            light+=uPulse*(body*vec3(.28,.50,1.21)*(.32+edge*.51)+second*vec3(.16,.20,.79)*.53);
            if(uDust>.5) {
              vec3 earth=mix(vec3(.073,.068,.063),vec3(.37,.32,.26),daylight*.81+edge*.19);
              light=earth+uPulse*body*vec3(.39,.40,.60)*.57;
            }
            sum+=trans*absorb*light;
            trans*=1.0-absorb;
          }
          if (trans>.997) discard;
          float alpha=1.0-trans;
          gl_FragColor=vec4(sum/max(alpha,.001),alpha);
          #include <colorspace_fragment>
          gl_FragColor.rgb*=gl_FragColor.a;
        }
      `,
    }));
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.mesh.onBeforeRender = (_renderer, _scene, camera) => {
      const u = this.mesh.material.uniforms;
      this.inverse.copy(this.mesh.matrixWorld).invert();
      u.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(this.inverse);
      u.uInvModelViewProjection.value.copy(this.inverse).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    };
    scene.add(this.mesh);
  }

  set(origin, target, time, form, pulse, lead, seed, steps) {
    this.mesh.visible = form > .018;
    if (!this.mesh.visible) return;
    const distance = Math.hypot(target.x - origin.x, target.z - origin.z);
    this.mesh.position.lerpVectors(origin, target, .59);
    this.mesh.position.y = Math.max(origin.y, target.y) + 2.60 + .21 * form;
    this.mesh.position.z -= .63;
    this.mesh.rotation.y = -Math.atan2(target.z-origin.z, target.x-origin.x);
    this.mesh.scale.set(Math.max(1.8, distance*.56)*(.69+.31*form), .91+form*.91, 1.19+form*.71);
    const u = this.mesh.material.uniforms;
    u.uTime.value = time;
    u.uForm.value = form;
    u.uPulse.value = pulse;
    u.uLead.value = lead;
    u.uSeed.value = (seed % 113) * .156;
    u.uSteps.value = steps;
  }

  setDust(ground, age, power, pulse, seed, steps) {
    this.mesh.visible=age>.034 && age<1.97;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(ground);
    this.mesh.position.y+=.28+.32*age;
    this.mesh.position.z-=.12*age;
    const spread=(.50+2.91*(1-Math.exp(-age*2.18)))*(.56+.44*power);
    this.mesh.scale.set(spread,.34+.33*age,spread*.82);
    const u=this.mesh.material.uniforms;
    u.uTime.value=age;
    u.uForm.value=Math.min(1,age*8)*Math.exp(-age*1.33)*(.55+.45*power);
    u.uPulse.value=pulse;
    u.uLead.value=.09;
    u.uSeed.value=seed%113*.13;
    u.uSteps.value=steps;
  }

  depth(texture, size) {
    const u = this.mesh.material.uniforms;
    u.uDepth.value = texture;
    u.uDepthOn.value = Number(Boolean(texture));
    u.uResolution.value.copy(size);
  }
}

export class RibbonField {
  constructor(scene, seed, count = 54) {
    this.capacity = count;
    const rng = random(seed);
    const data = new Float32Array(count * 4);
    for (let i=0; i<data.length; i++) data[i]=rng();
    const geometry = new T.InstancedBufferGeometry();
    const vertices = [], indices = [];
    for (let i=0; i<=8; i++) {
      vertices.push(i/8,-1,0,i/8,1,0);
      if (i<8) indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('aSeed',new T.InstancedBufferAttribute(data,4));
    geometry.setIndex(indices);
    this.mesh = new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms: { uAt: {value:new T.Vector3()}, uTime: {value:0}, uPower: {value:0}, uSeed: {value:0}, uFloor: {value:0} },
      transparent:true, side:T.DoubleSide, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform vec3 uAt;
        uniform float uTime,uPower,uSeed,uFloor;
        attribute vec4 aSeed;
        varying vec3 vTrace;
        ${flowGLSL}
        vec3 flight(float t, vec3 v) {
          vec3 p=uAt+v*(1.0-exp(-1.9*t))/1.9;
          p.y=max(uFloor+.043,uAt.y+v.y*t-4.8*t*t);
          return p;
        }
        void main() {
          float linger=step(.83,aSeed.z);
          float start=aSeed.w*.26+linger*(.19+aSeed.x*.46);
          float t=max(0.0,uTime-start);
          float lag=position.x*(.11+aSeed.y*.22);
          float ang=(aSeed.x+uSeed*.01)*6.283185;
          float speed=(1.3+5.4*aSeed.z)*(.49+.6*uPower)*mix(1.0,.39,linger);
          vec3 v=vec3(cos(ang)*speed,aSeed.y*2.6+.3+linger*.4,sin(ang)*speed);
          vec3 flow=curlXZ(vec3(aSeed.xy*4.0,t*.91+uSeed));
          v+=flow*.61;
          vec3 p=flight(max(0.0,t-lag),v);
          vec3 next=flight(max(0.0,t-lag)+.029,v);
          vec4 view=modelViewMatrix*vec4(p,1.0);
          vec3 tangent=(modelViewMatrix*vec4(next-p,0.0)).xyz;
          vec3 side=normalize(cross(tangent,view.xyz)+vec3(.00001,0.0,0.0));
          float width=(.006+aSeed.w*.020)*(1.0-position.x*.9);
          gl_Position=projectionMatrix*(view+vec4(side*position.y*width,0.0));
          float life=.27+aSeed.z*.51+linger*.13;
          float live=step(start,uTime)*step(lag,t)*(1.0-smoothstep(life*.37,life,t))*mix(1.0,.47,linger);
          vTrace=vec3(position.x,live,aSeed.z);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vTrace;
        void main() {
          float a=vTrace.y*(1.0-vTrace.x)*(1.0-vTrace.x);
          vec3 c=mix(vec3(.48,.18,1.44),vec3(1.16,.53,.24),smoothstep(.61,.84,vTrace.z));
          gl_FragColor=vec4(c,a*.84);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.mesh.renderOrder=7;
    scene.add(this.mesh);
  }

  set(at, age, power, seed, floor, count) {
    this.mesh.visible=age>=0 && age<1.47 && count>0;
    if (!this.mesh.visible) return;
    const u=this.mesh.material.uniforms;
    this.mesh.geometry.instanceCount=Math.min(this.capacity,count);
    u.uAt.value.copy(at);
    u.uTime.value=age;
    u.uPower.value=power;
    u.uSeed.value=seed%113;
    u.uFloor.value=floor;
  }
}

export const qualityPresets = Object.freeze([
  Object.freeze({ name:'Düşük', volumeSteps:14, dustSteps:10, particles:.52, trails:22, bloomScale:.18 }),
  Object.freeze({ name:'Orta', volumeSteps:23, dustSteps:15, particles:.79, trails:38, bloomScale:.22 }),
  Object.freeze({ name:'Yüksek', volumeSteps:34, dustSteps:24, particles:1, trails:54, bloomScale:.25 }),
  Object.freeze({ name:'Referans', volumeSteps:58, dustSteps:42, particles:1, trails:54, bloomScale:.32 }),
]);

export class QualityGovernor {
  level = 2;
  average = 0;
  sustained = 0;
  recover = 0;

  sample(ms) {
    if (ms <= 0 || ms > 100) return;
    this.average = this.average > 0 ? this.average * .96 + ms * .04 : ms;
    this.sustained = this.average > 18.1 ? this.sustained + ms : 0;
    this.recover = this.average < 12.6 ? this.recover + ms : 0;
    if (this.sustained > 480 && this.level > 0) {
      this.level--;
      this.sustained = 0;
    } else if (this.recover > 3600 && this.level < 2) {
      this.level++;
      this.recover = 0;
    }
  }
}

export class FixedClock {
  step = 1 / 120;
  remainder = 0;

  consume(seconds, advance) {
    this.remainder += Math.min(.075, Math.max(0, seconds));
    while (this.remainder + 1e-9 >= this.step) {
      this.remainder -= this.step;
      advance(this.step);
    }
  }

  reset() {
    this.remainder = 0;
  }
}

