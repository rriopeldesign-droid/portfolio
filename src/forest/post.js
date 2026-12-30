// post.js: what happens to the picture between drawing the forest and showing it.
// The scene is drawn into a buffer that holds light up to twice as bright as white. From there:
// bright things glow (bloom), a low sun or moon throws rays between the trunks, the stop's colour
// mood is applied, and anything brighter than white eases into it instead of clipping flat.

const VERT = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`;
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uStep;       // one pixel of the target
vec3 tap(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uStep).rgb; }
`;

// Keep only what is bright enough to glow, easing in from the threshold. Four taps cover every source pixel.
const BRIGHT = FRAG + /* glsl */ `
void main() {
  vec3 c = 0.5 * (tap(-0.25, -0.25) + tap(0.25, -0.25) + tap(-0.25, 0.25) + tap(0.25, 0.25));
  float m = max(c.r, max(c.g, c.b)), k = max(m - 0.74, 0.0);
  o = vec4(c * k * k / ((k + 0.22) * max(m, 0.001)), 1.0);
}`;
const DOWN = FRAG + /* glsl */ `
void main() { o = vec4((tap(0.0, 0.0) * 4.0 + tap(-0.5, -0.5) + tap(0.5, -0.5) + tap(-0.5, 0.5) + tap(0.5, 0.5)) / 8.0, 1.0); }`;
const UP = FRAG + /* glsl */ `
void main() {
  o = vec4((tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0)
    + 2.0 * (tap(-1.0, 1.0) + tap(1.0, 1.0) + tap(-1.0, -1.0) + tap(1.0, -1.0))) / 12.0, 1.0);
}`;
// Smear the bright sky away from the sun, so gaps between the trees become rays. Run twice for smoothness.
const RAYS = FRAG + /* glsl */ `
uniform vec2 uSun;
uniform float uReach;
void main() {
  vec2 d = (uSun - vUv) * uReach / 8.0, p = vUv;
  vec3 c = vec3(0.0);
  float w = 1.0, sum = 0.0;
  for (int i = 0; i < 8; i++) { c += texture(uTex, p).rgb * w; sum += w; p += d; w *= 0.93; }
  o = vec4(c / sum, 1.0);
}`;
const FINISH = FRAG + /* glsl */ `
uniform sampler2D uBloom, uRays;
uniform vec4 uGrade;      // exposure, contrast, saturation, strength of the glow
uniform vec3 uLift, uGain, uRayTint;
uniform float uEdge;      // how far the corners fall toward the dark
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 c = texture(uTex, vUv).rgb * 2.0;
  c += texture(uBloom, vUv).rgb * uGrade.w + texture(uRays, vUv).rgb * uRayTint;
  c *= uGrade.x;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uGrade.z), 0.0);
  c *= mix(vec3(1.0), uGain, smoothstep(0.1, 0.8, l));
  // Highlights roll off toward white instead of clipping
  c = mix(c, 0.66 + 0.34 * (1.0 - exp((0.66 - c) / 0.34)), step(0.66, c));
  c = mix(c, c * c * (3.0 - 2.0 * c), uGrade.y);
  // Shadows are never dead black: they take the stop's own colour
  float s = 1.0 - min(l * 2.2, 1.0);
  c += uLift * s * s;
  // Vignette: the edges fall toward the dark
  vec2 v = (vUv - vec2(0.5, 0.55)) / vec2(0.85, 0.75);
  c = mix(c, vec3(0.0, 0.012, 0.01), uEdge * smoothstep(0.42, 1.08, length(v)));
  // Fine grain, which also hides steps in the slow gradients
  float g = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0;
  o = vec4(c + g * (0.006 + 0.01 * min(l, 0.5)), 1.0);
}`;

const LEVELS = [480, 240, 120, 60, 30, 15]; // heights of the glow buffers: fixed, so it looks the same on every screen
const RAY_LEVEL = 1;

