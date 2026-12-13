import * as T from 'three';

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * .5 + .5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const brightPass = /* glsl */ `
  vec3 bloomEnergy(vec3 color) {
    float peak = max(color.r, max(color.g, color.b));
    float knee = .42;
    float transition = clamp(peak - 1.02 + knee, 0.0, 2.0 * knee);
    float excess = max(peak - 1.02, transition * transition / (4.0 * knee));
    return color * (excess / max(peak, .0001));
  }
`;

function screenMaterial(uniforms, fragmentShader, toneMapped = false) {
  return new T.ShaderMaterial({
    uniforms,
    fragmentShader,
    vertexShader: screenVertex,
    toneMapped,
    depthTest: false,
    depthWrite: false,
    blending: T.NoBlending,
  });
}

function renderTarget(type, depthBuffer = false) {
  return new T.WebGLRenderTarget(1, 1, {
    type,
    colorSpace: T.LinearSRGBColorSpace,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer,
    resolveDepthBuffer: false,
  });
}

function supportedSamples(gl, colorFormat) {
  const color = gl.getInternalformatParameter(gl.RENDERBUFFER, colorFormat, gl.SAMPLES);
  const depth = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES);
  return Array.from(color ?? []).find((samples) => samples > 1 && samples <= 4 && depth?.includes(samples)) ?? 0;
}

