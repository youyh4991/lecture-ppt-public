/* 파일에서 글자만 읽기 (txt · csv · tsv · md · xlsx · hwpx · docx). 「개인정보 가리기」와 「명단으로 만들기」가 같이 쓴다. 기기 안에서만 읽고 보내지 않는다. app/hwp/zip.js 를 먼저 부른다. */
(function () {
  'use strict';
  function xml(u8) { return new DOMParser().parseFromString(new TextDecoder().decode(u8), 'application/xml'); }
  function tags(n, name) { return Array.prototype.slice.call(n.getElementsByTagNameNS('*', name)); }
  async function readFile(f) {
    var ext = f.name.split('.').pop().toLowerCase(), buf = await f.arrayBuffer();
    if (/^(txt|csv|tsv|md)$/.test(ext)) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); } catch (e) { return new TextDecoder('euc-kr').decode(buf); } }
    if (!/^(xlsx|hwpx|docx)$/.test(ext)) throw new Error('이 파일은 읽지 못합니다. 프로그램에서 열어 전체를 복사한 뒤 붙여 넣으세요.');
    var z = await Zip.read(buf), get = function (n) { return z.has(n) ? z.get(n).data : null; }, names = Array.from(z.keys());
    var num = function (a, b) { return (+a.match(/(\d+)\.xml$/)[1]) - (+b.match(/(\d+)\.xml$/)[1]); };
    if (ext === 'xlsx') {
      var ss = get('xl/sharedStrings.xml') ? tags(xml(get('xl/sharedStrings.xml')), 'si').map(function (s) { return tags(s, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); }) : [];
      return names.filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).sort(num).map(function (n) {
        return tags(xml(get(n)), 'row').map(function (r) {
          var a = []; tags(r, 'c').forEach(function (c) { var ref = (c.getAttribute('r') || '').replace(/\d/g, ''), k = 0; for (var i = 0; i < ref.length; i++) k = k * 26 + ref.charCodeAt(i) - 64; var v = tags(c, 'v')[0], ty = c.getAttribute('t'); a[(k || a.length + 1) - 1] = ty === 's' && v ? ss[+v.textContent] : ty === 'inlineStr' ? tags(c, 't').map(function (t) { return t.textContent; }).join('') : v ? v.textContent : ''; });
          return Array.from(a, function (x) { return String(x === undefined ? '' : x).replace(/[\t\r\n]+/g, ' '); }).join('\t');
        }).join('\n');
      }).join('\n\n');
    }
    if (ext === 'hwpx') return names.filter(function (n) { return /section\d+\.xml$/i.test(n); }).sort(num).map(function (n) { return paras(xml(get(n)), 'tbl', 'tr', 'tc'); }).join('\n');
    return paras(xml(get('word/document.xml')), 'tbl', 'tr', 'tc');
  }
  /* 문단마다 한 줄. 표는 칸을 탭으로 이어 이름 칸을 알아보게 한다 */
  function paras(doc, T, R, D) {
    var out = [];
    function own(p) { var s = ''; (function walk(n) { Array.prototype.forEach.call(n.childNodes, function (c) { if (c.nodeType !== 1) return; if (c.localName === T || c.localName === 'p') return; if (c.localName === 't') s += c.textContent; else if (c.localName === 'tab') s += ' '; else walk(c); }); })(p); return s; }
    (function walk(n) { Array.prototype.forEach.call(n.childNodes, function (c) {
      if (c.nodeType !== 1) return;
      if (c.localName === T) { Array.prototype.filter.call(tags(c, R), function (r) { return near(r, T) === c; }).forEach(function (r) { out.push(tags(r, D).filter(function (d) { return near(d, R) === r; }).map(function (d) { return tags(d, 'p').map(own).join(' ').trim(); }).join('\t')); }); return; }
      if (c.localName === 'p') { var s = own(c); if (s.trim() || !c.getElementsByTagNameNS('*', T).length) out.push(s); }
      walk(c);
    }); })(doc);
    return out.join('\n');
  }
  function near(n, name) { n = n.parentNode; while (n && n.localName !== name) n = n.parentNode; return n; }
  window.FileText = { read: readFile };
})();
