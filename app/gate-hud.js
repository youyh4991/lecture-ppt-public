/* 첫 화면(index.html)의 시계 · 날씨 · 안내 대원 말풍선 · 수업 도구 창
   날씨: Open-Meteo (열쇠 없이 쓰는 공개 예보, 출처를 화면에 적음). 고른 도시의 좌표만 보내고 이 기기의 위치는 묻지도 보내지도 않음.
   30분 동안은 받아 둔 것을 쓰고, 못 받으면 마지막으로 받은 것(6시간 안)을 시각과 함께 보여 줌. 그것도 없으면 시계만으로 씀.
   이 화면은 누구나 여는 화면이라 교안 이름 · 일정 같은 내용은 보여 주지 않음 */
'use strict';
const GateHud = (() => {
  const CITY = { 인천: [37.46, 126.71], 서울: [37.57, 126.98], 수원: [37.26, 127.03], 춘천: [37.88, 127.73], 강릉: [37.75, 128.88], 대전: [36.35, 127.38], 청주: [36.64, 127.49], 전주: [35.82, 127.15], 광주: [35.16, 126.85], 대구: [35.87, 128.6], 부산: [35.18, 129.08], 울산: [35.54, 129.31], 제주: [33.5, 126.53] };
  const $ = (id) => document.getElementById(id), LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const two = (n) => String(n).padStart(2, '0'), num = (v) => typeof v === 'number' && isFinite(v);
  /* 세계기상기구 날씨 번호 → [우리말, 3D 구슬 모양] */
  function sky(c) {
    if (c === 0) return ['맑음', 'sun']; if (c === 1) return ['대체로 맑음', 'part']; if (c === 2) return ['구름 조금', 'part']; if (c === 3) return ['흐림', 'cloud'];
    if (c === 45 || c === 48) return ['안개', 'fog']; if (c >= 51 && c <= 57) return ['이슬비', 'rain']; if (c === 66 || c === 67) return ['어는 비', 'rain']; if (c >= 61 && c <= 65) return ['비', 'rain'];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['눈', 'snow']; if (c >= 80 && c <= 82) return ['소나기', 'rain']; if (c >= 95) return ['뇌우', 'storm']; return ['구름 많음', 'cloud'];
  }
  const dust = (v, a) => !num(v) ? null : v <= a[0] ? '좋음' : v <= a[1] ? '보통' : v <= a[2] ? '나쁨' : '매우 나쁨';   /* 환경부 예보 등급: 미세먼지 30 · 80 · 150, 초미세먼지 15 · 35 · 75 */
  let city = '인천', W = null, lines = [], at = 0, voice = false, frame = null, typing = 0;

  /* ---------- 시계 ---------- */
  function tick() {
    const d = new Date(), h = d.getHours();
    $('gTime').innerHTML = `${two(h)}:${two(d.getMinutes())}<small>${two(d.getSeconds())}</small>`;
    const s = d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }); if ($('gDate').textContent !== s) $('gDate').textContent = s;
    setTimeout(tick, 1000 - d.getMilliseconds() + 5);
  }
  function net() { const on = navigator.onLine !== false; $('gNet').textContent = on ? '인터넷 연결됨' : '인터넷 연결 안 됨'; $('gNet').classList.toggle('off', !on); }

  /* ---------- 날씨 ---------- */
  async function get(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
  async function weather() {
    const name = city, KEY = 'ryu:wx', all = LS.get(KEY) || {}, old = all[name];
    if (old && Date.now() - old.at < 18e5) return show(old);
    const [la, lo] = CITY[name], q = `latitude=${la}&longitude=${lo}&timezone=Asia%2FSeoul`;
    const [f, a] = await Promise.allSettled([
      get(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,precipitation_probability&daily=temperature_2m_max,temperature_2m_min&wind_speed_unit=ms&forecast_days=2`),
      get(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm10,pm2_5`)]);
    if (name !== city) return;
    const c = f.status === 'fulfilled' && f.value.current;
    if (!c || !num(c.temperature_2m)) return old && Date.now() - old.at < 216e5 ? show(old) : fail();
    const h = f.value.hourly || {}, dd = f.value.daily || {}, air = (a.status === 'fulfilled' && a.value.current) || {}, i0 = (h.time || []).findIndex(t => t > c.time), hours = [];
    if (i0 >= 0) for (let i = i0 + 1; i < i0 + 15 && i < h.time.length; i += 3) hours.push([+h.time[i].slice(11, 13), h.temperature_2m[i], (h.precipitation_probability || [])[i]]);
    W = { at: Date.now(), t: c.temperature_2m, f: c.apparent_temperature, h: c.relative_humidity_2m, w: c.wind_speed_10m, c: c.weather_code, day: c.is_day !== 0, hi: (dd.temperature_2m_max || [])[0], lo: (dd.temperature_2m_min || [])[0], p10: air.pm10, p25: air.pm2_5, hours };
    all[name] = W; LS.set(KEY, all); show(W);
  }
  const deg = (v) => (Math.round(v) || 0) + '°';
  function show(w) {
    W = w; const [txt] = sky(w.c), g10 = dust(w.p10, [30, 80, 150]), g25 = dust(w.p25, [15, 35, 75]), bad = (g) => g && g.includes('나쁨') ? ' class="bad"' : '';
    $('gNow').innerHTML = `<div class="wx-now"><b>${deg(w.t)}</b><span>${txt}${num(w.f) ? `<br>체감 ${deg(w.f)}` : ''}</span></div><dl><div><dt>습도</dt><dd>${num(w.h) ? Math.round(w.h) + '%' : '-'}</dd></div><div><dt>바람</dt><dd>${num(w.w) ? w.w.toFixed(1) + ' m/s' : '-'}</dd></div><div><dt>미세먼지</dt><dd${bad(g10)}>${g10 || '-'}</dd></div><div><dt>초미세먼지</dt><dd${bad(g25)}>${g25 || '-'}</dd></div></dl>`;
    $('gHilo').textContent = num(w.hi) && num(w.lo) ? `최고 ${deg(w.hi)} · 최저 ${deg(w.lo)}` : '';
    $('gHours').innerHTML = w.hours.map(x => `<div>${x[0]}시<b>${deg(x[1])}</b><i>${num(x[2]) ? '강수 ' + x[2] + '%' : ''}</i></div>`).join('');
    const d = new Date(w.at); $('gAt').textContent = `· ${two(d.getHours())}:${two(d.getMinutes())} 받음`;
    scene(); talk();
  }
  function fail() { W = null; $('gHilo').textContent = ''; $('gHours').innerHTML = ''; $('gAt').textContent = ''; $('gNow').innerHTML = '<p class="wx-msg">날씨를 받지 못했습니다. 인터넷이 끊겼거나, 이 컴퓨터가 날씨 주소를 막고 있습니다. 나머지 기능은 그대로 쓸 수 있습니다.</p>'; talk(); }

  /* ---------- 안내 대원의 말 ---------- */
  const SKY = { '맑음': '하늘이 맑습니다.', '대체로 맑음': '하늘이 대체로 맑습니다.', '구름 조금': '구름이 조금 있습니다.', '구름 많음': '구름이 많습니다.', '흐림': '하늘이 흐립니다.', '안개': '안개가 끼었습니다.', '이슬비': '이슬비가 내립니다.', '어는 비': '얼어붙는 비가 내립니다.', '비': '비가 내립니다.', '눈': '눈이 내립니다.', '소나기': '소나기가 내립니다.', '뇌우': '천둥과 번개가 칩니다.' };
  const temp = (v) => { const r = Math.round(v) || 0; return (r < 0 ? '영하 ' : '') + Math.abs(r) + '도'; };
  const night = () => W ? !W.day : (new Date().getHours() < 7 || new Date().getHours() >= 18);
  function hello() { const h = new Date().getHours(); return h < 5 ? '늦은 시간까지 고생하십니다.' : h < 11 ? '좋은 아침입니다.' : h < 14 ? '안녕하십니까. 점심은 드셨습니까?' : h < 18 ? '안녕하십니까. 좋은 오후입니다.' : '안녕하십니까. 오늘도 고생하셨습니다.'; }
  function talk() {
    lines = [];
    if (W) {
      const wet = W.hours.find(x => num(x[2]) && x[2] >= 60), g = [dust(W.p10, [30, 80, 150]), dust(W.p25, [15, 35, 75])];
      lines.push(`${hello()} 지금 ${city}${/[주구]$/.test(city) ? '는' : '은'} ${temp(W.t)}이고, ${SKY[sky(W.c)[0]]}`);
      if (wet) lines.push(`${wet[0]}시쯤 비나 눈이 올 확률이 ${wet[2]}%입니다. 우산을 챙겨 주십시오.`);
      if (W.h <= 35) lines.push(`습도가 ${Math.round(W.h)}%로 낮습니다. 불씨를 조심해 주십시오.`);
      if (W.w >= 9) lines.push(`바람이 초속 ${Math.round(W.w)}미터로 붑니다. 이동할 때 조심해 주십시오.`);
      if (g.some(x => x && x.includes('나쁨'))) lines.push('공기가 나쁩니다. 밖에서는 마스크를 권합니다.');
      if (W.f <= -10) lines.push(`체감온도가 ${temp(W.f)}입니다. 따뜻하게 입으십시오.`);
      if (W.f >= 33) lines.push(`체감온도가 ${Math.round(W.f)}도입니다. 물을 자주 드십시오.`);
    } else lines.push(`${hello()} 어떻게 들어갈지 골라 주십시오.`);
    lines.push('강의 전에 발표 화면의 [영상 준비]를 눌러 두면 YouTube 광고를 미리 넘길 수 있습니다.', '아래 단추로 타이머와 번호 뽑기를 바로 열 수 있습니다.');
    at = 0; say(false);
  }
  function say(aloud) {
    const s = lines[at % lines.length], p = $('gSay'); clearInterval(typing);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) p.textContent = s;
    else { let n = 0; p.setAttribute('aria-label', s); typing = setInterval(() => { p.textContent = s.slice(0, ++n); if (n >= s.length) clearInterval(typing); }, 28); }
    if (aloud && voice) speak(s);
  }
  function speak(s) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s.replace(/\[|\]/g, '').replace(/%/g, '퍼센트')), v = speechSynthesis.getVoices().find(x => /^ko/i.test(x.lang)); u.lang = 'ko-KR'; if (v) u.voice = v; u.rate = 1.02; speechSynthesis.speak(u); } catch (e) { } }
  function next() { at++; say(true); try { frame.contentWindow.gateScene.wave(); } catch (e) { } }
  function scene() { try { frame.contentWindow.gateScene.weather(W ? sky(W.c)[1] : 'part', night()); } catch (e) { } }

  /* ---------- 수업 도구 창 ---------- */
  function tool(b, name, src) {   // 이름과 주소를 따로 주면 그 화면을 엶 (첫 화면의 찾기)
    name = name || b.textContent; src = src || b.dataset.tool;
    const bg = document.createElement('div'); bg.className = 'tool'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-label', name);
    bg.innerHTML = `<div><span>${name}</span><button type="button">닫기</button></div><iframe title="${name}" src="${src}" allow="fullscreen; autoplay"></iframe>`;
    const close = () => { bg.remove(); removeEventListener('keydown', key); $('gStage').style.visibility = ''; if (b) b.focus(); }, key = (e) => { if (e.key === 'Escape') close(); };
    bg.querySelector('button').onclick = close; addEventListener('keydown', key); document.body.appendChild(bg); bg.querySelector('button').focus(); $('gStage').style.visibility = 'hidden';
  }

  function start() {
    const c = LS.get('ryu:wxCity'); if (CITY[c]) city = c;
    $('gCity').innerHTML = Object.keys(CITY).map(n => `<option${n === city ? ' selected' : ''}>${n}</option>`).join('');
    $('gCity').onchange = (e) => { city = e.target.value; LS.set('ryu:wxCity', city); $('gNow').innerHTML = '<p class="wx-msg">날씨를 받아오고 있습니다.</p>'; weather(); };
    tick(); net(); addEventListener('online', () => { net(); weather(); }); addEventListener('offline', net); talk(); weather();
    setInterval(() => { if (!document.hidden) weather(); }, 6e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) weather(); });
    voice = LS.get('ryu:gateVoice') === true; const vb = $('gVoice'), vs = () => { vb.setAttribute('aria-pressed', voice); vb.textContent = voice ? '소리 끄기' : '소리 켜기'; }; vs();
    if (!('speechSynthesis' in window)) vb.hidden = true;
    vb.onclick = () => { voice = !voice; LS.set('ryu:gateVoice', voice); vs(); if (voice) say(true); else speechSynthesis.cancel(); };
    $('gNext').onclick = next;
    document.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => tool(b); });
    /* 3D 는 화면이 다 뜬 뒤에 불러옴: 느린 컴퓨터에서도 문은 바로 누를 수 있게 */
    addEventListener('message', (e) => { if (e.origin !== location.origin || !frame || e.source !== frame.contentWindow || !e.data) return; if (e.data.gate3d === 'ready') { scene(); $('gStage').classList.add('on'); } if (e.data.gate3d === 'click') next(); });
    const load = () => setTimeout(() => { frame = document.createElement('iframe'); frame.title = '3D 안내 대원'; frame.tabIndex = -1; frame.src = 'fx/gate3d.html'; $('gStage').prepend(frame); }, 150);
    if (document.readyState === 'complete') load(); else addEventListener('load', load);
    addEventListener('pointermove', (e) => { try { const r = $('gStage').getBoundingClientRect(); frame.contentWindow.gateScene.look((e.clientX - r.left - r.width / 2) / innerWidth * 2, (e.clientY - r.top - r.height * .35) / innerHeight * 2); } catch (x) { } }, { passive: true });
  }
  return { start, tool };
})();
