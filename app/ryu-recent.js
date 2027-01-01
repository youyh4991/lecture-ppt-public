/* RyuPT — 최근에 연 교안을 기기에 한 부씩 두어, 인터넷이 없을 때도 열 수 있게 한다 (보기 · 발표용).
   발표 · 편집 · 노트 화면에서 교안을 열 때마다 저장하고(5개까지), 불러오기에 실패하면 그 사본을 돌려준다.
   목록 화면은 저장하지 않고 읽기만 한다(목록이 교안을 한꺼번에 읽어 「최근」이 뒤섞이지 않게). common.js 뒤에 불러온다. */
'use strict';
(function () {
  if (typeof API === 'undefined' || !window.indexedDB) return;
  var page = location.pathname.split('/').pop() || '', keepHere = /^(present|editor|notes)\.html$/.test(page), KEEP = 5, dbp = null;
  var db = function () { return dbp || (dbp = new Promise(function (res, rej) { var r = indexedDB.open('ryupt-recent', 1); r.onupgradeneeded = function () { r.result.createObjectStore('decks', { keyPath: 'name' }); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; })); };
  var tx = async function (mode, fn) { var d = await db(); return new Promise(function (res, rej) { var t = d.transaction('decks', mode), out = fn(t.objectStore('decks')); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = t.onabort = function () { rej(t.error); }; }); };
  var Recent = window.Recent = {
    list: async function () { var all = await tx('readonly', function (s) { return s.getAll(); }); return (all || []).sort(function (a, b) { return b.at - a.at; }).map(function (x) { return { name: x.name, at: x.at, slides: x.slides }; }); },
    get: async function (name) { var r = await tx('readonly', function (s) { return s.get(name); }); return r ? { at: r.at, deck: JSON.parse(r.json) } : null; },
    put: async function (name, deck) {
      await tx('readwrite', function (s) { s.put({ name: name, at: Date.now(), slides: (deck.slides || []).length, json: JSON.stringify(deck) }); });
      var all = await tx('readonly', function (s) { return s.getAll(); }), old = (all || []).sort(function (a, b) { return b.at - a.at; }).slice(KEEP);
      if (old.length) await tx('readwrite', function (s) { old.forEach(function (x) { s.delete(x.name); }); });
    },
  };
  var load0 = API.load.bind(API), mainDeck = new URLSearchParams(location.search).get('deck') || '', opened = false;
  /* 고치는 화면(편집 · 노트)에서는 사본을 화면을 처음 열 때만 쓴다. 저장 직전에 최신 교안을 다시 읽는 자리에서 사본을 돌려주면, 옛 내용 위에 저장해 다른 곳에서 고친 것을 덮을 수 있다 */
  var editing = /^(editor|notes)\.html$/.test(page);
  /* 발표 화면: 연결은 됐는데 대답이 없는 와이파이에서 까만 화면으로 멈추지 않게, 8초 동안 못 받으면 사본을 연다 (고치는 화면은 옛 사본을 고치지 않게 기다림) */
  var SLOW = {}, load1 = async function (name) {
    var p = load0(name); if (page !== 'present.html' || name !== mainDeck || API.mode !== 'github') return p;
    var t, late = new Promise(function (res) { t = setTimeout(function () { Recent.get(name).then(function (h) { if (h) res(SLOW); }, function () { }); }, 8000); });
    try { var d = await Promise.race([p, late]); } finally { clearTimeout(t); }
    if (d !== SLOW) return d;
    p.then(function (x) { if (x && x.slides && !x.guestLocked) return Recent.put(name, x); }).catch(function () { }); // 늦게라도 오면 다음에 쓸 사본을 새것으로
    throw Object.assign(new Error('slow'), { offline: true });
  };
  API.load = async function (name) {
    try {
      var d = await load1(name);
      if (keepHere && name === mainDeck && d && d.slides && !d.guestLocked) Recent.put(name, d).catch(function () { }); // 이 화면이 연 교안만 (강사 소개 장을 가져오느라 읽는 틀 교안 등은 빼고). 비밀번호로 잠근 게스트 교안은 남의 기기에 사본을 두지 않음
      if (name === mainDeck) opened = true;
      return d;
    } catch (e) {
      if (editing && opened && name === mainDeck) throw e;
      if (e && (e.notFound || e.noToken || e.status === 401 || e.status === 404)) throw e;
      if (!(e && e.offline) && navigator.onLine !== false && !/Failed to fetch|NetworkError|Load failed|network/i.test(String(e && e.message))) throw e;
      var hit = null; try { hit = await Recent.get(name); } catch (x) { }
      if (!hit) throw e;
      if (name === mainDeck) opened = true;
      var p2 = function (n) { return String(n).padStart(2, '0'); }, t = new Date(hit.at);
      if (typeof toast === 'function') setTimeout(function () { toast((String(e && e.message) === 'slow' ? '인터넷이 대답하지 않아, 이 기기에' : '인터넷이 되지 않아, 이 기기에') + ' 남아 있는 사본(' + (t.getMonth() + 1) + '월 ' + t.getDate() + '일 ' + p2(t.getHours()) + ':' + p2(t.getMinutes()) + ')을 엽니다 — 보기 · 발표만 됩니다' + (typeof GH !== 'undefined' && GH.work ? '. 그림은 인터넷이 되어야 보입니다' : ''), 7000); }, 900);
      return hit.deck;
    }
  };
})();
