// gl.js: the forest's own small WebGL2 renderer.
// It does only what this scene needs: flat planes, instanced cutouts, points, two kinds of
// blending and one camera. It replaced three.js, which was 88% of the download for the same picture.
import { Post } from "./post.js";

// ── Small maths ──────────────────────────────────────────────────────────────

export class Vec3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  clone() { return new Vec3(this.x, this.y, this.z); }
  add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); }
  lerpVectors(a, b, t) { return this.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); }
  normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; return this.set(this.x / l, this.y / l, this.z / l); }
  distanceToSquared(v) { return (this.x - v.x) ** 2 + (this.y - v.y) ** 2 + (this.z - v.z) ** 2; }
  // World position to normalised device coordinates
  project(cam) {
    const { x, y, z } = this, e = cam.viewProj, w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    return this.set((e[0] * x + e[4] * y + e[8] * z + e[12]) * w, (e[1] * x + e[5] * y + e[9] * z + e[13]) * w, (e[2] * x + e[6] * y + e[10] * z + e[14]) * w);
  }
}

export class Vec4 {
  constructor(x = 0, y = 0, z = 0, w = 0) { this.set(x, y, z, w); }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
}

// out = a * b, column-major
const mul = (out, a, b) => {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
  }
  return out;
};

export class Camera {
  constructor(fov, near, far) {
    this.fov = fov; this.aspect = 1; this.near = near; this.far = far;
    this.position = new Vec3();
    this.world = new Float32Array(16);    // its axes: right [0-2], up [4-6], back [8-10], position [12-14]
    this.view = new Float32Array(16);
    this.proj = new Float32Array(16);
    this.viewProj = new Float32Array(16);
    this.setLens(fov, 1);
    this.lookAt(0, 0, -1);
  }
  setLens(fov, aspect) {
    this.fov = fov; this.aspect = aspect;
    const f = 1 / Math.tan((fov * Math.PI) / 360), d = 1 / (this.near - this.far);
    this.proj.set([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (this.near + this.far) * d, -1, 0, 0, 2 * this.near * this.far * d, 0]);
    mul(this.viewProj, this.proj, this.view);
  }
  // roll tilts the head, in radians
  lookAt(tx, ty, tz, roll = 0) {
    const { x, y, z } = this.position;
    let bx = x - tx, by = y - ty, bz = z - tz;
    let l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
    let rx = bz, rz = -bx; // up (0, 1, 0) x back
    l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
    let ux = by * rz, uy = bz * rx - bx * rz, uz = -by * rx, ry = 0;
    if (roll) {
      const c = Math.cos(roll), s = Math.sin(roll), [ax, az] = [rx, rz];
      rx = ax * c + ux * s; ry = uy * s; rz = az * c + uz * s;
      ux = ux * c - ax * s; uy *= c; uz = uz * c - az * s;
    }
    this.world.set([rx, ry, rz, 0, ux, uy, uz, 0, bx, by, bz, 0, x, y, z, 1]);
    this.view.set([rx, ux, bx, 0, ry, uy, by, 0, rz, uz, bz, 0, -(rx * x + ry * y + rz * z), -(ux * x + uy * y + uz * z), -(bx * x + by * y + bz * z), 1]);
    mul(this.viewProj, this.proj, this.view);
  }
}

// ── Scene pieces ─────────────────────────────────────────────────────────────

// Attributes are { data, size, step }: step 1 advances once per instance. Set `dirty` after a change.
export class Geometry {
  constructor(attrs, { index = null, count, points = false, midY = 0 } = {}) {
    this.attrs = attrs; this.index = index; this.count = count; this.points = points; this.midY = midY; this.instances = 0;
  }
  // The same shape with extra attributes of its own; the shared buffers go to the GPU once
  extend(attrs, instances = 0) {
    const g = new Geometry({ ...this.attrs, ...attrs }, this);
    g.instances = instances;
    return g;
  }
}

// A 1 x 1 upright plane. lift 0 centres it on its position; lift 0.5 stands it on its position.
export function plane(lift = 0, rows = 1) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const v = 1 - i / rows;
    pos.push(-0.5, v - 0.5 + lift, 0, 0.5, v - 0.5 + lift, 0);
    uv.push(0, v, 1, v);
    if (i < rows) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); }
  }
  return new Geometry({ position: { data: new Float32Array(pos), size: 3 }, uv: { data: new Float32Array(uv), size: 2 } },
    { index: { data: new Uint16Array(idx) }, count: idx.length, midY: lift });
}

