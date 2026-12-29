/* 무거운 효과 화면(3D · 연기 · 입자)이 함께 쓰는 「끊김 줄이기」. 다른 스크립트보다 먼저 불러옵니다.
   1) 그리는 크기를 QHD(2560×1440) 넓이까지로 막음  2) 느린 컴퓨터를 알아채면 화질을 70% → 50% 로 낮추고 그 주는 기억
   3) 오래 손대지 않은 장면은 1초에 30번만 그림  4) 3D 그림자는 몇 번에 한 번만 다시 만듦 (FxSmooth.watch(렌더러))
   <html data-idle="off"> 인 화면은 3) 을 하지 않음. <html data-low="0.35"> 인 화면은 아주 느리면 거기까지 더 낮춤(글자가 3D 그림 안에 없는 화면만).
   낮춰도 빨라지지 않으면 원래 화질로 되돌립니다. 점검: 주소에 fxq=1 · 0.7 · 0.5 로 화질 고정, still=1 이면 아무것도 하지 않음 */
(function () {
  'use strict';
  var p = new URLSearchParams(location.search), noIdle = document.documentElement.dataset.idle === 'off', low = parseFloat(document.documentElement.dataset.low) || 0;
  var F = window.FxSmooth = { q: 1, fps: 0, watch: function () { }, stop: function () { } };
  if (p.get('still') === '1') return;
  var KEY = 'ryu:fxq', day = Math.floor(Date.now() / 6048e5), fix = parseFloat(p.get('fxq')), done = false, sv = null;
  try { sv = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  if (fix > 0) { F.q = Math.min(1, fix); done = true; } else if (sv && sv.d === day) { F.q = sv.q; done = !!sv.done; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ d: day, q: F.q, done: done })); } catch (e) { } }

  /* 화질: 화면들이 읽는 devicePixelRatio 를 알맞은 값으로 */
  var own = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio'), real = function () { return own && own.get ? own.get.call(window) : 1; };
  try { Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: function () { return Math.min(real(), Math.sqrt(3686400 / Math.max(1, innerWidth * innerHeight))) * F.q; } }); } catch (e) { }
  function set(q) { F.q = q; save(); dispatchEvent(new Event('resize')); }

  /* 손댄 때 */
  var touched = performance.now(), wake = function () { touched = performance.now(); };
  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'resize'].forEach(function (n) { addEventListener(n, wake, { capture: true, passive: true }); });
  var stepFn; try { Object.defineProperty(window, 'fxStep', { configurable: true, get: function () { return stepFn; }, set: function (f) { stepFn = typeof f === 'function' ? function () { wake(); return f.apply(this, arguments); } : f; } }); } catch (e) { }

  /* 그림자 */
  var rs = [], n = 0;
  F.watch = function (r) { if (r && r.shadowMap) { r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; rs.push(r); } };

  /* 그리는 때 */
  var raf = window.requestAnimationFrame.bind(window), wait = [], id = 0, on = false, drawn = 0, prev = 0, sum = 0, cnt = 0, born = performance.now(), was = 0, dead = false;
  function judge(now) {
    var d = now - prev; prev = now; if (d <= 0 || d > 1500 || now - born < 1500) return;
    sum += d; cnt++; if (sum < 1200 || cnt < 4) return;
    var avg = sum / cnt; sum = cnt = 0; F.fps = Math.round(1000 / avg); if (done || avg < 27) return;
    if (F.q > .7) { was = avg; set(.7); } else if (F.q > .5) { was = was || avg; set(.5); }
    else if (low && F.q > low && avg > 40) { F.q = low; dispatchEvent(new Event('resize')); }   // 이 화면만, 기억하지 않음
    else if (F.q < .5) return;
    else { done = true; if (was && avg > was * .9) set(1); else save(); }
    born = now - 500;
  }
  F.stop = function () { dead = true; wait = []; };   // 발표 화면이 다음 장으로 넘어갈 때 부름
  function tick(now) {
    on = false; if (dead) return; judge(now);
    if (!noIdle && now - touched > (F.q < 1 ? 12000 : 60000) && now - drawn < 30) { go(); return; }
    drawn = now; n++; if (n % (F.q < 1 ? 4 : 2) === 0) rs.forEach(function (r) { r.shadowMap.needsUpdate = true; });
    var l = wait; wait = []; l.forEach(function (w) { if (w.f) try { w.f(now); } catch (e) { setTimeout(function () { throw e; }); } });
  }
  function go() { if (!on) { on = true; raf(tick); } }
  window.requestAnimationFrame = function (f) { wait.push({ i: ++id, f: f }); go(); return id; };
  window.cancelAnimationFrame = function (i) { wait.forEach(function (w) { if (w.i === i) w.f = null; }); };
})();
