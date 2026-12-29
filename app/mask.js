/* 개인정보 가리기 화면 (mask.html). 판단은 app/mask-core.js. 넣은 글은 저장하지도 보내지도 않는다. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, C = window.MaskCore;
  var off = {}, on = {}, words = [], hits = [], book = null, fixed = false, shown = '';
  function id(h) { return h.kind + '|' + C.norm(h.kind, h.v); }
  function hidden(h) { return h.sure || on[id(h)] ? !off[id(h)] : false; }

  function draw() {
    var text = $('src').value; hits = C.find(text, { words: words, names: Object.keys(on).filter(function (i) { return i.indexOf('이름|') === 0 && !off[i]; }).map(function (i) { return i.slice(3); }) });
    var use = hits.filter(hidden), m = C.mask(text, use, {}, fixed ? book : null); /* 한 번 복사한 뒤에는 짝을 바꾸지 않고 이어서 센다 */ book = m.book; shown = m.text;
    /* 보이는 글: 가린 말은 누르면 풀리고, 푼 말은 누르면 다시 가려진다 */
    var out = $('out'), p = 0, f = document.createDocumentFragment(); out.textContent = '';
    hits.forEach(function (h) {
      f.append(text.slice(p, h.s)); p = h.e; var hid = hidden(h), k = document.createElement('mark');
      k.textContent = hid ? book.map[id(h)] : h.v; k.className = hid ? '' : h.sure ? 'off' : 'ask'; k.tabIndex = 0; k.setAttribute('role', 'button');
      k.title = hid ? '누르면 풀립니다 (원래 말: ' + h.v + ')' : '누르면 가려집니다'; k.dataset.id = id(h); f.append(k);
    });
    f.append(text.slice(p)); out.append(f);
    var asks = {}, n = 0; hits.forEach(function (h) { if (!h.sure && !on[id(h)] && !off[id(h)]) { if (!asks[id(h)]) { asks[id(h)] = h.v; n++; } } });
    var box = $('ask'); box.textContent = '';
    if (n) {
      var t = document.createElement('p'); t.className = 'small'; t.textContent = '혹시 가려야 할 말입니까? 누르면 가려집니다.'; box.append(t);
      var c = document.createElement('div'); c.className = 'chips';
      Object.keys(asks).slice(0, 40).forEach(function (i) { var b = document.createElement('button'); b.type = 'button'; b.textContent = asks[i]; b.dataset.id = i; c.append(b); });
      box.append(c);
    }
    $('copy').disabled = !text.trim();
    $('count').textContent = text.trim() ? '가린 곳 ' + use.length + '군데' : '';
    var w = C.warn(text), e = $('warn'); e.textContent = '';
    w.forEach(function (x) { var d = document.createElement('div'); d.className = 'warn'; var b = document.createElement('b'); b.textContent = x.name + '일 수 있습니다. '; d.append(b, x.name === '비공개 업무자료' ? '개인정보를 가려도 외부 AI 에 넣으면 안 되는 자료일 수 있으니 정보보안 담당자에게 먼저 확인하세요.' : '사람을 알아볼 수 있는 자료라면 이 내용은 빼고 넣으세요.', ' (찾은 말: ' + x.words.slice(0, 6).join(', ') + ')'); e.append(d); });
    back();
  }
  function toggle(i) { var h = hits.find(function (x) { return id(x) === i; }); if (!h) return; if (hidden(h)) { off[i] = 1; delete on[i]; } else { delete off[i]; if (!h.sure) on[i] = 1; } draw(); }
  function back() {
    var t = $('ans').value, r = C.restore(t, book || { back: {} }); $('res').textContent = t ? r.text : ''; $('copy2').disabled = !t;
    $('left').textContent = !t ? '' : r.left.length ? '짝을 모르는 자리표: ' + r.left.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' ') : r.used ? '모두 되돌렸습니다' : '되돌릴 자리표가 없습니다';
  }
  async function copy(text, btn) {
    var ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { var a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { } a.remove(); }
    var o = btn.dataset.label || (btn.dataset.label = btn.textContent); btn.textContent = ok ? '복사했습니다' : '복사하지 못했습니다'; clearTimeout(btn._t); btn._t = setTimeout(function () { btn.textContent = o; }, 1600);
  }

  /* 파일에서 글자만 읽기 */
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
  async function open(f) { if (!f) return; try { fresh(await readFile(f)); } catch (e) { fresh(''); $('warn').innerHTML = ''; var d = document.createElement('div'); d.className = 'warn'; d.textContent = e.message; $('warn').append(d); } }
  function fresh(t) { off = {}; on = {}; words = []; book = null; fixed = false; $('ans').value = ''; $('src').value = t; draw(); }

  var timer; $('src').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(draw, this.value.length > 20000 ? 400 : 60); });
  $('ans').addEventListener('input', back);
  $('out').addEventListener('click', function (e) { var k = e.target.closest('mark'); if (k) toggle(k.dataset.id); });
  $('out').addEventListener('keydown', function (e) { var k = e.target.closest('mark'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(k.dataset.id); } });
  $('ask').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) toggle(b.dataset.id); });
  function addWord() { var w = $('word').value.trim(); if (!w) return; if (words.indexOf(w) < 0) words.push(w); delete off['직접|' + w]; $('word').value = ''; draw(); }
  $('add').onclick = addWord; $('word').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) addWord(); });
  /* 결과 글에서 끌어 고른 말은 [더 가릴 말] 칸에 들어간다 */
  $('out').addEventListener('mouseup', function () { var s = String(getSelection()).trim(); if (s && s.length <= 40 && !/[\n\[\]]/.test(s)) $('word').value = s; });
  $('copy').onclick = function () { clearTimeout(timer); draw(); fixed = true; copy(shown, this); };
  $('copy2').onclick = function () { copy($('res').textContent, this); };
  $('clear').onclick = function () { fresh(''); $('src').focus(); };
  $('pick').onclick = function () { $('file').click(); }; $('file').onchange = function () { open(this.files[0]); this.value = ''; };
  var d = $('drop'); ['dragover', 'dragleave', 'drop'].forEach(function (t) { d.addEventListener(t, function (e) { if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); d.classList.toggle('over', t === 'dragover'); if (t === 'drop') open(e.dataTransfer.files[0]); }); });
  window.addEventListener('dragover', function (e) { e.preventDefault(); }); window.addEventListener('drop', function (e) { e.preventDefault(); });
  draw();
})();
