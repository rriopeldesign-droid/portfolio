var I=class d{constructor(o=0,e=0,n=0){this.x=o,this.y=e,this.z=n}set(o,e,n){return this.x=o,this.y=e,this.z=n,this}copy(o){return this.set(o.x,o.y,o.z)}clone(){return new d(this.x,this.y,this.z)}add(o){return this.set(this.x+o.x,this.y+o.y,this.z+o.z)}lerpVectors(o,e,n){return this.set(o.x+(e.x-o.x)*n,o.y+(e.y-o.y)*n,o.z+(e.z-o.z)*n)}normalize(){let o=Math.hypot(this.x,this.y,this.z)||1;return this.set(this.x/o,this.y/o,this.z/o)}distanceToSquared(o){return(this.x-o.x)**2+(this.y-o.y)**2+(this.z-o.z)**2}project(o){let{x:e,y:n,z:r}=this,c=o.viewProj,i=1/(c[3]*e+c[7]*n+c[11]*r+c[15]);return this.set((c[0]*e+c[4]*n+c[8]*r+c[12])*i,(c[1]*e+c[5]*n+c[9]*r+c[13])*i,(c[2]*e+c[6]*n+c[10]*r+c[14])*i)}},fe=class{constructor(o=0,e=0,n=0,r=0){this.set(o,e,n,r)}set(o,e,n,r){return this.x=o,this.y=e,this.z=n,this.w=r,this}},Se=(d,o,e)=>{for(let n=0;n<4;n++){let r=e[n*4],c=e[n*4+1],i=e[n*4+2],h=e[n*4+3];for(let g=0;g<4;g++)d[n*4+g]=o[g]*r+o[4+g]*c+o[8+g]*i+o[12+g]*h}return d},ue=class{constructor(o,e,n){this.fov=o,this.aspect=1,this.near=e,this.far=n,this.position=new I,this.world=new Float32Array(16),this.view=new Float32Array(16),this.proj=new Float32Array(16),this.viewProj=new Float32Array(16),this.setLens(o,1),this.lookAt(0,0,-1)}setLens(o,e){this.fov=o,this.aspect=e;let n=1/Math.tan(o*Math.PI/360),r=1/(this.near-this.far);this.proj.set([n/e,0,0,0,0,n,0,0,0,0,(this.near+this.far)*r,-1,0,0,2*this.near*this.far*r,0]),Se(this.viewProj,this.proj,this.view)}lookAt(o,e,n){let{x:r,y:c,z:i}=this.position,h=r-o,g=c-e,x=i-n,m=Math.hypot(h,g,x)||1;h/=m,g/=m,x/=m;let p=x,M=-h;m=Math.hypot(p,M)||1,p/=m,M/=m;let T=g*M,z=x*p-h*M,U=-g*p;this.world.set([p,0,M,0,T,z,U,0,h,g,x,0,r,c,i,1]),this.view.set([p,T,h,0,0,z,g,0,M,U,x,0,-(p*r+M*i),-(T*r+z*c+U*i),-(h*r+g*c+x*i),1]),Se(this.viewProj,this.proj,this.view)}},jt=class d{constructor(o,{index:e=null,count:n,points:r=!1,midY:c=0}={}){this.attrs=o,this.index=e,this.count=n,this.points=r,this.midY=c,this.instances=0}extend(o,e=0){let n=new d({...this.attrs,...o},this);return n.instances=e,n}};function Qt(d=0,o=1){let e=[],n=[],r=[];for(let c=0;c<=o;c++){let i=1-c/o;if(e.push(-.5,i-.5+d,0,.5,i-.5+d,0),n.push(0,i,1,i),c<o){let h=c*2;r.push(h,h+2,h+1,h+2,h+3,h+1)}}return new jt({position:{data:new Float32Array(e),size:3},uv:{data:new Float32Array(n),size:2}},{index:{data:new Uint16Array(r)},count:r.length,midY:d})}var W=class{constructor({uniforms:o,vert:e,frag:n,blend:r="none",cutout:c=!1}){Object.assign(this,{uniforms:o,vert:e,frag:n,blend:r,cutout:c})}},No=0,H=class{constructor(o,e,n=0){this.id=No++,this.geometry=o,this.material=e,this.order=n,this.position=new I,this.scale=new I(1,1,1),this.facing=null,this.visible=!0,this.cull=!0,this.model=new Float32Array(16),this.depth=0}updateModel(){let{x:o,y:e,z:n}=this.position,r=this.scale,c=this.model;if(this.facing){let i=this.facing.world;c.set([i[0]*r.x,i[1]*r.x,i[2]*r.x,0,i[4]*r.y,i[5]*r.y,i[6]*r.y,0,i[8]*r.z,i[9]*r.z,i[10]*r.z,0,o,e,n,1])}else c.set([r.x,0,0,0,0,r.y,0,0,0,0,r.z,0,o,e,n,1])}},Bo=`#version 300 es
#define attribute in
#define varying out
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, modelViewMatrix;
in vec3 position;
in vec2 uv;
in mat4 instanceMatrix;
`,Oo=`#version 300 es
#define varying in
#define texture2D texture
#define gl_FragColor outColor
precision highp float;
out vec4 outColor;
`,de=class{constructor(o){let e=o.getContext("webgl2",{alpha:!1,antialias:!0,depth:!0,stencil:!1,powerPreference:"high-performance"});if(!e)throw new Error("no WebGL2");this.gl=e,this.canvas=o,this.dpr=1,this.frame=0,this.calls=0,this.programs=new Map,this.buffers=new Map,this.draws=[],this.modelView=new Float32Array(16),this.planes=Array.from({length:6},()=>new Float32Array(4)),this.aniso=e.getExtension("EXT_texture_filter_anisotropic"),this.parallel=e.getExtension("KHR_parallel_shader_compile"),e.clearColor(1/255,6/255,9/255,1),e.enable(e.DEPTH_TEST),e.depthFunc(e.LEQUAL),e.cullFace(e.BACK)}setSize(o,e,n){this.dpr=n;let r=Math.floor(o*n),c=Math.floor(e*n);this.canvas.width!==r&&(this.canvas.width=r),this.canvas.height!==c&&(this.canvas.height=c),this.gl.viewport(0,0,r,c)}program(o){if(o.program)return o.program;let e=o.vert+o.frag,n=this.programs.get(e);if(!n){let{gl:r}=this,c=r.createProgram(),i=[[r.VERTEX_SHADER,Bo+o.vert],[r.FRAGMENT_SHADER,Oo+o.frag]].map(([h,g])=>{let x=r.createShader(h);return r.shaderSource(x,g),r.compileShader(x),r.attachShader(c,x),x});r.linkProgram(c),n={id:c,parts:i,uniforms:null,attrs:null},this.programs.set(e,n)}return o.program=n}ready(o){if(o.uniforms)return o;let{gl:e}=this;if(!e.getProgramParameter(o.id,e.LINK_STATUS))throw new Error("shader: "+(o.parts.map(r=>e.getShaderInfoLog(r)).join(`
`)||e.getProgramInfoLog(o.id)));o.uniforms={},o.attrs={};let n=[];for(let r=0,c=e.getProgramParameter(o.id,e.ACTIVE_UNIFORMS);r<c;r++){let{name:i,type:h}=e.getActiveUniform(o.id,r),g=o.uniforms[i.replace("[0]","")]={loc:e.getUniformLocation(o.id,i),type:h,holder:null,frame:-1,unit:0};h===e.SAMPLER_2D&&n.push(g)}n.length>1&&(e.useProgram(o.id),n.forEach((r,c)=>e.uniform1i(r.loc,r.unit=c)));for(let r=0,c=e.getProgramParameter(o.id,e.ACTIVE_ATTRIBUTES);r<c;r++){let{name:i}=e.getActiveAttrib(o.id,r);o.attrs[i]=e.getAttribLocation(o.id,i)}return o}async compile(o){let{gl:e,parallel:n}=this;for(let r of o)this.program(r.material);if(n){let r=()=>[...this.programs.values()].every(c=>e.getProgramParameter(c.id,n.COMPLETION_STATUS_KHR));for(;!r();)await new Promise(c=>setTimeout(c,8))}for(let r of this.programs.values())this.ready(r)}upload(o){if(o.id)return;let{gl:e,aniso:n}=this;o.id=e.createTexture(),e.bindTexture(e.TEXTURE_2D,o.id),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,o.w,o.h,0,e.RGBA,e.UNSIGNED_BYTE,o.data);let r=o.repeat?e.REPEAT:e.CLAMP_TO_EDGE;e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,r),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,r),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),n&&e.texParameterf(e.TEXTURE_2D,n.TEXTURE_MAX_ANISOTROPY_EXT,4),e.generateMipmap(e.TEXTURE_2D),o.data=null}buffer(o,e){let{gl:n}=this,r=this.buffers.get(e);return r?n.bindBuffer(o,r):(r=n.createBuffer(),this.buffers.set(e,r),n.bindBuffer(o,r),n.bufferData(o,e.data,e.live?n.DYNAMIC_DRAW:n.STATIC_DRAW),e.dirty=!1),r}bindGeometry(o,e){let{gl:n}=this,r=o.geometry;if(o.vao)n.bindVertexArray(o.vao);else{n.bindVertexArray(o.vao=n.createVertexArray());for(let[c,i]of Object.entries(r.attrs)){let h=e.attrs[c];if(h===void 0||h<0)continue;this.buffer(n.ARRAY_BUFFER,i);let g=i.size===16?4:1,x=i.size/g;for(let m=0;m<g;m++)n.enableVertexAttribArray(h+m),n.vertexAttribPointer(h+m,x,n.FLOAT,!1,i.size*4,m*x*4),i.step&&n.vertexAttribDivisor(h+m,1)}r.index&&this.buffer(n.ELEMENT_ARRAY_BUFFER,r.index)}for(let c in r.attrs){let i=r.attrs[c];i.dirty&&(this.buffer(n.ARRAY_BUFFER,i),n.bufferSubData(n.ARRAY_BUFFER,0,i.data),i.dirty=!1)}}setUniform(o,e){let{gl:n}=this;switch(o.type){case n.FLOAT:n.uniform1f(o.loc,e);break;case n.FLOAT_VEC2:n.uniform2f(o.loc,e.x,e.y);break;case n.FLOAT_VEC3:n.uniform3f(o.loc,e.x,e.y,e.z);break;case n.FLOAT_VEC4:{let r=this.flat||(this.flat=new Float32Array(64));e.forEach((c,i)=>{r[i*4]=c.x,r[i*4+1]=c.y,r[i*4+2]=c.z,r[i*4+3]=c.w}),n.uniform4fv(o.loc,r,0,e.length*4);break}case n.SAMPLER_2D:n.activeTexture(n.TEXTURE0+o.unit),this.upload(e),n.bindTexture(n.TEXTURE_2D,e.id);break}}inView(o,e){let n=o.model,r=o.geometry.midY,c=o.scale,i=Math.hypot(c.x,c.y)*.5,h=n[12]+n[4]*r,g=n[13]+n[5]*r,x=n[14]+n[6]*r;for(let m of this.planes)if(m[0]*h+m[1]*g+m[2]*x+m[3]<-i)return!1;return!0}render(o,e){let{gl:n,draws:r,planes:c}=this,i=++this.frame,h=e.viewProj;for(let p=0;p<6;p++){let M=p>>1,T=p&1?-1:1,z=c[p];for(let N=0;N<4;N++)z[N]=h[N*4+3]+T*h[N*4+M];let U=Math.hypot(z[0],z[1],z[2])||1;for(let N=0;N<4;N++)z[N]/=U}r.length=0;for(let p of o){if(!p.visible||(p.updateModel(),p.cull&&!this.inView(p,e)))continue;let{x:M,y:T,z}=p.position;p.depth=-(e.view[2]*M+e.view[6]*T+e.view[10]*z+e.view[14]),p.solid=p.material.blend==="none",r.push(p)}r.sort((p,M)=>M.solid-p.solid||p.order-M.order||(p.solid?0:M.depth-p.depth)||p.id-M.id),n.disable(n.BLEND),n.depthMask(!0),n.clear(n.COLOR_BUFFER_BIT|n.DEPTH_BUFFER_BIT);let g=null,x="none",m=null;for(let p of r){let M=p.material,T=this.ready(this.program(M));T!==g&&(n.useProgram(T.id),g=T),M.blend!==x&&(x=M.blend,n.enable(n.BLEND),n.depthMask(!1),x==="add"?n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE):n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA)),M.cutout!==m&&(m=M.cutout,n[m?"enable":"disable"](n.SAMPLE_ALPHA_TO_COVERAGE),n[m?"disable":"enable"](n.CULL_FACE));let z=T.uniforms;z.viewMatrix&&z.viewMatrix.frame!==i&&(n.uniformMatrix4fv(z.viewMatrix.loc,!1,e.view),z.viewMatrix.frame=i),z.projectionMatrix&&z.projectionMatrix.frame!==i&&(n.uniformMatrix4fv(z.projectionMatrix.loc,!1,e.proj),z.projectionMatrix.frame=i),z.modelMatrix&&n.uniformMatrix4fv(z.modelMatrix.loc,!1,p.model),z.modelViewMatrix&&n.uniformMatrix4fv(z.modelViewMatrix.loc,!1,Se(this.modelView,e.view,p.model));for(let N in M.uniforms){let V=z[N],at=M.uniforms[N];!V||V.holder===at&&V.frame===i&&V.type!==n.SAMPLER_2D||(this.setUniform(V,at.value),V.holder=at,V.frame=i)}this.bindGeometry(p,T);let U=p.geometry;U.points?n.drawArrays(n.POINTS,0,U.count):U.instances?n.drawElementsInstanced(n.TRIANGLES,U.count,n.UNSIGNED_SHORT,0,U.instances):n.drawElements(n.TRIANGLES,U.count,n.UNSIGNED_SHORT,0)}n.bindVertexArray(null),this.calls=r.length}dispose(){this.gl.getExtension("WEBGL_lose_context")?.loseContext()}};function me(d){let o=d>>>0;return()=>{o=o+1831565813|0;let e=Math.imul(o^o>>>15,1|o);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Go(d){let o=Array.from({length:256},()=>d()*2-1);return e=>{let n=Math.floor(e),r=e-n,c=r*r*(3-2*r),i=o[n&255],h=o[n+1&255];return i+(h-i)*c}}var en=Math.PI*2,on=-Math.PI/2,Ee=class{constructor(o,e,n){this.w=o,this.h=e,this.r=me(n),this.n=Go(this.r);let r=()=>{let c=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(o,e);c.width=o,c.height=e;let i=c.getContext("2d",{willReadFrequently:!0});return i.fillStyle=i.strokeStyle="#fff",i.lineCap="round",i.lineJoin="round",i};this.m=r(),this.g=r(),this.d=r(),this.wm=r(),this.anchors={}}rand(o,e){return o+(e-o)*this.r()}anchor(o,e,n){this.anchors[o]=[e/this.w,1-n/this.h]}pack(){let{w:o,h:e}=this,n=this.m.getImageData(0,0,o,e).data,r=this.g.getImageData(0,0,o,e).data,c=this.d.getImageData(0,0,o,e).data,i=this.wm.getImageData(0,0,o,e).data,h=new Uint8Array(o*e*4);for(let g=0;g<e;g++){let x=g*o*4,m=(e-1-g)*o*4;for(let p=0;p<o*4;p+=4){let M=p>>2,T=Math.min(M,o-1-M,g,e-1-g)/(Math.min(o,e)*.03),z=T<1?n[x+p+3]*Math.max(0,T):n[x+p+3];h[m+p]=Math.min(i[x+p+3],z),h[m+p+1]=Math.min(r[x+p+3],z),h[m+p+2]=c[x+p+3],h[m+p+3]=z}}return{data:h,w:o,h:e,aspect:o/e,anchors:this.anchors}}};function Xo(d,o){d.beginPath(),o.forEach(([e,n],r)=>r?d.lineTo(e,n):d.moveTo(e,n)),d.closePath(),d.fill()}var We=8;function He(d,{W:o=1024,H:e=208,name:n="",value:r="",dir:c=1}={}){let i=new Ee(o,e,d),{m:h,g,d:x,wm:m}=i,p=i.rand(-.025,.025),M=e/2,T=e*.74,z=26,U=o-120,N=o-22,V=Math.cos(p),at=Math.sin(p),wt=([b,G])=>{let lt=b-o/2,bt=G-M,dt=o/2+lt*V-bt*at,O=M+lt*at+bt*V;return[c>0?dt:o-dt,O]},q=[];for(let b=0;b<=12;b++)q.push([z+(U-z)*b/12,M-T/2+i.rand(-1.5,1.5)]);q.push([N,M]);for(let b=12;b>=0;b--)q.push([z+(U-z)*b/12,M+T/2+i.rand(-1.5,1.5)]);q.push([z-6,M+i.rand(-8,8)]);let st=q.map(wt);Xo(h,st),x.globalAlpha=.55,x.lineWidth=1.6;for(let b=0;b<4;b++){let G=M+(b-1.5)*T*.22;x.beginPath(),x.moveTo(...wt([z+10,G])),x.lineTo(...wt([U-30,G+i.rand(-3,3)])),x.stroke()}x.globalAlpha=1,g.lineWidth=9,g.beginPath(),st.forEach((b,G)=>G?g.lineTo(...b):g.moveTo(...b)),g.closePath(),g.stroke();let L=U-34,$=e*.34;m.font=`800 ${$}px Syne, sans-serif`;let S=r?m.measureText(r).width:0,rt=e*.34,it=()=>{m.font=`600 ${rt}px "Inter Tight", system-ui, sans-serif`,"letterSpacing"in m&&(m.letterSpacing=`${(rt*.06).toFixed(1)}px`)};it();let v=L-S-36-(z+44);for(;m.measureText(n).width>v&&rt>18;)rt-=2,it();m.save(),m.translate(o/2,M),m.rotate(c>0?p:-p),m.translate(-o/2,-M);let X=c>0?z+44:o-L;return m.textBaseline="middle",m.textAlign="left",m.fillText(n,X,M+rt*.04),r&&("letterSpacing"in m&&(m.letterSpacing="0px"),m.font=`800 ${$}px Syne, sans-serif`,m.textAlign="right",m.fillText(r,c>0?L:o-z-48,M+$*.03)),m.restore(),i.pack()}var Nt=8,Wt=`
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
`,Ht=`
  uniform vec4 uLights[${Nt}];
  uniform float uLightN;    // how many of them are lit
  uniform vec3 uWarm;
  uniform vec3 uGlow;
  uniform vec3 uFog;
  uniform vec3 uFogLow;
  uniform float uFogDensity;
  uniform float uTime;
  uniform float uNight;     // 0 = late afternoon, 1 = deep night
  uniform vec3 uLightDir;   // where edge light comes from (low sun by day, moon by night)
`,to=`
  uniform sampler2D uNoise;
  float soft(vec2 p) { return texture2D(uNoise, p / ${We.toFixed(1)}).r; }
`,Le=`
  vec3 applyFog(vec3 col, float depth, float y, float keep) {
    float fd = depth * uFogDensity;
    float fog = 1.0 - exp(-fd * fd);
    float low = (1.0 - smoothstep(0.0, 3.5, y)) * smoothstep(3.0, 28.0, depth);
    fog = clamp(fog + low * mix(0.1, 0.3, uNight), 0.0, 1.0);
    return mix(col, mix(uFog, uFogLow, low), fog * (1.0 - keep));
  }
  float warmAt(vec3 p, float falloff) {
    float acc = 0.0;
    for (int i = 0; i < ${Nt}; i++) {
      if (float(i) >= uLightN) break;
      vec3 d = uLights[i].xyz - p;
      acc += uLights[i].w / (1.0 + dot(d, d) * falloff);
    }
    return acc;
  }
`,eo=`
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
`,oo=`
  uniform sampler2D map;
  uniform float uRimPx;
  uniform vec3 uBase;
  uniform vec3 uMoon;
  ${Ht}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vP1;
  varying vec4 vP2;
  ${Wt}
  ${Le}
  void main() {
    vec4 t = texture2D(map, vUv);
    float a = t.a * vP2.x;
    if (a < 0.03) discard;
    vec2 texel = 1.0 / vec2(textureSize(map, 0));
    float flip = vP2.y;

    // Moonlight: an edge is lit where the silhouette ends toward the moon (upper right)
    vec2 mo = vec2(uLightDir.x * flip, uLightDir.y) * uRimPx * texel;
    float day = 1.0 - uNight;
    float rim = t.a * (1.0 - texture2D(map, vUv + mo).a);
    float rimWide = t.a * (1.0 - texture2D(map, vUv + mo * 3.0).a);

    // Painterly body: dark, mottled, never flat
    float n = fbm(vWorld.xy * vec2(1.3, 0.7) + vP1.y * 13.0);
    float grain = vnoise(vWorld.xy * 11.0 + vP1.y * 5.0);
    vec3 col = uBase * vP1.x * (0.7 + 0.6 * n);
    col *= 1.0 - t.b * 0.6;
    col += uMoon * mix(0.09, 0.035, uNight) * smoothstep(2.0, 22.0, vWorld.y);

    // Cel-banded moon rim, cold teal-white
    // Moonlight falls on the canopy; trunks below stay in shadow
    float high = 0.25 + 0.75 * smoothstep(1.5, 14.0, vWorld.y);
    float band = step(0.5, rim) * 0.42 + step(0.5, rimWide) * 0.05;
    col += uMoon * band * high * vP2.w * (0.45 + 0.7 * grain);
    // By day, whole faces that turn toward the low sun catch warm light (gives each leaf mass volume)
    float broad = t.a * (1.0 - texture2D(map, vUv + mo * 7.0).a);
    float broad2 = t.a * (1.0 - texture2D(map, vUv + mo * 16.0).a);
    col += uMoon * (broad * 0.16 + broad2 * 0.08) * day * vP2.w * (0.6 + 0.6 * grain) * (1.0 - t.b * 0.7);

    // Highlight: a grove tree whose sign is hovered lights its whole outline in jungle green
    float hl = max(0.0, vP2.z - 2.4);
    col += uGlow * hl * (step(0.5, rim) * 0.32 + step(0.5, rimWide) * 0.16 + 0.025);

    // Lantern light, with a warm rim on the side that faces the flame
    vec2 wdir = vec2(0.0);
    float wsum = 0.0;
    for (int i = 0; i < ${Nt}; i++) {
      if (float(i) >= uLightN) break;
      vec3 d = uLights[i].xyz - vWorld;
      float k = uLights[i].w / (1.0 + dot(d, d) * 0.22);
      wsum += k;
      wdir += normalize(d.xy + vec2(1e-4)) * k;
    }
    if (wsum > 0.02) {
      vec2 wd = normalize(wdir + vec2(1e-4));
      float aw = texture2D(map, vUv + vec2(wd.x * flip, wd.y) * uRimPx * 1.4 * texel).a;
      float wrim = t.a * (1.0 - aw);
      col += uWarm * (min(wsum, 2.5) * 0.05 + step(0.5, wrim) * min(wsum, 1.6) * 0.55 * (0.35 + 0.65 * vP2.w));
    }

    // Emissive warm (lantern paper, windows, embers)
    float emit = clamp(t.r * vP1.w, 0.0, 1.0);
    vec3 paper = uWarm * (1.05 + 0.25 * grain);
    col = mix(col, paper, emit);

    // Bioluminescence (jungle)
    float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + vWorld.x * 1.3 + vWorld.y * 0.9);
    // Spirit light is faint by day and wakes as night falls
    float gl = t.g * vP2.z * pulse * (0.28 + 0.72 * smoothstep(0.15, 0.6, uNight));
    col += uGlow * gl * 1.15;

    col = applyFog(col, vDepth, vWorld.y, clamp(max(gl * 0.8, emit * 0.85), 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`,no=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); } // at the far limit, behind everything
