import * as T from 'three';
import { clamp, noise, random } from './primitives.js';

const TAU=2*Math.PI;

function fractureGeometry() {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(4200),3));
  g.setAttribute('aTrace',new T.BufferAttribute(new Float32Array(4200),3));
  g.setDrawRange(0,0);
  return g;
}

const projectionVertex=/* glsl */`
  varying vec2 vP;
  void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`;

export class GroundDischarge {
  constructor(scene) {
    this.seed=null;
    this.fractures=new T.Mesh(fractureGeometry(),new T.ShaderMaterial({
      uniforms:{uAge:{value:0},uPower:{value:0},uEnergy:{value:0}},
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:/* glsl */`
        attribute vec3 aTrace;
        varying vec3 vTrace;
        varying vec2 vLocal;
        void main(){vTrace=aTrace;vLocal=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
      `,
      fragmentShader:/* glsl */`
        varying vec3 vTrace;
        varying vec2 vLocal;
        uniform float uAge,uPower,uEnergy;
        ${noise}
        void main(){
          float r=vTrace.y, branch=vTrace.z;
          float conduct=smoothstep(r*.072-.043,r*.072+.020,uAge);
          float threshold=abs(vTrace.x)+.17*noise(vLocal*23.0);
          float paper=1.0-smoothstep(.59,1.0,threshold);
          float vein=exp(-threshold*threshold*31.0);
          float front=exp(-abs(uAge-r*.069)*18.0);
          float reillume=(.16+.84*pow(.5+.5*sin(uAge*43.0-r*11.0+branch*5.3),3.0))*exp(-uAge*2.61);
          float glow=(front*1.8+reillume*1.06+uEnergy*.49)*exp(-r*.18)*uPower;
          vec3 ink=vec3(.009,.008,.013);
          vec3 hot=vec3(.42,.146,.064);
          vec3 ion=vec3(.26,.39,1.7);
          vec3 color=mix(ink,hot,glow*.68)+vein*(ion*glow+vec3(1.00,1.14,1.28)*front*2.26);
          float alpha=paper*conduct*(.44+.48*vein)*uPower*(1.0-smoothstep(1.46,2.13,uAge));
          gl_FragColor=vec4(color,alpha);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.pressure=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{uAge:{value:0},uPower:{value:0},uSeed:{value:0}},
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:projectionVertex,
      fragmentShader:/* glsl */`
        uniform float uAge,uPower,uSeed;
        varying vec2 vP;
        ${noise}
        void main(){
          vec2 p=vP*vec2(1.0,1.12);
          float angle=atan(p.y,p.x);
          float n=noise(p*8.0+uSeed);
          float r=length(p)+(.072*sin(angle*5.0+uSeed)+.050*sin(angle*13.0-uAge*12.0)+.064*n);
          float front=.07+uAge*1.81;
          float rough=r-front;
          float tendril=exp(-rough*rough*(490.0+350.0*n));
          float wake=exp(-abs(rough+.073)*15.0)*(1.0-smoothstep(.01,.065,rough));
          float fragment=smoothstep(.21,.73,noise(vec2(angle*8.0, uSeed+uAge*4.0)));
          float center=exp(-r*r/(.009+uAge*.14))*exp(-uAge*10.0);
          float corona=exp(-abs(rough+.11)*24.0)*(1.0-smoothstep(.0,.09,rough));
          vec3 color=vec3(.38,.53,1.20)*tendril*fragment*1.66
                    +vec3(.18,.25,.62)*wake*.65
                    +vec3(.73,.44,.20)*corona*n*.38+vec3(.98,1.17,1.85)*center*2.34;
          float life=min(1.0,uAge*43.0+.35)*exp(-uAge*5.1);
          gl_FragColor=vec4(color,life*uPower);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.pressure.rotation.x=-Math.PI/2;
    this.fractures.frustumCulled=false;
    this.pressure.frustumCulled=false;
    this.fractures.renderOrder=3;
    this.pressure.renderOrder=4;
    this.fractures.visible=this.pressure.visible=false;
    scene.add(this.fractures,this.pressure);
  }

  bake(seed) {
    if(this.seed===seed) return;
    this.seed=seed;
    const rng=random(seed^0x16752c);
    const g=this.fractures.geometry;
    const {position,aTrace}=g.attributes;
    let count=0;
    const stitch=(points,width,id,distance=0)=>{
      const angles=points.map((p,i)=>{
        const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
        return Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI*.5;
      });
      let arc=distance;
      for(let i=0;i<points.length-1;i++){
        const a=points[i], b=points[i+1], dx=b[0]-a[0], dz=b[1]-a[1];
        const next=arc+Math.hypot(dx,dz);
        const w=width*(1-i/points.length*.84)*(.84+rng()*.32);
        const v=w*(1-(i+1)/points.length*.84)*(.84+rng()*.32);
        for(const [point,angle,side,thickness,t] of [[a,angles[i],-1,w,arc],[a,angles[i],1,w,arc],[b,angles[i+1],1,v,next],
          [a,angles[i],-1,w,arc],[b,angles[i+1],1,v,next],[b,angles[i+1],-1,v,next]]){
          position.setXYZ(count,point[0]+Math.cos(angle)*side*thickness,.011,point[1]+Math.sin(angle)*side*thickness);
          aTrace.setXYZ(count,side,t,id);
          count++;
        }
        arc=next;
      }
    };
    for(let arm=0;arm<10;arm++){
      const direction=arm*TAU/10+(rng()-.5)*.43;
      const span=1.24+rng()*2.68;
      const points=[[0,0]];
      for(let i=1;i<=10;i++){
        const t=i/10, bend=(rng()-.5)*.46*Math.sin(Math.PI*t)+Math.sin(t*3.7+arm)*.31*t;
        points.push([Math.cos(direction)*span*t-Math.sin(direction)*bend,Math.sin(direction)*span*t+Math.cos(direction)*bend]);
      }
      stitch(points,.040+rng()*.045,arm);
      for(const offset of [3,5,7]){
        const root=points[offset],angle=direction+(offset===5?1:-1)*(.37+rng()*.83);
        const reach=(.28+rng()*.89)*(1-offset*.053);
        const fork=[root];
        for(let j=1;j<=4;j++){
          const p=j/4,turn=angle+(rng()-.5)*.56;
          fork.push([root[0]+Math.cos(turn)*reach*p,root[1]+Math.sin(turn)*reach*p]);
        }
        stitch(fork,.028,arm+offset,span*offset/10);
      }
    }
    g.setDrawRange(0,count);
    position.needsUpdate=aTrace.needsUpdate=true;
  }

  set(ground,age,power,energy,seed) {
    this.fractures.visible=age>=0 && age<2.12;
    this.pressure.visible=age>=0 && age<.61;
    if (!this.fractures.visible) return;
    this.bake(seed);
    this.fractures.position.copy(ground);
    this.fractures.position.y+=.022;
    const reach=.45+.58*clamp(power);
    this.fractures.scale.set(reach,1,reach);
    const u=this.fractures.material.uniforms;
    u.uAge.value=age;
    u.uPower.value=power;
    u.uEnergy.value=energy;
    if (!this.pressure.visible) return;
    this.pressure.position.copy(ground);
    this.pressure.position.y+=.051;
    this.pressure.scale.setScalar(4.2*reach);
    const floor=this.pressure.material.uniforms;
    floor.uAge.value=age;
    floor.uPower.value=power;
    floor.uSeed.value=seed%71*.23;
  }
}
