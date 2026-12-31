/* 대시보드 화면 (dashboard.html). 목록은 dash/boards.js(공개하지 않는 것은 app/private-boards.js 가 읽어 옴), 숫자는 dash/<이름>.js, 시험은 node tools/dev/dashboard_test.js
   숫자는 여기에 적지 않는다. 누적과 비중은 자료 파일의 연도별 값으로 계산한다. */
(function (root) {
  'use strict';
  /* ---------- 계산 ---------- */
  const sum = a => a.reduce((x, y) => x + y, 0);
  const full = v => Number(v).toLocaleString('ko-KR');
  const share = (part, all) => all ? (part / all * 100).toFixed(2) + '%' : '-';
  /* 그래프 막대 위의 짧은 수. from 이상이면 만 단위로 줄인다(정확한 값은 표와 말풍선) */
  const brief = (v, from) => v >= 1e6 ? full(Math.round(v / 1e4)) + '만' : v >= from ? (v / 1e4).toFixed(1) + '만' : full(v);
  const span = years => years.length > 1 ? years[0] + '~' + years[years.length - 1] : String(years[0]);
  /* 자료 파일에 빠진 값이 없는지: 문제를 글로 돌려준다 */
  function check(d) {
    const bad = [];
    d.years.forEach((y, i) => { if (i && y !== d.years[i - 1] + 1) bad.push('연도가 이어지지 않음: ' + y); });
    d.groups.forEach(g => g.metrics.forEach(m => d.regions.forEach(r => {
      const a = m[r.key];
      if (!Array.isArray(a) || a.length !== d.years.length) bad.push(`${r.name} ${m.name}: 값이 ${a ? a.length : 0}개, 연도는 ${d.years.length}개`);
      else if (a.some(v => typeof v !== 'number' || !isFinite(v) || v < 0)) bad.push(`${r.name} ${m.name}: 숫자가 아닌 값이 있음`);
    })));
    return bad;
  }
  /* 기준 해(보통 첫 해, 집계 방식이 바뀐 항목은 바뀐 해)보다 몇 % 늘고 줄었나. 기준 해 앞은 견줄 수 없어 null */
  const baseAt = (years, m) => Math.max(0, m.break ? years.indexOf(m.break.from) : 0);
  const change = (a, at) => a.map((v, i) => i < at || !a[at] ? null : (v / a[at] - 1) * 100);
  const pct = v => { const n = Math.round(v); return (n > 0 ? '+' : n < 0 ? '−' : '') + full(Math.abs(n)) + '%'; };
  /* 눈금: 1 · 2 · 5 단위로 네댓 줄 */
  function ticks(lo, hi) { const raw = (hi - lo || 1) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 5, 10].map(k => k * p).find(k => k >= raw), out = []; for (let v = Math.floor(lo / st) * st; v < hi + st * .999; v += st) out.push(Math.round(v * 1e6) / 1e6); return out; }
  const Core = { sum, full, share, brief, span, check, baseAt, change, pct, ticks };
  if (typeof module !== 'undefined' && module.exports) { module.exports = Core; return; }

  /* ---------- 그리기 도구 ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function put(e, at, kids) { Object.keys(at || {}).forEach(k => { if (at[k] != null) e.setAttribute(k, at[k]); }); kids.flat(Infinity).forEach(k => { if (k != null) e.append(k); }); return e; }
  const el = (tag, at, ...kids) => put(document.createElement(tag), at, kids);
  const sv = (tag, at, ...kids) => put(document.createElementNS(NS, tag), at, kids);
  const markOf = (m, key) => m.mark ? m.mark.all || m.mark[key] || '' : '';

  /* 꺾은선 하나. o = { H, L: [{ key, v: [값 또는 null], end: [큰 글, 작은 글] }], tick: 눈금 글, tip: 해마다 말풍선 줄, area, dots: 점 위의 글, cut, aria } */
  function line(box, d, o) {
    const n = d.years.length, W = box.clientWidth || 320, H = o.H, near = W < 460, ends = !near && o.L.some(l => l.end), vals = o.L.flatMap(l => l.v).filter(v => v != null), most = Math.max(...vals), least = Math.min(...vals), calm = o.calm && most < o.calm && least > -o.calm, T = ticks(calm ? -o.calm : Math.min(0, least), calm ? o.calm : Math.max(0, most)); // calm: 거의 그대로인 값이 크게 출렁이는 것처럼 보이지 않게 하는 눈금의 최소 폭
    const left = o.tick ? 54 : near ? 24 : 28, right = ends ? 118 : near ? 24 : 28, top = o.cut ? 50 : 30, base = H - 30, lo = T[0], hi = T[T.length - 1];
    const x = i => left + (W - left - right) * i / Math.max(1, n - 1), y = v => base - (base - top) * (v - lo) / (hi - lo), step = (W - left - right) / Math.max(1, n - 1);
    const tip = el('div', { class: 'tip', hidden: '' }), hair = sv('line', { y1: top - 12, y2: base, class: 'ln', visibility: 'hidden' });
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': o.aria });
    if (o.tick) T.forEach(v => svg.append(sv('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), class: v ? 'gr' : 'ln' }), sv('text', { x: left - 9, y: y(v) + 5, 'text-anchor': 'end', class: 'ax' }, o.tick(v))));
    else svg.append(sv('line', { x1: 0, x2: W, y1: base, y2: base, class: 'ln' }));
    d.years.forEach((k, i) => svg.append(sv('text', { x: x(i), y: H - 7, 'text-anchor': 'middle', class: 'ax' }, near ? "'" + String(k).slice(2) : String(k))));
    if (o.cut) { const q = x(d.years.indexOf(o.cut.from)) - step / 2; svg.append(sv('line', { x1: q, x2: q, y1: 20, y2: base, class: 'ln dash' }), sv('text', { x: Math.max(48, q), y: 13, 'text-anchor': 'middle', class: 'ax' }, o.cut.label)); }
    svg.append(hair);
    const cutAt = o.cut ? d.years.indexOf(o.cut.from) : 0;
    o.L.forEach(l => {
      const P = l.v.map((v, i) => v == null ? null : [x(i), y(v)]), run = (a, b) => P.slice(a, b).filter(Boolean), pts = q => q.map(p => p.join(',')).join(' ');
      [[0, cutAt, ' old'], [cutAt, n, '']].forEach(([a, b, c]) => { const q = run(a, b); if (q.length < 2) return; // 집계 방식이 바뀐 해에서는 선을 잇지 않는다
        if (o.area) svg.append(sv('polygon', { points: `${q[0][0]},${base} ${pts(q)} ${q[q.length - 1][0]},${base}`, class: 'fill-' + l.key + c }));
        svg.append(sv('polyline', { points: pts(q), class: 'line-' + l.key + c })); });
      P.forEach((p, i) => { if (!p) return; svg.append(sv('circle', { cx: p[0], cy: p[1], r: i === n - 1 ? 7 : 5, class: 'dot-' + l.key + (i < cutAt ? ' old' : '') })); if (o.dots) svg.append(sv('text', { x: p[0], y: p[1] - 13, 'text-anchor': 'middle' }, o.dots(l.v[i], step < 62))); });
    });
    const E = (ends ? o.L : []).map(l => ({ l, y: y(l.v[n - 1]) })).sort((a, b) => a.y - b.y); // 끝 이름표가 겹치면 벌린다. 좁은 화면은 그래프 위의 문장이 대신한다
    for (let i = 1; i < E.length; i++) { const gap = 48 - (E[i].y - E[i - 1].y); if (gap > 0) { E[i - 1].y -= gap / 2; E[i].y += gap / 2; } }
    if (E.length) { const over = E[E.length - 1].y + 20 - base; if (over > 0) E.forEach(e => { e.y -= over; }); }
    E.forEach(e => svg.append(sv('text', { x: W - right + 15, y: e.y - 2, class: 'end' }, e.l.end[0]), sv('text', { x: W - right + 15, y: e.y + 17, class: 'ax' }, e.l.end[1])));
    const show = i => {
      hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
      tip.replaceChildren(el('div', {}, d.years[i] + '년'), ...o.tip(i).map(t => el('div', {}, t[0], el('strong', {}, t[1])))); tip.hidden = false;
      const side = x(i) + 14 + tip.offsetWidth > W ? x(i) - 14 - tip.offsetWidth : x(i) + 14; tip.style.left = Math.max(0, side) + 'px'; tip.style.top = top + 'px';
    }, hide = () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); };
    const at = e => show(Math.max(0, Math.min(n - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - left) / step)))); svg.addEventListener('pointermove', at); svg.addEventListener('click', at); svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
    box.replaceChildren(svg, tip);
  }
  /* 전국과 인천을 한 그래프에: 기준 해보다 몇 % */
  function versus(box, d, m) {
    const at = baseAt(d.years, m), L = d.regions.map(r => ({ r, key: r.key, v: change(m[r.key], at) })), n = d.years.length - 1;
    L.forEach(l => { l.end = [l.r.name + ' ' + pct(l.v[n]), brief(m[l.key][n], 1e5) + m.unit]; });
    line(box, d, { H: 320, L, calm: 15, tick: pct, aria: `${m.name}, ${d.years[at]}년과 견준 증감: ` + L.map(l => l.r.name + ' ' + d.years.map((k, i) => l.v[i] == null ? '' : `${k}년 ${pct(l.v[i])}`).filter(Boolean).join(', ')).join(' / '),
      tip: i => L.map(l => [l.r.name + ' ', full(m[l.key][i]) + m.unit + (l.v[i] == null ? '' : ` (${pct(l.v[i])})`)]) });
  }
  /* 지역 하나의 실제 건수 */
  function amount(box, d, m, r) {
    const a = m[r.key]; line(box, d, { H: 210, L: [{ key: r.key, v: a }], area: true, cut: m.break && d.years.includes(m.break.from) ? m.break : null, dots: (v, near) => brief(v, near ? 1e4 : 1e5), tip: i => [['', full(a[i]) + m.unit]],
      aria: `${r.name} ${m.name}: ` + d.years.map((k, i) => `${k}년 ${full(a[i])}${m.unit}`).join(', ') });
  }
  /* 100칸 가운데 몇 칸. 남는 소수는 마지막 칸을 그만큼만 칠한다 */
  function hundred(part, all) {
    const p = all ? part / all * 100 : 0, S = 14, G = 3, at = i => [(i % 10) * (S + G), Math.floor(i / 10) * (S + G)], N = 10 * (S + G) - G;
    return sv('svg', { viewBox: `0 0 ${N} ${N}`, class: 'hund', 'aria-hidden': 'true' }, Array.from({ length: 100 }, (_, i) => { const [a, b] = at(i), f = Math.max(0, Math.min(1, p - i)); return [sv('rect', { x: a, y: b, width: S, height: S, rx: 2, class: 'cell' }), f ? sv('rect', { x: a, y: b, width: S * f, height: S, rx: f === 1 ? 2 : 0, class: 'on' }) : null]; }));
  }

  /* ---------- 모양: 연도별 실적 ---------- */
  function yearly(d, out) {
    const N = d.years.length, all = d.groups.flatMap(g => g.metrics), [A, B] = d.regions, find = n => all.find(m => m.name === n), draws = [];
    const rate = m => share(sum(m[B.key]), sum(m[A.key])), num = m => sum(m[B.key]) / sum(m[A.key]) || 0, most = Math.max(...all.map(num)) || 1;
    const name = (m, mark) => el('th', { scope: 'row' }, m.name, el('small', {}, m.unit), mark ? el('small', { class: 'mk' }, mark) : null);
    const groupRow = (g, cols) => el('tr', { class: 'g' }, el('th', { colspan: cols, scope: 'rowgroup' }, g.name));

    const lead = el('p', { class: 'big' }, `${N}년 누적으로 ${B.name}은 ${A.name} `);
    d.lead.forEach(([k, w], i) => lead.append(i ? ' ' : '', el('span', {}, w + '의 ', el('b', {}, rate(find(k))), i < d.lead.length - 1 ? ',' : '를'), i < d.lead.length - 1 ? '' : ' 차지합니다.'));
    out.append(el('section', { class: 'sum', id: 'sum' }, el('h1', {}, d.title + ' ' + span(d.years)), lead,
      el('div', { class: 'hunds' }, d.lead.map(([k, w]) => { const m = find(k); return el('div', {}, hundred(sum(m[B.key]), sum(m[A.key])), el('p', {}, `${A.name} ${w} 100${m.unit} 가운데`, el('br'), el('b', {}, `${B.name} ${(num(m) * 100).toFixed(1)}${m.unit}`))); })),
      el('table', { 'aria-label': `${N}년 누적 요약` },
        el('thead', {}, el('tr', {}, [`${N}년 누적`, A.name, B.name, B.name + ' 비중'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, d.groups.map(g => [groupRow(g, 4), g.metrics.map(m => el('tr', {}, name(m, m.mark && m.mark.all), el('td', {}, full(sum(m[A.key]))), el('td', {}, full(sum(m[B.key]))),
          el('td', {}, el('div', { class: 'share' }, el('i', { style: `width:${num(m) / most * 100}%` }), el('span', {}, rate(m))))))])))));

    out.append(el('div', { class: 'cap' }, el('h2', {}, '연도별 추이'), el('p', {}, `큰 그래프는 ${d.years[0]}년보다 얼마나 늘고 줄었는지를 ${A.name}과 ${B.name}이 함께 보이게 그렸습니다. 아래 두 그래프는 실제 수이고, 규모가 달라 눈금이 서로 다릅니다. 그래프를 누르면 그해의 정확한 값이 나옵니다.`)));
    d.groups.forEach(g => {
      let now = g.metrics[0];
      const warn = el('p', { class: 'warn', hidden: '' }), units = [], big = el('div', { class: 'ch' }), say = el('p', { class: 'say' }), boxes = d.regions.map(r => [r, el('div', { class: 'ch' })]);
      const draw = () => { const at = baseAt(d.years, now), last = d.years.length - 1;
        say.replaceChildren(`${d.years[last]}년 ${now.name}, ${d.years[at]}년보다 `, ...d.regions.flatMap((r, i) => [i ? ', ' : '', el('span', { class: 'key k-' + r.key }, r.name + ' ', el('b', {}, pct(change(now[r.key], at)[last])))]));
        versus(big, d, now); boxes.forEach(([r, b]) => amount(b, d, now, r)); units.forEach(u => { u.textContent = now.name + ', 단위: ' + now.unit; }); warn.hidden = !now.break; warn.textContent = now.break ? now.break.text : ''; };
      const btns = g.metrics.map(m => { const b = el('button', { type: 'button', 'aria-pressed': String(m === now) }, m.name); b.onclick = () => { now = m; btns.forEach(o => o.setAttribute('aria-pressed', String(o === b))); draw(); }; return b; });
      out.append(el('section', { class: 'grp' }, el('h3', {}, g.name), g.note ? el('p', { class: 'small' }, g.note) : null, el('div', { class: 'pick', role: 'group', 'aria-label': g.name + ' 항목 고르기' }, btns), warn, say, big,
        el('div', { class: 'two' }, boxes.map(([r, b]) => { const u = el('span'); units.push(u); return el('div', { class: 'card' }, el('header', {}, el('h4', {}, r.name), u), b); }))));
      draws.push(draw);
    });

    d.regions.forEach(r => out.append(el('section', { class: 'tbl' }, el('h2', {}, '연도별 상세표: ' + r.name), el('p', { class: 'small swipe' }, '표를 옆으로 밀면 나머지 연도와 누적이 보입니다.'),
      el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': r.name + ' 연도별 상세표' }, el('table', { 'data-region': r.key },
        el('thead', {}, el('tr', {}, ['항목', ...d.years, `${N}년 누적`].map(t => el('th', { scope: 'col' }, String(t))))),
        el('tbody', {}, d.groups.map(g => [groupRow(g, N + 2), g.metrics.map(m => el('tr', {}, name(m, markOf(m, r.key)), m[r.key].map(v => el('td', {}, full(v))), el('td', {}, full(sum(m[r.key])))))])))))));

    if (d.now) out.append(el('section', { class: 'now', id: 'now' }, el('span', { class: 'tag' }, d.now.tag), el('h2', {}, d.now.title), el('p', { class: 'small' }, d.now.text),
      el('div', { class: 'kpis' }, d.now.items.map(i => el('div', {}, el('h4', {}, i.name), i.rows.map(([w, v, u]) => el('p', {}, w ? w + ' ' : '', el('b', {}, full(v)), ' ' + u))))), el('p', { class: 'foot' }, d.now.foot)));
    out.append(el('section', { class: 'notes' }, el('h2', {}, '주석'), el('ol', {}, d.notes.map(t => el('li', {}, t))), el('h2', {}, '출처'),
      el('ul', {}, d.sources.map(s => el('li', {}, s.name, el('br'), el('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.url))))));
    return () => draws.forEach(f => f());
  }

  /* ---------- 모양: 따로 만든 화면을 탭 안에 ---------- */
  async function page(b, out, live) { // 높이를 안쪽 글 길이에 맞춰 스크롤이 두 겹이 되지 않게 한다
    const f = el('iframe', { class: 'page', title: b.name }), far = root.RyuPrivate && RyuPrivate.remote;
    if (far) { out.replaceChildren(el('p', { class: 'small' }, '비공개 저장소에서 자료를 읽는 중입니다.')); f.srcdoc = await RyuPrivate.page(b.file); if (!live()) return; }
    else f.src = b.file.split('/').map(encodeURIComponent).join('/');
    f.onload = () => {
      const d = f.contentDocument, body = d && d.body; if (!body || !d.querySelector('main')) { out.replaceChildren(el('section', {}, el('h2', {}, '자료를 열지 못했습니다'), el('p', { class: 'small' }, b.file))); return; }
      const fit = () => { f.style.height = Math.ceil(body.getBoundingClientRect().height) + 'px'; };
      new f.contentWindow.ResizeObserver(fit).observe(body); fit();
    };
    out.replaceChildren(f);
  }

  /* ---------- 고르고 열기 ---------- */
  const TYPES = { yearly }, DATA = {}, out = document.getElementById('out'), tabs = document.getElementById('tabs'), boards = root.RYU_BOARDS || [];
  let redraw = null, ask = 0;
  root.RyuDash = { data: (id, d) => { DATA[id] = d; } };
  const load = b => DATA[b.id] ? Promise.resolve() : new Promise((ok, no) => { const s = el('script', { src: b.file }); s.onload = ok; s.onerror = () => { s.remove(); no(new Error(b.file)); }; document.head.append(s); });
  async function open() {
    const b = boards.find(x => !x.href && '#' + x.id === location.hash) || boards.find(x => !x.href), my = ++ask; redraw = null;
    Array.from(tabs.children).forEach(t => t.setAttribute('aria-current', String(t.getAttribute('href') === '#' + (b && b.id))));
    try {
      if (!b) throw new Error('목록 없음');
      if (b.type === 'page') { document.title = b.name + ' · RyuPT'; await page(b, out, () => my === ask); return; }
      await load(b); if (my !== ask) return;
      const bad = check(DATA[b.id]); if (bad.length) throw new Error(bad.join(' / '));
      document.title = b.name + ' · RyuPT'; out.replaceChildren(); redraw = TYPES[b.type](DATA[b.id], out); redraw();
    } catch (e) { if (my === ask) { const again = el('button', { type: 'button' }, '다시 열기'); again.onclick = open; out.replaceChildren(el('section', {}, el('h2', {}, '자료를 열지 못했습니다'), el('p', { class: 'small' }, '인터넷 연결을 확인하고 다시 열어 주세요. (' + e.message + ')'), again)); } }
  }
  const paint = () => { tabs.hidden = boards.length < 2; tabs.replaceChildren(...boards.map(b => el('a', { href: b.href || '#' + b.id }, b.name))); };
  const more = root.RyuPrivate ? RyuPrivate.ready : Promise.resolve([]), known = () => !location.hash || boards.some(b => '#' + b.id === location.hash), first = known();
  paint(); addEventListener('hashchange', open);
  more.then(add => { // 비공개 탭은 늦게 붙는다. 주소가 그 탭을 가리키면 붙은 뒤에 연다
    const n = document.getElementById('note'); if (root.RyuPrivate && RyuPrivate.error) { n.textContent = '비공개 대시보드를 불러오지 못했습니다. ' + RyuPrivate.error + '.'; n.hidden = false; }
    if (add.length) { const at = Array.from(tabs.children).map(t => t.getAttribute('aria-current')); paint(); Array.from(tabs.children).forEach((t, i) => t.setAttribute('aria-current', at[i] || 'false')); }
    if (!first) open();
  });
  let w = innerWidth, t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth !== w && redraw) { w = innerWidth; redraw(); } }, 120); });
  if (first) open();
})(this);
