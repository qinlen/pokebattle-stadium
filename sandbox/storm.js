import * as T from 'three';
import { flowGLSL } from '../vfx/advanced.js';

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);

export function createStormRegions(scene, capacity) {
  const bounds = new T.BoxGeometry(2, 2, 2);
  const cameraLocal = new T.Vector3();
  const regions = Array.from({ length: capacity }, () => {
    const uniforms = {
      uEye: { value: new T.Vector3() },
      uExtent: { value: new T.Vector3() },
      uSeed: { value: 0 },
      uAge: { value: 0 },
      uGrowth: { value: 0 },
      uFlash: { value: 0 },
      uLightning: { value: new T.Vector3() },
    };
    const material = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: T.BackSide,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec3 vExit;
        void main() {
          vExit = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vExit;
        uniform vec3 uEye, uExtent, uLightning;
        uniform float uSeed, uAge, uGrowth, uFlash;
        ${flowGLSL}

        float coverage(vec3 p) {
          float curl = noise3(vec3(p.xz * 2.8, uSeed + uAge * .21));
          float second = noise3(vec3(p.xz * 4.2 + 11.3, uSeed - uAge * .13));
          float bottom = -.19 + .49 * (curl - .5);
          float top = .04 + .71 * curl + .32 * second;
          vec2 footprint = p.xz + vec2(p.y * .19, .10 * sin(p.x * 4.0 + uAge * .49));
          float bigLobe = 1.0 - smoothstep(.28, .77, length((footprint + vec2(.16, -.15)) * vec2(1.02, 1.24)));
          float frontLobe = 1.0 - smoothstep(.19, .61, length((footprint - vec2(.38, .22)) * vec2(1.07, 1.23)));
          float bandLobe = 1.0 - smoothstep(.16, .57, length((footprint - vec2(-.44, .26)) * vec2(.94, 1.44)));
          float front = max(bigLobe, max(frontLobe * .88, bandLobe * .85)) * smoothstep(.21, .55, curl + .21 * second);
          float vertical = smoothstep(bottom - .14, bottom + .24, p.y) * (1.0 - smoothstep(top - .29, top, p.y));
          return vertical * front;
        }

        float density(vec3 p, vec3 drift) {
          float shape = coverage(p);
          if (shape < .18) return 0.0;
          float billow = fbm3(p * vec3(4.2, 2.8, 4.9) + drift);
          return max(0.0, shape * (.38 + billow * .92) - .28 - .16 * (1.0 - uGrowth));
        }

        float shadowDensity(vec3 p, vec3 drift) {
          float structure = coverage(p);
          return max(0.0, structure * (.54 + .42 * noise3(p * 3.6 + drift)) - .29);
        }

        void main() {
          vec3 direction = normalize(vExit - uEye);
          vec3 inv = sign(direction + .00001) / max(abs(direction), vec3(.0001));
          vec3 a = (-1.0 - uEye) * inv;
          vec3 b = ( 1.0 - uEye) * inv;
          vec3 low = min(a, b);
          vec3 high = max(a, b);
          float entry = max(0.0, max(low.x, max(low.y, low.z)));
          float exit = min(high.x, min(high.y, high.z));
          if (exit <= entry) discard;
          const int steps = 26;
          float stepSize = (exit - entry) / float(steps);
          float worldStep = stepSize * length(direction * uExtent);
          float jitter = hash3(vec3(mod(gl_FragCoord.xy, 31.0), uSeed)) * .7 + .15;
          vec3 drift = vec3(-uAge * .36, uAge * .116 + uSeed, uAge * .21);
          vec3 sunStep = vec3(-.38, 1.0, .23) / uExtent;
          vec3 ambient = vec3(.095, .132, .186);
          vec3 radiance = vec3(0.0);
          float transmittance = 1.0;
          for (int i = 0; i < steps; i++) {
            vec3 p = uEye + direction * (entry + (float(i) + jitter) * stepSize);
            float body = density(p, drift);
            if (body < .006) continue;
            float alpha = 1.0 - exp(-body * worldStep * .84 * uGrowth);
            float opticalSun = .75 * shadowDensity(p + sunStep * .8, drift) + 1.16 * shadowDensity(p + sunStep * 2.1, drift)
                             + 1.48 * shadowDensity(p + sunStep * 3.9, drift);
            vec3 daylight = vec3(.54, .57, .58) * exp(-opticalSun * 1.68);
            vec3 towardsLightning = uLightning - p;
            float lightDistance = length(towardsLightning * uExtent);
            float lightPath = lightDistance * (.38 * shadowDensity(p + towardsLightning * .26, drift) + .62 * shadowDensity(p + towardsLightning * .68, drift));
            float scattered = uFlash * exp(-lightPath * .79) / (1.0 + .16 * lightDistance * lightDistance);
            vec3 electrical = vec3(.27, .89, 2.40) * scattered * 2.6;
            radiance += transmittance * alpha * (ambient + daylight + electrical);
            transmittance *= 1.0 - alpha;
            if (transmittance < .022) break;
          }
          gl_FragColor = vec4(radiance, 1.0 - transmittance);
        }
      `,
    });
    const mesh = new T.Mesh(bounds, material);
    mesh.renderOrder = 1;
    mesh.visible = false;
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      cameraLocal.setFromMatrixPosition(camera.matrixWorld);
      uniforms.uEye.value.copy(cameraLocal).sub(mesh.position).divide(mesh.scale);
    };
    scene.add(mesh);
    return { mesh, uniforms };
  });

  function update(casts) {
    for (let i = 0; i < regions.length; i++) {
      const { mesh, uniforms } = regions[i];
      const cast = casts[i];
      const stage = cast?.phase;
      mesh.visible = Boolean(cast && stage !== 'anticipate');
      if (!mesh.visible) continue;
      const anchor = cast.impactPoint ?? cast.point;
      const progress = clamp01(cast.phaseTime / Math.max(.01, cast.phaseDuration));
      const seed = (cast.seed >>> 0) % 923;
      const age = cast.age ?? cast.phaseTime;
      let growth = stage === 'charge' ? clamp01((progress - .25) / .75) ** 2 * .65 : .79;
      if (stage === 'flight') growth = .65 + .14 * progress;
      if (stage === 'impact') growth = .79 + progress * .19;
      if (stage === 'aftermath') growth = .98 * (1 - progress ** 1.15);
      mesh.visible = growth > .016;
      if (!mesh.visible) continue;
      const drift = Math.sin(age * .32 + seed) * .8;
      mesh.position.set(anchor.x - 3.1 + drift, Math.max(anchor.y + 7.6, 10), anchor.z - 6.7 + drift * .38);
      mesh.scale.set(9.6 + growth * 4.9, 3.15 + growth * 1.78, 7.4 + growth * 2.2);
      uniforms.uExtent.value.copy(mesh.scale);
      uniforms.uAge.value = age;
      uniforms.uSeed.value = seed * .031;
      uniforms.uGrowth.value = growth;
      const flicker = .84 + .16 * Math.cos(age * 22.5 + seed);
      uniforms.uFlash.value = stage === 'impact' ? (3.8 * Math.exp(-cast.phaseTime * 7.2) + .48) * flicker : stage === 'tension' ? .67 * progress * flicker : .07;
      uniforms.uLightning.value.set(anchor.x - 3.4 + Math.sin(seed) * .51 + drift, mesh.position.y - 1.9, anchor.z - 3.0)
        .sub(mesh.position).divide(mesh.scale);
    }
  }

  return {
    update,
    dispose() {
      for (const { mesh } of regions) {
        scene.remove(mesh);
        mesh.material.dispose();
      }
      bounds.dispose();
    },
  };
}