`,ao=`
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform vec2 uTanHalf;
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uHalo;
  uniform vec3 uRidge0;
  uniform vec3 uRidge1;
  uniform vec3 uRidge2;
  uniform float uSunH;
  uniform float uSunA;
  uniform float uMoonA;
  uniform vec3 uSun;
  uniform vec3 uMoon;
  ${Ht}
  varying vec2 vUv;
  ${Wt}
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
    vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.6, h));

    // Stars, sparse and faint, only at night
    vec2 g = p * 70.0;
    float s = hash(floor(g));
    float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 40.0);
    float star = step(0.992, s) * smoothstep(0.22, 0.0, length(fract(g) - 0.5)) * tw;
    col += vec3(0.78, 0.9, 0.86) * star * smoothstep(0.08, 0.45, h) * 0.7 * smoothstep(0.5, 0.9, uNight);

    // The sun: low on the right, sinking behind the mountains as you walk
    vec2 sc = vec2(0.42, horizon + uSunH);
    float sd = length(p - sc);
    col += uHalo * (exp(-sd * 2.4) * 0.42 + exp(-sd * 8.0) * 0.45) * uSunA;
    col = mix(col, vec3(1.0, 0.95, 0.84), smoothstep(0.05, 0.047, sd) * uSunA);

    // The moon, low and large, a little peach in its halo
    vec2 mc = vec2(0.15, 0.26);
    float md = length(p - mc);
    float R = 0.072;
    col += uHalo * (exp(-md * 5.0) * 0.22 + exp(-md * 16.0) * 0.32) * uMoonA;
    float mot = fbm((p - mc) * 26.0 + 3.0);
    vec3 moon = mix(vec3(0.95, 0.92, 0.85), vec3(0.8, 0.79, 0.74), smoothstep(0.35, 0.75, mot));
    col = mix(col, moon, smoothstep(R, R - 0.0025, md) * uMoonA);

    // Slow cloud, edges lit where they pass the sun or moon
    vec2 cp = vec2(az * 1.2 + uTime * 0.006, el * 3.6);
    float c = fbm(cp * 2.2 + vec2(0.0, 2.0));
    c = smoothstep(0.52, 0.78, c) * smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.4, 0.62, h));
    vec3 cloudBase = mix(mix(uHorizon, uTop, 0.35) * 1.08, uTop * 1.6 + 0.01, uNight);
    vec3 cloud = mix(cloudBase, uHalo * mix(0.95, 0.55, uNight), max(exp(-md * 4.0) * uMoonA, exp(-sd * 3.0) * uSunA));
    col = mix(col, cloud, c * 0.8);

    // Far mountains: sharp crests, faces turned to the light catch it, gullies, haze at the foot
    float x = az;
    float k0 = 1.5, a0 = 0.21, e = 0.004;
    float r0 = horizon + 0.004 + ridged(x * k0, 1.0) * a0;
    float slope = (ridged((x + e) * k0, 1.0) - ridged((x - e) * k0, 1.0)) * a0 / (2.0 * e);
    // Faces only catch the light on the side of the sky the path looks toward; behind the walker
    // (seen only when wandering) the range stays in shadow
    float lit = smoothstep(0.05, 0.7, -slope * sign(uLightDir.x)) * smoothstep(2.7, 1.7, abs(az));
    float gully = smoothstep(0.55, 0.85, vnoise(vec2(x * 110.0, el * 7.0))) * smoothstep(horizon, r0, el);
    vec3 c0 = uRidge0 * (0.92 + lit * 0.24 - gully * 0.1) + uMoon * lit * mix(0.07, 0.03, uNight);
    c0 = mix(c0, uHorizon, (1.0 - smoothstep(horizon, r0, el)) * mix(0.45, 0.2, uNight));
    col = mix(col, c0, smoothstep(0.0012, -0.0012, el - r0));

    // Mid hills with a fringe of trees
    float r1 = horizon + 0.004 + fbm(vec2(x * 2.2 + 7.0, 7.0)) * 0.085 + treeline(x, 140.0, 0.012, 3.0);
    vec3 c1 = mix(uRidge1, uHorizon, (1.0 - smoothstep(horizon - 0.01, r1, el)) * mix(0.3, 0.12, uNight));
    col = mix(col, c1, smoothstep(0.0012, -0.0012, el - r1));

    // The nearest ridge of forest
    float r2 = horizon - 0.012 + fbm(vec2(x * 3.0 + 13.0, 13.0)) * 0.06
      + max(treeline(x, 220.0, 0.02, 9.0), treeline(x, 97.0, 0.026, 21.0) * 0.85);
    col = mix(col, uRidge2, smoothstep(0.0012, -0.0012, el - r2));

    // Mist pooling along the horizon
    float mist = exp(-abs(el - horizon + 0.02) * 22.0) * (0.55 + 0.45 * fbm(vec2(az * 3.0 + uTime * 0.01, 1.0)));
    col = mix(col, uFogLow, mist * 0.55);
    gl_FragColor = vec4(col, 1.0);
  }
