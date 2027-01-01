/* 교안을 영상으로: 이 탭의 화면을 찍어 MP4 로 만듦. 화면은 이 컴퓨터 안에서만 처리하고 어디에도 보내지 않는다.
   Rec.movie(…) = 교안 전체를 한 편으로, Rec.clips(…) = PowerPoint 에 넣을 효과 화면마다 짧은 영상.
   [내보내기] 에서 고른 때만 불러옴. 설계: docs/superpowers/specs/2026-12-31-export-design.md */
const Rec = (() => {
  const FPS = 30, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const can = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.VideoEncoder && window.MediaStreamTrackProcessor && document.documentElement.requestFullscreen);
  let lib = null; const load = () => lib || (lib = import(new URL('app/vendor/mediabunny.min.js', document.baseURI).href).catch((e) => { lib = null; throw new Error('영상을 만드는 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요'); }));
  class Stop extends Error { }

  /* ---------- 장마다 머무는 시간 ---------- */
  const PACE = { fast: 0.65, normal: 1, slow: 1.6 };
  const txt = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, '').length;
  const chars = (e) => e.type === 'table' ? (e.rows || []).flat().reduce((n, c) => n + txt(typeof c === 'string' ? c : c && c.html), 0) : txt(e.html);
  /* 이 단계에서 새로 보이는 글을 읽을 시간. 한 화면에 처음 들어온 때는 조금 더 */
  function dwell(slide, step, pace) {
    let n = 0; for (const e of slide.elements) { if (e.hide) continue; const s = e.step || 0; if (e.listSteps) { const li = String(e.html || '').split(/<li\b/i).slice(1), b = s > 0 ? s : 1; if (step >= b && li[step - b] != null) n += txt('<li' + li[step - b]); else if (step === s && !li.length) n += chars(e); } else if (s === step) n += chars(e); }
    let mv = 0; for (const e of slide.elements) if (!e.hide && (e.step || 0) === step && (step || e.enter)) mv = Math.max(mv, (+e.delay || 0) + (+e.dur || 0.6)); // 차례로 나오는 것이 다 나올 때까지는 넘기지 않음
    return Math.max(Math.min(16, Math.max(step ? 1.6 : 3.2, n / 11 + (step ? 1 : 1.6))) * (PACE[pace] || 1), Math.min(40, mv + 1));
  }
  const live = (e, step) => e.type === 'embed' && !e.hide && (e.step || 0) <= step && !(e.outStep > 0 && e.outStep <= step);
  function estimate(slides, pace) { let t = 0; for (const s of slides) { const m = maxStep(s); for (let k = 0; k <= m; k++) { let d = dwell(s, k, pace); if (s.elements.some((e) => live(e, k) && (e.step || 0) === k)) d = Math.max(d, 7); t += d; } } return t; }

  /* ---------- 무대와 찍기 ---------- */
  async function openStage(o) {
    const M = await load();
    let tab;
    try { tab = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: FPS, max: FPS }, width: { ideal: 2560 }, height: { ideal: 1440 }, cursor: 'never' }, audio: o.sound ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', systemAudio: o.sound ? 'include' : 'exclude' }); }
    catch (e) { if (e && e.name === 'NotAllowedError') throw new Stop('화면을 고르지 않아 만들지 않았습니다'); throw e; }
    let mic = null, ac = null;
    const wrap = document.createElement('div'); wrap.className = 'rec-wrap'; wrap.tabIndex = -1;
    wrap.innerHTML = '<div class="rec-stage"></div><button type="button" class="rec-cover"><b></b><span></span></button>';
    const st = document.createElement('style'); st.textContent = `.rec-wrap{position:fixed;inset:0;z-index:100000;background:#000;overflow:hidden;outline:0}.rec-stage{position:absolute;overflow:hidden;background:#000;isolation:isolate}.rec-stage>iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.rec-region{position:absolute;pointer-events:none}.rec-cover{position:absolute;inset:0;border:0;width:100%;background:#101828;color:#fff;display:flex;flex-direction:column;gap:18px;align-items:center;justify-content:center;padding:24px;cursor:pointer;font:inherit;word-break:keep-all;text-align:center}.rec-cover b{font-size:34px}.rec-cover span{font-size:19px;line-height:1.7;color:#C9D1E0;white-space:pre-line}.rec-cover[hidden]{display:none}`;
    wrap.prepend(st); document.body.appendChild(wrap);
    const stage = wrap.querySelector('.rec-stage'), cover = wrap.querySelector('.rec-cover');
    const fit = () => { const w = innerWidth, h = innerHeight, k = Math.min(w / 16, h / 9), W = Math.floor(16 * k), H = Math.floor(9 * k); Object.assign(stage.style, { width: W + 'px', height: H + 'px', left: Math.round((w - W) / 2) + 'px', top: Math.round((h - H) / 2) + 'px' }); if (R.onfit) R.onfit(); };
    const vt = tab.getVideoTracks()[0];
    const R = { M, wrap, stage, cover, stopped: '', onfit: null, target: stage, rec: null };
    const halt = (why) => { if (!R.stopped) R.stopped = why; };
    vt.addEventListener('ended', () => halt('공유가 멈췄습니다'));
    let full = false; const onFull = () => { if (document.fullscreenElement) full = true; else if (full) halt('Esc 를 눌러 멈췄습니다'); };
    const onKey = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); halt('Esc 를 눌러 멈췄습니다'); } ev.stopImmediatePropagation(); };
    document.addEventListener('fullscreenchange', onFull); addEventListener('resize', fit); addEventListener('keydown', onKey, true);
    R.check = () => { if (R.stopped) throw new Stop(R.stopped); };
    R.sleep = async (ms) => { let left = ms, t = performance.now(); while (left > 0) { R.check(); await wait(Math.min(left, 60)); const n = performance.now(); if (document.visibilityState === 'visible') left -= n - t; t = n; } R.check(); };
    /* 화면에서 오는 그림: 마지막 것을 들고 있다가 고른 자리만 잘라 그림 */
    const rd = new MediaStreamTrackProcessor({ track: vt }).readable.getReader(); let last = null, fresh = 0;
    (async () => { for (; ;) { const { value, done } = await rd.read(); if (done) break; if (last) last.close(); last = value; fresh++; } })().catch(() => { });
    R.aim = async (el) => { R.target = el; const f = fresh; for (let i = 0; i < 12 && fresh < f + 2; i++) await wait(50); }; // 이 요소가 있는 자리만 찍음
    const draw = (g, w, h) => { // 받은 화면은 창 전체라 비율대로 자리를 셈해 잘라 냄 (창과 비율이 다르면 가운데 놓인 것으로 봄)
      if (!last) return false; const W = last.displayWidth, H = last.displayHeight, k = Math.min(W / innerWidth, H / innerHeight), ox = (W - innerWidth * k) / 2, oy = (H - innerHeight * k) / 2, r = R.target.getBoundingClientRect();
      g.drawImage(last, ox + r.left * k, oy + r.top * k, r.width * k, r.height * k, 0, 0, w, h); return true;
    };
    /* 한 편 찍기 시작 → { stop(): 파일, drop(): 버림 } */
    R.start = async (w, h, bps, sound) => {
      w = Math.max(64, Math.round(w / 2) * 2); h = Math.max(64, Math.round(h / 2) * 2);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { alpha: false });
      if (!await M.canEncodeVideo('avc', { width: w, height: h, bitrate: bps })) throw new Error('이 브라우저는 MP4 를 만들지 못합니다. PC 의 Chrome 이나 Edge 로 열어 주세요');
      const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
      const vs = new M.CanvasSource(cv, { codec: 'avc', bitrate: bps, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: FPS });
      let as = null; if (sound && ac) { const c = await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128000 }) ? 'aac' : 'opus'; as = new M.MediaStreamAudioTrackSource(ac.dest.stream.getAudioTracks()[0], { codec: c, bitrate: 128000 }, { timestampBase: 'zero' }); out.addAudioTrack(as); as.errorPromise.catch((e) => halt('소리를 담지 못했습니다: ' + e.message)); }
      for (let i = 0; i < 40 && !last; i++) await wait(50);
      await out.start();
      let t = 0, mark = performance.now(), n = 0, on = true, seen = -1, held = false, idle = 0, err = null;
      const loop = (async () => {
        while (on) {
          const now = performance.now(), vis = document.visibilityState === 'visible';
          if (vis) t += (now - mark) / 1000; mark = now;
          if (as && vis === held) { held = !vis; if (held) as.pause(); else as.resume(); } // 창을 가리면 그동안은 찍지 않음
          const k = Math.floor(t * FPS);
          if (vis && k >= n && (fresh !== seen || k - idle >= 6 || !n)) { if (draw(g, w, h)) { seen = fresh; idle = k; const from = n ? k : 0; await vs.add(from / FPS, 1 / FPS); n = k + 1; } }
          await wait(8);
        }
      })().catch((e) => { err = e; halt('영상을 만들지 못했습니다: ' + (e && e.message || e)); });
      R.rec = {
        time: () => t,
        stop: async () => { on = false; await loop; if (err) throw err; if (draw(g, w, h)) { const k = Math.max(n, Math.floor(t * FPS)); await vs.add(k / FPS, 1 / FPS); n = k + 1; } const still = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .9)); await out.finalize(); R.rec = null; return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), w, h, dur: n / FPS, still }; },
        drop: async () => { on = false; await loop; R.rec = null; try { await out.cancel(); } catch (e) { } },
      };
      return R.rec;
    };
    /* 누르면 전체화면으로 바꾸고 시작 */
    R.ready = (title, text) => new Promise((ok, no) => { cover.hidden = false; cover.querySelector('b').textContent = title; cover.querySelector('span').textContent = text; cover.focus();
      const tick = setInterval(() => { if (R.stopped) { clearInterval(tick); no(new Stop(R.stopped)); } }, 200);
      cover.onclick = async () => { clearInterval(tick); cover.onclick = null; if (ac) ac.resume(); try { await wrap.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { } await wait(500); fit(); cover.hidden = true; ok(); }; });
    R.close = async () => { removeEventListener('resize', fit); removeEventListener('keydown', onKey, true); document.removeEventListener('fullscreenchange', onFull); try { rd.cancel().catch(() => { }); } catch (e) { } for (const s of [tab, mic]) if (s) s.getTracks().forEach((x) => x.stop()); if (last) { last.close(); last = null; } if (ac) ac.close().catch(() => { }); if (document.fullscreenElement) await document.exitFullscreen().catch(() => { }); wrap.remove(); };
    try {
      if (o.mic) { try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) { throw new Stop('마이크를 쓸 수 없습니다. 주소창 왼쪽에서 마이크를 허용하거나 [내 목소리 녹음] 을 꺼 주세요'); } }
      if (o.sound) { ac = new AudioContext({ sampleRate: 48000 }); ac.dest = ac.createMediaStreamDestination(); const z = ac.createConstantSource(), zg = ac.createGain(); zg.gain.value = 0; z.connect(zg).connect(ac.dest); z.start(); // 소리가 없어도 소리 길이가 이어지게
        for (const s of [tab, mic]) if (s && s.getAudioTracks().length) ac.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(ac.dest); R.noTabSound = !tab.getAudioTracks().length; }
      fit(); return R;
    } catch (e) { await R.close(); throw e; }
  }

  /* ---------- ① 교안 전체를 한 편으로 ---------- */
  async function movie(o) { // { url, from, to, pace, manual, mic, height }
    const R = await openStage({ sound: true, mic: o.mic });
    try {
      const f = document.createElement('iframe'); f.allow = 'autoplay; fullscreen'; f.src = o.url; R.stage.appendChild(f);
      let C = null; for (let i = 0; i < 300 && !C; i++) { R.check(); await wait(100); try { C = f.contentWindow.RecCtl; } catch (e) { } }
      if (!C) throw new Error('발표 화면을 열지 못했습니다');
      f.contentWindow.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopImmediatePropagation(); R.stopped = R.stopped || 'Esc 를 눌러 멈췄습니다'; } }, true);
      await R.ready('여기를 누르면 찍기 시작합니다', o.manual ? '평소 발표하듯이 직접 넘기세요. 마지막 장까지 넘기면 저절로 저장됩니다.\n중간에 끝내려면 Esc 를 누릅니다.' : '저절로 넘어갑니다. 끝날 때까지 이 창을 그대로 두세요.\n중간에 끝내려면 Esc 를 누릅니다.');
      C.goto(o.from); f.contentWindow.focus(); await R.aim(R.stage); await R.sleep(700); C.goto(o.from);
      const h = o.height || 1080, rec = await R.start(h * 16 / 9, h, h > 800 ? 5e6 : 2.8e6, true);
      let cut = '';
      try {
        if (o.manual) { for (; ;) { await R.sleep(120); const s = C.state(); if (s.ended || s.idx > o.to) break; } }
        else for (let was = ''; ;) {
          const s = C.state(), at = s.idx + ':' + s.step, m = C.media(); let d = at === was ? 3 * (PACE[o.pace] || 1) : dwell(C.slide(), s.step, o.pace); was = at; // 같은 자리면 효과 화면 안의 다음 단계
          if (m.fresh) d = Math.max(d, 7); await R.sleep(d * 1000);
          for (let i = 0; i < 900 && C.media().playing; i++) await R.sleep(200); // 한 번만 재생하는 영상은 끝까지(3분까지)
          const last = s.step >= s.max && C.next(true) === null && !s.fx;
          if (last || (s.step >= s.max && !s.fx && C.next(true) > o.to)) break; C.next();
        }
        await R.sleep(500);
      } catch (e) { if (!(e instanceof Stop)) { await rec.drop(); throw e; } cut = e.message; }
      const r = await rec.stop(); r.cut = cut; r.noSound = R.noTabSound; return r;
    } finally { await R.close(); }
  }

  /* ---------- ② 효과 화면마다 짧은 영상 ---------- */
  const LOOP = /^fx\/(photo-fx|cinema|ecg-monitor|scene3d|smoke|particle-image|particle-tree|spin|photo3d|ref3d|gate3d|lens|cpr-metronome)\.html/, HEAVY = /^fx\/(alarmflow|device3d|waterflow|receiver|ref3d|city3d|live3d|sop3d|panel3d|site3d|model3d|scene3d|photo3d|spin|pano|particle-)/, CLEAR = /[?&]clear=1\b|^fx\/cinema/;
  const isFx = (e) => e.type === 'embed' && !e.hide && /^fx\/[\w-]+\.html/.test(e.url || '');
  const isVid = (e) => e.type === 'embed' && !e.hide && parseEmbed(e.url).kind === 'video';
  const below = (s, e) => s.elements.slice(0, s.elements.indexOf(e)).filter((x) => !x.hide && (x.type !== 'embed' || isVid(x)) && x.x < e.x + e.w && x.x + x.w > e.x && x.y < e.y + e.h && x.y + x.h > e.y);
  /* 바탕이 비치는 효과가 배경 영상 위에 있으면 둘을 한 편으로 찍어 영상 자리에 놓음 (효과 자리만 찍으면 영상과 어긋나 띠가 보임). 글은 그 위에 그대로 있음 → 그 배경 영상 | null */
  const backOf = (s, e) => { if (!isFx(e) || !CLEAR.test(e.url)) return null; const b = below(s, e), v = b.filter((x) => x.type !== 'text').pop(); return v && isVid(v) && (v.step || 0) === (e.step || 0) && v.x <= e.x && v.y <= e.y && v.x + v.w >= e.x + e.w && v.y + v.h >= e.y + e.h ? v : null; };
  /* 같은 화면은 한 번만 찍음. 바탕이 비치는 효과는 아래 깔린 것까지 함께 찍으므로 장마다 따로 */
  const keyOf = (s, e) => [e.url, Math.round(e.w), Math.round(e.h), CLEAR.test(e.url) ? s.id + ':' + e.id : ''].join('|');
  function clipList(deck) {
    const map = new Map(); let skip = 0;
    for (const s of deck.slides) for (const e of s.elements) if (isFx(e)) {
      if (CLEAR.test(e.url) && below(s, e).some((x) => (x.step || 0) > (e.step || 0) || x.outStep > 0 || x.listSteps)) { skip++; continue; } // 아래에 따로 나오는 글이 있으면 영상이 그 글을 가림
      const k = keyOf(s, e); if (!map.has(k)) map.set(k, { s, e });
    }
    return { map, skip };
  }
  async function clips(deck, o) { // { sec, progress }
    const { map, skip } = clipList(deck), out = new Map(); let bad = 0; if (!map.size) return { get: () => null, n: 0, bad, skip };
    const R = await openStage({ sound: false }), was = window.GYOAN_LIVE;
    try {
      await R.ready('여기를 누르면 찍기 시작합니다', `움직이는 효과 ${map.size}개를 하나씩 찍습니다. 약 ${Math.max(1, Math.round(map.size * (o.sec + 2.5) / 60))}분 걸립니다.\n끝날 때까지 이 창을 그대로 두세요. 그만두려면 Esc 를 누릅니다.`);
      for (const [key, { s, e }] of map) {
        R.check(); window.GYOAN_LIVE = true;
        const one = Object.assign({}, e, { step: 0, outStep: 0, enter: false, anim: 'none', po: false, radius: 0, shadow: false, opacity: 1, link: '' });
        const v = backOf(s, e), a = v || e, under = v ? [Object.assign({}, v, { step: 0, enter: false, anim: 'none' })] : CLEAR.test(e.url) ? below(s, e).map((x) => Object.assign({}, x, { step: 0, enter: false, anim: 'none' })) : [];
        const box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0'; const reg = document.createElement('div'); reg.className = 'rec-region';
        const sl = renderSlide(Object.assign({}, s, { elements: under.concat(one), noFooter: true }), deck, { mode: 'present', step: 0 });
        R.stage.replaceChildren(box, reg); box.appendChild(sl);
        R.onfit = () => { fitSlide(box, sl); const k = box.clientWidth / SLIDE_W, x0 = Math.max(0, a.x), y0 = Math.max(0, a.y); Object.assign(reg.style, { left: x0 * k + 'px', top: y0 * k + 'px', width: Math.min(a.w, SLIDE_W - x0) * k + 'px', height: Math.min(a.h, SLIDE_H - y0) * k + 'px' }); }; R.onfit();
        const f = [...sl.querySelectorAll('iframe')].pop(); let rec = null;
        try {
          if (!f) throw new Error('화면 없음');
          await new Promise((ok) => { const t = setTimeout(ok, 6000); f.addEventListener('load', () => { clearTimeout(t); ok(); }, { once: true }); });
          await R.sleep(HEAVY.test(e.url) ? 2600 : 250); await R.aim(reg);
          const W = Math.min(a.w, SLIDE_W - Math.max(0, a.x)), H = Math.min(a.h, SLIDE_H - Math.max(0, a.y)), k = Math.min(1920 / W, 1080 / H, reg.getBoundingClientRect().width * (devicePixelRatio || 1) / W, 1.25);
          rec = await R.start(W * k, H * k, W * H > 5e5 ? 5e6 : 2.5e6, false);
          const w = f.contentWindow, left = () => { try { return w.fxLeft ? w.fxLeft() : 0; } catch (x) { return 0; } }; let loop = LOOP.test(e.url);
          if (left() > 0) { loop = false; for (let i = 0; i < 14 && left() > 0; i++) { await R.sleep(i ? 2600 : 1200); try { w.fxStep(1); } catch (x) { break; } } await R.sleep(2600); } else await R.sleep(o.sec * 1000);
          const r = await rec.stop(); rec = null;
          out.set(key, { data: new Uint8Array(await r.blob.arrayBuffer()), still: new Uint8Array(await r.still.arrayBuffer()), w: r.w, h: r.h, dur: r.dur, loop, x: Math.max(0, a.x), y: Math.max(0, a.y), cw: W, ch: H, key });
        } catch (err) { if (rec) await rec.drop(); if (err instanceof Stop) throw err; console.warn('rec: 찍지 못함', e.url, err); bad++; }
      }
      return { get: (s, e) => { if (isVid(e)) { const f = s.elements.find((x) => backOf(s, x) === e); return f ? out.get(keyOf(s, f)) || null : null; } const c = isFx(e) && out.get(keyOf(s, e)); return c ? (backOf(s, e) ? { skip: true } : c) : null; }, // skip: 배경 영상 자리에 함께 들어갔음
         n: out.size, bad, skip };
    } finally { window.GYOAN_LIVE = was; await R.close(); }
  }
  return { can, estimate, movie, clips, clipList, dwell, Stop };
})();
