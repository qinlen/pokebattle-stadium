import * as T from 'three';

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position,1.0);}
`;

export const distortionGLSL = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uCenter;
uniform float uAspect,uRadius,uZ,uStrength,uTime;
vec2 refractUv(vec2 uv) {
  if (uStrength < .001) return uv;
  vec2 aspect=vec2(uAspect,1.32), p=(uv-uCenter)*aspect;
  float r=length(p), d=r-uRadius;
  float width=d*37.0;
  float angle=atan(p.y,p.x);
  float ripple=sin(d*104.0)*exp(-width*width)*uStrength*(.71+.29*sin(angle*7.0+uTime*13.0));
  vec2 shifted=clamp(uv+p/max(r,.002)/aspect*ripple,0.0,1.0);
  float front=min(texture2D(uDepth,uv).r,texture2D(uDepth,shifted).r);
  return mix(uv,shifted,smoothstep(uZ-.009,uZ-.002,front));
}
`;

export function shockUniforms() {
  return { uCenter: { value: new T.Vector2() }, uAspect: { value: 1 }, uRadius: { value: 0 },
    uZ: { value: 0 }, uStrength: { value: 0 }, uTime: { value: 0 } };
}

export class ProjectedShock {
  center = new T.Vector3();
  edge = new T.Vector3();

  set(uniforms, shock, camera, size) {
    uniforms.uStrength.value = 0;
    if (!shock || shock.strength < .001) return;
    camera.updateWorldMatrix(true, false);
    const center = this.center.copy(shock.center).project(camera);
    if (Math.abs(center.x)>1.5 || Math.abs(center.y)>1.5 || Math.abs(center.z)>=1) return;
    const aspect = size.x/size.y;
    this.edge.setFromMatrixColumn(camera.matrixWorld,0).normalize().multiplyScalar(shock.radius).add(shock.center).project(camera);
    uniforms.uCenter.value.set(center.x*.5+.5,center.y*.5+.5);
    uniforms.uAspect.value=aspect;
    uniforms.uZ.value=center.z*.5+.5;
    uniforms.uRadius.value=Math.abs(this.edge.x-center.x)*.5*aspect;
    uniforms.uStrength.value=shock.strength;
    uniforms.uTime.value=shock.time;
  }
}

