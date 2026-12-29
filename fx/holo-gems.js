/* 첫 화면의 입체 다각형: 빛나는 모서리를 가진 유리 결정들. fx/gate3d.html 이 부름.
   쓰는 법: var g = HoloGems(THREE, 장면); g.draw(초, 커짐 0 ~ 1). 기본 재질의 셰이더를 갈아 끼우는 방식은 sky-orb.js 와 같음 */
window.HoloGems = function (T, scene) {
  'use strict';
  var Geo = Object.getPrototypeOf(T.SphereGeometry), Att = new T.PlaneGeometry(1, 1).attributes.position.constructor, P = (1 + Math.sqrt(5)) / 2, all = [];
  function V(a) { return new T.Vector3(a[0], a[1], a[2]); }
  /* 꼭짓점들의 볼록 껍질에서 면을 찾음(같은 평면의 점을 한 면으로). 면마다 가운데에서 부채꼴로 나누고, c = 가운데 1 · 모서리 0 */
  function solid(pts) {
    var v = pts.map(V), m = Math.max.apply(0, v.map(function (p) { return p.length(); })); v.forEach(function (p) { p.multiplyScalar(1 / m); });
    var pos = [], c = [], nor = [], done = {};
    for (var i = 0; i < v.length; i++) for (var j = i + 1; j < v.length; j++) for (var k = j + 1; k < v.length; k++) {
      var n = v[j].clone().sub(v[i]).cross(v[k].clone().sub(v[i])); if (n.length() < 1e-5) continue; n.normalize(); var d = n.dot(v[i]); if (d < 0) { n.multiplyScalar(-1); d = -d; }
      var on = [], ok = true; for (var q = 0; q < v.length; q++) { var e = n.dot(v[q]) - d; if (e > 1e-4) { ok = false; break; } if (e > -1e-4) on.push(q); } var id = on.join(); if (!ok || done[id]) continue; done[id] = 1;
      var o = new T.Vector3(); on.forEach(function (q) { o.add(v[q]); }); o.multiplyScalar(1 / on.length); var x = v[on[0]].clone().sub(o).normalize(), y = n.clone().cross(x);
      on.sort(function (a, b) { var A = v[a].clone().sub(o), B = v[b].clone().sub(o); return Math.atan2(A.dot(y), A.dot(x)) - Math.atan2(B.dot(y), B.dot(x)); });
      on.forEach(function (q, r) { [o, v[q], v[on[(r + 1) % on.length]]].forEach(function (p, s) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); c.push(s ? 0 : 1, 0); }); });
    }
    var g = new Geo(); g.setAttribute('position', new Att(pos, 3)); g.setAttribute('normal', new Att(nor, 3)); g.setAttribute('uv', new Att(c, 2)); return g;
  }
  var VS = 'varying vec3 vN,vP,vO; varying float vC; void main(){ vC=uv.x; vO=position; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }';
  function mat(fs, u, side) {
    var m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: side, blending: 5, blendSrc: 201, blendDst: 205, blendSrcAlpha: 201, blendDstAlpha: 205 });   /* 빛은 더하고 바탕은 조금 가림 */
    m.onBeforeCompile = function (s) { s.vertexShader = VS; s.fragmentShader = 'varying vec3 vN,vP,vO; varying float vC;' + fs; Object.assign(s.uniforms, u); }; m.customProgramCacheKey = function () { return fs; }; return m;
  }
  /* 유리: 면마다 다른 되비침, 가장자리 빛, 모서리의 가는 빛줄과 번짐, 면 안쪽의 얇은 회로선 */
  var GLASS = 'uniform vec3 A,B; uniform float t,K,F; float bx(vec2 p,vec2 b){ vec2 d=abs(p)-b; return smoothstep(.09,-.09,max(d.x,d.y)); } void main(){ vec3 v=normalize(-vP),n=normalize(vN)*F; float m=abs(dot(n,v)),f=pow(1.-m,2.4); vec3 r=reflect(-v,n);' +
    'float sky=bx(r.xy-vec2(-.35,.62),vec2(.34,.17))*.95+bx(r.xy-vec2(.66,.1),vec2(.1,.5))*.6+smoothstep(-.2,-1.,r.y)*.16; vec3 tint=mix(A,B,smoothstep(-.8,.8,r.x+r.y*.6+sin(t*.4+vO.y*2.)*.2));' +
    'float w=fwidth(vC),px=clamp(.16/w,.25,1.),e=smoothstep(w*1.25,w*.2,vC)*px,g=exp(-vC*9.),ln=smoothstep(w*1.1,0.,abs(vC-.34))*.3*smoothstep(.12,.04,w); float run=.55+.45*sin(atan(vO.y,vO.x)*2.+vO.z*3.-t*1.6);' +
    'vec3 c=tint*(.10+f*.38)+mix(tint,vec3(1.),.55)*sky*.34+mix(tint,vec3(1.),.22)*e*.72+tint*g*.24*run+tint*ln*run; c*=K*(F>0.?1.:.3); float a=(.30+f*.25+sky*.25+e*.45)*K*(F>0.?1.:.5); gl_FragColor=vec4(c,clamp(a,0.,.9)); }';
  var CORE = 'uniform vec3 A,B; uniform float t,K,F; void main(){ float m=abs(dot(normalize(vN),normalize(-vP))),w=fwidth(vC),e=smoothstep(w*1.6,0.,vC); vec3 c=mix(A,vec3(1.,.93,.80),pow(m,5.)*.6)*(.4+.6*m)*(.88+.12*sin(t*2.1)); c+=A*e*.3; gl_FragColor=vec4(c*K,.85*K); }';
  function col(h) { var c = new T.Color(h); c.convertLinearToSRGB(); return new T.Vector3(c.r, c.g, c.b); }
  function gem(geo, x, y, z, s, a, b, spin, order, core, k) {
    var g = new T.Group(), u = { A: { value: col(a) }, B: { value: col(b) }, t: { value: 0 }, K: { value: k || 1 }, F: { value: 1 } }, bu = Object.assign({}, u, { F: { value: -1 } }), M = [[geo, mat(GLASS, bu, 1), 1, order]];
    if (core) M.push([core[0], mat(CORE, Object.assign({}, u, { A: { value: col(core[2]) } }), 0), core[1], order + 1]); M.push([geo, mat(GLASS, u, 0), 1, order + 2]);
    M.forEach(function (o, i) { var h = new T.Mesh(o[0], o[1]); h.scale.setScalar(o[2]); h.renderOrder = o[3]; g.add(h); if (core && i === 1) g.userData.core = h; });
    g.position.set(x, y, z); g.scale.setScalar(s); Object.assign(g.userData, { x: x, y: y, s: s, spin: spin, u: u, p: x * 3 + y }); scene.add(g); all.push(g); return g;
  }
  var S = [-1, 1], ico = [], dod = [], oct = [[1, 0, 0], [-1, 0, 0], [0, 1.45, 0], [0, -1.45, 0], [0, 0, 1], [0, 0, -1]], hex = [], cut = [], tet = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  S.forEach(function (a) { S.forEach(function (b) { ico.push([0, a, b * P], [a, b * P, 0], [b * P, 0, a]); dod.push([0, a / P, b * P], [a / P, b * P, 0], [b * P, 0, a / P]); S.forEach(function (c) { dod.push([a, b, c]); }); cut.push([a, b, 0], [a, 0, b], [0, a, b]); }); });
  for (var i = 0; i < 6; i++) { var q = i * Math.PI / 3; hex.push([Math.cos(q) * .62, .78, Math.sin(q) * .62], [Math.cos(q) * .62, -.78, Math.sin(q) * .62]); } hex.push([0, 1.3, 0], [0, -1.3, 0]);
  var gI = solid(ico), gD = solid(dod), gO = solid(oct), gH = solid(hex), gC = solid(cut), gT = solid(tet);
  gem(gD, 1.3, 2.74, -.2, .26, '#6FB8FF', '#C9A6FF', [.21, .3, .07], 40, [gI, .46, '#FF8A3C']);            /* 오른쪽 위: 십이면체 안의 빛나는 이십면체 */
  gem(gH, -1.2, 1.12, .1, .3, '#FFB27A', '#FF7FA0', [.05, .42, .04], 44, [gO, .4, '#FFC46B']);           /* 왼쪽: 육각 결정 */
  gem(gC, 1.27, 1.2, .15, .21, '#7FE3E0', '#7FA8FF', [.3, .2, .11], 48);                                /* 오른쪽 가운데: 깎은 정육면체 */
  gem(gO, -1.3, 1.95, -.3, .14, '#8CC4FF', '#D7B8FF', [.1, .5, 0], 52);
  gem(gI, 1.34, .5, -.1, .13, '#FFB27A', '#FFD98A', [.4, .25, .1], 55);
  gem(gT, -1.02, .46, .25, .13, '#7FE3E0', '#8CC4FF', [.35, .4, .2], 58);
  /* 허리 둘레를 도는 작은 조각들: 뒤로 가면 대원에 가려짐(대원 그림보다 먼저 그림) */
  var bits = []; for (i = 0; i < 9; i++) { var o = gem([gO, gT, gC][i % 3], 0, 0, 0, .036 + (i % 3) * .01, i % 2 ? '#FFB27A' : '#8CC4FF', i % 2 ? '#FFE0A8' : '#C9A6FF', [.8 + i % 3 * .3, 1, .2], 60, null, 1); o.userData.ring = i / 9 * Math.PI * 2; bits.push(o); }
  return { draw: function (t, on) {
    all.forEach(function (g) { var u = g.userData, s = u.spin; u.u.t.value = t; g.rotation.set(t * s[0] + u.p, t * s[1], t * s[2]); if (u.core) u.core.rotation.set(-t * .6, -t * .8, 0);
      if (u.ring !== undefined) { var a = u.ring + t * .22, z = Math.sin(a); g.position.set(.38 + Math.cos(a) * .92, 1.28 + Math.sin(a * 2 + u.ring) * .05 - z * .1, z * .55); g.children.forEach(function (m, i) { m.renderOrder = z < 0 ? -3 + i : 60 + i; }); u.u.K.value = z < 0 ? .6 : 1; }
      else { g.position.y = u.y + Math.sin(t * .7 + u.p) * .04; g.scale.setScalar(u.s * (1 + (on || 0) * .14)); } });
  } };
};
