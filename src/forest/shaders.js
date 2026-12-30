// shaders.js: how the forest is lit.
// Colours are display (sRGB) values, except that lights may go past 1: up to 2 is kept, and the
// finishing pass (post.js) turns the excess into glow.

import { NOISE_TILE } from "./paint.js";
import { EARTH_SPAN, SKIN_SPAN } from "./tiles.js";

export const MAX_LIGHTS = 6; // each one costs time on every pixel, lit or not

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
  uniform float uLit;       // 0 while every light is out, so the daytime skips them all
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
    if (uLit > 0.0) for (int i = 0; i < ${MAX_LIGHTS}; i++) {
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
  varying vec2 vSkin;       // where this point is on the thing itself, in world units, so its surface moves with it
  void main() {
    vUv = uv; vP1 = aP1; vP2 = aP2;
    vec3 pos = position;
    vSkin = pos.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]) + aP1.y * vec2(7.3, 3.1);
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
  uniform sampler2DArray uSkins; // bark, rock, leaves (tiles.js)
  uniform float uSkin;      // what the red layer holds: 0 lamplight, 1 a surface and its lean, 2 a lean only
  uniform float uRimPx;
  uniform vec3 uBase;
  uniform vec3 uMoon;
  ${lightUniforms}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vP1;
  varying vec4 vP2;
  varying vec2 vSkin;
  ${baked}
  ${fogFn}
  float edge(float x) { return smoothstep(0.3, 0.7, x); } // a crisp band, without stair-steps along it
  void main() {
    vec4 t = texture2D(map, vUv);
    vec2 size = vec2(textureSize(map, 0)), texel = 1.0 / size, px = fwidth(vUv * size);
    // Standing close, a painted edge is stretched over many pixels: draw it one pixel wide instead
    float near = smoothstep(0.9, 0.45, max(px.x, px.y));
    float cut = mix(t.a, clamp((t.a - 0.5) / max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0), near);
    // A pixel has four samples. Between their levels the GPU would dither, which shows as dots on far needles.
    cut = floor(cut * 4.0 + 0.5) * 0.25;
    float a = cut * vP2.x;
    if (a < 0.03) discard;
    float flip = vP2.y;

    // Bioluminescence (jungle). Spirit light is faint by day and wakes as night falls
    float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + vWorld.x * 1.3 + vWorld.y * 0.9);
    float gl = t.g * vP2.z * pulse * (0.28 + 0.72 * smoothstep(0.15, 0.6, uNight));
    float fd = vDepth * uFogDensity, clear = exp(-fd * fd);
    vec3 shine = uGlow * gl * 1.25 * (0.25 + 0.75 * clear); // it shines through the haze, it does not clear it
    float s = toward(vWorld);        // 1 when looking straight at the light through this

    // Far enough into the haze only the shape is left, so nothing else is worked out
    if (clear < 0.06) {
      gl_FragColor = vec4(applyFog(uBase * vP1.x + uSky * 0.8, vWorld, vDepth, s, 0.0) + shine, a);
      return;
    }

    // Sun or moon: an edge is lit where the silhouette ends toward it (upper right)
    vec2 mo = vec2(uLightDir.x * flip, uLightDir.y) * uRimPx * texel;
    float day = 1.0 - uNight;
    float rim = t.a * (1.0 - texture2D(map, vUv + mo).a);
    float hl = max(0.0, vP2.z - 2.4); // a grove tree whose sign is hovered
    bool skinned = uSkin > 0.5 && uSkin < 1.5;
    float rimWide = skinned && hl == 0.0 ? 0.0 : t.a * (1.0 - texture2D(map, vUv + mo * 3.0).a);
    float s4 = s * s * s * s;

    // Painterly body: dark, mottled, never flat
    float n = soft(vWorld.xy * vec2(1.3, 0.7) + vP1.y * 13.0);
    float grain, lit = 1.0;
    vec3 N = vec3(0.0, 0.0, 1.0);    // which way this bit of surface faces: right, up, toward the walker
    if (uSkin > 0.5) {
      float v = clamp(t.r / max(t.a, 0.004), 0.0, 0.999);
      if (uSkin < 1.5) {
        float kind = floor(v * 3.0);
        vec4 sk = texture(uSkins, vec3(vSkin / ${SKIN_SPAN.toFixed(1)}, kind));
        N = vec3((sk.rg * 2.0 - 1.0) * 1.25, 0.0);
        N.x += (v * 3.0 - kind - 0.5) * 2.2 * flip;
        grain = sk.b;
      } else {
        // Blades: dark at the root, and the light comes through them toward the tip
        N.x = (v * 2.0 - 1.0) * flip;
        grain = 0.3 + 0.75 * vUv.y;
      }
      N = normalize(vec3(N.xy, 0.75));
      // Soft light from the open sky picks out whatever is turned up toward it
      lit = 0.72 + 0.62 * N.y + 0.3 * N.x * uLightDir.x;
      grain = clamp(grain * 1.15, 0.0, 1.0);
    } else grain = fine(vWorld.xy * 11.0 + vP1.y * 5.0);
    lit = max(lit, 0.12);
    vec3 col = uBase * vP1.x * (0.6 + 0.8 * n) * (uSkin > 0.5 ? (0.35 + 1.25 * grain) * lit : 1.0);
    // The open sky lights the crowns; below them it gets darker toward the ground
    float up = smoothstep(1.0, 20.0, vWorld.y);
    col += uSky * (0.25 + 0.75 * up) * (0.55 + 0.9 * n) * (uSkin > 0.5 ? (0.4 + 1.2 * grain) * lit : 0.88 + 0.24 * grain);
    col *= 1.0 - t.b * 0.6;

    // Cel-banded rim. It falls on the canopy; trunks below stay in shadow
    float high = 0.25 + 0.75 * smoothstep(1.5, 14.0, vWorld.y);
    float band = skinned ? rim * (0.1 + 0.5 * grain) : edge(rim) * 0.42 + edge(rimWide) * 0.05;
    col += uMoon * band * high * vP2.w * (0.45 + 0.7 * grain) * (1.0 + 0.9 * s4 * day);
    // The sun or moon rakes across whatever leans its way: ridges of bark, single leaves, faces of rock
    if (uSkin > 0.5) {
      float rake = max(dot(N, normalize(vec3(uLightDir.xy, 0.25))), 0.0);
      col += uMoon * rake * rake * high * vP2.w * grain * mix(0.1, 0.24, day) * (1.0 - t.b * 0.75);
    }
    // By day, whole faces that turn toward the low sun catch warm light (gives each leaf mass volume)
    if (day > 0.02) {
      float broad = t.a * (1.0 - texture2D(map, vUv + mo * 9.0).a);
      col += uMoon * broad * 0.24 * day * vP2.w * (0.5 + 0.8 * grain) * (1.0 - t.b * 0.7);
      // Leaves with the sun behind them let a little of it through, and so do blades of grass
      col += uScatter * s4 * day * up * (0.1 + 0.25 * n);
      if (uSkin > 1.5) col += (uMoon * (0.025 + 0.22 * s4) + uSky * 0.5) * day * vUv.y * lit * (1.0 - t.b * 0.7);
    }

    // Highlight: a grove tree whose sign is hovered lights its whole outline in jungle green
    col += uGlow * hl * (edge(rim) * 0.32 + edge(rimWide) * 0.16 + 0.025);

    // Lantern light: it falls on faces turned to the flame, and rims whatever stands in front of it
    // Their light is added up first, with the way it comes from, and meets the surface once at the end.
    vec3 from = vec3(0.0), sum = vec3(0.0); // sum: for the rim, for the face, and the green light
    if (uLit > 0.0) for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      vec3 d = uLights[i].xyz - vWorld;
      float r2 = dot(d, d), w = uLights[i].w, ahead = smoothstep(-0.8, 1.6, dot(d, uFacing));
      vec3 k = vec3(max(w, 0.0), max(w, 0.0) * ahead, max(-w, 0.0) * (0.35 + 0.65 * ahead)) / (1.0 + r2 * vec3(0.22, 0.12, 0.3));
      sum += k;
      from += d * inversesqrt(r2 + 0.1) * (k.x + k.z);
    }
    // A surface with a lean takes the light on the side that is turned to it
    if (uSkin > 0.5) sum.yz *= 0.35 + 1.1 * max(dot(N, normalize(vec3(from.xy, abs(dot(from, uFacing)) + 0.03))), 0.0);
    float wsum = sum.x, front = sum.y, green = sum.z;
    col += uGlow * min(green, 1.6) * (0.04 + 0.24 * n) * (0.6 + 0.8 * grain) * (1.0 - t.b * 0.7);
    if (wsum > 0.02) {
      vec2 wd = normalize(from.xy + vec2(1e-4));
      float aw = texture2D(map, vUv + vec2(wd.x * flip, wd.y) * uRimPx * 1.4 * texel).a;
      float wrim = t.a * (1.0 - aw);
      col += warmth(front) * min(front, 2.0) * (0.03 + 0.17 * n) * (0.8 + 0.4 * grain) * (1.0 - t.b * 0.75);
      col += warmth(wsum) * (skinned ? wrim * (0.1 + 0.5 * grain) : edge(wrim)) * min(wsum, 1.6) * 0.5 * (0.35 + 0.65 * vP2.w);
    }

    // Emissive warm (lantern paper, windows, embers)
    float emit = uSkin > 0.5 ? 0.0 : clamp(t.r * vP1.w, 0.0, 1.0);
    // Faint embers are orange; a full flame behind paper is pale
    vec3 paper = mix(vec3(1.05, 0.36, 0.1), uWarm * vec3(1.42, 1.24, 1.03) * (0.92 + 0.25 * grain), smoothstep(0.2, 0.75, emit));
    col = mix(col, paper, emit);

    col = applyFog(col, vWorld, vDepth, s, emit * 0.85) + shine;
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
  uniform sampler2DArray uEarth; // the path, the forest floor (tiles.js)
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
    // Two surfaces, each a height map with its own lean, tone and top layer. Turned against each other
    // and broken up by broad noise, so the eye never catches them repeating.
    vec4 P = texture(uEarth, vec3(q / ${EARTH_SPAN.toFixed(1)}, 0.0));
    vec4 F = texture(uEarth, vec3(vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6) / ${(EARTH_SPAN * 0.9).toFixed(1)}, 1.0));
    vec2 fn = F.rg * 2.0 - 1.0;
    F.rg = vec2(fn.x * 0.8 - fn.y * 0.6, fn.x * 0.6 + fn.y * 0.8) * 0.5 + 0.5;
    float broad = soft(q * 0.3), rough = soft(q * 2.2 + 5.0);
    // The path is worn between ragged edges: stones hold their ground, moss and leaves creep in between them
    float worn = 1.34 - dx - (soft(q * 0.7) * 0.9 - 0.25) * 0.62 + (P.b - 0.4) * 0.3 - (F.b - 0.35) * 0.35 * (0.5 + F.a);
    float path = smoothstep(-0.05, 0.12, worn) * (1.0 - 0.75 * F.a * smoothstep(0.75, 0.1, worn));
    vec4 E = mix(F, P, path);
    vec3 N = normalize(vec3((E.r * 2.0 - 1.0) * 1.3, 0.8, (E.g * 2.0 - 1.0) * 1.3));
    float tone = E.b, litter = F.a * (1.0 - path), stone = P.a * path;
    float shade = 0.3 + 1.5 * tone;
    float open = 0.55 + 0.45 * smoothstep(0.6, 1.0, N.y);  // light reaches less of the steep and the sunken
    // Worn earth is paler down the middle, and dark where the edge drops into the moss
    float middle = mix(0.72, 1.12, smoothstep(0.0, 0.8, worn));
    vec3 own = mix(uGround * (0.75 + 1.05 * broad), uPath * (0.7 + 0.5 * rough) * middle, path);
    own = mix(own, uPath * vec3(0.8, 0.62, 0.42) * (0.45 + 0.7 * broad), litter * 0.7);          // fallen leaves
    own = mix(own, dot(uPath, vec3(0.34)) * vec3(1.08, 1.1, 1.08), stone * 0.55);                  // stones are greyer than the earth
    vec3 col = own * shade * open;

    // Bioluminescent moss in patches beside the path
    float moss = smoothstep(0.7, 0.8, soft(q * 1.4 + 3.0)) * (1.0 - path) * smoothstep(7.0, 1.6, dx) * (1.0 - litter);
    float speck = smoothstep(0.86, 0.95, fine(q * 14.0)) * moss;
    col += uGlow * (moss * 0.2 * tone + speck * 0.6) * (0.75 + 0.25 * sin(uTime * 1.2 + q.x * 2.0)) * (0.2 + 0.8 * smoothstep(0.15, 0.6, uNight));
    // Late sun: it comes in low from ahead, dappled by the canopy, and catches the far side of every stone
    float day = 1.0 - uNight, s = toward(vWorld), s4 = s * s * s * s;
    float rake = max(dot(N, normalize(vec3(uSunDir.x, max(uSunDir.y, 0.05) + 0.16, uSunDir.z))), 0.0);
    if (day > 0.1) {
      float dapple = smoothstep(0.52, 0.7, soft(q * 0.42 + vec2(uTime * 0.008, 3.0))) * smoothstep(0.42, 0.7, soft(q * 1.7));
      col += uMoon * smoothstep(0.1, 0.3, day) * mix(vec3(0.75, 0.95, 0.5), vec3(1.0), max(path, litter)) * dapple * day * (0.17 + path * 0.08) * (0.25 + 1.6 * tone) * (0.35 + 1.5 * rake);
    }
    // The sky's own light lies over the ground, a little stronger toward the sun or moon
    col += uSky * (0.34 + 0.18 * path) * (0.25 + 1.6 * tone) * open;
    col += (uScatter * s4 * (0.03 + 0.1 * path) + uMoon * uNight * 0.05 * (0.35 + path)) * (0.2 + 1.5 * tone) * (0.25 + 1.9 * rake);
    // Lantern light pools on the ground. Each stone and leaf takes it on the side that faces the flame.
    vec2 pool = vec2(0.0); // lantern light, green light
    vec3 from = vec3(0.0);
    if (uLit > 0.0) for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      vec3 d = uLights[i].xyz - vWorld;
      float r2 = dot(d, d), k = uLights[i].w / (1.0 + r2 * 0.2);
      pool += max(vec2(k, -k), 0.0);
      from += d * inversesqrt(r2 + 0.01) * abs(k);
    }
    // Aimed a little high, so level ground still catches light from far along the path
    pool *= 0.3 + 1.05 * max(dot(N, normalize(from + vec3(0.0, 0.35 * (pool.x + pool.y) + 0.001, 0.0))), 0.0);
    float warm = pool.x, green = pool.y;
    vec3 soil = mix(vec3(0.17, 0.19, 0.09), vec3(0.5, 0.41, 0.32), path);
    soil = mix(soil, vec3(0.31, 0.21, 0.12), litter * 0.8);
    soil = mix(soil, vec3(0.5, 0.47, 0.42), stone * 0.6);
    col += warmth(warm) * soil * (0.2 + 1.75 * tone) * open * warm / (1.0 + warm * 0.42) * 1.05
      + uGlow * green * (0.06 + 0.42 * tone) * open;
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
    float x = (vUv.x - 0.5) * 2.0, y = vUv.y, t = uTime;
    // Hot air climbs, and carries the flame with it: slow and wide at the bottom, quick and thin above
    float sway = fbm(vec2(x * 1.6, y * 1.7 - t * 1.25));
    float lick = fbm(vec2(x * 4.2 + sway * 1.5, y * 3.0 - t * 2.3) + 7.0);
    float thread = fbm(vec2(x * 11.0 + sway * 5.0, y * 2.6 - t * 3.1) + 3.0);
    x += (sway - 0.47) * 1.15 * y + sin(t * 1.7) * 0.05 * y;
    // Wide over the logs, drawn in to a point; the noise tears tongues off the top
    float w = 0.62 * smoothstep(-0.12, 0.16, y) * pow(max(1.0 - y, 0.0), 0.9) + 0.02;
    float heat = 1.0 - abs(x) / w - y * 0.35 + (lick - 0.5) * (0.7 + 2.4 * y);
    heat *= smoothstep(1.0, 0.72, y) * smoothstep(0.0, 0.07, y + (thread - 0.5) * 0.06);
    float body = smoothstep(0.02, 0.5, heat);
    float core = smoothstep(0.42, 1.0, heat + (thread - 0.5) * 0.9 - y * 0.25);
    // Ember red at the edges, orange through the body, and pale gold only low down in the heart of it
    vec3 col = mix(uEmber * vec3(1.0, 0.5, 0.2), vec3(1.0, 0.4, 0.09), smoothstep(0.05, 0.6, heat));
    col = mix(col, vec3(1.12, 0.68, 0.24), core);
    col *= 0.42 + 0.95 * thread;
    gl_FragColor = vec4(col, body * (0.4 + 0.5 * smoothstep(0.1, 0.55, heat)) * uFire);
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
