/* 첫 화면의 찾기: 류피티 안 / 법제처 / 인터넷 세 갈래 (2026-12-29 사용자 요청)
   류피티: 메뉴와 도구 · 설명서 · 교안의 장. 누구나 여는 화면이라, 접속코드를 넣기 전에는 공개한 교안만 찾고 숨긴 교안이 있다는 것만 알린다.
   법제처: 소방 · 공무 법령의 조문을 받아 둔 것(assets/law/laws.json)에서 몇 조 몇 항인지 찾고, 원문은 국가법령정보센터로 연결.
   인터넷: 구글 · 네이버 등은 결과를 다른 화면 안에 보여 주지 못하게 막아 두어서, 넣은 말 그대로 그쪽 검색 결과를 새 창으로 연다. */
'use strict';
const GateFind = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), enc = encodeURIComponent;
  const TABS = [['ryu', '류피티'], ['law', '법제처'], ['web', '인터넷']], LAW_LIVE = 'https://raw.githubusercontent.com/youyh4991/lecture-ppt-public/law/laws.json';
  let box = null, tab = 'ryu', q = '', run = 0, lawP = null, helpP = null, from = null;

  /* ---------- 류피티: 메뉴와 도구 ---------- */
  const boardRow = b => b.type === 'page' ? ['대시보드: ' + b.name, '집계한 표와 그래프를 봅니다.', '대시보드 통계 집계 그래프 ' + b.name, 'dashboard.html#' + b.id] : ['대시보드: ' + b.name, '누적 실적과 연도별 그래프, 상세표를 봅니다.', '대시보드 통계 실적 집계 그래프 화재 구조 구급 출동 전국 인천 연도별 ' + b.name, b.href || 'dashboard.html#' + b.id];
  if (window.RyuPrivate) RyuPrivate.ready.then(more => MENU.push(...more.map(boardRow)));   // 공개하지 않는 대시보드는 읽을 수 있는 기기에서만
  const MENU = [   // [이름, 설명, 찾는 말, 주소, 관리자 코드가 필요한가]
    ['교안 목록', '만든 교안을 보고 고치고 발표합니다.', '교안 강의 PPT 파워포인트 슬라이드 목록 새 교안 편집', 'gyoan.html', 1],
    ['DOC 한글 문서', '한글 문서를 만들고 고칩니다.', '한글 문서 hwp hwpx 공문 보고서 DOC', 'hangul.html', 1],
    ['VIDEO 영상 편집', '강의 영상을 자르고 자막을 넣습니다.', '영상 동영상 편집 자막 VIDEO 비디오', 'videos.html', 1],
    ['Fire box 파일 상자', '회사 · 집 · 휴대폰 사이에 파일을 주고받습니다.', '파일 상자 자료 공유 주고받기 카톡 사진 전송 파이어박스', 'fire-box.html', 1],
    ['개인정보 가리기', 'AI 에 넣을 글의 이름과 연락처를 가립니다.', '개인정보 가리기 마스킹 이름 연락처 주민번호 AI 요청문 프롬프트 회의 메모 요약', 'mask.html'],
    ['끊김 확인', '이 컴퓨터가 화면을 부드럽게 그리는지 재고, 가볍게 보기를 고릅니다.', '끊김 느림 버벅임 렉 가볍게 보기 그래픽 가속 속도 화면 멈춤', 'smooth.html'],
    ...(window.RYU_BOARDS || []).map(boardRow),
    ['명단으로 만들기', '명단을 붙여 넣어 이름표, 등록부, 수료증을 만듭니다.', '명단 이름표 명패 명찰 목걸이 등록부 서명부 출석부 참석자 수료증 이수증 상장 인쇄', 'roster.html'],
    ['신구대조표 만들기', '고치기 전과 뒤의 문서에서 바뀐 곳을 찾아 표로 만듭니다.', '신구대조표 신구조문대비표 문서 비교 견주기 대조 개정안 현행 바뀐 곳 한글 hwpx', 'diff.html'],
    ['강사 소개', '강사 소개 화면을 엽니다.', '강사 소개 프로필 경력 류영현 자기소개', 'intro.html'],
    ['타이머', '실습과 쉬는 시간을 큰 글씨로 잽니다.', '타이머 시간 재기 쉬는 시간 초시계 카운트다운', 'fx/timer.html'],
    ['번호 뽑기', '교육생 번호를 무작위로 뽑습니다.', '번호 뽑기 추첨 발표자 무작위 랜덤', 'fx/picker.html'],
    ['가슴압박 박자', '분당 100 ~ 120회 박자를 들려줍니다.', '가슴압박 박자 심폐소생술 CPR 메트로놈 심정지', 'fx/cpr-metronome.html'],
    ['심전도 모니터', '심전도 파형을 화면에 띄웁니다.', '심전도 ECG 모니터 심정지 부정맥 파형', 'fx/ecg-monitor.html'],
    ['수신기 3D 실습', '화재 수신기를 눌러 보며 익힙니다.', '수신기 자동화재탐지설비 감지기 경종 P형 R형 3D 실습', 'fx/receiver.html'],
    ['옥내소화전 · 스프링클러 3D', '물이 가는 길을 건물 속에서 봅니다.', '옥내소화전 스프링클러 준비작동식 습식 물 배관 3D', 'fx/waterflow.html?m=hyd,wet,pre'],
    ['소방 장비 속 보기 3D', '감지기, 발신기, 소방펌프차를 나눠 봅니다.', '감지기 발신기 펌프차 소방차 장비 3D 분해', 'fx/device3d.html?d=heat,call,truck'],
    ['설명서', '류피티의 기능을 모두 설명합니다.', '설명서 도움말 사용법 기능 방법', 'help.html'],
    ['단축키', '자판으로 빠르게 쓰는 법입니다.', '단축키 자판 키보드', 'shortcuts.html']
  ];
  const hit = (t, ws) => { let s = 0, n = 0; const x = LawFind.norm(t); ws.forEach(w => { if (x.includes(w.w)) { s += 2; n++; } else if (w.alt.some(a => x.includes(a))) { s += 1; n++; } }); return n ? s * n / ws.length : 0; };
  const mark = (t, ws, len) => {   // 찾은 말 둘레만 잘라 노랗게
    const x = LawFind.norm(t), all = [].concat(...ws.map(w => [w.w].concat(w.alt))).filter(w => x.includes(w)); let a = 0;
    if (len && t.length > len) { const p = Math.min(...all.map(w => x.indexOf(w)).concat(all.length ? [] : [0])); a = Math.max(0, p - 30); t = (a ? '… ' : '') + t.slice(a, a + len) + (a + len < t.length ? ' …' : ''); }
    let out = esc(t); all.sort((m, n) => n.length - m.length); if (all.length) out = out.replace(new RegExp(all.map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi'), m => `<mark>${m}</mark>`); return out;
  };
  const help = () => helpP || (helpP = fetch('help.html').then(r => r.ok ? r.text() : '').then(t => { const d = new DOMParser().parseFromString(t, 'text/html'), out = []; d.querySelectorAll('main section').forEach(s => { const h = (s.querySelector('h2') || {}).textContent || ''; if (/최근에 바뀐/.test(h)) return; s.querySelectorAll('li').forEach(li => { const b = li.querySelector('b'); out.push({ h, b: b ? b.textContent : h, t: li.textContent.replace(/\s+/g, ' ').trim() }); }); s.querySelectorAll('h3').forEach(x => { const n = x.nextElementSibling; out.push({ h, b: x.textContent, t: n ? n.textContent.replace(/\s+/g, ' ').trim() : '' }); }); }); return out; }).catch(() => []));
  const ready = () => API._gf || (API._gf = Promise.resolve(API.init()).catch(() => { API._gf = null; }));   // 내 PC 서버인지 공개 사이트인지 정함
  async function handouts() { if (!Access.isAdmin) return []; try { await ready(); let j = null; const r = await fetch('handouts/index.json', { cache: 'no-store' }); if (r.ok) j = await r.json(); if (!j && API.mode === 'github' && GH.token) j = await (await fetch(await GH.blobUrl('handouts/index.json'))).json(); return (j && j.items) || []; } catch (e) { return []; } }

  async function ryu(body, id) {
    const ws = LawFind.words(q); if (!ws.length) { const w = LawFind.norm(q).trim(); if (w) ws.push({ w, alt: [] }); }
    body.innerHTML = '<div id="gfMenu"></div><div id="gfDeck"><p class="fd-none">교안을 읽는 중입니다…</p></div><div id="gfHelp"></div>';
    const adm = Access.isAdmin, live = () => box && id === run, rank = (L, f) => L.map(x => [hit(f(x), ws) + hit(x[0] || x.b || x.title || '', ws), x]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const M = rank(MENU, m => m[0] + ' ' + m[1] + ' ' + m[2]).slice(0, 5), H = rank(await handouts(), h => h.title); if (!live()) return;
    body.querySelector('#gfMenu').innerHTML = M.length || H.length ? `<h3>메뉴와 도구</h3><ul class="fd-list">${M.map(m => `<li><a class="gf-row" href="${m[3]}"${m[4] ? ' data-adm' : ''}><b>${mark(m[0], ws)}</b><span>${esc(m[1])}${m[4] && !adm ? ' (접속코드)' : ''}</span></a></li>`).join('')}${H.slice(0, 6).map(h => `<li><a class="gf-row" href="doc.html?f=${enc(h.file).replace(/%2F/g, '/')}"><b>${mark(h.title, ws)}</b><span>유인물 · ${esc(h.kind || '')}</span></a></li>`).join('')}</ul>` : '';
    help().then(L => { if (!live()) return; const R = rank(L, x => x.b + ' ' + x.t).slice(0, 5); body.querySelector('#gfHelp').innerHTML = R.length ? `<h3>설명서</h3><ul class="fd-list">${R.map(x => `<li><a class="gf-row" href="help.html?q=${enc(x.b)}"><b>${mark(x.b, ws)}</b><span>${mark(x.t, ws, 120)}</span></a></li>`).join('')}</ul>` : ''; none(); });
    const D = body.querySelector('#gfDeck'), lock = adm ? '' : '<div class="gf-lock"><p>공개한 교안에서만 찾습니다. 접속코드를 넣으면 모든 교안과 강의 대본에서 찾습니다.</p><button type="button" id="gfAdm">접속코드 넣고 모두 찾기</button></div>'; let done = false;
    const none = () => { if (done && !body.querySelector('.gf-row')) D.innerHTML = `<p class="fd-none">「${esc(q)}」에 맞는 것을 찾지 못했습니다. 낱말을 줄이거나 바꿔 보십시오.</p>` + lock, bind(); };
    const bind = () => { const b = body.querySelector('#gfAdm'); if (b) b.onclick = async () => { if (await Access.prompt({ desc: '접속코드 6자리를 넣으면 모든 교안에서 찾습니다.' })) { if (box) go(); } }; };
    try {
      await ready(); const all = await ryuTexts((a, b) => { if (live()) D.querySelector('p').textContent = `교안을 읽는 중입니다… ${a} / ${b}`; }); if (!live()) return;
      const by = new Map(); all.forEach(x => { const s = hit(x.t, ws), n = hit(x.name + ' ' + x.title, ws); if (!s && !n) return; let o = by.get(x.name); if (!o) by.set(x.name, o = { name: x.name, title: x.title, top: n * 3, L: [] }); if (s) o.L.push([s, x]); });
      const R = [...by.values()]; R.forEach(o => { o.L.sort((a, b) => b[0] - a[0] || a[1].i - b[1].i); o.s = o.top + (o.L[0] ? o.L[0][0] * 2 : 0) + Math.min(o.L.length, 12) * .12; }); R.sort((a, b) => b.s - a.s);
      const best = R.length ? R[0].s : 0, keep = R.filter(o => o.s >= best * .3), href = (o, i) => (adm ? 'editor.html?deck=' + enc(o.name) + '&slide=' : 'present.html?deck=' + enc(o.name) + '&start=') + i;
      const card = o => `<li><h4>${mark(o.title, ws)}</h4>${o.L.slice(0, 3).map(x => `<a class="gf-row gf-s" href="${href(o, x[1].i)}"><b>${x[1].i + 1}장</b><span>${mark(x[1].t.replace(/\s+/g, ' ').trim(), ws, 110)}</span></a>`).join('')}<div><span>${o.L.length ? `맞는 장 ${o.L.length}곳` : '제목이 맞습니다'}</span>${adm ? `<a href="${href(o, 0)}">편집</a>` : ''}<a href="present.html?deck=${enc(o.name)}">발표</a></div></li>`;
      D.innerHTML = (keep.length ? `<h3>교안 ${keep.length}개</h3><ul class="fd-list">${keep.slice(0, 8).map(card).join('')}</ul>${keep.length > 8 ? `<button type="button" class="gf-more">나머지 ${keep.length - 8}개 더 보기</button>` : ''}` : '') + lock; done = true; bind();
      const mo = D.querySelector('.gf-more'); if (mo) mo.onclick = () => { D.querySelector('ul').insertAdjacentHTML('beforeend', keep.slice(8).map(card).join('')); mo.remove(); };
    } catch (e) { if (live()) { D.innerHTML = '<p class="fd-none">교안을 읽지 못했습니다. 인터넷 연결을 확인해 주십시오.</p>' + lock; done = true; bind(); } }
    if (live()) none();
  }

  /* ---------- 법제처 ---------- */
  async function laws() {   /* 주마다 새로 받아 두는 것 → 못 받으면 프로그램에 든 것 */
    const get = async (u, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw 0; const j = await r.json(); if (!j.laws || !j.laws.length) throw 0; return j; } finally { clearTimeout(t); } };
    const a = await get('assets/law/laws.json', 60000).catch(() => null); if (a && Date.now() - Date.parse(a.at) < 8 * 864e5) return a;   // 여드레가 안 됐으면 그대로
    const b = await get(LAW_LIVE, 15000).catch(() => null); return !a || (b && b.at > a.at && b.laws.length >= a.laws.length) ? b : a;
  }
  const ymd = s => s && s.length === 8 ? `${s.slice(0, 4)}. ${+s.slice(4, 6)}. ${+s.slice(6)}.` : '';
  const OUT = [['법령', 'https://www.law.go.kr/lsSc.do?menuId=1&query='], ['훈령 · 고시', 'https://www.law.go.kr/admRulSc.do?menuId=5&query='], ['판례', 'https://www.law.go.kr/precSc.do?menuId=7&query=']];
  async function law(body, id) {
    const link = `<div class="gf-out"><span>국가법령정보센터에서 직접 찾기</span>${OUT.map(o => `<a href="${o[1] + enc(q)}" target="_blank" rel="noopener noreferrer">${o[0]}</a>`).join('')}</div>`;
    body.innerHTML = '<p class="fd-none">법령을 불러오는 중입니다…</p>'; if (!lawP) lawP = laws(); const db = await lawP; if (!box || id !== run) return;
    if (!db) { lawP = null; body.innerHTML = '<p class="fd-none">법령을 불러오지 못했습니다. 아래 단추로 법제처에서 직접 찾을 수 있습니다.</p>' + link; return; }
    const r = LawFind.find(db, q, 30), ws = r.words; let shown = 8;
    const text = i => LawFind.lines(i.a[3]).map(l => `<p class="${i.best.some(b => b.t === l.t) ? 'on ' : ''}${l.m ? 'm' : l.o ? 'o' : ''}">${mark(l.t, ws)}</p>`).join('');
    const item = (i, k) => { const name = `${i.law} ${i.jo}${i.at}`; return `<li data-k="${k}"><h4><small>${esc(i.law)}</small>${i.jo}${i.at}<em>${esc(i.title)}</em></h4>${i.up ? `<p>${mark(i.up.t, ws, 200)}</p>` : ''}${(i.best.length ? i.best.map(b => `<p>${i.best.length > 1 && LawFind.at(b) ? `<b>${LawFind.at(b)}</b> ` : ''}${mark(b.t, ws, 260)}</p>`) : [`<p>${mark(i.a[3].replace(/\n/g, ' '), ws, 220)}</p>`]).join('')}<div class="gf-full" hidden></div><div><span>시행 ${ymd(i.ef)}</span><button type="button" data-act="full" aria-expanded="false">조문 전체</button><button type="button" data-act="copy" data-t="「${esc(i.law)}」 ${i.jo}${i.at}">조항 이름 복사</button><a href="${i.url}" target="_blank" rel="noopener noreferrer" aria-label="${esc(name)} 법제처에서 보기">법제처에서 보기</a></div></li>`; };
    const paint = () => {
      body.innerHTML = (r.items.length ? `<h3>${r.exact ? '찾은 조문' : r.whole ? esc(r.law) : `맞는 조문 ${r.total > 30 ? '30개 이상' : r.total + '개'}`}${r.law && !r.whole ? `<small>${esc(r.law)} 안에서</small>` : ''}</h3><ul class="fd-list gf-law">${r.items.slice(0, shown).map(item).join('')}</ul>${r.items.length > shown ? '<button type="button" class="gf-more">더 보기</button>' : ''}` : `<p class="fd-none">받아 둔 법령에서 「${esc(q)}」에 맞는 조문을 찾지 못했습니다. 아래 단추로 법제처 전체에서 찾아 보십시오.</p>`) + link +
        `<p class="fd-src">소방과 공무 관련 법령 ${db.laws.length}개에서 찾았습니다(${ymd(db.at.replace(/-/g, ''))} 기준). 금액이나 세부 기준은 별표에 있는 경우가 많고, 법령은 바뀔 수 있으니 강의나 공문에 쓰기 전에 [법제처에서 보기]로 확인해 주십시오.</p>`;
      const mo = body.querySelector('.gf-more'); if (mo) mo.onclick = () => { shown = 30; paint(); };
      body.querySelectorAll('[data-act]').forEach(b => { b.onclick = async () => { const li = b.closest('li'), i = r.items[+li.dataset.k]; if (b.dataset.act === 'full') { const f = li.querySelector('.gf-full'); f.hidden = !f.hidden; if (!f.innerHTML) f.innerHTML = text(i); b.textContent = f.hidden ? '조문 전체' : '접기'; b.setAttribute('aria-expanded', String(!f.hidden)); } else { try { await navigator.clipboard.writeText(b.dataset.t); b.textContent = '복사했습니다'; } catch (e) { b.textContent = b.dataset.t; } setTimeout(() => { b.textContent = '조항 이름 복사'; }, 2500); } }; });
    };
    paint();
  }

  /* ---------- 인터넷 ---------- */
  const WEB = [['구글', '전체 검색', 'https://www.google.com/search?q='], ['네이버', '전체 검색', 'https://search.naver.com/search.naver?query='], ['네이버 뉴스', '최신 기사부터', 'https://search.naver.com/search.naver?where=news&sort=1&query='], ['구글 이미지', '사진과 그림', 'https://www.google.com/search?udm=2&q='], ['유튜브', '영상', 'https://www.youtube.com/results?search_query='], ['119 소방영상', '소방 기관의 교육 · 홍보 영상', 'https://119firevideo.net/search?q='], ['소방법령정보', '법령과 화재안전기준 조문', 'https://fire-law-static.pages.dev/?q='], ['소방청 자료', '구글에서 소방청 누리집만', 'https://www.google.com/search?q=' + enc('site:nfa.go.kr ')], ['중앙소방학교 자료', '구글에서 소방학교 누리집만', 'https://www.google.com/search?q=' + enc('site:nfsa.go.kr ')], ['정부 기관 자료', '구글에서 go.kr 누리집만', 'https://www.google.com/search?q=' + enc('site:go.kr ')], ['네이버 학술정보', '논문과 연구', 'https://academic.naver.com/search.naver?query=']];
  /* 검색어를 넘겨받지 않는 업무 누리집. 첫 화면만 연다 */
  const SITES = [['국가위험물정보', '소방청 · 위험물의 성질과 대응', 'https://hazmat.nfa.go.kr/'], ['물질안전보건자료', '안전보건공단 · 화학물질 MSDS', 'https://msds.kosha.or.kr/'], ['국가화재정보시스템', '소방청 · 화재통계', 'https://www.nfds.go.kr/'], ['중앙소방학교', '소방전술 · 화재조사 교재', 'https://www.nfa.go.kr/nfsa/'], ['국립소방연구원', '연구보고서와 실험 자료', 'https://www.nfire.go.kr/'], ['응급의료포털', '병의원 · 약국 · 자동심장충격기 찾기', 'https://www.e-gen.or.kr/']];
  const card = (w, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer"><b>${w[0]}</b><span>${w[1]}</span></a>`;
  const sites = () => `<h3>업무 누리집 바로가기<small>넣은 말은 전해지지 않고 첫 화면이 열립니다</small></h3><div class="gf-web">${SITES.map(w => card(w, w[2])).join('')}</div>`;
  function web(body) {
    if (!q) { body.innerHTML = '<p class="fd-none">위에 찾을 말을 넣으면 검색할 곳을 고를 수 있습니다.</p>' + sites(); return; }
    body.innerHTML = `<h3>「${esc(q)}」 찾을 곳을 고르십시오</h3><div class="gf-web">${WEB.map(w => card(w, w[2] + enc(q))).join('')}</div>${sites()}<p class="fd-src">누르면 새 창으로 열립니다. 넣은 말은 고른 곳으로만 전해집니다. 강의에 쓸 때는 정부 기관이나 언론사처럼 출처가 분명한 자료인지 확인해 주십시오.</p>`;
  }

  function go() {
    const id = ++run, body = box.querySelector('.fd-body'); box.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === tab))); body.scrollTop = 0;
    if (!q && tab === 'web') return web(body);
    if (!q) { body.innerHTML = `<p class="fd-none">${tab === 'law' ? '예: 소방훈련 횟수, 소방기본법 16조, 출동 방해 벌금' : '예: 심폐소생술, 타이머, 스프링클러'}</p>`; return; }
    ({ ryu, law, web })[tab](body, id);
  }
  function open(word, t, src) {
    q = word; tab = t || tab; from = src;
    if (!box) {
      box = document.createElement('div'); box.className = 'fd gf'; box.innerHTML = `<div class="fd-box" role="dialog" aria-modal="true" aria-label="찾기"><header><form class="gf-form" role="search"><input type="search" aria-label="찾을 말" enterkeyhint="search" autocomplete="off" maxlength="80"><button type="submit">찾기</button></form><button type="button" class="fd-x">닫기</button></header><div class="fd-tabs" role="group" aria-label="찾을 곳">${TABS.map(x => `<button type="button" data-t="${x[0]}">${x[1]}</button>`).join('')}</div><div class="fd-body" aria-live="polite"></div></div>`;
      document.body.appendChild(box); const inp = box.querySelector('input');
      box.querySelector('form').onsubmit = e => { e.preventDefault(); q = inp.value.trim(); inp.blur(); go(); };
      box.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { tab = b.dataset.t; q = inp.value.trim(); go(); }; });
      box.querySelector('.fd-x').onclick = close; box.onclick = e => { if (e.target === box) close(); const a = e.target.closest && e.target.closest('a[href]'); if (a && !a.target) leave(e, a); }; addEventListener('keydown', key);
    }
    const inp = box.querySelector('input'); inp.value = q; if (!q) inp.focus(); else box.querySelector(`[data-t=${tab}]`).focus(); go();
  }
  /* 류피티 안의 다른 화면으로 갈 때: 관리자 메뉴는 접속코드를 물은 뒤, 고르는 화면을 거친 것으로 적고 이동 */
  async function leave(e, a) {
    e.preventDefault(); const to = a.getAttribute('href');
    /* 돌아오는 단추가 없는 화면(수업 도구 · 3D · 강사 소개)은 [닫기] 가 있는 창으로: 설치한 앱에는 브라우저의 뒤로 단추가 없음 */
    if (/^(fx\/|intro\.html)/.test(to) && typeof GateHud !== 'undefined') { const b = a.querySelector('b'), f = from; close(); GateHud.tool(f, (b || a).textContent, to); return; }
    if (a.hasAttribute('data-adm') && !Access.isAdmin && !(await Access.prompt({ desc: '관리자 접속코드 6자리를 넣으면 바로 열립니다.' }))) return;
    if (!Access.isAdmin && /^present\.html/.test(a.getAttribute('href'))) Access.enterGuest();
    if (Access.isAdmin) try { sessionStorage.setItem('ryu:gate', '1'); } catch (x) { } location.href = a.getAttribute('href');
  }
  function close() { if (!box) return; box.remove(); box = null; run++; removeEventListener('keydown', key); if (Access.isAdmin) Access.leave(); if (from) from.focus(); }   // 이 화면에 남으면 관리자 상태를 풂
  function key(e) {
    if (document.querySelector('.modal-bg, .modal')) return;   // 접속코드 창이 위에 떠 있을 때
    if (e.key === 'Escape') return close(); if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button, a, input')].filter(x => x.offsetParent), i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
  function start() {
    const f = document.getElementById('gFind'), i = f.querySelector('input'); let t = 'ryu';
    f.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { t = b.dataset.t; f.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); i.placeholder = { ryu: '교안, 도구, 사용법 찾기', law: '예: 소방훈련 횟수, 소방기본법 16조', web: '구글, 네이버에서 찾기' }[t]; if (i.value.trim()) open(i.value.trim(), t, i); else i.focus(); }; });
    f.onsubmit = e => { e.preventDefault(); open(i.value.trim(), t, i); };
    addEventListener('keydown', e => { if (e.key === '/' && !box && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector('.fd, .tool, .modal')) { e.preventDefault(); i.focus(); } });
  }
  return { start, open };
})();
