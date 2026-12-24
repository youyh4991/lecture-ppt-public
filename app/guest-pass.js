/* RyuPT — 게스트 비밀번호로 「게스트 공개」 교안 열기 (공개 사이트에서만)
   강사가 교안 목록에서 오른쪽 클릭으로 [게스트 공개] 를 고른 교안은, 공개 사이트에 비밀번호로 잠겨 올라간다
   (tools/publish_public.py → locked/). 여기서 비밀번호를 넣으면 그 열쇠를 이 기기에 6시간 동안 두고,
   sw.js 가 교안과 그림을 풀어 보여 준다. 비밀번호는 저장하지 않는다. 열쇠는 바이트로 두고 sw.js 가 꺼낼 수 없는 열쇠로 만들어 쓴다
   (아이패드 Safari 는 IndexedDB 에 넣은 CryptoKey 를 서비스 워커에서 읽지 못하는 일이 있어 2026-12-14 에 바꿈).
   교안 목록 화면(gyoan.html)에서 hub.js 뒤에 불러온다. */
'use strict';
const GuestPass = {
  HOURS: 6,
  DB: 'ryupt-guest',
  AAD: new TextEncoder().encode('ryupt-guest-v1'),
  db() { return new Promise((res, rej) => { const r = indexedDB.open(this.DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async get() { try { const d = await this.db(); return await new Promise(res => { const q = d.transaction('k').objectStore('k').get('key'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } },
  async put(v) { const d = await this.db(); await new Promise((res, rej) => { const t = d.transaction('k', 'readwrite'); if (v) t.objectStore('k').put(v, 'key'); else t.objectStore('k').delete('key'); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
  b64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); },
  /* 공개 사이트를 토큰 없이 보는 기기에서만 (내 PC · GitHub 연결 기기는 모든 교안을 이미 봄) */
  where() { if (typeof GH === 'undefined' || !window.isSecureContext || !GH.detect()) return false; const c = GH.cfg || GH.load(); return !(c && c.token); },
  async lockInfo() { try { const r = await fetch('locked/lock.json', { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } },
  /* 비밀번호 → 열쇠. 틀리면 null */
  async unwrap(lock, pw) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pw).trim()), 'PBKDF2', false, ['deriveKey']);
    const w = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: this.b64(lock.salt), iterations: lock.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let raw; try { raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: this.b64(lock.iv), additionalData: this.AAD }, w, this.b64(lock.wk)); } catch (e) { return null; }
    await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); // 열쇠로 쓸 수 있는지만 확인
    return raw;
  },
  /* 서비스 워커에게 지금 잠근 교안을 풀 수 있는지 물음 → {ok, decks, err} */
  status() {
    const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (!c) return Promise.resolve({ ok: false, err: 'no-controller' });
    return new Promise(res => { const ch = new MessageChannel(); const t = setTimeout(() => res({ ok: false, err: 'timeout' }), 8000); ch.port1.onmessage = (e) => { clearTimeout(t); res(e.data || { ok: false, err: 'empty' }); }; c.postMessage({ type: 'guest-status' }, [ch.port2]); });
  },
  /* 이 판의 서비스 워커가 화면을 맡고 있고 잠근 교안을 풀 줄 아는지 */
  ping() {
    const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (!c) return Promise.resolve(false);
    return new Promise(res => { const ch = new MessageChannel(); const t = setTimeout(() => res(false), 1500); ch.port1.onmessage = (e) => { clearTimeout(t); res(!!(e.data && e.data.ok)); }; c.postMessage({ type: 'guest-ping' }, [ch.port2]); });
  },
  async worker() {
    if (!('serviceWorker' in navigator)) return false;
    if (await this.ping()) return true;
    try { // 아직 예전 판이거나 화면을 맡기 전: 새로 받아 맡게 한 뒤 다시 확인
      const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('sw.js?v=6', { updateViaCache: 'none' }));
      await reg.update().catch(() => { });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(res => { navigator.serviceWorker.addEventListener('controllerchange', res, { once: true }); setTimeout(res, 4000); });
      for (let i = 0; i < 40; i++) { if (await this.ping()) return true; await new Promise(r => setTimeout(r, 500)); } // 새 판을 받는 동안(느린 인터넷) 20초까지 기다림
    } catch (e) { }
    return false;
  },
  tell() { try { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage({ type: 'guest-changed' }); } catch (e) { } },
  async lockNow(quiet) { await this.put(null).catch(() => { }); this.tell(); if (!quiet && typeof toast === 'function') toast('게스트 교안을 잠갔습니다', 2500); setTimeout(() => location.reload(), quiet ? 0 : 600); },
  left(st) { const m = Math.max(0, Math.round((st.until - Date.now()) / 60000)); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; },

  async init() {
    if (!this.where() || !window.indexedDB || !(window.crypto && crypto.subtle)) return;
    const lock = await this.lockInfo(); if (!lock || lock.v !== 1) return; // 게스트 공개 교안이 없는 사이트
    let st = await this.get();
    if (st && !(Date.now() < st.until)) { await this.put(null).catch(() => { }); this.tell(); st = null; }
    const bar = document.createElement('div'); bar.className = 'hub-notice guest-pass'; bar.style.cssText = 'display:flex;align-items:center;gap:6px 8px;flex-wrap:wrap';
    const notice = document.getElementById('notice'); (notice || document.querySelector('main')).insertAdjacentElement(notice ? 'afterend' : 'afterbegin', bar);
    const draw = () => {
      if (st) {
        bar.innerHTML = `${icon('unlock', 15)}<span><b>게스트 교안이 열려 있습니다</b> · 이 기기에서 <span data-left>${this.left(st)}</span> 뒤에 저절로 잠깁니다. 다른 사람의 컴퓨터라면 다 쓴 뒤 잠그세요.</span><button type="button" class="btn sm" data-lock>${icon('lock', 14)}지금 잠그기</button>`;
        bar.querySelector('[data-lock]').onclick = () => this.lockNow();
      } else {
        bar.innerHTML = `${icon('lock', 15)}<span>강사에게 <b>게스트 비밀번호</b>를 받았다면 넣어 주세요. 강사가 공개한 교안이 보입니다(보기 · 발표만).</span><button type="button" class="btn sm ink" data-open>${icon('unlock', 14)}비밀번호 넣기</button>`;
        bar.querySelector('[data-open]').onclick = () => this.ask(lock);
      }
    };
    draw();
    /* 첫 화면에서 [게스트 모드] 를 누르고 왔으면 비밀번호 창을 바로 띄움 (관리자 접속코드 칸과 헷갈리지 않게) */
    let askNow = false; try { askNow = sessionStorage.getItem('ryu:askGuestPw') === '1'; sessionStorage.removeItem('ryu:askGuestPw'); } catch (e) { }
    if (askNow && !st) this.ask(lock);
    /* 열쇠는 있는데 이 화면을 맡은 서비스 워커가 잠근 교안을 풀지 못하는 판이면: 새 판을 받아 다시 엶 */
    if (st && !(await this.ping())) {
      bar.innerHTML = `${icon('clock', 15)}<span>게스트 교안을 여는 중입니다… 잠시 기다려 주세요.</span>`;
      if (await this.worker()) { location.reload(); return; }
      bar.innerHTML = `${icon('lock', 15)}<span>이 브라우저 창에서는 게스트 교안을 열 수 없습니다. 사생활 보호(시크릿) 창이 아닌 보통 창에서 열어 주세요.</span><button type="button" class="btn sm" data-lock>처음부터 다시</button>`;
      bar.querySelector('[data-lock]').onclick = () => this.lockNow(true);
      return;
    }
    if (st) { // 서비스 워커가 실제로 풀 수 있는지 확인 → 못 풀면 까닭을 화면에 (사용자가 알려 줄 수 있게)
      const s = await this.status();
      if (!s.ok) {
        bar.innerHTML = `${icon('lock', 15)}<span><b>게스트 교안을 열지 못했습니다.</b> 화면을 새로 고쳐도 같으면 [처음부터 다시] 를 누르고 비밀번호를 다시 넣어 주세요. (까닭: <code>${String(s.err || '?').replace(/[<>&]/g, '')}</code>)</span><button type="button" class="btn sm" data-lock>처음부터 다시</button>`;
        bar.querySelector('[data-lock]').onclick = () => this.lockNow(true);
        return;
      }
    }
    if (st) { // 남은 시간 표시 · 시간이 되면 잠그고 목록을 새로
      const tick = setInterval(() => { if (!(Date.now() < st.until)) { clearInterval(tick); this.lockNow(true); return; } const s = bar.querySelector('[data-left]'); if (s) s.textContent = this.left(st); }, 30000);
      setTimeout(() => this.lockNow(true), Math.max(0, st.until - Date.now()) + 500);
    }
  },

  FAIL: 'ryu:guestFail',
  ask(lock) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ask" role="dialog" aria-modal="true"><h3>게스트 비밀번호</h3><p class="modal-desc">강사에게 받은 <b>게스트 비밀번호</b>를 넣으면 공개한 교안을 이 기기에서 ${this.HOURS}시간 동안 보고 발표할 수 있습니다. 고치거나 저장할 수는 없습니다.</p>
      <input type="password" autocomplete="off" aria-label="게스트 비밀번호" autofocus style="width:100%;box-sizing:border-box;min-height:48px;font-size:18px;padding:0 14px"><p class="modal-desc" data-msg style="min-height:1.4em;margin:8px 0 0"></p>
      <div class="actions"><button class="btn" data-x>취소</button><button class="btn ink" data-ok>열기</button></div></div>`;
    document.body.appendChild(bg);
    const inp = bg.querySelector('input'), msg = bg.querySelector('[data-msg]'), ok = bg.querySelector('[data-ok]');
    const close = () => bg.remove();
    bg.querySelector('[data-x]').onclick = close;
    bg.addEventListener('pointerdown', (ev) => { if (ev.target === bg) close(); });
    bg.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
    const go = async () => {
      let f = {}; try { f = JSON.parse(localStorage.getItem(this.FAIL) || '{}'); } catch (e) { }
      if (f.n >= 5 && Date.now() - f.at < 60000) { msg.textContent = '여러 번 틀렸습니다. 1분 뒤에 다시 넣어 주세요.'; return; }
      if (!inp.value.trim()) { inp.focus(); return; }
      ok.disabled = true; msg.textContent = '확인하는 중…';
      try {
        const key = await this.unwrap(lock, inp.value);
        if (!key) {
          f = { n: (f.n >= 5 ? 0 : (f.n || 0)) + 1, at: Date.now() }; try { localStorage.setItem(this.FAIL, JSON.stringify(f)); } catch (e) { }
          msg.textContent = '비밀번호가 맞지 않습니다.'; ok.disabled = false; inp.select(); return;
        }
        try { localStorage.removeItem(this.FAIL); } catch (e) { }
        msg.textContent = '교안을 여는 중… (처음에는 10초쯤 걸릴 수 있습니다)';
        if (!(await this.worker())) { msg.textContent = '이 브라우저 창에서는 열 수 없습니다. 사생활 보호(시크릿) 창이 아닌 보통 창에서 열어 주세요.'; ok.disabled = false; return; }
        const now = Date.now();
        await this.put({ raw: key, at: now, until: now + this.HOURS * 36e5 });
        const back = await this.get(); // 이 기기에 실제로 남았는지 (사생활 보호 창 · 저장 공간 막힘)
        if (!back || !back.raw) { msg.textContent = '이 브라우저가 열쇠를 저장하지 못했습니다. 사생활 보호(개인 정보 보호) 창이 아닌 보통 창에서 열어 주세요.'; ok.disabled = false; return; }
        this.tell();
        location.reload();
      } catch (e) { msg.textContent = '열지 못했습니다: ' + (e && e.message || e); ok.disabled = false; }
    };
    ok.onclick = go;
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing) go(); });
    setTimeout(() => inp.focus(), 30);
  },
};
GuestPass.init();
