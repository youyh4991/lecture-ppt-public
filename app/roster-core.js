/* 명단으로 만들기의 판단 부분: 붙여 넣은 명단에서 이름 · 소속 · 계급 칸을 알아본다 (roster.html, 시험 node tools/dev/roster_test.js) */
(function (root) {
  'use strict';
  var FIELDS = [['name', '이름'], ['org', '소속'], ['rank', '계급 · 직위'], ['no', '번호'], ['birth', '생년월일']];
  var HEAD = {
    name: /^(성명|이름|교육생|수강생|교육생명|수강생명|대상자|참석자|성명한글)$/, org: /^(소속|소속기관|기관|기관명|관서|소속관서|부서|소속부서|회사|업체명|학교|소방서)$/,
    rank: /^(계급|직급|직위|직책|직급직위|직위직급|계급직급|직급계급)$/, no: /^(번호|연번|순번|교번|학번|no|no\.)$/i, birth: /^(생년월일|생일)$/
  };
  var RANK = /^(지방)?(소방(사|교|장|위|경|령|정|준감|감|정감|총감)(시보)?|주무관|주사보?|서기보?|사무관|서기관|팀장|과장|센터장|대장|부장|대리|사원|교수|강사|학생|교관|소장|이사|대표)$/;
  function flat(s) { return String(s).replace(/[\s()（）·・\/]/g, ''); }
  function isDate(s) { return /^(19|20)?\d{2}[.\-\/년]\s*\d{1,2}[.\-\/월]\s*\d{1,2}[.일]?$/.test(s) || /^(19|20)\d{6}$/.test(s); }
  function isName(s) { s = s.replace(/\s/g, ''); return /^[가-힣]{2,4}$/.test(s) && !RANK.test(s); }

  /* 줄과 칸 나누기. 엑셀에서 복사한 글은 칸이 탭이고, 칸 안에 줄바꿈이 있으면 따옴표로 묶여 온다 */
  function split(text) {
    text = String(text).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
    var d = text.indexOf('\t') >= 0 ? '\t' : text.indexOf(',') >= 0 ? ',' : '';
    if (!d) {
      var L = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      return L.map(function (l) { var t = l.split(/\s+/); if (t.length > 1 && t.every(function (x) { return x.length === 1; })) return [t.join('')]; return /\s{2,}/.test(l) ? l.split(/\s{2,}/) : t; });
    }
    var rows = [[]], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell && text.indexOf('"', i + 1) > 0) q = true;
      else if (c === d) { rows[rows.length - 1].push(cell); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
      else cell += c;
    }
    rows[rows.length - 1].push(cell);
    return rows.map(function (r) { return r.map(function (x) { return x.replace(/\s+/g, ' ').trim(); }); }).filter(function (r) { return r.some(Boolean); });
  }

  function guess(rows, n) {
    var map = {}, left = [], c;
    function share(c, f) { var v = rows.map(function (r) { return r[c] || ''; }).filter(Boolean); return v.length ? v.filter(f).length / v.length : 0; }
    for (c = 0; c < n; c++) left.push(c);
    function take(k, f, min) { var best = -1, b = min; left.forEach(function (c) { var s = share(c, f); if (s > b) { b = s; best = c; } }); if (best >= 0) { map[k] = best; left.splice(left.indexOf(best), 1); } }
    take('rank', function (x) { return RANK.test(flat(x)); }, .5);
    take('birth', isDate, .5);
    take('name', isName, .5);
    take('no', function (x) { return /^\d{1,6}$/.test(x); }, .8);
    take('org', function (x) { return /[가-힣A-Za-z]/.test(x) && !/^\d{2,3}-\d{3,4}-\d{4}$/.test(x) && x.indexOf('@') < 0; }, .5);
    if (map.name === undefined && n === 1) { map = { name: 0 }; }
    return map;
  }

  function parse(text) {
    var rows = split(text), n = 0, head = -1, map = {}, cols = [], i;
    for (i = 0; i < Math.min(rows.length, 8) && head < 0; i++) if (rows[i].some(function (x) { return HEAD.name.test(flat(x)); })) head = i;
    if (head >= 0) {
      cols = rows[head].slice();
      cols.forEach(function (x, c) { for (var k in HEAD) if (map[k] === undefined && HEAD[k].test(flat(x))) { map[k] = c; break; } });
      rows = rows.slice(head + 1).filter(function (r) { return !HEAD.name.test(flat(r[map.name] || '')); }); /* 쪽마다 되풀이된 머리줄도 뺀다 */
    }
    rows.forEach(function (r) { n = Math.max(n, r.length); }); n = Math.max(n, cols.length);
    if (head < 0) map = guess(rows, n);
    for (i = 0; i < n; i++) if (!cols[i]) cols[i] = (i + 1) + '번째 칸';
    return { rows: rows, cols: cols, map: map, head: head >= 0 };
  }

  /* 칸 고르기(map)대로 사람마다 한 줄. 이름이 빈 줄과 합계 줄은 빼고, 볼 곳을 알려 준다 */
  function people(p, map) {
    var list = [], skip = 0, seen = {}, dup = [], odd = [];
    p.rows.forEach(function (r) {
      var o = {}; FIELDS.forEach(function (f) { o[f[0]] = map[f[0]] >= 0 ? (r[map[f[0]]] || '') : ''; });
      if (/^([가-힣]\s)+[가-힣]$/.test(o.name)) o.name = o.name.replace(/\s/g, '');
      if (!o.name || /^(합계|총계|소계|계|이하여백|이하빈칸)$/.test(flat(o.name))) { skip++; return; }
      var k = o.name + '|' + o.org + '|' + o.rank + '|' + o.birth; if (seen[k]) { if (dup.indexOf(o.name) < 0) dup.push(o.name); } seen[k] = 1;
      if (/\d|@/.test(o.name) || o.name.length > 20) odd.push(o.name);
      list.push(o);
    });
    return { list: list, skip: skip, dup: dup, odd: odd };
  }
  /* 〔이름〕 같은 자리에 값을 넣는다. 값이 없으면 자리를 그대로 두고 이름을 모은다 */
  function fill(text, vals, empty) { return String(text).replace(/〔([^〔〕]{1,12})〕/g, function (m, k) { k = k.trim(); if (vals[k]) return vals[k]; if (empty && empty.indexOf(k) < 0) empty.push(k); return m; }); }
  /* 수료 번호: 시작 번호의 자릿수를 지키며 하나씩 올린다 (001 → 002, 2027-09 → 2027-10) */
  function serial(start, i) { return String(start).replace(/(\d+)(\D*)$/, function (m, d, t) { var s = String(+d + i); while (s.length < d.length) s = '0' + s; return s + t; }); }

  var API = { FIELDS: FIELDS, parse: parse, people: people, fill: fill, serial: serial };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.RosterCore = API;
})(this);
