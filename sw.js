/* DPV 앱 — 서비스 워커 (안전 우선)
   인터넷이 될 때는 늘 인터넷에서 받은 최신 화면을 그대로 씁니다 (받지 못할 때만 저장해 둔 사본).
   인터넷이 끊겼거나 먹통일 때는 저장해 둔 화면 파일(html·js·css)로 엽니다.
   교안·문서함·GitHub API 같은 데이터는 저장하지 않습니다. */
const CACHE = 'ws-app-v358';
const CORE = [
  './', 'index.html', 'gyoan.html', 'hangul.html', 'video.html', 'editor.html', 'present.html', 'shortcuts.html', 'quiz.html', 'notes.html', 'help.html', 'doc.html', 'handout.html', 'fire-box.html', 'box-doc.html', 'app/box-view.js', 'app/box-doc.js', 'mask.html', 'roster.html', 'diff.html', 'dashboard.html', 'app/dashboard.js', 'app/private-boards.js', 'dash/boards.js', 'dash/fire-ems.js', 'intro.html', 'smooth.html', 'app/ryu-light.js', 'app/mask-core.js', 'app/say-check.js', 'app/law-cases.js', 'app/mask.js', 'app/file-text.js', 'app/roster-core.js', 'app/roster.js', 'app/text-diff.js', 'app/diff.js', 'manifest.webmanifest',
  'app/common.js', 'app/motion.js', 'app/anim.css', 'app/pres-fx.css', 'app/ai-motion.css', 'app/ai-motion.js', 'app/access.js', 'app/ryu-safe.js', 'app/ryu-recent.js', 'app/hub.css', 'app/fire-theme.css', 'assets/ui/fire-mark.webp', 'assets/ui/list-bg.webp', 'app/hub.js', 'app/editor.js', 'app/share.js', 'app/export.js', 'app/rec.js', 'app/share-view.js', 'app/present.js', 'app/prestime.js', 'app/folderlock.js', 'app/pptx.js', 'app/pptsym.js', 'app/pptin.js', 'app/bgai.js', 'app/ui.css', 'app/slide.css', 'app/pwa.js', 'app/appnav.js', 'app/guest-pass.js', 'app/gate-hud.js', 'app/fire-now.js', 'fx/gate3d.html', 'fx/sky-orb.js', 'fx/holo-gems.js', 'fx/mark3d.js', 'app/law-find.js', 'app/gate-find.js', 'app/vendor/room-env.js', 'assets/gate/mark-map.webp', 'assets/gate/mark-nor.webp', 'assets/gate/hawk-map.webp', 'assets/gate/hawk-nor.webp', 'assets/gate/float-amb.json', 'assets/gate/float-pump.json', 'assets/gate/float-hose.json', 'assets/gate/gate-ryu-full.webp', 'assets/gate/card-box.webp', 'assets/gate/card-mask.webp', 'assets/gate/card-dash.webp',
  'app/hwp/zip.js', 'app/hwp/hwpx.js', 'app/hwp/store.js', 'app/hwp/best.js', 'app/hwp/edit.js', 'app/hwp/ui.js', 'app/hwp/work.js', 'app/vendor/qrcode.js', 'app/hwp/home.js', 'app/hwp/hwp.css', 'app/fonts/hwp-pua.woff2', 'app/fonts/pretendard-local.css',
  'app/video/core.js', 'app/video/dsp.js', 'app/video/chars.js', 'app/video/render.js', 'app/video/swap.js', 'app/video/player.js', 'app/video/timeline.js', 'app/video/tools.js', 'app/video/voices.js', 'app/video/sync.js', 'app/video/export.js', 'app/video/rec.js', 'app/video/panels.js', 'app/video/shorts.js', 'app/video/app.js', 'app/video/video.css',
  'videos.html', 'app/video/home.js', 'app/video/home.css',
  'fx/live3d.html', 'fx/sop3d.html', 'fx/panel3d.html', 'fx/cmd3d.html', 'fx/live3d/cmd.js', 'fx/live3d/cmd-ep.js', 'fx/live3d/man2.js', 'assets/edu-panel/3d/man.js', 'assets/edu-panel/3d/story.js', 'assets/edu-panel/3d/panel.js', 'fx/live3d/sop.js', 'fx/live3d/sop-ep.js', 'fx/live3d/live3d.js', 'fx/live3d/man.js', 'fx/live3d/man-oil.js', 'fx/live3d/three.scene.js', 'fx/site3d.html', 'fx/fluid3d.js', 'fx/fluid/flame.webp', 'fx/fluid/puff.webp', 'assets/ref-map/site3d/text.js', 'assets/ref-map/site3d/scenes.js', 'fx/soundboard.html', 'fx/class.html', 'fx/timer.html', 'fx/picker.html', 'fx/cpr-metronome.html', 'fx/ecg-monitor.html', 'fx/compare.html', 'fx/focus.html', 'fx/realtime.html', 'fx/bento.html', 'fx/evac.html', 'fx/clip.html', 'fx/timeline.html', 'fx/cinema.html', 'fx/lens.html', 'fx/route.html', 'fx/predict.html', 'fx/note.html', 'fx/quad.html', 'fx/view.html', 'fx/diorama.html', 'fx/city3d.html', 'fx/people.html', 'fx/scale.html', 'fx/spin.html', 'fx/pano.html', 'fx/smoke.html', 'fx/model3d.html', 'fx/receiver.html', 'fx/receiver-logic.js', 'fx/receiver.glb', 'fx/receiver-r.glb', 'fx/kit3d.js', 'fx/livery.js', 'fx/kit3d.css', 'fx/device3d.html', 'fx/devices.glb', 'fx/pumper.glb', 'app/fx-smooth.js', 'fx/alarmflow.html', 'fx/waterflow.html', 'fx/device-water.js', 'fx/water.glb', 'app/vendor/three.lite.js', 'fx/ref3d.html', 'sim/scene3d/vendor/three.min.js', 'fx/scene3d.html', 'fx/particle-tree.html', 'fx/eval-flow.html', 'fx/eval-flow2.html', // 수업 도구: 인터넷 없이도 열리게
  'assets/ui/sachil-ai-bust.webp', 'assets/ui/card-doc.webp', 'assets/ui/card-pres.webp', 'assets/ui/card-video.webp', 'assets/ui/sachil-ai-full.webp', 'assets/ui/ws-doc.webp', 'assets/ui/ws-pres.webp', 'assets/ui/ws-video.webp', 'assets/ui/ws-secret.webp', 'app/icons/icon-192.png', 'app/icons/icon-512.png', 'app/icons/icon-maskable-512.png', 'app/icons/hangul-96.png', 'app/icons/gyoan-96.png', 'app/icons/video-96.png',
];
function refresh() { // 화면 파일 사본을 새로 받아 둠 (실패한 파일은 예전 사본 유지)
  return caches.open(CACHE).then(c => Promise.all(CORE.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => r.ok ? c.put(u, r) : null).catch(() => null))));
}
/* 글꼴 사본(2MB)은 판이 바뀌어도 다시 받지 않게 따로 둠: 한 번만 받아 두고, 인터넷이 없을 때 이것으로 글자를 그림 */
const FONTS = 'ws-fonts-1', FONT_FILES = ['app/fonts/PretendardVariable.woff2'];
function keepFonts() { return caches.open(FONTS).then(c => Promise.all(FONT_FILES.map(u => c.match(u).then(m => m || fetch(u).then(r => r.ok ? c.put(u, r) : null))))).catch(() => null); }
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(Promise.all([refresh(), keepFonts()])); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ws-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'refresh') e.waitUntil(refresh()); });
/* 화면 파일: 늘 인터넷에서 먼저 받고(= 늘 최신), 받지 못할 때만 저장해 둔 사본으로 엽니다.
   - 인터넷이 끊겼을 때, 그리고 "연결은 됐는데 먹통"인 와이파이(로그인 창이 뜨는 곳 등)에서도 앱이 열립니다.
   - 내 PC 서버(localhost)와 교안·이미지·API 요청에는 끼어들지 않습니다. */
