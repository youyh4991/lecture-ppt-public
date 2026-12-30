/* Fire box 미리보기 창: 내려받기 전에 파일을 이 화면에서 봄. BoxView.open({ name, type, size, take() → Blob, save(blob) })
   받은 내용은 창이 떠 있는 동안만 메모리에 두고, 닫으면 버림(기기에 저장하지 않음).
   사진 · 영상 · 소리 = 브라우저  /  PDF = pdf.js(Apache-2.0)  /  그 밖의 문서 = 격리된 칸(box-doc.html + app/box-doc.js) */
(function () {
  'use strict';
  var EXT = { pdf: 'pdf', hwp: 'hwp', hwpx: 'hwp', docx: 'docx', xlsx: 'xlsx', xlsm: 'xlsx', pptx: 'pptx', ppsx: 'pptx' };
  'txt csv tsv md log json xml html htm js css py ini srt vtt'.split(' ').forEach(function (x) { EXT[x] = 'text'; });
  'jpg jpeg png gif webp bmp svg avif ico heic heif jfif'.split(' ').forEach(function (x) { EXT[x] = 'image'; });
  'mp4 m4v mov webm mkv avi 3gp ogv'.split(' ').forEach(function (x) { EXT[x] = 'video'; }); 'mp3 m4a wav ogg oga aac flac opus'.split(' ').forEach(function (x) { EXT[x] = 'audio'; });
  function kindOf(name, type) { var e = /\.([^.]+)$/.exec(name || ''), k = e && EXT[e[1].toLowerCase()]; return k || (/^(image|video|audio)\//.exec(type || '') || [])[1] || (type === 'application/pdf' ? 'pdf' : /^text\//.test(type || '') ? 'text' : ''); }
  var OLD = { doc: '워드 옛 형식(.doc)', xls: '엑셀 옛 형식(.xls)', ppt: 'PowerPoint 옛 형식(.ppt)', zip: '압축 파일' };
  var STYLE = '.bv{position:fixed;inset:0;z-index:900;display:flex;flex-direction:column;background:#6b7280}.bv-bar{display:flex;gap:8px;align-items:center;padding:8px 12px;padding-top:max(8px,env(safe-area-inset-top));background:#121826;color:#fff}.bv-bar b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15.5px}'
    + '.bv-bar button{font:inherit;font-size:14px;font-weight:700;min-width:42px;min-height:42px;padding:8px 13px;border:0;border-radius:9px;background:#fff;color:#121826;cursor:pointer;white-space:nowrap;flex:none}.bv-bar button.go{background:#C4321A;color:#fff}.bv-bar button:disabled{opacity:.55}.bv-bar .z[hidden]{display:none}'
    + '.bv-body{flex:1;min-height:0;position:relative;overflow:auto;-webkit-overflow-scrolling:touch}.bv-body iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.bv-body .pic{display:block;margin:0 auto;object-fit:contain}.bv-body video{display:block;width:100%;height:100%;background:#000}.bv-body audio{display:block;width:min(560px,90%);margin:80px auto}'
    + '.bv-pgs{padding:12px;width:max-content;min-width:100%;box-sizing:border-box}.bv-pg{background:#fff;margin:0 auto 12px;box-shadow:0 2px 10px rgba(0,0,0,.3)}.bv-pg canvas{display:block;width:100%;height:100%}'
    + '.bv-msg{position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;padding:24px;text-align:center;font-size:16px;line-height:1.6;color:#fff;background:#6b7280}.bv-msg .spin{width:26px;height:26px;border-color:rgba(255,255,255,.35);border-top-color:#fff}@media(max-width:640px){.bv-bar{flex-wrap:wrap}.bv-bar b{flex:1 0 100%}.bv-bar .sp{flex:1}}';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var pdfLib = null;
  function pdfjs() { return pdfLib || (pdfLib = import(new URL('app/vendor/pdfjs/pdf.min.js', document.baseURI).href).then(function (L) { L.GlobalWorkerOptions.workerSrc = new URL('app/vendor/pdfjs/pdf.worker.min.js', document.baseURI).href; return L; }, function (e) { pdfLib = null; throw new Error('미리보기에 필요한 파일을 받지 못했습니다. 인터넷 연결을 확인하세요'); })); }
  var hwpLib = null;
  function hwpCode() {
    function get(u, how) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r[how](); }); }
    return hwpLib || (hwpLib = Promise.all([get('app/vendor/rhwp/rhwp.js', 'text'), get('app/vendor/rhwp/rhwp_bg.wasm', 'arrayBuffer')]).then(function (a) { return { js: a[0], wasm: a[1] }; }, function () { hwpLib = null; throw new Error('미리보기에 필요한 파일을 받지 못했습니다. 인터넷 연결을 확인하세요'); }));
  }

  var open1 = null;   // 떠 있는 창을 닫는 함수
  async function open(f) {
    if (open1) open1();
    if (!document.getElementById('bvCss')) { var st = el('style'); st.id = 'bvCss'; st.textContent = STYLE; document.head.appendChild(st); }
    var kind = kindOf(f.name, f.type), blob = null, url = '', dead = false, off = [], z = 1, setZ = null, back = document.activeElement;
    var bg = el('div', 'bv'), bar = el('div', 'bv-bar'), ttl = el('b', '', f.name), minus = el('button', 'z', '−'), plus = el('button', 'z', '+'), sp = el('span', 'sp'), get = el('button', 'go', '받기'), x = el('button', '', '닫기'), body = el('div', 'bv-body');
    bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', f.name + ' 미리보기'); minus.setAttribute('aria-label', '작게'); plus.setAttribute('aria-label', '크게'); ttl.title = f.name; minus.hidden = plus.hidden = true; get.disabled = true; body.tabIndex = 0;
    [minus, plus, get, x].forEach(function (b) { b.type = 'button'; }); bar.append(ttl, minus, plus, sp, get, x); bg.append(bar, body); document.body.appendChild(bg); var ov = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; x.focus();
    function say(t, spin) { body.replaceChildren(); var m = el('div', 'bv-msg'); m.setAttribute('role', 'status'); if (spin) m.appendChild(el('span', 'spin')); m.appendChild(el('div', '', t)); body.appendChild(m); return m; }
    function fail(t) { if (dead) return; minus.hidden = plus.hidden = true; say(t + (blob ? '. [받기]를 눌러 받아서 여세요.' : '')); }
    /* 닫기: 단추 · Esc · 휴대폰의 뒤로 가기 */
    function shut() { if (dead) return; dead = true; open1 = null; off.forEach(function (g) { try { g(); } catch (e) { } }); bg.remove(); document.documentElement.style.overflow = ov; if (url) URL.revokeObjectURL(url); blob = null; if (back && back.isConnected) back.focus(); }
    function close() { if (dead) return; shut(); if (history.state && history.state.bv) history.back(); }
    open1 = shut; if (!(history.state && history.state.bv)) history.pushState({ bv: 1 }, '');
    function on(t, n, g) { t.addEventListener(n, g); off.push(function () { t.removeEventListener(n, g); }); }
    on(window, 'popstate', shut); x.onclick = close; get.onclick = function () { f.save(blob); };
    on(document, 'keydown', function (e) { if (document.querySelector('.modal-bg')) return; if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { var B = [minus, plus, get, x].filter(function (b) { return !b.hidden && !b.disabled; }), i = B.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === B.length - 1) { e.preventDefault(); B[e.shiftKey ? B.length - 1 : 0].focus(); } } });
    function zoomable(g) { setZ = g; minus.hidden = plus.hidden = false; } function step(k) { z = Math.min(4, Math.max(0.5, Math.round(z * k * 100) / 100)); if (Math.abs(z - 1) < 0.06) z = 1; if (setZ) setZ(z); } minus.onclick = function () { step(0.8); }; plus.onclick = function () { step(1.25); };

    say('파일을 불러오는 중입니다…', true);
    try { blob = await f.take(); } catch (e) { return fail('불러오지 못했습니다: ' + e.message); }
    if (dead) return; get.disabled = false;
    if (!blob.size) return fail('빈 파일입니다');
    if (!kind) { var ex = (/\.([^.]+)$/.exec(f.name) || [])[1]; return fail((OLD[(ex || '').toLowerCase()] || '이 형식') + '은 미리 볼 수 없습니다'); }
    try {
      if (kind === 'image' || kind === 'video' || kind === 'audio') {
        var ty = f.type || ''; if (/\.svg$/i.test(f.name)) ty = 'image/svg+xml'; if (kind === 'video' && (!ty || ty === 'video/quicktime')) ty = 'video/mp4';   // 아이폰 영상(.mov)은 속이 mp4 와 같은 경우가 많음
        url = URL.createObjectURL(new Blob([blob], { type: ty })); var m = el(kind === 'image' ? 'img' : kind), wait = body.firstChild;
        m.onerror = function () { fail(kind === 'image' ? (/\.hei[cf]$/i.test(f.name) ? '아이폰 사진 형식(HEIC)이라 이 브라우저에서는 보이지 않습니다' : '이 브라우저에서는 보이지 않는 사진입니다') : '이 브라우저에서는 재생되지 않는 형식입니다'); };
        if (kind === 'image') {
          m.className = 'pic'; m.alt = f.name; m.onload = function () { wait.remove(); var fit = function () { var w = m.naturalWidth || 800, h = m.naturalHeight || 600, k = Math.min(1, body.clientWidth / w, body.clientHeight / h) * z; m.style.width = w * k + 'px'; m.style.height = h * k + 'px'; m.style.marginTop = Math.max(0, (body.clientHeight - h * k) / 2) + 'px'; }; fit(); zoomable(fit); on(window, 'resize', fit); };
        } else { m.controls = true; m.playsInline = true; m.onloadedmetadata = function () { wait.remove(); if (kind === 'video' && !m.videoWidth) fail('이 브라우저에서는 화면이 나오지 않는 영상입니다'); }; off.push(function () { m.pause(); m.removeAttribute('src'); m.load(); }); }
        m.src = url; body.appendChild(m); return;
      }
      if (kind === 'pdf') return await pdf();
      await inBox();
    } catch (e) { fail(e.message || '문서를 읽지 못했습니다'); }

    async function pdf() {
      var L = await pdfjs(), dir = new URL('app/vendor/pdfjs/', document.baseURI).href, D, task = L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), cMapUrl: dir + 'cmaps/', cMapPacked: true, wasmUrl: dir + 'wasm/', isEvalSupported: false, enableXfa: false }); off.push(function () { task.destroy(); });
      try { D = await task.promise; } catch (e) { if (dead) return; throw new Error(e.name === 'PasswordException' ? '암호가 걸린 PDF 라 미리 볼 수 없습니다' : 'PDF 를 읽지 못했습니다. 보안 프로그램으로 잠긴 문서일 수 있습니다'); }
      var first = await D.getPage(1), v1 = first.getViewport({ scale: 1 }); if (dead) return;
      var box = el('div', 'bv-pgs'), P = [], live = new Set(), wide = function () { return Math.min(900, body.clientWidth - 24) * z; };
      function place(o) { o.d.style.width = wide() + 'px'; o.d.style.height = wide() * o.r + 'px'; }
      async function draw(o) {
        var W = wide(); if (o.w === W || o.busy) return; o.busy = true;
        try {
          var p = await D.getPage(o.n), v = p.getViewport({ scale: 1 }); o.r = v.height / v.width; place(o); var s = Math.min(W / v.width * Math.min(devicePixelRatio || 1, 2), Math.sqrt(16e6 / (v.width * v.height)));   // 휴대폰이 버티는 크기까지만
          var vp = p.getViewport({ scale: s }), c = el('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); await p.render({ canvas: c, viewport: vp }).promise; if (dead) return; if (live.has(o)) { o.d.replaceChildren(c); o.w = W; }
        } catch (e) { if (!dead) o.d.textContent = '이 쪽은 그리지 못했습니다'; o.w = W; }
        o.busy = false; if (live.has(o) && o.w !== wide()) draw(o);
      }
      var io = new IntersectionObserver(function (l) { l.forEach(function (t) { var o = P[t.target.dataset.i]; if (t.isIntersecting) { live.add(o); draw(o); } else { live.delete(o); o.d.replaceChildren(); o.w = 0; } }); }, { root: body, rootMargin: '900px' }); off.push(function () { io.disconnect(); });
      for (var i = 0; i < D.numPages; i++) { var d = el('div', 'bv-pg'), o = { d: d, n: i + 1, r: v1.height / v1.width, w: 0 }; d.dataset.i = i; P.push(o); place(o); box.appendChild(d); }
      body.replaceChildren(box); P.forEach(function (o) { io.observe(o.d); }); var re = function () { P.forEach(place); live.forEach(draw); }; zoomable(re); on(window, 'resize', re);
    }

    async function inBox() {
      if (blob.size > 60e6) return fail('문서가 너무 커서 미리 볼 수 없습니다');
      var buf = await blob.arrayBuffer(), code = kind === 'hwp' ? await hwpCode() : null; if (dead) return;
      var fr = el('iframe'); fr.setAttribute('sandbox', 'allow-scripts'); fr.title = f.name; fr.style.visibility = 'hidden';
      await new Promise(function (ok, no) {
        var t = setTimeout(function () { no(new Error('미리보기에 필요한 파일을 받지 못했습니다. 인터넷 연결을 확인하세요')); }, 20000); off.push(function () { clearTimeout(t); ok(); });
        on(window, 'message', function (e) {
          if (e.source !== fr.contentWindow || !e.data) return; var d = e.data;
          if (d.ready) { clearTimeout(t); fr.contentWindow.postMessage({ kind: kind, name: f.name, buf: buf, code: code }, '*', [buf]); }   // 받는 쪽의 주소가 없는 칸이라 '*'. 우리가 만든 iframe 에만 보냄
          else if (d.ok) { fr.style.visibility = ''; body.querySelector('.bv-msg').remove(); zoomable(function (n) { fr.contentWindow.postMessage({ zoom: n }, '*'); }); ok(); }
          else if (d.err) no(new Error(String(d.err))); else if (d.esc) close();
        });
        fr.src = 'box-doc.html'; body.appendChild(fr);
      });
    }
  }
  window.BoxView = { open: open, kindOf: kindOf };
})();
