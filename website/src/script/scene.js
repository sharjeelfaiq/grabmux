/**
 * The 3D scene of the start page (GM-266): one link becomes picture and sound, and both become one
 * file. It is plain WebGL 1 without a library, so it stays small. makeScene() draws one moment of the
 * story, and story.ts says which. scene.d.ts describes both.
 */

/* ---- Small helpers ---- */
const { sin, cos, PI, max, min, hypot, abs, tan } = Math
const mix = (a, b, t) => a + (b - a) * t
const ease = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a) => {
  const l = hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const times = (a, b) => {
  // 4 by 4, column by column
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return o
}
const viewOf = (r, u, f, eye) =>
  new Float32Array([
    r[0],
    u[0],
    -f[0],
    0,
    r[1],
    u[1],
    -f[1],
    0,
    r[2],
    u[2],
    -f[2],
    0,
    -dot(r, eye),
    -dot(u, eye),
    dot(f, eye),
    1,
  ])
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)

/* ---- The way of the two lines. The page is the plane z = 0, and the lines come down to it. ---- */
const APART = 1.51,
  BEND = 1.11,
  TOP = 8.6,
  END = -4.9,
  THICK = 0.2
const height = (y) => {
  const k = max(0, y - 1.7) / (TOP - 1.7)
  return 3.4 * k * k * (1.25 - 0.25 * k)
}
const lineOf = (side) => {
  // points from the link to the end, with the distance to each
  const pts = []
  for (let i = 0; i <= 40; i++) {
    const y = mix(TOP, BEND, i / 40)
    pts.push([side * APART, y, height(y)])
  }
  pts.push([0, 0, 0], [0, END, 0])
  let d = 0
  return pts.map((p, i) => {
    if (i) d += hypot(...sub(p, pts[i - 1]))
    return { p, d }
  })
}
const LINES = [lineOf(-1), lineOf(1)]
const LONG = LINES[0].at(-1).d,
  JOIN = LINES[0].at(-2).d,
  TURN = LINES[0].at(-3).d
const at = (side, d) => {
  // place and tilt at a distance
  const l = LINES[side]
  let i = 1
  while (i < l.length - 1 && l[i].d < d) i++
  const a = l[i - 1],
    b = l[i],
    t = (d - a.d) / (b.d - a.d)
  return {
    p: [0, 1, 2].map((k) => mix(a.p[k], b.p[k], t)),
    tilt: Math.atan2(a.p[2] - b.p[2], a.p[1] - b.p[1] || 1) * (a.p[1] > BEND - 0.01 ? 1 : 0),
  }
}

/* ---- Shapes ---- */
// A plate with round corners and soft edges, in any size: c says which corner, d the way out of it, e the edge.
const plate = (() => {
  const v = [],
    idx = [],
    N = 6,
    rings = [
      [-90, -1],
      [-45, -1],
      [0, -1],
      [0, 1],
      [25, 1],
      [50, 1],
      [90, 1],
    ]
  const outline = []
  for (let q = 0; q < 4; q++)
    for (let k = 0; k <= N; k++) {
      const a = ((q + k / N) * PI) / 2
      outline.push(
        [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ][q],
        [cos(a), sin(a)],
      )
    }
  const n = outline.length / 2
  for (const [deg, s] of rings)
    for (let i = 0; i < n; i++)
      v.push(
        ...outline[i * 2],
        ...outline[i * 2 + 1],
        cos((deg * PI) / 180),
        sin((deg * PI) / 180),
        s,
      )
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < n; i++) {
      const a = r * n + i,
        b = r * n + ((i + 1) % n)
      idx.push(a, b, b + n, a, b + n, a + n)
    }
  const top = v.length / 7
  v.push(0, 0, 0, 0, 0, 1, 1)
  for (let i = 0; i < n; i++)
    idx.push(top, (rings.length - 1) * n + i, (rings.length - 1) * n + ((i + 1) % n))
  return { v: new Float32Array(v), idx: new Uint16Array(idx) }
})()

