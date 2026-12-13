import * as T from 'three';
import { clamp, noise, random } from './primitives.js';

const up = new T.Vector3(0, 1, 0);
const across = new T.Vector3(0, 0, 1);

function channel(from, to, count, bend, rise, rng) {
  const center = Array.from({length:count + 1}, () => new T.Vector3());
  const axis = new T.Vector3().subVectors(to,from).normalize();
  const x = new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.91 ? across : up).normalize();
  const y = new T.Vector3().crossVectors(axis,x);
  center[0].copy(from);
  center[count].copy(to);
  for (let step=count; step>1; step/=2) {
    const weight=bend*(step/count)**.72;
    const half=step/2;
    for (let j=0;j<count;j+=step) {
      center[j+half].lerpVectors(center[j],center[j+step],.5)
        .addScaledVector(x,(rng()*2-1)*weight)
        .addScaledVector(y,(rng()*2-1)*weight);
    }
  }
  for (let i=1;i<count;i++) center[i].y+=rise*Math.sin(Math.PI*i/count);
  return center;
}

function streamAlong(points, axis, radius, phase) {
  const depth=new T.Vector3().crossVectors(axis,across).normalize();
  return points.map((center,i)=>{
    const t=i/(points.length-1);
    const falloff=radius*Math.sin(t*Math.PI)**1.2;
    const twist=t*32+phase+Math.sin(t*13+phase)*1.24;
    return center.clone().addScaledVector(axis,Math.cos(twist)*falloff)
      .addScaledVector(depth,Math.sin(twist)*falloff*.82);
  });
}

export function returnPulse(t) {
  const beat=(at, width)=>Math.exp(-(((t-at)/width)**2));
  return 2.10*beat(.028,.027)+1.22*beat(.137,.025)+.72*beat(.284,.045)+.24*Math.exp(-t*3.1);
}

