/* 신구대조표 화면 (diff.html). 견주는 판단은 app/text-diff.js. 넣은 글은 저장하지도 보내지도 않는다. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, side = 'a', NOTE = { edit: '문구 수정', add: '신설', del: '삭제' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function runs(td, w) { w.forEach(function (x) { td.append(x[1] ? el('u', '', x[0]) : x[0]); }); return td; }

  function wa(s) { var c = s.charCodeAt(s.length - 1) - 0xAC00; return s + (c >= 0 && c < 11172 && c % 28 === 0 ? '와' : '과'); }

  function draw() {
    var a = $('a').value, b = $('b').value, ok = a.trim() && b.trim(), out = $('out'), mode = $('mode').value; out.textContent = '';
    $('copy').disabled = $('print').disabled = true; $('tip').hidden = true;
    if (!ok) { $('sum').textContent = a.trim() || b.trim() ? '나머지 한쪽 문서도 넣어 주세요.' : '위의 두 칸에 문서를 넣으면 여기에 표가 나옵니다.'; return; }
    var r = TextDiff.compare(a, b), n = r.n, any = n.edit + n.add + n.del + n.move;
    $('sum').textContent = any ? '바뀐 곳: ' + [[n.edit, '문구 수정'], [n.add, '신설'], [n.del, '삭제'], [n.move, '자리만 옮김']].filter(function (x) { return x[0]; }).map(function (x) { return x[1] + ' ' + x[0]; }).join(', ') + '. 바뀌지 않은 문단 ' + n.same + '개.' : '두 글의 문단이 모두 같습니다.';
    if (!any && mode !== 'all') return;
    var t = el('table'), cg = el('colgroup'), hd = el('tr'), tb = el('tbody'); ['43%', '43%', '14%'].forEach(function (w) { var c = el('col'); c.style.width = w; cg.append(c); });
    [$('ha').value || '현행', $('hb').value || '개정안', '비고'].forEach(function (x) { var h = el('th', '', x); h.scope = 'col'; hd.append(h); });
    var th = el('thead'); th.append(hd); t.append(cg, th, tb);
    var cut = false; r.rows.forEach(function (o) {
      if (o.kind === 'same' && mode === 'edit') return;
      if (o.kind === 'same' && mode === 'short') { if (cut) return; cut = true; } else cut = false;
      var tr = el('tr'), x, y, z = el('td', 'c', o.move ? '자리 옮김' : NOTE[o.kind] || ''); z.contentEditable = 'true'; z.setAttribute('aria-label', '비고');
      if (o.kind === 'same') { x = el('td', cut ? 'q' : '', cut ? '(생  략)' : o.a); y = el('td', cut ? 'q' : '', cut ? '(' + wa($('ha').value.trim() || '현행') + ' 같음)' : o.b); }
      else if (o.kind === 'edit') { x = runs(el('td'), o.wa); y = runs(el('td'), o.wb); }
      else if (o.kind === 'add') { x = el('td', 'q', o.move ? '<자리 옮김>' : '<신  설>'); y = runs(el('td'), [[o.b, !o.move]]); }
      else { x = runs(el('td'), [[o.a, !o.move]]); y = el('td', 'q', o.move ? '<자리 옮김>' : '<삭  제>'); }
      tr.append(x, y, z); tb.append(tr);
    });
    if ($('title').value) out.append(el('h3', '', $('title').value)); out.append(t);
    $('copy').disabled = $('print').disabled = false; $('tip').hidden = false;
  }

  /* 한글 · 워드에 표 그대로 붙도록 모양을 칸마다 적어 넣은 HTML 로 복사한다 */
  function rich() {
    var t = $('out').querySelector('table').cloneNode(true), W = ['43%', '43%', '14%'];
    t.setAttribute('style', 'border-collapse:collapse;width:100%'); t.setAttribute('border', '1');
    t.querySelectorAll('tr').forEach(function (tr) { Array.prototype.forEach.call(tr.children, function (c, i) { var h = c.tagName === 'TH'; c.removeAttribute('contenteditable'); c.removeAttribute('aria-label'); c.setAttribute('width', W[i]); c.setAttribute('style', 'border:1px solid #000;padding:4px 6px;vertical-align:top;text-align:' + (h || i === 2 ? 'center' : 'left') + (h ? ';background:#eeeeee;font-weight:bold' : '')); c.removeAttribute('class'); }); });
    var h = $('out').querySelector('h3'); return (h ? '<p style="text-align:center"><b>' + h.innerHTML + '</b></p>' : '') + t.outerHTML;
  }
  function plain() { return Array.prototype.map.call($('out').querySelectorAll('tr'), function (tr) { return Array.prototype.map.call(tr.children, function (c) { return c.textContent; }).join('\t'); }).join('\n'); }
  async function copy() {
    var ok = false, h = rich(), p = plain();
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([h], { type: 'text/html' }), 'text/plain': new Blob([p], { type: 'text/plain' }) })]); ok = true; }
    catch (e) { var on = function (ev) { ev.preventDefault(); ev.clipboardData.setData('text/html', h); ev.clipboardData.setData('text/plain', p); ok = true; }; document.addEventListener('copy', on); try { document.execCommand('copy'); } catch (x) { } document.removeEventListener('copy', on); }
    var b = $('copy'), o = b.dataset.label || (b.dataset.label = b.textContent); b.textContent = ok ? '복사했습니다' : '복사하지 못했습니다'; clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = o; }, 1800);
  }

  var timer; function later() { clearTimeout(timer); timer = setTimeout(draw, 250); }
  async function open(f, s) { if (!f) return; var m = $('n' + s); try { $(s).value = await FileText.read(f); m.className = 'small'; m.textContent = f.name; } catch (e) { m.className = 'small bad'; m.textContent = e.message; return; } draw(); }
  ['a', 'b'].forEach(function (s) { $(s).addEventListener('input', function () { $('n' + s).textContent = ''; later(); }); });
  ['title', 'ha', 'hb'].forEach(function (i) { $(i).addEventListener('input', later); }); $('mode').onchange = draw;
  document.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () { side = b.dataset.pick; $('file').click(); }; }); $('file').onchange = function () { open(this.files[0], side); this.value = ''; };
  $('swap').onclick = function () { var x = $('a').value, y = $('na').textContent; $('a').value = $('b').value; $('b').value = x; $('na').textContent = $('nb').textContent; $('nb').textContent = y; draw(); };
  $('clear').onclick = function () { $('a').value = $('b').value = $('na').textContent = $('nb').textContent = ''; draw(); $('a').focus(); };
  $('demo').onclick = function () {
    $('a').value = '제1조(목적) 이 지침은 가나과정의 운영에 필요한 사항을 정한다.\n제2조(교육 시간) 교육 시간은 하루 6시간으로 한다.\n제3조(평가) 필기 평가를 한 번 한다.\n제4조(교재) 교재는 인쇄물로 나누어 준다.';
    $('b').value = '제1조(목적) 이 지침은 가나과정의 운영에 필요한 사항을 정한다.\n제2조(교육 시간) 교육 시간은 하루 7시간으로 한다.\n제3조(평가) 필기 평가와 실기 평가를 한 번씩 한다.\n제4조(만족도 조사) 교육을 마치는 날 만족도를 조사한다.'; $('na').textContent = $('nb').textContent = '지어낸 예시입니다'; draw();
  };
  $('copy').onclick = copy; $('print').onclick = function () { window.print(); };
  document.querySelectorAll('.drop').forEach(function (d) { ['dragover', 'dragleave', 'drop'].forEach(function (t) { d.addEventListener(t, function (e) { if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); d.classList.toggle('over', t === 'dragover'); if (t === 'drop') open(e.dataTransfer.files[0], d.dataset.side); }); }); });
  window.addEventListener('dragover', function (e) { e.preventDefault(); }); window.addEventListener('drop', function (e) { e.preventDefault(); });
  if (window.self !== window.top) document.querySelector('.bar').hidden = true;
  draw();
})();
