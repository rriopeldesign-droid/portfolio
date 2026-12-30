var k0=`#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
`,we=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uStep;       // one pixel of the target
vec3 tap(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uStep).rgb; }
`,T0=we+`
void main() {
vec3 c = 0.5 * (tap(-0.25, -0.25) + tap(0.25, -0.25) + tap(-0.25, 0.25) + tap(0.25, 0.25));
float m = max(c.r, max(c.g, c.b)), k = max(m - 0.74, 0.0);
o = vec4(c * k * k / ((k + 0.22) * max(m, 0.001)), 1.0);
}`,S0=we+`
void main() { o = vec4((tap(0.0, 0.0) * 4.0 + tap(-0.5, -0.5) + tap(0.5, -0.5) + tap(-0.5, 0.5) + tap(0.5, 0.5)) / 8.0, 1.0); }`,A0=we+`
void main() {
o = vec4((tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0)
+ 2.0 * (tap(-1.0, 1.0) + tap(1.0, 1.0) + tap(-1.0, -1.0) + tap(1.0, -1.0))) / 12.0, 1.0);
}`,z0=we+`
uniform vec2 uSun;
uniform float uReach;
void main() {
vec2 d = (uSun - vUv) * uReach / 8.0, p = vUv;
vec3 c = vec3(0.0);
float w = 1.0, sum = 0.0;
for (int i = 0; i < 8; i++) { c += texture(uTex, p).rgb * w; sum += w; p += d; w *= 0.93; }
o = vec4(c / sum, 1.0);
}`,E0=we+`
uniform sampler2D uBloom, uRays;
uniform vec4 uGrade;
uniform vec3 uLift, uGain, uRayTint;
uniform float uEdge;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
vec3 c = texture(uTex, vUv).rgb * 2.0;
c += texture(uBloom, vUv).rgb * uGrade.w + texture(uRays, vUv).rgb * uRayTint;
c *= uGrade.x;
float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
c = max(mix(vec3(l), c, uGrade.z), 0.0);
c *= mix(vec3(1.0), uGain, smoothstep(0.1, 0.8, l));
c = mix(c, 0.66 + 0.34 * (1.0 - exp((0.66 - c) / 0.34)), step(0.66, c));
c = mix(c, c * c * (3.0 - 2.0 * c), uGrade.y);
float s = 1.0 - min(l * 2.2, 1.0);
c += uLift * s * s;
vec2 v = (vUv - vec2(0.5, 0.55)) / vec2(0.85, 0.75);
c = mix(c, vec3(0.0, 0.012, 0.01), uEdge * smoothstep(0.42, 1.08, length(v)));
float g = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0;
o = vec4(c + g * (0.006 + 0.01 * min(l, 0.5)), 1.0);
}`,He=[480,240,120,60,30,15],to=1,De=class{constructor(e){this.gl=e,this.w=this.h=0;let t=n=>{let a=e.createProgram(),i=[[e.VERTEX_SHADER,k0],[e.FRAGMENT_SHADER,n]].map(([f,l])=>{let m=e.createShader(f);return e.shaderSource(m,l),e.compileShader(m),e.attachShader(a,m),m});return e.linkProgram(a),{id:a,parts:i,at:null}};this.bright=t(T0),this.down=t(S0),this.up=t(A0),this.rays=t(z0),this.finish=t(E0),this.programs=[this.bright,this.down,this.up,this.rays,this.finish],this.samples=Math.min(4,e.getInternalformatParameter(e.RENDERBUFFER,e.RGB10_A2,e.SAMPLES)[0]||0),this.levels=[],this.owned=[]}target(e,t){let{gl:n}=this,a=n.createTexture(),i=n.createFramebuffer();return n.bindTexture(n.TEXTURE_2D,a),n.texStorage2D(n.TEXTURE_2D,1,n.RGB10_A2,e,t),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MAG_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE),n.bindFramebuffer(n.FRAMEBUFFER,i),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,a,0),this.owned.push(()=>{n.deleteTexture(a),n.deleteFramebuffer(i)}),{tex:a,fbo:i,w:e,h:t}}setSize(e,t){if(e===this.w&&t===this.h)return;let{gl:n}=this;this.w=e,this.h=t;for(let l of this.owned)l();this.owned=[],n.activeTexture(n.TEXTURE0),this.scene=n.createFramebuffer(),n.bindFramebuffer(n.FRAMEBUFFER,this.scene);let a=[[n.RGB10_A2,n.COLOR_ATTACHMENT0],[n.DEPTH_COMPONENT24,n.DEPTH_ATTACHMENT]].map(([l,m])=>{let k=n.createRenderbuffer();return n.bindRenderbuffer(n.RENDERBUFFER,k),n.renderbufferStorageMultisample(n.RENDERBUFFER,this.samples,l,e,t),n.framebufferRenderbuffer(n.FRAMEBUFFER,m,n.RENDERBUFFER,k),k});if(n.checkFramebufferStatus(n.FRAMEBUFFER)!==n.FRAMEBUFFER_COMPLETE&&!n.isContextLost())throw new Error("forest: no drawing buffer");let i=this.scene;this.owned.push(()=>{n.deleteFramebuffer(i);for(let l of a)n.deleteRenderbuffer(l)}),this.resolved=this.target(e,t);let f=l=>Math.max(2,Math.round(l*e/t));this.levels=He.map(l=>this.target(f(l),l)),this.ray=[0,1].map(()=>this.target(f(He[to]),He[to]))}begin(){let{gl:e}=this;e.bindFramebuffer(e.FRAMEBUFFER,this.scene),e.viewport(0,0,this.w,this.h)}use(e){let{gl:t}=this;if(!e.at){if(!t.getProgramParameter(e.id,t.LINK_STATUS))throw new Error("shader: "+e.parts.map(n=>t.getShaderInfoLog(n)).join(`
`));e.at=n=>{var a;return(a=e.at)[n]??(a[n]=t.getUniformLocation(e.id,n))}}return t.useProgram(e.id),e.at}pass(e,t,n){let{gl:a}=this,i=this.use(e),f=n?n.w:this.w,l=n?n.h:this.h;return a.bindFramebuffer(a.FRAMEBUFFER,n?n.fbo:null),a.viewport(0,0,f,l),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,t.tex),a.uniform2f(i("uStep"),1/f,1/l),i}draw(){this.gl.drawArrays(this.gl.TRIANGLES,0,3)}end(e){let{gl:t,levels:n,ray:a}=this;t.bindFramebuffer(t.READ_FRAMEBUFFER,this.scene),t.bindFramebuffer(t.DRAW_FRAMEBUFFER,this.resolved.fbo),t.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,t.COLOR_BUFFER_BIT,t.NEAREST),t.invalidateFramebuffer(t.READ_FRAMEBUFFER,[t.COLOR_ATTACHMENT0,t.DEPTH_ATTACHMENT]),t.disable(t.DEPTH_TEST),t.disable(t.CULL_FACE),t.disable(t.BLEND),t.disable(t.SAMPLE_ALPHA_TO_COVERAGE),this.pass(this.bright,this.resolved,n[0]),this.draw();for(let l=1;l<n.length;l++)this.pass(this.down,n[l-1],n[l]),this.draw();if(e.rays>.001)for(let l=0;l<2;l++){let m=this.pass(this.rays,l?a[0]:n[to],a[l]);t.uniform2f(m("uSun"),e.sun.x,e.sun.y),t.uniform1f(m("uReach"),l?.1:.8),this.draw()}t.enable(t.BLEND),t.blendColor(0,0,0,.62),t.blendFunc(t.CONSTANT_ALPHA,t.ONE_MINUS_CONSTANT_ALPHA);for(let l=n.length-2;l>=0;l--)this.pass(this.up,n[l+1],n[l]),this.draw();t.disable(t.BLEND);let i=this.pass(this.finish,this.resolved,null),f=e.rays;t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,n[0].tex),t.uniform1i(i("uBloom"),1),t.activeTexture(t.TEXTURE2),t.bindTexture(t.TEXTURE_2D,a[1].tex),t.uniform1i(i("uRays"),2),t.uniform4f(i("uGrade"),e.exposure,e.contrast,e.saturation,e.glow),t.uniform3f(i("uLift"),e.lift.x,e.lift.y,e.lift.z),t.uniform3f(i("uGain"),e.gain.x,e.gain.y,e.gain.z),t.uniform1f(i("uEdge"),e.edge),t.uniform3f(i("uRayTint"),e.rayTint.x*f,e.rayTint.y*f,e.rayTint.z*f),this.draw(),t.activeTexture(t.TEXTURE0)}};var _=class h{constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return this.x=e,this.y=t,this.z=n,this}copy(e){return this.set(e.x,e.y,e.z)}clone(){return new h(this.x,this.y,this.z)}add(e){return this.set(this.x+e.x,this.y+e.y,this.z+e.z)}lerpVectors(e,t,n){return this.set(e.x+(t.x-e.x)*n,e.y+(t.y-e.y)*n,e.z+(t.z-e.z)*n)}normalize(){let e=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/e,this.y/e,this.z/e)}distanceToSquared(e){return(this.x-e.x)**2+(this.y-e.y)**2+(this.z-e.z)**2}project(e){let{x:t,y:n,z:a}=this,i=e.viewProj,f=1/(i[3]*t+i[7]*n+i[11]*a+i[15]);return this.set((i[0]*t+i[4]*n+i[8]*a+i[12])*f,(i[1]*t+i[5]*n+i[9]*a+i[13])*f,(i[2]*t+i[6]*n+i[10]*a+i[14])*f)}},Ue=class{constructor(e=0,t=0,n=0,a=0){this.set(e,t,n,a)}set(e,t,n,a){return this.x=e,this.y=t,this.z=n,this.w=a,this}},eo=(h,e,t)=>{for(let n=0;n<4;n++){let a=t[n*4],i=t[n*4+1],f=t[n*4+2],l=t[n*4+3];for(let m=0;m<4;m++)h[n*4+m]=e[m]*a+e[4+m]*i+e[8+m]*f+e[12+m]*l}return h},Ne=class{constructor(e,t,n){this.fov=e,this.aspect=1,this.near=t,this.far=n,this.position=new _,this.world=new Float32Array(16),this.view=new Float32Array(16),this.proj=new Float32Array(16),this.viewProj=new Float32Array(16),this.setLens(e,1),this.lookAt(0,0,-1)}setLens(e,t){this.fov=e,this.aspect=t;let n=1/Math.tan(e*Math.PI/360),a=1/(this.near-this.far);this.proj.set([n/t,0,0,0,0,n,0,0,0,0,(this.near+this.far)*a,-1,0,0,2*this.near*this.far*a,0]),eo(this.viewProj,this.proj,this.view)}lookAt(e,t,n,a=0){let{x:i,y:f,z:l}=this.position,m=i-e,k=f-t,v=l-n,S=Math.hypot(m,k,v)||1;m/=S,k/=S,v/=S;let x=v,g=-m;S=Math.hypot(x,g)||1,x/=S,g/=S;let T=k*g,y=v*x-m*g,F=-k*x,D=0;if(a){let U=Math.cos(a),B=Math.sin(a),[Y,et]=[x,g];x=Y*U+T*B,D=y*B,g=et*U+F*B,T=T*U-Y*B,y*=U,F=F*U-et*B}this.world.set([x,D,g,0,T,y,F,0,m,k,v,0,i,f,l,1]),this.view.set([x,T,m,0,D,y,k,0,g,F,v,0,-(x*i+D*f+g*l),-(T*i+y*f+F*l),-(m*i+k*f+v*l),1]),eo(this.viewProj,this.proj,this.view)}},Yt=class h{constructor(e,{index:t=null,count:n,points:a=!1,midY:i=0}={}){this.attrs=e,this.index=t,this.count=n,this.points=a,this.midY=i,this.instances=0}extend(e,t=0){let n=new h({...this.attrs,...e},this);return n.instances=t,n}};function Ie(h=0,e=1){let t=[],n=[],a=[];for(let i=0;i<=e;i++){let f=1-i/e;if(t.push(-.5,f-.5+h,0,.5,f-.5+h,0),n.push(0,f,1,f),i<e){let l=i*2;a.push(l,l+2,l+1,l+2,l+3,l+1)}}return new Yt({position:{data:new Float32Array(t),size:3},uv:{data:new Float32Array(n),size:2}},{index:{data:new Uint16Array(a)},count:a.length,midY:h})}function zo(h,e=1){let t=h.length,n=[],a=[],i=[],f=.012,l=null;for(let m=0;m<=t;m++){let k=h[Math.max(0,m-1)],v=h[Math.min(t-1,m)],S=Math.max(0,Math.min(k[0],v[0])-f),x=Math.min(1,Math.max(k[1],v[1])+f),g=[S],T=n.length/3;for(let y=1;y<e;y++)y/e>S+.01&&y/e<x-.01&&g.push(y/e);g.push(x);for(let y of g)n.push(y-.5,m/t,0),a.push(y,m/t);if(l)for(let y=0,F=0;y<l.row.length-1||F<g.length-1;){let D=y===l.row.length-1||F<g.length-1&&g[F+1]<l.row[y+1];i.push(l.first+y,T+F,D?T+ ++F:l.first+ ++y)}l={row:g,first:T}}return new Yt({position:{data:new Float32Array(n),size:3},uv:{data:new Float32Array(a),size:2}},{index:{data:new Uint16Array(i)},count:i.length})}var at=class{constructor({uniforms:e,vert:t,frag:n,blend:a="none",cutout:i=!1}){Object.assign(this,{uniforms:e,vert:t,frag:n,blend:a,cutout:i})}},P0=0,rt=class{constructor(e,t,n=0){this.id=P0++,this.geometry=e,this.material=t,this.order=n,this.position=new _,this.scale=new _(1,1,1),this.facing=null,this.visible=!0,this.cull=!0,this.model=new Float32Array(16),this.depth=0}updateModel(){let{x:e,y:t,z:n}=this.position,a=this.scale,i=this.model;if(this.facing){let f=this.facing.world;i.set([f[0]*a.x,f[1]*a.x,f[2]*a.x,0,f[4]*a.y,f[5]*a.y,f[6]*a.y,0,f[8]*a.z,f[9]*a.z,f[10]*a.z,0,e,t,n,1])}else i.set([a.x,0,0,0,0,a.y,0,0,0,0,a.z,0,e,t,n,1])}},F0=`#version 300 es
#define attribute in
#define varying out
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, modelViewMatrix;
in vec3 position;
in vec2 uv;
in mat4 instanceMatrix;
`,R0=`#version 300 es
#define varying in
#define texture2D texture
#define gl_FragColor outColor
#define main shade
precision highp float;
precision highp sampler2DArray;
out vec4 outColor;
`,C0=`
#undef main
void main() { shade(); outColor.rgb *= 0.5; }
`,Be=class{constructor(e){let t=e.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!t)throw new Error("no WebGL2");this.gl=t,this.canvas=e,this.dpr=1,this.frame=0,this.calls=0,this.programs=new Map,this.buffers=new Map,this.draws=[],this.modelView=new Float32Array(16),this.planes=Array.from({length:6},()=>new Float32Array(4)),this.aniso=t.getExtension("EXT_texture_filter_anisotropic"),this.parallel=t.getExtension("KHR_parallel_shader_compile"),this.post=new De(t),t.clearColor(.002,.012,.018,1),t.depthFunc(t.LEQUAL),t.cullFace(t.BACK)}setSize(e,t,n){this.dpr=n;let a=Math.max(1,Math.floor(e*n)),i=Math.max(1,Math.floor(t*n));this.canvas.width!==a&&(this.canvas.width=a),this.canvas.height!==i&&(this.canvas.height=i),this.post.setSize(a,i)}program(e){if(e.program)return e.program;let t=e.vert+e.frag,n=this.programs.get(t);if(!n){let{gl:a}=this,i=a.createProgram(),f=[[a.VERTEX_SHADER,F0+e.vert],[a.FRAGMENT_SHADER,R0+e.frag+C0]].map(([l,m])=>{let k=a.createShader(l);return a.shaderSource(k,m),a.compileShader(k),a.attachShader(i,k),k});a.linkProgram(i),n={id:i,parts:f,uniforms:null,attrs:null},this.programs.set(t,n)}return e.program=n}ready(e){if(e.uniforms)return e;let{gl:t}=this;if(!t.getProgramParameter(e.id,t.LINK_STATUS))throw new Error("shader: "+(e.parts.map(a=>t.getShaderInfoLog(a)).join(`
`)||t.getProgramInfoLog(e.id)));e.uniforms={},e.attrs={};let n=[];for(let a=0,i=t.getProgramParameter(e.id,t.ACTIVE_UNIFORMS);a<i;a++){let{name:f,type:l}=t.getActiveUniform(e.id,a),m=e.uniforms[f.replace("[0]","")]={loc:t.getUniformLocation(e.id,f),type:l,holder:null,frame:-1,unit:0};(l===t.SAMPLER_2D||l===t.SAMPLER_2D_ARRAY)&&n.push(m)}n.length>1&&(t.useProgram(e.id),n.forEach((a,i)=>t.uniform1i(a.loc,a.unit=i)));for(let a=0,i=t.getProgramParameter(e.id,t.ACTIVE_ATTRIBUTES);a<i;a++){let{name:f}=t.getActiveAttrib(e.id,a);e.attrs[f]=t.getAttribLocation(e.id,f)}return e}async compile(e){let{gl:t,parallel:n}=this;for(let a of e)this.program(a.material);if(n){let a=()=>[...this.programs.values(),...this.post.programs].every(i=>t.getProgramParameter(i.id,n.COMPLETION_STATUS_KHR));for(;!a();)await new Promise(i=>setTimeout(i,8))}for(let a of this.programs.values())this.ready(a);for(let a of this.post.programs)this.post.use(a)}upload(e){if(e.id)return;let{gl:t,aniso:n}=this,a=e.layers?t.TEXTURE_2D_ARRAY:t.TEXTURE_2D;e.id=t.createTexture(),t.bindTexture(a,e.id),e.layers?t.texImage3D(a,0,t.RGBA8,e.w,e.h,e.layers,0,t.RGBA,t.UNSIGNED_BYTE,e.data):t.texImage2D(a,0,t.RGBA8,e.w,e.h,0,t.RGBA,t.UNSIGNED_BYTE,e.data);let i=e.repeat?t.REPEAT:t.CLAMP_TO_EDGE;t.texParameteri(a,t.TEXTURE_WRAP_S,i),t.texParameteri(a,t.TEXTURE_WRAP_T,i),t.texParameteri(a,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR),t.texParameteri(a,t.TEXTURE_MAG_FILTER,t.LINEAR),n&&t.texParameterf(a,n.TEXTURE_MAX_ANISOTROPY_EXT,e.aniso||4),t.generateMipmap(a),e.data=null}buffer(e,t){let{gl:n}=this,a=this.buffers.get(t);return a?n.bindBuffer(e,a):(a=n.createBuffer(),this.buffers.set(t,a),n.bindBuffer(e,a),n.bufferData(e,t.data,t.live?n.DYNAMIC_DRAW:n.STATIC_DRAW),t.dirty=!1),a}bindGeometry(e,t){let{gl:n}=this,a=e.geometry;if(e.vao)n.bindVertexArray(e.vao);else{n.bindVertexArray(e.vao=n.createVertexArray());for(let[i,f]of Object.entries(a.attrs)){let l=t.attrs[i];if(l===void 0||l<0)continue;this.buffer(n.ARRAY_BUFFER,f);let m=f.size===16?4:1,k=f.size/m;for(let v=0;v<m;v++)n.enableVertexAttribArray(l+v),n.vertexAttribPointer(l+v,k,n.FLOAT,!1,f.size*4,v*k*4),f.step&&n.vertexAttribDivisor(l+v,1)}a.index&&this.buffer(n.ELEMENT_ARRAY_BUFFER,a.index)}for(let i in a.attrs){let f=a.attrs[i];f.dirty&&(this.buffer(n.ARRAY_BUFFER,f),n.bufferSubData(n.ARRAY_BUFFER,0,f.data),f.dirty=!1)}}setUniform(e,t){let{gl:n}=this;switch(e.type){case n.FLOAT:n.uniform1f(e.loc,t);break;case n.FLOAT_VEC2:n.uniform2f(e.loc,t.x,t.y);break;case n.FLOAT_VEC3:n.uniform3f(e.loc,t.x,t.y,t.z);break;case n.FLOAT_VEC4:{let a=this.flat||(this.flat=new Float32Array(64));t.forEach((i,f)=>{a[f*4]=i.x,a[f*4+1]=i.y,a[f*4+2]=i.z,a[f*4+3]=i.w}),n.uniform4fv(e.loc,a,0,t.length*4);break}case n.SAMPLER_2D:case n.SAMPLER_2D_ARRAY:n.activeTexture(n.TEXTURE0+e.unit),this.upload(t),n.bindTexture(t.layers?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D,t.id);break}}inView(e,t){let n=e.model,a=e.geometry.midY,i=e.scale,f=Math.hypot(i.x,i.y)*.5,l=n[12]+n[4]*a,m=n[13]+n[5]*a,k=n[14]+n[6]*a;for(let v of this.planes)if(v[0]*l+v[1]*m+v[2]*k+v[3]<-f)return!1;return!0}render(e,t,n){let{gl:a,draws:i,planes:f}=this,l=++this.frame,m=t.viewProj;for(let x=0;x<6;x++){let g=x>>1,T=x&1?-1:1,y=f[x];for(let D=0;D<4;D++)y[D]=m[D*4+3]+T*m[D*4+g];let F=Math.hypot(y[0],y[1],y[2])||1;for(let D=0;D<4;D++)y[D]/=F}i.length=0;for(let x of e){if(!x.visible||(x.updateModel(),x.cull&&!this.inView(x,t)))continue;let{x:g,y:T,z:y}=x.position;x.depth=-(t.view[2]*g+t.view[6]*T+t.view[10]*y+t.view[14]),x.solid=x.material.blend==="none",i.push(x)}i.sort((x,g)=>g.solid-x.solid||x.order-g.order||(x.solid?0:g.depth-x.depth)||x.id-g.id),this.post.begin(),a.enable(a.DEPTH_TEST),a.disable(a.BLEND),a.depthMask(!0),a.clear(a.COLOR_BUFFER_BIT|a.DEPTH_BUFFER_BIT);let k=null,v="none",S=null;for(let x of i){let g=x.material,T=this.ready(this.program(g));T!==k&&(a.useProgram(T.id),k=T),g.blend!==v&&(v=g.blend,a.enable(a.BLEND),a.depthMask(!1),v==="add"?a.blendFuncSeparate(a.SRC_ALPHA,a.ONE,a.ONE,a.ONE):a.blendFuncSeparate(a.SRC_ALPHA,a.ONE_MINUS_SRC_ALPHA,a.ONE,a.ONE_MINUS_SRC_ALPHA)),g.cutout!==S&&(S=g.cutout,a[S?"enable":"disable"](a.SAMPLE_ALPHA_TO_COVERAGE),a[S?"disable":"enable"](a.CULL_FACE));let y=T.uniforms;y.viewMatrix&&y.viewMatrix.frame!==l&&(a.uniformMatrix4fv(y.viewMatrix.loc,!1,t.view),y.viewMatrix.frame=l),y.projectionMatrix&&y.projectionMatrix.frame!==l&&(a.uniformMatrix4fv(y.projectionMatrix.loc,!1,t.proj),y.projectionMatrix.frame=l),y.modelMatrix&&a.uniformMatrix4fv(y.modelMatrix.loc,!1,x.model),y.modelViewMatrix&&a.uniformMatrix4fv(y.modelViewMatrix.loc,!1,eo(this.modelView,t.view,x.model));for(let D in g.uniforms){let U=y[D],B=g.uniforms[D];!U||U.holder===B&&U.frame===l&&U.type!==a.SAMPLER_2D&&U.type!==a.SAMPLER_2D_ARRAY||(this.setUniform(U,B.value),U.holder=B,U.frame=l)}this.bindGeometry(x,T);let F=x.geometry;F.points?a.drawArrays(a.POINTS,0,F.count):F.instances?a.drawElementsInstanced(a.TRIANGLES,F.count,a.UNSIGNED_SHORT,0,F.instances):a.drawElements(a.TRIANGLES,F.count,a.UNSIGNED_SHORT,0)}a.bindVertexArray(null),this.post.end(n),this.calls=i.length}dispose(){this.gl.getExtension("WEBGL_lose_context")?.loseContext()}};function re(h){let e=h>>>0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function L0(h){let e=Array.from({length:256},()=>h()*2-1);return t=>{let n=Math.floor(t),a=t-n,i=a*a*(3-2*a),f=e[n&255],l=e[n+1&255];return f+(l-f)*i}}var K0=Math.PI*2,Z0=-Math.PI/2;var _0=h=>h.replace(",255,",",0,"),Eo=16,oo=class{constructor(e,t,n,a=null,i=a?1:0){this.w=e,this.h=t,this.r=re(n),this.q=re(n*31+5),this.n=L0(this.r),this.layers={},this.anchors={},this.skin=i,a&&(this.f=this.layer("f"),this.f.fillStyle=_0(a),this.f.fillRect(0,0,e,t))}layer(e){var t;return(t=this.layers)[e]||(t[e]=(()=>{let{w:n,h:a}=this,i=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(n,a);i.width=n,i.height=a;let f=i.getContext("2d",{willReadFrequently:!0});return f.fillStyle=f.strokeStyle="#fff",f.lineCap="round",f.lineJoin="round",f})())}get m(){return this.layer("m")}get g(){return this.layer("g")}get d(){return this.layer("d")}get wm(){return this.layer("wm")}rand(e,t){return e+(t-e)*this.r()}fine(e,t){return e+(t-e)*this.q()}anchor(e,t,n){this.anchors[e]=[t/this.w,1-n/this.h]}pack(){let{w:e,h:t}=this,n=new Uint8Array(e*t*4),a=Math.min(e,t)*.03,i=g=>this.layers[g]?.getImageData(0,0,e,t).data,f=i("m"),l=i("g"),m=i("d"),k=i("wm"),v=i("f"),S=Array.from({length:Eo},()=>[e,0]),x=Float32Array.from({length:e},(g,T)=>Math.min(1,Math.min(T,e-1-T)/a));for(let g=0;g<t;g++){let T=Math.min(1,g/a),y=S[Math.floor((t-1-g)/t*Eo)],F=e,D=0,U=g*e*4,B=(t-1-g)*e*4;for(let Y=0;Y<e;Y++,U+=4,B+=4){let et=Math.max(f?f[U+3]:0,v?v[U+1]:0)*Math.min(T,x[Y]);n[B+2]=Math.min(255,(m?m[U+3]:0)+(v?v[U+2]:0)),et!==0&&(et>5&&(Y<F&&(F=Y),D=Y+1),n[B+3]=et,v?n[B]=v[U]*et/255:k&&(n[B]=Math.min(k[U+3],et)),l&&(n[B+1]=Math.min(l[U+3],et)))}F<y[0]&&(y[0]=F),D>y[1]&&(y[1]=D)}return{data:n,w:e,h:t,aspect:e/t,anchors:this.anchors,skin:this.skin,hull:S.map(([g,T])=>T>g?[g/e,T/e]:[.5,.5])}}};function D0(h,e){h.beginPath(),e.forEach(([t,n],a)=>a?h.lineTo(t,n):h.moveTo(t,n)),h.closePath(),h.fill()}var Oe=8;function Po(h,{W:e=1024,H:t=208,name:n="",value:a="",dir:i=1}={}){let f=new oo(e,t,h),{m:l,g:m,d:k,wm:v}=f,S=f.rand(-.025,.025),x=t/2,g=t*.74,T=26,y=e-120,F=e-22,D=Math.cos(S),U=Math.sin(S),B=([I,z])=>{let J=I-e/2,vt=z-x,Rt=e/2+J*D-vt*U,fe=x+J*U+vt*D;return[i>0?Rt:e-Rt,fe]},Y=[];for(let I=0;I<=12;I++)Y.push([T+(y-T)*I/12,x-g/2+f.rand(-1.5,1.5)]);Y.push([F,x]);for(let I=12;I>=0;I--)Y.push([T+(y-T)*I/12,x+g/2+f.rand(-1.5,1.5)]);Y.push([T-6,x+f.rand(-8,8)]);let et=Y.map(B);D0(l,et),k.globalAlpha=.55,k.lineWidth=1.6;for(let I=0;I<4;I++){let z=x+(I-1.5)*g*.22;k.beginPath(),k.moveTo(...B([T+10,z])),k.lineTo(...B([y-30,z+f.rand(-3,3)])),k.stroke()}k.globalAlpha=1,m.lineWidth=9,m.beginPath(),et.forEach((I,z)=>z?m.lineTo(...I):m.moveTo(...I)),m.closePath(),m.stroke();let mt=y-34,Tt=t*.34;v.font=`800 ${Tt}px Syne, sans-serif`;let pt=a?v.measureText(a).width:0,bt=t*.34,L=()=>{v.font=`600 ${bt}px "Inter Tight", system-ui, sans-serif`,"letterSpacing"in v&&(v.letterSpacing=`${(bt*.06).toFixed(1)}px`)};L();let ot=mt-pt-36-(T+44);for(;v.measureText(n).width>ot&&bt>18;)bt-=2,L();v.save(),v.translate(e/2,x),v.rotate(i>0?S:-S),v.translate(-e/2,-x);let p=i>0?T+44:e-mt;return v.textBaseline="middle",v.textAlign="left",v.fillText(n,p,x+bt*.04),a&&("letterSpacing"in v&&(v.letterSpacing="0px"),v.font=`800 ${Tt}px Syne, sans-serif`,v.textAlign="right",v.fillText(a,i>0?mt:e-T-48,x+Tt*.03)),v.restore(),f.pack()}var no=4;var Fo=1.6;var It=6,Me=`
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
`,Ro=`
float wind(float x, float z, float t) {
float p = x * 0.09 + z * 0.05 - t * 0.75;
float g = max(0.0, sin(p + 0.8 * sin(p * 0.37 + 2.0)));
return 0.3 + 0.1 * sin(p * 2.3 + z * 0.4) + g * g * (0.55 + 0.45 * sin(p * 0.23 + 1.0));
}
`,Kt=`
uniform vec4 uLights[${It}];
uniform float uLit;
uniform vec3 uWarm;
uniform vec3 uGlow;
uniform vec3 uFog;
uniform vec3 uFogLow;
uniform float uFogDensity;
uniform float uTime;
uniform float uBreeze;
uniform float uDrift;
uniform float uNight;
uniform vec3 uLightDir;
uniform vec3 uCam;
uniform vec3 uSunDir;
uniform vec3 uScatter;
uniform vec3 uSky;
uniform vec3 uFacing;
`,se=`
uniform sampler2D uNoise;
float soft(vec2 p) { return texture2D(uNoise, p / ${Oe.toFixed(1)}).r; }
float fine(vec2 p) { return texture2D(uNoise, p / ${(Oe*16).toFixed(1)}).g; }
`,be=`
float toward(vec3 p) { return max(dot(normalize(p - uCam), uSunDir), 0.0); }
vec3 airlight(float s) { float s2 = s * s, s4 = s2 * s2; return uScatter * (s4 * 0.45 + s4 * s4 * s4 * s4 * 0.55); }
vec3 applyFog(vec3 col, vec3 p, float depth, float s, float keep) {
float fd = depth * uFogDensity;
float fog = 1.0 - exp(-fd * fd);
float low = (1.0 - smoothstep(0.0, 3.5, p.y)) * smoothstep(3.0, 28.0, depth);
fog = clamp(fog + low * mix(0.1, 0.3, uNight), 0.0, 1.0);
return mix(col, mix(uFog, uFogLow, low) + airlight(s), fog * (1.0 - keep));
}
vec3 warmth(float w) { return mix(vec3(0.95, 0.42, 0.2), uWarm * vec3(1.0, 0.93, 0.8), smoothstep(0.15, 1.6, w)); }
vec2 lightAt(vec3 p, float falloff) {
vec2 acc = vec2(0.0);
if (uLit > 0.0) for (int i = 0; i < ${It}; i++) {
vec3 d = uLights[i].xyz - p;
float k = uLights[i].w / (1.0 + dot(d, d) * falloff);
acc += vec2(max(k, 0.0), max(-k, 0.0));
}
return acc;
}
`,Co=`
attribute vec4 aP1;
attribute vec4 aP2;
uniform float uTime;
uniform float uBill;
uniform vec3 uBillRight;
uniform float uSkin;
uniform float uRoot;
uniform float uHang;
varying float vGust;
${Ro}
varying vec2 vUv;
varying vec3 vWorld;
varying float vDepth;
varying vec4 vP1;
varying vec4 vP2;
varying vec2 vSkin;
void main() {
vUv = uv; vP1 = aP1; vP2 = aP2;
vec3 pos = position;
vSkin = pos.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]) + aP1.y * vec2(7.3, 3.1);
vGust = 0.0;
vec2 size = vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
float way = mix(1.0, uBillRight.x, uBill);
if (uHang > 0.5) {
vec2 arm = vec2(pos.x * size.x, (pos.y - 1.0) * size.y);
float c = cos(aP1.z), n = sin(aP1.z) * way;
pos.xy = vec2(arm.x * c - arm.y * n, arm.x * n + arm.y * c) / size + vec2(0.0, 1.0);
} else if (aP1.z > 0.0 && uv.y > uRoot) {
vec2 at = pos.xy * size;
float h = size.y * (1.0 - uRoot), up = (uv.y - uRoot) / (1.0 - uRoot);
float gust = wind(instanceMatrix[3][0] + at.x, instanceMatrix[3][2], uTime);
float give = h * min(0.16 * pow(h, -0.65), 0.2) * aP1.z, beat = min(3.4 * inversesqrt(h), 4.6);
float a = uTime * beat + aP1.y * 40.0;
float lean = up * up * give * (0.75 * gust + (0.12 + 0.3 * gust) * sin(a));
float k = 2.6 * pow(h, -0.4), b = uTime * beat * 1.7 + aP1.y * 23.0;
bool blades = uSkin > 1.5;
vec2 own = vec2(sin(b - at.x * k + at.y * k * 0.7), blades ? 0.0 : cos(b * 0.83 - at.x * k * 1.1));
own *= up * (blades ? 0.5 : min(1.0, abs(pos.x) * 2.6)) * give * (0.1 + 0.34 * gust);
pos.x += (lean + own.x * 0.7) * way / size.x;
pos.y += (own.y - lean * lean / h) / size.y;
vGust = gust * min(aP1.z, 1.0);
}
vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
if (uBill > 0.001) {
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
`,Lo=`
uniform sampler2D map;
uniform sampler2DArray uSkins;
uniform float uSkin;
uniform float uRimPx;
uniform vec3 uBase;
uniform vec3 uMoon;
${Kt}
varying vec2 vUv;
varying vec3 vWorld;
varying float vDepth;
varying vec4 vP1;
varying vec4 vP2;
varying vec2 vSkin;
varying float vGust;
${se}
${be}
float edge(float x) { return smoothstep(0.3, 0.7, x); }
void main() {
vec4 t = texture2D(map, vUv);
vec2 size = vec2(textureSize(map, 0)), texel = 1.0 / size, px = fwidth(vUv * size);
float near = smoothstep(0.9, 0.45, max(px.x, px.y));
float cut = mix(t.a, clamp((t.a - 0.5) / max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0), near);
cut = floor(cut * 4.0 + 0.5) * 0.25;
float a = cut * vP2.x;
if (a < 0.03) discard;
float flip = vP2.y;
float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + vWorld.x * 1.3 + vWorld.y * 0.9);
float gl = t.g * vP2.z * pulse * (0.28 + 0.72 * smoothstep(0.15, 0.6, uNight));
float fd = vDepth * uFogDensity, clear = exp(-fd * fd);
vec3 shine = uGlow * gl * 1.25 * (0.25 + 0.75 * clear);
float s = toward(vWorld);
if (clear < 0.06) {
gl_FragColor = vec4(applyFog(uBase * vP1.x + uSky * 0.8, vWorld, vDepth, s, 0.0) + shine, a);
return;
}
vec2 mo = vec2(uLightDir.x * flip, uLightDir.y) * uRimPx * texel;
float day = 1.0 - uNight;
float rim = t.a * (1.0 - texture2D(map, vUv + mo).a);
float hl = max(0.0, vP2.z - 2.4);
bool skinned = uSkin > 0.5 && uSkin < 1.5;
float rimWide = skinned && hl == 0.0 ? 0.0 : t.a * (1.0 - texture2D(map, vUv + mo * 3.0).a);
float s4 = s * s * s * s;
float n = soft(vWorld.xy * vec2(1.3, 0.7) + vP1.y * 13.0);
float grain, lit = 1.0;
vec3 N = vec3(0.0, 0.0, 1.0);
if (uSkin > 0.5) {
float v = clamp(t.r / max(t.a, 0.004), 0.0, 0.999);
if (uSkin < 1.5) {
float kind = floor(v * 3.0);
vec4 sk = texture(uSkins, vec3(vSkin / ${Fo.toFixed(1)}, kind));
N = vec3((sk.rg * 2.0 - 1.0) * 1.25, 0.0);
N.x += (v * 3.0 - kind - 0.5) * 2.2 * flip;
if (kind > 1.5) N.x += (sk.r * 2.0 - 1.0) * vGust * 1.3 * sin(uTime * 5.0 + sk.r * 25.0 + vWorld.x * 0.7);
grain = sk.b;
} else {
N.x = (v * 2.0 - 1.0) * flip;
grain = (0.3 + 0.75 * vUv.y) * (1.0 + (vGust - 0.4) * 0.3 * vUv.y);
}
N = normalize(vec3(N.xy, 0.75));
lit = 0.72 + 0.62 * N.y + 0.3 * N.x * uLightDir.x;
grain = clamp(grain * 1.15, 0.0, 1.0);
} else grain = fine(vWorld.xy * 11.0 + vP1.y * 5.0);
lit = max(lit, 0.12);
vec3 col = uBase * vP1.x * (0.6 + 0.8 * n) * (uSkin > 0.5 ? (0.35 + 1.25 * grain) * lit : 1.0);
float up = smoothstep(1.0, 20.0, vWorld.y);
col += uSky * (0.25 + 0.75 * up) * (0.55 + 0.9 * n) * (uSkin > 0.5 ? (0.4 + 1.2 * grain) * lit : 0.88 + 0.24 * grain);
col *= 1.0 - t.b * 0.6;
float high = 0.25 + 0.75 * smoothstep(1.5, 14.0, vWorld.y);
float band = skinned ? rim * (0.1 + 0.5 * grain) : edge(rim) * 0.42 + edge(rimWide) * 0.05;
col += uMoon * band * high * vP2.w * (0.45 + 0.7 * grain) * (1.0 + 0.9 * s4 * day);
if (uSkin > 0.5) {
float rake = max(dot(N, normalize(vec3(uLightDir.xy, 0.25))), 0.0);
col += uMoon * rake * rake * high * vP2.w * grain * mix(0.1, 0.24, day) * (1.0 - t.b * 0.75);
}
if (day > 0.02) {
float broad = t.a * (1.0 - texture2D(map, vUv + mo * 9.0).a);
col += uMoon * broad * 0.24 * day * vP2.w * (0.5 + 0.8 * grain) * (1.0 - t.b * 0.7);
col += uScatter * s4 * day * up * (0.1 + 0.25 * n);
if (uSkin > 1.5) col += (uMoon * (0.025 + 0.22 * s4) + uSky * 0.5) * day * vUv.y * lit * (1.0 - t.b * 0.7);
}
col += uGlow * hl * (edge(rim) * 0.32 + edge(rimWide) * 0.16 + 0.025);
vec3 from = vec3(0.0), sum = vec3(0.0);
if (uLit > 0.0) for (int i = 0; i < ${It}; i++) {
vec3 d = uLights[i].xyz - vWorld;
float r2 = dot(d, d), w = uLights[i].w, ahead = smoothstep(-0.8, 1.6, dot(d, uFacing));
vec3 k = vec3(max(w, 0.0), max(w, 0.0) * ahead, max(-w, 0.0) * (0.35 + 0.65 * ahead)) / (1.0 + r2 * vec3(0.22, 0.12, 0.3));
sum += k;
from += d * inversesqrt(r2 + 0.1) * (k.x + k.z);
}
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
float emit = uSkin > 0.5 ? 0.0 : clamp(t.r * vP1.w, 0.0, 1.0);
vec3 paper = mix(vec3(1.05, 0.36, 0.1), uWarm * vec3(1.42, 1.24, 1.03) * (0.92 + 0.25 * grain), smoothstep(0.2, 0.75, emit));
col = mix(col, paper, emit);
col = applyFog(col, vWorld, vDepth, s, emit * 0.85) + shine;
gl_FragColor = vec4(col, a);
}
`,_o=`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); }
`,Do=`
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
uniform float uDusk;
uniform float uMoonA;
uniform vec3 uSun;
uniform vec3 uMoon;
${Kt}
varying vec2 vUv;
${Me}
${se}
${be}
float cloudy(vec2 p) { return textureLod(uNoise, p / ${Oe.toFixed(1)}, 0.0).r; }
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
vec3 d = normalize(uCamFwd + (vUv.x * 2.0 - 1.0) * uTanHalf.x * uCamRight + (vUv.y * 2.0 - 1.0) * uTanHalf.y * uCamUp);
float az = atan(d.x, -d.z);
float el = asin(clamp(d.y, -1.0, 1.0));
vec2 p = vec2(az, el);
float horizon = -0.008;
float h = el - horizon;
vec3 col = mix(mix(uHorizon, uMid, smoothstep(-0.01, 0.2, h)), uTop, smoothstep(0.1, 0.62, h));
if (uNight > 0.5) {
vec2 g = p * 70.0;
float s = hash(floor(g));
float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 40.0);
float star = step(0.992, s) * smoothstep(0.22, 0.0, length(fract(g) - 0.5)) * tw;
col += vec3(0.78, 0.9, 0.86) * star * smoothstep(0.08, 0.45, h) * 0.85 * smoothstep(0.5, 0.9, uNight);
}
vec2 sc = vec2(0.42, horizon + uSunH);
float sd = length(p - sc);
col += uHalo * (exp(-sd * 2.6) * 0.34 * uDusk + exp(-sd * 8.0) * 0.5 * uSunA);
col += uHalo * exp(-abs(az - sc.x) * 1.5) * exp(-max(h, 0.0) * 9.0) * 0.3 * uDusk;
col = mix(col, vec3(1.95, 1.7, 1.25), smoothstep(0.05, 0.046, sd) * uSunA);
vec2 mc = vec2(0.15, 0.26);
float md = length(p - mc);
float R = 0.072;
col += uHalo * (exp(-md * 5.0) * 0.22 + exp(-md * 16.0) * 0.32) * uMoonA;
if (md < R) {
float mot = fbm((p - mc) * 26.0 + 3.0);
vec3 moon = mix(vec3(1.04, 1.0, 0.92), vec3(0.72, 0.72, 0.69), smoothstep(0.32, 0.72, mot));
col = mix(col, moon, smoothstep(R, R - 0.0025, md) * uMoonA);
}
if (h > 0.05 && h < 0.62) {
float c = cloudy(vec2(az * 2.64 - uTime * 0.013, el * 7.9 + 2.0));
c = smoothstep(0.5, 0.78, c) * smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.4, 0.62, h));
vec3 cloudBase = mix(mix(uMid, uTop, 0.45) * 1.06, uTop * 1.7 + 0.01, uNight);
vec3 cloud = mix(cloudBase, uHalo * mix(0.98, 0.55, uNight), max(exp(-md * 4.0) * uMoonA, exp(-sd * 2.4) * uDusk));
col = mix(col, cloud, c * 0.8);
}
if (h < 0.225) {
float x = az;
float k0 = 1.5, a0 = 0.21, e = 0.012;
float r0 = horizon + 0.004 + ridged(x * k0, 1.0) * a0;
if (el < r0 + 0.0012) {
float slope = (ridged((x + e) * k0, 1.0) - ridged((x - e) * k0, 1.0)) * a0 / (2.0 * e);
float lit = smoothstep(0.0, 1.1, -slope * sign(uLightDir.x)) * smoothstep(2.7, 1.7, abs(az));
float gully = smoothstep(0.55, 0.85, vnoise(vec2(x * 110.0, el * 7.0))) * smoothstep(horizon, r0, el);
vec3 c0 = uRidge0 * (0.94 + lit * 0.14 - gully * 0.08) + uMoon * lit * mix(0.05, 0.03, uNight);
c0 = mix(c0, uHorizon, (1.0 - smoothstep(horizon, r0, el)) * mix(0.5, 0.2, uNight));
col = mix(col, c0, smoothstep(0.0012, -0.0012, el - r0));
}
if (h < 0.12) {
float r1 = horizon + 0.004 + fbm(vec2(x * 2.2 + 7.0, 7.0)) * 0.085 + treeline(x, 140.0, 0.012, 3.0);
vec3 c1 = mix(uRidge1, uHorizon, (1.0 - smoothstep(horizon - 0.01, r1, el)) * mix(0.3, 0.12, uNight));
col = mix(col, c1, smoothstep(0.0012, -0.0012, el - r1));
float r2 = horizon - 0.012 + fbm(vec2(x * 3.0 + 13.0, 13.0)) * 0.06
+ max(treeline(x, 220.0, 0.02, 9.0), treeline(x, 97.0, 0.026, 21.0) * 0.85);
col = mix(col, uRidge2, smoothstep(0.0012, -0.0012, el - r2));
}
}
float drift = 0.55 + 0.45 * cloudy(vec2(az * 3.0 - uTime * 0.01, 1.0));
float mist = max(exp(-max(el, 0.0) * 24.0) * drift * 0.75, smoothstep(0.03, 0.0, el));
col = mix(col, uFogLow + airlight(max(dot(d, uSunDir), 0.0)), mist);
gl_FragColor = vec4(col, 1.0);
}
`,Uo=`
varying vec3 vWorld;
varying float vDepth;
void main() {
vec4 wp = modelMatrix * vec4(position, 1.0);
vWorld = wp.xyz;
vec4 mv = viewMatrix * wp;
vDepth = -mv.z;
gl_Position = projectionMatrix * mv;
}
`,No=`
uniform sampler2DArray uEarth;
uniform vec3 uGround;
uniform vec3 uPath;
uniform vec3 uMoon;
${Kt}
varying vec3 vWorld;
varying float vDepth;
float pathX(float z) { return 2.2 * sin(z * 0.045) + 1.2 * sin(z * 0.11 + 1.3); }
${se}
${be}
void main() {
vec2 q = vWorld.xz;
float dx = abs(vWorld.x - pathX(vWorld.z));
vec4 P = texture(uEarth, vec3(q / ${no.toFixed(1)}, 0.0));
vec4 F = texture(uEarth, vec3(vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6) / ${(no*.9).toFixed(1)}, 1.0));
vec2 fn = F.rg * 2.0 - 1.0;
F.rg = vec2(fn.x * 0.8 - fn.y * 0.6, fn.x * 0.6 + fn.y * 0.8) * 0.5 + 0.5;
float broad = soft(q * 0.3), rough = soft(q * 2.2 + 5.0);
float worn = 1.34 - dx - (soft(q * 0.7) * 0.9 - 0.25) * 0.62 + (P.b - 0.4) * 0.3 - (F.b - 0.35) * 0.35 * (0.5 + F.a);
float path = smoothstep(-0.05, 0.12, worn) * (1.0 - 0.75 * F.a * smoothstep(0.75, 0.1, worn));
vec4 E = mix(F, P, path);
vec3 N = normalize(vec3((E.r * 2.0 - 1.0) * 1.3, 0.8, (E.g * 2.0 - 1.0) * 1.3));
float tone = E.b, litter = F.a * (1.0 - path), stone = P.a * path;
float shade = 0.3 + 1.5 * tone;
float open = 0.55 + 0.45 * smoothstep(0.6, 1.0, N.y);
float middle = mix(0.72, 1.12, smoothstep(0.0, 0.8, worn));
vec3 own = mix(uGround * (0.75 + 1.05 * broad), uPath * (0.7 + 0.5 * rough) * middle, path);
own = mix(own, uPath * vec3(0.8, 0.62, 0.42) * (0.45 + 0.7 * broad), litter * 0.7);
own = mix(own, dot(uPath, vec3(0.34)) * vec3(1.08, 1.1, 1.08), stone * 0.55);
vec3 col = own * shade * open;
float moss = smoothstep(0.7, 0.8, soft(q * 1.4 + 3.0)) * (1.0 - path) * smoothstep(7.0, 1.6, dx) * (1.0 - litter);
float speck = smoothstep(0.86, 0.95, fine(q * 14.0)) * moss;
col += uGlow * (moss * 0.2 * tone + speck * 0.6) * (0.75 + 0.25 * sin(uTime * 1.2 + q.x * 2.0)) * (0.2 + 0.8 * smoothstep(0.15, 0.6, uNight));
float day = 1.0 - uNight, s = toward(vWorld), s4 = s * s * s * s;
float rake = max(dot(N, normalize(vec3(uSunDir.x, max(uSunDir.y, 0.05) + 0.16, uSunDir.z))), 0.0);
if (day > 0.1) {
float dapple = smoothstep(0.52, 0.7, soft(q * 0.42 + vec2(uTime * 0.008 - uBreeze * 0.09, 3.0 + uBreeze * 0.03))) * smoothstep(0.42, 0.7, soft(q * 1.7));
col += uMoon * smoothstep(0.1, 0.3, day) * mix(vec3(0.75, 0.95, 0.5), vec3(1.0), max(path, litter)) * dapple * day * (0.17 + path * 0.08) * (0.25 + 1.6 * tone) * (0.35 + 1.5 * rake);
}
col += uSky * (0.34 + 0.18 * path) * (0.25 + 1.6 * tone) * open;
col += (uScatter * s4 * (0.03 + 0.1 * path) + uMoon * uNight * 0.05 * (0.35 + path)) * (0.2 + 1.5 * tone) * (0.25 + 1.9 * rake);
vec2 pool = vec2(0.0);
vec3 from = vec3(0.0);
if (uLit > 0.0) for (int i = 0; i < ${It}; i++) {
vec3 d = uLights[i].xyz - vWorld;
float r2 = dot(d, d), k = uLights[i].w / (1.0 + r2 * 0.2);
pool += max(vec2(k, -k), 0.0);
from += d * inversesqrt(r2 + 0.01) * abs(k);
}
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
`,Ge=`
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
`,Bo=`
uniform float uOpacity;
uniform float uFace;
uniform float uSeed;
${Kt}
varying vec2 vUv;
varying vec3 vWorld;
varying float vDepth;
${se}
${be}
void main() {
vec2 q = vec2(vWorld.x * 0.09 - uDrift * 0.03 * (0.6 + uSeed), vUv.y * 1.4 + uSeed * 7.0);
float n = soft(q * vec2(1.0, 1.7) + soft(q * 1.6 - uTime * 0.012) * 0.8);
n += (uBreeze - 0.5) * 0.05 * vUv.y;
float shape = smoothstep(0.38, 0.78, n);
shape *= smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.3, 1.0, vUv.y));
shape *= smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
float near = smoothstep(1.2, 8.0, vDepth);
float far = 1.0 - smoothstep(55.0, 80.0, vDepth);
float a = shape * uOpacity * near * far * mix(0.35, 1.0, uNight) * uFace;
if (a < 0.003) discard;
float w = lightAt(vWorld, 0.22).x;
vec3 col = mix(uFogLow * 1.25 + airlight(toward(vWorld)) * 1.2, warmth(w) * 0.85, clamp(w * 0.4, 0.0, 0.6));
gl_FragColor = vec4(col, a);
}
`,Io=`
attribute vec4 aSeed;
uniform float uTime;
uniform float uCamZ;
uniform float uScale;
uniform float uNight;
uniform float uDrift;
varying float vA;
${Me}
void main() {
vec3 b = position;
float z = uCamZ + 3.0 - mod(uCamZ + 3.0 - b.z, 46.0);
float t = uTime * (0.25 + aSeed.x * 0.35);
float f = fract(uTime * (0.14 + aSeed.y * 0.16) + aSeed.x * 7.0);
float blink = smoothstep(0.0, 0.05, f) * pow(1.0 - smoothstep(0.05, 0.5, f), 1.6);
float x = mod(b.x + 11.0 + uDrift * (0.1 + 0.2 * aSeed.w), 22.0) - 11.0;
vec3 p = vec3(
pathX(z) + x + sin(t + aSeed.y * 6.283) * 0.6 + sin(t * 2.3 + aSeed.w * 9.0) * 0.22,
b.y + sin(t * 1.3 + aSeed.z * 6.283) * 0.35 + sin(t * 3.1 + aSeed.x * 9.0) * 0.1 + smoothstep(0.0, 0.3, f) * (1.0 - smoothstep(0.3, 1.0, f)) * 0.3,
z + cos(t * 0.7 + aSeed.w * 6.283) * 0.6);
vec4 mv = viewMatrix * vec4(p, 1.0);
float depth = -mv.z;
float dust = 0.3 + 0.25 * sin(uTime * 1.7 + aSeed.y * 30.0);
vA = mix(dust, blink, smoothstep(0.2, 0.55, uNight)) * smoothstep(0.6, 3.0, depth) * (1.0 - smoothstep(28.0, 42.0, depth)) * smoothstep(11.0, 9.0, abs(x));
gl_PointSize = clamp((0.09 + aSeed.z * 0.07) * mix(0.55, 1.0, uNight) * uScale / max(depth, 0.5), 1.2, 48.0);
gl_Position = projectionMatrix * mv;
}
`,Oo=`
uniform vec3 uGlow;
uniform float uNight;
varying float vA;
void main() {
float d = length(gl_PointCoord - 0.5);
float core = smoothstep(0.14, 0.0, d);
float halo = smoothstep(0.5, 0.0, d) * 0.45;
vec3 fly = uGlow * halo + vec3(0.9, 1.5, 1.15) * core;
vec3 mote = vec3(1.0, 0.88, 0.7) * (halo * 0.6 + core * 0.8);
gl_FragColor = vec4(mix(mote, fly, smoothstep(0.2, 0.55, uNight)), vA);
}
`,Go=`
uniform float uSeed;
uniform float uShaft;
uniform float uFace;
uniform vec3 uSun;
${Kt}
varying vec2 vUv;
varying vec3 vWorld;
varying float vDepth;
${se}
void main() {
float s = vUv.x + (1.0 - vUv.y) * 0.42;
float b = soft(vec2(s * 5.0 + uSeed * 13.0, uTime * 0.035 + uBreeze * 0.12 + uSeed * 5.0));
float beams = smoothstep(0.5, 0.78, b);
float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y))
* smoothstep(0.0, 0.2, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
float near = smoothstep(2.0, 9.0, vDepth) * (1.0 - smoothstep(40.0, 70.0, vDepth));
float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + uSeed * 20.0);
gl_FragColor = vec4(uSun * beams * fade * near * shimmer * uShaft * uFace * 0.26, 1.0);
}
`,qo=`
attribute vec4 aSeed;
uniform float uTime;
uniform float uReveal;
uniform float uScale;
varying float vA;
void main() {
vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
float depth = -mv.z;
float on = smoothstep(aSeed.x, aSeed.x + 0.06, uReveal);
float bl = step(0.985, fract(sin(floor(uTime * 0.7 + aSeed.y * 13.0) * 91.3 + aSeed.z * 17.0) * 43758.5));
vA = on * (1.0 - bl) * (0.55 + 0.45 * aSeed.w);
gl_PointSize = clamp(0.32 * uScale / max(depth, 1.0), 1.2, 6.0);
gl_Position = projectionMatrix * mv;
}
`,Xo=`
uniform vec3 uGlow;
varying float vA;
void main() {
float d = length(gl_PointCoord - 0.5);
gl_FragColor = vec4(mix(uGlow, vec3(0.75, 1.0, 0.85), 0.35), smoothstep(0.5, 0.15, d) * vA);
}
`,qe=`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,Vo=`
uniform float uOpen;
uniform float uAlpha;
uniform float uGaze;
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
float slit = smoothstep(0.1, 0.03, abs(q.x - uGaze * 0.34));
float halo = exp(-dot(q, q) * 1.6) * 0.3 * uOpen;
acc += inside * (1.0 - 0.9 * slit) + halo;
}
gl_FragColor = vec4(uGlow * 1.25 * acc, 1.0) * uAlpha;
}
`,jo=qe,$o=`
uniform float uTime;
uniform vec3 uWarm;
uniform vec3 uEmber;
uniform float uFire;
uniform float uBreeze;
varying vec2 vUv;
${Me}
void main() {
float x = (vUv.x - 0.5) * 2.0, y = vUv.y, t = uTime;
float sway = fbm(vec2(x * 1.6, y * 1.7 - t * 1.25));
float lick = fbm(vec2(x * 4.2 + sway * 1.5, y * 3.0 - t * 2.3) + 7.0);
float thread = fbm(vec2(x * 11.0 + sway * 5.0, y * 2.6 - t * 3.1) + 3.0);
x += (sway - 0.47) * 1.15 * y + sin(t * 1.7) * 0.05 * y - (uBreeze - 0.3) * 0.5 * y * y;
float w = 0.62 * smoothstep(-0.12, 0.16, y) * pow(max(1.0 - y, 0.0), 0.9) + 0.02;
float heat = 1.0 - abs(x) / w - y * 0.35 + (lick - 0.5) * (0.7 + 2.4 * y);
heat *= smoothstep(1.0, 0.72, y) * smoothstep(0.0, 0.07, y + (thread - 0.5) * 0.06);
float body = smoothstep(0.02, 0.5, heat);
float core = smoothstep(0.42, 1.0, heat + (thread - 0.5) * 0.9 - y * 0.25);
vec3 col = mix(uEmber * vec3(1.0, 0.5, 0.2), vec3(1.0, 0.4, 0.09), smoothstep(0.05, 0.6, heat));
col = mix(col, vec3(1.12, 0.68, 0.24), core);
col *= 0.42 + 0.95 * thread;
gl_FragColor = vec4(col, body * (0.4 + 0.5 * smoothstep(0.1, 0.55, heat)) * uFire);
}
`,Yo=`
attribute vec4 aSeed;
uniform float uTime;
uniform float uBreeze;
uniform float uScale;
uniform float uFire;
varying float vA;
varying float vAge;
${Me}
void main() {
float life = 1.6 + aSeed.x * 2.2, c = uTime / life + aSeed.y, n = floor(c), f = fract(c);
vec2 r = vec2(hash(vec2(n * 0.137, aSeed.z)), hash(vec2(aSeed.w, n * 0.219)));
float up = 1.0 - pow(1.0 - f, 1.7), curl = f * 5.0 + r.x * 6.283;
vec3 p = position + vec3(
(r.y - 0.5) * 0.55 + (sin(curl) * 0.16 + sin(curl * 2.7 + uTime * 0.6) * 0.07) * up * 2.0 + uBreeze * up * up * 1.1,
0.35 + up * (0.9 + 2.6 * r.x), (aSeed.x - 0.5) * 0.4);
vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
vAge = f;
vA = smoothstep(0.0, 0.05, f) * pow(1.0 - f, 1.3) * (0.65 + 0.35 * sin(uTime * 13.0 + aSeed.z * 40.0)) * step(0.3, r.y) * uFire;
gl_PointSize = clamp((0.035 + 0.04 * aSeed.w) * (1.0 - 0.5 * f) * uScale / max(-mv.z, 0.5), 1.5, 14.0);
gl_Position = projectionMatrix * mv;
}
`,Ko=`
varying float vA;
varying float vAge;
void main() {
float d = length(gl_PointCoord - 0.5);
vec3 col = mix(vec3(1.5, 0.66, 0.18), vec3(0.95, 0.2, 0.04), smoothstep(0.0, 0.55, vAge));
gl_FragColor = vec4(col, smoothstep(0.5, 0.12, d) * vA);
}
`,Zo=`
attribute vec4 aSeed;
uniform float uCamZ;
uniform float uScale;
uniform vec3 uMoon;
${Kt}
varying vec4 vCol;
varying vec3 vTurn;
${Me}
${Ro}
void main() {
float z = uCamZ + 1.0 - mod(uCamZ + 1.0 - position.z, 34.0);
float life = 8.0 + aSeed.x * 7.0, c = uTime / life + aSeed.y, n = floor(c), f = fract(c);
float fall = min(f / 0.84, 1.0), t = fall * life, air = smoothstep(1.0, 0.9, fall);
float swing = t * (1.5 + aSeed.z * 0.7) + aSeed.w * 6.283;
float x = position.x + (hash(vec2(n * 0.173, aSeed.z)) - 0.5) * 9.0 + t * (0.25 + 0.3 * aSeed.w);
x += air * (sin(swing) * 0.5 + wind(x, z, uTime) * sin(fall * 3.1416) * 0.9);
float y = 0.03 + position.y * (1.0 - fall) * (1.0 - 0.25 * fall) + air * cos(swing * 2.0) * 0.12;
vec3 p = vec3(pathX(z) + x, y, z);
vec4 mv = viewMatrix * vec4(p, 1.0);
float depth = -mv.z, fd = depth * uFogDensity;
float tip = abs(cos(swing * 0.8 + aSeed.x * 9.0));
vTurn = vec3(aSeed.w * 6.283 + sin(swing) * 0.9 + t * (aSeed.z - 0.5) * 1.6, mix(0.3, 0.25 + 0.75 * tip, air), 0.0);
vec3 leaf = mix(vec3(0.62, 0.3, 0.12), vec3(0.4, 0.42, 0.16), step(0.6, aSeed.z));
float lamp = 0.0;
for (int i = 0; i < 3; i++) { vec3 d = uLights[i].xyz - p; lamp += max(uLights[i].w, 0.0) / (1.0 + dot(d, d) * 0.5); }
vec3 col = leaf * (uSky * 6.0 + uMoon * (0.25 + 0.55 * tip) * mix(1.0, 0.45, uNight) + uWarm * min(lamp, 1.2) * uLit * 0.4) * mix(1.0, 0.7, uNight);
vCol.rgb = mix(uFog, col, exp(-fd * fd));
vCol.a = smoothstep(0.0, 0.06, f) * (1.0 - smoothstep(0.93, 1.0, f)) * smoothstep(2.0, 4.0, depth) * (1.0 - smoothstep(22.0, 32.0, depth)) * step(uNight * 0.55, aSeed.x);
gl_PointSize = vTurn.z = clamp((0.13 + aSeed.w * 0.07) * uScale / max(depth, 0.5), 2.0, 64.0);
gl_Position = vCol.a > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`,Jo=`
varying vec4 vCol;
varying vec3 vTurn;
void main() {
vec2 q = gl_PointCoord * 2.0 - 1.0;
float c = cos(vTurn.x), s = sin(vTurn.x), soften = 2.5 / vTurn.z;
q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
float r = 1.0 - q.x * q.x * 1.15, edge = 0.5 * vTurn.y * r - abs(q.y);
float a = smoothstep(-soften, soften, edge) * step(0.0, r) * vCol.a;
if (a < 0.02) discard;
gl_FragColor = vec4(vCol.rgb * (q.y > 0.0 ? 1.0 : 0.72), a);
}
`,Qo=`
uniform float uFace;
${Kt}
varying vec2 vUv;
varying vec3 vWorld;
varying float vDepth;
${se}
${be}
void main() {
float y = vUv.y, t = uTime;
float up = y * 6.5, rise = up - t * 0.9;
float x = vUv.x * 8.0 - 1.6 - (0.12 + 0.5 * uBreeze) * pow(up, 1.35) * 0.42 - (soft(vec2(rise * 0.55, 4.0)) - 0.5) * 1.5 * min(up * 0.6, 1.0);
float wide = 0.13 + 0.2 * up;
float n = soft(vec2(x * 1.5 + 9.0, rise * 1.3)), m = soft(vec2(x * 2.4 + n * 1.6, rise * 1.8 + 5.0));
float body = smoothstep(1.1, 0.05, abs(x) / wide + (n - 0.42) * 1.7) * smoothstep(0.02 + 0.3 * y, 0.66 + 0.1 * y, m);
float fd = vDepth * uFogDensity;
float a = body * smoothstep(0.0, 0.02, y) * pow(1.0 - y, 1.3) * 0.8 * exp(-fd * fd) * uFace;
if (a < 0.004) discard;
vec3 col = mix(vec3(dot(uFogLow, vec3(0.34))), uFogLow, 0.55) * 1.7 + uSky * 1.5 + airlight(toward(vWorld)) + warmth(0.8) * 0.22 * (1.0 - smoothstep(0.0, 0.25, y));
gl_FragColor = vec4(col, a);
}
`,Wo=`
varying vec2 vUv;
varying float vY;
void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vY = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }
`,Ho=`
uniform vec3 uColor;
uniform float uIntensity;
varying vec2 vUv;
varying float vY;
void main() {
float d = length(vUv - 0.5) * 2.0;
float g = exp(-d * d * 4.0) * 0.4 + exp(-d * 11.0) * 0.3;
gl_FragColor = vec4(uColor, g * uIntensity * smoothstep(1.0, 0.6, d) * smoothstep(0.0, 1.1, vY));
}
`,t0=qe,e0=`
uniform float uTime;
uniform float uIntensity;
uniform vec3 uGlow;
varying vec2 vUv;
void main() {
float half_ = mix(0.5, 0.16, vUv.y);
float x = abs(vUv.x - 0.5) / half_;
float body = smoothstep(1.0, 0.55, x) * smoothstep(1.0, 0.75, vUv.y) * smoothstep(0.0, 0.2, vUv.y);
float bands = 0.75 + 0.25 * sin(vUv.y * 26.0 + uTime * 3.0);
vec3 col = mix(uGlow, vec3(0.85, 1.0, 0.92), 0.45);
gl_FragColor = vec4(col, body * bands * uIntensity * 0.32);
}
`;var Te=h=>2.2*Math.sin(h*.045)+1.2*Math.sin(h*.11+1.3),o0=(h,e,t)=>{let n=h*.09+e*.05-t*.75,a=Math.max(0,Math.sin(n+.8*Math.sin(n*.37+2)));return .3+.1*Math.sin(n*2.3+e*.4)+a*a*(.55+.45*Math.sin(n*.23+1))},ie=h=>{let e=a=>{let i=Math.sin(a*127.1)*43758.5453;return i-Math.floor(i)},t=Math.floor(h),n=h-t;return e(t)+(e(t+1)-e(t))*n*n*(3-2*n)},Xe=h=>new _((h>>16&255)/255,(h>>8&255)/255,(h&255)/255),G=(h,e,t)=>new _(h,e,t),st={warm:Xe(16691602),ember:Xe(12080431),glow:Xe(111468)},ft=[{id:"arrival",cam:9,look:0,night:0},{id:"lookout",cam:-15,look:3.4,night:.16},{id:"grove",cam:-41,look:2.2,lookPortrait:3.6,night:.36},{id:"sapling",cam:-69,look:1.3,night:.56},{id:"workshop",cam:-92,look:-2.4,night:.74},{id:"trails",cam:-117,look:1.8,night:.9},{id:"campfire",cam:-141,look:.4,night:1}],n0=h=>{if(h>=ft[0].cam)return 0;for(let e=0;e<ft.length-1;e++){let t=ft[e],n=ft[e+1];if(h>=n.cam)return t.night+(n.night-t.night)*((t.cam-h)/(t.cam-n.cam))}return 1},ke=[{n:0,top:5076372,mid:14464160,horizon:16758908,halo:16759668,fog:7174778,fogLow:9538166,scatter:G(.46,.25,.08),density:.018,base:1124122,sky:G(.026,.055,.054),moon:16761722,lx:.95,ly:.32,ground:1779479,path:6309426,ridge0:13346444,ridge1:10849916,ridge2:8552304,exposure:1,contrast:.32,saturation:1,glow:.55,rays:.5,lift:G(0,.014,.018),gain:G(1.03,.99,.96)},{n:.16,top:3890812,mid:14064258,horizon:16753254,halo:16754275,fog:6056560,fogLow:8221544,scatter:G(.46,.21,.07),density:.021,base:992029,sky:G(.024,.048,.056),moon:16757364,lx:.95,ly:.35,ground:1516313,path:5389617,ridge0:12091244,ridge1:8745323,ridge2:6317412,exposure:1.02,contrast:.32,saturation:1,glow:.6,rays:.5,lift:G(0,.014,.022),gain:G(1.04,.99,.95)},{n:.36,top:3229023,mid:12421756,horizon:16754808,halo:16752496,fog:4542300,fogLow:6971232,scatter:G(.36,.17,.08),density:.026,base:859164,sky:G(.022,.04,.054),moon:16756876,lx:.95,ly:.4,ground:1187098,path:3945262,ridge0:7298923,ridge1:5198431,ridge2:3951191,exposure:1.05,contrast:.32,saturation:.96,glow:.95,rays:.3,lift:G(0,.012,.022),gain:G(1.04,.99,.96)},{n:.56,top:1190470,mid:3495290,horizon:9210520,halo:12089962,fog:2178642,fogLow:3364460,scatter:G(.12,.09,.09),density:.029,base:464155,sky:G(.014,.034,.054),moon:9682134,lx:.8,ly:.6,ground:529176,path:2239539,ridge0:3427430,ridge1:2572630,ridge2:1980231,exposure:1.08,contrast:.32,saturation:.94,glow:1.6,rays:0,lift:G(0,.01,.022),gain:G(1,1,1.02)},{n:.74,top:464170,mid:1323596,horizon:3103340,halo:10256248,fog:1060414,fogLow:1721940,scatter:G(.09,.12,.13),density:.03,base:331540,sky:G(.01,.028,.042),moon:10471122,lx:.76,ly:.66,ground:331539,path:1581864,ridge0:1785422,ridge1:1455170,ridge2:1059382,exposure:1.1,contrast:.32,saturation:.95,glow:1.9,rays:.4,lift:G(0,.012,.02),gain:G(1.03,1,.98)},{n:.9,top:200215,mid:930618,horizon:2118485,halo:9402984,fog:797488,fogLow:1392703,scatter:G(.045,.075,.07),density:.031,base:265486,sky:G(.008,.028,.032),moon:10144706,lx:.73,ly:.69,ground:265227,path:1383966,ridge0:1523520,ridge1:1193013,ridge2:862507,exposure:1.1,contrast:.32,saturation:.95,glow:1.9,rays:.35,lift:G(0,.014,.016),gain:G(1.04,1,.96)},{n:1,top:67339,mid:466464,horizon:1524286,halo:8810586,fog:598304,fogLow:1061937,scatter:G(.03,.08,.065),density:.033,base:199690,sky:G(.005,.022,.021),moon:8830894,lx:.72,ly:.7,ground:198920,path:1251863,ridge0:1126959,ridge1:928296,ridge2:663583,exposure:1.1,contrast:.34,saturation:1,glow:1.9,rays:0,lift:G(0,.012,.012),gain:G(1.05,1,.94)}].map(h=>Object.fromEntries(Object.entries(h).map(([e,t])=>[e,typeof t=="number"&&t>2?Xe(t):t]))),C=Object.fromEntries(Object.entries(ke[0]).map(([h,e])=>[h,e.clone?e.clone():e])),s0=[{id:"onboarding",name:"Host Onboarding",value:"$3.4M",impact:3.4,url:"/case-studies/host-onboarding.html",dx:6.2,z:-60},{id:"dashboard",name:"Host Dashboard",value:"$1.5M",impact:1.5,url:"/case-studies/host-dashboard.html",dx:9.4,z:-54.5},{id:"lifecycle",name:"Lifecycle Email",value:"$1.2M",impact:1.2,url:"/case-studies/lifecycle-campaigns.html",dx:13,z:-63},{id:"payinfull",name:"Pay-in-Full",value:"$4M",impact:4,url:"/case-studies/pay-in-full.html",dx:7.4,z:-69},{id:"claims",name:"Inspection & Claims",value:"$500K",impact:.5,url:null,dx:16,z:-58}],a0=[...s0.filter(h=>h.url).sort((h,e)=>e.impact-h.impact).map(h=>({id:h.id,name:h.name,value:h.value,url:h.url,tree:h.id})),{id:"all",name:{de:"Alle Projekte",fr:"Tous les projets"}[document.documentElement.lang]||"All the work",value:"",url:"/work.html",tree:null}],le={dx:2.6,z:-47.5},Ve=typeof MessageChannel<"u"?new MessageChannel:null,ao=[];Ve&&(Ve.port1.onmessage=()=>ao.shift()?.());var r0=performance.now(),N0=()=>performance.now()-r0<30?Promise.resolve():new Promise(h=>{ao.push(()=>{r0=performance.now(),h()}),Ve?Ve.port2.postMessage(0):setTimeout(()=>ao.shift()?.(),0)}),ro=new URL("./forest-paint.js",import.meta.url);ro.search=new URL(import.meta.url).search;function B0(h,e){if(!h.length||typeof Worker>"u"||typeof OffscreenCanvas>"u")return Promise.reject();let t=navigator.hardwareConcurrency||2,n=Math.max(1,Math.min(t>=8?5:3,t-1));return new Promise((a,i)=>{let f=new Array(h.length),l=[],m=0,k=h.length,v=!1,S=()=>{v||(v=!0,l.forEach(g=>g.terminate()),i())},x=g=>{if(m<h.length){let T=m++;g.postMessage({i:T,job:h[T]})}};for(let g=0;g<n;g++){let T;try{T=new Worker(ro)}catch{return S()}l.push(T),T.onerror=S,T.onmessage=({data:y})=>{if(y.error)return S();f[y.i]=y.pk,e(),--k===0?(l.forEach(F=>F.terminate()),a(f)):x(T)},x(T)}})}var I0=()=>new Promise((h,e)=>{let t=document.createElement("script");t.src=ro,t.onload=()=>h(window.forestPainters),t.onerror=e,document.head.append(t)});async function i0({quality:h=1,onProgress:e=()=>{},note:t=()=>{}}={}){let n=[],a=o=>(n.push(o),o),i=re(2026),f=(o,s)=>o+(s-o)*i(),l=o=>Math.round(o*h),m={uTime:{value:0},uLights:{value:Array.from({length:It},()=>new Ue)},uLit:{value:0},uNoise:{value:null},uSkins:{value:null},uWarm:{value:st.warm},uGlow:{value:st.glow},uFog:{value:C.fog},uFogLow:{value:C.fogLow},uFogDensity:{value:.031},uScatter:{value:C.scatter},uSky:{value:C.sky},uCam:{value:new _},uSunDir:{value:new _(0,0,-1)},uFacing:{value:new _(0,0,1)},uNight:{value:0},uLightDir:{value:new _(.72,.7,0)},uBill:{value:0},uBillRight:{value:new _(1,0,0)},uBreeze:{value:.4},uDrift:{value:0}},k=h<1?512:1024,v={noise:["paintNoise",137,{W:512}],path:["paintPath",151,{S:k}],floor:["paintFloor",152,{S:k}],bark:["paintBark",153,{S:k/2}],stone:["paintStone",154,{S:k/2}],leaves:["paintLeaves",155,{S:k/2}],gnarledA:["paintGnarled",11,{W:l(1024),H:l(1536),glow:.55}],gnarledB:["paintGnarled",29,{W:l(1024),H:l(1536),glow:.3}],gnarledEyes:["paintGnarled",29,{W:l(1024),H:l(1536),glow:.3,hollowEyes:!0}],gnarledC:["paintGnarled",47,{W:l(1024),H:l(1536),glow:.8,crown:.8}],groveA:["paintGnarled",83,{W:l(1024),H:l(1536),glow:1,roots:1.4,crown:.9}],groveB:["paintGnarled",97,{W:l(1024),H:l(1536),glow:1,roots:1.3,crown:1}],cedarA:["paintCedar",5,{W:l(640),H:l(1536)}],cedarB:["paintCedar",17,{W:l(640),H:l(1536)}],cedarC:["paintCedar",23,{W:l(512),H:l(1280)}],deadA:["paintDead",31,{W:l(768),H:l(1280)}],deadB:["paintDead",61,{W:l(640),H:l(1152)}],fernA:["paintFern",3,{W:l(1024),H:l(768)}],fernB:["paintFern",9,{W:l(1024),H:l(768),glow:1}],grassA:["paintGrass",7,{W:l(2048),H:l(512)}],grassB:["paintGrass",13,{W:l(2048),H:l(512),spores:.06}],tuftA:["paintTuft",19,{W:l(512),H:l(384)}],tuftB:["paintTuft",103,{W:l(512),H:l(384)}],fungi:["paintFungi",107,{W:l(512),H:l(320)}],rocksA:["paintRocks",21,{W:l(768),H:l(384)}],rocksB:["paintRocks",37,{W:l(768),H:l(384),moss:.8}],signpost:["paintSignpost",41,{W:l(640),H:l(1024)}],cabin:["paintCabin",43,{W:l(1024),H:l(896)}],lookout:["paintLookout",53,{W:l(1408),H:l(1152)}],sapling:["paintSapling",59,{W:l(512),H:l(768)}],figure:["paintFigure",67,{W:l(448),H:l(1536)}],hand:["paintHand",71,{W:l(640),H:l(384)}],post:["paintLanternPost",73,{W:l(320),H:l(896)}],lantern:["paintLantern",74,{W:l(224)}],lanternB:["paintLantern",80,{W:l(224),tall:1.08,string:1.34}],waypost:["paintWaypost",79,{W:l(512),H:l(1024)}],campfire:["paintCampfire",89,{W:l(1024),H:l(512)}],hollow:["paintHollow",113,{W:l(1024),H:l(640)}],saucer:["paintSaucer",127,{W:l(512),H:l(320)}]};await Promise.race([Promise.all([document.fonts?.load('600 64px "Inter Tight"'),document.fonts?.load("800 64px Syne")]),new Promise(o=>setTimeout(o,2500))]).catch(()=>{}),a0.forEach((o,s)=>{v["board"+s]=()=>Po(101+s*7,{W:l(1152),H:l(208),name:o.name.toUpperCase(),value:o.value,dir:1})});let S={},x=Object.keys(v),g=performance.now(),T=0,y=()=>e(Math.min(1,++T/x.length)),F=null,D=async o=>{let s=v[o];S[o]=typeof s=="function"?s():(F||(F=await I0()))[s[0]](...s.slice(1)),y(),await N0()},U=x.filter(o=>Array.isArray(v[o])),B=await B0(U.map(o=>v[o]),()=>y()).catch(()=>null);B&&U.forEach((o,s)=>{S[o]=B[s]});for(let o of x)S[o]||await D(o);console.info(`[forest] painted ${x.length} textures in ${Math.round(performance.now()-g)}ms${B?" (workers)":""}`);let Y=m.uNoise.value={w:S.noise.w,h:S.noise.h,data:S.noise.data,repeat:!0},et=(o,s)=>{let{w:c,h:u}=S[o[0]],M=new Uint8Array(c*u*4*o.length);return o.forEach((A,P)=>{M.set(S[A].data,P*c*u*4),delete S[A]}),{w:c,h:u,data:M,layers:o.length,repeat:!0,aniso:s}},mt=et(["path","floor"],4),Tt=m.uSkins.value=et(["bark","stone","leaves"],4),pt={},bt=(o,s=5)=>{if(pt[o])return pt[o];let c=S[o];return pt[o]={key:o,pk:c,tex:{w:c.w,h:c.h,data:c.data},rimPx:s,items:[]},c.data=null,pt[o]},L=(o,s,c,u,M,A={})=>{let P=bt(o,A.rimPx),K={x:s,y:c,z:u,h:M,w:M*P.pk.aspect,shade:A.shade??f(.78,1.22),seed:A.seed??i(),sway:A.sway??1,emit:A.emit??0,opacity:A.opacity??1,flip:A.flip??(i()<.5?-1:1),glow:A.glow??1,rim:A.rim??1,g:P,index:P.items.length};return P.items.push(K),K},ot=(o,s)=>{let[c,u]=o.g.pk.anchors[s];return new _(o.x+(c-.5)*o.w*o.flip,o.y+u*o.h,o.z+.02)},p=(o,s)=>Te(s)+o,I=[{x:p(0,4),z:4,r:12},{x:p(6.5,-25),z:-25,r:6},{x:p(8,-60),z:-60,r:9.5},{x:p(2.6,-79),z:-79,r:4.5},{x:p(-7.5,-104),z:-104,r:7.5},{x:p(3.3,-126),z:-126,r:3.4},{x:p(16,-160),z:-160,r:19},{x:p(.5,-150),z:-150,r:6.5}],z=(o,s,c=0)=>I.every(u=>Math.hypot(o-u.x,s-u.z)>u.r+c),J=o=>{let s=i()*o.reduce((c,u)=>c+u[1],0);for(let[c,u]of o)if((s-=u)<=0)return c;return o[0][0]},vt={gnarledA:[15,24],gnarledB:[14,22],gnarledC:[13,20],cedarA:[22,34],cedarB:[20,30],cedarC:[16,26],deadA:[9,15],deadB:[8,13]},Rt=o=>o.startsWith("gnarled")?5:o.startsWith("dead")?4:6,fe=o=>o==="gnarledC"?1.2:1,gt=-72,Ot=(o,s)=>o==="gnarledB"&&s<gt?"gnarledEyes":o;for(let o=24;o>-200;o-=f(3.4,5.6))for(let s of[-1,1]){let c=o>-45?.25:1,u=J([["gnarledA",3],["gnarledB",2],["gnarledC",2],["cedarC",1],["deadA",1.4*c],["deadB",1.2*c]]),M=f(Rt(u),Rt(u)+4.5),A=o+f(-1.2,1.2),P=p(s*M,A);z(P,A,1)&&L(Ot(u,A),P,0,A,f(...vt[u]),{glow:fe(u)})}for(let o=24;o>-215;o-=f(2.6,4.4))for(let s of[-1,1]){let c=J([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1.5],["gnarledB",1],["deadA",.6]]),u=o+f(-1,1),M=p(s*f(9.5,22),u);z(M,u,2)&&L(Ot(c,u),M,0,u,f(...vt[c])*.68,{rim:.8})}for(let o=14;o>-235;o-=f(2,3.4))for(let s of[-1,1]){let c=J([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1]]),u=o+f(-1,1),M=p(s*f(22,46),u);z(M,u,3)&&L(c,M,0,u,f(...vt[c])*.55,{rim:.6,sway:.5})}for(let o=0;o<26;o++){let s=f(-162,-182),c=J([["cedarA",2],["gnarledA",2],["gnarledB",1],["cedarB",2]]);L(c,p(f(-14,14),s),0,s,f(...vt[c]))}for(let o=22;o>-172;o-=f(1.1,2.4))for(let s of[-1,1]){if(i()<.25)continue;let c=f(2.3,6.5),u=o+f(-.5,.5),M=p(s*c,u);z(M,u,.5)&&(c<4.5&&ft.some(A=>u<A.cam&&u>A.cam-7)||L(i()<.3?"fernB":"fernA",M,0,u,f(.8,1.3)+c*.14,{glow:1,rim:.9}))}for(let o=22;o>-172;o-=f(2.2,3.6))for(let s of[-1,1]){let c=f(.8,1.5),u=o+f(-.4,.4),M=c*4;L(i()<.3?"grassB":"grassA",p(s*(f(1.25,1.9)+M/2),u),0,u,c,{glow:1.2,rim:.45})}for(let o=18;o>-165;o-=f(5,11)){let s=i()<.5?-1:1,c=o,u=p(s*f(2.6,10),c);z(u,c,-1)&&L(i()<.5?"rocksA":"rocksB",u,0,c,f(.9,2.4),{glow:1})}let Ct=[],St=(o,s,c={})=>{let u={pos:o,base:s,lit:c.lit??0,target:c.lit??0,seed:i()*100,ignite:c.ignite??null,flick:c.flick??1,item:c.item,halo:null};return Ct.push(u),u},H=Ie(),V=Ie(.5),nt=[],it=(o,s,c,u)=>{let M=a(new rt(H,new at({uniforms:{uColor:{value:c},uIntensity:{value:0}},vert:Wo,frag:Ho,blend:"add"}),5));M.position.copy(o),M.scale.set(s,s,1),nt.push(M);let A={mesh:M,light:u,size:s};return u&&(u.halo=A),A},Et=[],Gt=(o,s,c)=>{let u=ot(s,"hook"),M=ot(s,"lantern"),A=u.y-M.y,P=A/(1-S[o].anchors.lantern[1]),K=L(o,u.x,u.y-P,s.z+.02,P,{flip:1,sway:0,glow:0,seed:.5,...c}),$t=2.7+.5*Math.sin(s.z*7.7);return Et.push({item:K,hook:u,drop:A,beat:$t,a:null,v:0,carry:[]}),K},Zt=o=>{Et[Et.length-1].carry.push({v:o,x:o.x,y:o.y})},Lt=1;for(let o=-1;o>-150;o-=7.6){if(Math.abs(o-le.z)<3.5||Math.abs(o+79)<3.5||o<-140){Lt=-Lt;continue}let s=Math.abs(o+126)<3.5?-127.6:Math.abs(o+16.2)<1?-13.3:o,c=2.3*Lt,u=L("post",p(c,s),0,s,2.9,{flip:-Lt,sway:0,glow:0,shade:1,rim:.4}),M=ot(u,"lantern"),A=St(M,1,{ignite:s,item:Gt("lantern",u,{shade:1,rim:.4})}),P=it(M,2.6,st.warm,A);Zt(M),Zt(P.mesh.position),Lt=-Lt}L("lookout",p(8.5,-24),0,-24,3.9,{flip:-1,sway:1,glow:1});let _t={};s0.forEach((o,s)=>{let c=7+o.impact*5.2,u=p(o.dx,o.z),M=L(s%2?"groveB":"groveA",u,0,o.z,c,{glow:2.2,shade:.9,flip:s%2?-1:1}),A=St(new _(u,.5,o.z+.6),-.9,{lit:.55});it(new _(u,.5,o.z+.4),3.5+o.impact*1.2,st.glow,A),_t[o.id]={tree:M,root:A}});let he=p(le.dx,le.z),ze=L("waypost",he,0,le.z,4.1,{flip:1,sway:0,shade:1.05,glow:1,rim:.8}),d=ot(ze,"lantern"),w=St(d.clone().add(new _(0,0,.35)),1.35,{ignite:le.z+4,item:Gt("lanternB",ze,{shade:1.05,rim:.8})});Zt(w.pos),Zt(it(d,2.4,st.warm,w).mesh.position);let E=.44,N=.09,Q=3.12-E,W=a0.map((o,s)=>{let c="board"+s,u=E*S[c].aspect,M=L(c,he+u*.41,Q-s*(E+N),le.z+.04+s*.002,E,{flip:1,sway:0,shade:1.15,emit:0,glow:0,rim:.7});return{...o,item:M,w:u,lit:0,hover:0,start:null,rect:null,link:o.tree?_t[o.tree]:null}}),X=null,lt=L("sapling",p(2.7,-79),0,-79,3.3,{glow:1.6,shade:.9,flip:1}),ue=St(new _(lt.x,1.6,lt.z+.3),-2.2,{lit:1});ue.boost=1.35,it(new _(lt.x,1.5,lt.z+.1),6,st.glow,ue);let qt=L("cabin",p(-7.6,-104),0,-104,7,{flip:1,sway:0,shade:1,emit:1}),Dt=ot(qt,"window");it(Dt,4.5,st.warm,St(Dt.clone().add(new _(0,0,1.2)),1.7,{ignite:-101,item:qt}));let de=ot(qt,"lantern");it(de,1.6,st.warm,St(de.clone().add(new _(0,0,.5)),.7,{ignite:-101}));let me=ot(qt,"chimney"),Xt=-94.5,Jt=p(-5.2,Xt),pe=L("gnarledEyes",Jt,0,Xt,15,{flip:1,glow:.8}),ve=ot(pe,"t20"),Pt=ve.x+pe.g.pk.anchors.w20[0]*pe.w*.5,wt=L("hand",Pt+.85,ve.y-.62,Xt-.06,1.25,{flip:-1,sway:0,shade:.8,rim:1.2}),ht={item:wt,baseX:wt.x,t:0,gone:!1};L("signpost",p(3.3,-126),0,-126,3.6,{flip:1,sway:0,shade:1.1});let kt=p(.6,-150);L("campfire",kt,0,-150,1.06,{flip:1,sway:0,shade:1,emit:1}),L("rocksA",kt-2.6,0,-149.2,.9,{flip:1}),L("rocksB",kt+2.8,0,-150.6,1,{flip:-1});let At=St(new _(kt,.9,-149.6),4.6,{ignite:-120,flick:2.2});it(new _(kt,.8,-149.9),6.5,st.warm,At);let xt=a(new rt(V,new at({uniforms:{uTime:m.uTime,uBreeze:m.uBreeze,uWarm:{value:st.warm},uEmber:{value:st.ember},uFire:{value:0}},vert:jo,frag:$o,blend:"add"}),6));xt.position.set(kt,.12,-149.95),xt.scale.set(1.5,1.75,1),nt.push(xt);let Qt=-116,so=L("figure",p(10.5,Qt),0,Qt,7.2,{flip:1,sway:.2,shade:.7,opacity:0,glow:1.6,rim:.7}),Vt={item:so,op:0,gone:!1},Mt=re(4242),tt=(o,s)=>o+(s-o)*Mt(),Ee=(o={})=>({shade:tt(.8,1.15),seed:Mt(),flip:Mt()<.5?-1:1,...o}),ge={dx:10.5,z:-88},Pe=L("hollow",p(ge.dx,ge.z),0,ge.z,3.4,{flip:1,sway:0,shade:.85,seed:.37,glow:.9,rim:.9}),Wt=ot(Pe,"mouth"),m0=ot(Pe,"mouthTop"),p0=it(Wt.clone().add(new _(0,-.2,.35)),3.4,st.glow,null);for(let o of Object.values(pt))if(o.key!=="hollow")for(let s of o.items)s.z>ge.z-1.2&&s.z<ge.z+7&&Math.abs(s.x-Pe.x)<3.2+s.w*.2&&(s.opacity=0);for(let o=0;o<70;o++){let s=tt(25,58),c=tt(-34,34),u=["cedarA","cedarB","gnarledA","gnarledC","cedarC","deadA"][Math.floor(Mt()*6)];L(u,p(c,s),0,s,tt(...vt[u])*(Math.abs(c)>14?.7:1),Ee({rim:.8}))}for(let o=26;o<40;o+=tt(1.4,2.6))for(let s of[-1,1]){let c=o+tt(-.5,.5),u=tt(2.3,7);L(Mt()<.3?"fernB":"fernA",p(s*u,c),0,c,tt(.8,1.3)+u*.14,Ee({glow:1,rim:.9}))}for(let o=21;o>-166;o-=tt(.7,1.5))for(let s of[-1,1]){if(Mt()<.22)continue;let c=o+tt(-.3,.3);L(Mt()<.5?"tuftA":"tuftB",p(s*tt(1.15,2.1),c),-.01,c,tt(.2,.46),Ee({rim:.45,sway:1.6}))}for(let o=-34;o>-166;o-=tt(3.5,8)){let s=Mt()<.5?-1:1,c=o,u=p(s*tt(1.5,3.4),c);Math.abs(c+79)<3||Math.abs(c+150)<4||L("fungi",u,-.01,c,tt(.2,.42),Ee({glow:1.2,rim:.5,sway:0}))}let Ut={dx:-3.6,z:19.5,y:2.7},q=L("saucer",p(Ut.dx,Ut.z),Ut.y,Ut.z,.95,{flip:1,sway:0,shade:1,seed:.81,emit:0,glow:1.6,rim:1,opacity:0}),Ht={item:q,baseX:q.x,hover:0,rise:0,gone:!1},io=it(new _(q.x,Ut.y+.3,Ut.z+.2),2.2,st.glow,null),Fe=a(new rt(Ie(-.5),new at({uniforms:{uTime:m.uTime,uIntensity:{value:0},uGlow:{value:st.glow}},vert:t0,frag:e0,blend:"add"}),6));nt.push(Fe);let lo=[];for(let o of Object.values(pt)){let s=o.key,c=/^(gnarled|grove)/.test(s)?.11:/^cedar/.test(s)?.1:/^dead/.test(s)?.07:s==="cabin"?.36:s==="lookout"?.3:/^rocks/.test(s)?.28:s==="campfire"?.5:/^(waypost|signpost|post)$/.test(s)?.12:0;if(c)for(let u of o.items)u.opacity===0||/^rocks/.test(s)&&u.h<1.2||lo.push({x:u.x,z:u.z,r:Math.max(.3,u.w*c)})}let co=o=>{let s=o.g.matrix.data,c=o.index*16;s[c]=o.w*o.flip,s[c+5]=o.h,s[c+10]=1,s[c+12]=o.x,s[c+13]=o.y,s[c+14]=o.z,s[c+15]=1};for(let o of Object.values(pt)){let s=o.items.length,c=/^lantern/.test(o.key);if(/^rocks/.test(o.key))for(let P of o.items)P.sway=0;let M=!c&&o.items.some(P=>P.sway>0);o.matrix={data:new Float32Array(s*16),size:16,step:1,live:!0},o.a1={data:new Float32Array(s*4),size:4,step:1,live:!0},o.a2={data:new Float32Array(s*4),size:4,step:1,live:!0},o.items.forEach((P,K)=>{co(P),o.a1.data.set([P.shade,P.seed,P.sway,P.emit],K*4),o.a2.data.set([P.opacity,P.flip,P.glow,P.rim],K*4)});let A=a(new rt(zo(o.pk.hull,M?6:1).extend({instanceMatrix:o.matrix,aP1:o.a1,aP2:o.a2},s),new at({uniforms:{...m,map:{value:o.tex},uRimPx:{value:o.rimPx},uSkin:{value:o.pk.skin||0},uRoot:{value:o.key==="lookout"?.47:0},uHang:{value:c?1:0},uBase:{value:C.base},uMoon:{value:C.moon}},vert:Co,frag:Lo,cutout:!0})));A.cull=!1}let fo=(o,s,c)=>{o.data[s]!==Math.fround(c)&&(o.data[s]=c,o.dirty=!0)},Re=(o,s,c)=>fo(o.g.a1,o.index*4+s,c),te=(o,s,c)=>fo(o.g.a2,o.index*4+s,c),ho=o=>{co(o),o.g.matrix.dirty=!0},uo=a(new rt(H,new at({uniforms:{...m,uCamRight:{value:new _(1,0,0)},uCamUp:{value:new _(0,1,0)},uCamFwd:{value:new _(0,0,-1)},uTanHalf:{value:new _(1,1,0)},uMoon:{value:C.moon},uSunH:{value:.12},uSunA:{value:1},uDusk:{value:1},uMoonA:{value:0},uSun:{value:C.moon},uTop:{value:C.top},uMid:{value:C.mid},uHorizon:{value:C.horizon},uHalo:{value:C.halo},uRidge0:{value:C.ridge0},uRidge1:{value:C.ridge1},uRidge2:{value:C.ridge2}},vert:_o,frag:Do}),10));uo.cull=!1;let v0=a(new rt(new Yt({position:{data:new Float32Array([-130,0,-240,-130,0,60,130,0,-240,130,0,60]),size:3}},{index:{data:new Uint16Array([0,1,2,1,3,2])},count:6}),new at({uniforms:{...m,uEarth:{value:mt},uGround:{value:C.ground},uPath:{value:C.path},uMoon:{value:C.moon}},vert:Uo,frag:No}),5));v0.cull=!1;let ee=[],mo={...m,uSun:{value:C.moon},uShaft:{value:1}};for(let o=14;o>-62;o-=f(5,8)){let s=a(new rt(V,new at({uniforms:{...mo,uSeed:{value:i()},uFace:{value:1}},vert:Ge,frag:Go,blend:"add"}),3));ee.push(s),s.position.set(p(f(-7,7),o),-.5,o),s.scale.set(f(9,15),f(13,18),1)}for(let o=16;o>-200;o-=f(7,12)){let s=i()<.25,c=a(new rt(V,new at({uniforms:{...m,uOpacity:{value:s?f(.12,.2):f(.3,.55)},uSeed:{value:i()},uFace:{value:1}},vert:Ge,frag:Bo,blend:"normal"}),2));c.position.set(p(f(-5,5),o),s?-.5:-.2,o),c.scale.set(f(28,46),s?f(9,14):f(2.4,4.5),1),ee.push(c)}let $e=h<1?150:240,po=new Float32Array($e*3),vo=new Float32Array($e*4);for(let o=0;o<$e;o++)po.set([f(-11,11),f(.3,4.8),f(0,46)],o*3),vo.set([i(),i(),i(),i()],o*4);let oe=new at({uniforms:{uTime:m.uTime,uDrift:m.uDrift,uCamZ:{value:0},uScale:{value:800},uGlow:{value:st.glow},uNight:m.uNight},vert:Io,frag:Oo,blend:"add"}),Ye=(o,s)=>new Yt({position:{data:o,size:3},aSeed:{data:s,size:4}},{points:!0,count:o.length/3});a(new rt(Ye(po,vo),oe,8)).cull=!1;let go=(o,s,c,u,M)=>{let A=new Float32Array(o*3),P=new Float32Array(o*4);for(let K=0;K<o;K++)A.set([tt(-s,s),tt(c,u),tt(0,M)],K*3),P.set([Mt(),Mt(),Mt(),Mt()],K*4);return Ye(A,P)},g0=new at({uniforms:{...m,uMoon:{value:C.moon},uCamZ:oe.uniforms.uCamZ,uScale:oe.uniforms.uScale},vert:Zo,frag:Jo,blend:"normal"});a(new rt(go(h<1?48:80,11,5,10,34),g0,4)).cull=!1;let Ke=a(new rt(go(40,0,0,0,0),new at({uniforms:{uTime:m.uTime,uBreeze:m.uBreeze,uScale:oe.uniforms.uScale,uFire:xt.material.uniforms.uFire},vert:Yo,frag:Ko,blend:"add"}),7));Ke.position.copy(xt.position),Ke.cull=!1;let Ze=a(new rt(V,new at({uniforms:{...m,uFace:{value:1}},vert:Ge,frag:Qo,blend:"normal"}),2));Ze.scale.set(8,6.5,1),Ze.position.set(me.x+8*.3,me.y-.12,me.z-.1),ee.push(Ze);let Je=170,xo=new Float32Array(Je*2*3),yo=new Float32Array(Je*2*4);for(let o=0;o<Je;o++){let s=f(-182,-222),c=p(f(-2,44),s),u=f(1.2,11),M=[i()*.95,i(),i(),i()];xo.set([c-.11,u,s,c+.11,u,s],o*6),yo.set([...M,...M],o*8)}let Qe=new at({uniforms:{uTime:m.uTime,uReveal:{value:0},uScale:{value:800},uGlow:{value:st.glow}},vert:qo,frag:Xo,blend:"add"}),wo=a(new rt(Ye(xo,yo),Qe,7));wo.cull=!1;let Mo=[];for(let o of[-86,-98,-112,-122,-134,-146]){let s=i()<.5?-1:1,c=a(new rt(H,new at({uniforms:{uOpen:{value:0},uAlpha:{value:0},uGaze:{value:0},uGlow:{value:st.glow}},vert:qe,frag:Vo,blend:"add"}),9)),u=f(.42,.62);c.position.set(p(s*f(5,11),o),f(.45,2.3),o),c.scale.set(u,u/3,1),nt.push(c),Mo.push({mesh:c,open:0,alpha:0,next:f(1,5),blink:0,gone:!1,shy:0,gaze:0,turn:0,glance:0})}let ct=new _,bo=m.uLights.value,ne=[],Ce=0,x0=o=>{let s=0;for(;s<ke.length-2&&o>ke[s+1].n;)s++;let c=ke[s],u=ke[s+1],M=Math.min(1,Math.max(0,(o-c.n)/(u.n-c.n)));for(let A in C)C[A].lerpVectors?C[A].lerpVectors(c[A],u[A],M):C[A]=c[A]+(u[A]-c[A])*M;m.uFogDensity.value=C.density,m.uLightDir.value.set(C.lx,C.ly,0)},ut=(o,s,c)=>{let u=Math.min(1,Math.max(0,(c-o)/(s-o)));return u*u*(3-2*u)},dt=0,xe={x:.5,y:.5},ae={lift:C.lift,gain:C.gain,rayTint:C.halo,sun:xe,exposure:1,contrast:0,saturation:1,glow:1,rays:0,edge:.6},yt=0,We=!1,ko=new Set,y0=o=>{ko.has(o)||(ko.add(o),t(o))},ye=m.uBillRight.value,To=(o,s)=>[o.x+s*(1-yt)+ye.x*s*yt,o.z+ye.z*s*yt],Le=(o,s)=>(ct.copy(o).project(s),{x:(ct.x*.5+.5)*innerWidth,y:(-ct.y*.5+.5)*innerHeight,z:ct.z,on:ct.z<1&&Math.abs(ct.x)<1&&Math.abs(ct.y)<1}),jt=[{kind:"hollow",url:"/fun.html",hover:0,hit:null},{kind:"ufo",url:"/fun2.html",hover:0,hit:null}],Nt=null;function w0(o,s,c,u){m.uTime.value=o;let M=c.position.z,A=o0(c.position.x,M-6,o);m.uBreeze.value+=(A-m.uBreeze.value)*Math.min(1,s*2.5),m.uDrift.value+=m.uBreeze.value*s;for(let r of Et){if(r.a!==null&&Math.abs(r.item.z-M)>60)continue;let b=.2*(o0(r.hook.x,r.hook.z,o)-.25);r.a===null&&(r.a=b),r.v+=((b-r.a)*r.beat*r.beat-r.v*.5)*s,r.a+=r.v*s,Re(r.item,2,r.a);for(let R of r.carry)R.v.x=R.x+Math.sin(r.a)*r.drop,R.v.y=R.y+(1-Math.cos(r.a))*r.drop}dt=n0(M),m.uNight.value=dt,x0(dt);let P=uo.material.uniforms;P.uSunH.value=.13-.2*ut(0,.42,dt),P.uSunA.value=1-ut(.36,.5,dt),P.uDusk.value=1-ut(.42,.72,dt),P.uMoonA.value=ut(.48,.75,dt),mo.uShaft.value=1-ut(.12,.34,dt),oe.uniforms.uCamZ.value=M;{let r=ut(.48,.7,dt),b=Math.max(.01,P.uSunH.value-.008),R=.42-.27*r,O=b+(.26-b)*r,$=m.uSunDir.value.set(Math.sin(R)*Math.cos(O),Math.sin(O),-Math.cos(R)*Math.cos(O));m.uCam.value.copy(c.position);let Z=c.viewProj,zt=Z[3]*$.x+Z[7]*$.y+Z[11]*$.z;zt>.05&&(xe.x=(Z[0]*$.x+Z[4]*$.y+Z[8]*$.z)/zt*.5+.5,xe.y=(Z[1]*$.x+Z[5]*$.y+Z[9]*$.z)/zt*.5+.5);let b0=Math.max(Math.abs(xe.x-.5),Math.abs(xe.y-.5));ae.rays=C.rays*(zt>.05?1-ut(.5,.9,b0):0)*(dt<.5?1-ut(.3,.45,dt):ut(.68,.76,dt))}ae.exposure=C.exposure,ae.contrast=C.contrast,ae.saturation=C.saturation,ae.glow=C.glow;for(let r of Ct)if(r.ignite!==null&&r.target===0&&M-r.ignite<24&&dt>.26&&(r.target=1,r.delay=M-r.ignite>0?f(0,.5):0),r.target>r.lit){if((r.delay-=s)>0)continue;r.lit=Math.min(1,r.lit+s*(.9+i()*2)*(i()<.3?.2:1))}let K=ut(.2,.55,dt);for(let r of Ct){let b=r.base<0?.86+.1*Math.sin(o*.8+r.seed):.82+.13*ie(o*2.1+r.seed)+.1*(ie(o*7.5+r.seed*3)-.3)*r.flick-.25*Math.max(0,ie(o*.9+r.seed*7)-.75)*(r.flick-.5);if(r===At&&(r.pos.x=kt+(ie(o*3.1)-.5)*.3,r.pos.y=.8+ie(o*4.3+50)*.3),r.now=r.base*r.lit*b*(r.boost??1)*(r.base<0?K:1),r.item&&Re(r.item,3,r.lit*b*(r.boost??1)),r.halo){let R=Math.max(.5,-(r.halo.mesh.position.z-M)),O=Math.exp(-Math.pow(R*C.density,2));r.halo.mesh.material.uniforms.uIntensity.value=r.lit*b*O*(r.boost??1)*(.25+.75*ut(1,9,R))}}{let r=Math.max(0,M-xt.position.z);xt.material.uniforms.uFire.value=At.lit*(.55+.5*At.now/At.base)*Math.exp(-Math.pow(r*C.density*.8,2))}ne.length=0,ct.set(c.position.x-c.world[8]*7,c.position.y,c.position.z-c.world[10]*7);for(let r of Ct)r.far=r.pos.distanceToSquared(ct),(r.pos.x-c.position.x)*c.world[8]+(r.pos.z-c.position.z)*c.world[10]>4&&(r.far+=500),r.far/=Math.sqrt(Math.min(1,Math.abs(r.now)+.001)),r.now&&r.far<1300&&ne.push(r);ne.sort((r,b)=>r.far-b.far),m.uLit.value=ne.length?1:0;let $t=Math.min(1300,ne[It]?.far??1300);for(let r=0;r<It;r++){let b=ne[r];b?bo[r].set(b.pos.x,b.pos.y,b.pos.z,b.now*ut(0,.25,1-b.far/$t)):bo[r].set(0,-100,0,0)}let j=c.world,So=Math.tan(c.fov*Math.PI/360);if(P.uCamRight.value.set(j[0],j[1],j[2]),P.uCamUp.value.set(j[4],j[5],j[6]),P.uCamFwd.value.set(-j[8],-j[9],-j[10]),P.uTanHalf.value.set(So*c.aspect,So,0),m.uBill.value=yt,yt>0){ye.set(j[0],0,j[2]).normalize(),m.uFacing.value.set(-ye.z*yt,0,1-yt+ye.x*yt).normalize();for(let O of nt)O.facing=c;let r=j[10]/(Math.hypot(j[8],j[10])||1),b=1+(ut(.25,.8,Math.abs(r))-1)*yt,R=1+(ut(.25,.8,r)-1)*yt;for(let O of ee)O.material.uniforms.uFace.value=O.material.uniforms.uShaft?R:b;We=!0}else if(We){for(let r of nt)r.facing=null;m.uFacing.value.set(0,0,1);for(let r of ee)r.material.uniforms.uFace.value=1;We=!1}for(let r of ee){let b=r.position,R=-((b.x-j[12])*j[8]+(b.y-j[13])*j[9]+(b.z-j[14])*j[10]),O=(Math.abs(j[8])*r.scale.x+Math.abs(j[9])*r.scale.y*2)/2,$=r.material.uniforms.uShaft;r.visible=R+O>1.2&&R-O<80&&(!$||$.value>.01)}for(let r of Mo){let b=M-r.mesh.position.z;if(r.gone)r.alpha=Math.max(0,r.alpha-s*3);else{b<7.5&&b>-2&&(r.gone=!0);let Z=b>7.5&&b<46&&M<gt?1:0;r.alpha+=(Z-r.alpha)*Math.min(1,s*.8),u&&r.screen&&Math.hypot(u.x-r.screen.x,u.y-r.screen.y)<70&&(r.shy=2.5),r.shy=Math.max(0,r.shy-s),r.next-=s,r.next<0&&(r.blink=.15,r.next=i()<.25?.32:f(2.5,7)),r.blink=Math.max(0,r.blink-s)}(r.glance-=s)<0&&(r.turn=b>16&&i()<.55?f(-1,1):0,r.glance=r.turn?f(.5,1.6):f(1.5,4));let R=Math.max(-1,Math.min(1,(c.position.x-r.mesh.position.x)/9));r.gaze+=((r.turn||R)-r.gaze)*Math.min(1,s*14),r.mesh.material.uniforms.uGaze.value=r.gaze;let O=r.gone||r.shy>0||r.blink>0?0:1;r.open+=(O-r.open)*Math.min(1,s*(O?5:16)),r.mesh.material.uniforms.uOpen.value=r.open,r.mesh.material.uniforms.uAlpha.value=r.alpha*Math.exp(-Math.pow(Math.max(0,b)*.022,2)),ct.copy(r.mesh.position).project(c),r.screen={x:(ct.x*.5+.5)*innerWidth,y:(-ct.y*.5+.5)*innerHeight}}{let r=M-Qt;!Vt.gone&&r<25&&(Vt.gone=!0);let b=!Vt.gone&&r<46&&M<gt+2?1:0;Vt.op+=(b-Vt.op)*Math.min(1,s*(Vt.gone?7:.6)),te(so,0,Vt.op)}{let r=M-Xt;if(!ht.gone&&r<8&&(ht.gone=!0),ht.gone&&ht.t<1){ht.t=Math.min(1,ht.t+s*1.4);let b=ht.t*ht.t*(3-2*ht.t);wt.x=ht.baseX-b*1.2,ho(wt),te(wt,0,1-b)}}M<-104&&(Ce=Math.min(1,Ce+s/7)),Qe.uniforms.uReveal.value=Ce;let Bt=null,Ao=(r,b,R)=>(ct.set(r,b,R).project(c),[(ct.x*.5+.5)*innerWidth,(-ct.y*.5+.5)*innerHeight,ct.z]);W.forEach((r,b)=>{let R=r.item,O=To(R,-R.w/2),$=To(R,R.w/2),Z=Ao(O[0],R.y+R.h*.88,O[1]),zt=Ao($[0],R.y+R.h*.12,$[1]);r.rect=Z[2]<1&&zt[2]<1?{x0:Z[0],y0:Z[1],x1:zt[0],y1:zt[1]}:null,r.start===null&&w.lit>.6&&(r.start=o+.35+b*.28,y0("lanterns")),r.start!==null&&o>r.start&&(r.lit=Math.min(1,r.lit+s*1.6)),u&&r.lit>.5&&r.rect&&u.x>r.rect.x0&&u.x<r.rect.x1&&u.y>r.rect.y0&&u.y<r.rect.y1&&(Bt=r)}),!Bt&&X&&(Bt=W.find(r=>r.id===X&&r.lit>.2)||null);for(let r of W){let b=r===Bt?1:0;r.hover+=(b-r.hover)*Math.min(1,s*(b?10:5));let R=.93+.09*ie(o*3+r.w*9);Re(r.item,3,(.12+.58*r.lit+.32*r.hover)*R),te(r.item,2,r.hover*1.5),r.link&&(te(r.link.tree,2,2.2+r.hover*3.2),r.link.root.boost=1+r.hover*1.8)}let _e=c.position;{let r=jt[0],b=Le(Wt,c),R=Le(m0,c),O=Math.hypot(_e.x-Wt.x,_e.z-Wt.z);r.hit=b.z<1&&O<48?{x:b.x,y:b.y,r:Math.max(18,Math.hypot(R.x-b.x,R.y-b.y)*1.25)}:null;let $=.5+.5*Math.sin(o*.85),Z=Nt?.kind==="hollow"?Math.min(1,Nt.t/.9):0;te(Pe,2,(.75+.35*$)*(1+r.hover*1.4)+Z*4);let zt=Math.exp(-Math.pow(Math.max(.5,O)*.028,2));p0.mesh.material.uniforms.uIntensity.value=((.16+.12*$)*(.4+.6*dt)+r.hover*.35+Z*1.2)*zt}{let r=jt[1],b=ut(.35,.95,yt);Nt?.kind==="ufo"&&(Ht.rise+=s*(1.2+Ht.rise*6)),q.y=Ut.y+Math.sin(o*1.1)*.14+Ht.rise,q.x=Ht.baseX+Math.sin(o*.37)*.12,ho(q),te(q,0,b),Re(q,3,(.55+.45*Math.pow(.5+.5*Math.sin(o*2.6),2))*(1+r.hover*.5));let R=ot(q,"beam");Fe.position.copy(R),Fe.scale.set(1.3,R.y,1),Fe.material.uniforms.uIntensity.value=b*(.55+.2*Math.sin(o*1.7)+r.hover*.5+(Nt?.kind==="ufo"?2:0))*(Ht.rise>0?Math.max(0,1-Ht.rise*.4):1),io.mesh.position.set(q.x,q.y+.35,q.z+.2),io.mesh.material.uniforms.uIntensity.value=b*(.35+r.hover*.4);let O=Le(new _(q.x,q.y+q.h*.45,q.z),c),$=Le(new _(q.x,q.y+q.h*.95,q.z),c),Z=Math.hypot(_e.x-q.x,_e.z-q.z);r.hit=b>.6&&O.z<1&&Z<36?{x:O.x,y:O.y,r:Math.max(26,Math.hypot($.x-O.x,$.y-O.y)*1.9)}:null}Nt&&(Nt.t+=s);let M0=(r,b,R)=>r.hit&&Math.hypot(b-r.hit.x,R-r.hit.y)<r.hit.r;!Bt&&u&&(Bt=jt.find(r=>M0(r,u.x,u.y))||null);for(let r of jt){let b=r===Bt?1:0;r.hover+=(b-r.hover)*Math.min(1,s*(b?6:3))}for(let r of nt){let b=r.material.uniforms,R=b.uIntensity||b.uAlpha||b.uFire;r.visible=!R||R.value>.002}return wo.visible=Ce>0,Ke.visible=xt.visible,{hovered:Bt}}return{scene:n,update:w0,look:ae,textures:[Y,mt,Tt,...Object.values(pt).map(o=>o.tex)],pick(o,s){return W.find(c=>c.lit>.5&&c.rect&&o>c.rect.x0&&o<c.rect.x1&&s>c.rect.y0&&s<c.rect.y1)||jt.find(c=>c.hit&&Math.hypot(o-c.hit.x,s-c.hit.y)<c.hit.r)||null},setWander(o){yt=o},ufoSpot:{x:q.x,z:Ut.z},leave(o){Nt||(Nt={kind:o,t:0})},near(o,s){return Math.hypot(o-Wt.x,s-Wt.z)<1.7?jt[0]:yt>.9&&Math.hypot(o-q.x,s-q.z)<1.6?jt[1]:null},collide(o,s,c=.4){s=Math.min(24,Math.max(-157,s));let u=Te(s);o=u+Math.min(15,Math.max(-15,o-u));for(let M of lo){let A=s-M.z;if(Math.abs(A)>M.r+c)continue;let P=o-M.x,K=Math.hypot(P,A),$t=M.r+c;K<$t&&K>1e-4&&(o=M.x+P/K*$t,s=M.z+A/K*$t)}return[o,s]},focus(o){X=o},setSize(o,s,c){let u=o*s/(2*Math.tan(c*Math.PI/360));oe.uniforms.uScale.value=u,Qe.uniforms.uScale.value=u},igniteNear(o){if(!(n0(o)<=.26))for(let s of Ct)s.ignite!==null&&o-s.ignite<24&&(s.target=1,s.delay=Math.max(0,o-s.ignite)*.09+.5)}}}var l0=[1,.85,.72,.61,.52],O0=22,G0=1e3;function c0(){let h=0,e=null,t=0,n=0,a=0,i=0,f=6e3,l=0,m=0,k=!1,v=S=>{e=S,t=n=a=0};return{get scale(){return l0[h]},pause(){e=null},frame(S,x){if(e===null||x>250)return v(S),!1;if(t++,a+=x,x>O0&&n++,S-e<G0||t<12)return!1;let g=a/t,T=n/t,y=h;return v(S),T>.35?(i=0,k&&(f=Math.min(f*2,12e4),k=!1),h===0&&(m=g),h>=3&&g>m*.92?(h=0,l=S,f=12e4,m=0,this.capped=S+6e4):h<l0.length-1&&!(this.capped>S)&&h++,l=S+f):T<.04?(i++,k&&i>8&&(k=!1,f=6e3),h>0&&i>=3&&S>=l&&(h--,i=0,k=!0,l=S+3e3)):i=0,h!==y},capped:0}}var Se=(h,e,t)=>{let n=Math.min(1,Math.max(0,(t-h)/(e-h)));return n*n*(3-2*n)},f0=10,q0=8,h0=6,ce=(h,e,t)=>h+(e-h)*t,Ft=(h,e,t)=>Math.min(t,Math.max(e,h)),X0=(h,e,t)=>h+(((e-h)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)*t,Ae=(h,e,t,n,a)=>{let i=e+"V",f=h[e]-t,l=(h[i]||0)+n*f,m=Math.exp(-n*a);h[e]=t+(f+l*a)*m,h[i]=((h[i]||0)-n*l*a)*m},u0=new Set,je=h=>{if(!u0.has(h)){u0.add(h);try{window.fieldNotes?.add(h)}catch{}}},d0=4.2,V0=1.7;async function cn(){let h=document.documentElement,e=document.getElementById("forest-canvas"),t=document.getElementById("forestLoading"),n=matchMedia("(max-width: 720px)").matches,a=matchMedia("(pointer: coarse)").matches,i=new Be(e),f=n||a?35e5:9e6,l=c0(),m=()=>{let d=Math.min(devicePixelRatio||1,2,Math.sqrt(f/(innerWidth*innerHeight)));return Math.max(d*l.scale,Math.min(d,.8))},k=new Ne(55,.1,160),v=await i0({quality:n||a?.7:1,onProgress:d=>{t&&t.style.setProperty("--p",d.toFixed(2))},note:je}),S=[...document.querySelectorAll(".stop[data-stop]")],x=Object.fromEntries(ft.map(d=>[d.id,d])),g=[],T=()=>{g=S.map(d=>{let w=d.offsetTop,E=d.offsetHeight,N=x[d.dataset.stop],Q=N&&innerWidth/innerHeight<.8&&N.lookPortrait!=null?{...N,look:N.lookPortrait}:N;return{el:d,h:E,s:w+E/2-innerHeight/2,stop:Q}}).filter(d=>d.stop)},y=()=>{let d=innerWidth,w=innerHeight,E=m();l.pause(),i.setSize(d,w,E),k.setLens(d/w<.8?68:55,d/w),v.setSize(w,E,k.fov),T()};addEventListener("resize",y),y(),document.fonts?.ready.then(T),addEventListener("load",T);let F={z:ft[0].cam,look:0},D=(d,w)=>{if(d<=g[0].s)return w.z=g[0].stop.cam,w.look=g[0].stop.look,w;let E=g[g.length-1];if(d>=E.s)return w.z=E.stop.cam,w.look=E.stop.look,w;for(let N=0;N<g.length-1;N++){let Q=g[N],W=g[N+1];if(d>=Q.s&&d<=W.s){let X=Se(.18,.82,(d-Q.s)/(W.s-Q.s));return w.z=ce(Q.stop.cam,W.stop.cam,X),w.look=ce(Q.stop.look,W.stop.look,X),w}}return w},U=d=>{let w=g.find(X=>Math.abs(X.stop.cam-d)<2);if(w)return w.s;let E=0,N=1/0,Q=g[g.length-1].s,W={z:0,look:0};for(let X=0;X<=Q;X+=6){let lt=Math.abs(D(X,W).z-d);lt<N&&(N=lt,E=X)}return E},B=d=>{g.length&&(D(d,F),g.forEach((w,E)=>{let N=d-w.s;w.d=N,w.so=1-Se(w.h*.21,w.h*.42,Math.abs(N)),E===0&&N<0&&(w.so=1),E===g.length-1&&N>0&&(w.so=1)}))},Y=new Map,et=d=>{g.forEach((w,E)=>{let N=g[E+(V.z>w.stop.cam?-1:1)],Q=N?Math.abs(N.stop.cam-w.stop.cam):24,W=Math.min(w.so??0,1-Se(Q*.6,Q,Math.abs(V.z-w.stop.cam))),X=Y.get(w.el);X||Y.set(w.el,X={o:W,shown:-1}),Ae(X,"o",W,W>X.o?8:11,d);let lt=Ft(X.o,0,1);Math.abs(X.shown-lt)>.003&&(X.shown=lt,w.el.style.setProperty("--o",lt.toFixed(3)),w.el.style.setProperty("--dy",w.d<0?"22px":"-22px"),w.el.classList.toggle("is-near",lt>.5))})},mt={x:-999,y:-999,nx:0,ny:0},Tt={x:0,y:0};addEventListener("pointermove",d=>{mt.x=d.clientX,mt.y=d.clientY,mt.nx=d.clientX/innerWidth*2-1,mt.ny=d.clientY/innerHeight*2-1},{passive:!0});let pt=null;document.addEventListener("click",d=>{p.on||d.target.closest("a, button, .stop-card, .forest-nav, .forest-hud, .field-notes")||ot(v.pick(d.clientX,d.clientY))});let bt=document.createElement("div");bt.className="forest-fade",bt.setAttribute("aria-hidden","true"),document.body.append(bt);let L=!1;function ot(d){if(!(!d?.url||L)){if(!d.kind){location.href=d.url;return}L=!0,je(d.kind),v.leave(d.kind),h.classList.add("forest-leaving","forest-leaving-"+d.kind),setTimeout(()=>{location.href=d.url},d.kind==="ufo"?1500:1200)}}addEventListener("pageshow",d=>{d.persisted&&L&&location.reload()}),document.querySelectorAll("[data-board]").forEach(d=>{let w=()=>v.focus(d.dataset.board),E=()=>v.focus(null);d.addEventListener("pointerenter",w),d.addEventListener("pointerleave",E),d.addEventListener("focus",w),d.addEventListener("blur",E)});let p={on:!1,k:0,b:0,x:0,z:0,yaw:0,pitch:0,v:0,turn:0},I=new Set,z={id:null,x0:0,y0:0,x:0,y:0,t0:0,moved:!1,mouse:!1,fwd:0,turn:0},J=document.getElementById("wanderToggle"),vt=document.getElementById("forestWhisper"),Rt=0,fe=(d,w=6e3)=>{vt&&(vt.textContent=d,vt.classList.add("is-on"),clearTimeout(Rt),Rt=setTimeout(()=>vt.classList.remove("is-on"),w))},gt={x:0,y:0,z:0,yaw:0,ly:0};function Ot(d){if(!(d===p.on||L)){if(p.on=d,d)p.x=gt.x,p.z=gt.z,p.yaw=gt.yaw,p.pitch=gt.ly-gt.y,p.v=0,p.turn=0,h.classList.add("forest-wander"),je("wander"),fe(a?J.dataset.hintTouch:J.dataset.hint);else{h.classList.remove("forest-wander");let w=U(Ft(p.z,ft[ft.length-1].cam,ft[0].cam));scrollTo({top:w,behavior:"instant"}),B(w),V.z=H.z=Ft(p.z,ft[ft.length-1].cam,ft[0].cam),V.zV=H.v=V.lookV=0,V.look=F.look,I.clear(),z.id=null,z.fwd=z.turn=0,vt?.classList.remove("is-on")}J&&(J.setAttribute("aria-pressed",String(d)),J.textContent=d?J.dataset.on:J.dataset.off)}}J?.addEventListener("click",()=>Ot(!p.on)),J&&(J.disabled=!1);let Ct={ArrowUp:"f",KeyW:"f",ArrowDown:"b",KeyS:"b",ArrowLeft:"l",KeyA:"l",ArrowRight:"r",KeyD:"r",ShiftLeft:"run",ShiftRight:"run"};addEventListener("keydown",d=>{if(!p.on||d.metaKey||d.ctrlKey||d.altKey||d.target.closest?.("input, textarea, select"))return;if(d.key==="Escape"){Ot(!1),J?.focus();return}let w=Ct[d.code];w&&(I.add(w),w!=="run"&&d.preventDefault())}),addEventListener("keyup",d=>{let w=Ct[d.code];w&&I.delete(w)}),addEventListener("blur",()=>I.clear()),e.addEventListener("pointerdown",d=>{if(!(!p.on||z.id!==null)){Object.assign(z,{id:d.pointerId,x0:d.clientX,y0:d.clientY,x:d.clientX,y:d.clientY,t0:performance.now(),moved:!1,mouse:d.pointerType==="mouse"});try{e.setPointerCapture(d.pointerId)}catch{}}}),e.addEventListener("pointermove",d=>{if(d.pointerId!==z.id)return;let w=d.clientX-z.x,E=d.clientY-z.y;if(z.x=d.clientX,z.y=d.clientY,Math.hypot(z.x-z.x0,z.y-z.y0)>8&&(z.moved=!0),z.mouse)p.yaw+=w*.0042,p.pitch=Ft(p.pitch-E*.006,-1.4,2.4);else if(z.moved){let N=z.x-z.x0,Q=z.y-z.y0;z.fwd=Ft(-Q/70,-1,1),z.turn=Ft(N/90,-1,1)}});let St=d=>{d.pointerId===z.id&&(!z.moved&&performance.now()-z.t0<500&&d.type==="pointerup"&&ot(v.pick(d.clientX,d.clientY)),z.id=null,z.fwd=z.turn=0)};e.addEventListener("pointerup",St),e.addEventListener("pointercancel",St);let H={z:ft[0].cam,v:0},V={z:ft[0].cam,look:0},nt={phase:0,k:0},it=new _,Et=new _,Gt=performance.now(),Zt=Gt,Lt=0,_t=!0;B(scrollY),V.z=H.z=F.z,V.look=F.look,v.igniteNear(V.z);function he(d){if(!_t)return;let w=d-Gt,E=Math.min(.05,w/1e3);Gt=d,l.frame(d,w)&&y();let N=(d-Zt)/1e3;B(scrollY);{let Pt=F.z-H.z,wt=Math.abs(Pt),ht=f0+Math.max(0,wt-32)*.5,At=Math.sign(Pt)*Math.min(ht,Math.sqrt(2*h0*wt),wt*6)-H.v,xt=(Math.sign(At)===Math.sign(H.v)||H.v===0?q0:h0*1.6)*E;H.v+=Math.max(-xt,Math.min(xt,At)),wt<.005&&Math.abs(H.v)<.05&&(H.v=0,H.z=F.z),H.z+=H.v*E,Ae(V,"z",H.z,8,E)}Ae(V,"look",F.look,2.6,E),et(E),Ae(Tt,"x",mt.nx,3.4,E),Ae(Tt,"y",mt.ny,3.4,E);let Q=ce(Math.abs(V.zV||0)/f0,Math.abs(p.v)/d0,p.b);nt.k+=(Se(.03,.6,Q)-nt.k)*Math.min(1,E*4),nt.phase+=E*5.6*(.5+.5*Math.min(1.4,Q))*(nt.k>.002?1:0);let W=Math.sin(nt.phase)*nt.k,X=(Math.sin(N*.7)*.014+Math.sin(N*.31)*.022)*(1-.6*nt.k),lt=1.62+X-Math.cos(nt.phase*2)*.032*nt.k;it.set(Te(V.z)+V.look*.18,lt,V.z);let ue=V.z-9,qt=p.on?0:1;if(Et.set(Te(ue)+V.look+Tt.x*(a?0:1.6)*qt+Math.sin(N*.21)*.25,1.75-Tt.y*(a?0:.7)*qt+X*.5,ue),Object.assign(gt,{x:it.x,y:it.y,z:it.z,yaw:Math.atan2(Et.x-it.x,it.z-Et.z),ly:Et.y}),p.on){let Pt=(I.has("f")?1:0)-(I.has("b")?1:0)+z.fwd,wt=(I.has("r")?1:0)-(I.has("l")?1:0)+z.turn,ht=Ft(Pt,-1,1)*d0*(I.has("run")?1.8:1);p.v+=(ht-p.v)*Math.min(1,E*(ht?3:5)),p.turn+=(Ft(wt,-1,1)*V0-p.turn)*Math.min(1,E*6),p.yaw+=p.turn*E,(!z.mouse||z.id===null)&&(p.pitch+=(.13-p.pitch)*Math.min(1,E*.6));let kt=p.v*E,[At,xt]=v.collide(p.x+Math.sin(p.yaw)*kt,p.z-Math.cos(p.yaw)*kt);p.x=At,p.z=xt;let Qt=v.near(p.x,p.z);Qt&&ot(Qt)}p.k=Ft(p.k+(p.on?E/.7:-E/1.4),0,1),p.b=Se(0,1,p.k),v.setWander(p.b);let Dt=p.b,de=ce(gt.x,p.x,Dt),me=lt,Xt=ce(gt.z,p.z,Dt),Jt=X0(gt.yaw,p.yaw,Dt),pe=ce(gt.ly,lt+p.pitch,Dt);k.position.set(de+Math.cos(Jt)*W*.026,me,Xt+Math.sin(Jt)*W*.026),k.lookAt(de+Math.sin(Jt)*9,pe,Xt-Math.cos(Jt)*9,W*.003),(Dt>.5?p.z:V.z)<-137&&je("campfire");let ve=v.update(N,E,k,a||z.id!==null?null:mt);if(ve.hovered!==pt&&(pt=ve.hovered,document.body.classList.toggle("sign-hover",!!pt?.url)),i.render(v.scene,k,v.look),++Lt===2&&(h.classList.add("forest-ready"),location.hash==="#wander")){Ot(!0);let Pt=v.ufoSpot;p.yaw=Math.atan2(Pt.x-p.x,-(Pt.z-p.z)),p.pitch=.6}requestAnimationFrame(he)}await i.compile(v.scene);let ze=0;for(let d of v.textures)i.upload(d),++ze%2===0&&await new Promise(w=>setTimeout(w,0));requestAnimationFrame(he),/[?&]debug\b/.test(location.search)&&(window.__forest={world:v,renderer:i,camera:k,resolution:l}),document.getElementById("skipWalk")?.addEventListener("click",()=>{Ot(!1),_t=!1;try{localStorage.setItem("forest-skip","1")}catch{}h.classList.remove("forest-on","forest-ready"),h.classList.add("forest-off","forest-skipped"),i.dispose()}),document.addEventListener("visibilitychange",()=>{!document.hidden&&_t&&(Gt=performance.now(),l.pause())}),e.addEventListener("webglcontextlost",d=>{_t&&(_t=!1,d.preventDefault())}),e.addEventListener("webglcontextrestored",()=>location.reload())}export{cn as start};
