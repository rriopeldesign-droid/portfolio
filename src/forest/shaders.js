// shaders.js: how the forest is lit.
// Colours are display (sRGB) values, except that lights may go past 1: up to 2 is kept, and the
// finishing pass (post.js) turns the excess into glow.

import { NOISE_TILE } from "./paint.js";

export const MAX_LIGHTS = 8;

// The path's winding line. Mirrored in world.js (pathX); keep them identical.
const common = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
  }
  float pathX(float z) { return 2.2 * sin(z * 0.045) + 1.2 * sin(z * 0.11 + 1.3); }
`;

const lightUniforms = /* glsl */ `
  uniform vec4 uLights[${MAX_LIGHTS}]; // place, and strength: below zero it is the forest's own green light
  uniform float uLightN;    // how many of them are lit
  uniform vec3 uWarm;
  uniform vec3 uGlow;
  uniform vec3 uFog;
  uniform vec3 uFogLow;
  uniform float uFogDensity;
  uniform float uTime;
  uniform float uNight;     // 0 = late afternoon, 1 = deep night
  uniform vec3 uLightDir;   // where edge light comes from (low sun by day, moon by night)
  uniform vec3 uCam;
  uniform vec3 uSunDir;     // toward the sun or the moon, in the world
  uniform vec3 uScatter;    // how the air lights up when you look toward it
  uniform vec3 uSky;        // light falling from the open sky
  uniform vec3 uFacing;     // the way cutouts face: toward the walker
`;

// The baked versions of fbm() and vnoise(): one texture read each, and calm in the distance
const baked = /* glsl */ `
  uniform sampler2D uNoise;
  float soft(vec2 p) { return texture2D(uNoise, p / ${NOISE_TILE.toFixed(1)}).r; }
  float fine(vec2 p) { return texture2D(uNoise, p / ${(NOISE_TILE * 16).toFixed(1)}).g; }
`;

// Fog: exponential-squared with depth, plus mist that settles near the ground. Air between the
// walker and the sun (or moon) is lit by it, so the haze warms toward the light.
const fogFn = /* glsl */ `
  float toward(vec3 p) { return max(dot(normalize(p - uCam), uSunDir), 0.0); }
  vec3 airlight(float s) { float s2 = s * s, s4 = s2 * s2; return uScatter * (s4 * 0.45 + s4 * s4 * s4 * s4 * 0.55); }
  vec3 applyFog(vec3 col, vec3 p, float depth, float s, float keep) {
    float fd = depth * uFogDensity;
    float fog = 1.0 - exp(-fd * fd);
    float low = (1.0 - smoothstep(0.0, 3.5, p.y)) * smoothstep(3.0, 28.0, depth);
    fog = clamp(fog + low * mix(0.1, 0.3, uNight), 0.0, 1.0);
    return mix(col, mix(uFog, uFogLow, low) + airlight(s), fog * (1.0 - keep));
  }
  // Lantern light: peach close to the flame, falling to ember further out
  vec3 warmth(float w) { return mix(vec3(0.95, 0.42, 0.2), uWarm * vec3(1.0, 0.93, 0.8), smoothstep(0.15, 1.6, w)); }
  // x: lantern light, y: the forest's green light
  vec2 lightAt(vec3 p, float falloff) {
    vec2 acc = vec2(0.0);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (float(i) >= uLightN) break;
      vec3 d = uLights[i].xyz - p;
      float k = uLights[i].w / (1.0 + dot(d, d) * falloff);
      acc += vec2(max(k, 0.0), max(-k, 0.0));
    }
    return acc;
  }