export function createSandboxRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    premultipliedAlpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.info.autoReset = false;

  const gl = renderer.getContext();
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const world = renderTarget(type, true);
  world.samples = supportedSamples(gl, hdr ? gl.RGBA16F : gl.RGBA8);
  const down = hdr ? Array.from({ length: 5 }, () => renderTarget(type)) : [];
  const up = hdr ? Array.from({ length: down.length - 1 }, () => renderTarget(type)) : [];
  const single = hdr ? renderTarget(type) : null;

  const reduce = screenMaterial({
    uSource: { value: null },
    uOffset: { value: new T.Vector2() },
    uExtract: { value: true },
  }, /* glsl */ `
    uniform sampler2D uSource;
    uniform vec2 uOffset;
    uniform bool uExtract;
    varying vec2 vUv;
    ${brightPass}
    vec3 tap(vec2 uv) {
      vec3 color = texture2D(uSource, uv).rgb;
      return uExtract ? bloomEnergy(color) : color;
    }
    void main() {
      vec3 color = tap(vUv + uOffset) + tap(vUv - uOffset);
      color += tap(vUv + vec2(uOffset.x, -uOffset.y));
      color += tap(vUv + vec2(-uOffset.x, uOffset.y));
      gl_FragColor = vec4(color * .25, 1.0);
    }
  `);

  const tent = /* glsl */ `
    vec3 tentSample(sampler2D source, vec2 uv, vec2 pixel) {
      vec2 x = vec2(pixel.x, 0.0);
      vec2 y = vec2(0.0, pixel.y);
      vec3 sum = texture2D(source, uv).rgb * 4.0;
      sum += (texture2D(source, uv + x).rgb + texture2D(source, uv - x).rgb
           +  texture2D(source, uv + y).rgb + texture2D(source, uv - y).rgb) * 2.0;
      sum += texture2D(source, uv + x + y).rgb + texture2D(source, uv - x - y).rgb
           + texture2D(source, uv + x - y).rgb + texture2D(source, uv - x + y).rgb;
      return sum / 16.0;
    }
  `;

  const expand = screenMaterial({
    uBase: { value: null },
    uCoarse: { value: null },
    uPixel: { value: new T.Vector2() },
  }, /* glsl */ `
    uniform sampler2D uBase, uCoarse;
    uniform vec2 uPixel;
    varying vec2 vUv;
    ${tent}
    void main() {
      vec3 base = texture2D(uBase, vUv).rgb;
      gl_FragColor = vec4(mix(base, tentSample(uCoarse, vUv, uPixel), .66), 1.0);
    }
  `);

  const output = screenMaterial({
    uWorld: { value: world.texture },
    uBloom: { value: world.texture },
    uStrength: { value: 0 },
    uSingle: { value: false },
    uFallbackAA: { value: world.samples === 0 },
    uPixel: { value: new T.Vector2() },
    uBloomPixel: { value: new T.Vector2() },
  }, /* glsl */ `
    uniform sampler2D uWorld, uBloom;
    uniform vec2 uPixel, uBloomPixel;
    uniform float uStrength;
    uniform bool uSingle, uFallbackAA;
    varying vec2 vUv;
    ${brightPass}
    ${tent}
    float luma(vec3 color) { return dot(sqrt(max(color, 0.0)), vec3(.2126, .7152, .0722)); }
    vec3 edgeSample() {
      vec3 center = texture2D(uWorld, vUv).rgb;
      if (!uFallbackAA) return center;
      vec3 left = texture2D(uWorld, vUv - vec2(uPixel.x, 0.0)).rgb;
      vec3 right = texture2D(uWorld, vUv + vec2(uPixel.x, 0.0)).rgb;
      vec3 low = texture2D(uWorld, vUv - vec2(0.0, uPixel.y)).rgb;
      vec3 high = texture2D(uWorld, vUv + vec2(0.0, uPixel.y)).rgb;
      float mid = luma(center);
      float acrossX = abs(luma(left) + luma(right) - 2.0 * mid);
      float acrossY = abs(luma(low) + luma(high) - 2.0 * mid);
      vec3 edge = acrossX > acrossY ? (left + right) * .5 : (low + high) * .5;
      return mix(center, edge, .3 * smoothstep(.06, .22, max(acrossX, acrossY)));
    }
    void main() {
      vec3 sceneColor = edgeSample();
      if (uStrength > 0.0) {
        vec3 scattered = uSingle ? tentSample(uBloom, vUv, uBloomPixel) : texture2D(uBloom, vUv).rgb;
        sceneColor += uStrength * (scattered - bloomEnergy(sceneColor));
      }
      gl_FragColor = vec4(max(sceneColor, vec3(0.0)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `, true);

  const screen = new T.Scene();
  const screenCamera = new T.Camera();
  const screenTriangle = new T.BufferGeometry();
  screenTriangle.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const screenMesh = new T.Mesh(screenTriangle, output);
  screenMesh.frustumCulled = false;
  screen.add(screenMesh);
  renderer.initRenderTarget(world);

  const timing = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending = [];
  const drawingSize = new T.Vector2();
  let gpuMs = null;
  let gpuSampleId = 0;
  let cpuMs = 0;
  let worldCalls = 0;
  let mode = 'multi';
  let lastSize = '';

  function resize(width, height, dpr = 1) {
    const sizeKey = [width, height, dpr].join('/');
    if (sizeKey === lastSize) return;
    lastSize = sizeKey;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(drawingSize);
    const { x, y } = drawingSize;
    world.setSize(x, y);
    for (let level = 0; level < down.length; level++) {
      const scale = 2 ** (level + 1);
      down[level].setSize(Math.max(1, Math.ceil(x / scale)), Math.max(1, Math.ceil(y / scale)));
      up[level]?.setSize(down[level].width, down[level].height);
    }
    single?.setSize(Math.max(1, Math.ceil(x / 4)), Math.max(1, Math.ceil(y / 4)));
    output.uniforms.uPixel.value.set(1 / x, 1 / y);
  }

  function pass(material, target) {
    screenMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(screen, screenCamera);
  }

  function reduceTo(source, target, extract, radius = .5) {
    reduce.uniforms.uSource.value = source.texture;
    reduce.uniforms.uExtract.value = extract;
    reduce.uniforms.uOffset.value.set(radius / source.width, radius / source.height);
    pass(reduce, target);
  }

  function bloom() {
    if (mode === 'single') {
      reduceTo(world, single, true, 1);
      return single;
    }
    reduceTo(world, down[0], true);
    for (let level = 1; level < down.length; level++) reduceTo(down[level - 1], down[level], false);
    let radiance = down.at(-1);
    for (let level = up.length - 1; level >= 0; level--) {
      expand.uniforms.uBase.value = down[level].texture;
      expand.uniforms.uCoarse.value = radiance.texture;
      expand.uniforms.uPixel.value.set(1 / radiance.width, 1 / radiance.height);
      pass(expand, up[level]);
      radiance = up[level];
    }
    return radiance;
  }

  function beginTimer() {
    if (!timing || gl.isContextLost()) return null;
    if (gl.getParameter(timing.GPU_DISJOINT_EXT)) {
      while (pending.length) gl.deleteQuery(pending.shift());
      gpuMs = null;
      return null;
    }
    while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = pending.shift();
      gpuMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gpuSampleId++;
      gl.deleteQuery(query);
    }
    if (pending.length >= 8) return null;
    const query = gl.createQuery();
    if (query) gl.beginQuery(timing.TIME_ELAPSED_EXT, query);
    return query;
  }

  function render(scene, camera) {
    const started = performance.now();
    const query = beginTimer();
    renderer.info.reset();
    try {
      renderer.setRenderTarget(world);
      renderer.render(scene, camera);
      worldCalls = renderer.info.render.calls;
      const glow = hdr && mode !== 'off' ? bloom() : null;
      output.uniforms.uStrength.value = glow ? .26 : 0;
      output.uniforms.uSingle.value = mode === 'single';
      if (glow) {
        output.uniforms.uBloom.value = glow.texture;
        output.uniforms.uBloomPixel.value.set(1 / glow.width, 1 / glow.height);
      }
      pass(output, null);
    } finally {
      if (query) {
        gl.endQuery(timing.TIME_ELAPSED_EXT);
        pending.push(query);
      }
      cpuMs = performance.now() - started;
    }
  }

  return {
    renderer,
    resize,
    render,
    setExposure(value) {
      if (Number.isFinite(value)) renderer.toneMappingExposure = T.MathUtils.clamp(value, .2, 3);
    },
    setBloom(value) {
      if (['multi', 'single', 'off'].includes(value)) mode = value;
    },
    stats() {
      return {
        hdr,
        aa: world.samples ? `${world.samples}× MSAA` : 'edge filter',
        bloom: hdr ? mode : 'off',
        width: drawingSize.x,
        height: drawingSize.y,
        cpuMs,
        gpuMs,
        gpuSampleId,
        gpuTiming: Boolean(timing),
        drawCalls: renderer.info.render.calls,
        worldCalls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },
    dispose() {
      while (pending.length) gl.deleteQuery(pending.shift());
      for (const resource of [world, single, ...down, ...up, reduce, expand, output, screenTriangle]) resource?.dispose();
      renderer.dispose();
    },
  };
}
