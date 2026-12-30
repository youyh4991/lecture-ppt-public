/* 첫 화면(index.html)의 「소방활동 현황」 숫자와 「주요 출동 · 주요 발표」 줄, [상세보기] 창
   자료: 공개 저장소의 live 가지에 있는 fire.json (tools/fire_live.py 가 소방청 · 인천소방본부 · 언론사 RSS 에서 모음, 30분쯤마다).
   인천 · 전국 모두 전일 24시 기준의 하루 건수(일계)이고, 줄마다 실적 날짜를 적음. 인천 값은 소방종합상황일보에서 읽은 것(basis 표시가 있는 것)만 씀. 예전 자료의 출동 건수는 기준이 달라 보이지 않게 함.
   못 받으면 이 기기에 남은 마지막 자료를 날짜와 함께 보여 주고, 그것도 없으면 기관 누리집으로 가는 길만 보여 줌. 숫자를 지어내지 않음 */
'use strict';
const FireNow = (() => {
  const RAW = 'https://raw.githubusercontent.com/youyh4991/lecture-ppt-public/live/fire.json', API = 'https://api.github.com/repos/youyh4991/lecture-ppt-public/contents/fire.json?ref=live', KEY = 'ryu:fire';
  const LINK = { 인천: 'https://www.incheon.go.kr/119/NE030201', 전국: 'https://www.nfa.go.kr/nfa/news/firesafe/dailyfire/' };
  const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const url = (u) => /^https:\/\/www\.(nfa\.go\.kr|incheon\.go\.kr|newsis\.com|khan\.co\.kr)\//.test(u || '') ? esc(u) : '';   /* 정해 둔 곳의 주소만 엶 */
  const day = (s) => { const m = /^\d{4}-(\d\d)-(\d\d)/.exec(s || ''); return m ? `${+m[1]}월 ${+m[2]}일` : ''; }, clock = (s) => (/[T ](\d\d:\d\d)/.exec(s || '') || [])[1] || '';
  /* 받은 때: 오늘이면 시각만, 어제면 「어제」, 더 앞이면 날짜를 붙임 (한국 시각. 어제 저녁 숫자가 오늘 것처럼 보이지 않게) */
  const kst = (t) => new Date(t + 9 * 36e5).toISOString().slice(0, 10), when = (s) => { const d = kst(Date.parse(s)); return (d === kst(Date.now()) ? '' : d === kst(Date.now() - 864e5) ? '어제 ' : day(s) + ' ') + clock(s); };
  const cnt = (v) => Number.isFinite(v) ? v.toLocaleString('ko-KR') : '-';
  const BASIS = '전일 24시';
  /* 기준이 다른 숫자를 거르고, 전국은 등록일의 전날을 실적 날짜로 씀 */
  const tidy = (d) => { if (!d) return d; const n = d.nation; return { ...d, incheon: d.incheon && d.incheon.basis === BASIS ? { ...d.incheon, day: d.incheon.date } : null, nation: n ? { ...n, day: n.day || (Date.parse(n.date) ? new Date(Date.parse(n.date) - 864e5).toISOString().slice(0, 10) : '') } : null }; };
  const late = (d) => d.day < kst(Date.now() - 864e5);   /* 어제 실적이 아직 안 올라옴 */
  let D = null, at = { calls: 0, press: 0 }, hold = { calls: 0, press: 0 }, timer = 0, open = null;

  async function get(u, h) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, { signal: c.signal, headers: h, referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
  async function load() {
    let d = null; try { d = await get(RAW); } catch (e) { try { d = await get(API, { Accept: 'application/vnd.github.raw+json' }); } catch (x) { } }
    if (d && d.at) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } } else { try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; } }
    D = tidy(d); show();
  }
  /* [새로고침]: 저장소에서 바로 읽음(RAW 주소는 5분쯤 예전 것을 줄 때가 있음). 두 곳 가운데 나중에 모은 것을 씀 */
  async function again() {
    const b = $('fNew'), was = JSON.stringify([D && D.incheon, D && D.nation].map(x => x && [x.day, x.fire, x.rescue, x.ems])); b.disabled = true; b.textContent = '받는 중';
    const L = (await Promise.allSettled([get(API, { Accept: 'application/vnd.github.raw+json' }), get(RAW + '?' + Date.now())])).map(r => r.value).filter(d => d && d.at).sort((x, y) => Date.parse(y.at) - Date.parse(x.at)), d = L[0];
    if (d && (!D || Date.parse(d.at) >= Date.parse(D.at))) { D = tidy(d); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } show(); }
    const now = JSON.stringify([D && D.incheon, D && D.nation].map(x => x && [x.day, x.fire, x.rescue, x.ems]));
    const say = $('fAt'), msg = document.createElement('span'); msg.className = 'nb';   /* 알림말은 통째로 다음 줄로 넘어가게 */
    msg.textContent = !d ? '지금은 받지 못했습니다' : now !== was ? '새 숫자로 바꿨습니다' : '새로 올라온 숫자가 없습니다'; say.textContent = d ? `· ${when(D.at)} 받음 · ` : '· '; say.append(msg); b.disabled = false; b.textContent = '새로고침';
  }
  const old = (d) => !d || !d.at || Date.now() - Date.parse(d.at) > 36 * 36e5;
  /* 큰 사고 소식은 이틀이 지나면 보여 주지 않음 */
  const calls = () => (D && D.calls || []).filter(x => Date.now() - Date.parse(x.d.replace(' ', 'T') + ':00+09:00') < 48 * 36e5), press = () => D && D.press || [];

  function row(name, d) { return `<tr><th scope="row"><b>${name}</b><small>${d ? day(d.day) : '확인 중'}</small></th>${['fire', 'rescue', 'ems'].map(k => `<td>${cnt(d && d[k])}</td>`).join('')}</tr>`; }
  function show() {
    const ok = D && (D.incheon || D.nation);
    $('fNum').innerHTML = ok ? `<table><thead><tr><th scope="col"><span class="vh">지역</span></th><th scope="col"><i class="c1"></i>화재</th><th scope="col"><i class="c2"></i>구조</th><th scope="col"><i class="c3"></i>구급</th></tr></thead><tbody>${row('인천', D.incheon)}${row('전국', D.nation)}</tbody></table>`
      : `<p class="wx-msg">현황을 받지 못했습니다. <a href="${LINK.인천}" target="_blank" rel="noopener">인천소방본부</a>와 <a href="${LINK.전국}" target="_blank" rel="noopener">소방청</a> 누리집에서 볼 수 있습니다.</p>`;
    $('fAt').textContent = ok ? (old(D) ? `· ${day(D.at)}에 받은 지난 자료` : `· ${when(D.at)} 받음`) : '';
    line(); clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => { if (document.hidden || open) return; ['calls', 'press'].forEach(k => { const b = $(BOX[k]).parentNode; if (Date.now() < hold[k] || b.querySelector(':focus-visible') || (matchMedia('(hover: hover)').matches && b.matches(':hover'))) return; at[k]++; line(k, 1); }); }, 7000);
    if (open) fill();
  }
  const BOX = { calls: 'fCalls', press: 'fPress' };
  /* [△] [▽]: 앞 · 다음 소식. 직접 넘기면 그 줄은 30초 동안 저절로 넘어가지 않음 */
  function turn(k, by) { const n = (k === 'calls' ? calls() : press()).length; if (n < 2) return; at[k] = ((at[k] % n) + by + n) % n; hold[k] = Date.now() + 3e4; $(BOX[k]).setAttribute('aria-live', 'polite'); line(k, by); }
  function line(only, by) {
    [['calls', calls(), '최근 이틀 사이 보도된 큰 출동이 없습니다.'], ['press', press(), '새 발표가 없습니다.']].forEach(([k, L, none]) => {
      if (only && only !== k) return;
      const box = $(BOX[k]), x = L.length ? L[at[k] % L.length] : null;
      box.innerHTML = `<b>${esc(x ? x.t : D ? none : '소식을 받지 못했습니다.')}</b><small>${x ? `${esc(x.s)} · ${day(x.d)} ${clock(x.d)}${L.length > 1 ? ` · ${at[k] % L.length + 1}/${L.length}` : ''}` : ''}</small>`;
      box.parentNode.querySelector('.turn').hidden = L.length < 2; if (Date.now() >= hold[k]) box.setAttribute('aria-live', 'off');
      if (by && L.length > 1) { box.classList.remove('in', 'up'); void box.offsetWidth; box.classList.add('in'); box.classList.toggle('up', by < 0); }
    });
  }

  /* ---------- 상세보기 ---------- */
  function item(x) {
    const u = url(x.u), more = (x.also || []).map(a => url(a.u) ? `<a href="${url(a.u)}" target="_blank" rel="noopener noreferrer">${esc(a.s)} 기사</a>` : '').join('');
    return `<li><h4>${esc(x.t)}</h4>${(x.n || []).map(n => `<p>${esc(n)}</p>`).join('')}<div><span>${esc(x.s)} · ${day(x.d)} ${clock(x.d)}</span>${u ? `<a href="${u}" target="_blank" rel="noopener noreferrer">${/소방/.test(x.s) ? '원문 보기' : esc(x.s) + ' 기사'}</a>` : ''}${more}</div></li>`;
  }
  function big(name, d, note) {
    if (!d) return `<section><h3>${name}</h3><p class="fd-none">확인 중입니다.</p><a href="${LINK[name]}" target="_blank" rel="noopener noreferrer">누리집에서 보기</a></section>`;
    return `<section><h3>${name}<small>${note}</small></h3><dl>${[['화재', d.fire], ['구조', d.rescue], ['구급', d.ems], ['생활안전', d.life]].filter(a => a[1] !== undefined).map(a => `<div><dt>${a[0]}</dt><dd>${cnt(a[1])}<i>건</i></dd></div>`).join('')}</dl><a href="${url(d.url) || LINK[name]}" target="_blank" rel="noopener noreferrer">${name === '인천' ? '인천소방본부' : '소방청'}에서 보기</a></section>`;
  }
  const note = (d) => d ? `${day(d.day)} · ${BASIS} 기준${late(d) ? ' (다음 날 자료 확인 중)' : ''}` : '';
  function fill() {
    const c = calls(), p = press(), tab = open.dataset.tab;
    open.querySelector('.fd-body').innerHTML = `<div class="fd-num">${big('인천', D && D.incheon, note(D && D.incheon))}${big('전국', D && D.nation, note(D && D.nation))}</div>
      <div class="fd-tabs" role="group" aria-label="소식 고르기"><button type="button" data-t="calls" aria-pressed="${tab === 'calls'}">주요 출동 ${c.length}</button><button type="button" data-t="press" aria-pressed="${tab === 'press'}">주요 발표 ${p.length}</button></div>
      <ul class="fd-list">${(tab === 'calls' ? c : p).map(item).join('') || `<li class="fd-none">${tab === 'calls' ? '최근 이틀 사이 보도된 큰 출동이 없습니다.' : '새 발표가 없습니다.'}</li>`}</ul>
      <p class="fd-src">${tab === 'calls' ? '주요 출동은 언론 보도의 제목에서 골라 모은 것이라 모든 출동이 들어 있지 않습니다. 자세한 내용은 기사에서 확인해 주십시오.' : '주요 발표는 소방청과 인천소방본부의 보도자료입니다.'}${D ? ` ${day(D.at)} ${clock(D.at)}에 모은 자료입니다.` : ''}</p>`;
    open.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { open.dataset.tab = b.dataset.t; fill(); open.querySelector(`[data-t=${b.dataset.t}]`).focus(); }; });
  }
  function detail(tab, from) {
    const bg = document.createElement('div'); bg.className = 'fd'; bg.dataset.tab = tab; bg.innerHTML = '<div class="fd-box" role="dialog" aria-modal="true" aria-labelledby="fdT"><header><h2 id="fdT">소방활동 상세보기</h2><button type="button" class="fd-x">닫기</button></header><div class="fd-body"></div></div>';
    const close = () => { bg.remove(); open = null; removeEventListener('keydown', key); from.focus(); };
    const key = (e) => { if (e.key === 'Escape') return close(); if (e.key !== 'Tab') return; const f = [...bg.querySelectorAll('button, a')], i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } };
    open = bg; document.body.appendChild(bg); fill(); bg.querySelector('.fd-x').onclick = close; bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key); bg.querySelector('.fd-x').focus();
  }
  function start() {
    if ($('fNew')) $('fNew').onclick = again;
    document.querySelectorAll('[data-fire]').forEach(b => { b.onclick = () => detail(b.dataset.fire, b); });
    document.querySelectorAll('[data-nav]').forEach(b => { b.onclick = () => turn(b.dataset.nav, +b.dataset.by); });
    try { D = tidy(JSON.parse(localStorage.getItem(KEY))); } catch (e) { } if (D) show(); load(); setInterval(() => { if (!document.hidden) load(); }, 9e5); addEventListener('online', load);
  }
  return { start };
})();