`;

// ── Cutouts: every painted silhouette ─────────────────────────────────────────
export const cutoutVert = /* glsl */ `
  attribute vec4 aP1; // shade, seed, sway, emissive (warm)
  attribute vec4 aP2; // opacity, flip, glow, rim
  uniform float uTime;
  uniform float uBill;      // 0 on the path; 1 while wandering, when every cutout turns to face the walker
  uniform vec3 uBillRight;  // the walker's right, flat on the ground
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vP1;
  varying vec4 vP2;
  void main() {
    vUv = uv; vP1 = aP1; vP2 = aP2;
    vec3 pos = position;
    float s = aP1.z * uv.y * uv.y;
    pos.x += s * (sin(uTime * 0.55 + aP1.y * 17.0) * 0.012 + sin(uTime * 1.31 + aP1.y * 7.0) * 0.004);
    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    if (uBill > 0.001) {
      // Paper cutouts seen from the side would vanish; off the path they turn with you instead
      vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float sx = (modelMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).x;
      vec3 bp = c + uBillRight * (pos.x * sx) + vec3(0.0, wp.y - c.y, 0.0);
      wp.xyz = mix(wp.xyz, bp, uBill);
    }
    vWorld = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const cutoutFrag = /* glsl */ `
  uniform sampler2D map;
  uniform float uRimPx;
  uniform vec3 uBase;
  uniform vec3 uMoon;
  ${lightUniforms}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vP1;
  varying vec4 vP2;
  ${baked}
  ${fogFn}
  float edge(float x) { return smoothstep(0.3, 0.7, x); } // a crisp band, without stair-steps along it
  void main() {
    vec4 t = texture2D(map, vUv);
    float a = t.a * vP2.x;
    if (a < 0.03) discard;
    vec2 texel = 1.0 / vec2(textureSize(map, 0));
    float flip = vP2.y;

    // Sun or moon: an edge is lit where the silhouette ends toward it (upper right)
    vec2 mo = vec2(uLightDir.x * flip, uLightDir.y) * uRimPx * texel;
    float day = 1.0 - uNight;
    float rim = t.a * (1.0 - texture2D(map, vUv + mo).a);
    float rimWide = t.a * (1.0 - texture2D(map, vUv + mo * 3.0).a);
    float s = toward(vWorld);        // 1 when looking straight at the light through this
    float s4 = s * s * s * s;

    // Painterly body: dark, mottled, never flat
    float n = soft(vWorld.xy * vec2(1.3, 0.7) + vP1.y * 13.0);
    float grain = fine(vWorld.xy * 11.0 + vP1.y * 5.0);
    vec3 col = uBase * vP1.x * (0.6 + 0.8 * n);
    // The open sky lights the crowns; below them it gets darker toward the ground
    float up = smoothstep(1.0, 20.0, vWorld.y);
    col += uSky * (0.25 + 0.75 * up) * (0.55 + 0.9 * n) * (0.88 + 0.24 * grain);
    col *= 1.0 - t.b * 0.6;

    // Cel-banded rim. It falls on the canopy; trunks below stay in shadow
    float high = 0.25 + 0.75 * smoothstep(1.5, 14.0, vWorld.y);
    float band = edge(rim) * 0.42 + edge(rimWide) * 0.05;
    col += uMoon * band * high * vP2.w * (0.45 + 0.7 * grain) * (1.0 + 0.9 * s4 * day);
    // By day, whole faces that turn toward the low sun catch warm light (gives each leaf mass volume)
    if (day > 0.02) {
      float broad = t.a * (1.0 - texture2D(map, vUv + mo * 7.0).a);
      float broad2 = t.a * (1.0 - texture2D(map, vUv + mo * 16.0).a);
      col += uMoon * (broad * 0.17 + broad2 * 0.09) * day * vP2.w * (0.5 + 0.8 * grain) * (1.0 - t.b * 0.7);
      // Leaves with the sun behind them let a little of it through
      col += uScatter * s4 * day * up * (0.1 + 0.25 * n);
    }

    // Highlight: a grove tree whose sign is hovered lights its whole outline in jungle green
    float hl = max(0.0, vP2.z - 2.4);
    col += uGlow * hl * (edge(rim) * 0.32 + edge(rimWide) * 0.16 + 0.025);

    // Lantern light: it falls on faces turned to the flame, and rims whatever stands in front of it
    vec2 wdir = vec2(0.0);
    float wsum = 0.0, front = 0.0, green = 0.0;
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (float(i) >= uLightN) break;
      vec3 d = uLights[i].xyz - vWorld;
      float r2 = dot(d, d), w = uLights[i].w, face = smoothstep(-0.8, 1.6, dot(d, uFacing));
      if (w < 0.0) { green -= w * (0.35 + 0.65 * face) / (1.0 + r2 * 0.3); continue; }
      float k = w / (1.0 + r2 * 0.22);
      wsum += k;
      front += w * face / (1.0 + r2 * 0.12);
      wdir += normalize(d.xy + vec2(1e-4)) * k;
    }
    col += uGlow * min(green, 1.6) * (0.04 + 0.24 * n) * (0.6 + 0.8 * grain) * (1.0 - t.b * 0.7);
    if (wsum > 0.02) {
      vec2 wd = normalize(wdir + vec2(1e-4));
      float aw = texture2D(map, vUv + vec2(wd.x * flip, wd.y) * uRimPx * 1.4 * texel).a;
      float wrim = t.a * (1.0 - aw);
      col += warmth(front) * min(front, 2.0) * (0.03 + 0.17 * n) * (0.8 + 0.4 * grain) * (1.0 - t.b * 0.75);
      col += warmth(wsum) * edge(wrim) * min(wsum, 1.6) * 0.5 * (0.35 + 0.65 * vP2.w);
    }

    // Emissive warm (lantern paper, windows, embers)
    float emit = clamp(t.r * vP1.w, 0.0, 1.0);
    vec3 paper = uWarm * vec3(1.42, 1.24, 1.03) * (0.92 + 0.25 * grain);
    col = mix(col, paper, emit);

    // Bioluminescence (jungle)
    float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + vWorld.x * 1.3 + vWorld.y * 0.9);
    // Spirit light is faint by day and wakes as night falls
    float gl = t.g * vP2.z * pulse * (0.28 + 0.72 * smoothstep(0.15, 0.6, uNight));
    col += uGlow * gl * 1.25;

    col = applyFog(col, vWorld, vDepth, s, clamp(max(gl * 0.8, emit * 0.85), 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`;

// ── Sky: gradient, stars, a low moon, drifting cloud, and three ridges of forest ──
export const skyVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); } // at the far limit, behind everything
`;

export const skyFrag = /* glsl */ `
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform vec2 uTanHalf;
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uHalo;
  uniform vec3 uRidge0;
  uniform vec3 uRidge1;
  uniform vec3 uRidge2;
  uniform float uSunH;
  uniform float uSunA;
  uniform float uDusk;      // the glow the sun leaves behind after it has set
  uniform float uMoonA;
  uniform vec3 uSun;
  uniform vec3 uMoon;
  ${lightUniforms}
  varying vec2 vUv;
  ${common}
  ${baked}
  ${fogFn}
  float cloudy(vec2 p) { return textureLod(uNoise, p / ${NOISE_TILE.toFixed(1)}, 0.0).r; }
  // Sharp-crested mountains: ridged noise
  float ridged(float x, float seed) {
    float v = 0.0, a = 0.55;
    for (int i = 0; i < 5; i++) {
      float n = 1.0 - abs(vnoise(vec2(x, seed + float(i) * 3.7)) * 2.0 - 1.0);
      v += a * n * n;
      x = x * 2.13 + 1.7;
      a *= 0.48;
    }
    return v;
  }
  // A fringe of distant conifers along a ridge line
  float treeline(float x, float density, float hgt, float seed) {
    float tx = x * density + seed;
    float cell = floor(tx), f = fract(tx);
    float r = hash(vec2(cell, seed));
    float c = 0.5 + (r - 0.5) * 0.4;
    float w = 0.3 + 0.25 * hash(vec2(cell, seed + 1.0));
    float tri = max(0.0, 1.0 - abs(f - c) / w);
    return pow(tri, 1.3) * hgt * (0.45 + 0.55 * r) * step(0.2, r);
  }
  void main() {
    // Everything here is drawn by true view direction (azimuth, elevation), so the sky,
    // the sun, the moon and the mountains stay fixed in the far distance as you turn and walk.
    vec3 d = normalize(uCamFwd + (vUv.x * 2.0 - 1.0) * uTanHalf.x * uCamRight + (vUv.y * 2.0 - 1.0) * uTanHalf.y * uCamUp);
    float az = atan(d.x, -d.z);
    float el = asin(clamp(d.y, -1.0, 1.0));
    vec2 p = vec2(az, el);
    float horizon = -0.008;
    float h = el - horizon;
    vec3 col = mix(mix(uHorizon, uMid, smoothstep(-0.01, 0.2, h)), uTop, smoothstep(0.1, 0.62, h));

    // Each layer is only worked out where it can be seen
    // Stars, sparse and faint, only at night
    if (uNight > 0.5) {
      vec2 g = p * 70.0;
      float s = hash(floor(g));
      float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 40.0);
      float star = step(0.992, s) * smoothstep(0.22, 0.0, length(fract(g) - 0.5)) * tw;
      col += vec3(0.78, 0.9, 0.86) * star * smoothstep(0.08, 0.45, h) * 0.85 * smoothstep(0.5, 0.9, uNight);
    }

    // The sun: low on the right, sinking behind the mountains as you walk
    vec2 sc = vec2(0.42, horizon + uSunH);
    float sd = length(p - sc);
    col += uHalo * (exp(-sd * 2.6) * 0.34 * uDusk + exp(-sd * 8.0) * 0.5 * uSunA);
    // Afterglow: a band of light along the horizon where it went down
    col += uHalo * exp(-abs(az - sc.x) * 1.5) * exp(-max(h, 0.0) * 9.0) * 0.3 * uDusk;
    col = mix(col, vec3(1.95, 1.7, 1.25), smoothstep(0.05, 0.046, sd) * uSunA);

    // The moon, low and large, a little peach in its halo
    vec2 mc = vec2(0.15, 0.26);
    float md = length(p - mc);
    float R = 0.072;
    col += uHalo * (exp(-md * 5.0) * 0.22 + exp(-md * 16.0) * 0.32) * uMoonA;
    if (md < R) {
      float mot = fbm((p - mc) * 26.0 + 3.0);
      vec3 moon = mix(vec3(1.04, 1.0, 0.92), vec3(0.72, 0.72, 0.69), smoothstep(0.32, 0.72, mot));
      col = mix(col, moon, smoothstep(R, R - 0.0025, md) * uMoonA);
    }

    // Slow cloud, edges lit where they pass the sun or moon
    if (h > 0.05 && h < 0.62) {
      float c = cloudy(vec2(az * 2.64 + uTime * 0.013, el * 7.9 + 2.0));
      c = smoothstep(0.5, 0.78, c) * smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.4, 0.62, h));
      vec3 cloudBase = mix(mix(uMid, uTop, 0.45) * 1.06, uTop * 1.7 + 0.01, uNight);
      vec3 cloud = mix(cloudBase, uHalo * mix(0.98, 0.55, uNight), max(exp(-md * 4.0) * uMoonA, exp(-sd * 2.4) * uDusk));
      col = mix(col, cloud, c * 0.8);
    }

    // Far mountains: sharp crests, faces turned to the light catch it, gullies, haze at the foot
    if (h < 0.225) {
      float x = az;
      float k0 = 1.5, a0 = 0.21, e = 0.012;
      float r0 = horizon + 0.004 + ridged(x * k0, 1.0) * a0;
      if (el < r0 + 0.0012) {
        float slope = (ridged((x + e) * k0, 1.0) - ridged((x - e) * k0, 1.0)) * a0 / (2.0 * e);
        // Faces only catch the light on the side of the sky the path looks toward; behind the walker
        // (seen only when wandering) the range stays in shadow
        float lit = smoothstep(0.0, 1.1, -slope * sign(uLightDir.x)) * smoothstep(2.7, 1.7, abs(az));
        float gully = smoothstep(0.55, 0.85, vnoise(vec2(x * 110.0, el * 7.0))) * smoothstep(horizon, r0, el);
        vec3 c0 = uRidge0 * (0.94 + lit * 0.14 - gully * 0.08) + uMoon * lit * mix(0.05, 0.03, uNight);
        c0 = mix(c0, uHorizon, (1.0 - smoothstep(horizon, r0, el)) * mix(0.5, 0.2, uNight));
        col = mix(col, c0, smoothstep(0.0012, -0.0012, el - r0));
      }
      // Mid hills with a fringe of trees, then the nearest ridge of forest
      if (h < 0.12) {
        float r1 = horizon + 0.004 + fbm(vec2(x * 2.2 + 7.0, 7.0)) * 0.085 + treeline(x, 140.0, 0.012, 3.0);
        vec3 c1 = mix(uRidge1, uHorizon, (1.0 - smoothstep(horizon - 0.01, r1, el)) * mix(0.3, 0.12, uNight));
        col = mix(col, c1, smoothstep(0.0012, -0.0012, el - r1));
        float r2 = horizon - 0.012 + fbm(vec2(x * 3.0 + 13.0, 13.0)) * 0.06
          + max(treeline(x, 220.0, 0.02, 9.0), treeline(x, 97.0, 0.026, 21.0) * 0.85);
        col = mix(col, uRidge2, smoothstep(0.0012, -0.0012, el - r2));
      }
    }

    // Mist pooling along the horizon. At the very foot it is exactly the fog the ground fades into,
    // so there is no line where the ground ends.
    float drift = 0.55 + 0.45 * cloudy(vec2(az * 3.0 + uTime * 0.01, 1.0));
    float mist = max(exp(-max(el, 0.0) * 24.0) * drift * 0.75, smoothstep(0.03, 0.0, el));
    col = mix(col, uFogLow + airlight(max(dot(d, uSunDir), 0.0)), mist);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ── Ground: dark earth, a worn path, moss that glows, pools of lantern light ──