const SHELL = /\.(html|js|css|png|svg|ico|webmanifest|webp|woff2?)$/i; // webp · woff2: 첫 화면 카드 · 47 그림, 한글 글꼴(hwp-pua.woff2), 영상 인물 그림
function saveCopy(req, res) { // 받은 최신 파일을 사본으로 (다음에 인터넷이 안 될 때 쓸 것)
  try { if (res && res.ok && res.type === 'basic') { const u = new URL(req.url); u.search = ''; const copy = res.clone(); caches.open(CACHE).then(c => c.put(u.href, copy)).catch(() => { }); } } catch (e) { }
}
function netFirst(req) {
  const nav = req.mode === 'navigate';
  return caches.match(req, { ignoreSearch: true }).then(cached => {
    /* 브라우저가 묵혀 둔 파일(서버가 10분 동안 그대로 쓰라고 한 것)을 쓰지 않고, 매번 서버에 새것인지 물어봄.
       새 버전을 올린 직후에 새 화면(html)과 옛 꾸밈·옛 스크립트(css·js)가 섞여 보이지 않게 하려는 것 — 바뀌지 않은 파일은 다시 받지 않는다 */
    const fresh = { cache: 'no-cache' };
    const net = nav ? fetch(req.url, fresh).then(r => r.redirected ? fetch(req) : r) : fetch(req, fresh);
    if (!cached) return net.then(r => { saveCopy(req, r); return r; }).catch(err => req.destination === 'iframe' || req.destination === 'frame' /* 교안 속 효과 화면: 첫 화면(고르는 화면)을 끼워 보이지 않고 투명하게 비워, 밑에 깔린 멈춘 그림이 보이게 */
      ? new Response('<!doctype html><meta charset="utf-8"><title>offline</title>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      : nav ? caches.match('index.html').then(m => { if (m) return m; throw err; }) : Promise.reject(err));
    return new Promise(resolve => {
      let done = false; const finish = (r) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
      const timer = setTimeout(() => finish(cached.clone()), 6000); // 6초 넘게 대답이 없으면 사본으로
      net.then(r => { if (r.status >= 500) finish(cached.clone()); else { saveCopy(req, r); finish(r); } }, () => finish(cached.clone()));
    });
  });
}
/* 큰 동영상 (100MB 가 넘어 조각으로 나눠 올린 영상) — app/common.js 의 BIGV 와 짝
   주소: bigvideo/소유자/저장소/꼬리표/조각수-조각크기-전체크기/이름.mp4
   요청한 구간이 들어 있는 조각을 저장소에서 받아 그대로 흘려보냄 → 보통 영상 파일처럼 바로 재생·위치 이동이 됨.
   한 번에 조각 하나의 끝까지만 보내고, 나머지는 브라우저가 이어서 요청함. */
const BIGV = /^bigvideo\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(\d+)-(\d+)-(\d+)\/([^\/]+)$/;
const BIGV_RAW = 'https://raw.githubusercontent.com/';
function bigVideo(req, m) {
  const n = +m[4], cs = +m[5], total = +m[6];
  const part = (i) => `${BIGV_RAW}${m[1]}/${m[2]}/${m[3]}/p${String(i).padStart(4, '0')}`;
  const base = { 'Content-Type': /\.webm$/i.test(m[7]) ? 'video/webm' : /\.og[gv]$/i.test(m[7]) ? 'video/ogg' : 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
  if (!(n > 0 && cs > 0 && total > 0)) return Promise.resolve(new Response('', { status: 404 }));
  const rm = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get('range') || '').trim());
  if (!rm || (rm[1] === '' && rm[2] === '')) { // 구간 없이 통째로 달라는 요청: 조각을 차례로 이어 보냄
    let i = 0, rd = null;
    const body = new ReadableStream({
      async pull(c) {
        for (;;) {
          if (!rd) { if (i >= n) { c.close(); return; } const r = await fetch(part(i++)); if (!r.ok) throw new Error('part ' + r.status); rd = r.body.getReader(); }
          const { done, value } = await rd.read();
          if (done) { rd = null; continue; }
          c.enqueue(value); return;
        }
      },
      cancel() { if (rd) rd.cancel().catch(() => { }); },
    });
    return Promise.resolve(new Response(body, { status: 200, headers: Object.assign({ 'Content-Length': String(total) }, base) }));
  }
  let start, end = total - 1;
  if (rm[1] === '') start = Math.max(0, total - +rm[2]); else { start = +rm[1]; if (rm[2] !== '') end = Math.min(end, +rm[2]); }
  if (start >= total || start > end) return Promise.resolve(new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + total } }));
  const i = Math.floor(start / cs), off = start - i * cs, plen = Math.min(cs, total - i * cs);
  const last = Math.min(end, i * cs + plen - 1), want = last - start + 1, whole = off === 0 && want === plen;
  return fetch(part(i), whole ? {} : { headers: { Range: `bytes=${off}-${off + want - 1}` } }).then(async r => {
    if (!r.ok) return new Response('', { status: r.status === 404 ? 404 : 502 });
    const body = whole || r.status === 206 ? r.body : (await r.blob()).slice(off, off + want); // 구간 요청이 통하지 않으면 받아서 잘라 냄
    return new Response(body, { status: 206, headers: Object.assign({ 'Content-Range': `bytes ${start}-${last}/${total}`, 'Content-Length': String(want) }, base) });
  });
}
/* ---------- 게스트 공개 교안 (공개 사이트의 locked/ — tools/publish_public.py 가 비밀번호로 잠가 올림) ----------
   교안 목록에서 게스트 비밀번호를 넣으면(app/guest-pass.js) 열쇠가 이 기기의 IndexedDB 에 6시간 동안 놓임
   (열쇠 바이트로 저장, 서비스 워커가 꺼낼 수 없는 열쇠로 만들어 씀). 그동안 교안 · 그림 요청을 여기서 받아 locked/ 의 파일을 풀어 돌려줌.
   decks/index.json 에는 잠근 교안을 더해 줌 → 목록 · 발표 · 유인물 화면은 손대지 않아도 보통 교안처럼 엶.
   시간이 지나거나 [지금 잠그기] 를 누르면 열쇠를 지우고, 풀어 둔 것도 모두 버림. 풀어 준 것은 사본(캐시)에 저장하지 않음. */