export class Post {
  constructor(gl) {
    this.gl = gl;
    this.w = this.h = 0;
    const link = (frag) => {
      const id = gl.createProgram();
      const parts = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
        return s;
      });
      gl.linkProgram(id);
      return { id, parts, at: null };
    };
    this.bright = link(BRIGHT); this.down = link(DOWN); this.up = link(UP); this.rays = link(RAYS); this.finish = link(FINISH);
    this.programs = [this.bright, this.down, this.up, this.rays, this.finish];
    this.samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGB10_A2, gl.SAMPLES)[0] || 0);
    this.levels = []; this.owned = [];
  }

  // A texture to draw into. Ten bits a channel, so slow gradients stay smooth.
  target(w, h) {
    const { gl } = this, tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    this.owned.push(() => { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); });
    return { tex, fbo, w, h };
  }

  setSize(w, h) {
    if (w === this.w && h === this.h) return;
    const { gl } = this;
    this.w = w; this.h = h;
    for (const free of this.owned) free();
    this.owned = [];
    gl.activeTexture(gl.TEXTURE0);
    // The forest itself is drawn with smoothed edges, then resolved into a texture the passes can read
    this.scene = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene);
    const buffers = [[gl.RGB10_A2, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([format, slot]) => {
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, rb);
      return rb;
    });
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error("forest: no drawing buffer");
    const scene = this.scene;
    this.owned.push(() => { gl.deleteFramebuffer(scene); for (const rb of buffers) gl.deleteRenderbuffer(rb); });
    this.resolved = this.target(w, h);
    const wide = (hh) => Math.max(2, Math.round((hh * w) / h));
    this.levels = LEVELS.map((hh) => this.target(wide(hh), hh));
    this.ray = [0, 1].map(() => this.target(wide(LEVELS[RAY_LEVEL]), LEVELS[RAY_LEVEL]));
  }

  // Everything drawn after this goes into the scene buffer
  begin() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene);
    gl.viewport(0, 0, this.w, this.h);
  }

  use(p) {
    const { gl } = this;
    if (!p.at) {
      if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) throw new Error("shader: " + p.parts.map((s) => gl.getShaderInfoLog(s)).join("\n"));
      p.at = (name) => (p.at[name] ??= gl.getUniformLocation(p.id, name));
    }
    gl.useProgram(p.id);
    return p.at;
  }

  // Draw one full-screen pass from a texture into a target (or the screen)
  pass(p, from, to) {
    const { gl } = this, at = this.use(p), w = to ? to.w : this.w, h = to ? to.h : this.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.tex);
    gl.uniform2f(at("uStep"), 1 / w, 1 / h);
    return at;
  }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  // look: { exposure, contrast, saturation, glow, lift, gain, edge, rays, rayTint, sun: {x, y} }
  end(look) {
    const { gl, levels, ray } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolved.fbo);
    gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    this.pass(this.bright, this.resolved, levels[0]); this.draw();
    for (let i = 1; i < levels.length; i++) { this.pass(this.down, levels[i - 1], levels[i]); this.draw(); }
    if (look.rays > 0.001) {
      for (let i = 0; i < 2; i++) {
        const at = this.pass(this.rays, i ? ray[0] : levels[RAY_LEVEL], ray[i]);
        gl.uniform2f(at("uSun"), look.sun.x, look.sun.y);
        gl.uniform1f(at("uReach"), i ? 0.1 : 0.8);
        this.draw();
      }
    }
    // Back up, each level sharing its light with the sharper one above it
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, 0.62);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    for (let i = levels.length - 2; i >= 0; i--) { this.pass(this.up, levels[i + 1], levels[i]); this.draw(); }
    gl.disable(gl.BLEND);

    const at = this.pass(this.finish, this.resolved, null), k = look.rays;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, levels[0].tex); gl.uniform1i(at("uBloom"), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ray[1].tex); gl.uniform1i(at("uRays"), 2);
    gl.uniform4f(at("uGrade"), look.exposure, look.contrast, look.saturation, look.glow);
    gl.uniform3f(at("uLift"), look.lift.x, look.lift.y, look.lift.z);
    gl.uniform3f(at("uGain"), look.gain.x, look.gain.y, look.gain.z);
    gl.uniform1f(at("uEdge"), look.edge);
    gl.uniform3f(at("uRayTint"), look.rayTint.x * k, look.rayTint.y * k, look.rayTint.z * k);
    this.draw();
    gl.activeTexture(gl.TEXTURE0);
  }
}
