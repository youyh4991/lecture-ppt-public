/* 소방차 도장과 표지. ref3d · device3d · city3d 가 같이 씁니다.
   근거: 소방장비 기본규격 「소방차 도장 및 표지」 KFS-1-0006-2023-01 (소방청 누리집)
     색(10쪽 · 37쪽의 유사색상), 옆면 · 앞면 마름모 무늬(13쪽 그림 1 · 2), 뒷면 사선 무늬(14 · 15쪽), 차종별 자리(16 ~ 36쪽), 구급차(38 ~ 53쪽)
   「119」 글자는 규격의 로고 도안을 그대로 옮긴 것이 아니라 비슷하게 기울인 글자입니다. */
window.Livery = (function () {
  'use strict';
  var C = { orange: '#FA4616', lit: '#FF641C', yg: '#CEDC00', logoRed: '#8A0715', grey: '#4C4A44', red: '#C70019', green: '#DAE11B' };
  /* lit: 조명과 색 보정을 거친 뒤 orange 에 가깝게 보이도록 밝힌 값 (city3d) */
  /* 마름모 무늬: 두 줄, 한 조각은 정삼각형 여덟 개, 형광연두와 적색을 엇갈리게. (x, y) 왼쪽 위 */
  function rhombus(g, x, y, w, h) {
    var r = h / 2, t = r / Math.sqrt(3), cw = 4 * r * 2 / Math.sqrt(3), i, k;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    for (k = 0; k < 2; k++) for (i = -2; i * cw < w + cw; i++) {
      var y0 = y + k * r, a = x + i * cw + (1 - k) * t; g.fillStyle = (i + k) & 1 ? C.red : C.green;
      g.beginPath(); g.moveTo(a + t, y0); g.lineTo(a + t + cw + 1, y0); g.lineTo(a + cw + 1, y0 + r); g.lineTo(a, y0 + r); g.closePath(); g.fill();
    }
    g.restore();
  }
  /* 뒷면 사선 무늬: 가운데에서 양쪽으로 45도 내려감. mm = 한 색의 폭(규격 100mm)을 그림 점으로 바꾼 값, cx = 가운데 */
  function chevron(g, x, y, w, h, mm, cx) {
    var p = mm * Math.SQRT2, c = cx == null ? x + w / 2 : cx, far = Math.max(c - x, x + w - c), n = Math.ceil((h + far) / p) + 1, i;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    for (i = -n; i <= n; i++) {
      var b = y + h - i * p; g.fillStyle = i & 1 ? C.red : C.green;   // 꼭대기 b, 두께 p
      g.beginPath(); g.moveTo(c, b - p); g.lineTo(c + far, b - p + far); g.lineTo(c + far, b + far + 1); g.lineTo(c, b + 1); g.lineTo(c - far, b + far + 1); g.lineTo(c - far, b - p + far); g.closePath(); g.fill();
    }
    g.restore();
  }
  /* 기울인 「119」. (x, y) 가운데, s = 글자 크기, base = 바탕색(아래 가는 줄 두 개를 냄) */
  function logo(g, x, y, s, color, base) {
    g.save(); g.translate(x, y); g.transform(1.12, 0, -.38, 1, 0, 0); g.font = '900 ' + s + 'px "Pretendard Variable", "Pretendard", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText('119', 0, 0);
    if (base) { g.fillStyle = base; [.2, .27].forEach(function (d) { g.fillRect(-s, s * d, s * 2, s * .022); }); }
    g.restore();
  }
  return { C: C, rhombus: rhombus, chevron: chevron, logo: logo };
})();