// The yellow lines: a flat bar with soft edges along each way.
const bars = (() => {
  const v = [],
    idx = [],
    W = 0.5,
    R = 0.045
  const side = [],
    put = (x, z, nx, nz) => side.push([x, z, nx, nz])
  put(-W, 0, -1, 0)
  for (let i = 0; i <= 5; i++) {
    const a = ((i / 5) * PI) / 2
    put(-W + R - R * cos(a), THICK - R + R * sin(a), -cos(a), sin(a))
  }
  for (let i = 5; i >= 0; i--) {
    const a = ((i / 5) * PI) / 2
    put(W - R + R * cos(a), THICK - R + R * sin(a), cos(a), sin(a))
  }
  put(W, 0, 1, 0)
  put(W, 0, 0, -1)
  put(-W, 0, 0, -1)
  const m = side.length
  for (const s of [0, 1]) {
    const pts = LINES[s].map((o) => o.p),
      from = v.length / 6
    // The last part is the same for both, so only the first line has it.
    const list = s ? pts.slice(0, -1) : pts
    list.forEach((p, i) => {
      const a = list[max(0, i - 1)],
        b = list[min(list.length - 1, i + 1)]
      const t1 = unit([p[0] - a[0], p[1] - a[1], 0]),
        t2 = unit([b[0] - p[0], b[1] - p[1], 0])
      const g1 = i ? t1 : t2,
        g2 = i < list.length - 1 ? t2 : t1
      const n1 = [g1[1], -g1[0]],
        n2 = [g2[1], -g2[0]],
        h = unit([n1[0] + n2[0], n1[1] + n2[1], 0]),
        k = 1 / max(0.5, h[0] * n1[0] + h[1] * n1[1])
      const run = unit(sub(b, a)),
        up = unit(cross([h[0], h[1], 0], run)),
        w = up[2] < 0 ? [-up[0], -up[1], -up[2]] : up
      for (const [x, z, nx, nz] of side)
        v.push(
          p[0] - h[0] * k * x + w[0] * z,
          p[1] - h[1] * k * x + w[1] * z,
          p[2] + w[2] * z,
          ...unit([-h[0] * nx + w[0] * nz, -h[1] * nx + w[1] * nz, w[2] * nz]),
        )
    })
    for (let i = 0; i < list.length - 1; i++)
      for (let j = 0; j < m; j++) {
        const a = from + i * m + j,
          b = from + i * m + ((j + 1) % m)
        idx.push(a, b, b + m, a, b + m, a + m)
      }
  }
  return { v: new Float32Array(v), idx: new Uint16Array(idx) }
})()

/* ---- Programs ---- */
const COMMON = `precision highp float;
uniform mat4 uSun; uniform vec3 uLight;
vec4 pack(float d){vec4 e=fract(d*vec4(1.,255.,65025.,16581375.));e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);return e;}
float unpack(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}`
const PLATE = `attribute vec2 aC; attribute vec2 aD; attribute vec3 aE;
attribute vec3 iP; attribute vec4 iS; attribute vec4 iR; attribute vec4 iT;
// iS: width, length, thickness, corner. iR: tilt, edge, material, light. iT: part of the picture
vec3 turn(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
void place(out vec3 p,out vec3 n,out vec2 uv){
  vec3 q=vec3(aC*(iS.xy*.5-iS.w)+aD*(iS.w-iR.y+iR.y*aE.x),iS.z*.5+aE.z*(iS.z*.5-iR.y)+iR.y*aE.y);
  n=turn(normalize(vec3(aD*aE.x,aE.y)),iR.x); p=turn(q,iR.x)+iP; uv=q.xy/iS.xy+.5;}`