export const groundVert = /* glsl */ `
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const groundFrag = /* glsl */ `
  uniform vec3 uGround;
  uniform vec3 uPath;
  uniform vec3 uMoon;
  ${lightUniforms}
  varying vec3 vWorld;
  varying float vDepth;
  float pathX(float z) { return 2.2 * sin(z * 0.045) + 1.2 * sin(z * 0.11 + 1.3); }
  ${baked}
  ${fogFn}
  void main() {
    vec2 q = vWorld.xz;
    float dx = abs(vWorld.x - pathX(vWorld.z));
    float edge = soft(q * 0.7) * 0.9 + fine(q * 3.0) * 0.25;
    float path = 1.0 - smoothstep(0.75, 1.35, dx + edge * 0.55 - 0.25);
    float broad = soft(q * 0.3), rough = soft(q * 2.2 + 5.0), grit = fine(q * 9.0);
    vec3 col = uGround * (0.55 + 0.9 * broad) * (0.8 + 0.4 * rough);
    vec3 pc = uPath * (0.6 + 0.7 * rough) * (0.82 + 0.36 * grit);
    col = mix(col, pc, path);
    // Bioluminescent moss in patches beside the path
    float moss = smoothstep(0.72, 0.8, soft(q * 1.4 + 3.0)) * (1.0 - path) * smoothstep(7.0, 1.6, dx);
    float speck = step(0.93, fine(q * 14.0)) * moss;
    col += uGlow * (moss * 0.12 + speck * 0.7) * (0.75 + 0.25 * sin(uTime * 1.2 + q.x * 2.0)) * (0.2 + 0.8 * smoothstep(0.15, 0.6, uNight));
    // Dappled late sun through the canopy
    float dapple = smoothstep(0.52, 0.7, soft(q * 0.42 + vec2(uTime * 0.008, 3.0))) * smoothstep(0.42, 0.7, soft(q * 1.7));
    float s = toward(vWorld);
    col += uMoon * dapple * (1.0 - uNight) * (0.13 + path * 0.12) * (0.6 + 0.8 * grit);
    // The sky's own light lies over the ground, a little stronger toward the sun or moon
    col += uSky * (0.18 + 0.3 * path) * (0.5 + rough) + uScatter * s * s * s * s * (0.03 + 0.09 * path) * rough;
    // Lantern light pooling on the ground: what it lands on keeps its own colour
    vec2 near = lightAt(vWorld + vec3(0.0, 0.6, 0.0), 0.2);
    float w = near.x;
    vec3 soil = mix(vec3(0.2, 0.21, 0.1), vec3(0.52, 0.42, 0.32), path) * (0.45 + 0.8 * rough) * (0.75 + 0.5 * grit);
    col += warmth(w) * soil * w / (1.0 + w * 0.42) * 1.1 + uGlow * near.y * (0.1 + 0.3 * rough) * (0.7 + 0.6 * grit);
    col = applyFog(col, vWorld, vDepth, s, speck * 0.7);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ── Mist banks: soft noise planes drifting between the trees ──
export const mistVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const mistFrag = /* glsl */ `
  uniform float uOpacity;
  uniform float uFace;      // 1 face-on; fades as the walker sees the bank edge-on
  uniform float uSeed;
  ${lightUniforms}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${baked}
  ${fogFn}
  void main() {
    vec2 q = vec2(vWorld.x * 0.09 + uTime * 0.018 * (0.6 + uSeed), vUv.y * 1.4 + uSeed * 7.0);
    float n = soft(q * vec2(1.0, 1.7) + soft(q * 1.6 - uTime * 0.012) * 0.8);
    float shape = smoothstep(0.38, 0.78, n);
    shape *= smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.3, 1.0, vUv.y));
    shape *= smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
    float near = smoothstep(1.2, 8.0, vDepth);
    float far = 1.0 - smoothstep(55.0, 80.0, vDepth);
    float a = shape * uOpacity * near * far * mix(0.35, 1.0, uNight) * uFace;
    if (a < 0.003) discard; // most of a bank is clear air: no need to light it
    float w = lightAt(vWorld, 0.22).x;
    vec3 col = mix(uFogLow * 1.25 + airlight(toward(vWorld)) * 1.2, warmth(w) * 0.85, clamp(w * 0.4, 0.0, 0.6));
    gl_FragColor = vec4(col, a);
  }
`;

// ── Fireflies: points that wander near the walker and blink ──
export const fireflyVert = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uCamZ;
  uniform float uScale;
  uniform float uNight;
  varying float vA;
  ${common}
  void main() {
    vec3 b = position;
    float z = uCamZ + 3.0 - mod(uCamZ + 3.0 - b.z, 46.0);
    float t = uTime * (0.25 + aSeed.x * 0.35);
    vec3 p = vec3(
      pathX(z) + b.x + sin(t + aSeed.y * 6.283) * 0.7,
      b.y + sin(t * 1.3 + aSeed.z * 6.283) * 0.4,
      z + cos(t * 0.7 + aSeed.w * 6.283) * 0.6);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float depth = -mv.z;
    float blink = pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed.y * 1.4) + aSeed.x * 40.0), 4.0);
    float dust = 0.3 + 0.25 * sin(uTime * 1.7 + aSeed.y * 30.0);
    vA = mix(dust, blink, smoothstep(0.2, 0.55, uNight)) * smoothstep(0.6, 3.0, depth) * (1.0 - smoothstep(28.0, 42.0, depth));
    gl_PointSize = clamp((0.09 + aSeed.z * 0.07) * mix(0.55, 1.0, uNight) * uScale / max(depth, 0.5), 1.2, 48.0);
    gl_Position = projectionMatrix * mv;
  }
