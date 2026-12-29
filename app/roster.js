/* 명단으로 만들기 화면 (roster.html). 명단을 읽는 판단은 app/roster-core.js. 명단은 저장하지도 보내지도 않는다. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, C = window.RosterCore, SHOW = 4;
  var data = C.parse(''), map = {}, people = { list: [], skip: 0, dup: [], odd: [] }, kind = 'desk', val = {};
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }

  /* 글자 폭을 재서 칸에 들어가는 가장 큰 크기(mm)를 정한다 */
  var cx = document.createElement('canvas').getContext('2d');
  function wide(text, w) { cx.font = (w || 800) + ' 100px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif'; return cx.measureText(text).width / 100; }
  function fit(text, mm, max, w) { return Math.min(max, mm / Math.max(.1, wide(text, w) * 1.02)); }

  /* 한 줄로 적으면 너무 작아지는 긴 소속은 띄어 쓴 자리에서 두 줄로 나눈다 */
  function lines(t, w, max) {
    var a = t.split(' '), best = null, i; if (a.length < 2 || fit(t, w, max, 600) >= max * .68) return [t];
    for (i = 1; i < a.length; i++) { var x = [a.slice(0, i).join(' '), a.slice(i).join(' ')], m = Math.max(wide(x[0], 600), wide(x[1], 600)); if (!best || m < best[0]) best = [m, x]; }
    return best[1];
  }
  /* 이름 한 면: 소속 한 줄, 그 아래 계급(작게)과 이름(크게) */
  function face(o, w, nameMax, orgMax) {
    var f = el('div', 'face'), n = el('div', 'n'), k = .46, r = o.rank ? wide(o.rank, 700) * k + .35 : 0, s = Math.min(nameMax, w / ((wide(o.name) + r) * 1.02));
    if (o.org) {
      var L = lines(o.org, w, orgMax), g = el('div', 'o'); L.forEach(function (t) { g.append(el('div', '', t)); }); g.style.fontSize = Math.min.apply(null, L.map(function (t) { return fit(t, w, orgMax, 600); })) + 'mm'; g.style.marginBottom = nameMax * .16 + 'mm'; f.append(g);
    }
    n.style.fontSize = s + 'mm'; if (o.rank) { var m = el('small', '', o.rank); m.style.fontSize = k + 'em'; n.append(m); } n.append(el('span', '', o.name)); f.append(n); return f;
  }
  function at(e, top, h) { e.style.top = top + 'mm'; e.style.height = h + 'mm'; return e; }
  function chunk(a, n) { var out = []; for (var i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }

  var KINDS = {
    desk: { name: '책상 이름표', land: function () { return val.size !== 'half'; }, opts: [['size', '크기', [['full', '크게: 한 장에 한 명 (접으면 높이 7cm)'], ['half', '작게: 한 장에 두 명 (접으면 높이 5cm)']]]],
      tip: '두꺼운 종이에 인쇄해 점선 두 곳을 접고, 바닥 면을 테이프로 붙이면 세모꼴로 섭니다. 앞뒤 두 면에 이름이 나옵니다.',
      make: function (L) {
        var half = val.size === 'half', H = half ? 148.4 : 209.8, W = half ? 210 : 297, h = half ? 49 : 69.5, per = half ? 2 : 1;
        return chunk(L, per).map(function (g) {
          var p = el('div', 'pg ' + (half ? 'v' : 'h'));
          g.forEach(function (o, i) {
            var y = i * H, a = at(face(o, W - 36, half ? 23 : 34, half ? 7 : 10), y, h), b = at(face(o, W - 36, half ? 23 : 34, half ? 7 : 10), y + h, h); a.classList.add('up');
            add(p, a, b, at(el('div', 'fold'), y + h, 0), at(el('div', 'fold'), y + h * 2, 0), at(el('div', 'face memo', '바닥 면 (테이프로 붙이는 곳)'), y + h * 2, H - h * 2));
            if (half && !i) p.append(at(el('div', 'cut'), H, 0));
          });
          return p;
        });
      } },
    tag: { name: '목걸이 이름표', opts: [['tsize', '크기', [['s', '작은 것 90 × 55mm (한 장에 10명)'], ['l', '큰 것 95 × 135mm (한 장에 4명)']]], ['course', '위쪽 띠에 적을 말', '예: 2027년 구급대원 교육']],
      tip: '점선을 따라 자릅니다. 가지고 있는 이름표 케이스의 안쪽 크기를 먼저 재 보세요.',
      make: function (L) {
        var big = val.tsize === 'l', w = big ? 95 : 90, h = big ? 135 : 55, r = big ? 2 : 5, t = big ? 24 : 11;
        return chunk(L, r * 2).map(function (g) {
          var p = el('div', 'pg v'), b = el('div', 'tags'); b.style.cssText = 'left:' + (105 - w) + 'mm;top:' + (296.8 - h * r) / 2 + 'mm;grid-template-columns:repeat(2,' + w + 'mm);grid-auto-rows:' + h + 'mm';
          g.forEach(function (o) { var c = el('div', 'tag'); if (val.course) { var d = el('div', 't', val.course); d.style.height = t + 'mm'; d.style.fontSize = fit(val.course, w - 8, big ? 7 : 4.6, 700) + 'mm'; c.append(d); } c.append(face(o, w - 10, big ? 21 : 13, big ? 7.5 : 5)); b.append(c); });
          return add(p, b);
        });
      } },
    reg: { name: '등록부', opts: [['rtitle', '제목', '', '교육 등록부'], ['when', '일시', '예: 2027. 1. 30.(토) 10:00'], ['where', '장소', '예: 대강당'], ['days', '서명 칸', [['1', '한 칸'], ['2', '두 칸 (오전 · 오후)'], ['3', '세 칸 (1 ~ 3일차)'], ['4', '네 칸 (1 ~ 4일차)'], ['5', '다섯 칸 (1 ~ 5일차)']]], ['blank', '뒤에 더할 빈 줄', [['0', '없음'], ['3', '세 줄'], ['5', '다섯 줄'], ['10', '열 줄']]]],
      tip: '한 장에 스무 명씩 들어갑니다. 명단에 없는 사람이 올 수 있으면 빈 줄을 더하세요.',
      make: function (L) {
        var n = +val.days || 1, S = n === 1 ? ['서명'] : n === 2 ? ['오전', '오후'] : [1, 2, 3, 4, 5].slice(0, n).map(function (i) { return i + '일차'; }), rank = L.some(function (o) { return o.rank; }), org = L.some(function (o) { return o.org; }) || !rank;
        var all = L.map(function (o, i) { return [i + 1, o]; }); for (var i = 0; i < +(val.blank || 0); i++) all.push([L.length + i + 1, { name: '', org: '', rank: '' }]);
        var pages = chunk(all, 20), sw = n === 1 ? 44 : n === 2 ? 31 : n === 3 ? 23 : n === 4 ? 19 : 16;
        return pages.map(function (g, k) {
          var p = el('div', 'pg v'), b = el('div', 'reg'), t = el('table'), cg = el('colgroup'), hd = el('tr'), cols = [['번호', 13], org && ['소속', 0], rank && ['계급', 23], ['성명', 25]].filter(Boolean).concat(S.map(function (s) { return [s, sw]; })), room = 182 - 13 - 25 - (rank ? 23 : 0) - sw * n - 4;
          cols.forEach(function (c) { var x = el('col'); if (c[1]) x.style.width = c[1] + 'mm'; cg.append(x); var th = el('th', '', c[0]); th.style.height = '9.5mm'; th.scope = 'col'; hd.append(th); }); add(t, cg, hd);
          g.forEach(function (r) { var tr = el('tr'), o = r[1]; [r[0]].concat(org ? [o.org] : [], rank ? [o.rank] : [], [o.name], S.map(function () { return ''; })).forEach(function (x, c) { var td = el('td', '', x); td.style.height = '10.4mm'; if (org && c === 1 && wide(x, 400) * 4.2 > room) td.style.fontSize = Math.max(2.4, Math.min(3.6, room * 1.6 / wide(x, 400))) + 'mm'; tr.append(td); }); t.append(tr); });
          var info = [val.when && '일시: ' + val.when, val.where && '장소: ' + val.where].filter(Boolean).join('     ');
          return add(p, add(b, el('h3', '', val.rtitle === undefined ? '교육 등록부' : val.rtitle), info && el('div', 'i', info), t, el('div', 'p', (k + 1) + ' / ' + pages.length)));
        });
      } },
    cert: { name: '수료증', opts: [['ctitle', '제목', '', '수료증'], ['ccourse', '과정', '예: 구급대원 전문교육'], ['term', '기간', '예: 2027. 1. 25. ~ 1. 29.'], ['hours', '시간', '예: 35시간'], ['body', '본문', 'area', '위 사람은 〔과정〕 과정을 〔기간〕(〔시간〕) 수료하였기에 이 증서를 드립니다.'], ['day', '발급일', '예: 2027. 1. 29.'], ['by', '발급하는 곳', '예: 가나소방학교장'], ['start', '첫 번호 (한 명마다 하나씩 올라감)', '예: 제2027-001호']],
      tip: '일반 교육용 예시 모양입니다. 정해진 서식과 발급 대장이 있는 과정은 그 기관의 서식을 쓰세요. 직인 자리는 비워 두었습니다.',
      make: function (L) {
        gaps = []; var V = { 과정: val.ccourse, 기간: (val.term || '').replace(/ /g, '\u00a0'), 시간: val.hours };
        /* 못 채운 〔…〕 자리는 노랗게 보여 준다 */
        function put(e, text, o) { var s = C.fill(text, Object.assign({ 이름: o.name, 소속: o.org, 계급: o.rank, 생년월일: o.birth, 번호: o.no }, V), gaps); s.split(/(〔[^〔〕]+〕)/).forEach(function (x) { e.append(/^〔/.test(x) ? el('span', 'todo', x) : x); }); return e; }
        return L.map(function (o, i) {
          var p = el('div', 'pg v'), d = el('div'), dl = el('dl'), h = el('h3', '', val.ctitle || '수료증'); h.style.fontSize = Math.min(17, 128 / ((val.ctitle || '수료증').length * 1.5)) + 'mm';
          [['소속', o.org], ['계급', o.rank], ['성명', o.name], ['생년월일', o.birth]].forEach(function (r) { if (r[1]) add(dl, el('dt', '', r[0]), el('dd', '', r[1])); });
          var by = put(el('div', 'by'), val.by || '〔발급하는 곳〕', o); by.style.fontSize = fit(val.by || '발급하는 곳', 136, 10.5) + 'mm';
          return add(p, add(el('div', 'cert'), add(d, el('div', 'no', val.start ? C.serial(val.start, i) : ''), h, dl, put(el('p'), val.body === undefined ? KINDS.cert.opts[4][3] : val.body, o), put(el('div', 'd'), val.day || '〔발급일〕', o), by)));
        });
      } }
  };
  var gaps = [];

  function drawCols() {
    var box = $('cols'); box.textContent = ''; if (!data.rows.length) return;
    C.FIELDS.forEach(function (f) {
      var l = el('label', 'fld', f[1]), s = el('select'); s.append(new Option('없음', -1)); data.cols.forEach(function (c, i) { s.append(new Option(c, i)); });
      s.value = map[f[0]] >= 0 ? map[f[0]] : -1; s.onchange = function () { map[f[0]] = +s.value; draw(); }; box.append(add(l, s));
    });
  }
  function drawOpts() {
    var box = $('opts'); box.textContent = '';
    KINDS[kind].opts.forEach(function (o) {
      var l = el('label', 'fld', o[1]), i;
      if (Array.isArray(o[2])) { i = el('select'); o[2].forEach(function (x) { i.append(new Option(x[1], x[0])); }); i.value = val[o[0]] || o[2][0][0]; }
      else { i = el(o[2] === 'area' ? 'textarea' : 'input'); if (o[2] === 'area') i.rows = 4; else { i.type = 'text'; i.placeholder = o[2]; } i.value = val[o[0]] === undefined ? o[3] || '' : val[o[0]]; }
      i.id = 'o-' + o[0]; i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', function () { val[o[0]] = i.value; later(); }); box.append(add(l, i));
    });
    if (kind === 'cert') box.append(el('p', 'small', '본문에 〔이름〕 〔소속〕 〔계급〕 〔과정〕 〔기간〕 〔시간〕 을 적으면 그 자리에 값이 들어갑니다.'));
    Array.prototype.forEach.call($('kinds').children, function (b) { b.setAttribute('aria-pressed', b.dataset.k === kind); });
  }
  function draw() {
    people = C.people(data, map); gaps = []; var K = KINDS[kind], L = people.list, out = $('out'), pages = L.length ? K.make(L) : [], land = K.land && K.land();
    out.textContent = ''; pages.forEach(function (p, i) { if (i >= SHOW) p.classList.add('more'); out.append(p); });
    $('paper').textContent = '@page { size: A4 ' + (land ? 'landscape' : 'portrait') + '; margin: 0; }';
    $('print').disabled = !pages.length; $('print').textContent = pages.length ? '인쇄 (' + pages.length + '장)' : '인쇄';
    $('tip').textContent = pages.length ? K.tip + ' 인쇄 창에서 용지는 A4, 배율은 100%로 둡니다.' : '왼쪽에 명단을 넣으면 여기에 나옵니다.';
    $('rest').textContent = pages.length > SHOW ? '화면에는 앞의 ' + SHOW + '장만 보입니다. 인쇄하면 ' + pages.length + '장이 모두 나옵니다.' : '';
    var f = $('info'); f.textContent = ''; f.className = 'small';
    if (data.rows.length) {
      f.append(L.length + '명을 읽었습니다.' + (people.skip ? ' 이름이 없는 줄 ' + people.skip + '개는 뺐습니다.' : ''));
      if (!(map.name >= 0)) { f.textContent = ''; f.append(el('span', 'bad', '이름 칸을 찾지 못했습니다. 위의 「이름」에서 골라 주세요.')); }
      if (people.dup.length) f.append(el('br'), el('span', 'bad', '같은 사람이 두 번 있습니다: ' + people.dup.slice(0, 8).join(', ')));
      if (people.odd.length) f.append(el('br'), el('span', 'bad', '이름이 맞는지 봐 주세요: ' + people.odd.slice(0, 8).join(', ')));
    }
    if (pages.length && gaps.length) { $('tip').prepend(el('span', 'bad', '아직 비어 있는 곳: ' + gaps.join(', ') + '. ')); }
    size();
  }
  function size() { var p = $('out').firstElementChild; if (!p) return; var mm = p.classList.contains('h') ? 297 : 210; document.documentElement.style.setProperty('--z', Math.min(1, ($('out').clientWidth - 4) / (mm * 96 / 25.4)).toFixed(4)); }
  var timer; function later() { clearTimeout(timer); timer = setTimeout(draw, 120); }
  function read(t) { data = C.parse(t); map = Object.assign({}, data.map); drawCols(); draw(); }
  function set(t) { $('src').value = t; read(t); }
  async function open(f) { if (!f) return; try { set(await FileText.read(f)); } catch (e) { set(''); $('info').className = 'small bad'; $('info').textContent = e.message; } }

  Object.keys(KINDS).forEach(function (k) { var b = el('button', '', KINDS[k].name); b.type = 'button'; b.dataset.k = k; b.onclick = function () { kind = k; drawOpts(); draw(); }; $('kinds').append(b); });
  $('src').addEventListener('input', function () { clearTimeout(timer); var t = this.value; timer = setTimeout(function () { read(t); }, 150); });
  $('demo').onclick = function () { set('연번\t소속\t계급\t성명\n1\t가나소방서 중앙119안전센터\t소방교\t홍길동\n2\t다라소방서 구급대\t소방사\t김보기\n3\t마바소방서\t소방장\t이예시'); };
  $('clear').onclick = function () { set(''); $('src').focus(); };
  $('pick').onclick = function () { $('file').click(); }; $('file').onchange = function () { open(this.files[0]); this.value = ''; };
  $('print').onclick = function () { clearTimeout(timer); draw(); window.print(); };
  var d = $('drop'); ['dragover', 'dragleave', 'drop'].forEach(function (t) { d.addEventListener(t, function (e) { if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); d.classList.toggle('over', t === 'dragover'); if (t === 'drop') open(e.dataTransfer.files[0]); }); });
  window.addEventListener('dragover', function (e) { e.preventDefault(); }); window.addEventListener('drop', function (e) { e.preventDefault(); });
  window.addEventListener('resize', size);
  if (window.self !== window.top) document.querySelector('.bar').hidden = true; /* 첫 화면의 창 안에서 열리면 그 창에 이름과 [닫기] 가 있다 */
  drawOpts(); draw(); if (document.fonts) Promise.all(['600', '700', '800'].map(function (w) { return document.fonts.load(w + ' 40px "Pretendard Variable"', '가나다'); })).then(draw, function () { });
})();