const SHAPES = {
  plate: { head: PLATE, body: 'vec3 p,n;vec2 uv;place(p,n,uv);' },
  bars: { head: 'attribute vec3 aP; attribute vec3 aN;', body: 'vec3 p=aP,n=aN;vec2 uv=vec2(0.);' },
  floor: {
    head: 'attribute vec2 aP; uniform vec3 uFloor;',
    body: 'vec3 p=vec3(uFloor.xy+aP*uFloor.z,0.),n=vec3(0.,0.,1.);vec2 uv=vec2(0.);',
  },
}
const VERTEX = (s) => `${COMMON}${SHAPES[s].head}
uniform mat4 uView; varying vec3 vP,vN; varying vec2 vUv; varying vec4 vS,vM,vT;
void main(){${SHAPES[s].body} vP=p;vN=n;vUv=uv;${s === 'plate' ? 'vS=iS;vM=iR;vT=iT;' : `vS=vec4(0.);vM=vec4(0.,0.,${s === 'bars' ? '0.' : '9.'},1.);vT=vec4(0.);`}gl_Position=uView*vec4(p,1.);}`
const VERTEX_SHADOW = (s) => `${COMMON}${SHAPES[s].head} varying float vD;
void main(){${SHAPES[s].body} vec4 c=uSun*vec4(p,1.);vD=c.z*.5+.5;gl_Position=c;}`
const FRAGMENT_SHADOW = `${COMMON} varying float vD; void main(){gl_FragColor=pack(clamp(vD,0.,.9999));}`
const FRAGMENT = `${COMMON}
uniform sampler2D uShadow,uFilm,uPc,uPhone,uLink,uNumber; uniform vec3 uEye,uPage,uYellow; uniform float uTexel,uSoft,uNight,uFill,uFar,uWide; uniform vec2 uSize,uRange,uSpot;
varying vec3 vP,vN; varying vec2 vUv; varying vec4 vS,vM,vT;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float noise(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 disk(float i,float n,float a){float r=sqrt((i+.5)/n),t=i*2.39996+a;return r*vec2(cos(t),sin(t));}
// Shadows are sharp where things touch and soft where they are far apart.
vec2 shade(vec3 p,vec3 n){
  vec4 c=uSun*vec4(p+n*.02,1.); vec3 s=c.xyz*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return vec2(1.);
  float a=noise(gl_FragCoord.xy)*6.2832,d=s.z-.0012,sum=0.,num=0.;
  for(float i=0.;i<14.;i++){float b=unpack(texture2D(uShadow,s.xy+disk(i,14.,a)*uSoft*2.));if(b<d){sum+=b;num++;}}
  if(num<.5)return vec2(1.);
  float gap=(d-sum/num)*uRange.y,w=clamp(gap*.17*uRange.x,uTexel*1.4,uSoft*2.),lit=0.;
  for(float i=0.;i<18.;i++)lit+=step(d-w*.25,unpack(texture2D(uShadow,s.xy+disk(i,18.,a)*w)));
  float in_=smoothstep(0.,.3,num/14.);
  return vec2(mix(1.,lit/18.,in_),1.-num/14.);}
// The studio that shows in the lacquer: one large window above and a narrow one at the side.
vec3 number(vec3 t,vec2 u,vec4 at,float by,vec3 under){vec2 q=(u-at.xy)/at.zw; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return t;
  float x=q.x+by,on=x<1.?texture2D(uNumber,vec2(x,q.y)).r:0.; return mix(under,mix(vec3(.07,.082,.07),vec3(.957,.965,.949),uNight),on);}
float studio(vec3 r){return .9*smoothstep(.15,.6,dot(r,normalize(vec3(-.55,.35,.8))))+.7*smoothstep(.93,.985,dot(r,normalize(vec3(.8,-.35,.45))));}
void main(){
  vec3 n=normalize(vN),v=normalize(uEye-vP); float m=vM.z; vec2 sh=shade(vP,n);
  if(m>8.5){ // the page itself: only shadows make it visible
    vec2 o=(gl_FragCoord.xy/uSize-uSpot*.5-.5)*vec2(1.6,1.7); float pool=exp(-dot(o,o)*2.6)*uNight;
    vec2 e=abs(gl_FragCoord.xy/uSize-.5)*2.; pool*=(1.-smoothstep(.55,1.,e.x))*(1.-smoothstep(.55,1.,e.y));
    vec3 base=uPage+pool*vec3(.017,.018,.0165);
    vec3 warm=mix(vec3(.60,.565,.50),vec3(.18),uNight);
    vec3 c=base*mix(warm,vec3(1.),sh.x)*mix(1.,.95-.2*uNight,1.-sh.y);
    c=mix(c,uPage,smoothstep(uFar*.55,uFar,length(vP.xy-uEye.xy)));
    vec3 g=pow(c,vec3(1./2.2)); gl_FragColor=vec4(g+uNight*(noise(gl_FragCoord.xy+3.)-.5)/255.,1.);return;}
  vec3 base=uYellow; float gloss=.5,rough=0.; bool isTop=n.z>.6||m>2.5;
  if(m>.5){base=mix(vec3(.0075,.009,.0075),m>4.5||m>2.5?vec3(.03,.034,.031):vec3(.0075,.009,.0075),uNight);gloss=.16;}
  float glow=0.,hide=0.;
  if(m>1.5&&n.z>.75){vec2 u=vUv; vec3 t;
    if(m<2.5)t=texture2D(uFilm,vT.xy+vec2(u.x,1.-u.y)*vT.zw).rgb;
    else if(m<4.5){bool pc=m<3.5; u.y=1.-u.y;
      vec2 full=vS.xy,rim=vec2(pc?.13:.085),at=(u-.5)*full; float cr=pc?.06:.16; vec2 o=abs(at)-(full*.5-rim-cr);
      float out_=length(max(o,0.))-cr; u=at/(full-2.*rim)+.5; hide=smoothstep(-.004,.004,out_);
      t=pc?texture2D(uPc,u).rgb:texture2D(uPhone,u).rgb;
      vec4 b=pc?vec4(.02373,.09,.53983,.4475):vec4(0.,.07175,1.,.26009); vec2 q=(u-b.xy)/b.zw;
      if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){vec2 asp=vec2(1.,.5625),e=max(abs(q-.5)*asp-(.5*asp-.02),0.);
        if(length(e)<.02){float wide=pc?.0032:.0055; if(abs(q.x-uFill)<wide&&uFill<.999)t=vec3(1.,.776,.161); else if(q.x>uFill){float g=dot(t,vec3(.299,.587,.114));t=vec3(g*.42);}}}
      // How far it is, in the two places where each app says it. The picture of the app says 100% there.
      vec4 c=pc?vec4(.47161,.55125,.09153,.0675):vec4(.74053,.34434,.20971,.04843),e=pc?vec4(.20085,.02681,.03661,.027):vec4(.51602,.92646,.12451,.02876);
      if(pc)t=number(t,u,c,0.,texture2D(uPc,c.xy).rgb); else t=number(t,u,c,0.,texture2D(uPhone,c.xy).rgb);
      if(pc)t=number(t,u,e,1.-uWide,texture2D(uPc,e.xy).rgb); else {t=number(t,u,e,(1.-uWide)*.5,texture2D(uPhone,e.xy).rgb);
        if(u.y>.9797&&u.y<.9862&&u.x>.468+.2163*uFill&&u.x<.688)t=mix(vec3(.937,.945,.929),vec3(.149,.165,.153),uNight);}
      }
    else {t=texture2D(uLink,vec2(u.x,1.-u.y)).rgb; t=mix(t,max(t,vec3(.19,.205,.195)),uNight);}
    base=mix(lin(t),mix(vec3(.008,.009,.008),vec3(.03,.034,.031),uNight),hide); gloss=m<2.5?.55:.16; glow=m>2.5&&m<4.5?1.-hide:0.;}
  float k=max(0.,dot(n,uLight))/uLight.z,sky=.5+.5*n.z;
  float lit=min(1.,.46*sky+.6*k*sh.x); lit*=mix(.82,1.,smoothstep(0.,.25,vP.z));
  // Yellow turns warmer in the shade, as real paint does.
  vec3 c=m<.5?base*mix(vec3(.86,.62,.34),vec3(1.),clamp(lit,0.,1.))*mix(.5,1.,clamp(lit,0.,1.)):base*lit;
  c=mix(c,base,glow*.96);
  float f=.04+.96*pow(1.-max(0.,dot(n,v)),5.); c+=studio(reflect(-v,n))*f*gloss*mix(.6,1.,sh.x)*(1.-.35*uNight);
  float edge=smoothstep(.2,.8,length(n.xy))*smoothstep(-.1,.7,n.z); c+=edge*(m<.5?vec3(.16,.13,.05):vec3(.03))*k*sh.x;
  c*=vM.w;
  c=mix(c,uPage,smoothstep(uFar*.5,uFar*1.05,length(vP-uEye)));
  gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`

