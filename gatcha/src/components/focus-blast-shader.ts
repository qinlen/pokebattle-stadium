export const FOCUS_BLAST_FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform vec2 uBuffer;
uniform vec2 uOrigin;
uniform vec2 uHead;
uniform vec2 uDirection;
uniform vec2 uTarget;
uniform float uScale;
uniform float uTime;
uniform float uCharge;
uniform float uFlight;
uniform float uImpact;
uniform float uSeed;
uniform float uIntensity;
out vec4 fragColor;

const vec3 COBALT = vec3(0.095, 0.265, 0.92);
const vec3 CYAN = vec3(0.20, 0.81, 1.0);
const vec3 WHITE = vec3(0.95, 0.99, 1.0);

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031 + uSeed * 0.0017);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
}

float feather(float value, float start, float end) {
    return 1.0 - smoothstep(start, end, value);
}

void over(inout vec4 light, vec3 color, float opacity) {
    float a = clamp(opacity, 0.0, 1.0);
    light = vec4(color * a, a) + light * (1.0 - a);
}

vec2 flightSpace(vec2 p) {
    return vec2(dot(p, uDirection), dot(p, vec2(-uDirection.y, uDirection.x)));
}

void sphere(inout vec4 light, vec2 p, float time, float power) {
    float r = length(p);
    if (r >= 2.37) return;

    float glow = exp(-1.02 * r * r) * feather(r, 1.34, 2.36);
    over(light, COBALT, glow * power * 0.58);
    over(light, CYAN, exp(-2.9 * r * r) * feather(r, 1.0, 1.82) * power * 0.40);

    if (r >= 1.47) return;
    float z = sqrt(max(0.0, 1.0 - dot(p, p)));
    vec2 flow = vec2(p.x + z * 0.38, p.y - z * 0.21);
    float n = noise(flow * 4.5 + vec2(time * -2.3, time * 0.58));
    float grain = noise(flow * 9.4 + vec2(n * 2.1, -time * 1.3));
    float radius = r + (n - 0.5) * 0.19 + (grain - 0.5) * 0.07;
    float body = feather(radius, 0.88, 1.10);
    float hot = exp(-dot(p * vec2(1.11, 1.58) - vec2(-0.13, -0.15),
                         p * vec2(1.11, 1.58) - vec2(-0.13, -0.15)) * 2.45);
    float stream = sin(12.0 * flow.y + 7.0 * flow.x * flow.x + 7.0 * n + z * 3.3 - time * 18.0);
    float seams = feather(abs(stream), 0.052, 0.24) * smoothstep(0.21, 0.79, grain);
    float thermal = clamp(hot * (0.88 + n * 0.36) + seams * 0.44 + z * 0.16, 0.0, 1.0);
    vec3 color = mix(COBALT, CYAN, smoothstep(0.04, 0.70, thermal));
    color = mix(color, WHITE, smoothstep(0.50, 0.96, thermal));
    over(light, color, power * body * 0.96);

    float angular = atan(p.y, p.x + 0.0001);
    float broken = smoothstep(-0.35, 0.86, sin(angular * 5.0 - time * 12.5 + n * 1.57));
    float rim = feather(abs(radius - 0.96), 0.026, 0.12) * broken;
    float filament = feather(abs(radius - 1.17 - 0.10 * sin(angular * 3.0 + time * 13.0)), 0.018, 0.066);
    filament *= smoothstep(0.17, 0.94, sin(angular * 4.0 - time * 7.9 + grain * 2.0));
    over(light, mix(WHITE, CYAN, 0.40), power * rim * 0.75);
    over(light, CYAN, power * filament * 0.66);
}

void charge(inout vec4 light, vec2 p) {
    float strength = smoothstep(0.0, 0.62, uCharge);
    float radius = mix(5.0, 26.0, smoothstep(0.0, 0.97, uCharge));
    float r = length(p);
    if (r >= 81.0) return;
    float angle = atan(p.y, p.x + 0.0001);
    float collapse = mix(60.0, 30.0, uCharge);
    float phase = r / 13.0 + uTime * 9.0;
    float current = smoothstep(0.72, 0.995, sin(angle * 6.0 + phase + sin(angle * 2.0) * 1.1));
    float slip = smoothstep(0.13, 0.97, cos(angle * 3.0 - r * 0.048 - uTime * 6.4));
    float reach = smoothstep(radius * 0.64, radius * 1.09, r) * feather(r, collapse * 0.66, collapse);
    over(light, CYAN, current * slip * reach * strength * 0.69);
    sphere(light, flightSpace(p) / radius, uTime, smoothstep(0.0, 0.23, uCharge));
}

