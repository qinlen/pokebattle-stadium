import * as T from 'three';

export function createDebrisDust(scene, surfaceAt) {
  const capacity=280;
  const particles=Array.from({length:capacity},()=>({
    p:new T.Vector3(), velocity:new T.Vector3(), age:0, life:0, size:0, seed:0
  }));
  const xyz=new Float32Array(capacity*3), state=new Float32Array(capacity*3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('dustState',new T.BufferAttribute(state,3).setUsage(T.DynamicDrawUsage));
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ pixelHeight:{value:1080} },
    vertexShader:`attribute vec3 dustState;
      uniform float pixelHeight;
      varying vec3 props;
      varying float z;
      void main(){
        props=dustState;
        vec4 view=modelViewMatrix*vec4(position,1.);
        z=-view.z;
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(dustState.y*projectionMatrix[1][1]*pixelHeight/max(z,.01),1.,210.);
      }`,
    fragmentShader:`varying vec3 props; varying float z;
      float f(vec2 p){return fract(sin(dot(p,vec2(125.17,71.7)))*47635.71);}
      float n(vec2 p){
        vec2 q=floor(p),a=fract(p); a=a*a*(3.-2.*a);
        return mix(mix(f(q),f(q+vec2(1,0)),a.x),mix(f(q+vec2(0,1)),f(q+1.),a.x),a.y);
      }
      void main(){
        vec2 p=(gl_PointCoord-.5)*2.;
        vec2 o=p*2.6+vec2(props.z,props.x*.87);
        float density=n(o)*.63+n(o*2.1)*.24+n(o*4.5)*.13;
        float shape=clamp(1.-length(p)*(.92+.36*density),0.,1.);
        float ash=pow(shape,2.15)*smoothstep(.12,.61,density);
        float fade=smoothstep(0.,.09,props.x)*pow(max(0.,1.-props.x),1.53);
        vec3 lit=mix(vec3(.22,.184,.132),vec3(.58,.515,.394),clamp(.45-p.y*.31+density*.29,0.,1.));
        lit=mix(lit,vec3(.41,.49,.54),smoothstep(20.,70.,z)*.6);
        gl_FragColor=vec4(lit,ash*fade*.62);
        #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(geo,material);
  points.frustumCulled=false;
  points.renderOrder=4;
  scene.add(points);
  let cursor=0, randomState=83741;
  function next() {
    randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;
    return randomState/4294967296;
  }
  return {
    emit(point,strength,fracture=false) {
      const count=fracture ? 17+Math.floor(strength*15) : 2+Math.floor(strength*4);
      for(let i=0;i<count;i++) {
        const a=next()*Math.PI*2;
        const p=particles[cursor++%capacity];
        const s=(.28+next()*1.35)*(fracture?2.3:.7);
        p.p.copy(point);
        p.p.x+=Math.cos(a)*next()*.6;
        p.p.z+=Math.sin(a)*next()*.6;
        p.p.y+=next()*.43;
        p.velocity.set(Math.cos(a)*s,.45+next()*(fracture?1.75:.75),Math.sin(a)*s);
        p.age=0;
        p.life=(.58+next()*1.8)*(fracture?1.6:.72);
        p.size=(.17+next()*.43)*(fracture?1.6:.85);
        p.seed=next()*63;
      }
    },
    step(dt) {
      for(const p of particles) {
        if(p.age>=p.life) continue;
        p.age+=dt;
        p.p.addScaledVector(p.velocity,dt);
        p.p.y=Math.max(p.p.y,surfaceAt(p.p.x,p.p.z)+p.size*.2);
        p.velocity.multiplyScalar(1/(1+dt*.82));
        p.velocity.x+=dt*.18;
      }
    },
    sync(height,camera) {
      material.uniforms.pixelHeight.value=height*.5;
      const active=particles.filter(p=>p.age<p.life);
      active.sort((a,b)=>camera.position.distanceToSquared(b.p)-camera.position.distanceToSquared(a.p));
      for(let i=0;i<active.length;i++) {
        const p=active[i], u=p.age/p.life;
        p.p.toArray(xyz,i*3);
        state[i*3]=u;
        state[i*3+1]=p.size*(.7+u*2.1);
        state[i*3+2]=p.seed;
      }
      geo.setDrawRange(0,active.length);
      geo.getAttribute('position').needsUpdate=true;
      geo.getAttribute('dustState').needsUpdate=true;
      points.visible=active.length>0;
    },
    reset() { for(const p of particles) p.life=0; cursor=0; randomState=83741; },
    dispose() { scene.remove(points);geo.dispose();material.dispose(); }
  };
}