/** The colours of the page behind it, as in the apps. */
const PAGE = { light: '#ffffff', dark: '#0e100f' }

/* ---- The camera: where it looks, from where, and how far away. The last one stands straight above. ---- */
// target x y z, turn, rise, distance
const SHOTS = {
  wide: [
    [0.2, 1.9, 0.8, -24, 42, 28.8],
    [0, 8.0, 2.75, -20, 30, 10.8],
    [0.1, 4.1, 0.95, -36, 21, 10],
    [0, -0.35, 0.15, -16, 47, 8.4],
    [0.28, -7.2, 0.4, 0, 90, 17.6],
  ],
  tall: [
    [0.1, 7.3, 2.5, -15, 34, 25],
    [-0.3, 7.6, 2.6, -13, 30, 21.5],
    [0.2, 4.2, 1.0, -30, 24, 17],
    [0, -0.35, 0.15, -14, 47, 15],
    [-1.15, -7.2, 0.4, 0, 90, 27.5],
  ],
}
// Where the target stands on the screen, from -1 to 1
const FRAMES = {
  wide: [
    [0.46, -0.08],
    [0.36, 0],
    [0.5, 0],
    [0.44, 0],
    [0.36, -0.04],
  ],
  tall: [
    [0, -0.52],
    [0, 0.3],
    [0, 0.3],
    [0, 0.3],
    [0, 0.3],
  ],
}
const pickShot = (list, p) => {
  const i = min(list.length - 2, Math.floor(p)),
    t = p - i,
    k = t * t * t * (t * (t * 6 - 15) + 10)
  return list[i].map((a, j) => mix(a, list[i + 1][j], k))
}

