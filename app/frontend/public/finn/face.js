/* Draws Finn: his picture, warped a little every frame (see motion.js for why).
 * All numbers are pixels in finn.png, 1063 x 1480. */
(() => {
  'use strict';
  const W = 1063, H = 1480, N = 33;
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
  const lipU = curve([[0, 0], [.097, 1.5], [.19, 2.2], [.281, 3.1], [.373, 5.7], [.465, 8.3], [.502, 8.7], [.558, 7.2], [.65, 3.1], [.742, 1], [.834, .5], [1, 0]]);
  const lipL = curve([[0, 0], [.051, 11.8], [.097, 19.8], [.152, 27.9], [.207, 33], [.281, 39.6], [.355, 45.4], [.447, 49.5], [.521, 49.7], [.613, 46], [.705, 40], [.797, 33], [.871, 23.6], [.945, 11.8], [1, 0]]);
  // eyelid edges, left to right
  const eyeA = [392, 484], eyeB = [595, 695];
  const aU = curve([[392, 505], [402, 495], [412, 488.3], [427, 483.5], [443, 485], [457, 493.3], [470, 504], [484, 511]]);
  const aL = curve([[392, 505.5], [402, 510.7], [413, 514.3], [430, 516], [447, 514], [463, 513.3], [477, 515.3], [484, 512]]);
  const bU = curve([[595, 518.3], [607, 510.7], [620, 500], [630, 495], [643, 493.3], [658, 496], [673, 503.3], [685, 512.7], [695, 521]]);
  const bL = curve([[595, 518.7], [603, 521.7], [613, 520.3], [627, 523.3], [645, 525.7], [663, 523.3], [680, 521], [695, 521.5]]);

  const VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `#version 300 es
precision highp float;
uniform sampler2D pic; uniform vec2 res; uniform float time;
uniform vec4 view;                       // scale, left, top, lean
uniform vec2 mouth, gaze; uniform vec3 head; uniform vec2 ears;
uniform vec2 lids; uniform vec4 brows;   // brows: inner left, inner right, outer left, outer right, in pixels up
uniform float smile, widen, blush, furrow, breath, glow, cheek, rise;
uniform float lipU[${N}], lipL[${N}], aU[${N}], aL[${N}], bU[${N}], bL[${N}];
out vec4 o;
const vec2 SIZE=vec2(${W}.,${H}.);
#define AT(arr,t,r){float f_=clamp(t,0.,1.)*${N - 1}.;int i_=int(min(f_,${N - 2}.));r=mix(arr[i_],arr[i_+1],f_-float(i_));}
float bell(vec2 d,vec2 s){d/=s;return exp(-dot(d,d));}
// the sharpness is fixed by the size on screen: where lips part, neighbours come from far apart
vec3 tex(vec2 p){return textureLod(pic,p/SIZE,max(0.,-log2(view.x))).rgb;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}

// an eye: the iris slides under the lids; lid = how much of this spot the lowered lid covers
vec2 eye(vec2 q,vec2 span,float u,float l,float blink,out vec3 lid){
  lid=vec3(0.); float x=(q.x-span.x)/(span.y-span.x);
  float in_=smoothstep(0.,.08,x)*smoothstep(1.,.92,x);
  if(in_<=0.||q.y>l+10.||q.y<u-16.) return q;
  float shut=smoothstep(0.,.3,blink), edge=mix(u,l+1.5,blink);
  lid=vec3(shut*in_*smoothstep(u-13.,u-3.,q.y)*smoothstep(edge+1.,edge-1.,q.y),   // skin
           shut*in_*exp(-pow((q.y-edge)/2.1,2.)),                                // lashes along its rim
           clamp((edge-q.y)/max(6.,edge-u+8.),0.,1.));                           // 0 at the rim .. 1 at the fold
  if(q.y>u&&q.y<l){ float g=smoothstep(0.,9.,min(q.y-u,l-q.y)+2.)*smoothstep(0.,.25,x)*smoothstep(1.,.75,x); return q-gaze*g; }
  return q;
}
// a closed lid is his own skin, rounder in the light, darker toward the fold
vec3 lower(vec3 c,vec3 lid,vec2 q,float u,float l){
  if(lid.x+lid.y<=0.) return c;
  vec2 from=vec2(q.x,l+34.+lid.z*22.);                     // pores from under the eye, tone from above it
  vec3 tone=mix(textureLod(pic,vec2(q.x,u-15.)/SIZE,3.).rgb,textureLod(pic,vec2(q.x,l+16.)/SIZE,3.).rgb,.35);
  vec3 skin=tex(from)/max(textureLod(pic,from/SIZE,3.).rgb,.02)*tone*(1.06+.10*sin(3.14*min(1.,lid.z*1.2))-.16*lid.z*lid.z);
  c=mix(c,skin,lid.x); return mix(c,vec3(.15,.08,.06),lid.y*.72);
}

// from a place on the drawn face to the place in the picture it came from
vec2 unmove(vec2 p){
  // shoulders rise and fall; the head rides on them
  p.y+=breath*4.5*smoothstep(1480.,950.,p.y);
  float low=max(0.,p.y-800.), hang=smoothstep(480.,570.,p.y)*smoothstep(1115.,1075.,p.y);
  float earL=smoothstep(305.,275.,p.x+low*.45)*hang, earR=smoothstep(770.,800.,p.x-low*.5)*hang;
  float skull=smoothstep(1.14,.84,length((p-vec2(537.,430.))/vec2(470.,540.)))*smoothstep(1060.,880.,p.y);
  float w=max(skull,max(earL,earR)*.96);
  // the face is nearer than the hair and ears, the nose nearest: turning shifts them by different amounts
  vec2 f=(p-vec2(539.,600.))/vec2(250.,330.);
  float z=.45+.55*sqrt(max(0.,1.-dot(f,f)))+.28*bell(p-vec2(533.,615.),vec2(52.,70.));
  vec2 piv=vec2(537.,920.), d=p-piv;
  float a=-head.z*w; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  vec2 q=piv+d-head.xy*z*w-vec2(0.,rise*w);   // rise: the whole head lifts or bows
  // ears swing from where they hang
  q.x-=ears.x*earL*pow(clamp((q.y-520.)/420.,0.,1.),1.4);
  q.x-=ears.y*earR*pow(clamp((q.y-520.)/420.,0.,1.),1.4);
  // eyebrows, each end by itself; a frown also draws them together
  float iL=bell(q-vec2(470.,452.),vec2(48.,30.)), iR=bell(q-vec2(606.,455.),vec2(48.,30.));
  q.y+=dot(brows,vec4(iL,iR,bell(q-vec2(385.,446.),vec2(55.,28.)),bell(q-vec2(695.,455.),vec2(58.,28.))));
  q.x+=furrow*6.*(iR-iL);
  // cheeks rise with a smile and lift the lower lids a touch
  q.y+=cheek*7.*(bell(q-vec2(404.,588.),vec2(64.,52.))+bell(q-vec2(676.,594.),vec2(64.,52.)));
  // wide eyes
  vec2 eA=q-vec2(438.,500.), eB=q-vec2(646.,509.);
  q-=widen*(eA*vec2(.10,.26)*bell(eA,vec2(62.,34.))+eB*vec2(.10,.26)*bell(eB,vec2(64.,34.)));
  return q;
}

vec3 face(vec2 q){
  vec3 lid=vec3(0.); float u,l; vec2 at=q;
  if(q.x<540.){AT(aU,(q.x-${eyeA[0]}.)/${eyeA[1] - eyeA[0]}.,u) AT(aL,(q.x-${eyeA[0]}.)/${eyeA[1] - eyeA[0]}.,l) q=eye(q,vec2(${eyeA}),u,l,lids.x,lid);}
  else {AT(bU,(q.x-${eyeB[0]}.)/${eyeB[1] - eyeB[0]}.,u) AT(bL,(q.x-${eyeB[0]}.)/${eyeB[1] - eyeB[0]}.,l) q=eye(q,vec2(${eyeB}),u,l,lids.y,lid);}

  // the mouth, measured along and below the line between its corners
  const vec2 c0=vec2(420.6,704.2), e=vec2(.99967,.0256), n=vec2(-.0256,.99967); const float len=226.2;
  vec2 d=q-c0; float raw=dot(d,n), v=raw, t0=dot(d,e)/len, t=t0;
  float near=exp(-pow((v-20.)/85.,2.))*exp(-pow(abs(t-.5)/.62,4.));
  // he is smiling in the picture: without the smile the mouth is narrower and its corners sit lower
  float calm=1.-smile, m2=min(1.,pow(abs(t-.5)*2.,2.));
  t=.5+(t-.5)*(1.+(.34*calm-.24*mouth.y)*near*(v<0.?exp(-pow(v/42.,2.)):1.));   // but never his nose or jaw
  v-=calm*52.*m2*near*exp(-pow((t-.5)/.62,4.));
  float U,L; AT(lipU,t,U) AT(lipL,t,L)
  float A=max(0.,L-U), op=mouth.x, shut=1.-min(op,1.);
  float U2=U+.24*A*shut, L2=U2+A*op, move=L2-L;
  float chin=(.24*shut+op-1.)*44.*.5*exp(-pow((t-.5)/.62,2.));
  float down=mix(move,chin,smoothstep(L2+14.,L2+120.,v))*(1.-smoothstep(165.,300.,v));
  float up=(U2-U)*smoothstep(-58.,U2-2.,v);
  float vin=step(0.,t)*step(t,1.);
  float s=v<(U2+L2)*.5? v-up : v-down;
  vec3 skin=tex(c0+e*t*len+n*s);
  // the smile's folds beside the mouth fade with it
  vec2 g=c0+e*t*len+n*s; float side=sign(g.x-534.); vec2 fc=vec2(534.+side*(139.+.0009*pow(g.y-668.,2.)*-1.),0.);
  float fold=exp(-pow((g.x-fc.x)/13.,2.))*smoothstep(632.,656.,g.y)*smoothstep(745.,705.,g.y)*clamp(calm,0.,1.);
  if(fold>.01){ vec2 a_=g+vec2(side*30.,0.), b_=g-vec2(side*30.,0.);
    vec3 tone=.5*(textureLod(pic,a_/SIZE,4.).rgb+textureLod(pic,b_/SIZE,4.).rgb);
    skin=mix(skin,tex(a_)*tone/max(textureLod(pic,a_/SIZE,4.).rgb,.02),fold*.8); }
  // blushing; a frown's soft shade
  skin*=mix(vec3(1.),vec3(1.10,.74,.74),blush*.42*(bell(at-vec2(402.,612.),vec2(62.,42.))+bell(at-vec2(682.,620.),vec2(62.,42.))+.35*bell(at-vec2(534.,612.),vec2(60.,26.))));
  skin*=1.-furrow*.16*bell(at-vec2(537.,452.),vec2(30.,34.));
  // teeth belong to the skull: they stay put while the lips uncover them
  float a=smoothstep(U2-.8,U2+.8,v)*smoothstep(L2+.8,L2-.8,v)*vin*smoothstep(.02,.16,op);
  if(a>0.){
    float U0,L0,y=mix(raw,v,.8)+clamp(calm,0.,1.)*17.*min(op*1.5,1.);   // in plain talk the lip covers half his teeth
    AT(lipU,t0,U0) AT(lipL,t0,L0)
    vec3 in_=tex(c0+e*t0*len+n*clamp(y,U0+1.,max(U0+1.,L0-1.)));
    float deep=smoothstep(L0-4.,L0+2.,y)*smoothstep(.3,.6,op)*max(step(1.,op+.02),clamp(calm*2.,0.,1.));
    in_=mix(in_,mix(vec3(.10,.035,.04),vec3(.42,.17,.17),smoothstep(L2-16.,L2+4.,v)*smoothstep(.1,.5,t)*smoothstep(.95,.6,t)),deep);
    in_*=mix(mix(.55,1.,smoothstep(0.,9.,v-U2)),1.,min(op,1.));   // shade under the upper lip as it closes
    skin=mix(skin,in_,a);
  }
  skin*=1.-.5*vin*exp(-pow((v-U2)/2.1,2.))*smoothstep(.3,0.,op)*smoothstep(0.,.08,t)*smoothstep(1.,.92,t);
  return lower(skin,lid,at,u,l);
}

void main(){
  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
  vec2 p=(px-view.yz)/view.x;
  vec2 ctr=vec2(537.,620.); p=ctr+(p-ctr)/(1.+.035*view.w);
  // the room: the picture's own colours, far out of focus, carried past its edges
  vec2 m=p/SIZE; vec2 far=abs(mod(m+1.,2.)-1.);
  vec3 room=textureLod(pic,mix(far,vec2(.5,.25),.25),6.).rgb*vec3(.34,.38,.62)+vec3(.006,.009,.022);
  room*=1.-.55*smoothstep(.0,1.3,abs(m.x-.5));
  float edge=mix(30.,170.,smoothstep(1060.,1230.,p.y));   // ears reach the edge of the picture, shoulders run past it
  float inside=smoothstep(0.,edge,p.x)*smoothstep(${W}.,${W}.-edge,p.x)*smoothstep(-2.,34.,p.y)*smoothstep(${H}.,1300.,p.y);
  vec2 vg=px/res-.5; room*=1.-.55*dot(vg,vg);
  vec3 c=room;
  if(inside>0.){
    // only he comes forward: the dark wall behind him melts into the room well before the picture ends
    vec2 q=unmove(p); float wall=smoothstep(20.,300.,p.x)*smoothstep(${W}.-20.,${W}.-300.,p.x)*smoothstep(0.,160.,p.y);
    float him=max(smoothstep(.17,.36,dot(textureLod(pic,q/SIZE,2.).rgb,vec3(.4,.4,.2))),smoothstep(1.05,.9,length((p-vec2(537.,430.))/vec2(405.,440.))));
    inside*=max(wall,him);
    c=mix(room,face(q),inside);
  }
  // moonlight that warms to violet with his voice
  float halo=exp(-pow(length((p-vec2(537.,520.))/vec2(760.,720.)),4.));
  c+=vec3(.20,.13,.42)*glow*(1.-inside*.86)*halo*.55;
  for(int i=0;i<14;i++){ float k=float(i);               // dust in the light
    vec2 b=vec2(hash(vec2(k,1.)),fract(hash(vec2(k,2.))-time*.006*(1.+hash(vec2(k,3.)))))*res;
    b.x+=sin(time*.2+k)*28.; float r=(1.+2.*hash(vec2(k,4.)))*res.y/900.;
    c+=vec3(.55,.55,.9)*.22*smoothstep(r,0.,length(px-b))*(.5+.5*sin(time*.7+k*2.)); }
  o=vec4(c+(hash(px)-.5)/255.,1.);
}`;
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  let uni;
  const texture = (unit, image) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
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
    texture(0, img);
    uni = (name) => gl.getUniformLocation(prog, name);
    for (const [k, v] of Object.entries({ lipU, lipL, aU, aL, bU, bL })) gl.uniform1fv(uni(k), v);
    const names = ['res', 'time', 'view', 'mouth', 'gaze', 'head', 'ears', 'lids', 'brows', 'smile', 'widen', 'blush', 'furrow', 'breath', 'glow', 'cheek', 'rise'];
    const loc = Object.fromEntries(names.map((k) => [k, uni(k)]));
    uni = (k) => loc[k];
  }
  function draw(p, time) {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const s = Math.min(w / 1040, h / 1200); // ears and all, on a phone or a wide screen
    gl.uniform2f(uni('res'), w, h); gl.uniform1f(uni('time'), time);
    gl.uniform4f(uni('view'), s, w / 2 - 532 * s, h * .46 - 556 * s, p.lean);
    gl.uniform2f(uni('mouth'), p.open, p.wide); gl.uniform2f(uni('gaze'), p.gazeX, p.gazeY);
    gl.uniform3f(uni('head'), p.yaw, p.pitch, p.roll); gl.uniform2f(uni('ears'), p.earL, p.earR);
    gl.uniform2f(uni('lids'), Math.max(p.blink, p.lidL), Math.max(p.blink, p.lidR));
    gl.uniform4f(uni('brows'), p.brow * 8 + p.inL, p.brow * 8 + p.inR, p.brow * 8 + p.outL, p.brow * 8 + p.outR);
    for (const k of ['smile', 'widen', 'blush', 'furrow', 'breath', 'glow', 'cheek', 'rise']) gl.uniform1f(uni(k), p[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const motion = FinnMotion.create();
  const allowed = [location.origin, location.origin.replace('127.0.0.1', 'localhost'), location.origin.replace('localhost', '127.0.0.1')];
  addEventListener('message', (e) => {
    if (!allowed.includes(e.origin) || !e.data) return;
    if (typeof e.data.state === 'string') motion.setState(e.data.state);
    if (typeof e.data.mood === 'string') motion.setMood(e.data.mood);
    if (typeof e.data.level === 'number' && Array.isArray(e.data.bands)) motion.setVoice(e.data.level, e.data.bands);
  });
  canvas.addEventListener('webglcontextlost', () => { tell(false); location.reload(); });

  const img = new Image();
  img.onerror = () => fail('Wala pa ang larawan ni Finn. Ilagay ang finn.png sa app\\frontend\\public\\finn, tapos i-refresh ito.');
  img.onload = () => {
    if (img.naturalWidth !== W || img.naturalHeight !== H) return fail('Ibang larawan ang finn.png na nakalagay. Palitan ng bagong finn.png na nakaharap si Finn, tapos i-refresh ito.');
    try { setup(img); } catch (err) { console.error(err); return fail('Hindi maipakita si Finn sa graphics ng computer na ito.'); }
    const ask = new URLSearchParams(location.search); // ?state=speaking&mood=shy to look at one
    if (ask.get('state')) motion.setState(ask.get('state'));
    if (ask.get('mood')) motion.setMood(ask.get('mood'));
    window.finnDraw = (pose) => { hold = true; draw({ ...motion.pose, ...pose }, 1); };
    let last = 0, hold = false;
    const frame = (now) => {
      requestAnimationFrame(frame);
      if (hold || now - last < 12) return;
      const dt = last ? (now - last) / 1000 : 0.016; last = now;
      draw(motion.step(dt), now / 1000);
    };
    requestAnimationFrame(frame);
    canvas.classList.add('on'); tell(true);
  };
  img.src = 'finn.png';
})();