`;

export const fireflyFrag = /* glsl */ `
  uniform vec3 uGlow;
  uniform float uNight;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.14, 0.0, d);
    float halo = smoothstep(0.5, 0.0, d) * 0.45;
    vec3 fly = uGlow * halo + vec3(0.9, 1.5, 1.15) * core;
    vec3 mote = vec3(1.0, 0.88, 0.7) * (halo * 0.6 + core * 0.8); // sunlit dust and pollen by day
    gl_FragColor = vec4(mix(mote, fly, smoothstep(0.2, 0.55, uNight)), vA);
  }
`;

// ── Sun shafts: slanting beams of late light ──
export const shaftFrag = /* glsl */ `
  uniform float uSeed;
  uniform float uShaft;
  uniform float uFace;
  uniform vec3 uSun;
  ${lightUniforms}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${baked}
  void main() {
    // Beams fall from the upper right toward the lower left, from the low sun
    float s = vUv.x + (1.0 - vUv.y) * 0.42;
    float b = soft(vec2(s * 5.0 + uSeed * 13.0, uTime * 0.035 + uSeed * 5.0));
    float beams = smoothstep(0.5, 0.78, b);
    float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y))
      * smoothstep(0.0, 0.2, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
    float near = smoothstep(2.0, 9.0, vDepth) * (1.0 - smoothstep(40.0, 70.0, vDepth));
    float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + uSeed * 20.0);
    gl_FragColor = vec4(uSun * beams * fade * near * shimmer * uShaft * uFace * 0.26, 1.0);
  }
