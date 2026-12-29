/* 첫 화면에 떠다니는 입체 소방마크 · 새매 · 구급차 · 펌프차 · 소방호스. fx/gate3d.html 이 부름.
   구급차 · 펌프차는 실사 그림을 깊이만큼 구부린 판(float-amb · float-pump.json, tools/make_float_photos.py)이라 한 바퀴 돌리지 않고 좌우로 조금만 돌림. 호스는 모형(float-hose.json, tools/make_float_models.js). 반사광은 app/vendor/room-env.js.
   새매는 강사님이 평면(2D)으로 정함: 돌리지 않고 떠 있기만 함.
   소방마크와 새매의 도안은 실제 표장(assets/ui/fire-mark.webp, 복제 규칙 별표)이고, tools/make_mark_relief.py 가 만든 그림을 씀. 모양과 글자를 고치지 않음.
   쓰는 법: var m = Mark3D(THREE, 장면, 그림 폴더, 그림이 오면 부를 것, 렌더러); m.draw(초, 커짐 0 ~ 1)
   앞면 + 뒷면(뒤에서도 글자가 바로 보임) + 사이를 채우는 얇은 판(테두리 두께) */
window.Mark3D = function (T, scene, base, ready, R) {
  'use strict';
  var quad = new T.PlaneGeometry(2, 2), left = 3, all = [], TH = .17, SL = 13;
  function tex(f) { var c = document.createElement('canvas'), i = new Image(); c.width = c.height = 1; var t = new T.CanvasTexture(c); t.anisotropy = 8; i.onload = function () { t.dispose(); t.image = i; t.needsUpdate = true; if (!--left) { all.forEach(function (g) { g.visible = true; }); if (ready) ready(); } }; i.src = base + f; return t; }
  var mk = [tex('mark-map.webp'), tex('mark-nor.webp')], hk = tex('hawk-map.webp');
  var VS = 'varying vec2 vU; varying vec3 X,Y,Z,vP; void main(){ vU=uv; X=normalMatrix*vec3(1,0,0); Y=normalMatrix*vec3(0,1,0); Z=normalMatrix*vec3(0,0,1); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }';
  /* 둘레의 빛: 위의 밝은 조명, 옆의 노을빛, 아래의 어두운 바닥 */
  var ENV = 'float bx(vec2 p,vec2 b,float s){ vec2 d=abs(p)-b; return smoothstep(s,-s,max(d.x,d.y)); } vec3 env(vec3 r,float s){ vec3 c=mix(vec3(.10,.11,.15),vec3(.44,.50,.62),smoothstep(-.7,.9,r.y)); c+=vec3(1.,.97,.92)*bx(r.xy-vec2(-.3,.66),vec2(.5,.15),s)*1.5; c+=vec3(1.,.62,.32)*bx(r.xy-vec2(.8,.0),vec2(.12,.6),s)*.9; c+=vec3(.45,.65,1.)*bx(r.xy-vec2(-.86,-.1),vec2(.08,.5),s)*.6; return c; }';
  var FACE = 'uniform sampler2D M,N; varying vec2 vU; varying vec3 X,Y,Z,vP;' + ENV + 'void main(){ vec4 q=texture2D(M,vU); if(q.a<.02) discard; vec3 n0=texture2D(N,vU).xyz; vec2 b=(n0.xy*255.-128.)/60.; vec3 n=normalize(X*b.x*.9+Y*b.y*.9+Z),v=normalize(-vP),r=reflect(-v,n); float m=max(dot(n,v),0.),f=pow(1.-m,4.); vec3 L=normalize(vec3(-.35,.75,.7));' +
    'float d=max(dot(n,L),0.); vec3 metal=q.rgb*env(r,.28)*1.25; vec3 en=q.rgb*(.42+.72*d)+env(normalize(reflect(-v,normalize(Z+(n-Z)*.35))),.12)*(.07+.5*f); vec3 c=mix(en,metal,n0.z); c+=vec3(1.,.96,.88)*pow(max(dot(r,L),0.),38.)*.5; gl_FragColor=vec4(c,q.a); }';
  var EDGE = 'uniform sampler2D M; uniform float k; uniform vec3 C; varying vec2 vU; varying vec3 X,Y,Z,vP;' + ENV + 'void main(){ float a=texture2D(M,vU).a; if(a<.4) discard; vec2 p=normalize(vU-.5+1e-4); vec3 n=normalize(X*p.x+Y*p.y),v=normalize(-vP); gl_FragColor=vec4(C*env(reflect(-v,n),.3)*k,1.); }';
  function mat(fs, u) { var m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: 2 }); m.onBeforeCompile = function (s) { s.vertexShader = VS; s.fragmentShader = fs; Object.assign(s.uniforms, u); }; m.customProgramCacheKey = function () { return fs; }; return m; }
  function mark(P, x, y, z, s, order, sp, ph) {
    var g = new T.Group(), L = [], fm = mat(FACE, { M: { value: P[0] }, N: { value: P[1] } }); fm.side = 0;
    for (var i = 0; i < SL; i++) { var z0 = (i / (SL - 1) - .5) * TH, h = new T.Mesh(quad, mat(EDGE, { M: { value: P[0] }, C: { value: new T.Vector3(.74, .76, .82) }, k: { value: .62 + .5 * Math.sin(i / (SL - 1) * Math.PI) } })), e = 1 - Math.pow(Math.abs(z0 / TH * 2), 3) * .012; h.position.z = z0; h.scale.set(e, e, 1); g.add(h); L.push(h); }
    var a = new T.Mesh(quad, fm), b = new T.Mesh(quad, fm); a.position.z = TH / 2 + .002; b.position.z = -TH / 2 - .002; b.rotation.y = Math.PI; g.add(a, b);
    g.position.set(x, y, z); g.scale.setScalar(s); g.visible = false; g.userData = { x: x, y: y, z: z, s: s, o: order, sp: sp, ph: ph, L: L, a: a, b: b }; scene.add(g); all.push(g);
  }
  mark(mk, -.52, 1.42, .3, .36, 70, .34, 0);             /* 가운데 고리 안: 큰 소방마크 */
  mark(mk, -.3, .5, .5, .13, 130, .6, 4.1);              /* 아래: 작은 소방마크 */
  /* 오른쪽 어깨 옆: 새매 (평면) */
  hk.colorSpace = T.SRGBColorSpace; var hawk = new T.Mesh(quad, new T.MeshBasicMaterial({ map: hk, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); hawk.renderOrder = 90; hawk.visible = false; scene.add(hawk); all.push(hawk);
  /* 구급차 · 펌프차 · 소방호스 */
  var Geo = Object.getPrototypeOf(T.SphereGeometry), Att = new T.PlaneGeometry(1, 1).attributes.position.constructor, cars = [], env = null;
  function bytes(t) { var b = atob(t), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
  function part(m) {
    var g = new Geo(), f = function (a, k) { var o = new Float32Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] / k; return o; };
    g.setAttribute('position', new Att(f(new Int16Array(bytes(m.p)), 32767), 3)); g.setAttribute('normal', new Att(f(new Int8Array(bytes(m.n)), 127), 3)); if (m.u) g.setAttribute('uv', new Att(new Float32Array(bytes(m.u)), 2)); g.setIndex(Array.from(new Uint16Array(bytes(m.i))));
    var dark = !m.img && (m.c >> 16) + (m.c >> 8 & 255) + (m.c & 255) < 130, w = new T.MeshStandardMaterial({ color: m.c, roughness: m.img ? .36 : dark ? .2 : Math.min(m.r, m.k ? 1 : .6), metalness: m.k, side: m.d ? 2 : 0, opacity: m.o, transparent: true, alphaTest: m.a ? .3 : 0, envMap: env, envMapIntensity: m.k ? 1.1 : .5 });
    if (m.img) { var c = document.createElement('canvas'), im = new Image(); c.width = c.height = 1; var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = m.w[0]; t.wrapT = m.w[1]; im.onload = function () { t.dispose(); t.image = im; t.needsUpdate = true; if (ready) ready(); }; im.src = m.img; w.map = t; }
    return new T.Mesh(g, w);
  }
  function car(file, x, y, z, s, order, turn, ph, tip) {
    fetch(base + file).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      if (!env) { env = RoomEnv(T, R); var a = new T.DirectionalLight('#FFF3E4', 1.25), h = new T.HemisphereLight('#DCE6FF', '#5A4334', .25); a.position.set(-2, 4, 4); scene.add(a, h); }
      var g = new T.Group(), q = new T.Group(); d.parts.forEach(function (m) { var o = part(m); o.renderOrder = order; q.add(o); }); g.add(q); g.scale.setScalar(s); g.userData = { x: x, y: y, z: z, s: s, turn: turn, ph: ph, tip: tip, q: q }; scene.add(g); cars.push(g); if (ready) ready();
    }).catch(function () { });   /* 못 받으면 그것만 빠짐 */
  }
  function photo(file, x, y, z, s, order, ph, deep) {
    fetch(base + file).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      var g = new T.PlaneGeometry(2 * d.w, 2 * d.h, d.gw, d.gh), p = g.attributes.position, Z = new Uint8Array(bytes(d.z)), c = document.createElement('canvas'), im = new Image(), t = new T.CanvasTexture(c); c.width = c.height = 1;
      for (var i = 0; i < Z.length; i++) p.setZ(i, (Z[i] / 255 - .5) * deep);
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; var o = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .04, toneMapped: false })); o.renderOrder = order; o.visible = false; o.userData = { x: x, y: y, z: z, s: s, ph: ph, photo: true }; scene.add(o); cars.push(o);
      im.onload = function () { t.dispose(); t.image = im; t.needsUpdate = true; o.visible = true; if (ready) ready(); }; im.src = d.img;
    }).catch(function () { });
  }
  photo('float-pump.json', -1.0, .74, .3, .47, 120, 0, .9);     /* 왼쪽: 앞이 가운데를 봄 */
  photo('float-amb.json', 1.12, .8, .3, .36, 121, 2.2, .8);
  car('float-hose.json', -1.14, 1.8, 0, .25, 60, .4, .35, .1);
  return { draw: function (t, on) {
    all.forEach(function (g) {
      if (g === hawk) { g.position.set(1.32, 2.02 + Math.sin(t * .8) * .045, 0); g.scale.set(.3 * (1 + (on || 0) * .12), .15 * (1 + (on || 0) * .12), 1); return; }
      /* 앞을 보고 오래 머물다가 천천히 한 바퀴 돎: 각도 = 시간 - sin(시간)꼴 */
      var u = g.userData, p = t * u.sp + u.ph, ry = p - Math.sin(p * 2) * .5 + Math.sin(t * .5) * .1;
      g.rotation.set(Math.sin(t * .6 + u.ph) * .13, ry, Math.sin(t * .43 + u.ph) * .05); g.position.set(u.x + Math.sin(t * .37 + u.ph) * .05, u.y + Math.sin(t * .8 + u.ph) * .055, u.z); g.scale.setScalar(u.s * (1 + (on || 0) * .12));
      var f = Math.cos(ry) > 0; u.L.forEach(function (h, i) { h.renderOrder = u.o + (f ? i : SL - 1 - i); }); u.a.renderOrder = u.b.renderOrder = u.o + SL;
    });
    cars.forEach(function (g) { var u = g.userData; g.position.set(u.x + Math.sin(t * .4 + u.ph) * .035, u.y + Math.sin(t * .75 + u.ph) * .05, u.z); g.scale.setScalar(u.s * (1 + (on || 0) * .1)); if (u.photo) { g.rotation.set(Math.sin(t * .47 + u.ph) * .05, Math.sin(t * .4 + u.ph) * .24, Math.sin(t * .55 + u.ph) * .025); return; } g.rotation.set(u.tip + Math.sin(t * .5 + u.ph) * .04, 0, Math.sin(t * .55 + u.ph) * .05); u.q.rotation.y = t * u.turn + u.ph; });
  } };
};