export class PlasmaChannels {
  constructor(scene) {
    this.maxPoints=960;
    this.count=0;
    this.indices=0;
    this.tangent=new T.Vector3();
    this.mesh=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({
      uniforms:{ uTime:{value:0},uStage:{value:0},uProgress:{value:0},uPower:{value:0} },
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime,uStage,uProgress;
        attribute vec3 aTangent;
        attribute vec4 aChannel;
        attribute vec3 aFork;
        varying vec4 vRoute;
        varying vec2 vCross;
        void main() {
          float s=aChannel.x;
          float inside=sin(clamp(s,0.0,1.0)*3.14159);
          vec3 p=position;
          vec3 n=vec3(
            sin(dot(p,vec3(8.2,9.3,5.1))+uTime*44.0),
            sin(dot(p,vec3(10.3,2.9,7.7))-uTime*39.0),
            sin(dot(p,vec3(6.2,4.5,11.5))+uTime*51.0)
          );
          p+=n*inside*(.008+.021*aFork.x);
          vec4 center=modelViewMatrix*vec4(p,1.0);
          vec3 tangent=normalize((modelViewMatrix*vec4(aTangent,0.0)).xyz);
          vec3 side=cross(tangent,normalize(-center.xyz));
          side=normalize(side+vec3(.00001,0,0));
          float width=max(aChannel.y,max(1.0,-center.z)*.0038);
          float flicker=.87+.13*sin(uTime*44.0+s*29.0+aFork.z);
          center.xyz+=side*aChannel.z*width*flicker;
          gl_Position=projectionMatrix*center;
          vRoute=vec4(s,aFork.x,aFork.y,aFork.z);
          vCross=vec2(aChannel.z,aChannel.w);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime,uStage,uProgress,uPower;
        varying vec4 vRoute;
        varying vec2 vCross;
        ${noise}
        float bell(float x,float spread) { x/=spread;return exp(-x*x); }
        void main() {
          float s=vRoute.x, group=vRoute.z;
          float t=uTime, power=uPower, body=0.0;
          if(uStage<.5 && group<.5) {
            float charge=smoothstep(.19,.98,uProgress);
            float line=fract(t*2.6-vRoute.w*.09);
            float gate=max(bell(s-line,.113),bell(s-fract(line+.52),.085)*.52);
            body=charge*(.17+.85*gate)*smoothstep(vRoute.w*.029,.84,uProgress);
          }
          if(uStage>.5 && uStage<1.5 && group>.5 && group<1.5) {
            float front=uProgress*1.74;
            float leader=bell(s-front,.064);
            float reached=smoothstep(-.025,.065,front-s);
            float run=bell(s-uProgress*1.38+.08,.19);
            body=reached*(.24+.62*run+.46*smoothstep(.43,.72,uProgress))+leader*1.08;
          }
          if(uStage>1.5 && group>1.5) {
            float dt=t-(1.0-s)*.043-vRoute.w*.0018;
            float first=bell(dt-.029,.023)*smoothstep(-.009,.004,dt);
            float second=bell(dt-.132,.022);
            float third=bell(dt-.281,.032);
            body=first*2.38+second*1.54+third*.83+
                exp(-max(0.0,dt)*4.9)*(.12+.13*sin(s*57.0-t*123.0)) * smoothstep(-.013,.018,dt);
          }
          if(uStage>1.5 && group>.5 && group<1.5) {
            body=exp(-t*18.0)*(.075+.45*s*s)*(.69+.31*sin(s*52.0-t*83.0));
          }
          float edge=abs(vCross.x);
          float filament=noise(vec2(s*29.0-t*11.0, vRoute.w))*.68+
            noise(vec2(s*92.0+t*24.0,vRoute.w+13.0))*.32;
          float boil=.55+.45*filament;
          body*=mix(1.0,.31+.69*pow(.5+.5*sin(s*39.0-t*126.0+vRoute.w),2.0),step(24.0,vRoute.w));
          float width=.093+.044*boil+.025*clamp(body-.35,0.0,1.0);
          float filtered=max(.038,fwidth(edge)*.68);
          float white=exp(-pow(edge/(width+filtered),2.0))*width/(width+filtered);
          float skin=bell(edge,.33)*.71;
          float ion=bell(edge,.63)*(1.0-smoothstep(.6,.99,edge))*.26;
          float strength=body*vRoute.y*vCross.y*(.44+.56*power);
          vec3 c=(vec3(3.10,3.66,4.40)*white+
             mix(vec3(.081,.30,1.39),vec3(.46,.21,1.63),filament)*skin+
             vec3(.17,.21,1.10)*ion)*strength*boil;
          if (max(c.r,max(c.g,c.b))<.009) discard;
          gl_FragColor=vec4(c,1.0);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=7;
    this.mesh.visible=false;
    this.mesh.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(this.maxPoints*6),3));
    this.mesh.geometry.setAttribute('aTangent',new T.BufferAttribute(new Float32Array(this.maxPoints*6),3));
    this.mesh.geometry.setAttribute('aChannel',new T.BufferAttribute(new Float32Array(this.maxPoints*8),4));
    this.mesh.geometry.setAttribute('aFork',new T.BufferAttribute(new Float32Array(this.maxPoints*6),3));
    this.mesh.geometry.setIndex(new T.BufferAttribute(new Uint16Array(this.maxPoints*6),1));
    this.mesh.geometry.setDrawRange(0,0);
    scene.add(this.mesh);
  }

  add(points, group, width, strength, seed, base=0, span=1) {
    if (this.count+points.length>this.maxPoints) return;
    const g=this.mesh.geometry;
    const {position,aTangent,aChannel,aFork}=g.attributes;
    const end=points.length-1;
    for(let i=0;i<=end;i++) {
      const p=points[i], t=i/end;
      const tangent=this.tangent.subVectors(points[Math.min(end,i+1)],points[Math.max(0,i-1)]).normalize();
      const breakUp=.74+.20*Math.sin(t*17+seed)+.1*Math.cos(t*49-seed);
      const w=width*breakUp*(1-.53*t);
      const envelope=(.70+.30*Math.sin(t*Math.PI))*(1-.31*t);
      for(let side=0;side<2;side++) {
        const v=(this.count+i)*2+side;
        position.setXYZ(v,p.x,p.y,p.z);
        aTangent.setXYZ(v,tangent.x,tangent.y,tangent.z);
        aChannel.setXYZW(v,clamp(base+t*span),w,side*2-1,envelope);
        aFork.setXYZ(v,strength,group,seed);
      }
      if(i===end) continue;
      const v=(this.count+i)*2;
      g.index.array.set([v,v+1,v+2,v+1,v+3,v+2],this.indices);
      this.indices+=6;
    }
    this.count+=points.length;
  }

  bake(origin, hit, seed, branches, floor) {
    const rng=random(seed ^ 0x2d61b6);
    this.count=this.indices=0;
    const ray=new T.Vector3().subVectors(hit,origin);
    const lateral=new T.Vector3().crossVectors(ray,up).normalize();
    const length=ray.length();
    const lift=Math.min(1.65,.31+length*.19);
    const eye=hit.clone().lerp(origin,.24);
    eye.y=Math.max(hit.y,origin.y)+3.22;
    eye.z-=.29;
    const main=channel(origin,hit,64,length*.113,lift,rng);
    const sky=channel(eye,hit,64,.51,.07,rng);
    this.add(main,1,.149,1.04,0);
    this.add(sky,2,.177,1.19,0);
    this.add(streamAlong(main,lateral,.15,.7),1,.079,.47,27);
    this.add(streamAlong(main,lateral,.26,3.66),1,.057,.34,31);
    this.add(streamAlong(sky,lateral,.19,2.15),2,.086,.46,32);
    for(let i=0;i<2;i++) {
      const joint=i ? 34 : 26;
      const root=sky[joint];
      const terminal=hit.clone().addScaledVector(lateral,i ? 2.06 : -2.68);
      terminal.x-=i===0 ? 1.35 : .41;
      terminal.y=floor+.06;
      this.add(channel(root,terminal,32,.55,.31,rng),2,.091,.67,i+5,joint/64,1-joint/64);
    }
    for(let stage=1;stage<=2;stage++) {
      const spine=stage===1 ? main : sky;
      const forkCount=branches+(stage===2 ? 3 : 0);
      for(let j=0;j<forkCount;j++){
        const start=Math.round((.11+(j+rng()*.63)/forkCount*.76)*64);
        const root=spine[start];
        const spread=(.37+rng()*1.30)*(j%3===0 ? 1.29 : .78);
        const angle=j*2.399+stage*.91;
        const dest=root.clone().lerp(hit,.13+rng()*.25)
          .addScaledVector(lateral,Math.cos(angle)*spread)
          .addScaledVector(up,Math.sin(angle)*spread);
        dest.y=Math.max(.09,dest.y);
        const limb=channel(root,dest,16,spread*.22,.13*Math.cos(angle),rng);
        this.add(limb,stage,.068+rng()*.033,.44+rng()*.33,j+3,start/64,.054+rng()*.15);
        if(j%2===0) {
          const knot=limb[7+j%3];
          const tip=knot.clone().addScaledVector(lateral,Math.sin(angle)*spread*.40).addScaledVector(up,.27*Math.cos(angle)+.08);
          tip.y=Math.max(.065,tip.y);
          this.add(channel(knot,tip,8,.095,.05,rng),stage,.039,.32,j+14,start/64+.069,.081);
        }
      }
    }
    for(let i=0;i<4;i++) {
      const side=i%2===0 ? 1 : -1;
      const start=origin.clone().addScaledVector(lateral,side*(.08+i*.25));
      start.y-=.43+.09*i;
      const end=origin.clone().lerp(eye,.11+.09*i).addScaledVector(lateral,side*(.53+.067*i));
      end.y+=.36+.32*i;
      this.add(channel(start,end,16,.29,.20,rng),0,.082+i*.007,.68,i+2);
    }
    const g=this.mesh.geometry;
    g.setDrawRange(0,this.indices);
    for(const attr of [...Object.values(g.attributes),g.index]) attr.needsUpdate=true;
  }

  set(stage, time, progress, power) {
    this.mesh.visible=stage>=0 && (stage<2 || time<.73);
    if (!this.mesh.visible) return;
    const u=this.mesh.material.uniforms;
    u.uStage.value=stage;
    u.uTime.value=time;
    u.uProgress.value=progress;
    u.uPower.value=power;
  }
}

