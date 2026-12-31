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
  const Core = { sum, full, share, brief, span, check };
  if (typeof module !== 'undefined' && module.exports) { module.exports = Core; return; }

  /* ---------- 그리기 도구 ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function put(e, at, kids) { Object.keys(at || {}).forEach(k => { if (at[k] != null) e.setAttribute(k, at[k]); }); kids.flat(Infinity).forEach(k => { if (k != null) e.append(k); }); return e; }
  const el = (tag, at, ...kids) => put(document.createElement(tag), at, kids);
  const sv = (tag, at, ...kids) => put(document.createElementNS(NS, tag), at, kids);
  const markOf = (m, key) => m.mark ? m.mark.all || m.mark[key] || '' : '';

  function chart(box, d, m, r) {
    const a = m[r.key], n = d.years.length, W = box.clientWidth || 320, H = 250, cut = m.break && d.years.includes(m.break.from) ? m.break : null;
    const top = cut ? 48 : 28, base = H - 28, step = W / n, bw = Math.min(step * .72, 58), max = Math.max(...a) || 1;
    const cx = i => step * (i + .5), y = v => base - (base - top) * v / max, near = step < 46;
    const tip = el('div', { class: 'tip', hidden: '' });
    const show = i => {
      tip.replaceChildren(el('div', {}, d.years[i] + '년'), el('strong', {}, full(a[i]) + m.unit)); tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, cx(i) - tip.offsetWidth / 2)) + 'px';
      tip.style.top = Math.max(0, y(a[i]) - tip.offsetHeight - 6) + 'px';
    };
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${r.name} ${m.name}: ` + d.years.map((k, i) => `${k}년 ${full(a[i])}${m.unit}`).join(', ') },
      a.map((v, i) => {
        const l = cx(i) - bw / 2, t = y(v), q = Math.min(4, base - t);
        const g = sv('g', {}, sv('rect', { x: step * i, y: 0, width: step, height: H, fill: 'transparent' }),
          sv('path', { class: 'bar-' + r.key + (cut && d.years[i] < cut.from ? ' old' : ''), d: `M${l},${base}V${t + q}q0,${-q} ${q},${-q}h${bw - 2 * q}q${q},0 ${q},${q}V${base}z` }),
          sv('text', { x: cx(i), y: t - 7, 'text-anchor': 'middle' }, brief(v, near ? 1e4 : 1e5)),
          sv('text', { x: cx(i), y: H - 8, 'text-anchor': 'middle', class: 'ax' }, near ? "'" + String(d.years[i]).slice(2) : String(d.years[i])));
        g.addEventListener('pointerenter', () => show(i)); g.addEventListener('click', () => show(i));
        g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') tip.hidden = true; });
        return g;
      }),
      sv('line', { x1: 0, x2: W, y1: base, y2: base, class: 'ln' }));
    if (cut) { const x = step * d.years.indexOf(cut.from); svg.append(sv('line', { x1: x, x2: x, y1: 20, y2: base, class: 'ln dash' }), sv('text', { x: Math.max(48, x), y: 13, 'text-anchor': 'middle', class: 'ax' }, cut.label)); }
    box.replaceChildren(svg, tip);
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
      el('table', { 'aria-label': `${N}년 누적 요약` },
        el('thead', {}, el('tr', {}, [`${N}년 누적`, A.name, B.name, B.name + ' 비중'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, d.groups.map(g => [groupRow(g, 4), g.metrics.map(m => el('tr', {}, name(m, m.mark && m.mark.all), el('td', {}, full(sum(m[A.key]))), el('td', {}, full(sum(m[B.key]))),
          el('td', {}, el('div', { class: 'share' }, el('i', { style: `width:${num(m) / most * 100}%` }), el('span', {}, rate(m))))))])))));

    out.append(el('div', { class: 'cap' }, el('h2', {}, '연도별 추이'), el('p', {}, `${A.name}과 ${B.name}은 규모가 달라 따로 그렸고 눈금도 서로 다릅니다. 막대 높이는 같은 그래프 안에서만 비교하세요. 막대를 누르면 정확한 값이 나옵니다.`)));
    d.groups.forEach(g => {
      let now = g.metrics[0];
      const warn = el('p', { class: 'warn', hidden: '' }), units = [], boxes = d.regions.map(r => [r, el('div', { class: 'ch' })]);
      const draw = () => { boxes.forEach(([r, b]) => chart(b, d, now, r)); units.forEach(u => { u.textContent = now.name + ', 단위: ' + now.unit; }); warn.hidden = !now.break; warn.textContent = now.break ? now.break.text : ''; };
      const btns = g.metrics.map(m => { const b = el('button', { type: 'button', 'aria-pressed': String(m === now) }, m.name); b.onclick = () => { now = m; btns.forEach(o => o.setAttribute('aria-pressed', String(o === b))); draw(); }; return b; });
      out.append(el('section', { class: 'grp' }, el('h3', {}, g.name), g.note ? el('p', { class: 'small' }, g.note) : null, el('div', { class: 'pick', role: 'group', 'aria-label': g.name + ' 항목 고르기' }, btns), warn,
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
