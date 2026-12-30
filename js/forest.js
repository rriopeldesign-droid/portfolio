var Jo=`#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`,ne=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uStep;       // one pixel of the target
vec3 tap(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uStep).rgb; }
`,Qo=ne+`
void main() {
  vec3 c = 0.5 * (tap(-0.25, -0.25) + tap(0.25, -0.25) + tap(-0.25, 0.25) + tap(0.25, 0.25));
  float m = max(c.r, max(c.g, c.b)), k = max(m - 0.74, 0.0);
  o = vec4(c * k * k / ((k + 0.22) * max(m, 0.001)), 1.0);
}`,Wo=ne+`
void main() { o = vec4((tap(0.0, 0.0) * 4.0 + tap(-0.5, -0.5) + tap(0.5, -0.5) + tap(-0.5, 0.5) + tap(0.5, 0.5)) / 8.0, 1.0); }`,Ho=ne+`
void main() {
  o = vec4((tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0)
    + 2.0 * (tap(-1.0, 1.0) + tap(1.0, 1.0) + tap(-1.0, -1.0) + tap(1.0, -1.0))) / 12.0, 1.0);
}`,tn=ne+`
uniform vec2 uSun;
uniform float uReach;
void main() {
  vec2 d = (uSun - vUv) * uReach / 8.0, p = vUv;
  vec3 c = vec3(0.0);
  float w = 1.0, sum = 0.0;
  for (int i = 0; i < 8; i++) { c += texture(uTex, p).rgb * w; sum += w; p += d; w *= 0.93; }
  o = vec4(c / sum, 1.0);
}`,en=ne+`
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
}`,Ie=[480,240,120,60,30,15],Ne=1,xe=class{constructor(e){this.gl=e,this.w=this.h=0;let t=n=>{let a=e.createProgram(),c=[[e.VERTEX_SHADER,Jo],[e.FRAGMENT_SHADER,n]].map(([l,i])=>{let m=e.createShader(l);return e.shaderSource(m,i),e.compileShader(m),e.attachShader(a,m),m});return e.linkProgram(a),{id:a,parts:c,at:null}};this.bright=t(Qo),this.down=t(Wo),this.up=t(Ho),this.rays=t(tn),this.finish=t(en),this.programs=[this.bright,this.down,this.up,this.rays,this.finish],this.samples=Math.min(4,e.getInternalformatParameter(e.RENDERBUFFER,e.RGB10_A2,e.SAMPLES)[0]||0),this.levels=[],this.owned=[]}target(e,t){let{gl:n}=this,a=n.createTexture(),c=n.createFramebuffer();return n.bindTexture(n.TEXTURE_2D,a),n.texStorage2D(n.TEXTURE_2D,1,n.RGB10_A2,e,t),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MAG_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE),n.bindFramebuffer(n.FRAMEBUFFER,c),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,a,0),this.owned.push(()=>{n.deleteTexture(a),n.deleteFramebuffer(c)}),{tex:a,fbo:c,w:e,h:t}}setSize(e,t){if(e===this.w&&t===this.h)return;let{gl:n}=this;this.w=e,this.h=t;for(let i of this.owned)i();this.owned=[],n.activeTexture(n.TEXTURE0),this.scene=n.createFramebuffer(),n.bindFramebuffer(n.FRAMEBUFFER,this.scene);let a=[[n.RGB10_A2,n.COLOR_ATTACHMENT0],[n.DEPTH_COMPONENT24,n.DEPTH_ATTACHMENT]].map(([i,m])=>{let x=n.createRenderbuffer();return n.bindRenderbuffer(n.RENDERBUFFER,x),n.renderbufferStorageMultisample(n.RENDERBUFFER,this.samples,i,e,t),n.framebufferRenderbuffer(n.FRAMEBUFFER,m,n.RENDERBUFFER,x),x});if(n.checkFramebufferStatus(n.FRAMEBUFFER)!==n.FRAMEBUFFER_COMPLETE&&!n.isContextLost())throw new Error("forest: no drawing buffer");let c=this.scene;this.owned.push(()=>{n.deleteFramebuffer(c);for(let i of a)n.deleteRenderbuffer(i)}),this.resolved=this.target(e,t);let l=i=>Math.max(2,Math.round(i*e/t));this.levels=Ie.map(i=>this.target(l(i),i)),this.ray=[0,1].map(()=>this.target(l(Ie[Ne]),Ie[Ne]))}begin(){let{gl:e}=this;e.bindFramebuffer(e.FRAMEBUFFER,this.scene),e.viewport(0,0,this.w,this.h)}use(e){let{gl:t}=this;if(!e.at){if(!t.getProgramParameter(e.id,t.LINK_STATUS))throw new Error("shader: "+e.parts.map(n=>t.getShaderInfoLog(n)).join(`
`));e.at=n=>{var a;return(a=e.at)[n]??(a[n]=t.getUniformLocation(e.id,n))}}return t.useProgram(e.id),e.at}pass(e,t,n){let{gl:a}=this,c=this.use(e),l=n?n.w:this.w,i=n?n.h:this.h;return a.bindFramebuffer(a.FRAMEBUFFER,n?n.fbo:null),a.viewport(0,0,l,i),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,t.tex),a.uniform2f(c("uStep"),1/l,1/i),c}draw(){this.gl.drawArrays(this.gl.TRIANGLES,0,3)}end(e){let{gl:t,levels:n,ray:a}=this;t.bindFramebuffer(t.READ_FRAMEBUFFER,this.scene),t.bindFramebuffer(t.DRAW_FRAMEBUFFER,this.resolved.fbo),t.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,t.COLOR_BUFFER_BIT,t.NEAREST),t.invalidateFramebuffer(t.READ_FRAMEBUFFER,[t.COLOR_ATTACHMENT0,t.DEPTH_ATTACHMENT]),t.disable(t.DEPTH_TEST),t.disable(t.CULL_FACE),t.disable(t.BLEND),t.disable(t.SAMPLE_ALPHA_TO_COVERAGE),this.pass(this.bright,this.resolved,n[0]),this.draw();for(let i=1;i<n.length;i++)this.pass(this.down,n[i-1],n[i]),this.draw();if(e.rays>.001)for(let i=0;i<2;i++){let m=this.pass(this.rays,i?a[0]:n[Ne],a[i]);t.uniform2f(m("uSun"),e.sun.x,e.sun.y),t.uniform1f(m("uReach"),i?.1:.8),this.draw()}t.enable(t.BLEND),t.blendColor(0,0,0,.62),t.blendFunc(t.CONSTANT_ALPHA,t.ONE_MINUS_CONSTANT_ALPHA);for(let i=n.length-2;i>=0;i--)this.pass(this.up,n[i+1],n[i]),this.draw();t.disable(t.BLEND);let c=this.pass(this.finish,this.resolved,null),l=e.rays;t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,n[0].tex),t.uniform1i(c("uBloom"),1),t.activeTexture(t.TEXTURE2),t.bindTexture(t.TEXTURE_2D,a[1].tex),t.uniform1i(c("uRays"),2),t.uniform4f(c("uGrade"),e.exposure,e.contrast,e.saturation,e.glow),t.uniform3f(c("uLift"),e.lift.x,e.lift.y,e.lift.z),t.uniform3f(c("uGain"),e.gain.x,e.gain.y,e.gain.z),t.uniform1f(c("uEdge"),e.edge),t.uniform3f(c("uRayTint"),e.rayTint.x*l,e.rayTint.y*l,e.rayTint.z*l),this.draw(),t.activeTexture(t.TEXTURE0)}};var U=class d{constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return this.x=e,this.y=t,this.z=n,this}copy(e){return this.set(e.x,e.y,e.z)}clone(){return new d(this.x,this.y,this.z)}add(e){return this.set(this.x+e.x,this.y+e.y,this.z+e.z)}lerpVectors(e,t,n){return this.set(e.x+(t.x-e.x)*n,e.y+(t.y-e.y)*n,e.z+(t.z-e.z)*n)}normalize(){let e=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/e,this.y/e,this.z/e)}distanceToSquared(e){return(this.x-e.x)**2+(this.y-e.y)**2+(this.z-e.z)**2}project(e){let{x:t,y:n,z:a}=this,c=e.viewProj,l=1/(c[3]*t+c[7]*n+c[11]*a+c[15]);return this.set((c[0]*t+c[4]*n+c[8]*a+c[12])*l,(c[1]*t+c[5]*n+c[9]*a+c[13])*l,(c[2]*t+c[6]*n+c[10]*a+c[14])*l)}},we=class{constructor(e=0,t=0,n=0,a=0){this.set(e,t,n,a)}set(e,t,n,a){return this.x=e,this.y=t,this.z=n,this.w=a,this}},Be=(d,e,t)=>{for(let n=0;n<4;n++){let a=t[n*4],c=t[n*4+1],l=t[n*4+2],i=t[n*4+3];for(let m=0;m<4;m++)d[n*4+m]=e[m]*a+e[4+m]*c+e[8+m]*l+e[12+m]*i}return d},ye=class{constructor(e,t,n){this.fov=e,this.aspect=1,this.near=t,this.far=n,this.position=new U,this.world=new Float32Array(16),this.view=new Float32Array(16),this.proj=new Float32Array(16),this.viewProj=new Float32Array(16),this.setLens(e,1),this.lookAt(0,0,-1)}setLens(e,t){this.fov=e,this.aspect=t;let n=1/Math.tan(e*Math.PI/360),a=1/(this.near-this.far);this.proj.set([n/t,0,0,0,0,n,0,0,0,0,(this.near+this.far)*a,-1,0,0,2*this.near*this.far*a,0]),Be(this.viewProj,this.proj,this.view)}lookAt(e,t,n){let{x:a,y:c,z:l}=this.position,i=a-e,m=c-t,x=l-n,p=Math.hypot(i,m,x)||1;i/=p,m/=p,x/=p;let k=x,g=-i;p=Math.hypot(k,g)||1,k/=p,g/=p;let w=m*g,z=x*k-i*g,P=-m*k;this.world.set([k,0,g,0,w,z,P,0,i,m,x,0,a,c,l,1]),this.view.set([k,w,i,0,0,z,m,0,g,P,x,0,-(k*a+g*l),-(w*a+z*c+P*l),-(i*a+m*c+x*l),1]),Be(this.viewProj,this.proj,this.view)}},Jt=class d{constructor(e,{index:t=null,count:n,points:a=!1,midY:c=0}={}){this.attrs=e,this.index=t,this.count=n,this.points=a,this.midY=c,this.instances=0}extend(e,t=0){let n=new d({...this.attrs,...e},this);return n.instances=t,n}};function ae(d=0,e=1){let t=[],n=[],a=[];for(let c=0;c<=e;c++){let l=1-c/e;if(t.push(-.5,l-.5+d,0,.5,l-.5+d,0),n.push(0,l,1,l),c<e){let i=c*2;a.push(i,i+2,i+1,i+2,i+3,i+1)}}return new Jt({position:{data:new Float32Array(t),size:3},uv:{data:new Float32Array(n),size:2}},{index:{data:new Uint16Array(a)},count:a.length,midY:d})}var st=class{constructor({uniforms:e,vert:t,frag:n,blend:a="none",cutout:c=!1}){Object.assign(this,{uniforms:e,vert:t,frag:n,blend:a,cutout:c})}},on=0,rt=class{constructor(e,t,n=0){this.id=on++,this.geometry=e,this.material=t,this.order=n,this.position=new U,this.scale=new U(1,1,1),this.facing=null,this.visible=!0,this.cull=!0,this.model=new Float32Array(16),this.depth=0}updateModel(){let{x:e,y:t,z:n}=this.position,a=this.scale,c=this.model;if(this.facing){let l=this.facing.world;c.set([l[0]*a.x,l[1]*a.x,l[2]*a.x,0,l[4]*a.y,l[5]*a.y,l[6]*a.y,0,l[8]*a.z,l[9]*a.z,l[10]*a.z,0,e,t,n,1])}else c.set([a.x,0,0,0,0,a.y,0,0,0,0,a.z,0,e,t,n,1])}},nn=`#version 300 es
#define attribute in
#define varying out
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, modelViewMatrix;
in vec3 position;
in vec2 uv;
in mat4 instanceMatrix;
`,an=`#version 300 es
#define varying in
#define texture2D texture
#define gl_FragColor outColor
#define main shade
precision highp float;
out vec4 outColor;
`,sn=`
#undef main
void main() { shade(); outColor.rgb *= 0.5; }
`,be=class{constructor(e){let t=e.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!t)throw new Error("no WebGL2");this.gl=t,this.canvas=e,this.dpr=1,this.frame=0,this.calls=0,this.programs=new Map,this.buffers=new Map,this.draws=[],this.modelView=new Float32Array(16),this.planes=Array.from({length:6},()=>new Float32Array(4)),this.aniso=t.getExtension("EXT_texture_filter_anisotropic"),this.parallel=t.getExtension("KHR_parallel_shader_compile"),this.post=new xe(t),t.clearColor(.002,.012,.018,1),t.depthFunc(t.LEQUAL),t.cullFace(t.BACK)}setSize(e,t,n){this.dpr=n;let a=Math.max(1,Math.floor(e*n)),c=Math.max(1,Math.floor(t*n));this.canvas.width!==a&&(this.canvas.width=a),this.canvas.height!==c&&(this.canvas.height=c),this.post.setSize(a,c)}program(e){if(e.program)return e.program;let t=e.vert+e.frag,n=this.programs.get(t);if(!n){let{gl:a}=this,c=a.createProgram(),l=[[a.VERTEX_SHADER,nn+e.vert],[a.FRAGMENT_SHADER,an+e.frag+sn]].map(([i,m])=>{let x=a.createShader(i);return a.shaderSource(x,m),a.compileShader(x),a.attachShader(c,x),x});a.linkProgram(c),n={id:c,parts:l,uniforms:null,attrs:null},this.programs.set(t,n)}return e.program=n}ready(e){if(e.uniforms)return e;let{gl:t}=this;if(!t.getProgramParameter(e.id,t.LINK_STATUS))throw new Error("shader: "+(e.parts.map(a=>t.getShaderInfoLog(a)).join(`
`)||t.getProgramInfoLog(e.id)));e.uniforms={},e.attrs={};let n=[];for(let a=0,c=t.getProgramParameter(e.id,t.ACTIVE_UNIFORMS);a<c;a++){let{name:l,type:i}=t.getActiveUniform(e.id,a),m=e.uniforms[l.replace("[0]","")]={loc:t.getUniformLocation(e.id,l),type:i,holder:null,frame:-1,unit:0};i===t.SAMPLER_2D&&n.push(m)}n.length>1&&(t.useProgram(e.id),n.forEach((a,c)=>t.uniform1i(a.loc,a.unit=c)));for(let a=0,c=t.getProgramParameter(e.id,t.ACTIVE_ATTRIBUTES);a<c;a++){let{name:l}=t.getActiveAttrib(e.id,a);e.attrs[l]=t.getAttribLocation(e.id,l)}return e}async compile(e){let{gl:t,parallel:n}=this;for(let a of e)this.program(a.material);if(n){let a=()=>[...this.programs.values(),...this.post.programs].every(c=>t.getProgramParameter(c.id,n.COMPLETION_STATUS_KHR));for(;!a();)await new Promise(c=>setTimeout(c,8))}for(let a of this.programs.values())this.ready(a);for(let a of this.post.programs)this.post.use(a)}upload(e){if(e.id)return;let{gl:t,aniso:n}=this;e.id=t.createTexture(),t.bindTexture(t.TEXTURE_2D,e.id),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,e.w,e.h,0,t.RGBA,t.UNSIGNED_BYTE,e.data);let a=e.repeat?t.REPEAT:t.CLAMP_TO_EDGE;t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,a),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,a),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),n&&t.texParameterf(t.TEXTURE_2D,n.TEXTURE_MAX_ANISOTROPY_EXT,4),t.generateMipmap(t.TEXTURE_2D),e.data=null}buffer(e,t){let{gl:n}=this,a=this.buffers.get(t);return a?n.bindBuffer(e,a):(a=n.createBuffer(),this.buffers.set(t,a),n.bindBuffer(e,a),n.bufferData(e,t.data,t.live?n.DYNAMIC_DRAW:n.STATIC_DRAW),t.dirty=!1),a}bindGeometry(e,t){let{gl:n}=this,a=e.geometry;if(e.vao)n.bindVertexArray(e.vao);else{n.bindVertexArray(e.vao=n.createVertexArray());for(let[c,l]of Object.entries(a.attrs)){let i=t.attrs[c];if(i===void 0||i<0)continue;this.buffer(n.ARRAY_BUFFER,l);let m=l.size===16?4:1,x=l.size/m;for(let p=0;p<m;p++)n.enableVertexAttribArray(i+p),n.vertexAttribPointer(i+p,x,n.FLOAT,!1,l.size*4,p*x*4),l.step&&n.vertexAttribDivisor(i+p,1)}a.index&&this.buffer(n.ELEMENT_ARRAY_BUFFER,a.index)}for(let c in a.attrs){let l=a.attrs[c];l.dirty&&(this.buffer(n.ARRAY_BUFFER,l),n.bufferSubData(n.ARRAY_BUFFER,0,l.data),l.dirty=!1)}}setUniform(e,t){let{gl:n}=this;switch(e.type){case n.FLOAT:n.uniform1f(e.loc,t);break;case n.FLOAT_VEC2:n.uniform2f(e.loc,t.x,t.y);break;case n.FLOAT_VEC3:n.uniform3f(e.loc,t.x,t.y,t.z);break;case n.FLOAT_VEC4:{let a=this.flat||(this.flat=new Float32Array(64));t.forEach((c,l)=>{a[l*4]=c.x,a[l*4+1]=c.y,a[l*4+2]=c.z,a[l*4+3]=c.w}),n.uniform4fv(e.loc,a,0,t.length*4);break}case n.SAMPLER_2D:n.activeTexture(n.TEXTURE0+e.unit),this.upload(t),n.bindTexture(n.TEXTURE_2D,t.id);break}}inView(e,t){let n=e.model,a=e.geometry.midY,c=e.scale,l=Math.hypot(c.x,c.y)*.5,i=n[12]+n[4]*a,m=n[13]+n[5]*a,x=n[14]+n[6]*a;for(let p of this.planes)if(p[0]*i+p[1]*m+p[2]*x+p[3]<-l)return!1;return!0}render(e,t,n){let{gl:a,draws:c,planes:l}=this,i=++this.frame,m=t.viewProj;for(let g=0;g<6;g++){let w=g>>1,z=g&1?-1:1,P=l[g];for(let G=0;G<4;G++)P[G]=m[G*4+3]+z*m[G*4+w];let V=Math.hypot(P[0],P[1],P[2])||1;for(let G=0;G<4;G++)P[G]/=V}c.length=0;for(let g of e){if(!g.visible||(g.updateModel(),g.cull&&!this.inView(g,t)))continue;let{x:w,y:z,z:P}=g.position;g.depth=-(t.view[2]*w+t.view[6]*z+t.view[10]*P+t.view[14]),g.solid=g.material.blend==="none",c.push(g)}c.sort((g,w)=>w.solid-g.solid||g.order-w.order||(g.solid?0:w.depth-g.depth)||g.id-w.id),this.post.begin(),a.enable(a.DEPTH_TEST),a.disable(a.BLEND),a.depthMask(!0),a.clear(a.COLOR_BUFFER_BIT|a.DEPTH_BUFFER_BIT);let x=null,p="none",k=null;for(let g of c){let w=g.material,z=this.ready(this.program(w));z!==x&&(a.useProgram(z.id),x=z),w.blend!==p&&(p=w.blend,a.enable(a.BLEND),a.depthMask(!1),p==="add"?a.blendFuncSeparate(a.SRC_ALPHA,a.ONE,a.ONE,a.ONE):a.blendFuncSeparate(a.SRC_ALPHA,a.ONE_MINUS_SRC_ALPHA,a.ONE,a.ONE_MINUS_SRC_ALPHA)),w.cutout!==k&&(k=w.cutout,a[k?"enable":"disable"](a.SAMPLE_ALPHA_TO_COVERAGE),a[k?"disable":"enable"](a.CULL_FACE));let P=z.uniforms;P.viewMatrix&&P.viewMatrix.frame!==i&&(a.uniformMatrix4fv(P.viewMatrix.loc,!1,t.view),P.viewMatrix.frame=i),P.projectionMatrix&&P.projectionMatrix.frame!==i&&(a.uniformMatrix4fv(P.projectionMatrix.loc,!1,t.proj),P.projectionMatrix.frame=i),P.modelMatrix&&a.uniformMatrix4fv(P.modelMatrix.loc,!1,g.model),P.modelViewMatrix&&a.uniformMatrix4fv(P.modelViewMatrix.loc,!1,Be(this.modelView,t.view,g.model));for(let G in w.uniforms){let K=P[G],it=w.uniforms[G];!K||K.holder===it&&K.frame===i&&K.type!==a.SAMPLER_2D||(this.setUniform(K,it.value),K.holder=it,K.frame=i)}this.bindGeometry(g,z);let V=g.geometry;V.points?a.drawArrays(a.POINTS,0,V.count):V.instances?a.drawElementsInstanced(a.TRIANGLES,V.count,a.UNSIGNED_SHORT,0,V.instances):a.drawElements(a.TRIANGLES,V.count,a.UNSIGNED_SHORT,0)}a.bindVertexArray(null),this.post.end(n),this.calls=c.length}dispose(){this.gl.getExtension("WEBGL_lose_context")?.loseContext()}};function Me(d){let e=d>>>0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function rn(d){let e=Array.from({length:256},()=>d()*2-1);return t=>{let n=Math.floor(t),a=t-n,c=a*a*(3-2*a),l=e[n&255],i=e[n+1&255];return l+(i-l)*c}}var Tn=Math.PI*2,kn=-Math.PI/2,Oe=class{constructor(e,t,n){this.w=e,this.h=t,this.r=Me(n),this.n=rn(this.r);let a=()=>{let c=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(e,t);c.width=e,c.height=t;let l=c.getContext("2d",{willReadFrequently:!0});return l.fillStyle=l.strokeStyle="#fff",l.lineCap="round",l.lineJoin="round",l};this.m=a(),this.g=a(),this.d=a(),this.wm=a(),this.anchors={}}rand(e,t){return e+(t-e)*this.r()}anchor(e,t,n){this.anchors[e]=[t/this.w,1-n/this.h]}pack(){let{w:e,h:t}=this,n=this.m.getImageData(0,0,e,t).data,a=this.g.getImageData(0,0,e,t).data,c=this.d.getImageData(0,0,e,t).data,l=this.wm.getImageData(0,0,e,t).data,i=new Uint8Array(e*t*4);for(let m=0;m<t;m++){let x=m*e*4,p=(t-1-m)*e*4;for(let k=0;k<e*4;k+=4){let g=k>>2,w=Math.min(g,e-1-g,m,t-1-m)/(Math.min(e,t)*.03),z=w<1?n[x+k+3]*Math.max(0,w):n[x+k+3];i[p+k]=Math.min(l[x+k+3],z),i[p+k+1]=Math.min(a[x+k+3],z),i[p+k+2]=c[x+k+3],i[p+k+3]=z}}return{data:i,w:e,h:t,aspect:e/t,anchors:this.anchors}}};function ln(d,e){d.beginPath(),e.forEach(([t,n],a)=>a?d.lineTo(t,n):d.moveTo(t,n)),d.closePath(),d.fill()}var Te=8;function fo(d,{W:e=1024,H:t=208,name:n="",value:a="",dir:c=1}={}){let l=new Oe(e,t,d),{m:i,g:m,d:x,wm:p}=l,k=l.rand(-.025,.025),g=t/2,w=t*.74,z=26,P=e-120,V=e-22,G=Math.cos(k),K=Math.sin(k),it=([T,j])=>{let mt=T-e/2,Et=j-g,wt=e/2+mt*G-Et*K,X=g+mt*K+Et*G;return[c>0?wt:e-wt,X]},Z=[];for(let T=0;T<=12;T++)Z.push([z+(P-z)*T/12,g-w/2+l.rand(-1.5,1.5)]);Z.push([V,g]);for(let T=12;T>=0;T--)Z.push([z+(P-z)*T/12,g+w/2+l.rand(-1.5,1.5)]);Z.push([z-6,g+l.rand(-8,8)]);let ft=Z.map(it);ln(i,ft),x.globalAlpha=.55,x.lineWidth=1.6;for(let T=0;T<4;T++){let j=g+(T-1.5)*w*.22;x.beginPath(),x.moveTo(...it([z+10,j])),x.lineTo(...it([P-30,j+l.rand(-3,3)])),x.stroke()}x.globalAlpha=1,m.lineWidth=9,m.beginPath(),ft.forEach((T,j)=>j?m.lineTo(...T):m.moveTo(...T)),m.closePath(),m.stroke();let L=P-34,J=t*.34;p.font=`800 ${J}px Syne, sans-serif`;let S=a?p.measureText(a).width:0,ut=t*.34,dt=()=>{p.font=`600 ${ut}px "Inter Tight", system-ui, sans-serif`,"letterSpacing"in p&&(p.letterSpacing=`${(ut*.06).toFixed(1)}px`)};dt();let v=L-S-36-(z+44);for(;p.measureText(n).width>v&&ut>18;)ut-=2,dt();p.save(),p.translate(e/2,g),p.rotate(c>0?k:-k),p.translate(-e/2,-g);let $=c>0?z+44:e-L;return p.textBaseline="middle",p.textAlign="left",p.fillText(n,$,g+ut*.04),a&&("letterSpacing"in p&&(p.letterSpacing="0px"),p.font=`800 ${J}px Syne, sans-serif`,p.textAlign="right",p.fillText(a,c>0?L:e-z-48,g+J*.03)),p.restore(),l.pack()}var Ct=8,Ge=`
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
`,se=`
  uniform vec4 uLights[${Ct}]; // place, and strength: below zero it is the forest's own green light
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
`,re=`
  uniform sampler2D uNoise;
  float soft(vec2 p) { return texture2D(uNoise, p / ${Te.toFixed(1)}).r; }
  float fine(vec2 p) { return texture2D(uNoise, p / ${(Te*16).toFixed(1)}).g; }