`;

// ── Watchers: pairs of eyes in the far canopy that open one by one ──
export const watcherVert = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uReveal;
  uniform float uScale;
  varying float vA;
  void main() {
    vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
    float depth = -mv.z;
    float on = smoothstep(aSeed.x, aSeed.x + 0.06, uReveal);
    // Each pair blinks now and then, together
    float bl = step(0.985, fract(sin(floor(uTime * 0.7 + aSeed.y * 13.0) * 91.3 + aSeed.z * 17.0) * 43758.5));
    vA = on * (1.0 - bl) * (0.55 + 0.45 * aSeed.w);
    gl_PointSize = clamp(0.32 * uScale / max(depth, 1.0), 1.2, 6.0);
    gl_Position = projectionMatrix * mv;
  }
`;

export const watcherFrag = /* glsl */ `
  uniform vec3 uGlow;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(mix(uGlow, vec3(0.75, 1.0, 0.85), 0.35), smoothstep(0.5, 0.15, d) * vA);
  }
`;

// ── Eyes in the dark: almond shapes with slit pupils that blink and close ──
export const eyesVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export const eyesFrag = /* glsl */ `
  uniform float uOpen;
  uniform float uAlpha;
  uniform vec3 uGlow;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    p.x *= 3.0;
    float acc = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 q = p - vec2(i == 0 ? -1.15 : 1.15, 0.0);
      float w = 0.78;
      float hh = max(uOpen, 0.0) * 0.5 * (1.0 - pow(clamp(abs(q.x) / w, 0.0, 1.0), 1.8));
      float inside = smoothstep(0.04, -0.03, abs(q.y) - hh) * step(abs(q.x), w);
      float slit = smoothstep(0.1, 0.03, abs(q.x));
      float halo = exp(-dot(q, q) * 1.6) * 0.3 * uOpen;
      acc += inside * (1.0 - 0.9 * slit) + halo;
    }
    gl_FragColor = vec4(uGlow * 1.25 * acc, 1.0) * uAlpha;
  }
`;