void projectile(inout vec4 light, vec2 p) {
    vec2 axis = flightSpace(p);
    float behind = -axis.x;
    float trail = mix(42.0, 123.0, smoothstep(0.0, 0.39, uFlight));
    float stretch = clamp(behind / trail, 0.0, 1.0);
    if (behind > 0.0 && behind < trail && abs(axis.y) < 38.0) {
        float phase = behind * 0.092 - uTime * 31.0;
        float ripple = sin(phase) * (4.3 + stretch * 4.8);
        float taper = mix(20.0, 6.0, stretch);
        float energy = feather(stretch, 0.19, 1.0) * smoothstep(0.0, 14.0, behind);
        float outer = feather(abs(axis.y) / taper, 0.23, 1.49);
        float blueStream = feather(abs(axis.y - ripple) / taper, 0.0, 0.69);
        float whiteThread = feather(abs(axis.y + ripple * 0.39), 0.48, 2.6);
        float flakes = 0.59 + 0.41 * noise(vec2(phase * 0.61, axis.y * 0.18));
        over(light, COBALT, outer * energy * 0.49);
        over(light, CYAN, blueStream * energy * flakes * 0.74);
        over(light, WHITE, whiteThread * energy * flakes * 0.80);
    }

    float boost = 1.0 + 0.07 * sin(uTime * 42.0);
    sphere(light, axis / (vec2(32.0, 23.0) * boost), uTime + 0.27, 1.0);
}

void impact(inout vec4 light, vec2 p) {
    float age = uImpact;
    vec2 axis = flightSpace(p);
    vec2 shifted = axis - vec2(8.0 + age * 15.0, -age * 9.0);
    float span = 21.0 + 79.0 * (1.0 - exp(-age * 10.8));
    vec2 blast = shifted / vec2(span, span * 0.71);
    float r = length(blast);
    if (r >= 1.55) return;

    float theta = atan(blast.y, blast.x + 0.0001);
    float advection = age * 5.0;
    float grain = noise(blast * vec2(6.4, 5.2) + vec2(-advection, 0.72 * advection));
    float immediate = exp(-age * 10.0);
    float release = smoothstep(0.006, 0.052, age) * feather(age, 0.080, 0.22);
    float ion = feather(age, 0.11, 0.78);
    float density = feather(r + (grain - 0.5) * 0.24, 0.04, 0.95);
    over(light, COBALT, density * ion * 0.30);
    over(light, CYAN, density * density * (0.26 * ion + 0.23 * immediate + 0.20 * release));

    float phi = theta + 0.20 * sin(theta * 2.0 - 0.35) + 0.09 * sin(theta * 9.0);
    float chisel = feather(abs(sin(phi * 5.5)), 0.04, 0.52);
    float rayLength = 0.68 + 0.28 * noise(vec2(cos(theta) * 9.0, sin(theta) * 9.0));
    float forward = 0.80 + 0.20 * smoothstep(-0.48, 0.78, blast.x);
    float plume = chisel * feather(r, 0.24, rayLength + 0.32) * (0.48 + 0.52 * grain);
    over(light, mix(CYAN, WHITE, max(immediate, release * 0.71)), plume * ion * forward * 0.88);

    float plane = feather(abs(shifted.y - sin(age * 15.0) * r * 2.4), 0.3, 3.5 + immediate * 2.8);
    float speed = feather(abs(blast.x), 0.25, 1.30) * plane * immediate;
    over(light, WHITE, speed * 0.92);

    vec2 core = shifted / vec2(25.0 + release * 12.0, 16.0 + release * 7.0);
    float hot = exp(-dot(core, core) * 1.46) * feather(r, 0.68, 1.38);
    over(light, WHITE, hot * (immediate * 0.94 + release * 0.18));

    float coarse = noise(blast * 12.0 + 3.2 * grain - advection);
    float copper = smoothstep(0.79, 0.99, coarse) * smoothstep(0.24, 0.46, r) * feather(r, 0.52, 1.02);
    over(light, vec3(1.0, 0.69, 0.36), copper * feather(age, 0.16, 0.46) * 0.56);
}

void main() {
    vec2 point = vec2(gl_FragCoord.x, uBuffer.y - gl_FragCoord.y) * uSize / uBuffer;
    vec4 light = vec4(0.0);
    if (uCharge > 0.0) charge(light, (point - uOrigin) / uScale);
    if (uFlight > 0.0) projectile(light, (point - uHead) / uScale);
    if (uImpact >= 0.0 && uImpact < 0.86) impact(light, (point - uTarget) / uScale);
    fragColor = light * uIntensity;
}
`;
