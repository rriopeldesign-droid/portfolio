var n0=`#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`,ce=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uStep;       // one pixel of the target
vec3 tap(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uStep).rgb; }
`,a0=ce+`
void main() {
  vec3 c = 0.5 * (tap(-0.25, -0.25) + tap(0.25, -0.25) + tap(-0.25, 0.25) + tap(0.25, 0.25));
  float m = max(c.r, max(c.g, c.b)), k = max(m - 0.74, 0.0);
  o = vec4(c * k * k / ((k + 0.22) * max(m, 0.001)), 1.0);
}`,r0=ce+`
void main() { o = vec4((tap(0.0, 0.0) * 4.0 + tap(-0.5, -0.5) + tap(0.5, -0.5) + tap(-0.5, 0.5) + tap(0.5, 0.5)) / 8.0, 1.0); }`,s0=ce+`
void main() {
  o = vec4((tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0)
    + 2.0 * (tap(-1.0, 1.0) + tap(1.0, 1.0) + tap(-1.0, -1.0) + tap(1.0, -1.0))) / 12.0, 1.0);
}`,i0=ce+`
uniform vec2 uSun;
uniform float uReach;
void main() {
  vec2 d = (uSun - vUv) * uReach / 8.0, p = vUv;
  vec3 c = vec3(0.0);
  float w = 1.0, sum = 0.0;
  for (int i = 0; i < 8; i++) { c += texture(uTex, p).rgb * w; sum += w; p += d; w *= 0.93; }
  o = vec4(c / sum, 1.0);
}`,l0=ce+`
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
}`,Ge=[480,240,120,60,30,15],qe=1,ke=class{constructor(t){this.gl=t,this.w=this.h=0;let e=n=>{let a=t.createProgram(),c=[[t.VERTEX_SHADER,n0],[t.FRAGMENT_SHADER,n]].map(([i,l])=>{let p=t.createShader(i);return t.shaderSource(p,l),t.compileShader(p),t.attachShader(a,p),p});return t.linkProgram(a),{id:a,parts:c,at:null}};this.bright=e(a0),this.down=e(r0),this.up=e(s0),this.rays=e(i0),this.finish=e(l0),this.programs=[this.bright,this.down,this.up,this.rays,this.finish],this.samples=Math.min(4,t.getInternalformatParameter(t.RENDERBUFFER,t.RGB10_A2,t.SAMPLES)[0]||0),this.levels=[],this.owned=[]}target(t,e){let{gl:n}=this,a=n.createTexture(),c=n.createFramebuffer();return n.bindTexture(n.TEXTURE_2D,a),n.texStorage2D(n.TEXTURE_2D,1,n.RGB10_A2,t,e),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MAG_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE),n.bindFramebuffer(n.FRAMEBUFFER,c),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,a,0),this.owned.push(()=>{n.deleteTexture(a),n.deleteFramebuffer(c)}),{tex:a,fbo:c,w:t,h:e}}setSize(t,e){if(t===this.w&&e===this.h)return;let{gl:n}=this;this.w=t,this.h=e;for(let l of this.owned)l();this.owned=[],n.activeTexture(n.TEXTURE0),this.scene=n.createFramebuffer(),n.bindFramebuffer(n.FRAMEBUFFER,this.scene);let a=[[n.RGB10_A2,n.COLOR_ATTACHMENT0],[n.DEPTH_COMPONENT24,n.DEPTH_ATTACHMENT]].map(([l,p])=>{let y=n.createRenderbuffer();return n.bindRenderbuffer(n.RENDERBUFFER,y),n.renderbufferStorageMultisample(n.RENDERBUFFER,this.samples,l,t,e),n.framebufferRenderbuffer(n.FRAMEBUFFER,p,n.RENDERBUFFER,y),y});if(n.checkFramebufferStatus(n.FRAMEBUFFER)!==n.FRAMEBUFFER_COMPLETE&&!n.isContextLost())throw new Error("forest: no drawing buffer");let c=this.scene;this.owned.push(()=>{n.deleteFramebuffer(c);for(let l of a)n.deleteRenderbuffer(l)}),this.resolved=this.target(t,e);let i=l=>Math.max(2,Math.round(l*t/e));this.levels=Ge.map(l=>this.target(i(l),l)),this.ray=[0,1].map(()=>this.target(i(Ge[qe]),Ge[qe]))}begin(){let{gl:t}=this;t.bindFramebuffer(t.FRAMEBUFFER,this.scene),t.viewport(0,0,this.w,this.h)}use(t){let{gl:e}=this;if(!t.at){if(!e.getProgramParameter(t.id,e.LINK_STATUS))throw new Error("shader: "+t.parts.map(n=>e.getShaderInfoLog(n)).join(`
`));t.at=n=>{var a;return(a=t.at)[n]??(a[n]=e.getUniformLocation(t.id,n))}}return e.useProgram(t.id),t.at}pass(t,e,n){let{gl:a}=this,c=this.use(t),i=n?n.w:this.w,l=n?n.h:this.h;return a.bindFramebuffer(a.FRAMEBUFFER,n?n.fbo:null),a.viewport(0,0,i,l),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,e.tex),a.uniform2f(c("uStep"),1/i,1/l),c}draw(){this.gl.drawArrays(this.gl.TRIANGLES,0,3)}end(t){let{gl:e,levels:n,ray:a}=this;e.bindFramebuffer(e.READ_FRAMEBUFFER,this.scene),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,this.resolved.fbo),e.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,e.COLOR_BUFFER_BIT,e.NEAREST),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,[e.COLOR_ATTACHMENT0,e.DEPTH_ATTACHMENT]),e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.disable(e.BLEND),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),this.pass(this.bright,this.resolved,n[0]),this.draw();for(let l=1;l<n.length;l++)this.pass(this.down,n[l-1],n[l]),this.draw();if(t.rays>.001)for(let l=0;l<2;l++){let p=this.pass(this.rays,l?a[0]:n[qe],a[l]);e.uniform2f(p("uSun"),t.sun.x,t.sun.y),e.uniform1f(p("uReach"),l?.1:.8),this.draw()}e.enable(e.BLEND),e.blendColor(0,0,0,.62),e.blendFunc(e.CONSTANT_ALPHA,e.ONE_MINUS_CONSTANT_ALPHA);for(let l=n.length-2;l>=0;l--)this.pass(this.up,n[l+1],n[l]),this.draw();e.disable(e.BLEND);let c=this.pass(this.finish,this.resolved,null),i=t.rays;e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,n[0].tex),e.uniform1i(c("uBloom"),1),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,a[1].tex),e.uniform1i(c("uRays"),2),e.uniform4f(c("uGrade"),t.exposure,t.contrast,t.saturation,t.glow),e.uniform3f(c("uLift"),t.lift.x,t.lift.y,t.lift.z),e.uniform3f(c("uGain"),t.gain.x,t.gain.y,t.gain.z),e.uniform1f(c("uEdge"),t.edge),e.uniform3f(c("uRayTint"),t.rayTint.x*i,t.rayTint.y*i,t.rayTint.z*i),this.draw(),e.activeTexture(e.TEXTURE0)}};var L=class u{constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return this.x=t,this.y=e,this.z=n,this}copy(t){return this.set(t.x,t.y,t.z)}clone(){return new u(this.x,this.y,this.z)}add(t){return this.set(this.x+t.x,this.y+t.y,this.z+t.z)}lerpVectors(t,e,n){return this.set(t.x+(e.x-t.x)*n,t.y+(e.y-t.y)*n,t.z+(e.z-t.z)*n)}normalize(){let t=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/t,this.y/t,this.z/t)}distanceToSquared(t){return(this.x-t.x)**2+(this.y-t.y)**2+(this.z-t.z)**2}project(t){let{x:e,y:n,z:a}=this,c=t.viewProj,i=1/(c[3]*e+c[7]*n+c[11]*a+c[15]);return this.set((c[0]*e+c[4]*n+c[8]*a+c[12])*i,(c[1]*e+c[5]*n+c[9]*a+c[13])*i,(c[2]*e+c[6]*n+c[10]*a+c[14])*i)}},Te=class{constructor(t=0,e=0,n=0,a=0){this.set(t,e,n,a)}set(t,e,n,a){return this.x=t,this.y=e,this.z=n,this.w=a,this}},Xe=(u,t,e)=>{for(let n=0;n<4;n++){let a=e[n*4],c=e[n*4+1],i=e[n*4+2],l=e[n*4+3];for(let p=0;p<4;p++)u[n*4+p]=t[p]*a+t[4+p]*c+t[8+p]*i+t[12+p]*l}return u},Ae=class{constructor(t,e,n){this.fov=t,this.aspect=1,this.near=e,this.far=n,this.position=new L,this.world=new Float32Array(16),this.view=new Float32Array(16),this.proj=new Float32Array(16),this.viewProj=new Float32Array(16),this.setLens(t,1),this.lookAt(0,0,-1)}setLens(t,e){this.fov=t,this.aspect=e;let n=1/Math.tan(t*Math.PI/360),a=1/(this.near-this.far);this.proj.set([n/e,0,0,0,0,n,0,0,0,0,(this.near+this.far)*a,-1,0,0,2*this.near*this.far*a,0]),Xe(this.viewProj,this.proj,this.view)}lookAt(t,e,n){let{x:a,y:c,z:i}=this.position,l=a-t,p=c-e,y=i-n,m=Math.hypot(l,p,y)||1;l/=m,p/=m,y/=m;let M=y,x=-l;m=Math.hypot(M,x)||1,M/=m,x/=m;let v=p*x,S=y*M-l*x,E=-p*M;this.world.set([M,0,x,0,v,S,E,0,l,p,y,0,a,c,i,1]),this.view.set([M,v,l,0,0,S,p,0,x,E,y,0,-(M*a+x*i),-(v*a+S*c+E*i),-(l*a+p*c+y*i),1]),Xe(this.viewProj,this.proj,this.view)}},jt=class u{constructor(t,{index:e=null,count:n,points:a=!1,midY:c=0}={}){this.attrs=t,this.index=e,this.count=n,this.points=a,this.midY=c,this.instances=0}extend(t,e=0){let n=new u({...this.attrs,...t},this);return n.instances=e,n}};function Ee(u=0,t=1){let e=[],n=[],a=[];for(let c=0;c<=t;c++){let i=1-c/t;if(e.push(-.5,i-.5+u,0,.5,i-.5+u,0),n.push(0,i,1,i),c<t){let l=c*2;a.push(l,l+2,l+1,l+2,l+3,l+1)}}return new jt({position:{data:new Float32Array(e),size:3},uv:{data:new Float32Array(n),size:2}},{index:{data:new Uint16Array(a)},count:a.length,midY:u})}function vo(u){let t=u.length,e=[],n=[],a=[],c=.012;for(let i=0;i<=t;i++){let l=u[Math.max(0,i-1)],p=u[Math.min(t-1,i)],y=Math.max(0,Math.min(l[0],p[0])-c),m=Math.min(1,Math.max(l[1],p[1])+c);if(e.push(y-.5,i/t,0,m-.5,i/t,0),n.push(y,i/t,m,i/t),i<t){let M=i*2;a.push(M,M+1,M+2,M+1,M+3,M+2)}}return new jt({position:{data:new Float32Array(e),size:3},uv:{data:new Float32Array(n),size:2}},{index:{data:new Uint16Array(a)},count:a.length})}var lt=class{constructor({uniforms:t,vert:e,frag:n,blend:a="none",cutout:c=!1}){Object.assign(this,{uniforms:t,vert:e,frag:n,blend:a,cutout:c})}},c0=0,ct=class{constructor(t,e,n=0){this.id=c0++,this.geometry=t,this.material=e,this.order=n,this.position=new L,this.scale=new L(1,1,1),this.facing=null,this.visible=!0,this.cull=!0,this.model=new Float32Array(16),this.depth=0}updateModel(){let{x:t,y:e,z:n}=this.position,a=this.scale,c=this.model;if(this.facing){let i=this.facing.world;c.set([i[0]*a.x,i[1]*a.x,i[2]*a.x,0,i[4]*a.y,i[5]*a.y,i[6]*a.y,0,i[8]*a.z,i[9]*a.z,i[10]*a.z,0,t,e,n,1])}else c.set([a.x,0,0,0,0,a.y,0,0,0,0,a.z,0,t,e,n,1])}},h0=`#version 300 es
#define attribute in
#define varying out
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, modelViewMatrix;
in vec3 position;
in vec2 uv;
in mat4 instanceMatrix;
`,f0=`#version 300 es
#define varying in
#define texture2D texture
#define gl_FragColor outColor
#define main shade
precision highp float;
precision highp sampler2DArray;
out vec4 outColor;
`,d0=`
#undef main
void main() { shade(); outColor.rgb *= 0.5; }
`,Se=class{constructor(t){let e=t.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!e)throw new Error("no WebGL2");this.gl=e,this.canvas=t,this.dpr=1,this.frame=0,this.calls=0,this.programs=new Map,this.buffers=new Map,this.draws=[],this.modelView=new Float32Array(16),this.planes=Array.from({length:6},()=>new Float32Array(4)),this.aniso=e.getExtension("EXT_texture_filter_anisotropic"),this.parallel=e.getExtension("KHR_parallel_shader_compile"),this.post=new ke(e),e.clearColor(.002,.012,.018,1),e.depthFunc(e.LEQUAL),e.cullFace(e.BACK)}setSize(t,e,n){this.dpr=n;let a=Math.max(1,Math.floor(t*n)),c=Math.max(1,Math.floor(e*n));this.canvas.width!==a&&(this.canvas.width=a),this.canvas.height!==c&&(this.canvas.height=c),this.post.setSize(a,c)}program(t){if(t.program)return t.program;let e=t.vert+t.frag,n=this.programs.get(e);if(!n){let{gl:a}=this,c=a.createProgram(),i=[[a.VERTEX_SHADER,h0+t.vert],[a.FRAGMENT_SHADER,f0+t.frag+d0]].map(([l,p])=>{let y=a.createShader(l);return a.shaderSource(y,p),a.compileShader(y),a.attachShader(c,y),y});a.linkProgram(c),n={id:c,parts:i,uniforms:null,attrs:null},this.programs.set(e,n)}return t.program=n}ready(t){if(t.uniforms)return t;let{gl:e}=this;if(!e.getProgramParameter(t.id,e.LINK_STATUS))throw new Error("shader: "+(t.parts.map(a=>e.getShaderInfoLog(a)).join(`
`)||e.getProgramInfoLog(t.id)));t.uniforms={},t.attrs={};let n=[];for(let a=0,c=e.getProgramParameter(t.id,e.ACTIVE_UNIFORMS);a<c;a++){let{name:i,type:l}=e.getActiveUniform(t.id,a),p=t.uniforms[i.replace("[0]","")]={loc:e.getUniformLocation(t.id,i),type:l,holder:null,frame:-1,unit:0};(l===e.SAMPLER_2D||l===e.SAMPLER_2D_ARRAY)&&n.push(p)}n.length>1&&(e.useProgram(t.id),n.forEach((a,c)=>e.uniform1i(a.loc,a.unit=c)));for(let a=0,c=e.getProgramParameter(t.id,e.ACTIVE_ATTRIBUTES);a<c;a++){let{name:i}=e.getActiveAttrib(t.id,a);t.attrs[i]=e.getAttribLocation(t.id,i)}return t}async compile(t){let{gl:e,parallel:n}=this;for(let a of t)this.program(a.material);if(n){let a=()=>[...this.programs.values(),...this.post.programs].every(c=>e.getProgramParameter(c.id,n.COMPLETION_STATUS_KHR));for(;!a();)await new Promise(c=>setTimeout(c,8))}for(let a of this.programs.values())this.ready(a);for(let a of this.post.programs)this.post.use(a)}upload(t){if(t.id)return;let{gl:e,aniso:n}=this,a=t.layers?e.TEXTURE_2D_ARRAY:e.TEXTURE_2D;t.id=e.createTexture(),e.bindTexture(a,t.id),t.layers?e.texImage3D(a,0,e.RGBA8,t.w,t.h,t.layers,0,e.RGBA,e.UNSIGNED_BYTE,t.data):e.texImage2D(a,0,e.RGBA8,t.w,t.h,0,e.RGBA,e.UNSIGNED_BYTE,t.data);let c=t.repeat?e.REPEAT:e.CLAMP_TO_EDGE;e.texParameteri(a,e.TEXTURE_WRAP_S,c),e.texParameteri(a,e.TEXTURE_WRAP_T,c),e.texParameteri(a,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(a,e.TEXTURE_MAG_FILTER,e.LINEAR),n&&e.texParameterf(a,n.TEXTURE_MAX_ANISOTROPY_EXT,t.aniso||4),e.generateMipmap(a),t.data=null}buffer(t,e){let{gl:n}=this,a=this.buffers.get(e);return a?n.bindBuffer(t,a):(a=n.createBuffer(),this.buffers.set(e,a),n.bindBuffer(t,a),n.bufferData(t,e.data,e.live?n.DYNAMIC_DRAW:n.STATIC_DRAW),e.dirty=!1),a}bindGeometry(t,e){let{gl:n}=this,a=t.geometry;if(t.vao)n.bindVertexArray(t.vao);else{n.bindVertexArray(t.vao=n.createVertexArray());for(let[c,i]of Object.entries(a.attrs)){let l=e.attrs[c];if(l===void 0||l<0)continue;this.buffer(n.ARRAY_BUFFER,i);let p=i.size===16?4:1,y=i.size/p;for(let m=0;m<p;m++)n.enableVertexAttribArray(l+m),n.vertexAttribPointer(l+m,y,n.FLOAT,!1,i.size*4,m*y*4),i.step&&n.vertexAttribDivisor(l+m,1)}a.index&&this.buffer(n.ELEMENT_ARRAY_BUFFER,a.index)}for(let c in a.attrs){let i=a.attrs[c];i.dirty&&(this.buffer(n.ARRAY_BUFFER,i),n.bufferSubData(n.ARRAY_BUFFER,0,i.data),i.dirty=!1)}}setUniform(t,e){let{gl:n}=this;switch(t.type){case n.FLOAT:n.uniform1f(t.loc,e);break;case n.FLOAT_VEC2:n.uniform2f(t.loc,e.x,e.y);break;case n.FLOAT_VEC3:n.uniform3f(t.loc,e.x,e.y,e.z);break;case n.FLOAT_VEC4:{let a=this.flat||(this.flat=new Float32Array(64));e.forEach((c,i)=>{a[i*4]=c.x,a[i*4+1]=c.y,a[i*4+2]=c.z,a[i*4+3]=c.w}),n.uniform4fv(t.loc,a,0,e.length*4);break}case n.SAMPLER_2D:case n.SAMPLER_2D_ARRAY:n.activeTexture(n.TEXTURE0+t.unit),this.upload(e),n.bindTexture(e.layers?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D,e.id);break}}inView(t,e){let n=t.model,a=t.geometry.midY,c=t.scale,i=Math.hypot(c.x,c.y)*.5,l=n[12]+n[4]*a,p=n[13]+n[5]*a,y=n[14]+n[6]*a;for(let m of this.planes)if(m[0]*l+m[1]*p+m[2]*y+m[3]<-i)return!1;return!0}render(t,e,n){let{gl:a,draws:c,planes:i}=this,l=++this.frame,p=e.viewProj;for(let x=0;x<6;x++){let v=x>>1,S=x&1?-1:1,E=i[x];for(let q=0;q<4;q++)E[q]=p[q*4+3]+S*p[q*4+v];let U=Math.hypot(E[0],E[1],E[2])||1;for(let q=0;q<4;q++)E[q]/=U}c.length=0;for(let x of t){if(!x.visible||(x.updateModel(),x.cull&&!this.inView(x,e)))continue;let{x:v,y:S,z:E}=x.position;x.depth=-(e.view[2]*v+e.view[6]*S+e.view[10]*E+e.view[14]),x.solid=x.material.blend==="none",c.push(x)}c.sort((x,v)=>v.solid-x.solid||x.order-v.order||(x.solid?0:v.depth-x.depth)||x.id-v.id),this.post.begin(),a.enable(a.DEPTH_TEST),a.disable(a.BLEND),a.depthMask(!0),a.clear(a.COLOR_BUFFER_BIT|a.DEPTH_BUFFER_BIT);let y=null,m="none",M=null;for(let x of c){let v=x.material,S=this.ready(this.program(v));S!==y&&(a.useProgram(S.id),y=S),v.blend!==m&&(m=v.blend,a.enable(a.BLEND),a.depthMask(!1),m==="add"?a.blendFuncSeparate(a.SRC_ALPHA,a.ONE,a.ONE,a.ONE):a.blendFuncSeparate(a.SRC_ALPHA,a.ONE_MINUS_SRC_ALPHA,a.ONE,a.ONE_MINUS_SRC_ALPHA)),v.cutout!==M&&(M=v.cutout,a[M?"enable":"disable"](a.SAMPLE_ALPHA_TO_COVERAGE),a[M?"disable":"enable"](a.CULL_FACE));let E=S.uniforms;E.viewMatrix&&E.viewMatrix.frame!==l&&(a.uniformMatrix4fv(E.viewMatrix.loc,!1,e.view),E.viewMatrix.frame=l),E.projectionMatrix&&E.projectionMatrix.frame!==l&&(a.uniformMatrix4fv(E.projectionMatrix.loc,!1,e.proj),E.projectionMatrix.frame=l),E.modelMatrix&&a.uniformMatrix4fv(E.modelMatrix.loc,!1,x.model),E.modelViewMatrix&&a.uniformMatrix4fv(E.modelViewMatrix.loc,!1,Xe(this.modelView,e.view,x.model));for(let q in v.uniforms){let B=E[q],V=v.uniforms[q];!B||B.holder===V&&B.frame===l&&B.type!==a.SAMPLER_2D&&B.type!==a.SAMPLER_2D_ARRAY||(this.setUniform(B,V.value),B.holder=V,B.frame=l)}this.bindGeometry(x,S);let U=x.geometry;U.points?a.drawArrays(a.POINTS,0,U.count):U.instances?a.drawElementsInstanced(a.TRIANGLES,U.count,a.UNSIGNED_SHORT,0,U.instances):a.drawElements(a.TRIANGLES,U.count,a.UNSIGNED_SHORT,0)}a.bindVertexArray(null),this.post.end(n),this.calls=c.length}dispose(){this.gl.getExtension("WEBGL_lose_context")?.loseContext()}};function Jt(u){let t=u>>>0;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function u0(u){let t=Array.from({length:256},()=>u()*2-1);return e=>{let n=Math.floor(e),a=e-n,c=a*a*(3-2*a),i=t[n&255],l=t[n+1&255];return i+(l-i)*c}}var F0=Math.PI*2,R0=-Math.PI/2;var p0=u=>u.replace(",255,",",0,"),xo=16,je=class{constructor(t,e,n,a=null,c=a?1:0){this.w=t,this.h=e,this.r=Jt(n),this.q=Jt(n*31+5),this.n=u0(this.r),this.layers={},this.anchors={},this.skin=c,a&&(this.f=this.layer("f"),this.f.fillStyle=p0(a),this.f.fillRect(0,0,t,e))}layer(t){var e;return(e=this.layers)[t]||(e[t]=(()=>{let{w:n,h:a}=this,c=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(n,a);c.width=n,c.height=a;let i=c.getContext("2d",{willReadFrequently:!0});return i.fillStyle=i.strokeStyle="#fff",i.lineCap="round",i.lineJoin="round",i})())}get m(){return this.layer("m")}get g(){return this.layer("g")}get d(){return this.layer("d")}get wm(){return this.layer("wm")}rand(t,e){return t+(e-t)*this.r()}fine(t,e){return t+(e-t)*this.q()}anchor(t,e,n){this.anchors[t]=[e/this.w,1-n/this.h]}pack(){let{w:t,h:e}=this,n=new Uint8Array(t*e*4),a=Math.min(t,e)*.03,c=v=>this.layers[v]?.getImageData(0,0,t,e).data,i=c("m"),l=c("g"),p=c("d"),y=c("wm"),m=c("f"),M=Array.from({length:xo},()=>[t,0]),x=Float32Array.from({length:t},(v,S)=>Math.min(1,Math.min(S,t-1-S)/a));for(let v=0;v<e;v++){let S=Math.min(1,v/a),E=M[Math.floor((e-1-v)/e*xo)],U=t,q=0,B=v*t*4,V=(e-1-v)*t*4;for(let Z=0;Z<t;Z++,B+=4,V+=4){let $=Math.max(i?i[B+3]:0,m?m[B+1]:0)*Math.min(S,x[Z]);n[V+2]=Math.min(255,(p?p[B+3]:0)+(m?m[B+2]:0)),$!==0&&($>5&&(Z<U&&(U=Z),q=Z+1),n[V+3]=$,m?n[V]=m[B]*$/255:y&&(n[V]=Math.min(y[B+3],$)),l&&(n[V+1]=Math.min(l[B+3],$)))}U<E[0]&&(E[0]=U),q>E[1]&&(E[1]=q)}return{data:n,w:t,h:e,aspect:t/e,anchors:this.anchors,skin:this.skin,hull:M.map(([v,S])=>S>v?[v/t,S/t]:[.5,.5])}}};function m0(u,t){u.beginPath(),t.forEach(([e,n],a)=>a?u.lineTo(e,n):u.moveTo(e,n)),u.closePath(),u.fill()}var Pe=8;function yo(u,{W:t=1024,H:e=208,name:n="",value:a="",dir:c=1}={}){let i=new je(t,e,u),{m:l,g:p,d:y,wm:m}=i,M=i.rand(-.025,.025),x=e/2,v=e*.74,S=26,E=t-120,U=t-22,q=Math.cos(M),B=Math.sin(M),V=([T,X])=>{let ft=T-t/2,gt=X-x,Bt=t/2+ft*q-gt*B,W=x+ft*B+gt*q;return[c>0?Bt:t-Bt,W]},Z=[];for(let T=0;T<=12;T++)Z.push([S+(E-S)*T/12,x-v/2+i.rand(-1.5,1.5)]);Z.push([U,x]);for(let T=12;T>=0;T--)Z.push([S+(E-S)*T/12,x+v/2+i.rand(-1.5,1.5)]);Z.push([S-6,x+i.rand(-8,8)]);let $=Z.map(V);m0(l,$),y.globalAlpha=.55,y.lineWidth=1.6;for(let T=0;T<4;T++){let X=x+(T-1.5)*v*.22;y.beginPath(),y.moveTo(...V([S+10,X])),y.lineTo(...V([E-30,X+i.rand(-3,3)])),y.stroke()}y.globalAlpha=1,p.lineWidth=9,p.beginPath(),$.forEach((T,X)=>X?p.lineTo(...T):p.moveTo(...T)),p.closePath(),p.stroke();let ht=E-34,Tt=e*.34;m.font=`800 ${Tt}px Syne, sans-serif`;let st=a?m.measureText(a).width:0,ut=e*.34,_=()=>{m.font=`600 ${ut}px "Inter Tight", system-ui, sans-serif`,"letterSpacing"in m&&(m.letterSpacing=`${(ut*.06).toFixed(1)}px`)};_();let g=ht-st-36-(S+44);for(;m.measureText(n).width>g&&ut>18;)ut-=2,_();m.save(),m.translate(t/2,x),m.rotate(c>0?M:-M),m.translate(-t/2,-x);let P=c>0?S+44:t-ht;return m.textBaseline="middle",m.textAlign="left",m.fillText(n,P,x+ut*.04),a&&("letterSpacing"in m&&(m.letterSpacing="0px"),m.font=`800 ${Tt}px Syne, sans-serif`,m.textAlign="right",m.fillText(a,c>0?ht:t-S-48,x+Tt*.03)),m.restore(),i.pack()}var Ve=4;var wo=1.6;var It=6,$e=`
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
`,he=`
  uniform vec4 uLights[${It}]; // place, and strength: below zero it is the forest's own green light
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
`,fe=`
  uniform sampler2D uNoise;
  float soft(vec2 p) { return texture2D(uNoise, p / ${Pe.toFixed(1)}).r; }
  float fine(vec2 p) { return texture2D(uNoise, p / ${(Pe*16).toFixed(1)}).g; }