// ── Campfire flame ──
export const flameVert = eyesVert;
export const flameFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uWarm;
  uniform vec3 uEmber;
  uniform float uFire;      // 0 unlit, 1 burning in full; also fades with the fog
  varying vec2 vUv;
  ${common}
  void main() {
    vec2 p = vUv;
    // Three tongues of flame, each licking up at its own pace
    float f = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float cx = 0.5 + (fi - 1.0) * 0.13;
      float hgt = 0.82 - abs(fi - 1.0) * 0.26 + 0.1 * sin(uTime * (2.1 + fi * 0.9) + fi * 4.0);
      float y = p.y / hgt;
      float n = fbm(vec2(p.x * 4.0 + fi * 7.0, p.y * 3.2 - uTime * (2.0 + fi * 0.4)));
      float w = (1.0 - y) * 0.17 * (0.65 + 0.7 * n);
      float dx = p.x - cx + (n - 0.5) * 0.26 * y;
      f = max(f, smoothstep(w, w * 0.25, abs(dx)) * step(y, 1.0) * (1.0 - y * 0.85));
    }
    float outer = smoothstep(0.05, 0.3, f);
    float core = smoothstep(0.3, 0.75, f);
    // Ember red at the edges, amber within, nearly white at the heart
    vec3 col = mix(uEmber * vec3(1.3, 0.95, 0.6), vec3(1.5, 0.8, 0.3), core) + vec3(0.4, 0.55, 0.45) * smoothstep(0.65, 0.95, f);
    gl_FragColor = vec4(col, outer * 0.95 * uFire);
  }
