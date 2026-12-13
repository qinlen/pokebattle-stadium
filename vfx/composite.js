import * as T from 'three';
import { clamp, noise } from './primitives.js';
import { distortionGLSL, ProjectedShock, shockUniforms } from './pipeline.js';

const projectVertex = /* glsl */`
  varying vec2 vUv;
  void main() { vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
`;

export class ShockRing {
  constructor(scene) {
    const geometry = new T.RingGeometry(.82, 1, 96, 4);
    this.mesh = new T.Mesh(geometry, new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGain: { value: 0 } },
      transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uTime;
        varying vec2 vLocal;
        void main() {
          vec3 p=position;
          vLocal=p.xy;
          float a=atan(p.y,p.x);
          p.xy*=1.0+.023*sin(a*9.0+uTime*19.0)+.014*cos(a*17.0-uTime*15.0);
          p.z+=.035+.04*sin(a*6.0+uTime*3.0);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime,uGain;
        varying vec2 vLocal;
        ${noise}
        void main() {
          float n=noise(vLocal*13.0-uTime*vec2(2.1,-1.67));
          float r=length(vLocal)+.018*(n-.5);
          float crest=(r-.958)*55.0, wake=(r-.925)*23.0;
          float edge=exp(-crest*crest), tail=exp(-wake*wake)*.39;
          float parts=smoothstep(.08,.65,n);
          gl_FragColor=vec4(mix(vec3(.29,.087,.53),vec3(.89,.56,.78),edge),uGain*(edge+tail)*parts);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  set(position, radius, time, strength) {
    this.mesh.visible = strength > .01;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(position);
    this.mesh.scale.setScalar(radius);
    this.mesh.material.uniforms.uTime.value = time;
    this.mesh.material.uniforms.uGain.value = strength;
  }
}

export class RefractionPass {
  constructor() {
    this.target = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) });
    this.target.texture.colorSpace = T.SRGBColorSpace;
    this.size = new T.Vector2();
    this.projected = new ProjectedShock();
    this.scene = new T.Scene();
    this.camera = new T.Camera();
    this.mesh = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({
      uniforms: { uScene: { value: this.target.texture }, uDepth: { value: this.target.depthTexture },
        ...shockUniforms() },
      depthTest: false, depthWrite: false,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv=position.xy*.5+.5; gl_Position=vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uScene;
        varying vec2 vUv;
        ${distortionGLSL}
        void main() {
          gl_FragColor=texture2D(uScene,refractUv(vUv));
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.geometry.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0], 3));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  render(renderer, scene, camera, shock) {
    if (!shock || shock.strength < .001 || renderer.getRenderTarget() !== null || renderer.getScissorTest()) {
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(this.size);
    const uniforms = this.mesh.material.uniforms;
    this.projected.set(uniforms, shock, camera, this.size);
    if (uniforms.uStrength.value < .001) {
      renderer.render(scene, camera);
      return;
    }
    this.target.setSize(this.size.x, this.size.y);

    renderer.setRenderTarget(this.target);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.target.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export function emberGenAtlas(texture, { columns, rows, frames = columns * rows, fps = 30 }) {
  if (!texture?.isTexture || ![columns, rows, frames].every((v) => Number.isInteger(v) && v > 0)
      || frames > columns * rows || !Number.isFinite(fps) || fps <= 0
      || !texture.image?.width || !texture.image?.height
      || texture.image.width % columns || texture.image.height % rows) {
    throw new RangeError('Atlas boyutu, ızgara, kare sayısı ve FPS değerlerini kontrol edin.');
  }
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return { texture, columns, rows, frames, fps };
}

export class Flipbook {
  constructor(scene) {
    const geometry = new T.PlaneGeometry(2, 2, 10, 10);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, .23 * (1 - Math.min(1.8, x*x + y*y)));
    }
    geometry.computeBoundingSphere();
    this.mesh = new T.Mesh(geometry, new T.ShaderMaterial({
      uniforms: { uAtlas: { value: null }, uGrid: { value: new T.Vector2() }, uInset: { value: new T.Vector2() },
        uFrame: { value: 0 }, uLast: { value: 0 }, uGain: { value: 0 }, uFlip: { value: 0 } },
      transparent: true, depthWrite: false,
      vertexShader: projectVertex,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        uniform sampler2D uAtlas;
        uniform vec2 uGrid,uInset;
        uniform float uFrame,uLast,uGain,uFlip;
        vec4 frame(float slot) {
          vec2 cell=vec2(mod(slot,uGrid.x),floor(slot/uGrid.x));
          vec2 uv=vec2(vUv.x,1.0-vUv.y);
          uv=(cell+mix(uInset,1.0-uInset,uv))/uGrid;
          uv.y=mix(uv.y,1.0-uv.y,uFlip);
          return texture2D(uAtlas,uv);
        }
        void main() {
          vec4 a=frame(floor(uFrame)), b=frame(min(uLast,ceil(uFrame)));
          a.rgb*=a.a; b.rgb*=b.a;
          vec4 c=mix(a,b,fract(uFrame));
          gl_FragColor=vec4(c.rgb/max(c.a,.001),c.a*uGain);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  set(atlas, camera, at, time, scale, gain) {
    const uniforms = this.mesh.material.uniforms;
    this.mesh.visible = Boolean(atlas && time >= 0 && time * atlas.fps < atlas.frames && gain > .006);
    if (!this.mesh.visible) {
      uniforms.uAtlas.value = null;
      return;
    }
    const { texture, columns, rows, fps, frames } = atlas;
    this.mesh.position.copy(at);
    this.mesh.scale.setScalar(scale);
    camera.getWorldQuaternion(this.mesh.quaternion);
    uniforms.uAtlas.value = texture;
    uniforms.uGrid.value.set(columns, rows);
    uniforms.uInset.value.set(.5 * columns / texture.image.width, .5 * rows / texture.image.height);
    uniforms.uFlip.value = Number(texture.flipY);
    uniforms.uFrame.value = time * fps;
    uniforms.uLast.value = frames - 1;
    uniforms.uGain.value = gain * (1 - clamp((time * fps / frames - .82) / .18));
  }
}