`,ze=`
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
    if (uLit > 0.0) for (int i = 0; i < ${It}; i++) {
      vec3 d = uLights[i].xyz - p;
      float k = uLights[i].w / (1.0 + dot(d, d) * falloff);
      acc += vec2(max(k, 0.0), max(-k, 0.0));
    }
    return acc;
  }
`,bo=`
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
`,Mo=`
  uniform sampler2D map;
  uniform sampler2DArray uSkins; // bark, rock, leaves (tiles.js)
  uniform float uSkin;      // what the red layer holds: 0 lamplight, 1 a surface and its lean, 2 a lean only
  uniform float uRimPx;
  uniform vec3 uBase;
  uniform vec3 uMoon;
  ${he}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vP1;
  varying vec4 vP2;
  varying vec2 vSkin;
  ${fe}
  ${ze}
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
        vec4 sk = texture(uSkins, vec3(vSkin / ${wo.toFixed(1)}, kind));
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
    if (uLit > 0.0) for (int i = 0; i < ${It}; i++) {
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
`,ko=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); } // at the far limit, behind everything
`,To=`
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
  ${he}
  varying vec2 vUv;
  ${$e}
  ${fe}
  ${ze}
  float cloudy(vec2 p) { return textureLod(uNoise, p / ${Pe.toFixed(1)}, 0.0).r; }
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
`,Ao=`
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`,So=`
  uniform sampler2DArray uEarth; // the path, the forest floor (tiles.js)
  uniform vec3 uGround;
  uniform vec3 uPath;
  uniform vec3 uMoon;
  ${he}
  varying vec3 vWorld;
  varying float vDepth;
  float pathX(float z) { return 2.2 * sin(z * 0.045) + 1.2 * sin(z * 0.11 + 1.3); }
  ${fe}
  ${ze}
  void main() {
    vec2 q = vWorld.xz;
    float dx = abs(vWorld.x - pathX(vWorld.z));
    // Two surfaces, each a height map with its own lean, tone and top layer. Turned against each other
    // and broken up by broad noise, so the eye never catches them repeating.
    vec4 P = texture(uEarth, vec3(q / ${Ve.toFixed(1)}, 0.0));
    vec4 F = texture(uEarth, vec3(vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6) / ${(Ve*.9).toFixed(1)}, 1.0));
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
    if (uLit > 0.0) for (int i = 0; i < ${It}; i++) {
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
`,Ye=`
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
`,Eo=`
  uniform float uOpacity;
  uniform float uFace;      // 1 face-on; fades as the walker sees the bank edge-on
  uniform float uSeed;
  ${he}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${fe}
  ${ze}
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
`,Po=`
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uCamZ;
  uniform float uScale;
  uniform float uNight;
  varying float vA;
  ${$e}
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
`,zo=`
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
`,Fo=`
  uniform float uSeed;
  uniform float uShaft;
  uniform float uFace;
  uniform vec3 uSun;
  ${he}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${fe}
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
`,Ro=`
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
`,Co=`
  uniform vec3 uGlow;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(mix(uGlow, vec3(0.75, 1.0, 0.85), 0.35), smoothstep(0.5, 0.15, d) * vA);
  }
`,Fe=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,Lo=`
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
`,_o=Fe,Uo=`
  uniform float uTime;
  uniform vec3 uWarm;
  uniform vec3 uEmber;
  uniform float uFire;      // 0 unlit, 1 burning in full; also fades with the fog
  varying vec2 vUv;
  ${$e}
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
`,Do=`
  varying vec2 vUv;
  varying float vY;
  void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vY = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }
`,No=`
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vY;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float g = exp(-d * d * 4.0) * 0.4 + exp(-d * 11.0) * 0.3;
    gl_FragColor = vec4(uColor, g * uIntensity * smoothstep(1.0, 0.6, d) * smoothstep(0.0, 1.1, vY));
  }
`,Io=Fe,Oo=`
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
`;var ue=u=>2.2*Math.sin(u*.045)+1.2*Math.sin(u*.11+1.3),Re=u=>new L((u>>16&255)/255,(u>>8&255)/255,(u&255)/255),D=(u,t,e)=>new L(u,t,e),K={warm:Re(16691602),ember:Re(12080431),glow:Re(111468)},rt=[{id:"arrival",cam:9,look:0,night:0},{id:"lookout",cam:-15,look:3.4,night:.16},{id:"grove",cam:-41,look:2.2,lookPortrait:3.6,night:.36},{id:"sapling",cam:-69,look:1.3,night:.56},{id:"workshop",cam:-92,look:-2.4,night:.74},{id:"trails",cam:-117,look:1.8,night:.9},{id:"campfire",cam:-141,look:.4,night:1}],Bo=u=>{if(u>=rt[0].cam)return 0;for(let t=0;t<rt.length-1;t++){let e=rt[t],n=rt[t+1];if(u>=n.cam)return e.night+(n.night-e.night)*((e.cam-u)/(e.cam-n.cam))}return 1},de=[{n:0,top:5076372,mid:14464160,horizon:16758908,halo:16759668,fog:7174778,fogLow:9538166,scatter:D(.46,.25,.08),density:.018,base:1124122,sky:D(.026,.055,.054),moon:16761722,lx:.95,ly:.32,ground:1779479,path:6309426,ridge0:13346444,ridge1:10849916,ridge2:8552304,exposure:1,contrast:.32,saturation:1,glow:.55,rays:.5,lift:D(0,.014,.018),gain:D(1.03,.99,.96)},{n:.16,top:3890812,mid:14064258,horizon:16753254,halo:16754275,fog:6056560,fogLow:8221544,scatter:D(.46,.21,.07),density:.021,base:992029,sky:D(.024,.048,.056),moon:16757364,lx:.95,ly:.35,ground:1516313,path:5389617,ridge0:12091244,ridge1:8745323,ridge2:6317412,exposure:1.02,contrast:.32,saturation:1,glow:.6,rays:.5,lift:D(0,.014,.022),gain:D(1.04,.99,.95)},{n:.36,top:3229023,mid:12421756,horizon:16754808,halo:16752496,fog:4542300,fogLow:6971232,scatter:D(.36,.17,.08),density:.026,base:859164,sky:D(.022,.04,.054),moon:16756876,lx:.95,ly:.4,ground:1187098,path:3945262,ridge0:7298923,ridge1:5198431,ridge2:3951191,exposure:1.05,contrast:.32,saturation:.96,glow:.95,rays:.3,lift:D(0,.012,.022),gain:D(1.04,.99,.96)},{n:.56,top:1190470,mid:3495290,horizon:9210520,halo:12089962,fog:2178642,fogLow:3364460,scatter:D(.12,.09,.09),density:.029,base:464155,sky:D(.014,.034,.054),moon:9682134,lx:.8,ly:.6,ground:529176,path:2239539,ridge0:3427430,ridge1:2572630,ridge2:1980231,exposure:1.08,contrast:.32,saturation:.94,glow:1.6,rays:0,lift:D(0,.01,.022),gain:D(1,1,1.02)},{n:.74,top:464170,mid:1323596,horizon:3103340,halo:10256248,fog:1060414,fogLow:1721940,scatter:D(.09,.12,.13),density:.03,base:331540,sky:D(.01,.028,.042),moon:10471122,lx:.76,ly:.66,ground:331539,path:1581864,ridge0:1785422,ridge1:1455170,ridge2:1059382,exposure:1.1,contrast:.32,saturation:.95,glow:1.9,rays:.4,lift:D(0,.012,.02),gain:D(1.03,1,.98)},{n:.9,top:200215,mid:930618,horizon:2118485,halo:9402984,fog:797488,fogLow:1392703,scatter:D(.045,.075,.07),density:.031,base:265486,sky:D(.008,.028,.032),moon:10144706,lx:.73,ly:.69,ground:265227,path:1383966,ridge0:1523520,ridge1:1193013,ridge2:862507,exposure:1.1,contrast:.32,saturation:.95,glow:1.9,rays:.35,lift:D(0,.014,.016),gain:D(1.04,1,.96)},{n:1,top:67339,mid:466464,horizon:1524286,halo:8810586,fog:598304,fogLow:1061937,scatter:D(.03,.08,.065),density:.033,base:199690,sky:D(.005,.022,.021),moon:8830894,lx:.72,ly:.7,ground:198920,path:1251863,ridge0:1126959,ridge1:928296,ridge2:663583,exposure:1.1,contrast:.34,saturation:1,glow:1.9,rays:0,lift:D(0,.012,.012),gain:D(1.05,1,.94)}].map(u=>Object.fromEntries(Object.entries(u).map(([t,e])=>[t,typeof e=="number"&&e>2?Re(e):e]))),R=Object.fromEntries(Object.entries(de[0]).map(([u,t])=>[u,t.clone?t.clone():t])),Xo=[{id:"onboarding",name:"Host Onboarding",value:"$3.4M",impact:3.4,url:"/case-studies/host-onboarding.html",dx:6.2,z:-60},{id:"dashboard",name:"Host Dashboard",value:"$1.5M",impact:1.5,url:"/case-studies/host-dashboard.html",dx:9.4,z:-54.5},{id:"lifecycle",name:"Lifecycle Email",value:"$1.2M",impact:1.2,url:"/case-studies/lifecycle-campaigns.html",dx:13,z:-63},{id:"payinfull",name:"Pay-in-Full",value:"$4M",impact:4,url:"/case-studies/pay-in-full.html",dx:7.4,z:-69},{id:"claims",name:"Inspection & Claims",value:"$500K",impact:.5,url:null,dx:16,z:-58}],Go=[...Xo.filter(u=>u.url).sort((u,t)=>t.impact-u.impact).map(u=>({id:u.id,name:u.name,value:u.value,url:u.url,tree:u.id})),{id:"all",name:{de:"Alle Projekte",fr:"Tous les projets"}[document.documentElement.lang]||"All the work",value:"",url:"/work.html",tree:null}],Qt={dx:2.6,z:-47.5},Ce=typeof MessageChannel<"u"?new MessageChannel:null,Ke=[];Ce&&(Ce.port1.onmessage=()=>Ke.shift()?.());var qo=performance.now(),v0=()=>performance.now()-qo<30?Promise.resolve():new Promise(u=>{Ke.push(()=>{qo=performance.now(),u()}),Ce?Ce.port2.postMessage(0):setTimeout(()=>Ke.shift()?.(),0)}),Ze=new URL("./forest-paint.js",import.meta.url);Ze.search=new URL(import.meta.url).search;function x0(u,t){if(!u.length||typeof Worker>"u"||typeof OffscreenCanvas>"u")return Promise.reject();let e=navigator.hardwareConcurrency||2,n=Math.max(1,Math.min(e>=8?5:3,e-1));return new Promise((a,c)=>{let i=new Array(u.length),l=[],p=0,y=u.length,m=!1,M=()=>{m||(m=!0,l.forEach(v=>v.terminate()),c())},x=v=>{if(p<u.length){let S=p++;v.postMessage({i:S,job:u[S]})}};for(let v=0;v<n;v++){let S;try{S=new Worker(Ze)}catch{return M()}l.push(S),S.onerror=M,S.onmessage=({data:E})=>{if(E.error)return M();i[E.i]=E.pk,t(),--y===0?(l.forEach(U=>U.terminate()),a(i)):x(S)},x(S)}})}var y0=()=>new Promise((u,t)=>{let e=document.createElement("script");e.src=Ze,e.onload=()=>u(window.forestPainters),e.onerror=t,document.head.append(e)});async function jo({quality:u=1,onProgress:t=()=>{},note:e=()=>{}}={}){let n=[],a=o=>(n.push(o),o),c=Jt(2026),i=(o,r)=>o+(r-o)*c(),l=o=>Math.round(o*u),p={uTime:{value:0},uLights:{value:Array.from({length:It},()=>new Te)},uLit:{value:0},uNoise:{value:null},uSkins:{value:null},uWarm:{value:K.warm},uGlow:{value:K.glow},uFog:{value:R.fog},uFogLow:{value:R.fogLow},uFogDensity:{value:.031},uScatter:{value:R.scatter},uSky:{value:R.sky},uCam:{value:new L},uSunDir:{value:new L(0,0,-1)},uFacing:{value:new L(0,0,1)},uNight:{value:0},uLightDir:{value:new L(.72,.7,0)},uBill:{value:0},uBillRight:{value:new L(1,0,0)}},y=u<1?512:1024,m={noise:["paintNoise",137,{W:512}],path:["paintPath",151,{S:y}],floor:["paintFloor",152,{S:y}],bark:["paintBark",153,{S:y/2}],stone:["paintStone",154,{S:y/2}],leaves:["paintLeaves",155,{S:y/2}],gnarledA:["paintGnarled",11,{W:l(1024),H:l(1536),glow:.55}],gnarledB:["paintGnarled",29,{W:l(1024),H:l(1536),glow:.3}],gnarledEyes:["paintGnarled",29,{W:l(1024),H:l(1536),glow:.3,hollowEyes:!0}],gnarledC:["paintGnarled",47,{W:l(1024),H:l(1536),glow:.8,crown:.8}],groveA:["paintGnarled",83,{W:l(1024),H:l(1536),glow:1,roots:1.4,crown:.9}],groveB:["paintGnarled",97,{W:l(1024),H:l(1536),glow:1,roots:1.3,crown:1}],cedarA:["paintCedar",5,{W:l(640),H:l(1536)}],cedarB:["paintCedar",17,{W:l(640),H:l(1536)}],cedarC:["paintCedar",23,{W:l(512),H:l(1280)}],deadA:["paintDead",31,{W:l(768),H:l(1280)}],deadB:["paintDead",61,{W:l(640),H:l(1152)}],fernA:["paintFern",3,{W:l(1024),H:l(768)}],fernB:["paintFern",9,{W:l(1024),H:l(768),glow:1}],grassA:["paintGrass",7,{W:l(2048),H:l(512)}],grassB:["paintGrass",13,{W:l(2048),H:l(512),spores:.06}],tuftA:["paintTuft",19,{W:l(512),H:l(384)}],tuftB:["paintTuft",103,{W:l(512),H:l(384)}],fungi:["paintFungi",107,{W:l(512),H:l(320)}],rocksA:["paintRocks",21,{W:l(768),H:l(384)}],rocksB:["paintRocks",37,{W:l(768),H:l(384),moss:.8}],signpost:["paintSignpost",41,{W:l(640),H:l(1024)}],cabin:["paintCabin",43,{W:l(1024),H:l(896)}],lookout:["paintLookout",53,{W:l(1408),H:l(1152)}],sapling:["paintSapling",59,{W:l(512),H:l(768)}],figure:["paintFigure",67,{W:l(448),H:l(1536)}],hand:["paintHand",71,{W:l(640),H:l(384)}],post:["paintLanternPost",73,{W:l(320),H:l(896)}],waypost:["paintWaypost",79,{W:l(512),H:l(1024)}],campfire:["paintCampfire",89,{W:l(1024),H:l(512)}],hollow:["paintHollow",113,{W:l(1024),H:l(640)}],saucer:["paintSaucer",127,{W:l(512),H:l(320)}]};await Promise.race([Promise.all([document.fonts?.load('600 64px "Inter Tight"'),document.fonts?.load("800 64px Syne")]),new Promise(o=>setTimeout(o,2500))]).catch(()=>{}),Go.forEach((o,r)=>{m["board"+r]=()=>yo(101+r*7,{W:l(1152),H:l(208),name:o.name.toUpperCase(),value:o.value,dir:1})});let M={},x=Object.keys(m),v=performance.now(),S=0,E=()=>t(Math.min(1,++S/x.length)),U=null,q=async o=>{let r=m[o];M[o]=typeof r=="function"?r():(U||(U=await y0()))[r[0]](...r.slice(1)),E(),await v0()},B=x.filter(o=>Array.isArray(m[o])),V=await x0(B.map(o=>m[o]),()=>E()).catch(()=>null);V&&B.forEach((o,r)=>{M[o]=V[r]});for(let o of x)M[o]||await q(o);console.info(`[forest] painted ${x.length} textures in ${Math.round(performance.now()-v)}ms${V?" (workers)":""}`);let Z=p.uNoise.value={w:M.noise.w,h:M.noise.h,data:M.noise.data,repeat:!0},$=(o,r)=>{let{w:h,h:f}=M[o[0]],w=new Uint8Array(h*f*4*o.length);return o.forEach((A,it)=>{w.set(M[A].data,it*h*f*4),delete M[A]}),{w:h,h:f,data:w,layers:o.length,repeat:!0,aniso:r}},ht=$(["path","floor"],4),Tt=p.uSkins.value=$(["bark","stone","leaves"],4),st={},ut=(o,r=5)=>{if(st[o])return st[o];let h=M[o];return st[o]={key:o,pk:h,tex:{w:h.w,h:h.h,data:h.data},rimPx:r,items:[]},h.data=null,st[o]},_=(o,r,h,f,w,A={})=>{let it=ut(o,A.rimPx),Et={x:r,y:h,z:f,h:w,w:w*it.pk.aspect,shade:A.shade??i(.78,1.22),seed:A.seed??c(),sway:A.sway??1,emit:A.emit??0,opacity:A.opacity??1,flip:A.flip??(c()<.5?-1:1),glow:A.glow??1,rim:A.rim??1,g:it,index:it.items.length};return it.items.push(Et),Et},g=(o,r)=>{let[h,f]=o.g.pk.anchors[r];return new L(o.x+(h-.5)*o.w*o.flip,o.y+f*o.h,o.z+.02)},P=(o,r)=>ue(r)+o,T=[{x:P(0,4),z:4,r:12},{x:P(6.5,-25),z:-25,r:6},{x:P(8,-60),z:-60,r:9.5},{x:P(2.6,-79),z:-79,r:4.5},{x:P(-7.5,-104),z:-104,r:7.5},{x:P(3.3,-126),z:-126,r:3.4},{x:P(16,-160),z:-160,r:19},{x:P(.5,-150),z:-150,r:6.5}],X=(o,r,h=0)=>T.every(f=>Math.hypot(o-f.x,r-f.z)>f.r+h),ft=o=>{let r=c()*o.reduce((h,f)=>h+f[1],0);for(let[h,f]of o)if((r-=f)<=0)return h;return o[0][0]},gt={gnarledA:[15,24],gnarledB:[14,22],gnarledC:[13,20],cedarA:[22,34],cedarB:[20,30],cedarC:[16,26],deadA:[9,15],deadB:[8,13]},Bt=o=>o.startsWith("gnarled")?5:o.startsWith("dead")?4:6,W=o=>o==="gnarledC"?1.2:1,Pt=-72,Ht=(o,r)=>o==="gnarledB"&&r<Pt?"gnarledEyes":o;for(let o=24;o>-200;o-=i(3.4,5.6))for(let r of[-1,1]){let h=o>-45?.25:1,f=ft([["gnarledA",3],["gnarledB",2],["gnarledC",2],["cedarC",1],["deadA",1.4*h],["deadB",1.2*h]]),w=i(Bt(f),Bt(f)+4.5),A=o+i(-1.2,1.2),it=P(r*w,A);X(it,A,1)&&_(Ht(f,A),it,0,A,i(...gt[f]),{glow:W(f)})}for(let o=24;o>-215;o-=i(2.6,4.4))for(let r of[-1,1]){let h=ft([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1.5],["gnarledB",1],["deadA",.6]]),f=o+i(-1,1),w=P(r*i(9.5,22),f);X(w,f,2)&&_(Ht(h,f),w,0,f,i(...gt[h])*.68,{rim:.8})}for(let o=14;o>-235;o-=i(2,3.4))for(let r of[-1,1]){let h=ft([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1]]),f=o+i(-1,1),w=P(r*i(22,46),f);X(w,f,3)&&_(h,w,0,f,i(...gt[h])*.55,{rim:.6,sway:.5})}for(let o=0;o<26;o++){let r=i(-162,-182),h=ft([["cedarA",2],["gnarledA",2],["gnarledB",1],["cedarB",2]]);_(h,P(i(-14,14),r),0,r,i(...gt[h]))}for(let o=22;o>-172;o-=i(1.1,2.4))for(let r of[-1,1]){if(c()<.25)continue;let h=i(2.3,6.5),f=o+i(-.5,.5),w=P(r*h,f);X(w,f,.5)&&(h<4.5&&rt.some(A=>f<A.cam&&f>A.cam-7)||_(c()<.3?"fernB":"fernA",w,0,f,i(.8,1.3)+h*.14,{glow:1,rim:.9}))}for(let o=22;o>-172;o-=i(2.2,3.6))for(let r of[-1,1]){let h=i(.8,1.5),f=o+i(-.4,.4),w=h*4;_(c()<.3?"grassB":"grassA",P(r*(i(1.25,1.9)+w/2),f),0,f,h,{glow:1.2,rim:.45})}for(let o=18;o>-165;o-=i(5,11)){let r=c()<.5?-1:1,h=o,f=P(r*i(2.6,10),h);X(f,h,-1)&&_(c()<.5?"rocksA":"rocksB",f,0,h,i(.9,2.4),{glow:1})}let zt=[],C=(o,r,h={})=>{let f={pos:o,base:r,lit:h.lit??0,target:h.lit??0,seed:c()*100,ignite:h.ignite??null,flick:h.flick??1,item:h.item,halo:null};return zt.push(f),f},yt=Ee(),Ft=Ee(.5),pt=[],vt=(o,r,h,f)=>{let w=a(new ct(yt,new lt({uniforms:{uColor:{value:h},uIntensity:{value:0}},vert:Do,frag:No,blend:"add"}),5));w.position.copy(o),w.scale.set(r,r,1),pt.push(w);let A={mesh:w,light:f,size:r};return f&&(f.halo=A),A},Rt=1;for(let o=-1;o>-150;o-=7.6){if(Math.abs(o-Qt.z)<3.5||Math.abs(o+79)<3.5||o<-140){Rt=-Rt;continue}let r=Math.abs(o+126)<3.5?-127.6:Math.abs(o+16.2)<1?-13.3:o,h=2.3*Rt,f=_("post",P(h,r),0,r,2.9,{flip:-Rt,sway:.15,glow:0,shade:1,rim:.4}),w=g(f,"lantern"),A=C(w,1,{ignite:r,item:f});vt(w,2.6,K.warm,A),Rt=-Rt}_("lookout",P(8.5,-24),0,-24,3.9,{flip:-1,sway:0,glow:1});let Ct={};Xo.forEach((o,r)=>{let h=7+o.impact*5.2,f=P(o.dx,o.z),w=_(r%2?"groveB":"groveA",f,0,o.z,h,{glow:2.2,shade:.9,flip:r%2?-1:1}),A=C(new L(f,.5,o.z+.6),-.9,{lit:.55});vt(new L(f,.5,o.z+.4),3.5+o.impact*1.2,K.glow,A),Ct[o.id]={tree:w,root:A}});let te=P(Qt.dx,Qt.z),pe=_("waypost",te,0,Qt.z,4.1,{flip:1,sway:0,shade:1.05,glow:1,rim:.8}),d=g(pe,"lantern"),k=C(d.clone().add(new L(0,0,.35)),1.35,{ignite:Qt.z+4,item:pe});vt(d,2.4,K.warm,k);let z=.44,N=.09,H=3.12-z,tt=Go.map((o,r)=>{let h="board"+r,f=z*M[h].aspect,w=_(h,te+f*.41,H-r*(z+N),Qt.z+.04+r*.002,z,{flip:1,sway:0,shade:1.15,emit:0,glow:0,rim:.7});return{...o,item:w,w:f,lit:0,hover:0,start:null,rect:null,link:o.tree?Ct[o.tree]:null}}),J=null,wt=_("sapling",P(2.7,-79),0,-79,3.3,{glow:1.6,shade:.9,flip:1}),ee=C(new L(wt.x,1.6,wt.z+.3),-2.2,{lit:1});ee.boost=1.35,vt(new L(wt.x,1.5,wt.z+.1),6,K.glow,ee);let bt=_("cabin",P(-7.6,-104),0,-104,7,{flip:1,sway:0,shade:1,emit:1}),oe=g(bt,"window");vt(oe,4.5,K.warm,C(oe.clone().add(new L(0,0,1.2)),1.7,{ignite:-101,item:bt}));let me=g(bt,"lantern");vt(me,1.6,K.warm,C(me.clone().add(new L(0,0,.5)),.7,{ignite:-101}));let Gt=-94.5,ge=P(-5.2,Gt),ne=_("gnarledEyes",ge,0,Gt,15,{flip:1,glow:.8}),ae=g(ne,"t20"),At=ae.x+ne.g.pk.anchors.w20[0]*ne.w*.5,mt=_("hand",At+.85,ae.y-.62,Gt-.06,1.25,{flip:-1,sway:0,shade:.8,rim:1.2}),et={item:mt,baseX:mt.x,t:0,gone:!1};_("signpost",P(3.3,-126),0,-126,3.6,{flip:1,sway:0,shade:1.1});let Mt=P(.6,-150);_("campfire",Mt,0,-150,1.06,{flip:1,sway:0,shade:1,emit:1}),_("rocksA",Mt-2.6,0,-149.2,.9,{flip:1}),_("rocksB",Mt+2.8,0,-150.6,1,{flip:-1});let Lt=C(new L(Mt,.9,-149.6),4.6,{ignite:-120,flick:2.2});vt(new L(Mt,.8,-149.9),6.5,K.warm,Lt);let xt=a(new ct(Ft,new lt({uniforms:{uTime:p.uTime,uWarm:{value:K.warm},uEmber:{value:K.ember},uFire:{value:0}},vert:_o,frag:Uo,blend:"add"}),6));xt.position.set(Mt,.12,-149.95),xt.scale.set(1.5,1.75,1),pt.push(xt);let St=-116,Je=_("figure",P(10.5,St),0,St,7.2,{flip:1,sway:.2,shade:.7,opacity:0,glow:1.6,rim:.7}),qt={item:Je,op:0,gone:!1},_t=Jt(4242),ot=(o,r)=>o+(r-o)*_t(),ve=(o={})=>({shade:ot(.8,1.15),seed:_t(),flip:_t()<.5?-1:1,...o}),re={dx:10.5,z:-88},xe=_("hollow",P(re.dx,re.z),0,re.z,3.4,{flip:1,sway:0,shade:.85,seed:.37,glow:.9,rim:.9}),Vt=g(xe,"mouth"),Zo=g(xe,"mouthTop"),Jo=vt(Vt.clone().add(new L(0,-.2,.35)),3.4,K.glow,null);for(let o of Object.values(st))if(o.key!=="hollow")for(let r of o.items)r.z>re.z-1.2&&r.z<re.z+7&&Math.abs(r.x-xe.x)<3.2+r.w*.2&&(r.opacity=0);for(let o=0;o<70;o++){let r=ot(25,58),h=ot(-34,34),f=["cedarA","cedarB","gnarledA","gnarledC","cedarC","deadA"][Math.floor(_t()*6)];_(f,P(h,r),0,r,ot(...gt[f])*(Math.abs(h)>14?.7:1),ve({rim:.8}))}for(let o=26;o<40;o+=ot(1.4,2.6))for(let r of[-1,1]){let h=o+ot(-.5,.5),f=ot(2.3,7);_(_t()<.3?"fernB":"fernA",P(r*f,h),0,h,ot(.8,1.3)+f*.14,ve({glow:1,rim:.9}))}for(let o=21;o>-166;o-=ot(.7,1.5))for(let r of[-1,1]){if(_t()<.22)continue;let h=o+ot(-.3,.3);_(_t()<.5?"tuftA":"tuftB",P(r*ot(1.15,2.1),h),-.01,h,ot(.2,.46),ve({rim:.45,sway:1.6}))}for(let o=-34;o>-166;o-=ot(3.5,8)){let r=_t()<.5?-1:1,h=o,f=P(r*ot(1.5,3.4),h);Math.abs(h+79)<3||Math.abs(h+150)<4||_("fungi",f,-.01,h,ot(.2,.42),ve({glow:1.2,rim:.5,sway:0}))}let Ut={dx:-3.6,z:19.5,y:2.7},G=_("saucer",P(Ut.dx,Ut.z),Ut.y,Ut.z,.95,{flip:1,sway:0,shade:1,seed:.81,emit:0,glow:1.6,rim:1,opacity:0}),$t={item:G,baseX:G.x,hover:0,rise:0,gone:!1},Qe=vt(new L(G.x,Ut.y+.3,Ut.z+.2),2.2,K.glow,null),ye=a(new ct(Ee(-.5),new lt({uniforms:{uTime:p.uTime,uIntensity:{value:0},uGlow:{value:K.glow}},vert:Io,frag:Oo,blend:"add"}),6));pt.push(ye);let We=[];for(let o of Object.values(st)){let r=o.key,h=/^(gnarled|grove)/.test(r)?.11:/^cedar/.test(r)?.1:/^dead/.test(r)?.07:r==="cabin"?.36:r==="lookout"?.3:/^rocks/.test(r)?.28:r==="campfire"?.5:/^(waypost|signpost|post)$/.test(r)?.12:0;if(h)for(let f of o.items)f.opacity===0||/^rocks/.test(r)&&f.h<1.2||We.push({x:f.x,z:f.z,r:Math.max(.3,f.w*h)})}let He=o=>{let r=o.g.matrix.data,h=o.index*16;r[h]=o.w*o.flip,r[h+5]=o.h,r[h+10]=1,r[h+12]=o.x,r[h+13]=o.y,r[h+14]=o.z,r[h+15]=1};for(let o of Object.values(st)){let r=o.items.length;o.matrix={data:new Float32Array(r*16),size:16,step:1,live:!0},o.a1={data:new Float32Array(r*4),size:4,step:1,live:!0},o.a2={data:new Float32Array(r*4),size:4,step:1,live:!0},o.items.forEach((f,w)=>{He(f),o.a1.data.set([f.shade,f.seed,f.sway,f.emit],w*4),o.a2.data.set([f.opacity,f.flip,f.glow,f.rim],w*4)});let h=a(new ct(vo(o.pk.hull).extend({instanceMatrix:o.matrix,aP1:o.a1,aP2:o.a2},r),new lt({uniforms:{...p,map:{value:o.tex},uRimPx:{value:o.rimPx},uSkin:{value:o.pk.skin||0},uBase:{value:R.base},uMoon:{value:R.moon}},vert:bo,frag:Mo,cutout:!0})));h.cull=!1}let to=(o,r,h)=>{o.data[r]!==Math.fround(h)&&(o.data[r]=h,o.dirty=!0)},Ue=(o,r,h)=>to(o.g.a1,o.index*4+r,h),Yt=(o,r,h)=>to(o.g.a2,o.index*4+r,h),eo=o=>{He(o),o.g.matrix.dirty=!0},oo=a(new ct(yt,new lt({uniforms:{...p,uCamRight:{value:new L(1,0,0)},uCamUp:{value:new L(0,1,0)},uCamFwd:{value:new L(0,0,-1)},uTanHalf:{value:new L(1,1,0)},uMoon:{value:R.moon},uSunH:{value:.12},uSunA:{value:1},uDusk:{value:1},uMoonA:{value:0},uSun:{value:R.moon},uTop:{value:R.top},uMid:{value:R.mid},uHorizon:{value:R.horizon},uHalo:{value:R.halo},uRidge0:{value:R.ridge0},uRidge1:{value:R.ridge1},uRidge2:{value:R.ridge2}},vert:ko,frag:To}),10));oo.cull=!1;let Qo=a(new ct(new jt({position:{data:new Float32Array([-130,0,-240,-130,0,60,130,0,-240,130,0,60]),size:3}},{index:{data:new Uint16Array([0,1,2,1,3,2])},count:6}),new lt({uniforms:{...p,uEarth:{value:ht},uGround:{value:R.ground},uPath:{value:R.path},uMoon:{value:R.moon}},vert:Ao,frag:So}),5));Qo.cull=!1;let se=[],no={...p,uSun:{value:R.moon},uShaft:{value:1}};for(let o=14;o>-62;o-=i(5,8)){let r=a(new ct(Ft,new lt({uniforms:{...no,uSeed:{value:c()},uFace:{value:1}},vert:Ye,frag:Fo,blend:"add"}),3));se.push(r),r.position.set(P(i(-7,7),o),-.5,o),r.scale.set(i(9,15),i(13,18),1)}for(let o=16;o>-200;o-=i(7,12)){let r=c()<.25,h=a(new ct(Ft,new lt({uniforms:{...p,uOpacity:{value:r?i(.12,.2):i(.3,.55)},uSeed:{value:c()},uFace:{value:1}},vert:Ye,frag:Eo,blend:"normal"}),2));h.position.set(P(i(-5,5),o),r?-.5:-.2,o),h.scale.set(i(28,46),r?i(9,14):i(2.4,4.5),1),se.push(h)}let De=u<1?150:240,ao=new Float32Array(De*3),ro=new Float32Array(De*4);for(let o=0;o<De;o++)ao.set([i(-11,11),i(.3,4.8),i(0,46)],o*3),ro.set([c(),c(),c(),c()],o*4);let Ne=new lt({uniforms:{uTime:p.uTime,uCamZ:{value:0},uScale:{value:800},uGlow:{value:K.glow},uNight:p.uNight},vert:Po,frag:zo,blend:"add"}),so=(o,r)=>new jt({position:{data:o,size:3},aSeed:{data:r,size:4}},{points:!0,count:o.length/3});a(new ct(so(ao,ro),Ne,8)).cull=!1;let Ie=170,io=new Float32Array(Ie*2*3),lo=new Float32Array(Ie*2*4);for(let o=0;o<Ie;o++){let r=i(-182,-222),h=P(i(-2,44),r),f=i(1.2,11),w=[c()*.95,c(),c(),c()];io.set([h-.11,f,r,h+.11,f,r],o*6),lo.set([...w,...w],o*8)}let Oe=new lt({uniforms:{uTime:p.uTime,uReveal:{value:0},uScale:{value:800},uGlow:{value:K.glow}},vert:Ro,frag:Co,blend:"add"}),co=a(new ct(so(io,lo),Oe,7));co.cull=!1;let ho=[];for(let o of[-86,-98,-112,-122,-134,-146]){let r=c()<.5?-1:1,h=a(new ct(yt,new lt({uniforms:{uOpen:{value:0},uAlpha:{value:0},uGlow:{value:K.glow}},vert:Fe,frag:Lo,blend:"add"}),9)),f=i(.42,.62);h.position.set(P(r*i(5,11),o),i(.45,2.3),o),h.scale.set(f,f/3,1),pt.push(h),ho.push({mesh:h,open:0,alpha:0,next:i(1,5),blink:0,gone:!1,shy:0})}let Q=new L,fo=p.uLights.value,Kt=[],we=0,Wo=o=>{let r=0;for(;r<de.length-2&&o>de[r+1].n;)r++;let h=de[r],f=de[r+1],w=Math.min(1,Math.max(0,(o-h.n)/(f.n-h.n)));for(let A in R)R[A].lerpVectors?R[A].lerpVectors(h[A],f[A],w):R[A]=h[A]+(f[A]-h[A])*w;p.uFogDensity.value=R.density,p.uLightDir.value.set(R.lx,R.ly,0)},nt=(o,r,h)=>{let f=Math.min(1,Math.max(0,(h-o)/(r-o)));return f*f*(3-2*f)},at=0,ie={x:.5,y:.5},Zt={lift:R.lift,gain:R.gain,rayTint:R.halo,sun:ie,exposure:1,contrast:0,saturation:1,glow:1,rays:0,edge:.6},dt=0,Be=!1,uo=new Set,Ho=o=>{uo.has(o)||(uo.add(o),e(o))},le=p.uBillRight.value,po=(o,r)=>[o.x+r*(1-dt)+le.x*r*dt,o.z+le.z*r*dt],be=(o,r)=>(Q.copy(o).project(r),{x:(Q.x*.5+.5)*innerWidth,y:(-Q.y*.5+.5)*innerHeight,z:Q.z,on:Q.z<1&&Math.abs(Q.x)<1&&Math.abs(Q.y)<1}),Xt=[{kind:"hollow",url:"/fun.html",hover:0,hit:null},{kind:"ufo",url:"/fun2.html",hover:0,hit:null}],Dt=null;function t0(o,r,h,f){p.uTime.value=o;let w=h.position.z;at=Bo(w),p.uNight.value=at,Wo(at);let A=oo.material.uniforms;A.uSunH.value=.13-.2*nt(0,.42,at),A.uSunA.value=1-nt(.36,.5,at),A.uDusk.value=1-nt(.42,.72,at),A.uMoonA.value=nt(.48,.75,at),no.uShaft.value=1-nt(.12,.34,at),Ne.uniforms.uCamZ.value=w;{let s=nt(.48,.7,at),b=Math.max(.01,A.uSunH.value-.008),F=.42-.27*s,O=b+(.26-b)*s,j=p.uSunDir.value.set(Math.sin(F)*Math.cos(O),Math.sin(O),-Math.cos(F)*Math.cos(O));p.uCam.value.copy(h.position);let Y=h.viewProj,kt=Y[3]*j.x+Y[7]*j.y+Y[11]*j.z;kt>.05&&(ie.x=(Y[0]*j.x+Y[4]*j.y+Y[8]*j.z)/kt*.5+.5,ie.y=(Y[1]*j.x+Y[5]*j.y+Y[9]*j.z)/kt*.5+.5);let o0=Math.max(Math.abs(ie.x-.5),Math.abs(ie.y-.5));Zt.rays=R.rays*(kt>.05?1-nt(.5,.9,o0):0)*(at<.5?1-nt(.3,.45,at):nt(.68,.76,at))}Zt.exposure=R.exposure,Zt.contrast=R.contrast,Zt.saturation=R.saturation,Zt.glow=R.glow;for(let s of zt)if(s.ignite!==null&&s.target===0&&w-s.ignite<24&&at>.26&&(s.target=1,s.delay=w-s.ignite>0?i(0,.5):0),s.target>s.lit){if((s.delay-=r)>0)continue;s.lit=Math.min(1,s.lit+r*(.9+c()*2)*(c()<.3?.2:1))}let it=nt(.2,.55,at);for(let s of zt){let b=.86+.08*Math.sin(o*7.3+s.seed)+.06*Math.sin(o*13.1+s.seed*2)*s.flick;if(s.now=s.base*s.lit*b*(s.boost??1)*(s.base<0?it:1),s.item&&Ue(s.item,3,s.lit*b*(s.boost??1)),s.halo){let F=Math.max(.5,-(s.halo.mesh.position.z-w)),O=Math.exp(-Math.pow(F*R.density,2));s.halo.mesh.material.uniforms.uIntensity.value=s.lit*b*O*(s.boost??1)*(.25+.75*nt(1,9,F))}}{let s=Math.max(0,w-xt.position.z);xt.material.uniforms.uFire.value=Lt.lit*Math.exp(-Math.pow(s*R.density*.8,2))}Kt.length=0,Q.set(h.position.x-h.world[8]*7,h.position.y,h.position.z-h.world[10]*7);for(let s of zt)s.far=s.pos.distanceToSquared(Q),(s.pos.x-h.position.x)*h.world[8]+(s.pos.z-h.position.z)*h.world[10]>4&&(s.far+=500),s.far/=Math.sqrt(Math.min(1,Math.abs(s.now)+.001)),s.now&&s.far<1300&&Kt.push(s);Kt.sort((s,b)=>s.far-b.far),p.uLit.value=Kt.length?1:0;let Et=Math.min(1300,Kt[It]?.far??1300);for(let s=0;s<It;s++){let b=Kt[s];b?fo[s].set(b.pos.x,b.pos.y,b.pos.z,b.now*nt(0,.25,1-b.far/Et)):fo[s].set(0,-100,0,0)}let I=h.world,mo=Math.tan(h.fov*Math.PI/360);if(A.uCamRight.value.set(I[0],I[1],I[2]),A.uCamUp.value.set(I[4],I[5],I[6]),A.uCamFwd.value.set(-I[8],-I[9],-I[10]),A.uTanHalf.value.set(mo*h.aspect,mo,0),p.uBill.value=dt,dt>0){le.set(I[0],0,I[2]).normalize(),p.uFacing.value.set(-le.z*dt,0,1-dt+le.x*dt).normalize();for(let O of pt)O.facing=h;let s=I[10]/(Math.hypot(I[8],I[10])||1),b=1+(nt(.25,.8,Math.abs(s))-1)*dt,F=1+(nt(.25,.8,s)-1)*dt;for(let O of se)O.material.uniforms.uFace.value=O.material.uniforms.uShaft?F:b;Be=!0}else if(Be){for(let s of pt)s.facing=null;p.uFacing.value.set(0,0,1);for(let s of se)s.material.uniforms.uFace.value=1;Be=!1}for(let s of se){let b=s.position,F=-((b.x-I[12])*I[8]+(b.y-I[13])*I[9]+(b.z-I[14])*I[10]),O=(Math.abs(I[8])*s.scale.x+Math.abs(I[9])*s.scale.y*2)/2,j=s.material.uniforms.uShaft;s.visible=F+O>1.2&&F-O<80&&(!j||j.value>.01)}for(let s of ho){let b=w-s.mesh.position.z;if(s.gone)s.alpha=Math.max(0,s.alpha-r*3);else{b<7.5&&b>-2&&(s.gone=!0);let j=b>7.5&&b<46&&w<Pt?1:0;s.alpha+=(j-s.alpha)*Math.min(1,r*.8),f&&s.screen&&Math.hypot(f.x-s.screen.x,f.y-s.screen.y)<70&&(s.shy=2.5),s.shy=Math.max(0,s.shy-r),s.next-=r,s.next<0&&(s.blink=.18,s.next=i(2.5,7)),s.blink=Math.max(0,s.blink-r)}let F=s.gone||s.shy>0||s.blink>0?0:1;s.open+=(F-s.open)*Math.min(1,r*(F?5:16)),s.mesh.material.uniforms.uOpen.value=s.open,s.mesh.material.uniforms.uAlpha.value=s.alpha*Math.exp(-Math.pow(Math.max(0,b)*.022,2)),Q.copy(s.mesh.position).project(h),s.screen={x:(Q.x*.5+.5)*innerWidth,y:(-Q.y*.5+.5)*innerHeight}}{let s=w-St;!qt.gone&&s<25&&(qt.gone=!0);let b=!qt.gone&&s<46&&w<Pt+2?1:0;qt.op+=(b-qt.op)*Math.min(1,r*(qt.gone?7:.6)),Yt(Je,0,qt.op)}{let s=w-Gt;if(!et.gone&&s<8&&(et.gone=!0),et.gone&&et.t<1){et.t=Math.min(1,et.t+r*1.4);let b=et.t*et.t*(3-2*et.t);mt.x=et.baseX-b*1.2,eo(mt),Yt(mt,0,1-b)}}w<-104&&(we=Math.min(1,we+r/7)),Oe.uniforms.uReveal.value=we;let Nt=null,go=(s,b,F)=>(Q.set(s,b,F).project(h),[(Q.x*.5+.5)*innerWidth,(-Q.y*.5+.5)*innerHeight,Q.z]);tt.forEach((s,b)=>{let F=s.item,O=po(F,-F.w/2),j=po(F,F.w/2),Y=go(O[0],F.y+F.h*.88,O[1]),kt=go(j[0],F.y+F.h*.12,j[1]);s.rect=Y[2]<1&&kt[2]<1?{x0:Y[0],y0:Y[1],x1:kt[0],y1:kt[1]}:null,s.start===null&&k.lit>.6&&(s.start=o+.35+b*.28,Ho("lanterns")),s.start!==null&&o>s.start&&(s.lit=Math.min(1,s.lit+r*1.6)),f&&s.lit>.5&&s.rect&&f.x>s.rect.x0&&f.x<s.rect.x1&&f.y>s.rect.y0&&f.y<s.rect.y1&&(Nt=s)}),!Nt&&J&&(Nt=tt.find(s=>s.id===J&&s.lit>.2)||null);for(let s of tt){let b=s===Nt?1:0;s.hover+=(b-s.hover)*Math.min(1,r*(b?10:5));let F=.95+.05*Math.sin(o*9+s.w);Ue(s.item,3,(.12+.58*s.lit+.32*s.hover)*F),Yt(s.item,2,s.hover*1.5),s.link&&(Yt(s.link.tree,2,2.2+s.hover*3.2),s.link.root.boost=1+s.hover*1.8)}let Me=h.position;{let s=Xt[0],b=be(Vt,h),F=be(Zo,h),O=Math.hypot(Me.x-Vt.x,Me.z-Vt.z);s.hit=b.z<1&&O<48?{x:b.x,y:b.y,r:Math.max(18,Math.hypot(F.x-b.x,F.y-b.y)*1.25)}:null;let j=.5+.5*Math.sin(o*.85),Y=Dt?.kind==="hollow"?Math.min(1,Dt.t/.9):0;Yt(xe,2,(.75+.35*j)*(1+s.hover*1.4)+Y*4);let kt=Math.exp(-Math.pow(Math.max(.5,O)*.028,2));Jo.mesh.material.uniforms.uIntensity.value=((.16+.12*j)*(.4+.6*at)+s.hover*.35+Y*1.2)*kt}{let s=Xt[1],b=nt(.35,.95,dt);Dt?.kind==="ufo"&&($t.rise+=r*(1.2+$t.rise*6)),G.y=Ut.y+Math.sin(o*1.1)*.14+$t.rise,G.x=$t.baseX+Math.sin(o*.37)*.12,eo(G),Yt(G,0,b),Ue(G,3,(.55+.45*Math.pow(.5+.5*Math.sin(o*2.6),2))*(1+s.hover*.5));let F=g(G,"beam");ye.position.copy(F),ye.scale.set(1.3,F.y,1),ye.material.uniforms.uIntensity.value=b*(.55+.2*Math.sin(o*1.7)+s.hover*.5+(Dt?.kind==="ufo"?2:0))*($t.rise>0?Math.max(0,1-$t.rise*.4):1),Qe.mesh.position.set(G.x,G.y+.35,G.z+.2),Qe.mesh.material.uniforms.uIntensity.value=b*(.35+s.hover*.4);let O=be(new L(G.x,G.y+G.h*.45,G.z),h),j=be(new L(G.x,G.y+G.h*.95,G.z),h),Y=Math.hypot(Me.x-G.x,Me.z-G.z);s.hit=b>.6&&O.z<1&&Y<36?{x:O.x,y:O.y,r:Math.max(26,Math.hypot(j.x-O.x,j.y-O.y)*1.9)}:null}Dt&&(Dt.t+=r);let e0=(s,b,F)=>s.hit&&Math.hypot(b-s.hit.x,F-s.hit.y)<s.hit.r;!Nt&&f&&(Nt=Xt.find(s=>e0(s,f.x,f.y))||null);for(let s of Xt){let b=s===Nt?1:0;s.hover+=(b-s.hover)*Math.min(1,r*(b?6:3))}for(let s of pt){let b=s.material.uniforms,F=b.uIntensity||b.uAlpha||b.uFire;s.visible=!F||F.value>.002}return co.visible=we>0,{hovered:Nt}}return{scene:n,update:t0,look:Zt,textures:[Z,ht,Tt,...Object.values(st).map(o=>o.tex)],pick(o,r){return tt.find(h=>h.lit>.5&&h.rect&&o>h.rect.x0&&o<h.rect.x1&&r>h.rect.y0&&r<h.rect.y1)||Xt.find(h=>h.hit&&Math.hypot(o-h.hit.x,r-h.hit.y)<h.hit.r)||null},setWander(o){dt=o},ufoSpot:{x:G.x,z:Ut.z},leave(o){Dt||(Dt={kind:o,t:0})},near(o,r){return Math.hypot(o-Vt.x,r-Vt.z)<1.7?Xt[0]:dt>.9&&Math.hypot(o-G.x,r-G.z)<1.6?Xt[1]:null},collide(o,r,h=.4){r=Math.min(24,Math.max(-157,r));let f=ue(r);o=f+Math.min(15,Math.max(-15,o-f));for(let w of We){let A=r-w.z;if(Math.abs(A)>w.r+h)continue;let it=o-w.x,Et=Math.hypot(it,A),I=w.r+h;Et<I&&Et>1e-4&&(o=w.x+it/Et*I,r=w.z+A/Et*I)}return[o,r]},focus(o){J=o},setSize(o,r,h){let f=o*r/(2*Math.tan(h*Math.PI/360));Ne.uniforms.uScale.value=f,Oe.uniforms.uScale.value=f},igniteNear(o){if(!(Bo(o)<=.26))for(let r of zt)r.ignite!==null&&o-r.ignite<24&&(r.target=1,r.delay=Math.max(0,o-r.ignite)*.09+.5)}}}var Vo=[1,.85,.72,.61,.52],w0=22,b0=1e3;function $o(){let u=0,t=null,e=0,n=0,a=0,c=0,i=6e3,l=0,p=0,y=!1,m=M=>{t=M,e=n=a=0};return{get scale(){return Vo[u]},pause(){t=null},frame(M,x){if(t===null||x>250)return m(M),!1;if(e++,a+=x,x>w0&&n++,M-t<b0||e<12)return!1;let v=a/e,S=n/e,E=u;return m(M),S>.35?(c=0,y&&(i=Math.min(i*2,12e4),y=!1),u===0&&(p=v),u>=3&&v>p*.92?(u=0,l=M,i=12e4,p=0,this.capped=M+6e4):u<Vo.length-1&&!(this.capped>M)&&u++,l=M+i):S<.04?(c++,y&&c>8&&(y=!1,i=6e3),u>0&&c>=3&&M>=l&&(u--,c=0,y=!0,l=M+3e3)):c=0,u!==E},capped:0}}var Le=(u,t,e)=>{let n=Math.min(1,Math.max(0,(e-u)/(t-u)));return n*n*(3-2*n)},M0=10,k0=6,Yo=5,Wt=(u,t,e)=>u+(t-u)*e,Ot=(u,t,e)=>Math.min(e,Math.max(t,u)),T0=(u,t,e)=>u+(((t-u)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)*e,Ko=new Set,_e=u=>{if(!Ko.has(u)){Ko.add(u);try{window.fieldNotes?.add(u)}catch{}}},A0=4.2,S0=1.7;async function j0(){let u=document.documentElement,t=document.getElementById("forest-canvas"),e=document.getElementById("forestLoading"),n=matchMedia("(max-width: 720px)").matches,a=matchMedia("(pointer: coarse)").matches,c=new Se(t),i=n||a?35e5:9e6,l=$o(),p=()=>{let d=Math.min(devicePixelRatio||1,2,Math.sqrt(i/(innerWidth*innerHeight)));return Math.max(d*l.scale,Math.min(d,.8))},y=new Ae(55,.1,160),m=await jo({quality:n||a?.7:1,onProgress:d=>{e&&e.style.setProperty("--p",d.toFixed(2))},note:_e}),M=[...document.querySelectorAll(".stop[data-stop]")],x=Object.fromEntries(rt.map(d=>[d.id,d])),v=[],S=()=>{v=M.map(d=>{let k=d.offsetTop,z=d.offsetHeight,N=x[d.dataset.stop],H=N&&innerWidth/innerHeight<.8&&N.lookPortrait!=null?{...N,look:N.lookPortrait}:N;return{el:d,h:z,s:k+z/2-innerHeight/2,stop:H}}).filter(d=>d.stop)},E=()=>{let d=innerWidth,k=innerHeight,z=p();l.pause(),c.setSize(d,k,z),y.setLens(d/k<.8?68:55,d/k),m.setSize(k,z,y.fov),S()};addEventListener("resize",E),E(),document.fonts?.ready.then(S),addEventListener("load",S);let U={z:rt[0].cam,look:0},q=(d,k)=>{if(d<=v[0].s)return k.z=v[0].stop.cam,k.look=v[0].stop.look,k;let z=v[v.length-1];if(d>=z.s)return k.z=z.stop.cam,k.look=z.stop.look,k;for(let N=0;N<v.length-1;N++){let H=v[N],tt=v[N+1];if(d>=H.s&&d<=tt.s){let J=Le(.18,.82,(d-H.s)/(tt.s-H.s));return k.z=Wt(H.stop.cam,tt.stop.cam,J),k.look=Wt(H.stop.look,tt.stop.look,J),k}}return k},B=d=>{let k=v.find(J=>Math.abs(J.stop.cam-d)<2);if(k)return k.s;let z=0,N=1/0,H=v[v.length-1].s,tt={z:0,look:0};for(let J=0;J<=H;J+=6){let wt=Math.abs(q(J,tt).z-d);wt<N&&(N=wt,z=J)}return z},V=d=>{v.length&&(q(d,U),v.forEach((k,z)=>{let N=d-k.s;k.d=N,k.so=1-Le(k.h*.14,k.h*.32,Math.abs(N)),z===0&&N<0&&(k.so=1),z===v.length-1&&N>0&&(k.so=1)}))},Z=()=>{for(let d of v){let k=1-Le(1.5,7,Math.abs(C.z-d.stop.cam)),z=Math.min(d.so??0,k);Math.abs((d.o??-1)-z)>.003&&(d.o=z,d.el.style.setProperty("--o",z.toFixed(3)),d.el.style.setProperty("--dy",d.d<0?"22px":"-22px"),d.el.classList.toggle("is-near",z>.5))}},$={x:-999,y:-999,nx:0,ny:0},ht={x:0,y:0};addEventListener("pointermove",d=>{$.x=d.clientX,$.y=d.clientY,$.nx=d.clientX/innerWidth*2-1,$.ny=d.clientY/innerHeight*2-1},{passive:!0});let Tt=null;document.addEventListener("click",d=>{g.on||d.target.closest("a, button, .stop-card, .forest-nav, .forest-hud, .field-notes")||_(m.pick(d.clientX,d.clientY))});let st=document.createElement("div");st.className="forest-fade",st.setAttribute("aria-hidden","true"),document.body.append(st);let ut=!1;function _(d){if(!(!d?.url||ut)){if(!d.kind){location.href=d.url;return}ut=!0,_e(d.kind),m.leave(d.kind),u.classList.add("forest-leaving","forest-leaving-"+d.kind),setTimeout(()=>{location.href=d.url},d.kind==="ufo"?1500:1200)}}addEventListener("pageshow",d=>{d.persisted&&ut&&location.reload()}),document.querySelectorAll("[data-board]").forEach(d=>{let k=()=>m.focus(d.dataset.board),z=()=>m.focus(null);d.addEventListener("pointerenter",k),d.addEventListener("pointerleave",z),d.addEventListener("focus",k),d.addEventListener("blur",z)});let g={on:!1,k:0,b:0,x:0,z:0,yaw:0,pitch:0,v:0,turn:0,dist:0},P=new Set,T={id:null,x0:0,y0:0,x:0,y:0,t0:0,moved:!1,mouse:!1,fwd:0,turn:0},X=document.getElementById("wanderToggle"),ft=document.getElementById("forestWhisper"),gt=0,Bt=(d,k=6e3)=>{ft&&(ft.textContent=d,ft.classList.add("is-on"),clearTimeout(gt),gt=setTimeout(()=>ft.classList.remove("is-on"),k))},W={x:0,y:0,z:0,yaw:0,ly:0};function Pt(d){if(!(d===g.on||ut)){if(g.on=d,d)g.x=W.x,g.z=W.z,g.yaw=W.yaw,g.pitch=W.ly-W.y,g.v=0,g.turn=0,u.classList.add("forest-wander"),_e("wander"),Bt(a?X.dataset.hintTouch:X.dataset.hint);else{u.classList.remove("forest-wander");let k=B(Ot(g.z,rt[rt.length-1].cam,rt[0].cam));scrollTo({top:k,behavior:"instant"}),V(k),C.z=Ot(g.z,rt[rt.length-1].cam,rt[0].cam),C.v=0,C.look=U.look,P.clear(),T.id=null,T.fwd=T.turn=0,ft?.classList.remove("is-on")}X&&(X.setAttribute("aria-pressed",String(d)),X.textContent=d?X.dataset.on:X.dataset.off)}}X?.addEventListener("click",()=>Pt(!g.on)),X&&(X.disabled=!1);let Ht={ArrowUp:"f",KeyW:"f",ArrowDown:"b",KeyS:"b",ArrowLeft:"l",KeyA:"l",ArrowRight:"r",KeyD:"r",ShiftLeft:"run",ShiftRight:"run"};addEventListener("keydown",d=>{if(!g.on||d.metaKey||d.ctrlKey||d.altKey||d.target.closest?.("input, textarea, select"))return;if(d.key==="Escape"){Pt(!1),X?.focus();return}let k=Ht[d.code];k&&(P.add(k),k!=="run"&&d.preventDefault())}),addEventListener("keyup",d=>{let k=Ht[d.code];k&&P.delete(k)}),addEventListener("blur",()=>P.clear()),t.addEventListener("pointerdown",d=>{if(!(!g.on||T.id!==null)){Object.assign(T,{id:d.pointerId,x0:d.clientX,y0:d.clientY,x:d.clientX,y:d.clientY,t0:performance.now(),moved:!1,mouse:d.pointerType==="mouse"});try{t.setPointerCapture(d.pointerId)}catch{}}}),t.addEventListener("pointermove",d=>{if(d.pointerId!==T.id)return;let k=d.clientX-T.x,z=d.clientY-T.y;if(T.x=d.clientX,T.y=d.clientY,Math.hypot(T.x-T.x0,T.y-T.y0)>8&&(T.moved=!0),T.mouse)g.yaw+=k*.0042,g.pitch=Ot(g.pitch-z*.006,-1.4,2.4);else if(T.moved){let N=T.x-T.x0,H=T.y-T.y0;T.fwd=Ot(-H/70,-1,1),T.turn=Ot(N/90,-1,1)}});let zt=d=>{d.pointerId===T.id&&(!T.moved&&performance.now()-T.t0<500&&d.type==="pointerup"&&_(m.pick(d.clientX,d.clientY)),T.id=null,T.fwd=T.turn=0)};t.addEventListener("pointerup",zt),t.addEventListener("pointercancel",zt);let C={z:rt[0].cam,v:0,look:0,dist:0},yt=new L,Ft=new L,pt=performance.now(),vt=pt,Rt=0,Ct=!0;V(scrollY),C.z=U.z,C.look=U.look,m.igniteNear(C.z);function te(d){if(!Ct)return;let k=d-pt,z=Math.min(.05,k/1e3);pt=d,l.frame(d,k)&&E();let N=(d-vt)/1e3;V(scrollY);{let At=U.z-C.z,mt=Math.abs(At),et=M0+Math.max(0,mt-32)*.5,Lt=Math.sign(At)*Math.min(et,Math.sqrt(2*Yo*mt),mt*6)-C.v,xt=(Math.sign(Lt)===Math.sign(C.v)||C.v===0?k0:Yo*1.6)*z;C.v+=Math.max(-xt,Math.min(xt,Lt)),mt<.005&&Math.abs(C.v)<.05&&(C.v=0,C.z=U.z);let St=C.v*z;C.z+=St,C.dist+=Math.abs(St)}C.look+=(U.look-C.look)*Math.min(1,z*1.6),Z(),ht.x+=($.nx-ht.x)*Math.min(1,z*2),ht.y+=($.ny-ht.y)*Math.min(1,z*2);let H=Math.sin(C.dist*1.9)*.035,tt=Math.sin(N*.35)*.04;yt.set(ue(C.z)+C.look*.18,1.62+H+tt,C.z);let J=C.z-9,wt=g.on?0:1;if(Ft.set(ue(J)+C.look+ht.x*(a?0:1.6)*wt+Math.sin(N*.21)*.25,1.75-ht.y*(a?0:.7)*wt+tt*.5,J),Object.assign(W,{x:yt.x,y:yt.y,z:yt.z,yaw:Math.atan2(Ft.x-yt.x,yt.z-Ft.z),ly:Ft.y}),g.on){let At=(P.has("f")?1:0)-(P.has("b")?1:0)+T.fwd,mt=(P.has("r")?1:0)-(P.has("l")?1:0)+T.turn,et=Ot(At,-1,1)*A0*(P.has("run")?1.8:1);g.v+=(et-g.v)*Math.min(1,z*(et?3:5)),g.turn+=(Ot(mt,-1,1)*S0-g.turn)*Math.min(1,z*6),g.yaw+=g.turn*z,(!T.mouse||T.id===null)&&(g.pitch+=(.13-g.pitch)*Math.min(1,z*.6));let Mt=g.v*z,[Lt,xt]=m.collide(g.x+Math.sin(g.yaw)*Mt,g.z-Math.cos(g.yaw)*Mt);g.dist+=Math.hypot(Lt-g.x,xt-g.z),g.x=Lt,g.z=xt;let St=m.near(g.x,g.z);St&&_(St)}g.k=Ot(g.k+(g.on?z/.7:-z/1.4),0,1),g.b=Le(0,1,g.k),m.setWander(g.b);let ee=1.62+Math.sin(g.dist*1.9)*.035+tt,bt=g.b,oe=Wt(W.x,g.x,bt),me=Wt(W.y,ee,bt),Gt=Wt(W.z,g.z,bt),ge=T0(W.yaw,g.yaw,bt),ne=Wt(W.ly,ee+g.pitch,bt);y.position.set(oe,me,Gt),y.lookAt(oe+Math.sin(ge)*9,ne,Gt-Math.cos(ge)*9),(bt>.5?g.z:C.z)<-137&&_e("campfire");let ae=m.update(N,z,y,a||T.id!==null?null:$);if(ae.hovered!==Tt&&(Tt=ae.hovered,document.body.classList.toggle("sign-hover",!!Tt?.url)),c.render(m.scene,y,m.look),++Rt===2&&(u.classList.add("forest-ready"),location.hash==="#wander")){Pt(!0);let At=m.ufoSpot;g.yaw=Math.atan2(At.x-g.x,-(At.z-g.z)),g.pitch=.6}requestAnimationFrame(te)}await c.compile(m.scene);let pe=0;for(let d of m.textures)c.upload(d),++pe%2===0&&await new Promise(k=>setTimeout(k,0));requestAnimationFrame(te),/[?&]debug\b/.test(location.search)&&(window.__forest={world:m,renderer:c,camera:y,resolution:l}),document.getElementById("skipWalk")?.addEventListener("click",()=>{Pt(!1),Ct=!1;try{localStorage.setItem("forest-skip","1")}catch{}u.classList.remove("forest-on","forest-ready"),u.classList.add("forest-off","forest-skipped"),c.dispose()}),document.addEventListener("visibilitychange",()=>{!document.hidden&&Ct&&(pt=performance.now(),l.pause())}),t.addEventListener("webglcontextlost",d=>{Ct&&(Ct=!1,d.preventDefault())}),t.addEventListener("webglcontextrestored",()=>location.reload())}export{j0 as start};
