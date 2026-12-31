/* 가볍게 보기: 그래픽 가속이 꺼졌거나 느린 컴퓨터에서는 첫 화면의 3D 를 멈춘 그림으로 두고, 유리처럼 흐리는 바탕을 뺍니다. (2026-12-31)
   고르기 'ryu:light' = 1 가볍게 · 0 모두 움직이게 · 없음 자동. 자동은 그래픽 장치 이름('ryu:gpu')과 첫 화면이 가장 낮은 단계까지 느려졌는지('ryu:fxs2', fx-smooth.js)로 정함.
   쓰는 동안 화면이 멈춘 횟수('ryu:jank')도 셈: 화면 이름과 숫자만 이 기기에 둠. 교안 이름은 적지 않고 어디로도 보내지 않음. 보는 곳은 smooth.html [끊김 확인].
   첫 화면의 3D(fx/gate3d.html)에서는 fx-smooth.js 보다 먼저 부릅니다. 시험: node tools/dev/ryu_light_test.js */
(function () {
  'use strict';
  var week = Math.floor(Date.now() / 6048e5), SOFT = /swiftshader|llvmpipe|softpipe|basic render|software|gdi generic/i;
  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  var L = window.RyuLight = {
    mode: function () { var m = get('ryu:light'); return m === 1 ? 'on' : m === 0 ? 'off' : 'auto'; },
    set: function (m) { put('ryu:light', m === 'on' ? 1 : m === 'off' ? 0 : null); L.apply(); },
    soft: function () { var g = get('ryu:gpu'); return !!(g && g.s); },
    slow: function () { var s = get('ryu:fxs2'); return !!(s && s.d === week && s.s >= 3); },
    on: function () { var m = L.mode(); return m === 'on' || m === 'auto' && (L.soft() || L.slow()); },
    apply: function () { document.documentElement.classList.toggle('light', L.on()); },
    /* 그래픽 장치 이름을 읽어 기억. 장치가 바뀌었으면(그래픽 가속을 켠 때) 느리다고 기억한 것을 지움 */
    note: function (gl) {
      var n = ''; try { var x = gl && gl.getExtension('WEBGL_debug_renderer_info'); n = gl ? String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''; } catch (e) { }
      var old = get('ryu:gpu'), now = { n: n, s: !gl || SOFT.test(n) };
      if (old && old.n !== n) { put('ryu:fxs2', null); put('ryu:fxq3', null); }
      put('ryu:gpu', now); L.apply(); return now;
    },
    probe: function () {
      var gl = null; try { gl = document.createElement('canvas').getContext('webgl2'); } catch (e) { }
      var r = L.note(gl); try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { } return r;
    }
  };
  L.apply(); addEventListener('storage', function (e) { if (e.key === 'ryu:light' || e.key === 'ryu:gpu') L.apply(); });

  /* 쓰는 동안 0.1초 넘게 멈춘 횟수. 연 직후 5초는 불러오는 때라 세지 않음 */
  var page = location.pathname.split('/').pop() || 'index.html', n = 0, max = 0, from = 5000;
  if (window.top !== window || !/^(index|gyoan|editor|present|notes)\.html$/.test(page) || !window.PerformanceObserver) return;
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.startTime > 5000 && e.duration >= 100) { n++; max = Math.max(max, Math.round(e.duration)); } }); }).observe({ type: 'longtask' }); } catch (e) { return; }
  function flush() {
    var now = performance.now(), sec = Math.max(0, (now - from) / 1000); from = Math.max(5000, now); if (sec < 1 && !n) return;
    var j = get('ryu:jank'); if (!j || j.d !== week) j = { d: week, p: {} };
    var o = j.p[page] || { n: 0, max: 0, sec: 0 }; o.n += n; o.max = Math.max(o.max, max); o.sec += Math.round(sec); j.p[page] = o; n = max = 0; put('ryu:jank', j);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); else from = Math.max(5000, performance.now()); });
  addEventListener('pagehide', function () { if (!document.hidden) flush(); });
})();
