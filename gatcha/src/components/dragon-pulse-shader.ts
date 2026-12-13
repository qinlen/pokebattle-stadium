export const DRAGON_PULSE_FRAGMENT = `#version 300 es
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

const vec3 INDIGO = vec3(0.19, 0.095, 0.52);
const vec3 VIOLET = vec3(0.57, 0.24, 0.99);
const vec3 ROSE = vec3(0.99, 0.31, 0.77);
const vec3 IVORY = vec3(1.0, 0.91, 1.0);
const vec3 ICE = vec3(0.54, 0.85, 1.0);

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

float band(float coordinate, float width) {
    return feather(abs(coordinate), 0.0, width);
}

void over(inout vec4 light, vec3 color, float opacity) {
    float a = clamp(opacity, 0.0, 1.0);
    light = vec4(color * a, a) + light * (1.0 - a);
}

vec2 along(vec2 point, vec2 direction) {
    return vec2(dot(point, direction), dot(point, vec2(-direction.y, direction.x)));
}

void charge(inout vec4 light, vec2 p) {
    float strength = smoothstep(0.0, 0.83, uCharge);
    float radius = length(p);
    if (radius >= 56.0) return;

    float drawIn = mix(42.0, 32.0, strength);
    float aperture = feather(length(p / vec2(28.0, 14.0)), 0.08, 1.25);
    over(light, INDIGO, aperture * strength * 0.76);

    float bend = 6.0 + 10.0 * (1.0 - strength);
    float curve = p.x / drawIn;
    float phase = uTime * 27.0 + p.x * 0.16;
    float pipe = band(abs(p.y) - abs(curve) * bend - sin(phase) * 1.12, 2.7);
    float flow = smoothstep(-0.55, 0.85, sin(phase));
    float reach = feather(radius, drawIn * 0.68, drawIn);
    over(light, VIOLET, pipe * reach * flow * strength * 0.78);
    over(light, ROSE, pipe * pipe * reach * strength * 0.64);

    float glint = smoothstep(0.36, 0.94, uCharge);
    float arms = band(p.y, 1.2 + glint * 2.5) * band(p.x, 9.0 + glint * 15.0);
    float diagonals = band(abs(p.y) - abs(p.x) * 0.71, 1.4) * feather(radius, 2.0, 14.0);
    float spark = feather(length(p / vec2(11.0, 6.6)), 0.11, 1.18);
    over(light, ROSE, spark * spark * strength * 0.84);
    over(light, IVORY, (arms + diagonals * 0.49) * glint * 0.79);
}

void flight(inout vec4 light, vec2 p, float lengthInFlight) {
    float x = p.x;
    if (x <= -13.0 || x >= lengthInFlight + 29.0 || abs(p.y) >= 42.0) return;

    // Each strand winds around the same pressure spine at a different phase.
    float span = max(lengthInFlight, 1.0);
    float f = clamp(x / span, 0.0, 1.0);
    float takeoff = smoothstep(-12.0, 4.0, x);
    float cap = feather(x, lengthInFlight - 2.0, lengthInFlight + 16.0);
    float reach = takeoff * cap * smoothstep(0.0, 0.062, uFlight);
    float pulse = x * 0.126 - uTime * 39.0;
    float rippled = noise(vec2(x * 0.065 - uTime * 9.0, p.y * 0.18));
    float y = p.y - sin(pulse * 0.35) * (1.35 + 1.95 * f) - (rippled - 0.5) * 3.45;
    float width = (7.5 + 4.3 * f) * (0.87 + 0.17 * cos(pulse + 0.4));

    float soft = band(y, width * 2.45);
    float body = feather(abs(y), width * 0.16, width * 1.07);
    over(light, VIOLET, soft * soft * reach * 0.55);
    over(light, mix(VIOLET, ROSE, 0.78), body * reach * (0.78 + 0.20 * rippled));

    float strand1 = band(y - sin(pulse) * (7.0 + f * 6.3), 2.7 + f * 1.0);
    float strand2 = band(y - sin(pulse * 1.09 + 2.3) * (6.3 + f * 5.6), 1.75 + f * 0.80);
    float twist = 0.38 + 0.62 * smoothstep(-0.44, 0.88, cos(pulse));
    over(light, VIOLET, strand1 * reach * (0.9 - twist * 0.32));
    over(light, mix(ROSE, ICE, 0.35), strand2 * reach * twist * 0.84);

    float hotSpine = band(y + sin(pulse * 1.15) * 1.18, width * 0.52);
    over(light, IVORY, hotSpine * reach * (0.66 + 0.34 * rippled));

    vec2 lead = vec2(x - lengthInFlight, y);
    float spread = 12.5 + f * 4.2;
    float bow = lead.x + lead.y * lead.y * 0.039;
    float pressure = band(bow, 3.6) * band(lead.y, spread);
    float edgeTint = smoothstep(1.8, spread * 0.69, abs(lead.y));
    float shear = smoothstep(0.0, 0.12, uFlight) * feather(length(lead), 14.0, 24.0);
    over(light, mix(IVORY, ROSE, edgeTint * 0.80), pressure * shear * 0.87);
}

void impact(inout vec4 light, vec2 p) {
    float age = uImpact;
    float growth = 1.0 - exp(-age * 12.5);
    float life = feather(age, 0.17, 0.85);
    float shock = exp(-age * 12.3);
    float lift = 15.0 + 68.0 * growth;
    float width = 18.0 + 41.0 * growth;
    vec2 at = p - vec2(2.0 + 14.0 * growth, -growth * 5.0);
    float side = length(at / vec2(width, lift));
    if (side >= 1.57) return;

    float grain = noise(at * 0.105 - vec2(5.0, -1.6) * age);
    float bloom = feather(side + (grain - 0.5) * 0.16, 0.15, 1.10);
    over(light, VIOLET, bloom * bloom * life * 0.36);
    over(light, ROSE, bloom * shock * 0.35);

    float height = abs(at.y) / lift;
    float bend = at.y < 0.0 ? 1.0 : 0.53;
    float fork = at.x - bend * (height * height * 44.0 - height * 9.5) - at.y * 0.22;
    float fibrous = noise(vec2(height * 12.0 - age * 8.5, at.x * 0.19));
    float crown = feather(height, 0.38 + 0.14 * fibrous, 1.10);
    float brush = band(fork, (9.0 + 14.0 * growth) * (1.0 - 0.54 * clamp(height, 0.0, 1.0)));
    float lobeEnd = feather(side, 0.82, 1.34);
    over(light, ROSE, brush * crown * lobeEnd * life * (0.40 + 0.34 * fibrous));

    float fan = (0.4 + 0.6 * fibrous) * band(fork + (fibrous - 0.5) * 8.0, 4.1 + 4.8 * growth);
    over(light, mix(VIOLET, ICE, smoothstep(0.17, 0.86, fibrous)), fan * crown * lobeEnd * life * 0.72);
    over(light, IVORY, fan * fan * crown * lobeEnd * shock);

    float hot = feather(length(at / vec2(25.0 + 16.0 * growth, 15.0 + 10.0 * growth)), 0.08, 1.08);
    float blade = band(at.y - at.x * 0.11, 2.4 + 3.3 * shock) * band(at.x, 19.0 + 47.0 * growth);
    over(light, IVORY, (hot * hot * 0.84 + blade * 0.72) * shock * lobeEnd);
}

void main() {
    vec2 point = vec2(gl_FragCoord.x, uBuffer.y - gl_FragCoord.y) * uSize / uBuffer;
    vec4 light = vec4(0.0);
    if (uCharge > 0.0) charge(light, along((point - uOrigin) / uScale, uDirection));
    if (uFlight > 0.0) {
        vec2 travel = (uHead - uOrigin) / uScale;
        float span = length(travel);
        vec2 forward = span > 0.01 ? travel / span : uDirection;
        flight(light, along((point - uOrigin) / uScale, forward), span);
    }
    if (uImpact >= 0.0 && uImpact < 0.86) impact(light, along((point - uTarget) / uScale, uDirection));
    fragColor = light * uIntensity;
}
`;
