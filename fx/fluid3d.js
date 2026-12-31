/* 3D 화면의 불과 연기. 무늬를 흔들지 않고 유체 계산으로 구운 불(fx/fluid/flame.webp, 5초 150장)을 이어 보여 준다.
   Fluid3D.flame(T, uT, 씨앗) = 불꽃 재질, Fluid3D.puffs(T) = 뭉게연기 그림 네 장. 그림은 tools/make_fluid3d.py */
(function () {
  function tex(T, src, w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var t = new T.CanvasTexture(c), im = new Image(); t.generateMipmaps = false; t.minFilter = T.LinearFilter; im.onload = function () { c.getContext('2d').drawImage(im, 0, 0, w, h); t.needsUpdate = true; dispatchEvent(new Event('resize')); }; im.src = src; return t; }
  var F = null;
  window.Fluid3D = {
    flame: function (T, uT, sd) {
      F = F || tex(T, 'fluid/flame.webp', 1920, 1520); var m = new T.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false }); m.defines = { USE_UV: '' };
      m.onBeforeCompile = function (s) {
        s.uniforms.uT = uT; s.uniforms.uS = { value: sd }; s.uniforms.uF = { value: F };
        s.fragmentShader = 'uniform float uT,uS;uniform sampler2D uF;float cel(float i,vec2 p){i=mod(i,150.);vec2 c=vec2(mod(i,15.),floor(i/15.));return texture2D(uF,vec2((c.x+.03+p.x*.94)/15.,1.-(c.y+1.-(.025+p.y*.95))/10.)).g;}\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 p=vUv;if(fract(uS*.618)>.5)p.x=1.-p.x;float q=uT*27.+uS*37.,i=floor(q),v=mix(cel(i,p),cel(i+1.,p),q-i);float a=smoothstep(.10,.30,v);vec3 c=mix(vec3(.62,.07,.01),vec3(1.,.36,.05),smoothstep(.12,.40,v));c=mix(c,vec3(1.,.72,.22),smoothstep(.40,.64,v));c=mix(c,vec3(1.,.95,.74),smoothstep(.64,.92,v));diffuseColor=vec4(c,a*.96);');
      }; return m;
    },
    puffs: function (T) { return [0, 1, 2, 3].map(function (i) { var t = tex(T, 'fluid/puff.webp', 512, 512); t.repeat.set(.5, .5); t.offset.set(i % 2 * .5, i > 1 ? 0 : .5); return t; }); }
  };
})();
