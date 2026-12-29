/* 공유용 HTML 의 화면 (app/share.js 가 파일 안에 담음): 왼쪽 장 목록 · 가운데 화면 · 아래 내용 / 대본 / 코드.
   주소 끝이 #present 이면 같은 파일을 발표 화면으로 연다. */
(function () {
  if (location.hash === '#present') { document.body.className = 'present'; var p = document.createElement('script'); p.textContent = document.getElementById('svPresent').textContent; document.body.appendChild(p); return; }
  var D = window.EMBEDDED_DECK, V = window.SHARE, N = D.slides.length, cur = -1, tab = 'text', $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('style'); css.textContent = [
    'html,body{margin:0;height:auto;overflow:auto;background:#F3F4F6;color:#1B2230;font-family:"Pretendard Variable","Malgun Gothic",sans-serif;word-break:keep-all;user-select:text;-webkit-user-select:text}',
    '.sv-top,.sv-w,.sv-l,.sv-t,.sv-p,.sv-b,.sv-c pre{box-sizing:border-box}.sv button.sv-b,.sv button.sv-t{font:inherit;color:inherit;cursor:pointer}',
    '.sv-top{position:sticky;top:0;z-index:5;display:flex;gap:10px;align-items:center;padding:10px 20px;background:#fff;border-bottom:1px solid #DDE1E8}.sv-top h1{flex:1;min-width:0;margin:0;font-size:18px;line-height:1.35}.sv-top small{display:block;font-weight:400;font-size:13px;color:#5B6474}',
    '.sv-b{border:1px solid #C9CFDA;background:#fff;border-radius:9px;padding:9px 14px;font-size:15px;white-space:nowrap}.sv-b:hover{background:#EEF1F6}.sv-b[disabled]{opacity:.4;cursor:default}.sv-b.on{background:#1F2A44!important;border-color:#1F2A44;color:#fff!important}',
    '.sv-w{display:grid;grid-template-columns:230px minmax(0,1fr);gap:22px;max-width:1500px;margin:0 auto;padding:18px 20px 60px}',
    '.sv-l{position:sticky;top:78px;max-height:calc(100vh - 96px);overflow:auto;display:flex;flex-direction:column;gap:10px;padding:3px}',
    '.sv-t{border:0;background:none;padding:0;text-align:left;flex:none;width:100%}.sv-t>i{display:block;position:relative;overflow:hidden;aspect-ratio:16/9;border-radius:7px;background:#DDE1E8;box-shadow:0 0 0 1px #C9CFDA;pointer-events:none}.sv-t.on>i{box-shadow:0 0 0 3px #D9480F}.sv-t>span{display:block;font-size:13px;line-height:1.4;margin-top:5px;color:#3B4454;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sv-t.on>span{color:#B53A08;font-weight:700}',
    '.sv .slide{position:absolute;left:0;top:0;transform-origin:0 0}',
    '.sv-s{position:relative;overflow:hidden;width:100%;max-width:calc((100vh - 230px)*16/9);min-width:min(100%,560px);margin:0 auto;aspect-ratio:16/9;border-radius:10px;background:#000;box-shadow:0 6px 24px rgba(20,30,50,.18)}',
    '.sv-n{display:flex;justify-content:center;align-items:center;gap:14px;margin:14px 0}.sv-n>b{min-width:80px;text-align:center;font-variant-numeric:tabular-nums}',
    '.sv-tabs{display:flex;gap:8px;margin-bottom:12px}.sv-p{background:#fff;border:1px solid #DDE1E8;border-radius:12px;padding:20px 24px;font-size:17px;line-height:1.7}.sv-p h2{margin:0 0 12px;font-size:23px;line-height:1.4}.sv-p p{margin:0 0 12px;white-space:pre-line}.sv-p .m{color:#5B6474;font-size:15px}',
    '.sv-p table{border-collapse:collapse;margin:0 0 14px}.sv-p td,.sv-p th{border:1px solid #C9CFDA;padding:6px 12px;text-align:left}.sv-p th{background:#F3F4F6}.sv-x{overflow:auto}',
    '.sv-c{margin:0 0 18px}.sv-c>div{display:flex;align-items:center;gap:10px;margin-bottom:8px}.sv-c>div b{flex:1}.sv-c pre{margin:0;max-height:520px;overflow:auto;background:#171C28;color:#DCE3F0;border-radius:10px;padding:16px;font:14px/1.6 Consolas,"D2Coding",monospace;white-space:pre;tab-size:2}.sv-c .k{color:#8EC5FF}.sv-c .s{color:#A8E3A1}.sv-c .n{color:#FFC07A}',
    '@media(max-width:860px){.sv-w{display:block;padding:12px}.sv-l{position:static;flex-direction:row;max-height:none;margin-bottom:12px}.sv-t{width:132px}.sv-top{padding:10px 12px;flex-wrap:wrap}.sv-top h1{flex:1 0 100%;font-size:17px}.sv-s{max-width:none;min-width:0}.sv-p{padding:16px}}',
    '@media print{.sv-top button,.sv-l,.sv-n,.sv-tabs{display:none}}'].join('\n');
  document.head.appendChild(css);
  var root = document.createElement('div'); root.className = 'sv';
  root.innerHTML = '<header class="sv-top"><h1>' + esc(V.title) + '<small>슬라이드 ' + N + '장 · ' + esc(V.made) + '</small></h1>' + (V.code ? '<button class="sv-b" id="svAll">전체 코드 받기</button>' : '') + '<button class="sv-b on" id="svPlay">발표 화면으로 보기</button></header>'
    + '<div class="sv-w"><nav class="sv-l" id="svList" aria-label="장 목록"></nav><main><div class="sv-s" id="svStage"></div><div class="sv-n"><button class="sv-b" id="svPrev">이전 장</button><b id="svNo"></b><button class="sv-b" id="svNext">다음 장</button></div><div class="sv-tabs" id="svTabs"></div><section class="sv-p" id="svPane"></section></main></div>';
  document.body.appendChild(root);

  function fit(box) { var s = box.querySelector('.slide'); if (s) s.style.transform = 'scale(' + box.clientWidth / SLIDE_W + ')'; }
  function draw(box, i, live) { window.GYOAN_LIVE = live; box.textContent = ''; box.appendChild(renderSlide(D.slides[i], D, live ? { mode: 'present', step: maxStep(D.slides[i]), back: true } : { mode: 'thumb' })); window.GYOAN_LIVE = false; fit(box); }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); draw(e.target, +e.target.dataset.i, false); }); }, { rootMargin: '300px' });
  V.slides.forEach(function (s, i) { var b = document.createElement('button'); b.className = 'sv-t'; b.innerHTML = '<i data-i="' + i + '"></i><span>' + (i + 1) + '. ' + esc(s.title) + '</span>'; b.onclick = function () { go(i); }; $('svList').appendChild(b); io.observe(b.firstChild); });

  function save(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  function copy(text, btn) { // 파일로 연 화면에서도 되도록 옛 방식도 씀
    var ok = function (y) { var t = btn.textContent; btn.textContent = y ? '복사했습니다' : '복사하지 못했습니다'; setTimeout(function () { btn.textContent = '복사'; }, 1600); };
    var old = function () { var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); var r = false; try { r = document.execCommand('copy'); } catch (e) { } ta.remove(); ok(r); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { ok(true); }, old); else old();
  }
  function color(c) { return esc(c).replace(/(&quot;|")((?:\\.|(?!\1)[^\\])*?)\1(\s*:)?|(:\s*|^\s*)(-?\d[\d.eE+-]*|true|false|null)(?=,?$)/gm, function (m, q, t, colon, pre, num) { return num != null ? pre + '<span class="n">' + num + '</span>' : colon ? '<span class="k">' + q + t + q + '</span>' + colon : '<span class="s">' + q + t + q + '</span>'; }); }
  function codeBox(name, code, json) { var d = document.createElement('div'); d.className = 'sv-c'; d.innerHTML = '<div><b>' + esc(name) + '</b><button class="sv-b">복사</button></div><pre tabindex="0">' + (json ? color(code) : esc(code)) + '</pre>'; d.querySelector('button').onclick = function () { copy(code, this); }; return d; }
  function block(b) {
    if (b.t === 'text') return '<p>' + esc(b.text) + '</p>';
    if (b.t === 'list') return '<ul>' + b.text.split('\n').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (b.t === 'code') return '<div class="sv-c"><pre>' + esc(b.text) + '</pre></div>';
    if (b.t === 'table') return '<div class="sv-x">' + (b.chart ? '<p class="m">도표의 숫자' + (b.unit ? ' (단위: ' + esc(b.unit) + ')' : '') + '</p>' : '') + '<table>' + b.rows.map(function (r, i) { var t = i ? 'td' : 'th'; return '<tr>' + r.map(function (c) { return '<' + t + '>' + esc(c) + '</' + t + '>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
    if (b.t === 'image') return '';
    if (b.t === 'fx') return '<p class="m">움직이는 효과: ' + esc(b.name) + '</p>';
    if (b.t === 'link') return '<p class="m">' + (/^https?:/i.test(b.url) ? '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.name) + ' 열기</a>' : esc(b.name)) + '</p>';
    return '<p class="m">' + esc(b.text) + '</p>';
  }
  function pane() {
    var s = V.slides[cur], P = $('svPane'), T = [['text', '내용']]; if (V.notes) T.push(['notes', '강의 대본']); if (V.code) T.push(['code', '코드']);
    $('svTabs').innerHTML = T.map(function (t) { return '<button class="sv-b' + (t[0] === tab ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    P.textContent = '';
    if (tab === 'text') { P.innerHTML = '<h2>' + esc(s.title) + '</h2>' + s.blocks.map(block).join(''); var im = s.blocks.filter(function (b) { return b.t === 'image'; }); if (im.length) P.insertAdjacentHTML('beforeend', '<p class="m">쓰인 그림: ' + im.map(function (b) { return esc(b.file); }).join(', ') + '</p>'); }
    else if (tab === 'notes') P.innerHTML = s.notes ? '<p>' + esc(s.notes) + '</p>' : '<p class="m">이 장에는 대본이 없습니다.</p>';
    else {
      P.appendChild(codeBox('이 장의 코드 (JSON)', s.code, true));
      var seen = {}; s.blocks.forEach(function (b) { var f = b.t === 'fx' && V.fx[b.path]; if (f && !seen[b.path]) { seen[b.path] = 1; P.appendChild(codeBox('효과 「' + f.name + '」 코드 (HTML)', f.code, false)); } });
    }
  }
  function go(i, quiet) {
    i = Math.max(0, Math.min(N - 1, i)); if (i === cur) return; cur = i; draw($('svStage'), i, true); pane();
    $('svNo').textContent = (i + 1) + ' / ' + N; $('svPrev').disabled = !i; $('svNext').disabled = i === N - 1;
    Array.from($('svList').children).forEach(function (b, k) { b.classList.toggle('on', k === i); if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    var L = $('svList'), b = L.children[i]; if (L.scrollHeight > L.clientHeight + 2) { if (b.offsetTop < L.scrollTop || b.offsetTop + b.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = b.offsetTop - L.clientHeight / 3; } else if (L.scrollWidth > L.clientWidth) L.scrollLeft = b.offsetLeft - 40;
    if (!quiet) try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) { }
  }
  $('svTabs').onclick = function (ev) { var b = ev.target.closest('[data-t]'); if (b) { tab = b.dataset.t; pane(); } };
  $('svPrev').onclick = function () { go(cur - 1); }; $('svNext').onclick = function () { go(cur + 1); };
  $('svPlay').onclick = function () { window.open(location.href.split(/[?#]/)[0] + '?start=' + cur + '#present', '_blank'); };
  if ($('svAll')) $('svAll').onclick = function () { var all = JSON.parse(V.deckCode); all.slides = V.slides.map(function (s) { return JSON.parse(s.code); }); save((V.title || '교안').replace(/[\\/:*?"<>|]/g, '_') + '.json', JSON.stringify(all, null, 2)); };
  addEventListener('keydown', function (ev) { if (ev.ctrlKey || ev.altKey || ev.metaKey || /^(INPUT|TEXTAREA|PRE)$/.test((ev.target || {}).tagName || '')) return; if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); go(cur + 1); } else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); go(cur - 1); } });
  addEventListener('resize', function () { root.querySelectorAll('.sv-s,.sv-t>i').forEach(fit); });
  go((parseInt(location.hash.slice(1), 10) || 1) - 1, true);
})();
