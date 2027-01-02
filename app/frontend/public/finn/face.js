/* Draws Finn: his picture, warped a little every frame (see motion.js for why).
 * All numbers are pixels in finn.png, 1122 x 1402. */
(() => {
  'use strict';
  const W = 1122, H = 1402, N = 33;
  const canvas = document.getElementById('c'), msg = document.getElementById('msg');
  const tell = (ready) => { if (parent !== window) parent.postMessage({ ready }, '*'); };
  const fail = (text) => { msg.textContent = text; msg.hidden = false; tell(true); };
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return fail('Kailangan ng WebGL2 para makita si Finn. Puwede pa rin siyang kausapin.');

  /** N evenly spaced samples of a hand-read curve. */
  const curve = (pts) => Array.from({ length: N }, (_, i) => {
    const x = pts[0][0] + (pts[pts.length - 1][0] - pts[0][0]) * i / (N - 1);
    let k = 0; while (k < pts.length - 2 && x > pts[k + 1][0]) k++;
    const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
    const h = p2[0] - p1[0], s = (x - p1[0]) / h;
    const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h;
    return (2 * s ** 3 - 3 * s * s + 1) * p1[1] + (s ** 3 - 2 * s * s + s) * m1 + (3 * s * s - 2 * s ** 3) * p2[1] + (s ** 3 - s * s) * m2;
  });
  // lips: distance below the line between the mouth's corners, along that line (0..1)
  const lipU = curve([[0, 0], [.13, -.7], [.26, -2], [.42, 1], [.58, 3], [.74, 1.5], [.9, .3], [1, 0]]);
  const lipL = curve([[0, 0], [.05, 16], [.11, 29], [.19, 38], [.29, 45], [.42, 47], [.55, 43], [.68, 36], [.8, 26], [.9, 14], [1, 0]]);
  // eyelid edges, left to right
  const eyeA = [443, 533], eyeB = [636, 744];
  const aU = curve([[443, 478], [457, 466], [476, 458.5], [493, 457.5], [508, 463], [520, 476], [533, 494]]);
  const aL = curve([[443, 479], [457, 487], [470, 492], [490, 495], [510, 494.5], [526, 496], [533, 495]]);
  const bU = curve([[636, 511], [647, 499], [660, 488], [680, 483], [700, 486], [720, 497], [733, 508], [744, 519]]);
  const bL = curve([[636, 512], [653, 517], [673, 521], [697, 523.5], [717, 522], [733, 522], [744, 520]]);

  const VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `#version 300 es
precision highp float;
uniform sampler2D pic; uniform vec2 res; uniform float time;
uniform vec4 view;                       // scale, left, top, lean
uniform vec2 mouth, gaze; uniform vec3 head; uniform vec2 ears;
uniform float blink, brow, breath, glow;
uniform float lipU[${N}], lipL[${N}], aU[${N}], aL[${N}], bU[${N}], bL[${N}];
out vec4 o;
const vec2 SIZE=vec2(${W}.,${H}.);
#define AT(arr,t,r){float f_=clamp(t,0.,1.)*${N - 1}.;int i_=int(min(f_,${N - 2}.));r=mix(arr[i_],arr[i_+1],f_-float(i_));}
float bell(vec2 d,vec2 s){d/=s;return exp(-dot(d,d));}
// the sharpness is fixed by the size on screen: where lips part, neighbours come from far apart
vec3 tex(vec2 p){return textureLod(pic,p/SIZE,max(0.,-log2(view.x))).rgb;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}

// an eye: the iris slides under the lids; lid = how much of this spot the lowered lid covers
vec2 eye(vec2 q,vec2 span,float u,float l,out vec3 lid){
  lid=vec3(0.); float x=(q.x-span.x)/(span.y-span.x);
  float in_=smoothstep(0.,.08,x)*smoothstep(1.,.92,x);
  if(in_<=0.||q.y>l+10.||q.y<u-16.) return q;
  float shut=smoothstep(0.,.3,blink), edge=mix(u,l+1.5,blink);
  lid=vec3(shut*in_*smoothstep(u-13.,u-3.,q.y)*smoothstep(edge+1.,edge-1.,q.y),   // skin
           shut*in_*exp(-pow((q.y-edge)/1.7,2.)),                                // lashes along its rim
           clamp((edge-q.y)/max(6.,edge-u+8.),0.,1.));                           // 0 at the rim .. 1 at the fold
  if(q.y>u&&q.y<l){ float g=smoothstep(0.,9.,min(q.y-u,l-q.y)+2.)*smoothstep(0.,.25,x)*smoothstep(1.,.75,x); return q-gaze*g; }
  return q;
}
// a closed lid is the same skin as just under the eye, rounder in the light, darker toward the fold
vec3 lower(vec3 c,vec3 lid,vec2 q,float l){
  if(lid.x+lid.y<=0.) return c;
  vec3 skin=textureLod(pic,vec2(q.x,l+15.+lid.z*9.)/SIZE,1.).rgb*(1.-.45*lid.z*lid.z);
  c=mix(c,skin,lid.x); return mix(c,vec3(.17,.09,.07),lid.y*.62);
}

// from a place on the drawn face to the place in the picture it came from
vec2 unmove(vec2 p){
  // shoulders rise and fall; the head rides on them
  p.y+=breath*4.5*smoothstep(1402.,900.,p.y)*smoothstep(60.,200.,p.x)*smoothstep(1100.,980.,p.x);
  float earL=smoothstep(405.,375.,p.x+(p.y-600.)*-.05)*smoothstep(190.,225.,p.x)*smoothstep(470.,560.,p.y)*smoothstep(960.,900.,p.y);
  float earR=smoothstep(870.,900.,p.x)*smoothstep(1060.,1015.,p.x)*smoothstep(560.,640.,p.y)*smoothstep(1080.,1020.,p.y);
  float skull=smoothstep(1.12,.8,length((p-vec2(640.,470.))/vec2(470.,500.)))*smoothstep(985.,800.,p.y);
  float w=max(skull,max(earL,earR)*.96);
  // the face is nearer than the hair and ears, the nose nearest: turning shifts them by different amounts
  vec2 f=(p-vec2(590.,580.))/vec2(290.,370.);
  float z=.45+.55*sqrt(max(0.,1.-dot(f,f)))+.28*bell(p-vec2(538.,615.),vec2(55.,70.));
  vec2 piv=vec2(620.,900.), d=p-piv;
  float a=-head.z*w; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  vec2 q=piv+d-head.xy*z*w;
  // ears swing from where they hang
  q.x-=ears.x*earL*pow(clamp((q.y-520.)/380.,0.,1.),1.4);
  q.x-=ears.y*earR*pow(clamp((q.y-600.)/420.,0.,1.),1.4);
  // eyebrows
  q.y+=brow*9.*(bell(q-vec2(470.,415.),vec2(70.,26.))+bell(q-vec2(705.,435.),vec2(90.,28.)));
  return q;
}

vec3 face(vec2 q){
  vec3 lid=vec3(0.); float u,l; vec2 at=q;
  if(q.x<585.){AT(aU,(q.x-${eyeA[0]}.)/${eyeA[1] - eyeA[0]}.,u) AT(aL,(q.x-${eyeA[0]}.)/${eyeA[1] - eyeA[0]}.,l) q=eye(q,vec2(${eyeA}),u,l,lid);}
  else {AT(bU,(q.x-${eyeB[0]}.)/${eyeB[1] - eyeB[0]}.,u) AT(bL,(q.x-${eyeB[0]}.)/${eyeB[1] - eyeB[0]}.,l) q=eye(q,vec2(${eyeB}),u,l,lid);}

  // the mouth, measured along and below the line between its corners
  const vec2 c0=vec2(460.,679.), e=vec2(.99279,.1199), n=vec2(-.1199,.99279); const float len=209.;
  vec2 d=q-c0; float v=dot(d,n), t=dot(d,e)/len;
  float near=exp(-pow((v-20.)/75.,2.))*exp(-pow((t-.47)/.85,2.));
  t=.47+(t-.47)*(1.-mouth.y*.17*near+(1.-min(mouth.x,1.))*.07*near);
  float U,L; AT(lipU,t,U) AT(lipL,t,L)
  float A=max(0.,L-U), op=mouth.x, shut=1.-min(op,1.);
  float U2=U+.24*A*shut, L2=U2+A*op, move=L2-L;
  float chin=(.24*shut+op-1.)*44.*.5*exp(-pow((t-.42)/.62,2.));
  float down=mix(move,chin,smoothstep(L2+14.,L2+120.,v))*(1.-smoothstep(165.,300.,v));
  float up=(U2-U)*smoothstep(-58.,U2-2.,v);
  float vin=step(0.,t)*step(t,1.);
  float s=v<(U2+L2)*.5? v-up : v-down;
  vec3 skin=tex(c0+e*t*len+n*s);
  // teeth belong to the skull: they stay put while the lips uncover them
  float a=smoothstep(U2-.8,U2+.8,v)*smoothstep(L2+.8,L2-.8,v)*vin*smoothstep(.02,.16,op);
  if(a>0.){
    vec3 in_=tex(c0+e*t*len+n*clamp(v,U+1.,L-1.));
    float deep=smoothstep(L-7.,L+1.,v);
    vec3 tongue=mix(vec3(.10,.035,.04),vec3(.42,.17,.17),smoothstep(L2-16.,L2+4.,v)*smoothstep(.1,.5,t)*smoothstep(.95,.6,t));
    in_=mix(in_,tongue,deep);
    in_*=mix(.55,1.,smoothstep(0.,9.,v-U2));          // shade under the upper lip
    skin=mix(skin,in_,a);
  }
  skin*=1.-.5*vin*exp(-pow((v-U2)/2.1,2.))*smoothstep(.3,0.,op)*smoothstep(0.,.08,t)*smoothstep(1.,.92,t);
  return lower(skin,lid,at,l);
}

void main(){
  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
  vec2 p=(px-view.yz)/view.x;
  vec2 ctr=vec2(600.,620.); p=ctr+(p-ctr)/(1.+.035*view.w);
  // the room: the picture's own colours, far out of focus, carried past its edges
  vec2 m=p/SIZE; vec2 far=abs(mod(m+1.,2.)-1.);
  vec3 room=textureLod(pic,mix(far,vec2(.5,.25),.25),6.).rgb*vec3(.34,.38,.62)+vec3(.006,.009,.022);
  room*=1.-.55*smoothstep(.0,1.3,abs(m.x-.5));
  float inside=smoothstep(0.,150.,p.x)*smoothstep(1122.,972.,p.x)*smoothstep(-2.,70.,p.y)*smoothstep(1402.,1240.,p.y);
  vec3 c=room;
  if(inside>0.) c=mix(room,face(unmove(p)),inside);
  // moonlight that warms to violet with his voice
  float halo=exp(-pow(length((p-vec2(620.,520.))/vec2(760.,720.)),4.));
  c+=vec3(.20,.13,.42)*glow*(1.-inside*.86)*halo*.55;
  for(int i=0;i<14;i++){ float k=float(i);               // dust in the light
    vec2 b=vec2(hash(vec2(k,1.)),fract(hash(vec2(k,2.))-time*.006*(1.+hash(vec2(k,3.)))))*res;
    b.x+=sin(time*.2+k)*28.; float r=(1.+2.*hash(vec2(k,4.)))*res.y/900.;
    c+=vec3(.55,.55,.9)*.22*smoothstep(r,0.,length(px-b))*(.5+.5*sin(time*.7+k*2.)); }
  vec2 vg=px/res-.5; c*=1.-.55*dot(vg,vg);
  o=vec4(c+(hash(px)-.5)/255.,1.);
}`;
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  let uni;
  function setup(img) {
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    uni = (name) => gl.getUniformLocation(prog, name);
    for (const [k, v] of Object.entries({ lipU, lipL, aU, aL, bU, bL })) gl.uniform1fv(uni(k), v);
    const names = ['res', 'time', 'view', 'mouth', 'gaze', 'head', 'ears', 'blink', 'brow', 'breath', 'glow'];
    const loc = Object.fromEntries(names.map((k) => [k, uni(k)]));
    uni = (k) => loc[k];
  }
  function draw(p, time) {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const s = Math.min(w / 830, h / 1180); // ears and all, on a phone or a wide screen
    gl.uniform2f(uni('res'), w, h); gl.uniform1f(uni('time'), time);
    gl.uniform4f(uni('view'), s, w / 2 - 620 * s, h * .46 - 575 * s, p.lean);
    gl.uniform2f(uni('mouth'), p.open, p.wide); gl.uniform2f(uni('gaze'), p.gazeX, p.gazeY);
    gl.uniform3f(uni('head'), p.yaw, p.pitch, p.roll); gl.uniform2f(uni('ears'), p.earL, p.earR);
    for (const k of ['blink', 'brow', 'breath', 'glow']) gl.uniform1f(uni(k), p[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const motion = FinnMotion.create();
  const allowed = [location.origin, location.origin.replace('127.0.0.1', 'localhost'), location.origin.replace('localhost', '127.0.0.1')];
  addEventListener('message', (e) => {
    if (!allowed.includes(e.origin) || !e.data) return;
    if (typeof e.data.state === 'string') motion.setState(e.data.state);
    if (typeof e.data.level === 'number' && Array.isArray(e.data.bands)) motion.setVoice(e.data.level, e.data.bands);
  });
  canvas.addEventListener('webglcontextlost', () => { tell(false); location.reload(); });

  const img = new Image();
  img.onerror = () => fail('Wala pa ang larawan ni Finn. Ilagay ang finn.png sa app\\frontend\\public\\finn, tapos i-refresh ito.');
  img.onload = () => {
    try { setup(img); } catch (err) { console.error(err); return fail('Hindi maipakita si Finn sa graphics ng computer na ito.'); }
    const demo = new URLSearchParams(location.search).get('state'); // ?state=speaking to look at one state
    if (demo) motion.setState(demo);
    window.finnDraw = (pose) => { hold = true; draw({ ...motion.pose, ...pose }, 1); };
    let last = 0, hold = false;
    const frame = (now) => {
      requestAnimationFrame(frame);
      if (hold || now - last < 15) return;
      const dt = last ? (now - last) / 1000 : 0.016; last = now;
      draw(motion.step(dt), now / 1000);
    };
    requestAnimationFrame(frame);
    canvas.classList.add('on'); tell(true);
  };
  img.src = 'finn.png';
})();
