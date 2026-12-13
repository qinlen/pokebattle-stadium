export const OVERHEAT_VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aBox;
layout(location = 1) in vec4 aMotion;
layout(location = 2) in float aKind;

uniform vec2 uSize;
out vec2 vLocal;
flat out vec3 vState;
flat out highp int vKind;

const vec2 QUAD[6] = vec2[6](
    vec2(-1.0, -1.0), vec2(-1.0,  1.0), vec2( 1.0, -1.0),
    vec2( 1.0, -1.0), vec2(-1.0,  1.0), vec2( 1.0,  1.0)
);

void main() {
    vLocal = QUAD[gl_VertexID];
    vState = aMotion.yzw;
    vKind = int(aKind + 0.5);

    float c = cos(aMotion.x);
    float s = sin(aMotion.x);
    vec2 point = aBox.xy + mat2(c, s, -s, c) * (vLocal * aBox.zw);
    vec2 clip = point / uSize * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`;

export const OVERHEAT_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vLocal;
flat in vec3 vState;
flat in highp int vKind;
out vec4 fragColor;

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f *= f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

vec3 flameColor(float heat) {
    vec3 red = vec3(0.78, 0.070, 0.016);
    vec3 orange = vec3(1.0, 0.31, 0.033);
    vec3 saffron = vec3(1.0, 0.65, 0.105);
    vec3 gold = vec3(1.0, 0.89, 0.47);
    vec3 color = mix(red, orange, smoothstep(0.15, 0.51, heat));
    color = mix(color, saffron, smoothstep(0.48, 0.76, heat));
    color = mix(color, gold, smoothstep(0.72, 0.97, heat));
    return mix(color, vec3(1.0, 0.96, 0.78), smoothstep(0.97, 1.17, heat));
}

vec4 flame(vec2 p, float life, vec2 seed) {
    float lift = 1.0 - smoothstep(-0.62, 0.54, p.y);
    vec2 flow = vec2(p.x * 2.9, p.y * 1.9 + life * 2.6) + seed;
    float billow = noise(flow);
    float swirl = noise(flow * 0.71 + vec2(8.1, 5.4));

    p.x += (billow - 0.48) * (0.27 + 0.44 * lift);
    p.y += (swirl - 0.5) * 0.29;
    float fold = noise(vec2(p.x * 4.6, p.y * 3.45 + life * 3.4) + seed + swirl * 1.8);
    float thread = noise(vec2(p.x * 9.1, p.y * 2.65 + life * 4.9) + seed + fold * 2.3);
    float fray = noise(vec2(p.x * 8.2, p.y * 9.8 + life * 6.3) + seed + thread * 1.8);

    float width = mix(0.37, 0.67, smoothstep(-0.58, 0.41, p.y));
    float body = 1.0 - length(vec2(p.x / width, (p.y - 0.07) * 1.22));
    float density = body + (billow - 0.5) * 0.52 + (fold - 0.5) * 0.41
                         + (thread - 0.5) * (0.33 + 0.44 * lift) + (fray - 0.5) * (0.16 + 0.24 * lift);
    float alpha = smoothstep(-0.18, 0.37, density);
    float hotFold = smoothstep(0.50, 0.81, thread) * smoothstep(0.13, 0.47, density);
    float heat = 0.17 + 0.44 * clamp(density, 0.0, 1.0) + 0.23 * billow
                      + 0.42 * hotFold + 0.10 * fray - 0.20 * life;
    vec3 tint = flameColor(heat);
    return vec4(tint, alpha * 0.92);
}

vec4 smoke(vec2 p, float life, vec2 seed) {
    vec2 flow = p * 2.4 + vec2(life * 0.84, life * 1.56) + seed;
    float billow = noise(flow);
    float detail = noise(flow * 2.30 + 1.24 * billow);
    vec2 bent = p + vec2(billow - 0.49, detail - 0.48) * 0.28;
    float density = 1.0 - length(bent * vec2(1.07, 1.13))
                  + (billow - 0.5) * 0.67 + (detail - 0.5) * 0.26;
    float light = smoothstep(0.22, 0.82, billow + 0.20 * detail - 0.12 * p.y);
    vec3 tint = mix(vec3(0.105, 0.085, 0.092), vec3(0.39, 0.32, 0.315), light);
    return vec4(tint, smoothstep(-0.08, 0.50, density) * 0.42);
}

vec4 flash(float radiusSquared) {
    float glow = 1.0 - radiusSquared;
    vec3 tint = mix(vec3(0.91, 0.17, 0.035), vec3(1.0, 0.65, 0.24), glow * glow);
    return vec4(tint, glow * glow * glow * 0.72);
}

void main() {
    float radiusSquared = dot(vLocal, vLocal);
    if (radiusSquared >= 0.90 || vState.x <= 0.0) discard;

    // Alpha reaches zero inside the sprite's ellipse on every pass.
    float edge = 1.0 - smoothstep(0.49, 0.90, radiusSquared);
    vec2 seed = 23.0 + vec2(197.0, 127.0) * vState.z;
    vec4 sampleColor;
    if (vKind == 0) {
        sampleColor = flame(vLocal, vState.y, seed);
    } else if (vKind == 1) {
        sampleColor = smoke(vLocal, vState.y, seed);
    } else {
        sampleColor = flash(radiusSquared);
    }
    float alpha = sampleColor.a * clamp(vState.x, 0.0, 1.0) * edge;
    fragColor = vec4(sampleColor.rgb * alpha, alpha);
}
`;