`,so=`
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`,ro=`
  uniform vec3 uGround;
  uniform vec3 uPath;
  uniform vec3 uMoon;
  ${Ht}
  varying vec3 vWorld;
  varying float vDepth;
  ${Wt}
  ${Le}
  void main() {
    vec2 q = vWorld.xz;
    float dx = abs(vWorld.x - pathX(vWorld.z));
    float edge = fbm(q * 0.7) * 0.9 + vnoise(q * 3.0) * 0.25;
    float path = 1.0 - smoothstep(0.75, 1.35, dx + edge * 0.55 - 0.25);
    vec3 col = uGround * (0.65 + 0.7 * fbm(q * 0.3));
    vec3 pc = uPath * (0.7 + 0.5 * fbm(q * 2.2)) * (0.85 + 0.3 * vnoise(q * 9.0));
    col = mix(col, pc, path);
    // Bioluminescent moss in patches beside the path
    float moss = smoothstep(0.72, 0.8, fbm(q * 1.4 + 3.0)) * (1.0 - path) * smoothstep(7.0, 1.6, dx);
    float speck = step(0.93, vnoise(q * 14.0)) * moss;
    col += uGlow * (moss * 0.12 + speck * 0.5) * (0.75 + 0.25 * sin(uTime * 1.2 + q.x * 2.0)) * (0.2 + 0.8 * smoothstep(0.15, 0.6, uNight));
    // Dappled late sun through the canopy
    float dapple = smoothstep(0.56, 0.72, fbm(q * 0.42 + vec2(uTime * 0.008, 3.0))) * smoothstep(0.5, 0.75, vnoise(q * 1.7));
    col += uMoon * dapple * (1.0 - uNight) * (0.1 + path * 0.06);
    // Lantern light pooling on the ground
    float w = warmAt(vWorld + vec3(0.0, 0.6, 0.0), 0.3);
    col += uWarm * w * (0.07 + path * 0.1);
    col = applyFog(col, vDepth, 0.0, speck * 0.7);
    gl_FragColor = vec4(col, 1.0);
  }
`,Fe=`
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
`,io=`
  uniform float uOpacity;
  uniform float uFace;      // 1 face-on; fades as the walker sees the bank edge-on
  uniform float uSeed;
  ${Ht}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${to}
  ${Le}
  void main() {
    vec2 q = vec2(vWorld.x * 0.09 + uTime * 0.018 * (0.6 + uSeed), vUv.y * 1.4 + uSeed * 7.0);
    float n = soft(q * vec2(1.0, 1.7) + soft(q * 1.6 - uTime * 0.012) * 0.8);
    float shape = smoothstep(0.38, 0.78, n);
    shape *= smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.3, 1.0, vUv.y));
    shape *= smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
    float near = smoothstep(1.2, 8.0, vDepth);
    float far = 1.0 - smoothstep(55.0, 80.0, vDepth);
    float w = warmAt(vWorld, 0.22);
    vec3 col = mix(uFogLow * 1.35, uWarm * 0.8, clamp(w * 0.35, 0.0, 0.55));
    gl_FragColor = vec4(col, shape * uOpacity * near * far * mix(0.35, 1.0, uNight) * uFace);
  }
`,lo=`
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uCamZ;
  uniform float uScale;
  uniform float uNight;
  varying float vA;
  ${Wt}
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
`,co=`
  uniform vec3 uGlow;
  uniform float uNight;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.14, 0.0, d);
    float halo = smoothstep(0.5, 0.0, d) * 0.45;
    vec3 fly = uGlow * halo + vec3(0.72, 1.0, 0.86) * core;
    vec3 mote = vec3(1.0, 0.88, 0.7) * (halo * 0.6 + core * 0.8); // sunlit dust and pollen by day
    gl_FragColor = vec4(mix(mote, fly, smoothstep(0.2, 0.55, uNight)), vA);
  }