// The same plane, standing, cut in close around a drawing. hull: its [left, right] at each height, bottom to top, 0 to 1.
// cols: how many strips it is also cut into from side to side, so boughs can move on their own.
export function trimmed(hull, cols = 1) {
  const n = hull.length, pos = [], uv = [], idx = [], spare = 0.012; // a little room for the soft edge
  let below = null;
  for (let i = 0; i <= n; i++) {
    // Each corner clears the steps above and below it
    const a = hull[Math.max(0, i - 1)], b = hull[Math.min(n - 1, i)];
    const l = Math.max(0, Math.min(a[0], b[0]) - spare), r = Math.min(1, Math.max(a[1], b[1]) + spare);
    const row = [l], first = pos.length / 3;
    for (let c = 1; c < cols; c++) if (c / cols > l + 0.01 && c / cols < r - 0.01) row.push(c / cols);
    row.push(r);
    for (const x of row) { pos.push(x - 0.5, i / n, 0); uv.push(x, i / n); }
    // Stitch this row to the one below it, always taking the nearer corner next
    if (below) for (let j = 0, k = 0; j < below.row.length - 1 || k < row.length - 1;) {
      const up = j === below.row.length - 1 || (k < row.length - 1 && row[k + 1] < below.row[j + 1]);
      idx.push(below.first + j, first + k, up ? first + ++k : below.first + ++j);
    }
    below = { row, first };
  }
  return new Geometry({ position: { data: new Float32Array(pos), size: 3 }, uv: { data: new Float32Array(uv), size: 2 } },
    { index: { data: new Uint16Array(idx) }, count: idx.length });
}

// blend: "none" (solid), "normal" or "add". cutout: soft alpha edges through multisampling, seen from both sides.
export class Material {
  constructor({ uniforms, vert, frag, blend = "none", cutout = false }) {
    Object.assign(this, { uniforms, vert, frag, blend, cutout });
  }
}

let ids = 0;
export class Mesh {
  constructor(geometry, material, order = 0) {
    this.id = ids++;
    this.geometry = geometry; this.material = material; this.order = order;
    this.position = new Vec3(); this.scale = new Vec3(1, 1, 1);
    this.facing = null;     // a camera to turn toward, or null to face down the path
    this.visible = true;
    this.cull = true;       // skip it when it is outside the view
    this.model = new Float32Array(16);
    this.depth = 0;
  }
  updateModel() {
    const { x, y, z } = this.position, s = this.scale, m = this.model;
    if (this.facing) {
      const e = this.facing.world;
      m.set([e[0] * s.x, e[1] * s.x, e[2] * s.x, 0, e[4] * s.y, e[5] * s.y, e[6] * s.y, 0, e[8] * s.z, e[9] * s.z, e[10] * s.z, 0, x, y, z, 1]);
    } else m.set([s.x, 0, 0, 0, 0, s.y, 0, 0, 0, 0, s.z, 0, x, y, z, 1]);
  }
}

// ── Renderer ─────────────────────────────────────────────────────────────────