const GUEST_DB = 'ryupt-guest', GUEST_AAD = new TextEncoder().encode('ryupt-guest-v1');
let guestSt = null, guestAt = 0, guestIdx = null; const guestMem = new Map(); let guestMemSize = 0;
function guestDb() { return new Promise((res, rej) => { const r = indexedDB.open(GUEST_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function guestRead() { return guestDb().then(d => new Promise((res) => { const q = d.transaction('k').objectStore('k').get('key'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); })).catch(() => null); }
function guestDrop() { guestSt = null; guestIdx = null; guestMem.clear(); guestMemSize = 0; }
function guestForget() { guestDrop(); return guestDb().then(d => new Promise(res => { const t = d.transaction('k', 'readwrite'); t.objectStore('k').delete('key'); t.oncomplete = t.onerror = () => res(); })).catch(() => { }); }
let guestErr = '';
async function guestKey() {
  if (!guestAt || Date.now() - guestAt > 5000) { const st = await guestRead(); guestAt = Date.now(); if (!st || !guestSt || st.at !== guestSt.at) { guestDrop(); guestSt = st; } else guestSt.until = st.until; }
  if (!guestSt) { guestErr = 'no-key'; return null; }
  if (!(Date.now() < guestSt.until)) { await guestForget(); guestErr = 'expired'; return null; }
  if (!guestSt.ck) { // 열쇠는 날 바이트로 저장됨 (Safari 는 저장한 CryptoKey 를 서비스 워커에서 못 읽는 일이 있음) → 여기서 열쇠로 만듦
    try {
      if (guestSt.raw) guestSt.ck = await crypto.subtle.importKey('raw', guestSt.raw, 'AES-GCM', false, ['decrypt']);
      else if (guestSt.key && typeof guestSt.key === 'object' && guestSt.key.type === 'secret') guestSt.ck = guestSt.key; // 앞 판에서 저장한 것
    } catch (err) { guestErr = 'import ' + (err && err.name || err); return null; }
    if (!guestSt.ck) { guestErr = 'bad-key'; return null; }
  }
  return guestSt.ck;
}
async function guestOpen(key, url) {
  const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error('locked ' + r.status);
  const b = await r.arrayBuffer();
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(b, 0, 12), additionalData: GUEST_AAD }, key, new Uint8Array(b, 12));
}
async function guestIndex(key) {
  if (guestIdx && guestIdx.key === key) return guestIdx.j;
  let j; try { j = JSON.parse(new TextDecoder().decode(await guestOpen(key, 'locked/index.bin'))); }
  catch (err) { guestErr = 'index ' + (err && (err.name + ' ' + (err.message || '')) || err); if (err && err.name === 'OperationError') await guestForget(); return null; } // 풀리지 않음 = 비밀번호가 바뀜 → 열쇠를 지움 (인터넷이 끊긴 것은 그대로 둠)
  guestIdx = { key, j }; return j;
}
const GUEST_MIME = { json: 'application/json; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', pdf: 'application/pdf', html: 'text/html; charset=utf-8', txt: 'text/plain; charset=utf-8', css: 'text/css', js: 'text/javascript' };
async function guestServe(req, rel) {
  const key = await guestKey(); const pass = () => fetch(req);
  if (!key) return pass();
  const idx = await guestIndex(key); if (!idx) return pass();
  if (rel === 'decks/index.json') { // 공개 목록 + 잠근 교안
    let pub = []; try { const r = await fetch(req, { cache: 'no-store' }); if (r.ok) pub = await r.json(); } catch (err) { }
    const list = (Array.isArray(pub) ? pub : []).filter(d => !idx.decks.some(g => g.name === d.name)).concat(idx.decks);
    return new Response(JSON.stringify(list), { headers: { 'Content-Type': GUEST_MIME.json, 'Cache-Control': 'no-store' } });
  }
  const file = idx.files[rel]; if (!file) return pass();
  let buf = guestMem.get(rel);
  if (!buf) {
    try { buf = await guestOpen(key, 'locked/' + file); } catch (err) { return new Response('', { status: 404 }); }
    if (buf.byteLength < 64 * 1048576) { guestMem.set(rel, buf); guestMemSize += buf.byteLength; }
    while (guestMemSize > 200 * 1048576 && guestMem.size) { const [k0, v0] = guestMem.entries().next().value; guestMem.delete(k0); guestMemSize -= v0.byteLength; }
  }
  const type = GUEST_MIME[(rel.split('.').pop() || '').toLowerCase()] || 'application/octet-stream', total = buf.byteLength;
  const rm = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get('range') || '').trim());
  if (rm && !(rm[1] === '' && rm[2] === '')) { // 영상 · 소리: 원하는 구간만 (앞뒤로 옮겨 볼 수 있게)
    let start, end = total - 1;
    if (rm[1] === '') start = Math.max(0, total - +rm[2]); else { start = +rm[1]; if (rm[2] !== '') end = Math.min(end, +rm[2]); }
    if (start >= total || start > end) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
    return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' } });
  }
  return new Response(buf, { headers: { 'Content-Type': type, 'Content-Length': String(total), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' } });
}
self.addEventListener('message', e => {
  const d = e.data;
  if (d && d.type === 'guest-ping' && e.ports && e.ports[0]) e.ports[0].postMessage({ ok: true, v: 1 }); // 이 판의 서비스 워커가 잠근 교안을 풀 줄 아는지
  if (d && d.type === 'guest-changed') { guestDrop(); guestSt = null; guestAt = 0; }
  if (d && d.type === 'guest-status' && e.ports && e.ports[0]) { // 화면이 「열었는데 안 보임」을 알릴 때 까닭을 적게
    const port = e.ports[0]; guestAt = 0;
    e.waitUntil(guestKey().then(k => k ? guestIndex(k) : null).then(j => { if (j) guestErr = ''; port.postMessage({ ok: !!j, decks: j ? j.decks.length : 0, err: guestErr }); }).catch(err => port.postMessage({ ok: false, err: String(err && err.message || err) })));
  }
});

self.addEventListener('fetch', e => {
  try {
    const req = e.request; const u = new URL(req.url);
    if (req.method !== 'GET' || u.origin !== self.location.origin) return;
    const rel = u.pathname.slice(new URL(self.registration.scope).pathname.length); // 앱 폴더 기준 경로
    const bv = BIGV.exec(rel); if (bv) { e.respondWith(bigVideo(req, bv)); return; }      // 조각으로 올린 큰 영상
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) return;
    if (/^(decks\/[^\/]+\.json|assets\/(?!(?:ui|gate)\/).+)$/.test(rel)) { e.respondWith(guestServe(req, decodeURIComponent(rel)).catch(() => fetch(req))); return; } // 게스트 공개 교안 (열쇠가 없으면 그대로 받아 옴)
    if (/^(api|decks|hwp|best)\//.test(rel) || (/^assets\//.test(rel) && !/^assets\/(ui|gate)\//.test(rel)) || req.headers.has('range')) return;  // 교안·이미지·문서 같은 데이터는 그대로 둠 (화면 그림 assets/ui/ · assets/gate/ 는 사본으로 오프라인에서도 보이게)
    if (req.mode !== 'navigate' && !SHELL.test(u.pathname)) return;
    e.respondWith(netFirst(req).catch(() => fetch(req)));
  } catch (err) { /* 문제가 생기면 끼어들지 않음 */ }
});