`,ke=`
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
    for (int i = 0; i < ${Ct}; i++) {
      if (float(i) >= uLightN) break;
      vec3 d = uLights[i].xyz - p;
      float k = uLights[i].w / (1.0 + dot(d, d) * falloff);
      acc += vec2(max(k, 0.0), max(-k, 0.0));
    }
    return acc;
  }
`,uo=`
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
`,mo=`
  uniform sampler2D map;
  uniform float uRimPx;
  uniform vec3 uBase;
  uniform vec3 uMoon;
  ${se}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vP1;
  varying vec4 vP2;
  ${re}
  ${ke}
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
    for (int i = 0; i < ${Ct}; i++) {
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
`,po=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); } // at the far limit, behind everything
`,go=`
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
  ${se}
  varying vec2 vUv;
  ${Ge}
  ${re}
  ${ke}
  float cloudy(vec2 p) { return textureLod(uNoise, p / ${Te.toFixed(1)}, 0.0).r; }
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
`,vo=`
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`,xo=`
  uniform vec3 uGround;
  uniform vec3 uPath;
  uniform vec3 uMoon;
  ${se}
  varying vec3 vWorld;
  varying float vDepth;
  float pathX(float z) { return 2.2 * sin(z * 0.045) + 1.2 * sin(z * 0.11 + 1.3); }
  ${re}
  ${ke}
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
`,Xe=`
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
`,wo=`
  uniform float uOpacity;
  uniform float uFace;      // 1 face-on; fades as the walker sees the bank edge-on
  uniform float uSeed;
  ${se}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${re}
  ${ke}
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
`,yo=`
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uCamZ;
  uniform float uScale;
  uniform float uNight;
  varying float vA;
  ${Ge}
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
`,bo=`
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
`,Mo=`
  uniform float uSeed;
  uniform float uShaft;
  uniform float uFace;
  uniform vec3 uSun;
  ${se}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${re}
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
`,To=`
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
`,ko=`
  uniform vec3 uGlow;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(mix(uGlow, vec3(0.75, 1.0, 0.85), 0.35), smoothstep(0.5, 0.15, d) * vA);
  }
`,Ee=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,Eo=`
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
`,Ao=Ee,zo=`
  uniform float uTime;
  uniform vec3 uWarm;
  uniform vec3 uEmber;
  uniform float uFire;      // 0 unlit, 1 burning in full; also fades with the fog
  varying vec2 vUv;
  ${Ge}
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
`,Po=`
  varying vec2 vUv;
  varying float vY;
  void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vY = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }
`,So=`
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vY;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float g = exp(-d * d * 4.0) * 0.4 + exp(-d * 11.0) * 0.3;
    gl_FragColor = vec4(uColor, g * uIntensity * smoothstep(1.0, 0.6, d) * smoothstep(0.0, 1.1, vY));
  }
`,Ro=Ee,Fo=`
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
`;var le=d=>2.2*Math.sin(d*.045)+1.2*Math.sin(d*.11+1.3),Ae=d=>new U((d>>16&255)/255,(d>>8&255)/255,(d&255)/255),D=(d,e,t)=>new U(d,e,t),Y={warm:Ae(16691602),ember:Ae(12080431),glow:Ae(111468)},ot=[{id:"arrival",cam:9,look:0,night:0},{id:"lookout",cam:-15,look:3.4,night:.16},{id:"grove",cam:-41,look:2.2,lookPortrait:3.6,night:.36},{id:"sapling",cam:-69,look:1.3,night:.56},{id:"workshop",cam:-92,look:-2.4,night:.74},{id:"trails",cam:-117,look:1.8,night:.9},{id:"campfire",cam:-141,look:.4,night:1}],Lo=d=>{if(d>=ot[0].cam)return 0;for(let e=0;e<ot.length-1;e++){let t=ot[e],n=ot[e+1];if(d>=n.cam)return t.night+(n.night-t.night)*((t.cam-d)/(t.cam-n.cam))}return 1},ie=[{n:0,top:5076372,mid:14464160,horizon:16758908,halo:16759668,fog:7174778,fogLow:9538166,scatter:D(.46,.25,.08),density:.018,base:1124122,sky:D(.026,.055,.054),moon:16761722,lx:.95,ly:.32,ground:1779479,path:6309426,ridge0:13346444,ridge1:10849916,ridge2:8552304,exposure:1,contrast:.32,saturation:1,glow:.55,rays:.5,lift:D(0,.014,.018),gain:D(1.03,.99,.96)},{n:.16,top:3890812,mid:14064258,horizon:16753254,halo:16754275,fog:6056560,fogLow:8221544,scatter:D(.46,.21,.07),density:.021,base:992029,sky:D(.024,.048,.056),moon:16757364,lx:.95,ly:.35,ground:1516313,path:5389617,ridge0:12091244,ridge1:8745323,ridge2:6317412,exposure:1.02,contrast:.32,saturation:1,glow:.6,rays:.5,lift:D(0,.014,.022),gain:D(1.04,.99,.95)},{n:.36,top:3229023,mid:12421756,horizon:16754808,halo:16752496,fog:4542300,fogLow:6971232,scatter:D(.36,.17,.08),density:.026,base:859164,sky:D(.022,.04,.054),moon:16756876,lx:.95,ly:.4,ground:1187098,path:3945262,ridge0:7298923,ridge1:5198431,ridge2:3951191,exposure:1.05,contrast:.32,saturation:.96,glow:.95,rays:.3,lift:D(0,.012,.022),gain:D(1.04,.99,.96)},{n:.56,top:1190470,mid:3495290,horizon:9210520,halo:12089962,fog:2178642,fogLow:3364460,scatter:D(.12,.09,.09),density:.029,base:464155,sky:D(.014,.034,.054),moon:9682134,lx:.8,ly:.6,ground:529176,path:2239539,ridge0:3427430,ridge1:2572630,ridge2:1980231,exposure:1.08,contrast:.32,saturation:.94,glow:1.6,rays:0,lift:D(0,.01,.022),gain:D(1,1,1.02)},{n:.74,top:464170,mid:1323596,horizon:3103340,halo:10256248,fog:1060414,fogLow:1721940,scatter:D(.09,.12,.13),density:.03,base:331540,sky:D(.01,.028,.042),moon:10471122,lx:.76,ly:.66,ground:331539,path:1581864,ridge0:1785422,ridge1:1455170,ridge2:1059382,exposure:1.1,contrast:.32,saturation:.95,glow:1.9,rays:.4,lift:D(0,.012,.02),gain:D(1.03,1,.98)},{n:.9,top:200215,mid:930618,horizon:2118485,halo:9402984,fog:797488,fogLow:1392703,scatter:D(.045,.075,.07),density:.031,base:265486,sky:D(.008,.028,.032),moon:10144706,lx:.73,ly:.69,ground:265227,path:1383966,ridge0:1523520,ridge1:1193013,ridge2:862507,exposure:1.1,contrast:.32,saturation:.95,glow:1.9,rays:.35,lift:D(0,.014,.016),gain:D(1.04,1,.96)},{n:1,top:67339,mid:466464,horizon:1524286,halo:8810586,fog:598304,fogLow:1061937,scatter:D(.03,.08,.065),density:.033,base:199690,sky:D(.005,.022,.021),moon:8830894,lx:.72,ly:.7,ground:198920,path:1251863,ridge0:1126959,ridge1:928296,ridge2:663583,exposure:1.1,contrast:.34,saturation:1,glow:1.9,rays:0,lift:D(0,.012,.012),gain:D(1.05,1,.94)}].map(d=>Object.fromEntries(Object.entries(d).map(([e,t])=>[e,typeof t=="number"&&t>2?Ae(t):t]))),_=Object.fromEntries(Object.entries(ie[0]).map(([d,e])=>[d,e.clone?e.clone():e])),Co=[{id:"onboarding",name:"Host Onboarding",value:"$3.4M",impact:3.4,url:"/case-studies/host-onboarding.html",dx:6.2,z:-60},{id:"dashboard",name:"Host Dashboard",value:"$1.5M",impact:1.5,url:"/case-studies/host-dashboard.html",dx:9.4,z:-54.5},{id:"lifecycle",name:"Lifecycle Email",value:"$1.2M",impact:1.2,url:"/case-studies/lifecycle-campaigns.html",dx:13,z:-63},{id:"payinfull",name:"Pay-in-Full",value:"$4M",impact:4,url:"/case-studies/pay-in-full.html",dx:7.4,z:-69},{id:"claims",name:"Inspection & Claims",value:"$500K",impact:.5,url:null,dx:16,z:-58}],_o=[...Co.filter(d=>d.url).sort((d,e)=>e.impact-d.impact).map(d=>({id:d.id,name:d.name,value:d.value,url:d.url,tree:d.id})),{id:"all",name:{de:"Alle Projekte",fr:"Tous les projets"}[document.documentElement.lang]||"All the work",value:"",url:"/work.html",tree:null}],Qt={dx:2.6,z:-47.5},ze=typeof MessageChannel<"u"?new MessageChannel:null,Ve=[];ze&&(ze.port1.onmessage=()=>Ve.shift()?.());var Uo=performance.now(),hn=()=>performance.now()-Uo<30?Promise.resolve():new Promise(d=>{Ve.push(()=>{Uo=performance.now(),d()}),ze?ze.port2.postMessage(0):setTimeout(()=>Ve.shift()?.(),0)}),je=new URL("./forest-paint.js",import.meta.url);je.search=new URL(import.meta.url).search;function fn(d,e){if(!d.length||typeof Worker>"u"||typeof OffscreenCanvas>"u")return Promise.reject();let t=Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1));return new Promise((n,a)=>{let c=new Array(d.length),l=[],i=0,m=d.length,x=!1,p=()=>{x||(x=!0,l.forEach(g=>g.terminate()),a())},k=g=>{if(i<d.length){let w=i++;g.postMessage({i:w,job:d[w]})}};for(let g=0;g<t;g++){let w;try{w=new Worker(je)}catch{return p()}l.push(w),w.onerror=p,w.onmessage=({data:z})=>{if(z.error)return p();c[z.i]=z.pk,e(),--m===0?(l.forEach(P=>P.terminate()),n(c)):k(w)},k(w)}})}var un=()=>new Promise((d,e)=>{let t=document.createElement("script");t.src=je,t.onload=()=>d(window.forestPainters),t.onerror=e,document.head.append(t)});async function Do({quality:d=1,onProgress:e=()=>{},note:t=()=>{}}={}){let n=[],a=o=>(n.push(o),o),c=Me(2026),l=(o,s)=>o+(s-o)*c(),i=o=>Math.round(o*d),m={uTime:{value:0},uLights:{value:Array.from({length:Ct},()=>new we)},uLightN:{value:0},uNoise:{value:null},uWarm:{value:Y.warm},uGlow:{value:Y.glow},uFog:{value:_.fog},uFogLow:{value:_.fogLow},uFogDensity:{value:.031},uScatter:{value:_.scatter},uSky:{value:_.sky},uCam:{value:new U},uSunDir:{value:new U(0,0,-1)},uFacing:{value:new U(0,0,1)},uNight:{value:0},uLightDir:{value:new U(.72,.7,0)},uBill:{value:0},uBillRight:{value:new U(1,0,0)}},x={noise:["paintNoise",137,{W:512}],gnarledA:["paintGnarled",11,{W:i(1024),H:i(1536),glow:.55}],gnarledB:["paintGnarled",29,{W:i(1024),H:i(1536),glow:.3}],gnarledEyes:["paintGnarled",29,{W:i(1024),H:i(1536),glow:.3,hollowEyes:!0}],gnarledC:["paintGnarled",47,{W:i(1024),H:i(1536),glow:.8,crown:.8}],groveA:["paintGnarled",83,{W:i(1024),H:i(1536),glow:1,roots:1.4,crown:.9}],groveB:["paintGnarled",97,{W:i(1024),H:i(1536),glow:1,roots:1.3,crown:1}],cedarA:["paintCedar",5,{W:i(640),H:i(1536)}],cedarB:["paintCedar",17,{W:i(640),H:i(1536)}],cedarC:["paintCedar",23,{W:i(512),H:i(1280)}],deadA:["paintDead",31,{W:i(768),H:i(1280)}],deadB:["paintDead",61,{W:i(640),H:i(1152)}],fernA:["paintFern",3,{W:i(512),H:i(384)}],fernB:["paintFern",9,{W:i(512),H:i(384),glow:1}],grassA:["paintGrass",7,{W:i(1024),H:i(256)}],grassB:["paintGrass",13,{W:i(1024),H:i(256),spores:.06}],rocksA:["paintRocks",21,{W:i(768),H:i(384)}],rocksB:["paintRocks",37,{W:i(768),H:i(384),moss:.8}],signpost:["paintSignpost",41,{W:i(640),H:i(1024)}],cabin:["paintCabin",43,{W:i(1024),H:i(896)}],lookout:["paintLookout",53,{W:i(1280),H:i(896)}],sapling:["paintSapling",59,{W:i(512),H:i(768)}],figure:["paintFigure",67,{W:i(448),H:i(1536)}],hand:["paintHand",71,{W:i(640),H:i(384)}],post:["paintLanternPost",73,{W:i(320),H:i(896)}],waypost:["paintWaypost",79,{W:i(512),H:i(1024)}],campfire:["paintCampfire",89,{W:i(640),H:i(256)}],hollow:["paintHollow",113,{W:i(1024),H:i(640)}],saucer:["paintSaucer",127,{W:i(512),H:i(320)}]};await Promise.race([Promise.all([document.fonts?.load('600 64px "Inter Tight"'),document.fonts?.load("800 64px Syne")]),new Promise(o=>setTimeout(o,2500))]).catch(()=>{}),_o.forEach((o,s)=>{x["board"+s]=()=>fo(101+s*7,{W:i(1152),H:i(208),name:o.name.toUpperCase(),value:o.value,dir:1})});let p={},k=Object.keys(x),g=performance.now(),w=0,z=()=>e(Math.min(1,++w/k.length)),P=null,V=async o=>{let s=x[o];p[o]=typeof s=="function"?s():(P||(P=await un()))[s[0]](...s.slice(1)),z(),await hn()},G=k.filter(o=>Array.isArray(x[o])),K=await fn(G.map(o=>x[o]),()=>z()).catch(()=>null);K&&G.forEach((o,s)=>{p[o]=K[s]});for(let o of k)p[o]||await V(o);console.info(`[forest] painted ${k.length} textures in ${Math.round(performance.now()-g)}ms${K?" (workers)":""}`);let it=m.uNoise.value={w:p.noise.w,h:p.noise.h,data:p.noise.data,repeat:!0},Z={},ft=(o,s=5)=>{if(Z[o])return Z[o];let h=p[o];return Z[o]={key:o,pk:h,tex:{w:h.w,h:h.h,data:h.data},rimPx:s,items:[]},h.data=null,Z[o]},L=(o,s,h,u,M,E={})=>{let vt=ft(o,E.rimPx),kt={x:s,y:h,z:u,h:M,w:M*vt.pk.aspect,shade:E.shade??l(.78,1.22),seed:E.seed??c(),sway:E.sway??1,emit:E.emit??0,opacity:E.opacity??1,flip:E.flip??(c()<.5?-1:1),glow:E.glow??1,rim:E.rim??1,g:vt,index:vt.items.length};return vt.items.push(kt),kt},J=(o,s)=>{let[h,u]=o.g.pk.anchors[s];return new U(o.x+(h-.5)*o.w*o.flip,o.y+u*o.h,o.z+.02)},S=(o,s)=>le(s)+o,ut=[{x:S(0,4),z:4,r:12},{x:S(6.5,-25),z:-25,r:6},{x:S(8,-60),z:-60,r:9.5},{x:S(2.6,-79),z:-79,r:4.5},{x:S(-7.5,-104),z:-104,r:7.5},{x:S(3.3,-126),z:-126,r:3.4},{x:S(16,-160),z:-160,r:19},{x:S(.5,-150),z:-150,r:6.5}],dt=(o,s,h=0)=>ut.every(u=>Math.hypot(o-u.x,s-u.z)>u.r+h),v=o=>{let s=c()*o.reduce((h,u)=>h+u[1],0);for(let[h,u]of o)if((s-=u)<=0)return h;return o[0][0]},$={gnarledA:[15,24],gnarledB:[14,22],gnarledC:[13,20],cedarA:[22,34],cedarB:[20,30],cedarC:[16,26],deadA:[9,15],deadB:[8,13]},T=o=>o.startsWith("gnarled")?5:o.startsWith("dead")?4:6,j=o=>o==="gnarledC"?1.2:1,mt=-72,Et=(o,s)=>o==="gnarledB"&&s<mt?"gnarledEyes":o;for(let o=24;o>-200;o-=l(3.4,5.6))for(let s of[-1,1]){let h=o>-45?.25:1,u=v([["gnarledA",3],["gnarledB",2],["gnarledC",2],["cedarC",1],["deadA",1.4*h],["deadB",1.2*h]]),M=l(T(u),T(u)+4.5),E=o+l(-1.2,1.2),vt=S(s*M,E);dt(vt,E,1)&&L(Et(u,E),vt,0,E,l(...$[u]),{glow:j(u)})}for(let o=24;o>-215;o-=l(2.6,4.4))for(let s of[-1,1]){let h=v([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1.5],["gnarledB",1],["deadA",.6]]),u=o+l(-1,1),M=S(s*l(9.5,22),u);dt(M,u,2)&&L(Et(h,u),M,0,u,l(...$[h])*.68,{rim:.8})}for(let o=14;o>-235;o-=l(2,3.4))for(let s of[-1,1]){let h=v([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1]]),u=o+l(-1,1),M=S(s*l(22,46),u);dt(M,u,3)&&L(h,M,0,u,l(...$[h])*.55,{rim:.6,sway:.5})}for(let o=0;o<26;o++){let s=l(-162,-182),h=v([["cedarA",2],["gnarledA",2],["gnarledB",1],["cedarB",2]]);L(h,S(l(-14,14),s),0,s,l(...$[h]))}for(let o=22;o>-172;o-=l(1.1,2.4))for(let s of[-1,1]){if(c()<.25)continue;let h=l(2.3,6.5),u=o+l(-.5,.5),M=S(s*h,u);dt(M,u,.5)&&(h<4.5&&ot.some(E=>u<E.cam&&u>E.cam-7)||L(c()<.3?"fernB":"fernA",M,0,u,l(.8,1.3)+h*.14,{glow:1,rim:.9}))}for(let o=22;o>-172;o-=l(2.2,3.6))for(let s of[-1,1]){let h=l(.8,1.5),u=o+l(-.4,.4),M=h*4;L(c()<.3?"grassB":"grassA",S(s*(l(1.25,1.9)+M/2),u),0,u,h,{glow:1.2,rim:.45})}for(let o=18;o>-165;o-=l(5,11)){let s=c()<.5?-1:1,h=o,u=S(s*l(2.6,10),h);dt(u,h,-1)&&L(c()<.5?"rocksA":"rocksB",u,0,h,l(.9,2.4),{glow:1})}let wt=[],X=(o,s,h={})=>{let u={pos:o,base:s,lit:h.lit??0,target:h.lit??0,seed:c()*100,ignite:h.ignite??null,flick:h.flick??1,item:h.item,halo:null};return wt.push(u),u},At=ae(),Xt=ae(.5),yt=[],R=(o,s,h,u)=>{let M=a(new rt(At,new st({uniforms:{uColor:{value:h},uIntensity:{value:0}},vert:Po,frag:So,blend:"add"}),5));M.position.copy(o),M.scale.set(s,s,1),yt.push(M);let E={mesh:M,light:u,size:s};return u&&(u.halo=E),E},lt=1;for(let o=-1;o>-150;o-=7.6){if(Math.abs(o-Qt.z)<3.5||Math.abs(o+79)<3.5||o<-140){lt=-lt;continue}let s=Math.abs(o+126)<3.5?-127.6:o,h=2.3*lt,u=L("post",S(h,s),0,s,2.9,{flip:-lt,sway:.15,glow:0,shade:1,rim:.4}),M=J(u,"lantern"),E=X(M,1,{ignite:s,item:u});R(M,2.6,Y.warm,E),lt=-lt}L("lookout",S(8.5,-24),0,-24,3.1,{flip:-1,sway:0,glow:1});let It={};Co.forEach((o,s)=>{let h=7+o.impact*5.2,u=S(o.dx,o.z),M=L(s%2?"groveB":"groveA",u,0,o.z,h,{glow:2.2,shade:.9,flip:s%2?-1:1}),E=X(new U(u,.5,o.z+.6),-.9,{lit:.55});R(new U(u,.5,o.z+.4),3.5+o.impact*1.2,Y.glow,E),It[o.id]={tree:M,root:E}});let Nt=S(Qt.dx,Qt.z),ce=L("waypost",Nt,0,Qt.z,4.1,{flip:1,sway:0,shade:1.05,glow:1,rim:.8}),he=J(ce,"lantern"),zt=X(he.clone().add(new U(0,0,.35)),1.35,{ignite:Qt.z+4,item:ce});R(he,2.4,Y.warm,zt);let Bt=.44,Re=.09,f=3.12-Bt,b=_o.map((o,s)=>{let h="board"+s,u=Bt*p[h].aspect,M=L(h,Nt+u*.41,f-s*(Bt+Re),Qt.z+.04+s*.002,Bt,{flip:1,sway:0,shade:1.15,emit:0,glow:0,rim:.7});return{...o,item:M,w:u,lit:0,hover:0,start:null,rect:null,link:o.tree?It[o.tree]:null}}),A=null,C=L("sapling",S(2.7,-79),0,-79,3.3,{glow:1.6,shade:.9,flip:1}),Q=X(new U(C.x,1.6,C.z+.3),-2.2,{lit:1});Q.boost=1.35,R(new U(C.x,1.5,C.z+.1),6,Y.glow,Q);let nt=L("cabin",S(-7.6,-104),0,-104,7,{flip:1,sway:0,shade:1,emit:1}),H=J(nt,"window");R(H,4.5,Y.warm,X(H.clone().add(new U(0,0,1.2)),1.7,{ignite:-101,item:nt}));let Pt=J(nt,"lantern");R(Pt,1.6,Y.warm,X(Pt.clone().add(new U(0,0,.5)),.7,{ignite:-101}));let Ot=-94.5,St=S(-5.2,Ot),Vt=L("gnarledEyes",St,0,Ot,15,{flip:1,glow:.8}),fe=J(Vt,"t20"),ue=fe.x+Vt.g.pk.anchors.w20[0]*Vt.w*.5,Rt=L("hand",ue+.85,fe.y-.62,Ot-.06,1.25,{flip:-1,sway:0,shade:.8,rim:1.2}),pt={item:Rt,baseX:Rt.x,t:0,gone:!1};L("signpost",S(3.3,-126),0,-126,3.6,{flip:1,sway:0,shade:1.1});let Tt=S(.6,-150);L("campfire",Tt,0,-150,.85,{flip:1,sway:0,shade:1,emit:1}),L("rocksA",Tt-2.6,0,-149.2,.9,{flip:1}),L("rocksB",Tt+2.8,0,-150.6,1,{flip:-1});let bt=X(new U(Tt,.9,-149.6),4.6,{ignite:-120,flick:2.2});R(new U(Tt,.8,-149.9),6.5,Y.warm,bt);let gt=a(new rt(Xt,new st({uniforms:{uTime:m.uTime,uWarm:{value:Y.warm},uEmber:{value:Y.ember},uFire:{value:0}},vert:Ao,frag:zo,blend:"add"}),6));gt.position.set(Tt,.18,-149.95),gt.scale.set(1.3,1.7,1),yt.push(gt);let Ft=-116,jt=L("figure",S(10.5,Ft),0,Ft,7.2,{flip:1,sway:.2,shade:.7,opacity:0,glow:1.6,rim:.7}),ct={item:jt,op:0,gone:!1},xt=Me(4242),at=(o,s)=>o+(s-o)*xt(),qe=(o={})=>({shade:at(.8,1.15),seed:xt(),flip:xt()<.5?-1:1,...o}),Ht={dx:10.5,z:-88},de=L("hollow",S(Ht.dx,Ht.z),0,Ht.z,3.4,{flip:1,sway:0,shade:.85,seed:.37,glow:.9,rim:.9}),qt=J(de,"mouth"),Go=J(de,"mouthTop"),Xo=R(qt.clone().add(new U(0,-.2,.35)),3.4,Y.glow,null);for(let o of Object.values(Z))if(o.key!=="hollow")for(let s of o.items)s.z>Ht.z-1.2&&s.z<Ht.z+7&&Math.abs(s.x-de.x)<3.2+s.w*.2&&(s.opacity=0);for(let o=0;o<70;o++){let s=at(25,58),h=at(-34,34),u=["cedarA","cedarB","gnarledA","gnarledC","cedarC","deadA"][Math.floor(xt()*6)];L(u,S(h,s),0,s,at(...$[u])*(Math.abs(h)>14?.7:1),qe({rim:.8}))}for(let o=26;o<40;o+=at(1.4,2.6))for(let s of[-1,1]){let h=o+at(-.5,.5),u=at(2.3,7);L(xt()<.3?"fernB":"fernA",S(s*u,h),0,h,at(.8,1.3)+u*.14,qe({glow:1,rim:.9}))}let Lt={dx:-3.6,z:19.5,y:2.7},B=L("saucer",S(Lt.dx,Lt.z),Lt.y,Lt.z,.95,{flip:1,sway:0,shade:1,seed:.81,emit:0,glow:1.6,rim:1,opacity:0}),$t={item:B,baseX:B.x,hover:0,rise:0,gone:!1},$e=R(new U(B.x,Lt.y+.3,Lt.z+.2),2.2,Y.glow,null),me=a(new rt(ae(-.5),new st({uniforms:{uTime:m.uTime,uIntensity:{value:0},uGlow:{value:Y.glow}},vert:Ro,frag:Fo,blend:"add"}),6));yt.push(me);let Ye=[];for(let o of Object.values(Z)){let s=o.key,h=/^(gnarled|grove)/.test(s)?.11:/^cedar/.test(s)?.1:/^dead/.test(s)?.07:s==="cabin"?.36:s==="lookout"?.3:/^rocks/.test(s)?.28:s==="campfire"?.5:/^(waypost|signpost|post)$/.test(s)?.12:0;if(h)for(let u of o.items)u.opacity===0||/^rocks/.test(s)&&u.h<1.2||Ye.push({x:u.x,z:u.z,r:Math.max(.3,u.w*h)})}let Vo=ae(.5,6),Ke=o=>{let s=o.g.matrix.data,h=o.index*16;s[h]=o.w*o.flip,s[h+5]=o.h,s[h+10]=1,s[h+12]=o.x,s[h+13]=o.y,s[h+14]=o.z,s[h+15]=1};for(let o of Object.values(Z)){let s=o.items.length;o.matrix={data:new Float32Array(s*16),size:16,step:1,live:!0},o.a1={data:new Float32Array(s*4),size:4,step:1,live:!0},o.a2={data:new Float32Array(s*4),size:4,step:1,live:!0},o.items.forEach((u,M)=>{Ke(u),o.a1.data.set([u.shade,u.seed,u.sway,u.emit],M*4),o.a2.data.set([u.opacity,u.flip,u.glow,u.rim],M*4)});let h=a(new rt(Vo.extend({instanceMatrix:o.matrix,aP1:o.a1,aP2:o.a2},s),new st({uniforms:{...m,map:{value:o.tex},uRimPx:{value:o.rimPx},uBase:{value:_.base},uMoon:{value:_.moon}},vert:uo,frag:mo,cutout:!0})));h.cull=!1}let Ze=(o,s,h)=>{o.data[s]!==Math.fround(h)&&(o.data[s]=h,o.dirty=!0)},Fe=(o,s,h)=>Ze(o.g.a1,o.index*4+s,h),Yt=(o,s,h)=>Ze(o.g.a2,o.index*4+s,h),Je=o=>{Ke(o),o.g.matrix.dirty=!0},Qe=a(new rt(At,new st({uniforms:{...m,uCamRight:{value:new U(1,0,0)},uCamUp:{value:new U(0,1,0)},uCamFwd:{value:new U(0,0,-1)},uTanHalf:{value:new U(1,1,0)},uMoon:{value:_.moon},uSunH:{value:.12},uSunA:{value:1},uDusk:{value:1},uMoonA:{value:0},uSun:{value:_.moon},uTop:{value:_.top},uMid:{value:_.mid},uHorizon:{value:_.horizon},uHalo:{value:_.halo},uRidge0:{value:_.ridge0},uRidge1:{value:_.ridge1},uRidge2:{value:_.ridge2}},vert:po,frag:go}),10));Qe.cull=!1;let jo=a(new rt(new Jt({position:{data:new Float32Array([-130,0,-240,-130,0,60,130,0,-240,130,0,60]),size:3}},{index:{data:new Uint16Array([0,1,2,1,3,2])},count:6}),new st({uniforms:{...m,uGround:{value:_.ground},uPath:{value:_.path},uMoon:{value:_.moon}},vert:vo,frag:xo}),5));jo.cull=!1;let te=[],We={...m,uSun:{value:_.moon},uShaft:{value:1}};for(let o=14;o>-62;o-=l(5,8)){let s=a(new rt(Xt,new st({uniforms:{...We,uSeed:{value:c()},uFace:{value:1}},vert:Xe,frag:Mo,blend:"add"}),3));te.push(s),s.position.set(S(l(-7,7),o),-.5,o),s.scale.set(l(9,15),l(13,18),1)}for(let o=16;o>-200;o-=l(7,12)){let s=c()<.25,h=a(new rt(Xt,new st({uniforms:{...m,uOpacity:{value:s?l(.12,.2):l(.3,.55)},uSeed:{value:c()},uFace:{value:1}},vert:Xe,frag:wo,blend:"normal"}),2));h.position.set(S(l(-5,5),o),s?-.5:-.2,o),h.scale.set(l(28,46),s?l(9,14):l(2.4,4.5),1),te.push(h)}let Le=d<1?150:240,He=new Float32Array(Le*3),to=new Float32Array(Le*4);for(let o=0;o<Le;o++)He.set([l(-11,11),l(.3,4.8),l(0,46)],o*3),to.set([c(),c(),c(),c()],o*4);let _e=new st({uniforms:{uTime:m.uTime,uCamZ:{value:0},uScale:{value:800},uGlow:{value:Y.glow},uNight:m.uNight},vert:yo,frag:bo,blend:"add"}),eo=(o,s)=>new Jt({position:{data:o,size:3},aSeed:{data:s,size:4}},{points:!0,count:o.length/3});a(new rt(eo(He,to),_e,8)).cull=!1;let Ue=170,oo=new Float32Array(Ue*2*3),no=new Float32Array(Ue*2*4);for(let o=0;o<Ue;o++){let s=l(-182,-222),h=S(l(-2,44),s),u=l(1.2,11),M=[c()*.95,c(),c(),c()];oo.set([h-.11,u,s,h+.11,u,s],o*6),no.set([...M,...M],o*8)}let Ce=new st({uniforms:{uTime:m.uTime,uReveal:{value:0},uScale:{value:800},uGlow:{value:Y.glow}},vert:To,frag:ko,blend:"add"}),ao=a(new rt(eo(oo,no),Ce,7));ao.cull=!1;let so=[];for(let o of[-86,-98,-112,-122,-134,-146]){let s=c()<.5?-1:1,h=a(new rt(At,new st({uniforms:{uOpen:{value:0},uAlpha:{value:0},uGlow:{value:Y.glow}},vert:Ee,frag:Eo,blend:"add"}),9)),u=l(.42,.62);h.position.set(S(s*l(5,11),o),l(.45,2.3),o),h.scale.set(u,u/3,1),yt.push(h),so.push({mesh:h,open:0,alpha:0,next:l(1,5),blink:0,gone:!1,shy:0})}let W=new U,ro=m.uLights.value,Kt=[],pe=0,qo=o=>{let s=0;for(;s<ie.length-2&&o>ie[s+1].n;)s++;let h=ie[s],u=ie[s+1],M=Math.min(1,Math.max(0,(o-h.n)/(u.n-h.n)));for(let E in _)_[E].lerpVectors?_[E].lerpVectors(h[E],u[E],M):_[E]=h[E]+(u[E]-h[E])*M;m.uFogDensity.value=_.density,m.uLightDir.value.set(_.lx,_.ly,0)},tt=(o,s,h)=>{let u=Math.min(1,Math.max(0,(h-o)/(s-o)));return u*u*(3-2*u)},et=0,ee={x:.5,y:.5},Zt={lift:_.lift,gain:_.gain,rayTint:_.halo,sun:ee,exposure:1,contrast:0,saturation:1,glow:1,rays:0,edge:.6},ht=0,De=!1,io=new Set,$o=o=>{io.has(o)||(io.add(o),t(o))},oe=m.uBillRight.value,lo=(o,s)=>[o.x+s*(1-ht)+oe.x*s*ht,o.z+oe.z*s*ht],ge=(o,s)=>(W.copy(o).project(s),{x:(W.x*.5+.5)*innerWidth,y:(-W.y*.5+.5)*innerHeight,z:W.z,on:W.z<1&&Math.abs(W.x)<1&&Math.abs(W.y)<1}),Gt=[{kind:"hollow",url:"/fun.html",hover:0,hit:null},{kind:"ufo",url:"/fun2.html",hover:0,hit:null}],_t=null;function Yo(o,s,h,u){m.uTime.value=o;let M=h.position.z;et=Lo(M),m.uNight.value=et,qo(et);let E=Qe.material.uniforms;E.uSunH.value=.13-.2*tt(0,.42,et),E.uSunA.value=1-tt(.36,.5,et),E.uDusk.value=1-tt(.42,.72,et),E.uMoonA.value=tt(.48,.75,et),We.uShaft.value=1-tt(.12,.34,et),_e.uniforms.uCamZ.value=M;{let r=tt(.48,.7,et),y=Math.max(.01,E.uSunH.value-.008),F=.42-.27*r,N=y+(.26-y)*r,O=m.uSunDir.value.set(Math.sin(F)*Math.cos(N),Math.sin(N),-Math.cos(F)*Math.cos(N));m.uCam.value.copy(h.position);let q=h.viewProj,Mt=q[3]*O.x+q[7]*O.y+q[11]*O.z;Mt>.05&&(ee.x=(q[0]*O.x+q[4]*O.y+q[8]*O.z)/Mt*.5+.5,ee.y=(q[1]*O.x+q[5]*O.y+q[9]*O.z)/Mt*.5+.5);let Zo=Math.max(Math.abs(ee.x-.5),Math.abs(ee.y-.5));Zt.rays=_.rays*(Mt>.05?1-tt(.5,.9,Zo):0)*(et<.5?1-tt(.3,.45,et):tt(.68,.76,et))}Zt.exposure=_.exposure,Zt.contrast=_.contrast,Zt.saturation=_.saturation,Zt.glow=_.glow;for(let r of wt)if(r.ignite!==null&&r.target===0&&M-r.ignite<24&&et>.26&&(r.target=1,r.delay=M-r.ignite>0?l(0,.5):0),r.target>r.lit){if((r.delay-=s)>0)continue;r.lit=Math.min(1,r.lit+s*(.9+c()*2)*(c()<.3?.2:1))}let vt=tt(.2,.55,et);for(let r of wt){let y=.86+.08*Math.sin(o*7.3+r.seed)+.06*Math.sin(o*13.1+r.seed*2)*r.flick;if(r.now=r.base*r.lit*y*(r.boost??1)*(r.base<0?vt:1),r.item&&Fe(r.item,3,r.lit*y*(r.boost??1)),r.halo){let F=Math.max(.5,-(r.halo.mesh.position.z-M)),N=Math.exp(-Math.pow(F*_.density,2));r.halo.mesh.material.uniforms.uIntensity.value=r.lit*y*N*(r.boost??1)*(.25+.75*tt(1,9,F))}}{let r=Math.max(0,M-gt.position.z);gt.material.uniforms.uFire.value=bt.lit*Math.exp(-Math.pow(r*_.density*.8,2))}Kt.length=0,W.set(h.position.x-h.world[8]*7,h.position.y,h.position.z-h.world[10]*7);for(let r of wt)r.far=r.pos.distanceToSquared(W),(r.pos.x-h.position.x)*h.world[8]+(r.pos.z-h.position.z)*h.world[10]>4&&(r.far+=500),Math.abs(r.now)>.01&&r.far<1300&&Kt.push(r);Kt.sort((r,y)=>r.far-y.far);let kt=Math.min(1300,Kt[Ct]?.far??1300);for(let r=0;r<Ct;r++){let y=Kt[r];y?ro[r].set(y.pos.x,y.pos.y,y.pos.z,y.now*tt(0,.25,1-y.far/kt)):ro[r].set(0,-100,0,0)}m.uLightN.value=Math.min(Kt.length,Ct);let I=h.world,co=Math.tan(h.fov*Math.PI/360);if(E.uCamRight.value.set(I[0],I[1],I[2]),E.uCamUp.value.set(I[4],I[5],I[6]),E.uCamFwd.value.set(-I[8],-I[9],-I[10]),E.uTanHalf.value.set(co*h.aspect,co,0),m.uBill.value=ht,ht>0){oe.set(I[0],0,I[2]).normalize(),m.uFacing.value.set(-oe.z*ht,0,1-ht+oe.x*ht).normalize();for(let N of yt)N.facing=h;let r=I[10]/(Math.hypot(I[8],I[10])||1),y=1+(tt(.25,.8,Math.abs(r))-1)*ht,F=1+(tt(.25,.8,r)-1)*ht;for(let N of te)N.material.uniforms.uFace.value=N.material.uniforms.uShaft?F:y;De=!0}else if(De){for(let r of yt)r.facing=null;m.uFacing.value.set(0,0,1);for(let r of te)r.material.uniforms.uFace.value=1;De=!1}for(let r of te){let y=r.position,F=-((y.x-I[12])*I[8]+(y.y-I[13])*I[9]+(y.z-I[14])*I[10]),N=(Math.abs(I[8])*r.scale.x+Math.abs(I[9])*r.scale.y*2)/2,O=r.material.uniforms.uShaft;r.visible=F+N>1.2&&F-N<80&&(!O||O.value>.01)}for(let r of so){let y=M-r.mesh.position.z;if(r.gone)r.alpha=Math.max(0,r.alpha-s*3);else{y<7.5&&y>-2&&(r.gone=!0);let O=y>7.5&&y<46&&M<mt?1:0;r.alpha+=(O-r.alpha)*Math.min(1,s*.8),u&&r.screen&&Math.hypot(u.x-r.screen.x,u.y-r.screen.y)<70&&(r.shy=2.5),r.shy=Math.max(0,r.shy-s),r.next-=s,r.next<0&&(r.blink=.18,r.next=l(2.5,7)),r.blink=Math.max(0,r.blink-s)}let F=r.gone||r.shy>0||r.blink>0?0:1;r.open+=(F-r.open)*Math.min(1,s*(F?5:16)),r.mesh.material.uniforms.uOpen.value=r.open,r.mesh.material.uniforms.uAlpha.value=r.alpha*Math.exp(-Math.pow(Math.max(0,y)*.022,2)),W.copy(r.mesh.position).project(h),r.screen={x:(W.x*.5+.5)*innerWidth,y:(-W.y*.5+.5)*innerHeight}}{let r=M-Ft;!ct.gone&&r<25&&(ct.gone=!0);let y=!ct.gone&&r<46&&M<mt+2?1:0;ct.op+=(y-ct.op)*Math.min(1,s*(ct.gone?7:.6)),Yt(jt,0,ct.op)}{let r=M-Ot;if(!pt.gone&&r<8&&(pt.gone=!0),pt.gone&&pt.t<1){pt.t=Math.min(1,pt.t+s*1.4);let y=pt.t*pt.t*(3-2*pt.t);Rt.x=pt.baseX-y*1.2,Je(Rt),Yt(Rt,0,1-y)}}M<-104&&(pe=Math.min(1,pe+s/7)),Ce.uniforms.uReveal.value=pe;let Ut=null,ho=(r,y,F)=>(W.set(r,y,F).project(h),[(W.x*.5+.5)*innerWidth,(-W.y*.5+.5)*innerHeight,W.z]);b.forEach((r,y)=>{let F=r.item,N=lo(F,-F.w/2),O=lo(F,F.w/2),q=ho(N[0],F.y+F.h*.88,N[1]),Mt=ho(O[0],F.y+F.h*.12,O[1]);r.rect=q[2]<1&&Mt[2]<1?{x0:q[0],y0:q[1],x1:Mt[0],y1:Mt[1]}:null,r.start===null&&zt.lit>.6&&(r.start=o+.35+y*.28,$o("lanterns")),r.start!==null&&o>r.start&&(r.lit=Math.min(1,r.lit+s*1.6)),u&&r.lit>.5&&r.rect&&u.x>r.rect.x0&&u.x<r.rect.x1&&u.y>r.rect.y0&&u.y<r.rect.y1&&(Ut=r)}),!Ut&&A&&(Ut=b.find(r=>r.id===A&&r.lit>.2)||null);for(let r of b){let y=r===Ut?1:0;r.hover+=(y-r.hover)*Math.min(1,s*(y?10:5));let F=.95+.05*Math.sin(o*9+r.w);Fe(r.item,3,(.12+.58*r.lit+.32*r.hover)*F),Yt(r.item,2,r.hover*1.5),r.link&&(Yt(r.link.tree,2,2.2+r.hover*3.2),r.link.root.boost=1+r.hover*1.8)}let ve=h.position;{let r=Gt[0],y=ge(qt,h),F=ge(Go,h),N=Math.hypot(ve.x-qt.x,ve.z-qt.z);r.hit=y.z<1&&N<48?{x:y.x,y:y.y,r:Math.max(18,Math.hypot(F.x-y.x,F.y-y.y)*1.25)}:null;let O=.5+.5*Math.sin(o*.85),q=_t?.kind==="hollow"?Math.min(1,_t.t/.9):0;Yt(de,2,(.75+.35*O)*(1+r.hover*1.4)+q*4);let Mt=Math.exp(-Math.pow(Math.max(.5,N)*.028,2));Xo.mesh.material.uniforms.uIntensity.value=((.16+.12*O)*(.4+.6*et)+r.hover*.35+q*1.2)*Mt}{let r=Gt[1],y=tt(.35,.95,ht);_t?.kind==="ufo"&&($t.rise+=s*(1.2+$t.rise*6)),B.y=Lt.y+Math.sin(o*1.1)*.14+$t.rise,B.x=$t.baseX+Math.sin(o*.37)*.12,Je(B),Yt(B,0,y),Fe(B,3,(.55+.45*Math.pow(.5+.5*Math.sin(o*2.6),2))*(1+r.hover*.5));let F=J(B,"beam");me.position.copy(F),me.scale.set(1.3,F.y,1),me.material.uniforms.uIntensity.value=y*(.55+.2*Math.sin(o*1.7)+r.hover*.5+(_t?.kind==="ufo"?2:0))*($t.rise>0?Math.max(0,1-$t.rise*.4):1),$e.mesh.position.set(B.x,B.y+.35,B.z+.2),$e.mesh.material.uniforms.uIntensity.value=y*(.35+r.hover*.4);let N=ge(new U(B.x,B.y+B.h*.45,B.z),h),O=ge(new U(B.x,B.y+B.h*.95,B.z),h),q=Math.hypot(ve.x-B.x,ve.z-B.z);r.hit=y>.6&&N.z<1&&q<36?{x:N.x,y:N.y,r:Math.max(26,Math.hypot(O.x-N.x,O.y-N.y)*1.9)}:null}_t&&(_t.t+=s);let Ko=(r,y,F)=>r.hit&&Math.hypot(y-r.hit.x,F-r.hit.y)<r.hit.r;!Ut&&u&&(Ut=Gt.find(r=>Ko(r,u.x,u.y))||null);for(let r of Gt){let y=r===Ut?1:0;r.hover+=(y-r.hover)*Math.min(1,s*(y?6:3))}for(let r of yt){let y=r.material.uniforms,F=y.uIntensity||y.uAlpha||y.uFire;r.visible=!F||F.value>.002}return ao.visible=pe>0,{hovered:Ut}}return{scene:n,update:Yo,look:Zt,textures:[it,...Object.values(Z).map(o=>o.tex)],pick(o,s){return b.find(h=>h.lit>.5&&h.rect&&o>h.rect.x0&&o<h.rect.x1&&s>h.rect.y0&&s<h.rect.y1)||Gt.find(h=>h.hit&&Math.hypot(o-h.hit.x,s-h.hit.y)<h.hit.r)||null},setWander(o){ht=o},ufoSpot:{x:B.x,z:Lt.z},leave(o){_t||(_t={kind:o,t:0})},near(o,s){return Math.hypot(o-qt.x,s-qt.z)<1.7?Gt[0]:ht>.9&&Math.hypot(o-B.x,s-B.z)<1.6?Gt[1]:null},collide(o,s,h=.4){s=Math.min(24,Math.max(-157,s));let u=le(s);o=u+Math.min(15,Math.max(-15,o-u));for(let M of Ye){let E=s-M.z;if(Math.abs(E)>M.r+h)continue;let vt=o-M.x,kt=Math.hypot(vt,E),I=M.r+h;kt<I&&kt>1e-4&&(o=M.x+vt/kt*I,s=M.z+E/kt*I)}return[o,s]},focus(o){A=o},setSize(o,s,h){let u=o*s/(2*Math.tan(h*Math.PI/360));_e.uniforms.uScale.value=u,Ce.uniforms.uScale.value=u},igniteNear(o){if(!(Lo(o)<=.26))for(let s of wt)s.ignite!==null&&o-s.ignite<24&&(s.target=1,s.delay=Math.max(0,o-s.ignite)*.09+.5)}}}var Io=[1,.85,.72,.61,.52],dn=22,mn=1e3;function No(){let d=0,e=null,t=0,n=0,a=0,c=0,l=6e3,i=0,m=0,x=!1,p=k=>{e=k,t=n=a=0};return{get scale(){return Io[d]},pause(){e=null},frame(k,g){if(e===null||g>250)return p(k),!1;if(t++,a+=g,g>dn&&n++,k-e<mn||t<12)return!1;let w=a/t,z=n/t,P=d;return p(k),z>.35?(c=0,x&&(l=Math.min(l*2,12e4),x=!1),d===0&&(m=w),d>=3&&w>m*.92?(d=0,i=k,l=12e4,m=0,this.capped=k+6e4):d<Io.length-1&&!(this.capped>k)&&d++,i=k+l):z<.04?(c++,x&&c>8&&(x=!1,l=6e3),d>0&&c>=3&&k>=i&&(d--,c=0,x=!0,i=k+3e3)):c=0,d!==P},capped:0}}var Pe=(d,e,t)=>{let n=Math.min(1,Math.max(0,(t-d)/(e-d)));return n*n*(3-2*n)},pn=10,gn=6,Bo=5,Wt=(d,e,t)=>d+(e-d)*t,Dt=(d,e,t)=>Math.min(t,Math.max(e,d)),vn=(d,e,t)=>d+(((e-d)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)*t,Oo=new Set,Se=d=>{if(!Oo.has(d)){Oo.add(d);try{window.fieldNotes?.add(d)}catch{}}},xn=4.2,wn=1.7;async function Un(){let d=document.documentElement,e=document.getElementById("forest-canvas"),t=document.getElementById("forestLoading"),n=matchMedia("(max-width: 720px)").matches,a=matchMedia("(pointer: coarse)").matches,c=new be(e),l=n||a?35e5:9e6,i=No(),m=()=>{let f=Math.min(devicePixelRatio||1,2,Math.sqrt(l/(innerWidth*innerHeight)));return Math.max(f*i.scale,Math.min(f,.8))},x=new ye(55,.1,160),p=await Do({quality:n||a?.7:1,onProgress:f=>{t&&t.style.setProperty("--p",f.toFixed(2))},note:Se}),k=[...document.querySelectorAll(".stop[data-stop]")],g=Object.fromEntries(ot.map(f=>[f.id,f])),w=[],z=()=>{w=k.map(f=>{let b=f.offsetTop,A=f.offsetHeight,C=g[f.dataset.stop],Q=C&&innerWidth/innerHeight<.8&&C.lookPortrait!=null?{...C,look:C.lookPortrait}:C;return{el:f,h:A,s:b+A/2-innerHeight/2,stop:Q}}).filter(f=>f.stop)},P=()=>{let f=innerWidth,b=innerHeight,A=m();i.pause(),c.setSize(f,b,A),x.setLens(f/b<.8?68:55,f/b),p.setSize(b,A,x.fov),z()};addEventListener("resize",P),P(),document.fonts?.ready.then(z),addEventListener("load",z);let V={z:ot[0].cam,look:0},G=(f,b)=>{if(f<=w[0].s)return b.z=w[0].stop.cam,b.look=w[0].stop.look,b;let A=w[w.length-1];if(f>=A.s)return b.z=A.stop.cam,b.look=A.stop.look,b;for(let C=0;C<w.length-1;C++){let Q=w[C],nt=w[C+1];if(f>=Q.s&&f<=nt.s){let H=Pe(.18,.82,(f-Q.s)/(nt.s-Q.s));return b.z=Wt(Q.stop.cam,nt.stop.cam,H),b.look=Wt(Q.stop.look,nt.stop.look,H),b}}return b},K=f=>{let b=w.find(H=>Math.abs(H.stop.cam-f)<2);if(b)return b.s;let A=0,C=1/0,Q=w[w.length-1].s,nt={z:0,look:0};for(let H=0;H<=Q;H+=6){let Pt=Math.abs(G(H,nt).z-f);Pt<C&&(C=Pt,A=H)}return A},it=f=>{w.length&&(G(f,V),w.forEach((b,A)=>{let C=f-b.s;b.d=C,b.so=1-Pe(b.h*.14,b.h*.32,Math.abs(C)),A===0&&C<0&&(b.so=1),A===w.length-1&&C>0&&(b.so=1)}))},Z=()=>{for(let f of w){let b=1-Pe(1.5,7,Math.abs(R.z-f.stop.cam)),A=Math.min(f.so??0,b);Math.abs((f.o??-1)-A)>.003&&(f.o=A,f.el.style.setProperty("--o",A.toFixed(3)),f.el.style.setProperty("--dy",f.d<0?"22px":"-22px"),f.el.classList.toggle("is-near",A>.5))}},ft={x:-999,y:-999,nx:0,ny:0},L={x:0,y:0};addEventListener("pointermove",f=>{ft.x=f.clientX,ft.y=f.clientY,ft.nx=f.clientX/innerWidth*2-1,ft.ny=f.clientY/innerHeight*2-1},{passive:!0});let J=null;document.addEventListener("click",f=>{v.on||f.target.closest("a, button, .stop-card, .forest-nav, .forest-hud, .field-notes")||dt(p.pick(f.clientX,f.clientY))});let S=document.createElement("div");S.className="forest-fade",S.setAttribute("aria-hidden","true"),document.body.append(S);let ut=!1;function dt(f){if(!(!f?.url||ut)){if(!f.kind){location.href=f.url;return}ut=!0,Se(f.kind),p.leave(f.kind),d.classList.add("forest-leaving","forest-leaving-"+f.kind),setTimeout(()=>{location.href=f.url},f.kind==="ufo"?1500:1200)}}addEventListener("pageshow",f=>{f.persisted&&ut&&location.reload()}),document.querySelectorAll("[data-board]").forEach(f=>{let b=()=>p.focus(f.dataset.board),A=()=>p.focus(null);f.addEventListener("pointerenter",b),f.addEventListener("pointerleave",A),f.addEventListener("focus",b),f.addEventListener("blur",A)});let v={on:!1,k:0,b:0,x:0,z:0,yaw:0,pitch:0,v:0,turn:0,dist:0},$=new Set,T={id:null,x0:0,y0:0,x:0,y:0,t0:0,moved:!1,mouse:!1,fwd:0,turn:0},j=document.getElementById("wanderToggle"),mt=document.getElementById("forestWhisper"),Et=0,wt=(f,b=6e3)=>{mt&&(mt.textContent=f,mt.classList.add("is-on"),clearTimeout(Et),Et=setTimeout(()=>mt.classList.remove("is-on"),b))},X={x:0,y:0,z:0,yaw:0,ly:0};function At(f){if(!(f===v.on||ut)){if(v.on=f,f)v.x=X.x,v.z=X.z,v.yaw=X.yaw,v.pitch=X.ly-X.y,v.v=0,v.turn=0,d.classList.add("forest-wander"),Se("wander"),wt(a?j.dataset.hintTouch:j.dataset.hint);else{d.classList.remove("forest-wander");let b=K(Dt(v.z,ot[ot.length-1].cam,ot[0].cam));scrollTo({top:b,behavior:"instant"}),it(b),R.z=Dt(v.z,ot[ot.length-1].cam,ot[0].cam),R.v=0,R.look=V.look,$.clear(),T.id=null,T.fwd=T.turn=0,mt?.classList.remove("is-on")}j&&(j.setAttribute("aria-pressed",String(f)),j.textContent=f?j.dataset.on:j.dataset.off)}}j?.addEventListener("click",()=>At(!v.on)),j&&(j.disabled=!1);let Xt={ArrowUp:"f",KeyW:"f",ArrowDown:"b",KeyS:"b",ArrowLeft:"l",KeyA:"l",ArrowRight:"r",KeyD:"r",ShiftLeft:"run",ShiftRight:"run"};addEventListener("keydown",f=>{if(!v.on||f.metaKey||f.ctrlKey||f.altKey||f.target.closest?.("input, textarea, select"))return;if(f.key==="Escape"){At(!1),j?.focus();return}let b=Xt[f.code];b&&($.add(b),b!=="run"&&f.preventDefault())}),addEventListener("keyup",f=>{let b=Xt[f.code];b&&$.delete(b)}),addEventListener("blur",()=>$.clear()),e.addEventListener("pointerdown",f=>{if(!(!v.on||T.id!==null)){Object.assign(T,{id:f.pointerId,x0:f.clientX,y0:f.clientY,x:f.clientX,y:f.clientY,t0:performance.now(),moved:!1,mouse:f.pointerType==="mouse"});try{e.setPointerCapture(f.pointerId)}catch{}}}),e.addEventListener("pointermove",f=>{if(f.pointerId!==T.id)return;let b=f.clientX-T.x,A=f.clientY-T.y;if(T.x=f.clientX,T.y=f.clientY,Math.hypot(T.x-T.x0,T.y-T.y0)>8&&(T.moved=!0),T.mouse)v.yaw+=b*.0042,v.pitch=Dt(v.pitch-A*.006,-1.4,2.4);else if(T.moved){let C=T.x-T.x0,Q=T.y-T.y0;T.fwd=Dt(-Q/70,-1,1),T.turn=Dt(C/90,-1,1)}});let yt=f=>{f.pointerId===T.id&&(!T.moved&&performance.now()-T.t0<500&&f.type==="pointerup"&&dt(p.pick(f.clientX,f.clientY)),T.id=null,T.fwd=T.turn=0)};e.addEventListener("pointerup",yt),e.addEventListener("pointercancel",yt);let R={z:ot[0].cam,v:0,look:0,dist:0},lt=new U,It=new U,Nt=performance.now(),ce=Nt,he=0,zt=!0;it(scrollY),R.z=V.z,R.look=V.look,p.igniteNear(R.z);function Bt(f){if(!zt)return;let b=f-Nt,A=Math.min(.05,b/1e3);Nt=f,i.frame(f,b)&&P();let C=(f-ce)/1e3;it(scrollY);{let bt=V.z-R.z,gt=Math.abs(bt),Ft=pn+Math.max(0,gt-32)*.5,ct=Math.sign(bt)*Math.min(Ft,Math.sqrt(2*Bo*gt),gt*6)-R.v,xt=(Math.sign(ct)===Math.sign(R.v)||R.v===0?gn:Bo*1.6)*A;R.v+=Math.max(-xt,Math.min(xt,ct)),gt<.005&&Math.abs(R.v)<.05&&(R.v=0,R.z=V.z);let at=R.v*A;R.z+=at,R.dist+=Math.abs(at)}R.look+=(V.look-R.look)*Math.min(1,A*1.6),Z(),L.x+=(ft.nx-L.x)*Math.min(1,A*2),L.y+=(ft.ny-L.y)*Math.min(1,A*2);let Q=Math.sin(R.dist*1.9)*.035,nt=Math.sin(C*.35)*.04;lt.set(le(R.z)+R.look*.18,1.62+Q+nt,R.z);let H=R.z-9,Pt=v.on?0:1;if(It.set(le(H)+R.look+L.x*(a?0:1.6)*Pt+Math.sin(C*.21)*.25,1.75-L.y*(a?0:.7)*Pt+nt*.5,H),Object.assign(X,{x:lt.x,y:lt.y,z:lt.z,yaw:Math.atan2(It.x-lt.x,lt.z-It.z),ly:It.y}),v.on){let bt=($.has("f")?1:0)-($.has("b")?1:0)+T.fwd,gt=($.has("r")?1:0)-($.has("l")?1:0)+T.turn,Ft=Dt(bt,-1,1)*xn*($.has("run")?1.8:1);v.v+=(Ft-v.v)*Math.min(1,A*(Ft?3:5)),v.turn+=(Dt(gt,-1,1)*wn-v.turn)*Math.min(1,A*6),v.yaw+=v.turn*A,(!T.mouse||T.id===null)&&(v.pitch+=(.13-v.pitch)*Math.min(1,A*.6));let jt=v.v*A,[ct,xt]=p.collide(v.x+Math.sin(v.yaw)*jt,v.z-Math.cos(v.yaw)*jt);v.dist+=Math.hypot(ct-v.x,xt-v.z),v.x=ct,v.z=xt;let at=p.near(v.x,v.z);at&&dt(at)}v.k=Dt(v.k+(v.on?A/.7:-A/1.4),0,1),v.b=Pe(0,1,v.k),p.setWander(v.b);let Ot=1.62+Math.sin(v.dist*1.9)*.035+nt,St=v.b,Vt=Wt(X.x,v.x,St),fe=Wt(X.y,Ot,St),ue=Wt(X.z,v.z,St),Rt=vn(X.yaw,v.yaw,St),pt=Wt(X.ly,Ot+v.pitch,St);x.position.set(Vt,fe,ue),x.lookAt(Vt+Math.sin(Rt)*9,pt,ue-Math.cos(Rt)*9),(St>.5?v.z:R.z)<-137&&Se("campfire");let Tt=p.update(C,A,x,a||T.id!==null?null:ft);if(Tt.hovered!==J&&(J=Tt.hovered,document.body.classList.toggle("sign-hover",!!J?.url)),c.render(p.scene,x,p.look),++he===2&&(d.classList.add("forest-ready"),location.hash==="#wander")){At(!0);let bt=p.ufoSpot;v.yaw=Math.atan2(bt.x-v.x,-(bt.z-v.z)),v.pitch=.6}requestAnimationFrame(Bt)}await c.compile(p.scene);let Re=0;for(let f of p.textures)c.upload(f),++Re%2===0&&await new Promise(b=>setTimeout(b,0));requestAnimationFrame(Bt),/[?&]debug\b/.test(location.search)&&(window.__forest={world:p,renderer:c,camera:x,resolution:i}),document.getElementById("skipWalk")?.addEventListener("click",()=>{At(!1),zt=!1;try{localStorage.setItem("forest-skip","1")}catch{}d.classList.remove("forest-on","forest-ready"),d.classList.add("forest-off","forest-skipped"),c.dispose()}),document.addEventListener("visibilitychange",()=>{!document.hidden&&zt&&(Nt=performance.now(),i.pause())}),e.addEventListener("webglcontextlost",f=>{zt&&(zt=!1,f.preventDefault())}),e.addEventListener("webglcontextrestored",()=>location.reload())}export{Un as start};
