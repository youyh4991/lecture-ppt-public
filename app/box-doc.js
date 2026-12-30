/* Fire box 미리보기: 문서를 그림. box-doc.html(격리된 칸) 안에서만 돎.
   받는 것 { kind, name, buf, code }, 돌려주는 것 { ok } 또는 { err }. 모두 기기 안에서 그리고 저장하지 않음.
   hwp · hwpx = rhwp(MIT)  /  docx = docx-preview(Apache-2.0)  /  pptx = 교안 가져오기(pptin.js)와 슬라이드 그리기(common.js)  /  xlsx · 글 = 이 파일 */
(function () {
  'use strict';
  var V = document.getElementById('v'), fit = null, Z = 1;
  function add(tag, cls, text, to) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; (to || V).appendChild(e); return e; }
  function warn(t) { var e = document.createElement('p'); e.className = 'warn'; e.textContent = t; V.insertBefore(e, V.firstChild); }
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('미리보기에 필요한 파일을 받지 못했습니다. 인터넷 연결을 확인하세요')); }; document.head.appendChild(s); }); }
  function css(href) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
  /* 화면에 가까워진 쪽만 그림 (수백 쪽 문서) */
  function lazy(n, ratio, draw) {
    var io = new IntersectionObserver(function (L) { L.forEach(function (x) { if (!x.isIntersecting) return; io.unobserve(x.target); try { draw(x.target, +x.target.dataset.i); } catch (e) { x.target.textContent = '이 쪽은 그리지 못했습니다'; } }); }, { rootMargin: '1200px' });
    for (var i = 0; i < n; i++) { var d = add('div', 'pg'); d.dataset.i = i; d.style.aspectRatio = ratio(i); io.observe(d); }
  }

  async function hwp(m) {
    var c = document.createElement('canvas').getContext('2d'), last = '';
    globalThis.measureTextWidth = function (f, t) { if (f !== last) { c.font = f; last = f; } return c.measureText(t).width; };
    var u = URL.createObjectURL(new Blob([m.code.js], { type: 'text/javascript' })), lib = await import(u); await lib.default({ module_or_path: m.code.wasm });
    var d; try { d = new lib.HwpDocument(new Uint8Array(m.buf)); } catch (e) { throw new Error(/password|암호|encrypt/i.test(String(e)) ? '암호가 걸린 문서라 미리 볼 수 없습니다' : '문서를 읽지 못했습니다. 보안 프로그램으로 잠긴 문서일 수 있습니다'); }
    lazy(d.pageCount(), function (i) { var p = JSON.parse(d.getPageInfo(i)); return p.width + ' / ' + p.height; }, function (el, i) {
      var r = el.attachShadow({ mode: 'open' });   // 쪽마다 따로: 그림 안의 번호(clipPath id)가 쪽끼리 겹침
      r.innerHTML = '<style>svg{display:block;width:100%;height:100%}</style>' + d.renderPageSvg(i);
      /* 여는 괄호는 반 칸으로 놓이는데, 한글 글꼴이 없는 기기에서는 한 칸짜리 글자로 그려져 뒤 글자와 겹침 → 남는 만큼 왼쪽으로 */
      r.querySelectorAll('text').forEach(function (t) {
        if (!/^[〔「『【《〈（［｛]$/.test(t.textContent) || t.hasAttribute('transform') || t.hasAttribute('textLength')) return; var n = t.nextElementSibling; if (!n || n.tagName !== 'text' || n.getAttribute('y') !== t.getAttribute('y')) return;
        c.font = last = (t.getAttribute('font-weight') || '') + ' ' + t.getAttribute('font-size') + 'px ' + t.getAttribute('font-family'); var x = +t.getAttribute('x'), over = c.measureText(t.textContent).width - (n.getAttribute('x') - x); if (over > 1 && over < parseFloat(t.getAttribute('font-size'))) t.setAttribute('x', x - over);
      });
    });
  }

  async function docx(m) {
    await script('app/vendor/docx/jszip.min.js'); await script('app/vendor/docx/docx-preview.min.js');
    var box = add('div'); await window.docx.renderAsync(m.buf, box, null, { renderAltChunks: false, useBase64URL: true, ignoreLastRenderedPageBreak: false });
    var DOT = { '\uf0b7': '•', '\uf0a7': '▪', '\uf0fc': '✓', '\uf0d8': '➢', '\uf076': '❖', '\uf075': '◆', '\uf06e': '■', '\uf06c': '●', '\uf0e0': '→' };   // 글머리표가 윈도우의 기호 글꼴 자리에 있어 휴대폰에서는 안 보임
    box.querySelectorAll('style').forEach(function (s) { var t = s.textContent.replace(/[\uf06c-\uf0fc]/g, function (k) { return DOT[k] || '•'; }); if (t !== s.textContent) s.textContent = t; });
    fit = function () { var s = box.querySelector('section.docx'), w = s ? parseFloat(getComputedStyle(s).width) : 0; if (w) box.style.zoom = Math.min(1, (innerWidth - 24) / w) * Z; }; box.style.width = 'max-content'; box.style.margin = '0 auto';
  }

  async function pptx(m) {
    css('app/slide.css'); await script('app/common.js'); await script('app/pptsym.js'); await script('app/pptin.js');
    var r = await PPTIN.toDeck(new File([m.buf], m.name), { stage: async function (b) { return URL.createObjectURL(b); } }), S = r.deck.slides;
    lazy(S.length, function () { return SLIDE_W + ' / ' + SLIDE_H; }, function (el, i) { var s = renderSlide(S[i], r.deck, { mode: 'thumb' }); s.style.transformOrigin = '0 0'; s.style.position = 'absolute'; s.style.left = s.style.top = '0'; el.appendChild(s); size(el); });
    function size(el) { if (el.firstChild) el.firstChild.style.transform = 'scale(' + el.clientWidth / SLIDE_W + ')'; }
    fit = function () { document.querySelectorAll('.pg').forEach(size); };
    warn('글꼴과 배치가 PowerPoint 와 조금 다를 수 있습니다. 움직임과 동영상은 나오지 않습니다.');
  }

  /* ---------- 엑셀 ---------- */
  var FMT = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'yyyy-mm-dd', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'yyyy-mm-dd h:mm', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 41: '#,##0', 42: '#,##0', 43: '#,##0.00', 44: '#,##0.00', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss' };
  function show(v, code, d1904) {   // 셀 값(숫자) → 엑셀에 보이는 글
    if (!code || /^general$/i.test(code) || code === '@') return String(+(+v).toPrecision(12));
    var part = code.split(';'), k = v < 0 && part[1] ? 1 : v === 0 && part[2] ? 2 : 0, f = part[k]; if (k === 1) v = -v;
    f = f.replace(/\[\$([^\-\]]*)[^\]]*\]/g, '"$1"').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '').replace(/_./g, '').replace(/\*./g, '');
    var bare = f.replace(/"[^"]*"|\\./g, '');
    if (/[ymdhs]/i.test(bare)) {
      var ms = Math.round((v + (d1904 ? 1462 : 0) - 25569) * 86400) * 1000, D = new Date(ms); if (v < 60 && !d1904 && v >= 1) D = new Date(ms + 864e5);
      var p2 = function (n) { return String(n).padStart(2, '0'); }, pm = /am\/pm|a\/p|오전\/오후/i.test(f), H = D.getUTCHours(), prev = '';
      return f.replace(/"([^"]*)"|\\(.)|(\[h+\])|(am\/pm|a\/p)|(y+|m+|d+|h+|s+|a{3,4})/gi, function (a, q, e, tot, ap, t) {
        if (q != null) return q; if (e) return e; if (tot) { prev = 'h'; return String(Math.floor(v * 24 + 1e-9)); } if (ap) return H < 12 ? '오전' : '오후';
        var c = t[0].toLowerCase(), n = t.length, rest = f.slice(arguments[arguments.length - 2] + n), min = c === 'm' && n < 3 && (prev === 'h' || /^[^a-z"]*s/i.test(rest)); prev = c;
        if (c === 'y') return n > 2 ? String(D.getUTCFullYear()) : p2(D.getUTCFullYear() % 100);
        if (c === 'm') return min ? (n > 1 ? p2(D.getUTCMinutes()) : D.getUTCMinutes()) : n > 2 ? D.getUTCMonth() + 1 + '월' : n > 1 ? p2(D.getUTCMonth() + 1) : D.getUTCMonth() + 1;
        if (c === 'a' || c === 'd' && n > 2) return '일월화수목금토'[D.getUTCDay()] + (n > 3 ? '요일' : '');
        if (c === 'd') return n > 1 ? p2(D.getUTCDate()) : D.getUTCDate();
        if (c === 'h') { var h = pm ? H % 12 || 12 : H; return n > 1 ? p2(h) : h; }
        return n > 1 ? p2(D.getUTCSeconds()) : D.getUTCSeconds();
      });
    }
    var num = /[#0?][#0?,.]*/.exec(bare); if (!num) return f.replace(/"([^"]*)"|\\(.)/g, '$1$2').replace('@', v);
    if (/e[+-]/i.test(bare) || /\?\/|#\/|\d\/\d/.test(bare)) return String(+(+v).toPrecision(12));
    var n = num[0], dec = (n.split('.')[1] || '').replace(/[^#0?]/g, ''), must = dec.replace(/[#?]/g, '').length; if (/%/.test(bare)) v *= 100; var tail = /,+$/.exec(n); if (tail) v /= Math.pow(1000, tail[0].length);
    var s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: must, maximumFractionDigits: dec.length, useGrouping: /[#0],[#0]/.test(n) }), z = (n.split('.')[0].match(/0/g) || []).length; if (!/,/.test(s)) s = s.replace(/^\d+/, function (i) { return i.padStart(z, '0'); });
    var done = false; return (v < 0 && +s.replace(/,/g, '') ? '-' : '') + f.replace(/"([^"]*)"|\\(.)|[#0?][#0?,.]*/g, function (a, q, e) { if (q != null) return q; if (e) return e; if (done) return ''; done = true; return s; });
  }
  async function xlsx(m) {
    await script('app/hwp/zip.js'); var z = await Zip.read(m.buf), P = new DOMParser(), T = function (n, t) { return n ? Array.from(n.getElementsByTagNameNS('*', t)) : []; };
    var doc = function (n) { return z.has(n) ? P.parseFromString(new TextDecoder().decode(z.get(n).data), 'application/xml') : null; }, plain = function (s) { return T(s, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); };
    var ss = T(doc('xl/sharedStrings.xml'), 'si').map(plain), st = doc('xl/styles.xml'), wb = doc('xl/workbook.xml'), rel = {}, code = {}, LIMIT = 1000;
    T(doc('xl/_rels/workbook.xml.rels'), 'Relationship').forEach(function (r) { var t = r.getAttribute('Target'); rel[r.getAttribute('Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t; });
    T(st, 'numFmt').forEach(function (n) { code[n.getAttribute('numFmtId')] = n.getAttribute('formatCode'); });
    var rgb = function (c) { c = c && c.getAttribute('rgb'); return c && /^[0-9a-f]{8}$/i.test(c) ? '#' + c.slice(2) : ''; };
    var fonts = T(T(st, 'fonts')[0], 'font').map(function (f) { return { b: T(f, 'b').length && T(f, 'b')[0].getAttribute('val') !== '0', c: rgb(T(f, 'color')[0]) }; }), fills = T(T(st, 'fills')[0], 'fill').map(function (f) { var p = T(f, 'patternFill')[0]; return p && p.getAttribute('patternType') === 'solid' ? rgb(T(p, 'fgColor')[0]) : ''; });
    var xf = T(T(st, 'cellXfs')[0], 'xf').map(function (x) { var id = +x.getAttribute('numFmtId'), a = T(x, 'alignment')[0], F = fonts[+x.getAttribute('fontId')] || {}; return { f: code[id] || FMT[id] || (id >= 27 && id <= 36 || id >= 50 && id <= 58 ? 'yyyy-mm-dd' : ''), b: F.b, c: F.c, bg: fills[+x.getAttribute('fillId')] || '', h: a && a.getAttribute('horizontal') }; });
    var d1904 = /^(1|true)$/.test((T(wb, 'workbookPr')[0] || { getAttribute: function () { } }).getAttribute('date1904') || ''), col = function (r) { var k = 0; r = r.replace(/\d/g, ''); for (var i = 0; i < r.length; i++) k = k * 26 + r.charCodeAt(i) - 64; return k; };
    var sheets = T(wb, 'sheet').filter(function (s) { return !/hidden/i.test(s.getAttribute('state') || ''); }), paper = add('div', 'paper wide');
    sheets.forEach(function (sh) {
      var d = doc(rel[sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sh.getAttribute('r:id')]); if (!d) return;
      add('h2', 'xt', sh.getAttribute('name'), paper);
      var rows = T(d, 'row'), hideC = {}, skip = {}, span = {}, maxC = 0, cut = rows.length > LIMIT;
      T(d, 'col').forEach(function (c) { if (c.getAttribute('hidden') === '1') for (var i = +c.getAttribute('min'); i <= Math.min(+c.getAttribute('max'), 2000); i++) hideC[i] = 1; });
      T(d, 'mergeCell').forEach(function (g) { var a = g.getAttribute('ref').split(':'), c1 = col(a[0]), r1 = +a[0].replace(/\D/g, ''), c2 = col(a[1] || a[0]), r2 = Math.min(+(a[1] || a[0]).replace(/\D/g, ''), r1 + LIMIT); c2 = Math.min(c2, c1 + 300); span[r1 + ',' + c1] = [r2 - r1 + 1, c2 - c1 + 1]; for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) if (r !== r1 || c !== c1) skip[r + ',' + c] = 1; });
      rows = rows.slice(0, LIMIT).filter(function (r) { return r.getAttribute('hidden') !== '1'; }).map(function (r, i) {
        var o = { n: +r.getAttribute('r') || i + 1, c: {} }, k = 0;
        T(r, 'c').forEach(function (c) {
          k = c.getAttribute('r') ? col(c.getAttribute('r')) : k + 1; var v = T(c, 'v')[0], f = T(c, 'f')[0], ty = c.getAttribute('t'), s = xf[+c.getAttribute('s')] || {}, t = '', isN = false;
          if (ty === 's') t = v ? ss[+v.textContent] : ''; else if (ty === 'inlineStr') t = plain(c); else if (ty === 'b') t = v && v.textContent === '1' ? 'TRUE' : 'FALSE';
          else if (v && v.textContent !== '') { isN = ty !== 'str' && ty !== 'e' && ty !== 'd'; t = isN ? show(+v.textContent, s.f, d1904) : v.textContent; } else if (f && f.textContent) t = '=' + f.textContent;
          o.c[k] = { t: t, s: s, n: isN }; if (t !== '' || span[o.n + ',' + k]) maxC = Math.max(maxC, k);
        }); return o;
      });
      while (rows.length && !Object.keys(rows[rows.length - 1].c).some(function (k) { return rows[rows.length - 1].c[k].t !== ''; })) rows.pop();
      if (!rows.length) { add('p', '', '빈 시트입니다', paper); return; }
      var tb = add('table', 'x', null, paper), last = 0; maxC = Math.min(maxC, 300);
      rows.forEach(function (r) {
        for (var g = last + 1; last && g < r.n && g < last + 4; g++) { var e = add('tr', '', null, tb); for (var q = 1; q <= maxC; q++) if (!hideC[q] && !skip[g + ',' + q]) add('td', '', '\u00a0', e); }   // 비어 있는 줄은 몇 줄만
        last = r.n; var tr = add('tr', '', null, tb);
        for (var c = 1; c <= maxC; c++) {
          var key = r.n + ',' + c; if (hideC[c] || skip[key]) continue; var x = r.c[c] || { t: '', s: {} }, td = add('td', '', x.t, tr), sp = span[key];
          if (sp) { td.rowSpan = sp[0]; var w = 0; for (var h = c; h < c + sp[1] && h <= maxC; h++) if (!hideC[h]) w++; td.colSpan = Math.max(1, w); }
          if (x.s.b) td.style.fontWeight = '700'; if (x.s.bg) td.style.background = x.s.bg; if (x.s.c) td.style.color = x.s.c; td.style.textAlign = /^(left|center|right)$/.test(x.s.h) ? x.s.h : x.n ? 'right' : '';
        }
      });
      if (cut) add('p', '', '앞의 ' + LIMIT.toLocaleString() + '줄만 보여 줍니다. 전체는 받아서 보세요.', paper);
    });
    fit = function () { paper.style.zoom = Z; }; warn('표의 값만 보여 줍니다. 그래프와 그림은 나오지 않습니다.');
  }

  function text(m) {
    var s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(m.buf); } catch (e) { s = new TextDecoder('euc-kr').decode(m.buf); }
    s = s.replace(/^\uFEFF/, ''); var cut = s.length > 1e6; if (cut) s = s.slice(0, 1e6);
    var sep = /\.csv$/i.test(m.name) ? ',' : /\.tsv$/i.test(m.name) ? '\t' : '', p;
    if (!sep) { p = add('div', 'paper'); add('pre', '', s, p); }
    else {
      p = add('div', 'paper wide'); var tb = add('table', 'x', null, p), row = [], cell = '', q = false, n = 0, end = function () { row.push(cell); cell = ''; if (n++ < 1000) { var tr = add('tr', '', null, tb); row.forEach(function (c) { add('td', '', c, tr); }); } row = []; };
      for (var i = 0; i < s.length; i++) { var c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += c; i++; } else q = false; } else cell += c; } else if (c === '"' && !cell) q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') end(); else if (c !== '\r') cell += c; }
      if (cell || row.length) end(); cut = cut || n > 1000;
    }
    if (cut) warn('글이 길어 앞부분만 보여 줍니다. 전체는 받아서 보세요.');
    fit = function () { p.style.zoom = Z; };
  }

  function zoom(z) { Z = z; V.style.setProperty('--z', z); if (fit) fit(); }
  addEventListener('resize', function () { if (fit) fit(); });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) e.preventDefault(); }, true);   // 문서 안의 링크는 열지 않음
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') parent.postMessage({ esc: 1 }, '*'); });
  addEventListener('message', async function (e) {
    if (e.source !== parent || !e.data) return; if (e.data.zoom) return zoom(e.data.zoom); if (!e.data.kind) return;
    var m = e.data, h = new Uint8Array(m.buf.slice(0, 4)), ole = h[0] === 0xD0 && h[1] === 0xCF, zip = h[0] === 0x50 && h[1] === 0x4B;
    try {
      if (/^(docx|xlsx|pptx)$/.test(m.kind) && !zip) throw new Error(ole ? '암호가 걸린 문서라 미리 볼 수 없습니다' : '문서를 읽지 못했습니다. 보안 프로그램으로 잠긴 문서일 수 있습니다');
      await ({ hwp: hwp, docx: docx, pptx: pptx, xlsx: xlsx, text: text })[m.kind](m); zoom(Z); parent.postMessage({ ok: 1 }, '*');
    } catch (x) { V.textContent = ''; parent.postMessage({ err: x && x.message || '문서를 읽지 못했습니다' }, '*'); }
  });
  parent.postMessage({ ready: 1 }, '*');
})();