export function makeScene(gl, pictures) {
  const inst = gl.getExtension('ANGLE_instanced_arrays')
  if (!inst) return null
  const compile = (type, text) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const link = (vs, fs) => {
    const p = gl.createProgram()
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs))
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {},
      a = {}
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
      const n = gl.getActiveUniform(p, i).name
      u[n] = gl.getUniformLocation(p, n)
    }
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i--;) {
      const n = gl.getActiveAttrib(p, i).name
      a[n] = gl.getAttribLocation(p, n)
    }
    return { p, u, a }
  }
  const progs = {}
  for (const s of ['plate', 'bars', 'floor'])
    progs[s] = {
      draw: link(VERTEX(s), FRAGMENT),
      sun: s === 'floor' ? null : link(VERTEX_SHADOW(s), FRAGMENT_SHADOW),
    }
  const store = (kind, data, use = gl.STATIC_DRAW) => {
    const b = gl.createBuffer()
    gl.bindBuffer(kind, b)
    gl.bufferData(kind, data, use)
    return b
  }
  const buf = {
    plateV: store(gl.ARRAY_BUFFER, plate.v),
    plateI: store(gl.ELEMENT_ARRAY_BUFFER, plate.idx),
    barsV: store(gl.ARRAY_BUFFER, bars.v),
    barsI: store(gl.ELEMENT_ARRAY_BUFFER, bars.idx),
    floorV: store(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])),
    many: gl.createBuffer(),
  }

  const small = gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096
  const SIDE = small || pictures.isSmall ? 1024 : 2048
  const shadow = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shadow)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIDE, SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
    [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v)
  const depth = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SIDE, SIDE)
  const target = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadow, 0)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
  const load = (pic) => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    if (pic instanceof Uint8Array)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pic)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    return t
  }
  const tex = {}
  for (const k of ['film', 'link', 'pc', 'phone']) tex[k] = load(pictures[k])
  tex.number = load(new Uint8Array(4))
  let wide = 1

  /* ---- Everything that moves, as plates ---- */
  let list = []
  const add = (p, size, corner, tilt, edge, kind, light = 1, part = [0, 0, 1, 1]) =>
    list.push(...p, ...size, corner, tilt, edge, kind, light, ...part)
  const STEP = 0.66,
    SLATS = 11,
    loud = (i) =>
      0.14 +
      0.86 * min(1, abs(sin(i * 0.29) * cos(i * 0.083 + 0.6)) * 0.8 + 0.28 * abs(sin(i * 1.37)))
  const PC = { x: -1.78 + 3.2, y: -5 - 2.17, w: 6.4 + 0.26, h: (6.4 * 800) / 1180 + 0.26 },
    PHONE = { x: -3.15, y: -5 - 2.05, w: 1.82 + 0.17, h: (1.82 * 892) / 412 + 0.17 }
  const SCREEN = [PC.w - 0.26, PC.h - 0.26],
    SPOT = [PC.x + SCREEN[0] * (0.29364 - 0.5), PC.y - SCREEN[1] * (0.31375 - 0.5)]

  function fill(flow, place) {
    list = []
    add([PC.x, PC.y, 0.16], [PC.w, PC.h, 0.26], 0.12, 0, 0.03, 3)
    add([PHONE.x, PHONE.y, 0.16], [PHONE.w, PHONE.h, 0.24], 0.16, 0, 0.03, 4)
    const lean = Math.atan2(height(TOP) - height(TOP - 0.3), 0.3)
    add(
      [0, TOP + 0.42, height(TOP) + 0.42 * tan(lean) - 0.1],
      [4.5, 1.12, 0.42],
      0.2,
      lean,
      0.05,
      5,
    )
    const first = Math.floor(flow / STEP)
    for (let i = -1; i * STEP < LONG + STEP; i++) {
      const d = flow - first * STEP + i * STEP,
        id = first - i
      if (d < 0.1 || d > LONG + 0.4) continue
      const show = ease(0.1, 0.7, d),
        both = ease(TURN - 0.2, JOIN + 0.55, d)
      const a = at(0, min(d, LONG - 0.01)),
        over = d > LONG ? d - LONG : 0,
        n = [0, -sin(a.tilt), cos(a.tilt)]
      const lift = THICK + 0.004 + both * 0.1 + 0.1 * sin(PI * ease(TURN - 0.4, JOIN + 0.3, d))
      const n8 = ((id % 8) + 8) % 8,
        part = [(n8 % 2) * 0.5 + 0.004, Math.floor(n8 / 2) * 0.25 + 0.004, 0.492, 0.242]
      add(
        [a.p[0] + n[0] * lift, a.p[1] - over + n[1] * lift, a.p[2] + n[2] * lift],
        [0.84 * show, 0.4725 * show, 0.05],
        0.05 * show,
        a.tilt,
        0.014,
        2,
        1,
        part,
      )
      for (let k = 0; k < SLATS; k++) {
        const e = d + ((k - (SLATS - 1) / 2) * STEP) / SLATS
        if (e < 0.1 || e > LONG + 0.2) continue
        const s = at(1, min(e, LONG - 0.01)),
          o = e > LONG ? e - LONG : 0,
          l = loud(id * SLATS - k),
          q = [0, -sin(s.tilt), cos(s.tilt)]
        const tall = mix(0.06 + 0.07 * l, 0.1, both)
        add(
          [s.p[0], s.p[1] - o + q[1] * THICK, s.p[2] + q[2] * THICK - 0.002],
          [mix(0.84 * l, 0.62, both * 0.5) * ease(0.1, 0.6, e), 0.032, tall],
          0.015,
          s.tilt,
          0.01,
          1,
        )
      }
    }
    // The finished file leaves the line and lands in the app.
    const go = ease(3.3, 3.86, place)
    if (go > 0 && go < 1)
      add(
        [
          mix(0, SPOT[0], go),
          mix(END + 0.25, SPOT[1], go),
          mix(0.32, 0.42, go) + 1.5 * sin(PI * go),
        ],
        [mix(0.84, SCREEN[0] * 0.53983, go), mix(0.4725, SCREEN[1] * 0.4475, go), 0.06],
        mix(0.05, 0.065, go),
        0.35 * sin(PI * go),
        0.014,
        2,
        1,
        [0.002, 0.002, 0.496, 0.246],
      )
    return new Float32Array(list)
  }

  const STRIDE = 60
  function usePlate({ a }, isOn) {
    const e = inst
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.plateV)
    for (const [n, s, o] of [
      ['aC', 2, 0],
      ['aD', 2, 8],
      ['aE', 3, 16],
    ])
      if (a[n] >= 0) {
        if (isOn) gl.enableVertexAttribArray(a[n])
        else gl.disableVertexAttribArray(a[n])
        if (isOn) gl.vertexAttribPointer(a[n], s, gl.FLOAT, false, 28, o)
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.many)
    for (const [n, s, o] of [
      ['iP', 3, 0],
      ['iS', 4, 12],
      ['iR', 4, 28],
      ['iT', 4, 44],
    ])
      if (a[n] >= 0) {
        if (isOn) gl.enableVertexAttribArray(a[n])
        else gl.disableVertexAttribArray(a[n])
        if (isOn) gl.vertexAttribPointer(a[n], s, gl.FLOAT, false, STRIDE, o)
        e.vertexAttribDivisorANGLE(a[n], isOn ? 1 : 0)
      }
  }
  function drawAll(kind, set, count) {
    let g = progs.plate[kind]
    gl.useProgram(g.p)
    set(g.u)
    usePlate(g, true)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.plateI)
    inst.drawElementsInstancedANGLE(gl.TRIANGLES, plate.idx.length, gl.UNSIGNED_SHORT, 0, count)
    usePlate(g, false)
    g = progs.bars[kind]
    gl.useProgram(g.p)
    set(g.u)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.barsV)
    for (const [n, o] of [
      ['aP', 0],
      ['aN', 12],
    ])
      if (g.a[n] >= 0) {
        gl.enableVertexAttribArray(g.a[n])
        gl.vertexAttribPointer(g.a[n], 3, gl.FLOAT, false, 24, o)
      }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.barsI)
    gl.drawElements(gl.TRIANGLES, bars.idx.length, gl.UNSIGNED_SHORT, 0)
    for (const n of ['aP', 'aN']) if (g.a[n] >= 0) gl.disableVertexAttribArray(g.a[n])
  }

  function draw({ width, height: tall, place, flow, look, isNight, isTall, low, intro }) {
    const name = isTall ? 'tall' : 'wide',
      q = min(4, max(0, place))
    let [x, y, z, az, el, dist] = pickShot(SHOTS[name], q)
    const spots = low === null ? FRAMES[name] : [[0, low], ...FRAMES[name].slice(1)],
      spot = pickShot(spots, q)
    const ratio = width / tall
    if (intro < 1) {
      const k = intro * intro * intro * (intro * (intro * 6 - 15) + 10),
        rise = 0.3 * sin(k * PI)
      az *= 1 - rise
      el = mix(el, 90, rise)
      dist *= mix(1, 0.92, rise)
    } // It rises a little towards the logo and comes back, so it begins and ends like the still picture.
    if (!isTall && ratio < 1.6) dist *= 1.6 / ratio
    if (isTall) dist *= max(1, 0.5 / ratio)
    az = ((az + look.x * 3 * (1 - ease(3, 4, q))) * PI) / 180
    el = ((el - look.y * 2 * (1 - ease(3, 4, q))) * PI) / 180
    const out = [sin(az) * cos(el), -cos(az) * cos(el), sin(el)],
      f = [-out[0], -out[1], -out[2]],
      right = [cos(az), sin(az), 0],
      up = cross(right, f)
    const eye = [x + out[0] * dist, y + out[1] * dist, z + out[2] * dist]
    const zoom = 1 / tan((13 * PI) / 180),
      near = 1,
      far = 90
    const lens = new Float32Array([
      zoom / ratio,
      0,
      0,
      0,
      0,
      zoom,
      0,
      0,
      -spot[0],
      -spot[1],
      -(far + near) / (far - near),
      -1,
      0,
      0,
      (-2 * far * near) / (far - near),
      0,
    ])
    const view = times(lens, viewOf(right, up, f, eye))

    // The light comes from above on the left, and its square follows the camera.
    const light = unit([-0.47, 0.1, 0.88]),
      reach = mix(q < 1 ? mix(9.5, 6, ease(0, 1, q)) : 6, 6.4, ease(3, 4, q)) * (isTall ? 1.15 : 1),
      deep = 30
    const lr = unit(cross([0, 1, 0], light)),
      lu = cross(light, lr),
      lf = [-light[0], -light[1], -light[2]]
    let mid = [x, y, 0.5]
    const unitT = (2 * reach) / SIDE,
      sx = Math.round(dot(lr, mid) / unitT) * unitT - dot(lr, mid),
      sy = Math.round(dot(lu, mid) / unitT) * unitT - dot(lu, mid)
    mid = mid.map((v, i) => v + lr[i] * sx + lu[i] * sy)
    const sunEye = mid.map((v, i) => v + (light[i] * deep) / 2)
    const sun = times(
      new Float32Array([1 / reach, 0, 0, 0, 0, 1 / reach, 0, 0, 0, 0, -2 / deep, 0, 0, 0, -1, 1]),
      viewOf(lr, lu, lf, sunEye),
    )

    const data = fill(flow, place)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.many)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
    const count = data.length / 15
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.BLEND)

    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, SIDE, SIDE)
    gl.clearColor(1, 1, 1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    drawAll('sun', (u) => gl.uniformMatrix4fv(u.uSun, false, sun), count)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, width, tall)
    const page = PAGE[isNight ? 'dark' : 'light'],
      rgb = linear(page)
    gl.clearColor(...[1, 3, 5].map((i) => parseInt(page.slice(i, i + 2), 16) / 255), 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    ;[shadow, tex.film, tex.pc, tex.phone, tex.link, tex.number].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
    })
    const set = (u) => {
      gl.uniformMatrix4fv(u.uSun, false, sun)
      gl.uniformMatrix4fv(u.uView, false, view)
      gl.uniform3fv(u.uLight, light)
      gl.uniform3fv(u.uEye, eye)
      gl.uniform3fv(u.uPage, rgb)
      gl.uniform3fv(u.uYellow, linear('#ffc629'))
      gl.uniform1f(u.uTexel, 1 / SIDE)
      gl.uniform1f(u.uSoft, 0.32 / (2 * reach))
      gl.uniform2f(u.uRange, 1 / (2 * reach), deep)
      gl.uniform1f(u.uNight, isNight ? 1 : 0)
      gl.uniform1f(u.uFill, min(1, max(0, place - 4)))
      gl.uniform1f(u.uWide, wide)
      gl.uniform1f(u.uFar, dist * 2 + 30)
      gl.uniform2f(u.uSize, width, tall)
      gl.uniform2f(u.uSpot, spot[0], spot[1])
      ;['uShadow', 'uFilm', 'uPc', 'uPhone', 'uLink', 'uNumber'].forEach(
        (n, i) => u[n] && gl.uniform1i(u[n], i),
      )
    }
    drawAll('draw', set, count)
    const g = progs.floor.draw
    gl.useProgram(g.p)
    set(g.u)
    gl.uniform3f(g.u.uFloor, x, y, 60)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.floorV)
    gl.enableVertexAttribArray(g.a.aP)
    gl.vertexAttribPointer(g.a.aP, 2, gl.FLOAT, false, 0, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.disableVertexAttribArray(g.a.aP)
  }
  /** With a number, also how much of its picture it fills. It ends on the right. */
  const put = (name, pic, part = 1) => {
    gl.deleteTexture(tex[name])
    tex[name] = load(pic)
    if (name === 'number') wide = part
  }
  return { draw, put }
}