export class HdrPipeline {
  constructor(renderer, overlayLayer = 1) {
    this.hdr = renderer.extensions.has('EXT_color_buffer_float');
    this.layer = overlayLayer;
    const type = this.hdr ? T.HalfFloatType : T.UnsignedByteType;
    this.opaque = new T.WebGLRenderTarget(1,1,{type, depthTexture:new T.DepthTexture(1,1)});
    this.combined = new T.WebGLRenderTarget(1,1,{type});
    this.glow = new T.WebGLRenderTarget(1,1,{type, depthBuffer:false});
    this.size = new T.Vector2();
    this.ripple = new ProjectedShock();
    this.scene = new T.Scene();
    this.camera = new T.Camera();

    this.copy = new T.ShaderMaterial({
      uniforms:{ uScene:{value:this.opaque.texture}, uDepth:{value:this.opaque.depthTexture} },
      depthFunc:T.AlwaysDepth, depthWrite:true, toneMapped:false,
      vertexShader:vertex,
      fragmentShader: /* glsl */ `
        uniform sampler2D uScene,uDepth;
        varying vec2 vUv;
        void main() { gl_FragColor=texture2D(uScene,vUv); gl_FragDepth=texture2D(uDepth,vUv).r; }
      `,
    });
    this.filter = new T.ShaderMaterial({
      uniforms:{ uScene:{value:this.combined.texture}, uPixel:{value:new T.Vector2()} },
      depthTest:false, depthWrite:false, toneMapped:false, vertexShader:vertex,
      fragmentShader: /* glsl */ `
        uniform sampler2D uScene;
        uniform vec2 uPixel;
        varying vec2 vUv;
        vec3 bright(vec2 p) {
          vec3 c=texture2D(uScene,p).rgb;
          float e=max(c.r,max(c.g,c.b));
          return min(c,vec3(4.0))*smoothstep(.91,2.05,e);
        }
        void main(){
          vec3 r=bright(vUv)*.26;
          r+=(bright(vUv+uPixel)+bright(vUv-uPixel)+bright(vUv+uPixel*vec2(1,-1))+bright(vUv+uPixel*vec2(-1,1)))*.185;
          gl_FragColor=vec4(r,1.0);
        }
      `,
    });
    this.output = new T.ShaderMaterial({
      uniforms:{ uScene:{value:this.combined.texture}, uGlow:{value:this.glow.texture},uDepth:{value:this.opaque.depthTexture},
        uGlowPixel:{value:new T.Vector2()},uPixel:{value:new T.Vector2()},uBloom:{value:0},uFlash:{value:0}, ...shockUniforms() },
      depthTest:false, depthWrite:false, vertexShader:vertex,
      fragmentShader: /* glsl */ `
        uniform sampler2D uScene,uGlow;
        uniform vec2 uGlowPixel,uPixel;
        uniform float uBloom,uFlash;
        varying vec2 vUv;
        ${distortionGLSL}
        float brightness(vec3 c) { return dot(sqrt(max(c,vec3(0))),vec3(.23,.64,.13)); }
        vec3 edgeAA(vec2 uv) {
          vec3 c=texture2D(uScene,uv).rgb;
          vec3 a=texture2D(uScene,uv-vec2(uPixel.x,0)).rgb,b=texture2D(uScene,uv+vec2(uPixel.x,0)).rgb;
          vec3 d=texture2D(uScene,uv-vec2(0,uPixel.y)).rgb,e=texture2D(uScene,uv+vec2(0,uPixel.y)).rgb;
          float mid=brightness(c),lx=brightness(a),rx=brightness(b),dy=brightness(d),uy=brightness(e);
          float low=min(mid,min(min(lx,rx),min(dy,uy))),high=max(mid,max(max(lx,rx),max(dy,uy)));
          float acrossX=abs(lx+rx-2.0*mid),acrossY=abs(dy+uy-2.0*mid);
          vec3 edges=mix((d+e)*.5,(a+b)*.5,step(acrossY,acrossX));
          return mix(c,edges,.38*smoothstep(.06,.28,high-low));
        }
        void main(){
          vec2 uv=refractUv(vUv);
          vec3 color=edgeAA(uv);
          if (uBloom>0.0) {
            vec3 glow=texture2D(uGlow,uv).rgb*.30;
            glow+=(texture2D(uGlow,uv+vec2(uGlowPixel.x,0)).rgb+texture2D(uGlow,uv-vec2(uGlowPixel.x,0)).rgb+
                  texture2D(uGlow,uv+vec2(0,uGlowPixel.y)).rgb+texture2D(uGlow,uv-vec2(0,uGlowPixel.y)).rgb)*.175;
            color+=glow*uBloom;
          }
          color=color*(1.0+uFlash*1.31)+vec3(.081,.108,.19)*uFlash;
          gl_FragColor=vec4(color,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const triangle = new T.BufferGeometry();
    triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.mesh=new T.Mesh(triangle,this.copy);
    this.mesh.frustumCulled=false;
    this.scene.add(this.mesh);
  }

  render(renderer, scene, camera, vfx, { bloom = .15, bloomScale = .25 } = {}) {
    renderer.getDrawingBufferSize(this.size);
    this.opaque.setSize(this.size.x,this.size.y);
    this.combined.setSize(this.size.x,this.size.y);
    const glowOn=this.hdr && bloom>0;
    const oldTarget=renderer.getRenderTarget();
    const mask=camera.layers.mask;
    const clear=renderer.autoClear;
    const background=scene.background;
    const shadowUpdate=renderer.shadowMap.autoUpdate;
    try {
      renderer.autoClear=false;
      renderer.setRenderTarget(this.opaque);
      renderer.clear();
      camera.layers.mask=mask & ~(1<<this.layer);
      renderer.render(scene,camera);

      renderer.setRenderTarget(this.combined);
      renderer.clear();
      this.mesh.material=this.copy;
      renderer.render(this.scene,this.camera);
      camera.layers.set(this.layer);
      vfx.prepareDepth(this.opaque.depthTexture,this.size,camera);
      scene.background=null;
      renderer.shadowMap.autoUpdate=false;
      renderer.render(scene,camera);

      const output=this.output.uniforms;
      output.uFlash.value=vfx.flash ?? 0;
      output.uPixel.value.set(1/this.size.x,1/this.size.y);
      output.uBloom.value=glowOn ? bloom : 0;
      if (glowOn) {
        this.glow.setSize(Math.max(1,Math.round(this.size.x*bloomScale)),Math.max(1,Math.round(this.size.y*bloomScale)));
        this.filter.uniforms.uPixel.value.set(.47/this.glow.width,.47/this.glow.height);
        output.uGlowPixel.value.set(1.3/this.glow.width,1.3/this.glow.height);
        renderer.setRenderTarget(this.glow);
        this.mesh.material=this.filter;
        renderer.render(this.scene,this.camera);
      }
      renderer.setRenderTarget(oldTarget);
      this.ripple.set(output,vfx.shock,camera,this.size);
      this.mesh.material=this.output;
      renderer.render(this.scene,this.camera);
    } finally {
      camera.layers.mask=mask;
      scene.background=background;
      renderer.shadowMap.autoUpdate=shadowUpdate;
      renderer.autoClear=clear;
      renderer.setRenderTarget(oldTarget);
    }
  }

  dispose() {
    [this.opaque,this.combined,this.glow,this.mesh.geometry,this.copy,this.filter,this.output].forEach((resource)=>resource.dispose());
  }
}