const VERT = `#version 300 es
#define attribute in
#define varying out
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, modelViewMatrix;
in vec3 position;
in vec2 uv;
in mat4 instanceMatrix;
`;
// Colours leave a shader at half strength, which leaves room for light up to twice as bright as white
const FRAG = `#version 300 es
#define varying in
#define texture2D texture
#define gl_FragColor outColor
#define main shade
precision highp float;
precision highp sampler2DArray;
out vec4 outColor;
`;
const FRAG_END = `
#undef main
void main() { shade(); outColor.rgb *= 0.5; }
`;

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl; this.canvas = canvas; this.dpr = 1; this.frame = 0; this.calls = 0;
    this.programs = new Map();
    this.buffers = new Map();
    this.draws = [];
    this.modelView = new Float32Array(16);
    this.planes = Array.from({ length: 6 }, () => new Float32Array(4));
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.post = new Post(gl);
    gl.clearColor(0.002, 0.012, 0.018, 1);
    gl.depthFunc(gl.LEQUAL);
    gl.cullFace(gl.BACK);
  }

  setSize(w, h, dpr) {
    this.dpr = dpr;
    const W = Math.max(1, Math.floor(w * dpr)), H = Math.max(1, Math.floor(h * dpr));
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    this.post.setSize(W, H);
  }

  // Start compiling a material's shaders without waiting for them
  program(mat) {
    if (mat.program) return mat.program;
    const key = mat.vert + mat.frag;
    let p = this.programs.get(key);
    if (!p) {
      const { gl } = this, id = gl.createProgram();
      const parts = [[gl.VERTEX_SHADER, VERT + mat.vert], [gl.FRAGMENT_SHADER, FRAG + mat.frag + FRAG_END]].map(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
        return s;
      });
      gl.linkProgram(id);
      p = { id, parts, uniforms: null, attrs: null };
      this.programs.set(key, p);
    }
    return (mat.program = p);
  }

  // Read back what a linked program needs. This waits for the driver if it is still compiling.
  ready(p) {
    if (p.uniforms) return p;
    const { gl } = this;
    if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) {
      throw new Error("shader: " + (p.parts.map((s) => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(p.id)));
    }
    p.uniforms = {}; p.attrs = {};
    const samplers = [];
    for (let i = 0, n = gl.getProgramParameter(p.id, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const { name, type } = gl.getActiveUniform(p.id, i);
      const u = p.uniforms[name.replace("[0]", "")] = { loc: gl.getUniformLocation(p.id, name), type, holder: null, frame: -1, unit: 0 };
      if (type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY) samplers.push(u);
    }
    if (samplers.length > 1) { gl.useProgram(p.id); samplers.forEach((u, i) => gl.uniform1i(u.loc, (u.unit = i))); }
    for (let i = 0, n = gl.getProgramParameter(p.id, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
      const { name } = gl.getActiveAttrib(p.id, i);
      p.attrs[name] = gl.getAttribLocation(p.id, name);
    }
    return p;
  }

  // Compile everything the scene uses in the background, where the browser supports it
  async compile(scene) {
    const { gl, parallel } = this;
    for (const m of scene) this.program(m.material);
    if (parallel) {
      const done = () => [...this.programs.values(), ...this.post.programs].every((p) => gl.getProgramParameter(p.id, parallel.COMPLETION_STATUS_KHR));
      while (!done()) await new Promise((r) => setTimeout(r, 8));
    }
    for (const p of this.programs.values()) this.ready(p);
    for (const p of this.post.programs) this.post.use(p);
  }

  // Send a painted texture to the GPU, then let go of the page's copy.
  // With `layers` it is a stack of surfaces of one size, and a shader picks the one it needs.
  upload(tex) {
    if (tex.id) return;
    const { gl, aniso } = this, T = tex.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    tex.id = gl.createTexture();
    gl.bindTexture(T, tex.id);
    if (tex.layers) gl.texImage3D(T, 0, gl.RGBA8, tex.w, tex.h, tex.layers, 0, gl.RGBA, gl.UNSIGNED_BYTE, tex.data);
    else gl.texImage2D(T, 0, gl.RGBA8, tex.w, tex.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, tex.data);
    const wrap = tex.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (aniso) gl.texParameterf(T, aniso.TEXTURE_MAX_ANISOTROPY_EXT, tex.aniso || 4);
    gl.generateMipmap(T);
    tex.data = null;
  }

  buffer(target, attr) {
    const { gl } = this;
    let b = this.buffers.get(attr);
    if (!b) {
      b = gl.createBuffer();
      this.buffers.set(attr, b);
      gl.bindBuffer(target, b);
      gl.bufferData(target, attr.data, attr.live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      attr.dirty = false;
    } else gl.bindBuffer(target, b);
    return b;
  }

  // Attribute bindings are recorded once per mesh and program
  bindGeometry(mesh, p) {
    const { gl } = this, g = mesh.geometry;
    if (mesh.vao) gl.bindVertexArray(mesh.vao);
    else {
      gl.bindVertexArray((mesh.vao = gl.createVertexArray()));
      for (const [name, a] of Object.entries(g.attrs)) {
        const loc = p.attrs[name];
        if (loc === undefined || loc < 0) continue;
        this.buffer(gl.ARRAY_BUFFER, a);
        const cols = a.size === 16 ? 4 : 1, size = a.size / cols; // a matrix takes four slots
        for (let c = 0; c < cols; c++) {
          gl.enableVertexAttribArray(loc + c);
          gl.vertexAttribPointer(loc + c, size, gl.FLOAT, false, a.size * 4, c * size * 4);
          if (a.step) gl.vertexAttribDivisor(loc + c, 1);
        }
      }
      if (g.index) this.buffer(gl.ELEMENT_ARRAY_BUFFER, g.index);
    }
    for (const k in g.attrs) {
      const a = g.attrs[k];
      if (!a.dirty) continue;
      this.buffer(gl.ARRAY_BUFFER, a);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, a.data);
      a.dirty = false;
    }
  }

  setUniform(u, value) {
    const { gl } = this;
    switch (u.type) {
      case gl.FLOAT: gl.uniform1f(u.loc, value); break;
      case gl.FLOAT_VEC2: gl.uniform2f(u.loc, value.x, value.y); break;
      case gl.FLOAT_VEC3: gl.uniform3f(u.loc, value.x, value.y, value.z); break;
      case gl.FLOAT_VEC4: {
        const flat = (this.flat ||= new Float32Array(64));
        value.forEach((v, i) => { flat[i * 4] = v.x; flat[i * 4 + 1] = v.y; flat[i * 4 + 2] = v.z; flat[i * 4 + 3] = v.w; });
        gl.uniform4fv(u.loc, flat, 0, value.length * 4);
        break;
      }
      case gl.SAMPLER_2D:
      case gl.SAMPLER_2D_ARRAY:
        gl.activeTexture(gl.TEXTURE0 + u.unit); this.upload(value);
        gl.bindTexture(value.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, value.id);
        break;
    }
  }

  inView(mesh, cam) {
    const m = mesh.model, my = mesh.geometry.midY, s = mesh.scale, r = Math.hypot(s.x, s.y) * 0.5;
    const x = m[12] + m[4] * my, y = m[13] + m[5] * my, z = m[14] + m[6] * my;
    for (const p of this.planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false;
    return true;
  }

  // look: the colour mood to finish the picture with (see post.js)
  render(scene, cam, look) {
    const { gl, draws, planes } = this, frame = ++this.frame, e = cam.viewProj;
    for (let i = 0; i < 6; i++) {
      const row = i >> 1, sign = i & 1 ? -1 : 1, p = planes[i];
      for (let c = 0; c < 4; c++) p[c] = e[c * 4 + 3] + sign * e[c * 4 + row];
      const l = Math.hypot(p[0], p[1], p[2]) || 1;
      for (let c = 0; c < 4; c++) p[c] /= l;
    }
    // Solid things first, then see-through things from back to front
    draws.length = 0;
    for (const m of scene) {
      if (!m.visible) continue;
      m.updateModel();
      if (m.cull && !this.inView(m, cam)) continue;
      const { x, y, z } = m.position;
      m.depth = -(cam.view[2] * x + cam.view[6] * y + cam.view[10] * z + cam.view[14]);
      m.solid = m.material.blend === "none";
      draws.push(m);
    }
    draws.sort((a, b) => b.solid - a.solid || a.order - b.order || (a.solid ? 0 : b.depth - a.depth) || a.id - b.id);

    this.post.begin();
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let prog = null, blend = "none", cutout = null;
    for (const m of draws) {
      const mat = m.material, p = this.ready(this.program(mat));
      if (p !== prog) { gl.useProgram(p.id); prog = p; }
      if (mat.blend !== blend) {
        blend = mat.blend;
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        if (blend === "add") gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
        else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      if (mat.cutout !== cutout) {
        cutout = mat.cutout;
        gl[cutout ? "enable" : "disable"](gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl[cutout ? "disable" : "enable"](gl.CULL_FACE);
      }
      const u = p.uniforms;
      if (u.viewMatrix && u.viewMatrix.frame !== frame) { gl.uniformMatrix4fv(u.viewMatrix.loc, false, cam.view); u.viewMatrix.frame = frame; }
      if (u.projectionMatrix && u.projectionMatrix.frame !== frame) { gl.uniformMatrix4fv(u.projectionMatrix.loc, false, cam.proj); u.projectionMatrix.frame = frame; }
      if (u.modelMatrix) gl.uniformMatrix4fv(u.modelMatrix.loc, false, m.model);
      if (u.modelViewMatrix) gl.uniformMatrix4fv(u.modelViewMatrix.loc, false, mul(this.modelView, cam.view, m.model));
      // Values shared by many meshes live in one holder object, so they are sent once per frame.
      // Textures share one slot across programs, so they are always bound.
      for (const k in mat.uniforms) {
        const slot = u[k], holder = mat.uniforms[k];
        if (!slot || (slot.holder === holder && slot.frame === frame && slot.type !== gl.SAMPLER_2D && slot.type !== gl.SAMPLER_2D_ARRAY)) continue;
        this.setUniform(slot, holder.value);
        slot.holder = holder; slot.frame = frame;
      }
      this.bindGeometry(m, p);
      const g = m.geometry;
      if (g.points) gl.drawArrays(gl.POINTS, 0, g.count);
      else if (g.instances) gl.drawElementsInstanced(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0, g.instances);
      else gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
    this.post.end(look);
    this.calls = draws.length;
  }

  dispose() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