`;

// ── Soft glow halos (lanterns, windows, the fire, the sapling) ──
// Light caught in the air around a flame. It thins out toward the ground, so it never ends in a line.
export const haloVert = /* glsl */ `
  varying vec2 vUv;
  varying float vY;
  void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vY = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
export const haloFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vY;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float g = exp(-d * d * 4.0) * 0.4 + exp(-d * 11.0) * 0.3;
    gl_FragColor = vec4(uColor, g * uIntensity * smoothstep(1.0, 0.6, d) * smoothstep(0.0, 1.1, vY));
  }
`;

// ── A thin cone of light under the saucer ──
export const beamVert = eyesVert;
export const beamFrag = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uGlow;
  varying vec2 vUv;
  void main() {
    // Narrow at the top (the saucer), wide at the ground
    float half_ = mix(0.5, 0.16, vUv.y);
    float x = abs(vUv.x - 0.5) / half_;
    float body = smoothstep(1.0, 0.55, x) * smoothstep(1.0, 0.75, vUv.y) * smoothstep(0.0, 0.2, vUv.y);
    float bands = 0.75 + 0.25 * sin(vUv.y * 26.0 + uTime * 3.0);
    vec3 col = mix(uGlow, vec3(0.85, 1.0, 0.92), 0.45);
    gl_FragColor = vec4(col, body * bands * uIntensity * 0.32);
  }
`;
