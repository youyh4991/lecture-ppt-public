/* 두 글 견주기의 판단 부분: 문단을 짝짓고, 짝지은 문단에서 바뀐 말을 찾는다 (diff.html, 시험 node tools/dev/text_diff_test.js) */
(function (root) {
  'use strict';
  function norm(s) { return s.replace(/[\s\u00a0]+/g, ' ').trim(); }
  function paras(t) { return String(t).replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.replace(/[\t\u00a0]+/g, ' ').replace(/\s+$/, '').replace(/^\s+/, ''); }).filter(Boolean); }

  /* 가장 긴 공통 부분: 같은 것의 [왼쪽 번호, 오른쪽 번호] */
  function lcs(a, b) {
    var n = a.length, m = b.length, s = 0, e = 0, out = [], i, j;
    while (s < n && s < m && a[s] === b[s]) { out.push([s, s]); s++; }
    while (e < n - s && e < m - s && a[n - 1 - e] === b[m - 1 - e]) e++;
    var N = n - s - e, M = m - s - e, w = M + 1;
    if (N && M) {
      var T = new Uint16Array((N + 1) * w);
      for (i = N - 1; i >= 0; i--) for (j = M - 1; j >= 0; j--) T[i * w + j] = a[s + i] === b[s + j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
      for (i = 0, j = 0; i < N && j < M;) { if (a[s + i] === b[s + j]) { out.push([s + i, s + j]); i++; j++; } else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) i++; else j++; }
    }
    for (i = e; i > 0; i--) out.push([n - i, m - i]);
    return out;
  }
  /* 두 문단이 닮은 정도 0 ~ 1 (글자 두 개씩 묶어 겹치는 비율) */
  function grams(s) { s = s.replace(/\s/g, ''); var g = {}, n = 0; for (var i = 0; i < s.length - 1; i++) { var k = '_' + s.substr(i, 2); g[k] = (g[k] || 0) + 1; n++; } return { g: g, n: n, s: s }; }
  function like(a, b) { if (a.s === b.s) return 1; if (!a.n || !b.n) return 0; var c = 0; for (var k in a.g) if (b.g[k]) c += Math.min(a.g[k], b.g[k]); return 2 * c / (a.n + b.n); }

  /* 같은 문단 사이에 낀 곳: 닮은 문단끼리 순서를 지키며 짝짓는다 */
  function pair(A, B, out) {
    var n = A.length, m = B.length, i, j, w = m + 1, MIN = .38;
    if (n * m > 160000) { for (i = 0; i < n; i++) out.push([A[i], -1]); for (j = 0; j < m; j++) out.push([-1, B[j]]); return; }
    var S = new Float32Array(n * m || 1), T = new Float32Array((n + 1) * w);
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) S[i * m + j] = like(A[i].g, B[j].g);
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) { var v = S[i * m + j]; T[i * w + j] = Math.max(T[(i + 1) * w + j], T[i * w + j + 1], v >= MIN ? T[(i + 1) * w + j + 1] + v : 0); }
    for (i = 0, j = 0; i < n || j < m;) {
      if (i < n && j < m && S[i * m + j] >= MIN && T[i * w + j] === Math.fround(T[(i + 1) * w + j + 1] + S[i * m + j])) out.push([A[i++], B[j++]]);
      else if (i < n && (j >= m || T[(i + 1) * w + j] >= T[i * w + j + 1])) out.push([A[i++], -1]); else out.push([-1, B[j++]]);
    }
  }
  /* 어절마다 견주어 [글, 바뀌었나] 조각으로. 바뀐 말 사이의 빈칸도 한 덩어리로 묶는다 */
  function words(a, b) {
    var x = a.split(/\s+/), y = b.split(/\s+/), L = lcs(x, y), p = {}, q = {}; L.forEach(function (r) { p[r[0]] = 1; q[r[1]] = 1; });
    function run(w, same) { var o = []; w.forEach(function (t, i) { var c = !same[i], z = o[o.length - 1]; if (z && z[1] === c) z[0] += ' ' + t; else { if (z) { if (z[1]) o.push([' ' + t, c]); else { z[0] += ' '; o.push([t, c]); } } else o.push([t, c]); } }); return o; }
    return [run(x, p), run(y, q)];
  }

  /* 결과 줄: kind = same 그대로 · edit 고침 · add 새로 생김 · del 없어짐 · move 자리만 옮김 */
  function compare(ta, tb) {
    var a = paras(ta), b = paras(tb), L = lcs(a.map(norm), b.map(norm)), out = [], i = 0, j = 0;
    function box(s) { return { t: s, g: grams(s) }; }
    L.concat([[a.length, b.length]]).forEach(function (r) {
      var t = []; if (r[0] > i || r[1] > j) pair(a.slice(i, r[0]).map(box), b.slice(j, r[1]).map(box), t);
      t.forEach(function (x) {
        if (x[0] === -1) out.push({ kind: 'add', b: x[1].t }); else if (x[1] === -1) out.push({ kind: 'del', a: x[0].t });
        else { var w = words(x[0].t, x[1].t); out.push({ kind: 'edit', a: x[0].t, b: x[1].t, wa: w[0], wb: w[1] }); }
      });
      if (r[0] < a.length || r[1] < b.length) out.push({ kind: 'same', a: a[r[0]], b: b[r[1]] }); i = r[0] + 1; j = r[1] + 1;
    });
    /* 지운 문단이 다른 자리에 그대로 있으면 옮긴 것 */
    var gone = {}; out.forEach(function (o) { if (o.kind === 'del' && norm(o.a).length > 5) (gone[norm(o.a)] = gone[norm(o.a)] || []).push(o); });
    out.forEach(function (o) { var g = o.kind === 'add' && gone[norm(o.b)]; if (g && g.length) { g.shift().move = true; o.move = true; } });
    var n = { same: 0, edit: 0, add: 0, del: 0, move: 0 }; out.forEach(function (o) { if (o.move) { if (o.kind === 'add') n.move++; } else n[o.kind]++; });
    return { rows: out, n: n };
  }
  var API = { compare: compare, paras: paras };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.TextDiff = API;
})(this);
