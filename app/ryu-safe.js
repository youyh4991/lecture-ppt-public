/* RyuPT — 안전 장치 모음 (교안 목록 · 편집 화면에서 불러옴. common.js · access.js 뒤)
   1) 켤 때마다 고르는 화면을 거쳤는지 확인 (새 탭 · 편집 화면 주소를 바로 열어도)
   2) 접속코드를 5번 틀리면 1분 막기
   3) 관리자로 60분 동안 아무것도 누르지 않으면 고르는 화면으로
   4) 기기 보관함: 저장할 때마다 사본(교안마다 5개), 지운 교안(30일) — 되살리기 · 백업 파일에서 되살리기
   5) 판 번호 표시, 새 판이 받아지면 [새로 고침] 단추
   6) 편집 화면에서 불러오지 못한 그림을 빨갛게 표시 */
'use strict';
(function () {
  var page = (location.pathname.split('/').pop() || 'index.html');
  var isHub = /^gyoan\.html$/.test(page), isEditor = /^(editor|notes)\.html$/.test(page);
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------- 1) 고르는 화면을 거쳤는지 ---------- */
  var gated = function () { try { return sessionStorage.getItem('ryu:gate') === '1'; } catch (e) { return true; } };
  var toGate = function () { location.replace('index.html?next=' + encodeURIComponent(page + location.search + location.hash)); };
  try {
    var bc = ('BroadcastChannel' in window) ? new BroadcastChannel('ryu-gate') : null, waiting = false;
    if (bc) bc.onmessage = function (e) {
      if (e.data === 'q' && gated()) bc.postMessage('a');
      else if (e.data === 'a' && waiting) { waiting = false; try { sessionStorage.setItem('ryu:gate', '1'); } catch (x) { } document.documentElement.style.visibility = ''; }
    };
    if (/^(gyoan|editor|notes|hangul|video|videos)\.html$/.test(page) && !gated() && !window.EMBEDDED_DECK) {
      /* 같은 브라우저의 다른 탭이 이미 고르는 화면을 거쳤으면(새 탭으로 연 경우) 통과, 아니면 고르는 화면으로 */
      if (!bc) toGate();
      else { waiting = true; document.documentElement.style.visibility = 'hidden'; bc.postMessage('q'); setTimeout(function () { if (waiting) toGate(); }, 350); }
    }
  } catch (e) { }

  /* ---------- 2) 접속코드 5번 틀리면 1분 막기 ---------- */
  if (window.Access || typeof Access !== 'undefined') {
    var LK = 'ryu:lock', rd = function () { try { return JSON.parse(localStorage.getItem(LK) || '{}') || {}; } catch (e) { return {}; } }, wr = function (v) { try { localStorage.setItem(LK, JSON.stringify(v)); } catch (e) { } };
    var verify0 = Access.verify.bind(Access);
    Access.verify = async function (code) {
      var s = rd(), now = Date.now();
      if (s.until && s.until > now) throw new Error('여러 번 틀려서 잠시 막았습니다. ' + Math.ceil((s.until - now) / 1000) + '초 뒤에 다시 넣어 주세요.');
      var ok = await verify0(code);
      if (ok) wr({}); else { s.n = (s.n || 0) + 1; if (s.n >= 5) { s = { until: now + 60000, n: 0 }; } wr(s); if (s.until) throw new Error('5번 틀렸습니다. 1분 뒤에 다시 넣어 주세요.'); }
      return ok;
    };

    /* ---------- 3) 관리자 자동 잠금: 고른 시간 동안 어느 창에서도 조작이 없으면 고르는 화면으로 ----------
       조작 시각은 모든 창(발표 화면 포함)이 함께 적으므로, 발표나 편집을 하는 동안에는 잠기지 않는다. 시간은 목록의 [자동 잠금] 에서 고른다 (0 = 끔) */
    var IDLE_STEPS = [60, 120, 0, 30];
    var idleMin = function () { try { var v = localStorage.getItem('ryu:idleMin'); return v == null ? 60 : Math.max(0, +v || 0); } catch (e) { return 60; } };
    var stamp = function () { try { var n = Date.now(); if (n - (stamp.t || 0) > 20000) { stamp.t = n; localStorage.setItem('ryu:act', String(n)); } } catch (e) { } };
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, stamp, { passive: true, capture: true }); });
    stamp();
    setInterval(function () {
      var m = idleMin(); if (!m || !Access.isAdmin) return;
      var last = 0; try { last = +localStorage.getItem('ryu:act') || 0; } catch (e) { }
      if (last && Date.now() - last > m * 60000) { try { sessionStorage.removeItem('ryu:gate'); } catch (e) { } Access.leave(); toGate(); }
    }, 30000);
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('#btnIdle'); if (!b) return;
      var cur = idleMin(), k = IDLE_STEPS.indexOf(cur), nx = IDLE_STEPS[(k + 1) % IDLE_STEPS.length];
      try { localStorage.setItem('ryu:idleMin', String(nx)); } catch (e) { }
      if (typeof toast === 'function') toast(nx ? '자동 잠금: ' + nx + '분 동안 조작이 없으면 접속코드를 다시 묻습니다' : '자동 잠금: 끔 (창을 닫기 전까지 관리자로 유지)', 3500);
    });
  }

  /* ---------- 4) 기기 보관함 (IndexedDB) ---------- */
  var Shelf = window.Shelf = {
    KEEP: 5, DAYS: 30, _db: null,
    db: function () {
      if (this._db) return this._db;
      return this._db = new Promise(function (res, rej) {
        var r = indexedDB.open('ryupt-shelf', 1);
        r.onupgradeneeded = function () { var s = r.result.createObjectStore('items', { keyPath: 'id', autoIncrement: true }); s.createIndex('name', 'name'); };
        r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
      });
    },
    tx: async function (mode, fn) { var db = await this.db(); return new Promise(function (res, rej) { var t = db.transaction('items', mode), out = fn(t.objectStore('items')); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = t.onabort = function () { rej(t.error); }; }); },
    all: async function () { var r = await this.tx('readonly', function (s) { return s.getAll(); }); return (r || []).sort(function (a, b) { return b.at - a.at; }); },
    /* 한 교안의 사본만. 사본이 수백 개 쌓인 기기에서 저장할 때마다 전부 읽으면 화면이 멈추므로(1초 안팎) all 대신 씀 */
    of: async function (name) { var r = await this.tx('readonly', function (s) { return s.index('name').getAll(name); }); return (r || []).sort(function (a, b) { return b.at - a.at; }); },
    get: function (id) { return this.tx('readonly', function (s) { return s.get(id); }); },
    /* 내용(json)을 뺀 목록. 한 개씩 읽어 사본이 많아도 화면이 멈추지 않음 */
    list: async function (name) {
      var db = await this.db();
      return new Promise(function (res, rej) {
        var out = [], st = db.transaction('items').objectStore('items'), r = name ? st.index('name').openCursor(name) : st.openCursor();
        r.onerror = function () { rej(r.error); };
        r.onsuccess = function () { var c = r.result, v; if (!c) return res(out.sort(function (a, b) { return b.at - a.at; })); v = c.value; out.push({ id: v.id, name: v.name, kind: v.kind, at: v.at, slides: v.slides, size: (v.json || '').length }); c.continue(); };
      });
    },
    /* 남긴 사본의 번호를 돌려줌 (못 남겼으면 false) */
    put: async function (name, kind, deck) {
      try {
        var json = typeof deck === 'string' ? deck : JSON.stringify(deck);
        var id = await this.tx('readwrite', function (s) { return s.add({ name: name, kind: kind, at: Date.now(), slides: (deck && deck.slides && deck.slides.length) || 0, json: json }); });
        await this.prune(name).catch(function () { }); return id;
      } catch (e) { return false; /* 보관은 덤 — 실패해도 저장 · 삭제는 그대로 진행 */ }
    },
    /* 저장도 임시 보관도 못 한 작업본: 교안마다 최신 하나만. deck 이 없으면 지움 (저장이 끝났을 때) */
    draft: function (name, deck) {
      var self = this, json = deck && JSON.stringify(deck), n = deck ? deck.slides.length : 0, run = function () { return self._draft(name, json, n); };
      return this._q = (this._q || Promise.resolve()).then(run, run);   // 연달아 불러도 순서대로
    },
    _draft: async function (name, json, slides) {
      try {
        var mine = (await this.of(name)).filter(function (x) { return x.kind === 'draft'; });
        if (json || mine.length) await this.tx('readwrite', function (s) { mine.forEach(function (x) { s.delete(x.id); }); if (json) s.add({ name: name, kind: 'draft', at: Date.now(), slides: slides, json: json }); });
        return true;
      } catch (e) { return false; }
    },
    /* 이 교안의 사본은 5개까지. 날짜가 지난 것(지운 교안 · 작업본 30일)은 모든 교안을 봐야 하므로 하루에 한 번만 */
    prune: async function (name) {
      var n = 0, self = this, kill = (await this.of(name)).filter(function (it) { return it.kind === 'save' && ++n > self.KEEP; }).map(function (it) { return it.id; }), day = '';
      try { day = localStorage.getItem('ryu:shelfDay') || ''; } catch (e) { }
      if (Date.now() - day > 864e5 || Date.now() < day) {
        (await this.list()).forEach(function (it) { if ((it.kind === 'delete' || it.kind === 'draft') && Date.now() - it.at > self.DAYS * 864e5) kill.push(it.id); });
        try { localStorage.setItem('ryu:shelfDay', Date.now()); } catch (e) { }
      }
      if (kill.length) await this.tx('readwrite', function (s) { kill.forEach(function (id) { s.delete(id); }); });
    },
    del: function (id) { return this.tx('readwrite', function (s) { return s.delete(id); }); },
  };
  if (typeof API !== 'undefined' && window.indexedDB) {
    var save0 = API.save.bind(API), remove0 = API.remove.bind(API), rename0 = API.rename.bind(API), renaming = false;
    API.save = async function (name, deck, opts) { var out = await save0(name, deck, opts); if (!renaming) Shelf.put(name, 'save', deck); return out; };
    /* 편집 화면: 저장한 뒤 글자가 상자 밖으로 넘친 장이 있으면 알려 줌 (글 상자 · 표 · 도형) */
    var overflowCheck = function () {
      if (!isEditor || page !== 'editor.html') return;
      setTimeout(async function () {
        try {
          if (typeof window.deckOverflowSoft !== 'function') return;
          var over = await window.deckOverflowSoft(), bad = []; if (!over) return; over.forEach(function (x) { if (bad.indexOf(x.i + 1) < 0) bad.push(x.i + 1); }); /* 표 · 도형까지, 아직 미리보기를 그리지 않은 장까지 잼 (editor.js 의 auditOverflow) */
          if (bad.length && typeof toast === 'function') toast('글자가 상자 밖으로 넘친 장이 있습니다: ' + bad.slice(0, 12).join(', ') + (bad.length > 12 ? ' …' : '') + '장 — 아래 [점검] 을 누르면 어디인지 나옵니다', 12000, { label: bad[0] + '장으로 가기', run: function () { var th = document.querySelectorAll('#thumbs .thumb')[bad[0] - 1]; if (th) th.click(); } });
        } catch (e) { }
      }, 3200);
    };
    var save1 = API.save; API.save = async function (name, deck, opts) { var out = await save1(name, deck, opts); overflowCheck(); return out; };
    API.remove = async function (name) {
      if (renaming) return remove0(name);
      var id = false; try { var d = await API.load(name); if (d) id = await Shelf.put(name, 'delete', d); } catch (e) { }
      Shelf.kept = !!id; /* 목록 화면이 「보관함에서 되살리기」 를 보여도 되는지 */
      try { return await remove0(name); } catch (e) { if (id) Shelf.del(id).catch(function () { }); throw e; } /* 지우지 못했으면 「지운 교안」 에 남기지 않음 */
    };
    API.rename = async function (a, b, c) { renaming = true; try {
      var out = await rename0(a, b, c);
      /* 보관함의 사본도 새 이름을 따라가게 (이름을 바꾼 뒤에도 [이전 저장본 되살리기] 에서 보이도록) */
      try { var mine = (await Shelf.of(a)).filter(function (x) { return x.kind !== 'delete'; }); if (mine.length) await Shelf.tx('readwrite', function (st) { mine.forEach(function (x) { x.name = b; st.put(x); }); }); } catch (e) { }
      return out;
    } finally { renaming = false; } };
  }

  var when = function (t) { var d = new Date(t), p = function (n) { return String(n).padStart(2, '0'); }; return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  var loadJs = function (src) { return new Promise(function (res, rej) { if (typeof Zip !== 'undefined') return res(); var s = document.createElement('script'); s.src = src; s.onload = function () { res(); }; s.onerror = function () { rej(new Error('도구를 불러오지 못했습니다')); }; document.head.appendChild(s); }); };
  /* 교안이 쓰는 그림 · 영상 · 소리의 주소를 모두 찾음(노트 제외). 그림 칸뿐 아니라 효과 화면 주소(fx/…?img=assets/…)와 글 속 그림도 봄.
     fn 이 다른 주소를 돌려주면 그 자리를 바꾼 교안을 돌려줌. 전체 백업 · 되살리기가 같이 씀 */
  /* 앞 글자를 함께 봄: https://다른곳/assets/… 는 우리 파일이 아님 */
  var IN_URL = /(^|[^\w.\/-]|[^\w]\.\.?\/)(assets(?:\/|%2F)[^"'&#?|,;<>()\\]*?\.(?:png|jpe?g|webp|gif|svg|avif|mp4|webm|mov|mp3|m4a|wav|ogg|glb|json|pdf))(?![\w.%])/gi;
  async function eachAsset(v, fn) {
    if (typeof v === 'string') {
      var whole = /^(assets\/[^"?#\\<>]+\.\w+)((?:[?#][\s\S]*)?)$/.exec(v), b;
      if (whole) { b = await fn(whole[1]); return b && b !== whole[1] ? b + whole[2] : v; }
      if (v.indexOf('assets') < 0) return v;
      var hits = [], to = []; v.replace(IN_URL, function (m, pre, t) { hits.push(t); });
      for (var i = 0; i < hits.length; i++) {
        var t = hits[i], path = t, all = /%2F/i.test(t); try { path = decodeURIComponent(t); } catch (e) { }
        b = await fn(path); to.push(!b || b === path ? t : all ? encodeURIComponent(b) : t === path ? b : encodeURI(b));
      }
      var k = 0; return v.replace(IN_URL, function (m, pre) { return pre + to[k++]; });
    }
    if (Array.isArray(v)) { var l = []; for (var j = 0; j < v.length; j++) l.push(await eachAsset(v[j], fn)); return l; }
    if (v && typeof v === 'object') { var o = {}; for (var key in v) o[key] = key === 'notes' ? v[key] : await eachAsset(v[key], fn); return o; }
    return v;
  }
  window.DeckAssets = { each: eachAsset };
  async function freeName(base, names) { var n = base, i = 2; while (names.has(n)) n = base + ' (' + (i++) + ')'; names.add(n); return n; }

  /* only: 교안 이름을 주면 그 교안의 사본만 보여 준다 (내 PC 에서 [이전 저장본 되살리기] 를 눌렀을 때) */
  async function openShelf(only) {
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true" style="width:720px;max-width:95vw;max-height:88vh;overflow:auto"><h3>' + (only ? '이전 저장본 · ' + esc(only) : '보관함') + '</h3>'
      + '<p class="modal-desc">' + (only ? '이 기기에서 저장할 때마다 남긴 사본입니다(5개까지). 다른 기기에서 저장한 것이나 더 오래된 것은 GitHub Desktop 의 <b>History</b> 에 있습니다. ' : '이 기기(브라우저)에만 있는 사본입니다. 저장할 때마다 교안마다 5개까지, 지운 교안은 30일 동안 남습니다. ') + '되살리면 <b>새 이름의 교안</b>으로 만들어지고, 지금 있는 교안은 건드리지 않습니다.</p>'
      + '<div id="shBody" style="display:flex;flex-direction:column;gap:6px;margin:10px 0"></div>'
      + '<div class="actions"><label class="btn" style="cursor:pointer">백업 파일(zip)에서 되살리기<input type="file" id="shZip" accept=".zip" hidden></label><span style="flex:1"></span><button class="btn ink" id="shClose">닫기</button></div></div>';
    document.body.appendChild(bg);
    var close = function () { bg.remove(); }, body = bg.querySelector('#shBody'), changed = false;
    bg.querySelector('#shClose').onclick = function () { close(); if (changed) location.reload(); };
    bg.addEventListener('mousedown', function (ev) { if (ev.target === bg) { close(); if (changed) location.reload(); } });
    var names = new Set(); try { (await API.list()).forEach(function (d) { names.add(d.name); }); } catch (e) { }
    async function restore(id, base, btn) {
      btn.disabled = true; btn.textContent = '되살리는 중…';
      try { var deck = JSON.parse((await Shelf.get(id)).json), nm = await freeName(base, names); deck.title = nm; delete deck.modified; await API.save(nm, deck); changed = true; btn.textContent = '되살림: ' + nm; }
      catch (e) { btn.disabled = false; btn.textContent = '되살리기'; alert('되살리지 못했습니다: ' + e.message); }
    }
    /* 작은 그림은 화면에 들어온 줄만, 하나씩 쉬어 가며 그림 (사본이 수백 개여도 멈추지 않게) */
    var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { seen.unobserve(e.target); line = line.then(function () { return thumb(e.target); }).catch(function () { }); } }); }, { root: bg.firstChild, rootMargin: '200px' }), line = Promise.resolve();
    async function thumb(box) {
      if (!box.isConnected || typeof renderSlide !== 'function') return;
      var it = await Shelf.get(box.itemId), dk = it && JSON.parse(it.json); if (!dk || !dk.slides || !dk.slides[0]) return;
      var sl = renderSlide(dk.slides[0], dk, { mode: 'present', step: Infinity }); sl.style.cssText += ';position:absolute;left:0;top:0;transform-origin:0 0;transform:scale(.05);pointer-events:none'; box.appendChild(sl);
      await new Promise(function (r) { setTimeout(r, 0); });
    }
    async function paint() {
      if (!body.firstChild) body.innerHTML = '<div class="muted" style="font-size:13.5px">사본을 살펴보는 중입니다…</div>';
      var all; try { all = await Shelf.list(only); } catch (e) { body.innerHTML = '<div class="muted" style="font-size:13.5px">이 브라우저에서는 보관함을 열 수 없습니다. 비공개(시크릿) 창이면 보통 창에서 열어 주세요.</div>'; return; }
      var top = bg.firstChild.scrollTop; body.innerHTML = '';
      var tot = all.reduce(function (n, x) { return n + x.size; }, 0), info = document.createElement('div'); info.className = 'muted'; info.style.fontSize = '13px'; info.textContent = '사본 ' + all.length + '개 · 약 ' + (tot / 1048576).toFixed(1) + 'MB'; body.appendChild(info);
      var sec = function (title, items, label) {
        var h = document.createElement('div'); h.style.cssText = 'font-weight:800;margin-top:10px'; h.textContent = title + ' (' + items.length + ')'; body.appendChild(h);
        if (!items.length) { var e = document.createElement('div'); e.className = 'muted'; e.style.fontSize = '13.5px'; e.textContent = '없습니다'; body.appendChild(e); }
        items.forEach(function (it) {
          var row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--ui-border,#DDE2E9);border-radius:10px';
          row.innerHTML = '<div class="shT" style="flex:none;width:96px;height:54px;position:relative;overflow:hidden;border-radius:6px;background:#0B0E16"></div><div style="flex:1 1 160px;min-width:0"><div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(it.name) + '</div><div class="muted" style="font-size:12.5px">' + label + ' ' + when(it.at) + ' · ' + (it.slides || '?') + '장 · ' + Math.max(1, Math.round(it.size / 1024)) + 'KB · 이 기기에만 있음</div></div><button class="btn sm" data-x="1" title="이 사본을 보관함에서 지웁니다">지우기</button><button class="btn sm" data-r="1">되살리기</button>';
          var box = row.querySelector('.shT'); box.itemId = it.id; seen.observe(box);
          row.querySelector('[data-x]').onclick = async function () { if (!confirm('「' + it.name + '」 의 이 사본을 보관함에서 지울까요?\n(저장소에 있는 교안은 그대로입니다)')) return; await Shelf.del(it.id); paint(); };
          row.querySelector('[data-r]').onclick = function () { restore(it.id, it.name + (it.kind === 'delete' ? ' (되살림)' : ' (사본 ' + when(it.at).replace(':', '.') + ')'), this); };
          body.appendChild(row);
        });
      };
      if (!only) sec('지운 교안', all.filter(function (x) { return x.kind === 'delete'; }), '지운 때');
      var dr = all.filter(function (x) { return x.kind === 'draft'; }); if (dr.length) sec('저장하지 못한 작업본', dr, '마지막으로 고친 때');
      sec('저장할 때 남긴 사본', all.filter(function (x) { return x.kind === 'save'; }), '저장한 때');
      bg.firstChild.scrollTop = top; /* 사본 하나를 지워도 보던 자리 그대로 */
    }
    paint();
    bg.querySelector('#shZip').onchange = async function () {
      var f = this.files[0]; if (!f) return;
      var lab, lab0;
      try {
        await loadJs('app/hwp/zip.js');
        var map; try { map = await Zip.open(f); } catch (e) { alert('백업 파일(zip)이 아니거나 파일이 깨져 있습니다. [전체 백업] 으로 받은 zip 파일을 골라 주세요.'); this.value = ''; return; }
        var td = new TextDecoder('utf-8'), todo = [];
        map.forEach(function (get, k) { var m = /^decks\/(.+)\.json$/.exec(k); if (m && !/^(index|_)/.test(m[1])) todo.push({ name: m[1], get: get }); });
        if (!todo.length) { alert('이 파일에는 교안이 없습니다. [전체 백업] 으로 받은 zip 파일을 골라 주세요.'); return; }
        var fresh = todo.filter(function (t) { return !names.has(t.name); });
        if (!confirm('백업 파일에 교안 ' + todo.length + '개가 있습니다.\n\n· 지금 목록에 없는 교안 ' + fresh.length + '개 → 같은 이름으로 되살림\n· 이미 있는 교안 ' + (todo.length - fresh.length) + '개 → 건드리지 않음\n\n되살릴까요?')) return;
        var ok = 0, bad = 0, pics = 0, lost = 0, known = {}; lab = this.parentNode.firstChild; lab0 = lab.textContent;
        /* 교안이 쓰는 그림이 지금 있는지 보고, 없는 것만 백업 파일에서 꺼내 새 이름으로 올린 뒤 교안의 주소를 바꿈 (있는 그림은 건드리지 않음) */
        var TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', json: 'application/json' };
        var pic = async function (a) {
          if (known[a]) return known[a];
          var there = false;
          try { var r = await fetch(API.resolveSrc(a)); there = r.ok; if (r.body && r.body.cancel) r.body.cancel().catch(function () { }); if (!there && API.mode === 'github' && GH.work) there = !!(await GH.blobUrl(a)); } catch (e) { }
          if (there) return known[a] = a;
          var z = map.get(a); if (!z) { lost++; return known[a] = a; }
          var base = a.split('/').pop(), src;
          try { src = await API.upload(new Blob([await z()], { type: TYPES[base.split('.').pop().toLowerCase()] || 'application/octet-stream' }), base); } catch (e) { lost++; return known[a] = a; }
          pics++; return known[a] = src;
        };
        for (var i = 0; i < fresh.length; i++) { lab.textContent = '되살리는 중… ' + (i + 1) + ' / ' + fresh.length; try { var d = await eachAsset(JSON.parse(td.decode(await fresh[i].get())), pic); await API.save(fresh[i].name, d); names.add(fresh[i].name); ok++; } catch (e) { bad++; } }
        changed = changed || ok > 0;
        alert('교안 ' + ok + '개를 되살렸습니다.' + (bad ? ' (' + bad + '개는 실패)' : '') + (pics ? '\n없어진 그림 ' + pics + '개도 백업 파일에서 함께 되살렸습니다.' : '') + (lost ? '\n그림 · 영상 ' + lost + '개는 지금도 없고 백업 파일에도 없어 보이지 않습니다. (백업할 때 「그림도 함께」를 고르지 않았거나 20MB 가 넘는 영상)' : ''));
      } catch (e) { alert('백업 파일을 읽지 못했습니다: ' + e.message); }
      if (lab0) lab.textContent = lab0;
      this.value = '';
    };
  }
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#btnShelf'); if (b) openShelf(); });
  window.openShelf = openShelf;

  /* ---------- 모든 교안의 본문에서 찾기 (목록 화면: 검색창에 낱말을 넣고 Enter) ---------- */
  var deckTexts = null;
  async function allTexts(onProg) {
    var who = typeof DeckVis === 'undefined' || DeckVis.isAdmin(); if (deckTexts && deckTexts.who === who) return deckTexts; /* 접속코드를 넣어 관리자가 되면 다시 읽음 */
    var list = await API.list(), out = [], tmp = document.createElement('div'), memo = {};
    var admin = typeof DeckVis === 'undefined' || DeckVis.isAdmin(), MK = admin ? 'ryu:findMemo' : 'ryu:findMemo:guest'; /* 게스트: 노트(강의 대본)는 찾지 않음. 관리자로 찾아 둔 기록과도 나눠 둠 */
    try { memo = JSON.parse(sessionStorage.getItem(MK) || '{}'); } catch (e) { }
    if (typeof DeckVis !== 'undefined' && !DeckVis.isAdmin() && DeckVis.full()) { var keep = []; for (var j = 0; j < list.length; j++) if (!(await DeckVis.hidden(list[j].name))) keep.push(list[j]); list = keep; } // 게스트: 관리자만(숨김) 교안은 찾지 않음
    var got = new Array(list.length), done = 0, next = 0, one = async function (i) {
      var sig = list[i].sha || list[i].modified || '';
      if (sig && memo[list[i].name] && memo[list[i].name].sig === sig) { got[i] = memo[list[i].name].rows; if (onProg) onProg(++done, list.length); return; }
      var rows = got[i] = [];
      try {
        var d = await API.load(list[i].name);
        (d.slides || []).forEach(function (sl, k) {
          var t = (sl.elements || []).map(function (e) { if (e.type === 'text' || e.type === 'shape') { tmp.innerHTML = String(e.html || e.text || '').replace(/<(br|\/div|\/p|\/li|\/h\d|\/td)\b[^>]*>/gi, ' '); return tmp.textContent; } if (e.type === 'table') return JSON.stringify(e.rows || e.cells || e.data || '').replace(/<[^>]*>/g, ' '); return ''; }).join(' ') + ' ' + (admin ? sl.notes || '' : '');
          rows.push({ name: list[i].name, title: d.title || list[i].name, i: k, t: t });
        });
      } catch (e) { }
      if (sig) memo[list[i].name] = { sig: sig, rows: rows };
      if (onProg) onProg(++done, list.length);
    };
    await Promise.all([0, 1, 2, 3, 4].map(async function () { while (next < list.length) await one(next++); })); /* 다섯 개씩 함께 읽음 */
    got.forEach(function (g) { g.forEach(function (r) { out.push(r); }); }); out.who = who;
    try { sessionStorage.setItem(MK, JSON.stringify(memo)); } catch (e) { } // 이 창을 닫기 전까지 기억 (바뀐 교안만 다시 읽음)
    return deckTexts = out;
  }
  window.ryuTexts = allTexts; /* 첫 화면의 찾기(gate-find.js)도 씀 */
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-find-all]'); if (b) openFind(b.getAttribute('data-find-all')); });
  async function openFind(kw) {
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true" style="width:720px;max-width:95vw;max-height:88vh;overflow:auto"><h3>모든 교안에서 찾기: "' + esc(kw) + '"</h3><div id="fdBody" class="muted" style="margin:10px 0;font-size:14px">교안을 읽는 중…</div><div class="actions"><button class="btn ink" id="fdClose">닫기</button></div></div>';
    document.body.appendChild(bg);
    bg.querySelector('#fdClose').onclick = function () { bg.remove(); };
    bg.addEventListener('mousedown', function (ev) { if (ev.target === bg) bg.remove(); });
    var body = bg.querySelector('#fdBody');
    try {
      var all = await allTexts(function (a, b) { body.textContent = '교안을 읽는 중… ' + a + ' / ' + b; }), low = kw.toLowerCase();
      var hits = all.filter(function (x) { return hasWords(x.t, low); });
      if (!hits.length) { body.textContent = '어느 교안에도 없습니다. (슬라이드의 글' + (typeof DeckVis === 'undefined' || DeckVis.isAdmin() ? '과 노트' : '') + '에서 찾았습니다)'; return; }
      body.classList.remove('muted'); body.innerHTML = '<div class="muted" style="margin-bottom:8px">' + hits.length + '곳 (슬라이드의 글' + (typeof DeckVis === 'undefined' || DeckVis.isAdmin() ? '과 노트' : '') + '). 누르면 그 장이 열립니다.</div>';
      /* 교안별로 묶어: 제목에 낱말이 든 교안을 먼저, 교안마다 5곳을 보이고 나머지는 접어 둔다 (앞 교안에 많이 나와도 뒤 교안이 가려지지 않게) */
      var by = {}, names = [];
      hits.forEach(function (h) { if (!by[h.name]) { by[h.name] = []; names.push(h.name); } by[h.name].push(h); });
      var inTitle = function (n) { return hasWords(n + ' ' + by[n][0].title, low, true) ? 0 : 1; };
      names.sort(function (x, y) { return inTitle(x) - inTitle(y); });
      var row = function (h) {
        /* 넣은 말이 그대로 있으면 그 자리를, 낱말이 떨어져 있으면 첫 낱말 자리를 보여 줌 */
        var ht = h.t.toLowerCase(), wd = [low].concat(low.split(/\s+/)).filter(function (w) { return ht.indexOf(w) >= 0; })[0] || low;
        var at = Math.max(0, ht.indexOf(wd)), sn = h.t.slice(Math.max(0, at - 24), at + wd.length + 40).replace(/\s+/g, ' ');
        var a = document.createElement('a'); a.href = (Access.isAdmin ? 'editor.html?deck=' : 'present.html?deck=') + encodeURIComponent(h.name) + (Access.isAdmin ? '&slide=' : '&start=') + h.i;
        a.style.cssText = 'display:block;padding:8px 10px;border:1px solid var(--ui-border,#DDE2E9);border-radius:10px;margin-bottom:6px;text-decoration:none;color:inherit';
        var cut = sn.toLowerCase().indexOf(wd), mark = cut < 0 ? esc(sn) : esc(sn.slice(0, cut)) + '<mark style="background:#FFE08A;color:#111;border-radius:3px;padding:0 2px">' + esc(sn.slice(cut, cut + wd.length)) + '</mark>' + esc(sn.slice(cut + wd.length));
        a.innerHTML = '<b>' + (h.i + 1) + '장</b><span class="muted" style="font-size:13px"> … ' + mark + ' …</span>';
        return a;
      };
      names.forEach(function (n) {
        var list = by[n], hd = document.createElement('div'); hd.style.cssText = 'font-weight:800;margin:12px 0 6px'; hd.textContent = list[0].title + ' (' + list.length + '곳)'; body.appendChild(hd);
        list.slice(0, 5).forEach(function (h) { body.appendChild(row(h)); });
        if (list.length > 5) {
          var more = document.createElement('button'); more.type = 'button'; more.className = 'btn sm'; more.textContent = '이 교안에서 ' + (list.length - 5) + '곳 더 보기';
          more.onclick = function () { list.slice(5).forEach(function (h) { body.insertBefore(row(h), more); }); more.remove(); };
          body.appendChild(more);
        }
      });
    } catch (e) { body.textContent = '찾지 못했습니다: ' + e.message; }
  }
  if (isHub) document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' || !ev.target || ev.target.id !== 'q' || ev.isComposing) return;
    var kw = (ev.target.value || '').trim(); if (kw.length < 2) return;
    ev.preventDefault(); openFind(kw);
  });

  /* 이 파일이 띄우는 창(보관함 · 찾기 결과 · 유인물 · 인터넷 없음 안내)은 Esc 로 닫힘: 맨 위 창의 [닫기] 를 대신 누름 */
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || ev.defaultPrevented) return;
    var all = document.querySelectorAll('.modal-bg'), top = all[all.length - 1]; if (!top) return;
    var x = top.querySelector('#shClose, #fdClose, #hoX, #offX'); if (!x) return;
    ev.preventDefault(); x.click();
  });

  /* ---------- 5) 판 번호 · 새 판 알림 ---------- */
  var verNo = async function () { try { var ks = await caches.keys(), v = 0; ks.forEach(function (k) { var m = /^ws-app-v(\d+)$/.exec(k); if (m) v = Math.max(v, +m[1]); }); return v; } catch (e) { return 0; } };
  /* 사용 안내 창 아래에 판 번호 (휴대폰에서는 왼쪽 줄에 자리가 없어 여기서 봄) */
  document.addEventListener('click', function (ev) {
    if (!(ev.target.closest && ev.target.closest('#btnGuide'))) return;
    setTimeout(async function () { var m = document.querySelector('.guide-modal'); if (!m || m.querySelector('.ryu-ver')) return; var v = await verNo(), d = document.createElement('div'); d.className = 'muted ryu-ver'; d.style.cssText = 'font-size:12.5px;margin-top:10px'; d.innerHTML = '<a href="help.html" class="btn" style="margin-right:10px">전체 설명서 열기 (낱말로 찾기)</a>' + (v ? 'RyuPT ' + v + '판' : '판 번호는 인터넷 주소나 start 로 열었을 때 보입니다'); m.appendChild(d); }, 200);
  });
  /* 인터넷이 없을 때(연결은 됐는데 목록을 못 받거나 10초 동안 대답이 없을 때도): 목록은 못 읽어도, 최근에 연 교안(app/ryu-recent.js 가 기기에 둔 사본)은 발표 화면으로 열 수 있게 안내 */
  if (isHub && window.Recent) {
    var offShown = false, gotList = false, offBg = null, offPanel = async function (why) {
      if (offShown || (why !== 'list' && navigator.onLine !== false)) return; var list = []; try { list = await Recent.list(); } catch (e) { }
      if (!list.length || offShown || (why === 'list' && gotList)) return; offShown = true;
      var bg = offBg = document.createElement('div'); bg.className = 'modal-bg';
      bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true" style="width:560px;max-width:95vw"><h3>' + (why === 'list' ? '인터넷이 되지 않습니다' : '인터넷에 연결되어 있지 않습니다') + '</h3><p class="modal-desc">최근에 연 교안은 이 기기에 남아 있어 발표할 수 있습니다. 고치거나 저장하는 것은 연결된 뒤에 하세요. (비공개 저장소의 그림은 안 보일 수 있습니다)</p><div id="offL" style="display:flex;flex-direction:column;gap:6px;margin:10px 0"></div><div class="actions"><button class="btn ink" id="offX">닫기</button></div></div>';
      document.body.appendChild(bg); bg.querySelector('#offX').onclick = function () { bg.remove(); };
      list.forEach(function (it) { var a = document.createElement('a'); a.className = 'btn'; a.style.cssText = 'justify-content:space-between;text-decoration:none'; a.href = 'present.html?deck=' + encodeURIComponent(it.name); a.innerHTML = '<b>' + esc(it.name) + '</b><span class="muted" style="font-size:12.5px">' + when(it.at) + '에 연 사본 · ' + it.slides + '장</span>'; bg.querySelector('#offL').appendChild(a); });
    };
    window.addEventListener('offline', offPanel); window.addEventListener('load', function () { setTimeout(offPanel, 2500); setTimeout(function () { if (!gotList) offPanel('list'); }, 10000); });
    window.addEventListener('ryu:nolist', function () { offPanel('list'); }); window.addEventListener('ryu:list', function () { gotList = true; if (offBg && navigator.onLine !== false) offBg.remove(); }); // 늦게라도 목록이 오면 창을 닫음
  }

  /* 유인물 목록: handouts/index.json 을 읽어 보여 줌 (웹 주소 방식에서는 GitHub 연결로 비공개 저장소에서) */
  document.addEventListener('click', async function (ev) {
    if (!(ev.target.closest && ev.target.closest('#btnHandouts'))) return;
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true" style="width:560px;max-width:95vw;max-height:88vh;overflow:auto"><h3>유인물</h3><p class="modal-desc">누르면 열립니다. 열린 화면의 [인쇄] 로 뽑거나 PDF 로 저장합니다.</p><div id="hoL" style="display:flex;flex-direction:column;gap:6px;margin:10px 0" class="muted">읽는 중…</div><div class="actions"><button class="btn ink" id="hoX">닫기</button></div></div>';
    document.body.appendChild(bg); bg.querySelector('#hoX').onclick = function () { bg.remove(); }; bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    var L = bg.querySelector('#hoL');
    try {
      var j = null; try { var r = await fetch('handouts/index.json', { cache: 'no-store' }); if (r.ok) j = await r.json(); } catch (e) { }
      if (!j && API.mode === 'github' && GH.token) j = await (await fetch(await GH.blobUrl('handouts/index.json'))).json();
      if (!j || !j.items || !j.items.length) { L.textContent = API.mode === 'github' && !GH.token ? '유인물은 관리자가 GitHub 에 연결한 기기에서 볼 수 있습니다.' : '유인물이 없습니다.'; return; }
      L.classList.remove('muted'); L.innerHTML = '';
      j.items.forEach(function (it) { var a = document.createElement('a'); a.className = 'btn'; a.style.cssText = 'justify-content:space-between;text-decoration:none;height:auto;padding:10px 12px;text-align:left'; a.href = 'doc.html?f=' + encodeURIComponent(it.file).replace(/%2F/g, '/'); a.innerHTML = '<b style="min-width:0">' + esc(it.title) + '</b><span class="muted" style="font-size:12.5px;flex:none;margin-left:10px">' + esc(it.kind || '') + '</span>'; L.appendChild(a); });
    } catch (e) { L.textContent = '유인물 목록을 읽지 못했습니다: ' + e.message; }
  });

  /* 새로 생긴 것 알림: NEWS 번호를 올리면 기기마다 한 번 알려 줌 */
  var NEWS = 17, NEWS_TEXT = '새로 생긴 것: 편집 화면의 [내보내기] 에서 교안을 동영상(MP4)으로 만들거나, 움직이는 효과가 영상으로 들어간 PowerPoint 를 받을 수 있습니다.';
  if (isHub) window.addEventListener('load', function () {
    setTimeout(function () { try { if (typeof Access !== 'undefined' && Access.isGuest) return; if ((+localStorage.getItem('ryu:news') || 0) >= NEWS) return; localStorage.setItem('ryu:news', String(NEWS)); if (typeof toast === 'function') toast(NEWS_TEXT, 12000, { label: '설명서 보기', run: function () { location.href = 'help.html'; } }); } catch (e) { } }, 4000);
  });
  if (isHub) window.addEventListener('load', function () {
    setTimeout(async function () {
      var v = await verNo(), rail = document.querySelector('.rail'); if (!rail || document.getElementById('ryuVer')) return;
      var el = document.createElement('div'); el.id = 'ryuVer'; el.className = 'muted'; el.style.cssText = 'font-size:11.5px;padding:6px 12px;opacity:.7'; if (innerWidth <= 820) el.style.display = 'none'; /* 휴대폰은 위쪽 줄이 좁아 감춤 */ var gh = ''; try { if (API.mode === 'github') gh = GH.token ? ' · GitHub 연결됨' : ' · GitHub 연결 안 됨 (보기만)'; else if (API.mode === 'server') gh = ' · 내 PC 에서 실행 중'; var ex = localStorage.getItem('ryu:ghExp'); if (gh && GH.token && ex) { var dd = Math.floor((new Date(ex).getTime() - Date.now()) / 864e5); if (isFinite(dd)) gh += dd >= 0 ? ' · 토큰 만료 ' + dd + '일 전' : ' · 토큰 만료됨'; } } catch (e) { }
      el.textContent = 'RyuPT ' + v + '판' + gh; el.title = '프로그램 판 번호 — 고친 내용이 적용됐는지 볼 때 씁니다'; rail.appendChild(el);
    }, 1500);
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(function (reg) {
    if (!reg) return;
    var told = false, tell = function () {
      if (told || !navigator.serviceWorker.controller) return; told = true;
      if (typeof toast === 'function') toast('RyuPT 새 판을 받았습니다', 600000, { label: '새로 고침', run: function () { location.reload(); } });
    };
    reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'activated') setTimeout(tell, 1500); }); });
    try { reg.update(); } catch (e) { } // 열 때마다 새 판이 있는지 바로 확인
  }).catch(function () { });

  /* 파일을 받는 칸이 아닌 곳(작은 그림 줄, 메뉴 등)에 놓쳐도 브라우저가 그 파일을 열어 화면이 바뀌지 않게 */
  ['dragover', 'drop'].forEach(function (n) {
    window.addEventListener(n, function (ev) {
      var t = ev.dataTransfer, el = ev.target; if (ev.defaultPrevented || !t || Array.prototype.indexOf.call(t.types || [], 'Files') < 0 || (el && el.type === 'file')) return;
      ev.preventDefault(); if (n === 'dragover') t.dropEffect = 'none';
    });
  });

  /* ---------- 6) 편집 화면: 불러오지 못한 그림 표시 ---------- */
  if (isEditor) {
    var st = document.createElement('style');
    st.textContent = '.el.img-broken{outline:6px dashed #E5484D;outline-offset:-6px;background:rgba(229,72,77,.12)}.el.img-broken::after{content:"그림을 불러오지 못했습니다";position:absolute;left:12px;top:10px;font:700 26px/1.3 sans-serif;color:#E5484D;background:#fff;padding:4px 12px;border-radius:8px}';
    document.head.appendChild(st);
    document.addEventListener('error', function (ev) {
      var t = ev.target; if (!t || t.tagName !== 'IMG') return; var el = t.closest && t.closest('.el'); if (!el) return;
      setTimeout(function () { if (!t.complete || !t.naturalWidth) el.classList.add('img-broken'); }, 4000); // 비공개 저장소에서 다시 받아 오는 시간을 기다린 뒤에도 비어 있으면 표시
    }, true);
    document.addEventListener('load', function (ev) { var t = ev.target; if (t && t.tagName === 'IMG') { var el = t.closest && t.closest('.el'); if (el) el.classList.remove('img-broken'); } }, true);
  }
})();