`,ho=`
  uniform float uSeed;
  uniform float uShaft;
  uniform float uFace;
  uniform vec3 uSun;
  ${Ht}
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDepth;
  ${to}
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
`,fo=`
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
`,uo=`
  uniform vec3 uGlow;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(mix(uGlow, vec3(0.75, 1.0, 0.85), 0.35), smoothstep(0.5, 0.15, d) * vA);
  }
`,te=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,mo=`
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
`,po=te,go=`
  uniform float uTime;
  uniform vec3 uWarm;
  uniform vec3 uEmber;
  varying vec2 vUv;
  ${Wt}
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
    float core = smoothstep(0.4, 0.8, f);
    vec3 col = mix(uEmber * 1.15, uWarm * 1.15, core) + vec3(0.1, 0.07, 0.02) * smoothstep(0.75, 0.95, f);
    gl_FragColor = vec4(col, outer * 0.95);
  }
`,vo=te,xo=`
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float g = exp(-d * d * 5.0) * 0.55 + exp(-d * 14.0) * 0.6;
    gl_FragColor = vec4(uColor, g * uIntensity * smoothstep(1.0, 0.75, d));
  }
`,yo=te,wo=`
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
`;var ee=d=>2.2*Math.sin(d*.045)+1.2*Math.sin(d*.11+1.3),Y=d=>new I((d>>16&255)/255,(d>>8&255)/255,(d&255)/255),F={warm:Y(16691602),ember:Y(12080431),glow:Y(111468),moon:Y(9420210),base:Y(265738),fog:Y(796196),fogLow:Y(1193266),top:Y(67081),horizon:Y(1720123),halo:Y(9397590),ridge0:Y(1324338),ridge1:Y(1126702),ridge2:Y(796196),ground:Y(199175),path:Y(1120791)},Z=[{id:"arrival",cam:9,look:0,night:0},{id:"lookout",cam:-15,look:3.4,night:.16},{id:"grove",cam:-41,look:2.2,lookPortrait:3.6,night:.36},{id:"sapling",cam:-69,look:1.3,night:.56},{id:"workshop",cam:-92,look:-2.4,night:.74},{id:"trails",cam:-117,look:1.8,night:.9},{id:"campfire",cam:-141,look:.4,night:1}],Mo=d=>{if(d>=Z[0].cam)return 0;for(let o=0;o<Z.length-1;o++){let e=Z[o],n=Z[o+1];if(d>=n.cam)return e.night+(n.night-e.night)*((e.cam-d)/(e.cam-n.cam))}return 1},pe=[{n:0,top:4942968,horizon:15314310,halo:16763796,fog:5663071,fogLow:6713688,base:1256220,moon:16764300,ground:1779993,path:5785651,ridge0:13214858,ridge1:10918536,ridge2:9080704,density:.018,lx:.95,ly:.32},{n:.36,top:3360094,horizon:14387820,halo:15638658,fog:4543066,fogLow:6052183,base:1057051,moon:16166544,ground:1384473,path:3552045,ridge0:5134694,ridge1:4345434,ridge2:3556173,density:.026,lx:.95,ly:.4},{n:.62,top:1252917,horizon:3623775,halo:9007999,fog:1781556,fogLow:2636862,base:529935,moon:10272959,ground:462860,path:1646878,ridge0:2176313,ridge1:1781554,ridge2:1452331,density:.03,lx:.8,ly:.62},{n:1,top:67081,horizon:1720123,halo:9397590,fog:796196,fogLow:1193266,base:265738,moon:9420210,ground:199175,path:1120791,ridge0:1324338,ridge1:1126702,ridge2:796196,density:.031,lx:.72,ly:.7}].map(d=>Object.fromEntries(Object.entries(d).map(([o,e])=>[o,typeof e=="number"&&e>2?Y(e):e]))),zo=[{id:"onboarding",name:"Host Onboarding",value:"$3.4M",impact:3.4,url:"/case-studies/host-onboarding.html",dx:6.2,z:-60},{id:"dashboard",name:"Host Dashboard",value:"$1.5M",impact:1.5,url:"/case-studies/host-dashboard.html",dx:9.4,z:-54.5},{id:"lifecycle",name:"Lifecycle Email",value:"$1.2M",impact:1.2,url:"/case-studies/lifecycle-campaigns.html",dx:13,z:-63},{id:"payinfull",name:"Pay-in-Full",value:"$4M",impact:4,url:"/case-studies/pay-in-full.html",dx:7.4,z:-69},{id:"claims",name:"Inspection & Claims",value:"$500K",impact:.5,url:null,dx:16,z:-58}],bo=[...zo.filter(d=>d.url).sort((d,o)=>o.impact-d.impact).map(d=>({id:d.id,name:d.name,value:d.value,url:d.url,tree:d.id})),{id:"all",name:{de:"Alle Projekte",fr:"Tous les projets"}[document.documentElement.lang]||"All the work",value:"",url:"/work.html",tree:null}],Vt={dx:2.6,z:-47.5},ge=typeof MessageChannel<"u"?new MessageChannel:null,Re=[];ge&&(ge.port1.onmessage=()=>Re.shift()?.());var ko=performance.now(),Vo=()=>performance.now()-ko<30?Promise.resolve():new Promise(d=>{Re.push(()=>{ko=performance.now(),d()}),ge?ge.port2.postMessage(0):setTimeout(()=>Re.shift()?.(),0)}),Ce=new URL("./forest-paint.js",import.meta.url);Ce.search=new URL(import.meta.url).search;function qo(d,o){if(!d.length||typeof Worker>"u"||typeof OffscreenCanvas>"u")return Promise.reject();let e=Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1));return new Promise((n,r)=>{let c=new Array(d.length),i=[],h=0,g=d.length,x=!1,m=()=>{x||(x=!0,i.forEach(M=>M.terminate()),r())},p=M=>{if(h<d.length){let T=h++;M.postMessage({i:T,job:d[T]})}};for(let M=0;M<e;M++){let T;try{T=new Worker(Ce)}catch{return m()}i.push(T),T.onerror=m,T.onmessage=({data:z})=>{if(z.error)return m();c[z.i]=z.pk,o(),--g===0?(i.forEach(U=>U.terminate()),n(c)):p(T)},p(T)}})}var $o=()=>new Promise((d,o)=>{let e=document.createElement("script");e.src=Ce,e.onload=()=>d(window.forestPainters),e.onerror=o,document.head.append(e)});async function To({quality:d=1,onProgress:o=()=>{},note:e=()=>{}}={}){let n=[],r=t=>(n.push(t),t),c=me(2026),i=(t,a)=>t+(a-t)*c(),h=t=>Math.round(t*d),g={uTime:{value:0},uLights:{value:Array.from({length:Nt},()=>new fe)},uLightN:{value:0},uNoise:{value:null},uWarm:{value:F.warm},uGlow:{value:F.glow},uFog:{value:F.fog},uFogLow:{value:F.fogLow},uFogDensity:{value:.031},uNight:{value:0},uLightDir:{value:new I(.72,.7,0)},uBill:{value:0},uBillRight:{value:new I(1,0,0)}},x={noise:["paintNoise",137,{W:512}],gnarledA:["paintGnarled",11,{W:h(1024),H:h(1536),glow:.55}],gnarledB:["paintGnarled",29,{W:h(1024),H:h(1536),glow:.3}],gnarledEyes:["paintGnarled",29,{W:h(1024),H:h(1536),glow:.3,hollowEyes:!0}],gnarledC:["paintGnarled",47,{W:h(1024),H:h(1536),glow:.8,crown:.8}],groveA:["paintGnarled",83,{W:h(1024),H:h(1536),glow:1,roots:1.4,crown:.9}],groveB:["paintGnarled",97,{W:h(1024),H:h(1536),glow:1,roots:1.3,crown:1}],cedarA:["paintCedar",5,{W:h(640),H:h(1536)}],cedarB:["paintCedar",17,{W:h(640),H:h(1536)}],cedarC:["paintCedar",23,{W:h(512),H:h(1280)}],deadA:["paintDead",31,{W:h(768),H:h(1280)}],deadB:["paintDead",61,{W:h(640),H:h(1152)}],fernA:["paintFern",3,{W:h(512),H:h(384)}],fernB:["paintFern",9,{W:h(512),H:h(384),glow:1}],grassA:["paintGrass",7,{W:h(1024),H:h(256)}],grassB:["paintGrass",13,{W:h(1024),H:h(256),spores:.06}],rocksA:["paintRocks",21,{W:h(768),H:h(384)}],rocksB:["paintRocks",37,{W:h(768),H:h(384),moss:.8}],signpost:["paintSignpost",41,{W:h(640),H:h(1024)}],cabin:["paintCabin",43,{W:h(1024),H:h(896)}],lookout:["paintLookout",53,{W:h(1280),H:h(896)}],sapling:["paintSapling",59,{W:h(512),H:h(768)}],figure:["paintFigure",67,{W:h(448),H:h(1536)}],hand:["paintHand",71,{W:h(640),H:h(384)}],post:["paintLanternPost",73,{W:h(320),H:h(896)}],waypost:["paintWaypost",79,{W:h(512),H:h(1024)}],campfire:["paintCampfire",89,{W:h(640),H:h(256)}],hollow:["paintHollow",113,{W:h(1024),H:h(640)}],saucer:["paintSaucer",127,{W:h(512),H:h(320)}]};await Promise.race([Promise.all([document.fonts?.load('600 64px "Inter Tight"'),document.fonts?.load("800 64px Syne")]),new Promise(t=>setTimeout(t,2500))]).catch(()=>{}),bo.forEach((t,a)=>{x["board"+a]=()=>He(101+a*7,{W:h(1152),H:h(208),name:t.name.toUpperCase(),value:t.value,dir:1})});let m={},p=Object.keys(x),M=performance.now(),T=0,z=()=>o(Math.min(1,++T/p.length)),U=null,N=async t=>{let a=x[t];m[t]=typeof a=="function"?a():(U||(U=await $o()))[a[0]](...a.slice(1)),z(),await Vo()},V=p.filter(t=>Array.isArray(x[t])),at=await qo(V.map(t=>x[t]),()=>z()).catch(()=>null);at&&V.forEach((t,a)=>{m[t]=at[a]});for(let t of p)m[t]||await N(t);console.info(`[forest] painted ${p.length} textures in ${Math.round(performance.now()-M)}ms${at?" (workers)":""}`);let wt=g.uNoise.value={w:m.noise.w,h:m.noise.h,data:m.noise.data,repeat:!0},q={},st=(t,a=5)=>{if(q[t])return q[t];let l=m[t];return q[t]={key:t,pk:l,tex:{w:l.w,h:l.h,data:l.data},rimPx:a,items:[]},l.data=null,q[t]},L=(t,a,l,u,w,A={})=>{let R=st(t,A.rimPx),yt={x:a,y:l,z:u,h:w,w:w*R.pk.aspect,shade:A.shade??i(.78,1.22),seed:A.seed??c(),sway:A.sway??1,emit:A.emit??0,opacity:A.opacity??1,flip:A.flip??(c()<.5?-1:1),glow:A.glow??1,rim:A.rim??1,g:R,index:R.items.length};return R.items.push(yt),yt},$=(t,a)=>{let[l,u]=t.g.pk.anchors[a];return new I(t.x+(l-.5)*t.w*t.flip,t.y+u*t.h,t.z+.02)},S=(t,a)=>ee(a)+t,rt=[{x:S(0,4),z:4,r:12},{x:S(6.5,-25),z:-25,r:6},{x:S(8,-60),z:-60,r:9.5},{x:S(2.6,-79),z:-79,r:4.5},{x:S(-7.5,-104),z:-104,r:7.5},{x:S(3.3,-126),z:-126,r:3.4},{x:S(16,-160),z:-160,r:19},{x:S(.5,-150),z:-150,r:6.5}],it=(t,a,l=0)=>rt.every(u=>Math.hypot(t-u.x,a-u.z)>u.r+l),v=t=>{let a=c()*t.reduce((l,u)=>l+u[1],0);for(let[l,u]of t)if((a-=u)<=0)return l;return t[0][0]},X={gnarledA:[15,24],gnarledB:[14,22],gnarledC:[13,20],cedarA:[22,34],cedarB:[20,30],cedarC:[16,26],deadA:[9,15],deadB:[8,13]},b=t=>t.startsWith("gnarled")?5:t.startsWith("dead")?4:6,G=t=>t==="gnarledC"?1.2:1,lt=-72,bt=(t,a)=>t==="gnarledB"&&a<lt?"gnarledEyes":t;for(let t=24;t>-200;t-=i(3.4,5.6))for(let a of[-1,1]){let l=t>-45?.25:1,u=v([["gnarledA",3],["gnarledB",2],["gnarledC",2],["cedarC",1],["deadA",1.4*l],["deadB",1.2*l]]),w=i(b(u),b(u)+4.5),A=t+i(-1.2,1.2),R=S(a*w,A);it(R,A,1)&&L(bt(u,A),R,0,A,i(...X[u]),{glow:G(u)})}for(let t=24;t>-215;t-=i(2.6,4.4))for(let a of[-1,1]){let l=v([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1.5],["gnarledB",1],["deadA",.6]]),u=t+i(-1,1),w=S(a*i(9.5,22),u);it(w,u,2)&&L(bt(l,u),w,0,u,i(...X[l])*.68,{rim:.8})}for(let t=14;t>-235;t-=i(2,3.4))for(let a of[-1,1]){let l=v([["cedarA",3],["cedarB",3],["cedarC",2],["gnarledA",1]]),u=t+i(-1,1),w=S(a*i(22,46),u);it(w,u,3)&&L(l,w,0,u,i(...X[l])*.55,{rim:.6,sway:.5})}for(let t=0;t<26;t++){let a=i(-162,-182),l=v([["cedarA",2],["gnarledA",2],["gnarledB",1],["cedarB",2]]);L(l,S(i(-14,14),a),0,a,i(...X[l]))}for(let t=22;t>-172;t-=i(1.1,2.4))for(let a of[-1,1]){if(c()<.25)continue;let l=i(2.3,6.5),u=t+i(-.5,.5),w=S(a*l,u);it(w,u,.5)&&(l<4.5&&Z.some(A=>u<A.cam&&u>A.cam-7)||L(c()<.3?"fernB":"fernA",w,0,u,i(.8,1.3)+l*.14,{glow:1,rim:.9}))}for(let t=22;t>-172;t-=i(2.2,3.6))for(let a of[-1,1]){let l=i(.8,1.5),u=t+i(-.4,.4),w=l*4;L(c()<.3?"grassB":"grassA",S(a*(i(1.25,1.9)+w/2),u),0,u,l,{glow:1.2,rim:.45})}for(let t=18;t>-165;t-=i(5,11)){let a=c()<.5?-1:1,l=t,u=S(a*i(2.6,10),l);it(u,l,-1)&&L(c()<.5?"rocksA":"rocksB",u,0,l,i(.9,2.4),{glow:1})}let dt=[],O=(t,a,l={})=>{let u={pos:t,base:a,lit:l.lit??0,target:l.lit??0,seed:c()*100,ignite:l.ignite??null,flick:l.flick??1,item:l.item,halo:null};return dt.push(u),u},kt=Qt(),Bt=Qt(.5),mt=[],E=(t,a,l,u)=>{let w=r(new H(kt,new W({uniforms:{uColor:{value:l},uIntensity:{value:0}},vert:vo,frag:xo,blend:"add"}),5));w.position.copy(t),w.scale.set(a,a,1),mt.push(w);let A={mesh:w,light:u,size:a};return u&&(u.halo=A),A},tt=1;for(let t=-1;t>-150;t-=7.6){if(Math.abs(t-Vt.z)<3.5||Math.abs(t+79)<3.5||t<-140){tt=-tt;continue}let a=Math.abs(t+126)<3.5?-127.6:t,l=2.3*tt,u=L("post",S(l,a),0,a,2.9,{flip:-tt,sway:.15,glow:0,shade:1,rim:.4}),w=$(u,"lantern"),A=O(w,1,{ignite:a,item:u});E(w,2.6,F.warm,A),tt=-tt}L("lookout",S(8.5,-24),0,-24,3.1,{flip:-1,sway:0,glow:1});let Rt={};zo.forEach((t,a)=>{let l=7+t.impact*5.2,u=S(t.dx,t.z),w=L(a%2?"groveB":"groveA",u,0,t.z,l,{glow:2.2,shade:.9,flip:a%2?-1:1}),A=O(new I(u,0,t.z),0,{lit:.55});E(new I(u,.5,t.z+.4),3.5+t.impact*1.2,F.glow,A),Rt[t.id]={tree:w,root:A}});let Ct=S(Vt.dx,Vt.z),oe=L("waypost",Ct,0,Vt.z,4.1,{flip:1,sway:0,shade:1.05,glow:1,rim:.8}),ne=$(oe,"lantern"),zt=O(ne.clone().add(new I(0,0,.35)),1.35,{ignite:Vt.z+4,item:oe});E(ne,2.4,F.warm,zt);let It=.44,ye=.09,f=3.12-It,y=bo.map((t,a)=>{let l="board"+a,u=It*m[l].aspect,w=L(l,Ct+u*.41,f-a*(It+ye),Vt.z+.04+a*.002,It,{flip:1,sway:0,shade:1.15,emit:0,glow:0,rim:.7});return{...t,item:w,w:u,lit:0,hover:0,start:null,rect:null,link:t.tree?Rt[t.tree]:null}}),P=null,_=L("sapling",S(2.7,-79),0,-79,3.3,{glow:1.6,shade:.9,flip:1});E(new I(_.x,.9,_.z+.1),4.5,F.glow,O(new I(_.x,1,_.z),0,{lit:1}));let j=L("cabin",S(-7.6,-104),0,-104,7,{flip:1,sway:0,shade:1,emit:1}),et=$(j,"window");E(et,4.5,F.warm,O(et.clone().add(new I(0,0,1.2)),1.7,{ignite:-101,item:j}));let K=$(j,"lantern");E(K,1.6,F.warm,O(K.clone().add(new I(0,0,.5)),.7,{ignite:-101}));let pt=-94.5,ae=S(-5.2,pt),gt=L("gnarledEyes",ae,0,pt,15,{flip:1,glow:.8}),$t=$(gt,"t20"),we=$t.x+gt.g.pk.anchors.w20[0]*gt.w*.5,Tt=L("hand",we+.85,$t.y-.62,pt-.06,1.25,{flip:-1,sway:0,shade:.8,rim:1.2}),ot={item:Tt,baseX:Tt.x,t:0,gone:!1};L("signpost",S(3.3,-126),0,-126,3.6,{flip:1,sway:0,shade:1.1});let Pt=S(.6,-150);L("campfire",Pt,0,-150,.85,{flip:1,sway:0,shade:1,emit:1}),L("rocksA",Pt-2.6,0,-149.2,.9,{flip:1}),L("rocksB",Pt+2.8,0,-150.6,1,{flip:-1});let se=O(new I(Pt,.9,-149.6),2.6,{ignite:-120,flick:2.2});E(new I(Pt,.8,-149.9),6.5,F.warm,se);let ht=r(new H(Bt,new W({uniforms:{uTime:g.uTime,uWarm:{value:F.warm},uEmber:{value:F.ember}},vert:po,frag:go,blend:"add"}),6));ht.position.set(Pt,.18,-149.95),ht.scale.set(1.3,1.7,1),mt.push(ht);let vt=-116,_t=L("figure",S(10.5,vt),0,vt,7.2,{flip:1,sway:.2,shade:.7,opacity:0,glow:1.6,rim:.7}),ft={item:_t,op:0,gone:!1},ut=me(4242),J=(t,a)=>t+(a-t)*ut(),At=(t={})=>({shade:J(.8,1.15),seed:ut(),flip:ut()<.5?-1:1,...t}),Yt={dx:10.5,z:-88},re=L("hollow",S(Yt.dx,Yt.z),0,Yt.z,3.4,{flip:1,sway:0,shade:.85,seed:.37,glow:.9,rim:.9}),Ot=$(re,"mouth"),Lo=$(re,"mouthTop"),Fo=E(Ot.clone().add(new I(0,-.2,.35)),3.4,F.glow,null);for(let t of Object.values(q))if(t.key!=="hollow")for(let a of t.items)a.z>Yt.z-1.2&&a.z<Yt.z+7&&Math.abs(a.x-re.x)<3.2+a.w*.2&&(a.opacity=0);for(let t=0;t<70;t++){let a=J(25,58),l=J(-34,34),u=["cedarA","cedarB","gnarledA","gnarledC","cedarC","deadA"][Math.floor(ut()*6)];L(u,S(l,a),0,a,J(...X[u])*(Math.abs(l)>14?.7:1),At({rim:.8}))}for(let t=26;t<40;t+=J(1.4,2.6))for(let a of[-1,1]){let l=t+J(-.5,.5),u=J(2.3,7);L(ut()<.3?"fernB":"fernA",S(a*u,l),0,l,J(.8,1.3)+u*.14,At({glow:1,rim:.9}))}let St={dx:-3.6,z:19.5,y:2.7},D=L("saucer",S(St.dx,St.z),St.y,St.z,.95,{flip:1,sway:0,shade:1,seed:.81,emit:0,glow:1.6,rim:1,opacity:0}),Gt={item:D,baseX:D.x,hover:0,rise:0,gone:!1},Ie=E(new I(D.x,St.y+.3,St.z+.2),2.2,F.glow,null),ie=r(new H(Qt(-.5),new W({uniforms:{uTime:g.uTime,uIntensity:{value:0},uGlow:{value:F.glow}},vert:yo,frag:wo,blend:"add"}),6));mt.push(ie);let _e=[];for(let t of Object.values(q)){let a=t.key,l=/^(gnarled|grove)/.test(a)?.11:/^cedar/.test(a)?.1:/^dead/.test(a)?.07:a==="cabin"?.36:a==="lookout"?.3:/^rocks/.test(a)?.28:a==="campfire"?.5:/^(waypost|signpost|post)$/.test(a)?.12:0;if(l)for(let u of t.items)u.opacity===0||/^rocks/.test(a)&&u.h<1.2||_e.push({x:u.x,z:u.z,r:Math.max(.3,u.w*l)})}let Ro=Qt(.5,6),Ue=t=>{let a=t.g.matrix.data,l=t.index*16;a[l]=t.w*t.flip,a[l+5]=t.h,a[l+10]=1,a[l+12]=t.x,a[l+13]=t.y,a[l+14]=t.z,a[l+15]=1};for(let t of Object.values(q)){let a=t.items.length;t.matrix={data:new Float32Array(a*16),size:16,step:1,live:!0},t.a1={data:new Float32Array(a*4),size:4,step:1,live:!0},t.a2={data:new Float32Array(a*4),size:4,step:1,live:!0},t.items.forEach((u,w)=>{Ue(u),t.a1.data.set([u.shade,u.seed,u.sway,u.emit],w*4),t.a2.data.set([u.opacity,u.flip,u.glow,u.rim],w*4)});let l=r(new H(Ro.extend({instanceMatrix:t.matrix,aP1:t.a1,aP2:t.a2},a),new W({uniforms:{...g,map:{value:t.tex},uRimPx:{value:t.rimPx},uBase:{value:F.base},uMoon:{value:F.moon}},vert:eo,frag:oo,cutout:!0})));l.cull=!1}let De=(t,a,l)=>{t.data[a]!==Math.fround(l)&&(t.data[a]=l,t.dirty=!0)},Me=(t,a,l)=>De(t.g.a1,t.index*4+a,l),Xt=(t,a,l)=>De(t.g.a2,t.index*4+a,l),Ne=t=>{Ue(t),t.g.matrix.dirty=!0},Be=r(new H(kt,new W({uniforms:{...g,uCamRight:{value:new I(1,0,0)},uCamUp:{value:new I(0,1,0)},uCamFwd:{value:new I(0,0,-1)},uTanHalf:{value:new I(1,1,0)},uMoon:{value:F.moon},uSunH:{value:.12},uSunA:{value:1},uMoonA:{value:0},uSun:{value:F.moon},uTop:{value:F.top},uHorizon:{value:F.horizon},uHalo:{value:F.halo},uRidge0:{value:F.ridge0},uRidge1:{value:F.ridge1},uRidge2:{value:F.ridge2}},vert:no,frag:ao}),10));Be.cull=!1;let Co=r(new H(new jt({position:{data:new Float32Array([-130,0,-240,-130,0,60,130,0,-240,130,0,60]),size:3}},{index:{data:new Uint16Array([0,1,2,1,3,2])},count:6}),new W({uniforms:{...g,uGround:{value:F.ground},uPath:{value:F.path},uMoon:{value:F.moon}},vert:so,frag:ro}),5));Co.cull=!1;let Kt=[],Oe={...g,uSun:{value:F.moon},uShaft:{value:1}};for(let t=14;t>-62;t-=i(5,8)){let a=r(new H(Bt,new W({uniforms:{...Oe,uSeed:{value:c()},uFace:{value:1}},vert:Fe,frag:ho,blend:"add"}),3));Kt.push(a),a.position.set(S(i(-7,7),t),-.5,t),a.scale.set(i(9,15),i(13,18),1)}for(let t=16;t>-200;t-=i(7,12)){let a=c()<.25,l=r(new H(Bt,new W({uniforms:{...g,uOpacity:{value:a?i(.12,.2):i(.3,.55)},uSeed:{value:c()},uFace:{value:1}},vert:Fe,frag:io,blend:"normal"}),2));l.position.set(S(i(-5,5),t),a?-.5:-.2,t),l.scale.set(i(28,46),a?i(9,14):i(2.4,4.5),1),Kt.push(l)}let be=d<1?150:240,Ge=new Float32Array(be*3),Xe=new Float32Array(be*4);for(let t=0;t<be;t++)Ge.set([i(-11,11),i(.3,4.8),i(0,46)],t*3),Xe.set([c(),c(),c(),c()],t*4);let ke=new W({uniforms:{uTime:g.uTime,uCamZ:{value:0},uScale:{value:800},uGlow:{value:F.glow},uNight:g.uNight},vert:lo,frag:co,blend:"add"}),je=(t,a)=>new jt({position:{data:t,size:3},aSeed:{data:a,size:4}},{points:!0,count:t.length/3});r(new H(je(Ge,Xe),ke,8)).cull=!1;let ze=170,Ve=new Float32Array(ze*2*3),qe=new Float32Array(ze*2*4);for(let t=0;t<ze;t++){let a=i(-182,-222),l=S(i(-2,44),a),u=i(1.2,11),w=[c()*.95,c(),c(),c()];Ve.set([l-.11,u,a,l+.11,u,a],t*6),qe.set([...w,...w],t*8)}let Te=new W({uniforms:{uTime:g.uTime,uReveal:{value:0},uScale:{value:800},uGlow:{value:F.glow}},vert:fo,frag:uo,blend:"add"}),$e=r(new H(je(Ve,qe),Te,7));$e.cull=!1;let Ye=[];for(let t of[-86,-98,-112,-122,-134,-146]){let a=c()<.5?-1:1,l=r(new H(kt,new W({uniforms:{uOpen:{value:0},uAlpha:{value:0},uGlow:{value:F.glow}},vert:te,frag:mo,blend:"add"}),9)),u=i(.42,.62);l.position.set(S(a*i(5,11),t),i(.45,2.3),t),l.scale.set(u,u/3,1),mt.push(l),Ye.push({mesh:l,open:0,alpha:0,next:i(1,5),blink:0,gone:!1,shy:0})}let Q=new I,Ke=g.uLights.value,Zt=[],le=0,Io=t=>{let a=0;for(;a<pe.length-2&&t>pe[a+1].n;)a++;let l=pe[a],u=pe[a+1],w=Math.min(1,Math.max(0,(t-l.n)/(u.n-l.n)));for(let A of["top","horizon","halo","fog","fogLow","base","moon","ground","path","ridge0","ridge1","ridge2"])F[A].lerpVectors(l[A],u[A],w);g.uFogDensity.value=l.density+(u.density-l.density)*w,g.uLightDir.value.set(l.lx+(u.lx-l.lx)*w,l.ly+(u.ly-l.ly)*w,0)},Ut=(t,a,l)=>{let u=Math.min(1,Math.max(0,(l-t)/(a-t)));return u*u*(3-2*u)},Mt=0,xt=0,Pe=!1,Ze=new Set,_o=t=>{Ze.has(t)||(Ze.add(t),e(t))},Ae=g.uBillRight.value,Je=(t,a)=>[t.x+a*(1-xt)+Ae.x*a*xt,t.z+Ae.z*a*xt],ce=(t,a)=>(Q.copy(t).project(a),{x:(Q.x*.5+.5)*innerWidth,y:(-Q.y*.5+.5)*innerHeight,z:Q.z,on:Q.z<1&&Math.abs(Q.x)<1&&Math.abs(Q.y)<1}),Dt=[{kind:"hollow",url:"/fun.html",hover:0,hit:null},{kind:"ufo",url:"/fun2.html",hover:0,hit:null}],Et=null;function Uo(t,a,l,u){g.uTime.value=t;let w=l.position.z;Mt=Mo(w),g.uNight.value=Mt,Io(Mt);let A=Be.material.uniforms;A.uSunH.value=.13-.2*Ut(0,.42,Mt),A.uSunA.value=1-Ut(.36,.5,Mt),A.uMoonA.value=Ut(.48,.75,Mt),Oe.uShaft.value=1-Ut(.12,.34,Mt),ke.uniforms.uCamZ.value=w;for(let s of dt)if(s.ignite!==null&&s.target===0&&w-s.ignite<24&&Mt>.26&&(s.target=1,s.delay=w-s.ignite>0?i(0,.5):0),s.target>s.lit){if((s.delay-=a)>0)continue;s.lit=Math.min(1,s.lit+a*(.9+c()*2)*(c()<.3?.2:1))}for(let s of dt){let k=.86+.08*Math.sin(t*7.3+s.seed)+.06*Math.sin(t*13.1+s.seed*2)*s.flick;if(s.now=s.base*s.lit*k*(s.boost??1),s.item&&Me(s.item,3,s.lit*k*(s.boost??1)),s.halo){let C=Math.max(.5,-(s.halo.mesh.position.z-w)),B=Math.exp(-Math.pow(C*.028,2));s.halo.mesh.material.uniforms.uIntensity.value=s.lit*k*B*(s.boost??1)*(s.base>0,1)}}Zt.length=0;for(let s of dt)s.now>.01&&Zt.push(s);Zt.sort((s,k)=>s.pos.distanceToSquared(l.position)-k.pos.distanceToSquared(l.position));for(let s=0;s<Nt;s++){let k=Zt[s];k?Ke[s].set(k.pos.x,k.pos.y,k.pos.z,k.now):Ke[s].set(0,-100,0,0)}g.uLightN.value=Math.min(Zt.length,Nt);let R=l.world,yt=Math.tan(l.fov*Math.PI/360);if(A.uCamRight.value.set(R[0],R[1],R[2]),A.uCamUp.value.set(R[4],R[5],R[6]),A.uCamFwd.value.set(-R[8],-R[9],-R[10]),A.uTanHalf.value.set(yt*l.aspect,yt,0),g.uBill.value=xt,xt>0){Ae.set(R[0],0,R[2]).normalize();for(let B of mt)B.facing=l;let s=R[10]/(Math.hypot(R[8],R[10])||1),k=1+(Ut(.25,.8,Math.abs(s))-1)*xt,C=1+(Ut(.25,.8,s)-1)*xt;for(let B of Kt)B.material.uniforms.uFace.value=B.material.uniforms.uShaft?C:k;Pe=!0}else if(Pe){for(let s of mt)s.facing=null;for(let s of Kt)s.material.uniforms.uFace.value=1;Pe=!1}for(let s of Kt){let k=s.position,C=-((k.x-R[12])*R[8]+(k.y-R[13])*R[9]+(k.z-R[14])*R[10]),B=(Math.abs(R[8])*s.scale.x+Math.abs(R[9])*s.scale.y*2)/2,nt=s.material.uniforms.uShaft;s.visible=C+B>1.2&&C-B<80&&(!nt||nt.value>.01)}for(let s of Ye){let k=w-s.mesh.position.z;if(s.gone)s.alpha=Math.max(0,s.alpha-a*3);else{k<7.5&&k>-2&&(s.gone=!0);let nt=k>7.5&&k<46&&w<lt?1:0;s.alpha+=(nt-s.alpha)*Math.min(1,a*.8),u&&s.screen&&Math.hypot(u.x-s.screen.x,u.y-s.screen.y)<70&&(s.shy=2.5),s.shy=Math.max(0,s.shy-a),s.next-=a,s.next<0&&(s.blink=.18,s.next=i(2.5,7)),s.blink=Math.max(0,s.blink-a)}let C=s.gone||s.shy>0||s.blink>0?0:1;s.open+=(C-s.open)*Math.min(1,a*(C?5:16)),s.mesh.material.uniforms.uOpen.value=s.open,s.mesh.material.uniforms.uAlpha.value=s.alpha*Math.exp(-Math.pow(Math.max(0,k)*.022,2)),Q.copy(s.mesh.position).project(l),s.screen={x:(Q.x*.5+.5)*innerWidth,y:(-Q.y*.5+.5)*innerHeight}}{let s=w-vt;!ft.gone&&s<25&&(ft.gone=!0);let k=!ft.gone&&s<46&&w<lt+2?1:0;ft.op+=(k-ft.op)*Math.min(1,a*(ft.gone?7:.6)),Xt(_t,0,ft.op)}{let s=w-pt;if(!ot.gone&&s<8&&(ot.gone=!0),ot.gone&&ot.t<1){ot.t=Math.min(1,ot.t+a*1.4);let k=ot.t*ot.t*(3-2*ot.t);Tt.x=ot.baseX-k*1.2,Ne(Tt),Xt(Tt,0,1-k)}}w<-104&&(le=Math.min(1,le+a/7)),Te.uniforms.uReveal.value=le;let ct=null,Qe=(s,k,C)=>(Q.set(s,k,C).project(l),[(Q.x*.5+.5)*innerWidth,(-Q.y*.5+.5)*innerHeight,Q.z]);y.forEach((s,k)=>{let C=s.item,B=Je(C,-C.w/2),nt=Je(C,C.w/2),Lt=Qe(B[0],C.y+C.h*.88,B[1]),Jt=Qe(nt[0],C.y+C.h*.12,nt[1]);s.rect=Lt[2]<1&&Jt[2]<1?{x0:Lt[0],y0:Lt[1],x1:Jt[0],y1:Jt[1]}:null,s.start===null&&zt.lit>.6&&(s.start=t+.35+k*.28,_o("lanterns")),s.start!==null&&t>s.start&&(s.lit=Math.min(1,s.lit+a*1.6)),u&&s.lit>.5&&s.rect&&u.x>s.rect.x0&&u.x<s.rect.x1&&u.y>s.rect.y0&&u.y<s.rect.y1&&(ct=s)}),!ct&&P&&(ct=y.find(s=>s.id===P&&s.lit>.2)||null);for(let s of y){let k=s===ct?1:0;s.hover+=(k-s.hover)*Math.min(1,a*(k?10:5));let C=.95+.05*Math.sin(t*9+s.w);Me(s.item,3,(.12+.58*s.lit+.32*s.hover)*C),Xt(s.item,2,s.hover*1.5),s.link&&(Xt(s.link.tree,2,2.2+s.hover*3.2),s.link.root.boost=1+s.hover*1.8)}let he=l.position;{let s=Dt[0],k=ce(Ot,l),C=ce(Lo,l),B=Math.hypot(he.x-Ot.x,he.z-Ot.z);s.hit=k.z<1&&B<48?{x:k.x,y:k.y,r:Math.max(18,Math.hypot(C.x-k.x,C.y-k.y)*1.25)}:null;let nt=.5+.5*Math.sin(t*.85),Lt=Et?.kind==="hollow"?Math.min(1,Et.t/.9):0;Xt(re,2,(.75+.35*nt)*(1+s.hover*1.4)+Lt*4);let Jt=Math.exp(-Math.pow(Math.max(.5,B)*.028,2));Fo.mesh.material.uniforms.uIntensity.value=((.16+.12*nt)*(.4+.6*Mt)+s.hover*.35+Lt*1.2)*Jt}{let s=Dt[1],k=Ut(.35,.95,xt);Et?.kind==="ufo"&&(Gt.rise+=a*(1.2+Gt.rise*6)),D.y=St.y+Math.sin(t*1.1)*.14+Gt.rise,D.x=Gt.baseX+Math.sin(t*.37)*.12,Ne(D),Xt(D,0,k),Me(D,3,(.55+.45*Math.pow(.5+.5*Math.sin(t*2.6),2))*(1+s.hover*.5));let C=$(D,"beam");ie.position.copy(C),ie.scale.set(1.3,C.y,1),ie.material.uniforms.uIntensity.value=k*(.55+.2*Math.sin(t*1.7)+s.hover*.5+(Et?.kind==="ufo"?2:0))*(Gt.rise>0?Math.max(0,1-Gt.rise*.4):1),Ie.mesh.position.set(D.x,D.y+.35,D.z+.2),Ie.mesh.material.uniforms.uIntensity.value=k*(.35+s.hover*.4);let B=ce(new I(D.x,D.y+D.h*.45,D.z),l),nt=ce(new I(D.x,D.y+D.h*.95,D.z),l),Lt=Math.hypot(he.x-D.x,he.z-D.z);s.hit=k>.6&&B.z<1&&Lt<36?{x:B.x,y:B.y,r:Math.max(26,Math.hypot(nt.x-B.x,nt.y-B.y)*1.9)}:null}Et&&(Et.t+=a);let Do=(s,k,C)=>s.hit&&Math.hypot(k-s.hit.x,C-s.hit.y)<s.hit.r;!ct&&u&&(ct=Dt.find(s=>Do(s,u.x,u.y))||null);for(let s of Dt){let k=s===ct?1:0;s.hover+=(k-s.hover)*Math.min(1,a*(k?6:3))}for(let s of mt){let k=s.material.uniforms,C=k.uIntensity||k.uAlpha;s.visible=!C||C.value>.002}return $e.visible=le>0,{hovered:ct}}return{scene:n,update:Uo,textures:[wt,...Object.values(q).map(t=>t.tex)],pick(t,a){return y.find(l=>l.lit>.5&&l.rect&&t>l.rect.x0&&t<l.rect.x1&&a>l.rect.y0&&a<l.rect.y1)||Dt.find(l=>l.hit&&Math.hypot(t-l.hit.x,a-l.hit.y)<l.hit.r)||null},setWander(t){xt=t},ufoSpot:{x:D.x,z:St.z},leave(t){Et||(Et={kind:t,t:0})},near(t,a){return Math.hypot(t-Ot.x,a-Ot.z)<1.7?Dt[0]:xt>.9&&Math.hypot(t-D.x,a-D.z)<1.6?Dt[1]:null},collide(t,a,l=.4){a=Math.min(24,Math.max(-157,a));let u=ee(a);t=u+Math.min(15,Math.max(-15,t-u));for(let w of _e){let A=a-w.z;if(Math.abs(A)>w.r+l)continue;let R=t-w.x,yt=Math.hypot(R,A),ct=w.r+l;yt<ct&&yt>1e-4&&(t=w.x+R/yt*ct,a=w.z+A/yt*ct)}return[t,a]},focus(t){P=t},setSize(t,a,l){let u=t*a/(2*Math.tan(l*Math.PI/360));ke.uniforms.uScale.value=u,Te.uniforms.uScale.value=u},igniteNear(t){if(!(Mo(t)<=.26))for(let a of dt)a.ignite!==null&&t-a.ignite<24&&(a.target=1,a.delay=Math.max(0,t-a.ignite)*.09+.5)}}}var Po=[1,.85,.72,.61,.52],Yo=22,Ko=1e3;function Ao(){let d=0,o=null,e=0,n=0,r=0,c=0,i=6e3,h=0,g=0,x=!1,m=p=>{o=p,e=n=r=0};return{get scale(){return Po[d]},pause(){o=null},frame(p,M){if(o===null||M>250)return m(p),!1;if(e++,r+=M,M>Yo&&n++,p-o<Ko||e<12)return!1;let T=r/e,z=n/e,U=d;return m(p),z>.35?(c=0,x&&(i=Math.min(i*2,12e4),x=!1),d===0&&(g=T),d>=3&&T>g*.92?(d=0,h=p,i=12e4,g=0,this.capped=p+6e4):d<Po.length-1&&!(this.capped>p)&&d++,h=p+i):z<.04?(c++,x&&c>8&&(x=!1,i=6e3),d>0&&c>=3&&p>=h&&(d--,c=0,x=!0,h=p+3e3)):c=0,d!==U},capped:0}}var ve=(d,o,e)=>{let n=Math.min(1,Math.max(0,(e-d)/(o-d)));return n*n*(3-2*n)},Zo=10,Jo=6,So=5,qt=(d,o,e)=>d+(o-d)*e,Ft=(d,o,e)=>Math.min(e,Math.max(o,d)),Qo=(d,o,e)=>d+(((o-d)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)*e,Eo=new Set,xe=d=>{if(!Eo.has(d)){Eo.add(d);try{window.fieldNotes?.add(d)}catch{}}},Wo=4.2,Ho=1.7;async function dn(){let d=document.documentElement,o=document.getElementById("forest-canvas"),e=document.getElementById("forestLoading"),n=matchMedia("(max-width: 720px)").matches,r=matchMedia("(pointer: coarse)").matches,c=new de(o),i=n||r?35e5:9e6,h=Ao(),g=()=>{let f=Math.min(devicePixelRatio||1,2,Math.sqrt(i/(innerWidth*innerHeight)));return Math.max(f*h.scale,Math.min(f,.8))},x=new ue(55,.1,160),m=await To({quality:n||r?.7:1,onProgress:f=>{e&&e.style.setProperty("--p",f.toFixed(2))},note:xe}),p=[...document.querySelectorAll(".stop[data-stop]")],M=Object.fromEntries(Z.map(f=>[f.id,f])),T=[],z=()=>{T=p.map(f=>{let y=f.offsetTop,P=f.offsetHeight,_=M[f.dataset.stop],j=_&&innerWidth/innerHeight<.8&&_.lookPortrait!=null?{..._,look:_.lookPortrait}:_;return{el:f,h:P,s:y+P/2-innerHeight/2,stop:j}}).filter(f=>f.stop)},U=()=>{let f=innerWidth,y=innerHeight,P=g();h.pause(),c.setSize(f,y,P),x.setLens(f/y<.8?68:55,f/y),m.setSize(y,P,x.fov),z()};addEventListener("resize",U),U(),document.fonts?.ready.then(z),addEventListener("load",z);let N={z:Z[0].cam,look:0},V=(f,y)=>{if(f<=T[0].s)return y.z=T[0].stop.cam,y.look=T[0].stop.look,y;let P=T[T.length-1];if(f>=P.s)return y.z=P.stop.cam,y.look=P.stop.look,y;for(let _=0;_<T.length-1;_++){let j=T[_],et=T[_+1];if(f>=j.s&&f<=et.s){let K=ve(.18,.82,(f-j.s)/(et.s-j.s));return y.z=qt(j.stop.cam,et.stop.cam,K),y.look=qt(j.stop.look,et.stop.look,K),y}}return y},at=f=>{let y=T.find(K=>Math.abs(K.stop.cam-f)<2);if(y)return y.s;let P=0,_=1/0,j=T[T.length-1].s,et={z:0,look:0};for(let K=0;K<=j;K+=6){let pt=Math.abs(V(K,et).z-f);pt<_&&(_=pt,P=K)}return P},wt=f=>{T.length&&(V(f,N),T.forEach((y,P)=>{let _=f-y.s;y.d=_,y.so=1-ve(y.h*.14,y.h*.32,Math.abs(_)),P===0&&_<0&&(y.so=1),P===T.length-1&&_>0&&(y.so=1)}))},q=()=>{for(let f of T){let y=1-ve(1.5,7,Math.abs(E.z-f.stop.cam)),P=Math.min(f.so??0,y);Math.abs((f.o??-1)-P)>.003&&(f.o=P,f.el.style.setProperty("--o",P.toFixed(3)),f.el.style.setProperty("--dy",f.d<0?"22px":"-22px"),f.el.classList.toggle("is-near",P>.5))}},st={x:-999,y:-999,nx:0,ny:0},L={x:0,y:0};addEventListener("pointermove",f=>{st.x=f.clientX,st.y=f.clientY,st.nx=f.clientX/innerWidth*2-1,st.ny=f.clientY/innerHeight*2-1},{passive:!0});let $=null;document.addEventListener("click",f=>{v.on||f.target.closest("a, button, .stop-card, .forest-nav, .forest-hud, .field-notes")||it(m.pick(f.clientX,f.clientY))});let S=document.createElement("div");S.className="forest-fade",S.setAttribute("aria-hidden","true"),document.body.append(S);let rt=!1;function it(f){if(!(!f?.url||rt)){if(!f.kind){location.href=f.url;return}rt=!0,xe(f.kind),m.leave(f.kind),d.classList.add("forest-leaving","forest-leaving-"+f.kind),setTimeout(()=>{location.href=f.url},f.kind==="ufo"?1500:1200)}}addEventListener("pageshow",f=>{f.persisted&&rt&&location.reload()}),document.querySelectorAll("[data-board]").forEach(f=>{let y=()=>m.focus(f.dataset.board),P=()=>m.focus(null);f.addEventListener("pointerenter",y),f.addEventListener("pointerleave",P),f.addEventListener("focus",y),f.addEventListener("blur",P)});let v={on:!1,k:0,b:0,x:0,z:0,yaw:0,pitch:0,v:0,turn:0,dist:0},X=new Set,b={id:null,x0:0,y0:0,x:0,y:0,t0:0,moved:!1,mouse:!1,fwd:0,turn:0},G=document.getElementById("wanderToggle"),lt=document.getElementById("forestWhisper"),bt=0,dt=(f,y=6e3)=>{lt&&(lt.textContent=f,lt.classList.add("is-on"),clearTimeout(bt),bt=setTimeout(()=>lt.classList.remove("is-on"),y))},O={x:0,y:0,z:0,yaw:0,ly:0};function kt(f){if(!(f===v.on||rt)){if(v.on=f,f)v.x=O.x,v.z=O.z,v.yaw=O.yaw,v.pitch=O.ly-O.y,v.v=0,v.turn=0,d.classList.add("forest-wander"),xe("wander"),dt(r?G.dataset.hintTouch:G.dataset.hint);else{d.classList.remove("forest-wander");let y=at(Ft(v.z,Z[Z.length-1].cam,Z[0].cam));scrollTo({top:y,behavior:"instant"}),wt(y),E.z=Ft(v.z,Z[Z.length-1].cam,Z[0].cam),E.v=0,E.look=N.look,X.clear(),b.id=null,b.fwd=b.turn=0,lt?.classList.remove("is-on")}G&&(G.setAttribute("aria-pressed",String(f)),G.textContent=f?G.dataset.on:G.dataset.off)}}G?.addEventListener("click",()=>kt(!v.on)),G&&(G.disabled=!1);let Bt={ArrowUp:"f",KeyW:"f",ArrowDown:"b",KeyS:"b",ArrowLeft:"l",KeyA:"l",ArrowRight:"r",KeyD:"r",ShiftLeft:"run",ShiftRight:"run"};addEventListener("keydown",f=>{if(!v.on||f.metaKey||f.ctrlKey||f.altKey||f.target.closest?.("input, textarea, select"))return;if(f.key==="Escape"){kt(!1),G?.focus();return}let y=Bt[f.code];y&&(X.add(y),y!=="run"&&f.preventDefault())}),addEventListener("keyup",f=>{let y=Bt[f.code];y&&X.delete(y)}),addEventListener("blur",()=>X.clear()),o.addEventListener("pointerdown",f=>{if(!(!v.on||b.id!==null)){Object.assign(b,{id:f.pointerId,x0:f.clientX,y0:f.clientY,x:f.clientX,y:f.clientY,t0:performance.now(),moved:!1,mouse:f.pointerType==="mouse"});try{o.setPointerCapture(f.pointerId)}catch{}}}),o.addEventListener("pointermove",f=>{if(f.pointerId!==b.id)return;let y=f.clientX-b.x,P=f.clientY-b.y;if(b.x=f.clientX,b.y=f.clientY,Math.hypot(b.x-b.x0,b.y-b.y0)>8&&(b.moved=!0),b.mouse)v.yaw+=y*.0042,v.pitch=Ft(v.pitch-P*.006,-1.4,2.4);else if(b.moved){let _=b.x-b.x0,j=b.y-b.y0;b.fwd=Ft(-j/70,-1,1),b.turn=Ft(_/90,-1,1)}});let mt=f=>{f.pointerId===b.id&&(!b.moved&&performance.now()-b.t0<500&&f.type==="pointerup"&&it(m.pick(f.clientX,f.clientY)),b.id=null,b.fwd=b.turn=0)};o.addEventListener("pointerup",mt),o.addEventListener("pointercancel",mt);let E={z:Z[0].cam,v:0,look:0,dist:0},tt=new I,Rt=new I,Ct=performance.now(),oe=Ct,ne=0,zt=!0;wt(scrollY),E.z=N.z,E.look=N.look,m.igniteNear(E.z);function It(f){if(!zt)return;let y=f-Ct,P=Math.min(.05,y/1e3);Ct=f,h.frame(f,y)&&U();let _=(f-oe)/1e3;wt(scrollY);{let ht=N.z-E.z,vt=Math.abs(ht),_t=Zo+Math.max(0,vt-32)*.5,ut=Math.sign(ht)*Math.min(_t,Math.sqrt(2*So*vt),vt*6)-E.v,J=(Math.sign(ut)===Math.sign(E.v)||E.v===0?Jo:So*1.6)*P;E.v+=Math.max(-J,Math.min(J,ut)),vt<.005&&Math.abs(E.v)<.05&&(E.v=0,E.z=N.z);let At=E.v*P;E.z+=At,E.dist+=Math.abs(At)}E.look+=(N.look-E.look)*Math.min(1,P*1.6),q(),L.x+=(st.nx-L.x)*Math.min(1,P*2),L.y+=(st.ny-L.y)*Math.min(1,P*2);let j=Math.sin(E.dist*1.9)*.035,et=Math.sin(_*.35)*.04;tt.set(ee(E.z)+E.look*.18,1.62+j+et,E.z);let K=E.z-9,pt=v.on?0:1;if(Rt.set(ee(K)+E.look+L.x*(r?0:1.6)*pt+Math.sin(_*.21)*.25,1.75-L.y*(r?0:.7)*pt+et*.5,K),Object.assign(O,{x:tt.x,y:tt.y,z:tt.z,yaw:Math.atan2(Rt.x-tt.x,tt.z-Rt.z),ly:Rt.y}),v.on){let ht=(X.has("f")?1:0)-(X.has("b")?1:0)+b.fwd,vt=(X.has("r")?1:0)-(X.has("l")?1:0)+b.turn,_t=Ft(ht,-1,1)*Wo*(X.has("run")?1.8:1);v.v+=(_t-v.v)*Math.min(1,P*(_t?3:5)),v.turn+=(Ft(vt,-1,1)*Ho-v.turn)*Math.min(1,P*6),v.yaw+=v.turn*P,(!b.mouse||b.id===null)&&(v.pitch+=(.13-v.pitch)*Math.min(1,P*.6));let ft=v.v*P,[ut,J]=m.collide(v.x+Math.sin(v.yaw)*ft,v.z-Math.cos(v.yaw)*ft);v.dist+=Math.hypot(ut-v.x,J-v.z),v.x=ut,v.z=J;let At=m.near(v.x,v.z);At&&it(At)}v.k=Ft(v.k+(v.on?P/.7:-P/1.4),0,1),v.b=ve(0,1,v.k),m.setWander(v.b);let ae=1.62+Math.sin(v.dist*1.9)*.035+et,gt=v.b,$t=qt(O.x,v.x,gt),we=qt(O.y,ae,gt),Tt=qt(O.z,v.z,gt),ot=Qo(O.yaw,v.yaw,gt),Pt=qt(O.ly,ae+v.pitch,gt);x.position.set($t,we,Tt),x.lookAt($t+Math.sin(ot)*9,Pt,Tt-Math.cos(ot)*9),(gt>.5?v.z:E.z)<-137&&xe("campfire");let se=m.update(_,P,x,r||b.id!==null?null:st);if(se.hovered!==$&&($=se.hovered,document.body.classList.toggle("sign-hover",!!$?.url)),c.render(m.scene,x),++ne===2&&(d.classList.add("forest-ready"),location.hash==="#wander")){kt(!0);let ht=m.ufoSpot;v.yaw=Math.atan2(ht.x-v.x,-(ht.z-v.z)),v.pitch=.6}requestAnimationFrame(It)}await c.compile(m.scene);let ye=0;for(let f of m.textures)c.upload(f),++ye%2===0&&await new Promise(y=>setTimeout(y,0));requestAnimationFrame(It),/[?&]debug\b/.test(location.search)&&(window.__forest={world:m,renderer:c,camera:x,resolution:h}),document.getElementById("skipWalk")?.addEventListener("click",()=>{kt(!1),zt=!1;try{localStorage.setItem("forest-skip","1")}catch{}d.classList.remove("forest-on","forest-ready"),d.classList.add("forest-off","forest-skipped"),c.dispose()}),document.addEventListener("visibilitychange",()=>{!document.hidden&&zt&&(Ct=performance.now(),h.pause())}),o.addEventListener("webglcontextlost",f=>{zt&&(zt=!1,f.preventDefault())}),o.addEventListener("webglcontextrestored",()=>location.reload())}export{dn as start};
