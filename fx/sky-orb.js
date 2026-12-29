/* 첫 화면 날씨 구슬: 유리구슬 안의 실제 같은 하늘. fx/gate3d.html 이 부름.
   달 = NASA LRO 탐사선의 달 표면 사진 + 높낮이(공개 자료). 차고 기운 모양은 날짜로 계산.
   해 = 끓는 표면 + 빛 번짐. 구름 = 빛이 속을 지나는 것을 계산해 미리 구운 24장(tools/make_sky_orb.js). 비 · 눈 · 안개 · 번개는 화면에서 그림.
   쓰는 법: var o = SkyOrb(THREE, 넣을 그룹, 그림 폴더, 그림이 오면 부를 것); o.weather('sun|part|cloud|fog|rain|snow|storm', 밤인지); o.draw(초, 커짐 0 ~ 1)
   반지름 .5 인 구슬이고, 겹치는 차례는 renderOrder 로만 정함(깊이는 보지 않음) */
window.SkyOrb = function (T, to, base, ready) {
  'use strict';
  var quad = new T.PlaneGeometry(1, 1), sph = new T.SphereGeometry(1, 64, 48), VS = 'varying vec2 vU; varying vec3 vN,vP; void main(){ vU=uv; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }';
  var NOISE = 'float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); } float fb(vec3 p){ return n3(p)*.5+n3(p*2.1+3.)*.27+n3(p*4.3+7.)*.15+n3(p*8.7)*.08; }';
  /* three.lite 에는 ShaderMaterial 이 없어, 기본 재질의 셰이더를 통째로 갈아 끼움 */
  function mat(fs, u, o, vs) { var m = new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false }, o || {})); fs = 'varying vec2 vU; varying vec3 vN,vP;' + fs; m.uniforms = u;
    m.onBeforeCompile = function (s) { s.vertexShader = vs || VS; s.fragmentShader = fs; Object.assign(s.uniforms, u); }; m.customProgramCacheKey = function () { return fs; }; return m; }
  function put(g, m, order, x, y, sx, sy) { var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, 0); o.scale.set(sx, sy || sx, sx); o.renderOrder = order; to.add(o); return o; }
  function v3(h) { var c = new T.Color(h); c.convertLinearToSRGB(); return new T.Vector3(c.r, c.g, c.b); }   /* 아래 셰이더는 보이는 색을 바로 적음 */
  var PRE = { blending: 5, blendSrc: 201, blendDst: 205, blendSrcAlpha: 201, blendDstAlpha: 205 }, left = 4;
  function tex(f) { var c = document.createElement('canvas'), i = new Image(); c.width = c.height = 1; var t = new T.CanvasTexture(c); t.anisotropy = 4; i.onload = function () { t.dispose(); t.image = i; t.needsUpdate = true; if (!--left && ready) ready(); }; i.src = base + f; return t; }

  /* 하늘: 위아래 색과 별 */
  var sky = put(quad, mat(NOISE + 'uniform vec3 A,B,G; uniform float S,t; uniform vec2 P; void main(){ vec2 p=vU*2.-1.; float r=length(p); if(r>1.) discard; float y=p.y*(1.+.25*r*r); vec3 c=mix(B,A,smoothstep(-.85,.75,y)); c+=G*exp(-length(p-P)*2.6);' +
    'if(S>.0){ vec2 q=p*21./(1.+.25*(1.-r*r)),i=floor(q); float h=h2(i); if(h>.62){ vec2 o=vec2(h2(i+3.1),h2(i+7.7))*.7+.15; float d=length(fract(q)-o); c+=S*smoothstep(.11,.0,d)*(h-.62)*2.6*(.75+.25*sin(t*(1.+h2(i+1.)*2.)+h*90.)); } }' +
    'c*=mix(1.,.5,smoothstep(.55,1.,r)); gl_FragColor=vec4(c,smoothstep(1.,.975,r)*.94); }', { A: { value: v3('#1D4F96') }, B: { value: v3('#8DB9E2') }, G: { value: new T.Vector3() }, S: { value: 0 }, t: { value: 0 }, P: { value: new T.Vector2() } }), 10, 0, 0, .985);

  /* 해 */
  var halo = put(quad, mat(NOISE + 'uniform float t,K; void main(){ vec2 p=(vU*2.-1.)*4.; float r=length(p),a=atan(p.y,p.x); vec2 d=p/max(r,.001); float ray=.72+.5*n3(vec3(d*2.6,t*.12))+.28*n3(vec3(d*7.,t*.2+5.)); float x=max(r-.96,0.); float e=(exp(-x*4.2)*1.+exp(-x*1.35)*.5*ray)*smoothstep(4.,2.2,r)*K; vec3 c=mix(vec3(1.,.55,.18),vec3(1.,.93,.74),exp(-x*3.2))*e; gl_FragColor=vec4(c,e*.35); }', { t: { value: 0 }, K: { value: 1 } }, PRE), 12, 0, 0, 1);
  var sun = put(sph, mat(NOISE + 'uniform float t; varying vec3 vO; void main(){ vec3 n=normalize(vN); float m=max(dot(n,normalize(-vP)),0.); vec3 q=vO*2.6; float w=fb(q+vec3(0,t*.03,t*.02)); float g=fb(vO*8.+w*3.2+vec3(t*.05,0,-t*.04)),f=fb(vO*19.+g*2.4-t*.06); float v=(g-.5)*1.25+(f-.5)*.5+(w-.5)*.6;' +
    'vec3 c=mix(vec3(.98,.45,.09),vec3(1.,.80,.40),smoothstep(.12,.62,m)); c=mix(c,vec3(1.,.95,.78),smoothstep(.5,1.,m)*.8); c*=1.+v*mix(.75,.42,m); c+=vec3(1.,.8,.45)*smoothstep(.12,.42,v)*.28; c=mix(c,vec3(1.,.975,.88),smoothstep(.45,1.,m)*.62); c+=vec3(1.,.5,.15)*pow(1.-m,4.)*.55; ' +
    'gl_FragColor=vec4(c,smoothstep(0.,.16,m)); }', { t: { value: 0 } }, null, VS.replace('varying vec2 vU;', 'varying vec2 vU; varying vec3 vO;').replace('vU=uv;', 'vU=uv; vO=position;')), 13, 0, 0, .2);

  /* 달: 햇빛이 오는 쪽(L)은 오늘의 달 나이로 */
  var mglow = put(quad, mat('uniform float K; uniform vec3 L; void main(){ vec2 p=vU*2.-1.; float r=length(p)*3.; float x=max(r-.97,0.); float e=(exp(-x*5.)*.3+exp(-x*1.6)*.11)*smoothstep(3.,1.6,r)*K*mix(1.,smoothstep(-.9,.7,dot(normalize(p+1e-4),normalize(L.xy))),smoothstep(.25,-.1,L.z)*.4+smoothstep(.98,.6,L.z)*.6); gl_FragColor=vec4(vec3(.72,.82,1.)*e,e*.3); }', { K: { value: 1 }, L: { value: new T.Vector3(0, 0, 1) } }, PRE), 12, 0, 0, 1);
  var moon = put(sph, mat('uniform sampler2D M,B; uniform vec3 L; void main(){ vec2 u=vec2((vU.x-.2)/.6,vU.y); vec3 n=normalize(vN); vec2 e=vec2(1./614.,1./512.); float hx=texture2D(B,u+vec2(e.x,0)).r-texture2D(B,u-vec2(e.x,0)).r, hy=texture2D(B,u+vec2(0,e.y)).r-texture2D(B,u-vec2(0,e.y)).r;' +
    'vec3 E=normalize(vec3(n.z,0.,-n.x)+vec3(1e-4,0,0)),N=cross(n,E); vec3 b=normalize(n-(E*hx+N*hy)*3.4); float d=dot(b,L), g=dot(n,L); float lit=smoothstep(-.03,.10,g)*pow(clamp(d*1.15,0.,1.),.62); vec3 a=texture2D(M,u).rgb; float y=dot(a,vec3(.333)); a=mix(vec3(y),a,.8); a=pow(max((a-.13)*1.55,0.),vec3(1.05));' +
    'vec3 c=a*vec3(1.05,1.01,.94)*(lit*1.3)+a*vec3(.10,.13,.19)*.75; float m=max(dot(n,normalize(-vP)),0.); gl_FragColor=vec4(c,smoothstep(0.,.14,m)*mix(.5,1.,smoothstep(-.12,.12,g))); }', { M: { value: tex('moon-map.webp') }, B: { value: tex('moon-bump.webp') }, L: { value: new T.Vector3(.5, .2, .8).normalize() } }), 13, 0, 0, .2);
  function phase() {   /* 0 = 삭, .5 = 보름. 기준: 2000. 1. 6. 18:14 UTC 의 삭, 한 달 29.530589일(하루 안쪽 오차) */
    var q = new URLSearchParams(location.search).get('moon'), a = q !== null ? +q : ((Date.now() - 947182440000) / 864e5 / 29.530588853) % 1, w = a * Math.PI * 2; moon.material.uniforms.L.value.set(Math.sin(w), .1, -Math.cos(w)).normalize(); mglow.material.uniforms.L.value.copy(moon.material.uniforms.L.value); return (1 - Math.cos(w)) / 2; }

  /* 구름: 구워 둔 24장을 천천히 오가며 두 장을 섞음 */
  var CT = [tex('sky-cloud0.webp'), tex('sky-cloud1.webp')], clouds = [];
  function cloud(kind, x, y, w, order, hi, lo, o) {
    var m = mat('uniform sampler2D M; uniform float f,F; uniform vec3 H,D,Q; vec4 at(float i){ vec2 c=vec2(mod(i,6.),floor(i/6.)); vec2 u=clamp(vU,.008,.992); return texture2D(M,vec2((c.x+u.x)/6.,1.-(c.y+1.-u.y)/4.)); } void main(){ float i=floor(f); vec4 a=at(i),b=at(min(i+1.,23.)); float k=f-i; vec4 c=vec4(mix(a.rgb*a.a,b.rgb*b.a,k),mix(a.a,b.a,k)); float al=c.a; vec3 s=al>.003?c.rgb/al:vec3(0); vec3 r=mix(D,H,smoothstep(.12,.98,s)); r+=F*vec3(.75,.82,1.)*(.35+.65*smoothstep(.7,.1,vU.y)); al*=smoothstep(.488,.41,length(Q.xy+(vU-.5)*Q.z*vec2(1.,.7))); gl_FragColor=vec4(r,al); }',
      { M: { value: CT[kind] }, f: { value: 0 }, F: { value: 0 }, Q: { value: new T.Vector3(x, y, w) }, H: { value: v3(hi) }, D: { value: v3(lo) } });
    var c = put(quad, m, order, x, y, w, w * .7); c.userData = Object.assign({ x: x, y: y, w: w, p: order * 1.7, v: .55, a: .02 }, o || {}); clouds.push(c); return c;
  }

  /* 비 · 눈 · 안개 */
  var fall = put(quad, mat(NOISE + 'uniform float t,N; uniform int K; void main(){ vec2 p=vU*2.-1.; float r=length(p); if(r>1.) discard; float a=0.; vec3 c=vec3(.8,.88,1.);' +
    'if(K==1){ for(int i=0;i<4;i++){ float z=float(i),s=15.+z*8.; vec2 q=vec2((p.x+p.y*.09)*s+z*5.3,p.y*(1.5+z*.35)+t*(3.3-z*.45)); float col=floor(q.x),o=h2(vec2(col,z)); q.y+=o*9.; float id=h2(vec2(col,floor(q.y)+z*31.)); float fy=fract(q.y),fx=abs(fract(q.x)-.5); float ln=.1+.17*o; a+=step(.4,id)*smoothstep(.17,.02,fx)*smoothstep(0.,.02,fy)*smoothstep(ln,.02,fy)*(.72-z*.13); } a*=smoothstep(.36,.12,p.y); }' +
    'else if(K==2){ for(int i=0;i<4;i++){ float z=float(i),s=4.2+z*2.; vec2 q=p*s+vec2(sin(t*.5+z*2.+p.y*2.)*.35,t*(1.15-z*.1)+z*7.); vec2 id=floor(q); vec2 o=vec2(h2(id+z),h2(id+9.+z))*.6+.2; float d=length(fract(q)-o),R=.06+.1*h2(id+4.); a+=step(.35,h2(id+2.))*smoothstep(R,R*.25,d)*(1.-z*.16); } a*=smoothstep(.42,.16,p.y); c=vec3(.97,.98,1.); }' +
    'else { float f=0.; for(int i=0;i<3;i++){ float z=float(i); f+=smoothstep(.34,.72,fb(vec3(p.x*(1.3+z*.5)+t*(.09+z*.05)*(z==1.?-1.:1.),p.y*(3.4+z)+z*4.,t*.05+z*8.)))*(.55-z*.08); } a=clamp(f,0.,1.)*smoothstep(1.,.35,abs(p.y+.12)); c=mix(vec3(.60,.67,.76),vec3(.93,.95,.97),f); }' +
    'c*=mix(1.,.45,N); gl_FragColor=vec4(c,clamp(a,0.,1.)*smoothstep(1.,.82,r)); }', { t: { value: 0 }, N: { value: 0 }, K: { value: 1 } }), 24, 0, 0, .97);
  /* 번개: 갈라지는 줄기를 그려 두고 이따금 비춤 */
  var bt = (function () { var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d'), s = 11; function R() { s = s * 16807 % 2147483647; return s / 2147483647; }
    function go(px, py, a, len, w) { x.beginPath(); x.moveTo(px, py); var n = 0; while (n < len && py < 500) { var L = 12 + R() * 20; a += (R() - .5) * 1.1; a = a * .8 + Math.PI / 2 * .2; px += Math.cos(a) * L; py += Math.sin(a) * L; x.lineTo(px, py); n += L; if (w > 2.2 && R() > .72) { x.lineWidth = w; x.stroke(); go(px, py, a + (R() > .5 ? .8 : -.8), len * .32, w * .45); x.beginPath(); x.moveTo(px, py); } } x.lineWidth = w; x.stroke(); }
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.shadowColor = '#7FA8FF'; x.shadowBlur = 26; go(250, 20, Math.PI / 2, 520, 4.6); return new T.CanvasTexture(c); })();
  var bolt = put(quad, new T.MeshBasicMaterial({ map: bt, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), 19, .03, -.19, .5);

  /* 유리: 가장자리 빛, 위쪽에 맺힌 빛, 아래쪽의 되비침 */
  var glass = put(sph, mat('void main(){ vec3 n=normalize(vN),v=normalize(-vP); float m=max(dot(n,v),0.),f=pow(1.-m,3.2); float ang=atan(n.y,n.x)-2.3; float arc=smoothstep(.055,.0,abs(length(n.xy)-.84))*smoothstep(.62,.1,abs(ang)); float win=arc*.8+smoothstep(.34,.0,length((n.xy-vec2(-.46,.60))*vec2(1.,1.7)))*.22;' +
    'float low=smoothstep(.12,.0,abs(length(n.xy-vec2(-.05,.08))-.93))*smoothstep(.1,-.8,n.y+n.x*-.4); vec3 c=mix(vec3(.45,.68,1.),vec3(1.,.62,.34),smoothstep(-.7,.8,n.x-n.y*.6))*f*.95; c+=vec3(.95,.98,1.)*win*.5; c+=vec3(.7,.85,1.)*low*.28; float e=smoothstep(0.,.05,m); gl_FragColor=vec4(c*e,max(c.r,max(c.g,c.b))*.75*e); }', { z: { value: 0 } }, PRE), 30, 0, 0, .5);

  var st = 0, kind = 'part', dark = false;
  function weather(k, night) {
    kind = k; dark = !!night; clouds.forEach(function (c) { to.remove(c); c.material.dispose(); }); clouds = [];
    var clear = k === 'sun', part = k === 'part', U = sky.material.uniforms, see = clear || part, lit = phase();
    U.A.value.copy(v3(night ? (see ? '#050B1E' : '#0A101C') : clear ? '#164A94' : part ? '#1F5AA6' : k === 'snow' ? '#6F8299' : k === 'fog' ? '#7C8A99' : k === 'cloud' ? '#53708F' : k === 'storm' ? '#1C2533' : '#35465A'));
    U.B.value.copy(v3(night ? (see ? '#1B2F58' : '#263246') : see ? '#8FBCE6' : k === 'snow' ? '#C9D4DF' : k === 'fog' ? '#C3CBD2' : k === 'cloud' ? '#B9C8D6' : k === 'storm' ? '#4A586B' : '#7E92A6'));
    U.S.value = night ? (see ? 1 : .25) : 0;
    var x = part ? .13 : 0, y = part ? .13 : 0, s = night ? (part ? .235 : .32) : part ? .15 : .19;
    sun.visible = halo.visible = see && !night; moon.visible = mglow.visible = see && !!night;
    sun.position.set(x, y, 0); halo.position.set(x, y, 0); sun.scale.setScalar(s); halo.scale.setScalar(s * 8); moon.position.set(x, y, 0); mglow.position.set(x, y, 0); moon.scale.setScalar(s); mglow.scale.setScalar(s * 6); mglow.material.uniforms.K.value = .25 + lit;
    U.P.value.set(x * 2, y * 2); if (night) U.G.value.set(.05, .07, .12).multiplyScalar(see ? lit : 0); else U.G.value.set(.55, .42, .22).multiplyScalar(see ? 1 : 0);
    var W = night ? ['#8E9DBC', '#0E1526'] : ['#FFFFFF', '#5F6F86'], D = night ? ['#5C6880', '#070B14'] : k === 'storm' ? ['#8792A3', '#141A25'] : ['#C3CCD8', '#3A4656'];
    if (part) { cloud(0, -.07, -.13, .74, 20, W[0], W[1]); cloud(1, .24, -.27, .4, 21, W[0], W[1], { v: .4, a: .03 }); }
    else if (k === 'cloud') { cloud(1, .13, .13, .66, 18, D[0], D[1], { v: .35, a: .035 }); cloud(1, -.16, -.02, .66, 20, W[0], W[1]); cloud(0, .12, -.2, .62, 21, W[0], W[1], { v: .42, a: .03 }); }
    else if (k === 'fog') cloud(1, 0, .1, .8, 18, W[0], W[1], { v: .3 });
    else if (!clear) { cloud(1, .12, .2, .74, 18, D[0], D[1], { v: .35, a: .03 }); cloud(1, -.08, .1, .84, 20, k === 'snow' ? W[0] : D[0], k === 'snow' ? W[1] : D[1]); }
    fall.visible = k === 'rain' || k === 'storm' || k === 'snow' || k === 'fog'; fall.material.uniforms.K.value = k === 'snow' ? 2 : k === 'fog' ? 3 : 1; fall.material.uniforms.N.value = night ? 1 : 0; bolt.visible = k === 'storm';
  }
  function draw(t, on) {
    st = t; sky.material.uniforms.t.value = sun.material.uniforms.t.value = halo.material.uniforms.t.value = fall.material.uniforms.t.value = t;
    halo.material.uniforms.K.value = 1 + (on || 0) * .35 + Math.sin(t * .8) * .04; sun.rotation.y = t * .05; moon.rotation.set(Math.sin(t * .21) * .05, -Math.PI / 2 + Math.sin(t * .3) * .1, -.12);   /* 사진의 한가운데(앞면)가 우리를 봄 */
    var b = 0; if (kind === 'storm') { var u = t % 5.2; b = u < .5 ? Math.exp(-u * 7) + (u > .22 ? Math.exp(-(u - .22) * 9) * .7 : 0) : 0; bolt.material.opacity = Math.min(1, b * 1.3); bolt.scale.x = Math.floor(t / 5.2) % 2 ? -.5 : .5; }   /* 5초에 한 번, 두 번 깜빡임 */
    clouds.forEach(function (c) { var d = c.userData; c.material.uniforms.f.value = 11.5 - Math.cos(t * d.v * .5 + d.p) * 11.4; c.material.uniforms.F.value = b * .5; c.position.x = d.x + Math.sin(t * .17 + d.p) * d.a; c.position.y = d.y + Math.sin(t * .4 + d.p) * .006; c.material.uniforms.Q.value.set(c.position.x, c.position.y, d.w); });
  }
  weather('part', false); return { weather: weather, draw: draw, glass: glass, cut: to };
};
