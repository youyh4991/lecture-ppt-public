/* 첫 화면 검색의 두뇌: 넣은 말을 낱말로 나누고(조사 · 물음말 빼기, 비슷한 말 묶기), 조문에서 맞는 조 · 항 · 호를 찾는다.
   화면과 떨어져 있어 node tools/dev/law_find_test.js 로 시험함. 자료는 assets/law/laws.json (tools/law_fetch.py) */
(function (root) {
  'use strict';
  /* 줄여 부르는 이름 → 정식 이름 */
  const NICK = { 화재예방법: '화재의 예방 및 안전관리에 관한 법률', 소방시설법: '소방시설 설치 및 관리에 관한 법률', 화재조사법: '소방의 화재조사에 관한 법률', 위험물법: '위험물안전관리법', 다중이용업소법: '다중이용업소의 안전관리에 관한 특별법', 다중법: '다중이용업소의 안전관리에 관한 특별법', 공사업법: '소방시설공사업법', 구조구급법: '119구조ㆍ구급에 관한 법률', '119법': '119구조ㆍ구급에 관한 법률', 긴급신고법: '119긴급신고의 관리 및 운영에 관한 법률', 의용소방대법: '의용소방대 설치 및 운영에 관한 법률', 소방복지법: '소방공무원 보건안전 및 복지 기본법', 재난안전법: '재난 및 안전관리 기본법', 재난법: '재난 및 안전관리 기본법', 초고층법: '초고층 및 지하연계 복합건축물 재난관리에 관한 특별법', 응급의료법: '응급의료에 관한 법률', 청탁금지법: '부정청탁 및 금품등 수수의 금지에 관한 법률', 김영란법: '부정청탁 및 금품등 수수의 금지에 관한 법률', 정보공개법: '공공기관의 정보공개에 관한 법률', 중대재해처벌법: '중대재해 처벌 등에 관한 법률', 중대재해법: '중대재해 처벌 등에 관한 법률', 산안법: '산업안전보건법', 수당규정: '공무원수당 등에 관한 규정', 보수규정: '공무원보수규정', 여비규정: '공무원 여비 규정', 현장지휘규칙: '긴급구조대응활동 및 현장지휘에 관한 규칙', 복제규칙: '소방공무원 복제 규칙' };
  /* 비슷한 말: 한 묶음의 어느 말을 넣어도 다른 말까지 찾음(넣은 말이 그대로 있는 곳을 먼저 보여 줌) */
  const LIKE = ['심폐소생술 CPR 가슴압박 심정지', '자동심장충격기 자동제세동기 제세동기 AED 심장충격기', '구급대원 응급구조사 구급대 소방대원', '소방호스 수관 호스', '펌프차 소방차 소방자동차', '불 화재', '소방훈련 훈련', '벌금 벌칙 징역', '봉급 월급 급여 보수', '연가 휴가 연차', '출장비 여비 출장', '초과근무 시간외근무', '감지기 자동화재탐지설비 수신기', '대피 피난', '비상구 피난시설 방화시설', '강사 강의', '대본 노트', '파워포인트 PPT 피피티', '외부강의 강의등 사례금', '신고 신고의무', '출동방해 방해', '불법주차 정차 주차'].map(l => l.split(' '));
  const STOP = new Set('무엇 뭐 뭔가 언제 어디 어떻게 어떤 얼마 얼마나 몇 몇번 몇회 횟수 주기 기한 기간 며칠 언제까지 누가 왜 관련 관한 대한 대해 대하여 법령 법 조항 조문 규정 내용 기준은 알려줘 알려주세요 찾아줘 찾아주세요 하나 하나요 해야 한다 하는 하는지 되나 되나요 있나 있나요 합니까 입니까 인가 인가요 번 회 및 등 것 때 수 경우 좀 어느 받나 받나요 내나 내나요 되는 하면 안하면 1년에 일년에'.split(' '));
  const norm = s => String(s || '').normalize('NFC').toLowerCase().replace(/[·ㆍ‧・]/g, 'ㆍ');
  const tight = s => norm(s).replace(/[\sㆍ,.()「」『』'"“”]/g, '');
  /* 넣은 말 → [{w 낱말, alt [비슷한 말]}] */
  function words(q) {
    const out = [], seen = new Set();
    norm(q).replace(/[?!.,"'“”‘’()「」]/g, ' ').split(/\s+/).forEach(w => {
      if (!w || STOP.has(w)) return;
      let b = w; if (/[가-힣]{3,}$/.test(w)) { const m = w.match(/^(.{2,}?)(에서는|에게는|으로는|에서|에게|으로|까지|부터|이란|이나|은|는|이|가|을|를|의|에|와|과|도|만|로|란)$/); if (m && !/(회의|주의|정의|동의|결의|합의|심의|협의|평가|허가|인가|국가|휴가|연가|병가|제도|정도|속도|온도|도로|경로|사이|나이|높이|길이|깊이|안전도|지도|결과|효과|경과)$/.test(w)) b = m[1]; }
      if (STOP.has(b) || seen.has(b)) return; seen.add(b);
      const g = LIKE.find(l => l.some(x => norm(x) === b)); out.push({ w: b, alt: g ? g.map(norm).filter(x => x !== b) : [] });
    });
    return out;
  }
  const CIRC = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕';
  /* 본문 → 줄마다 {h 항, o 호, m 목, t 글}. 항 표시가 없는 조는 h = 0 */
  function lines(text) {
    let h = 0, o = '', m = '';
    return text.split('\n').map(t => {
      const c = CIRC.indexOf(t[0]); let k;
      if (c >= 0) { h = c + 1; o = m = ''; }
      else if ((k = t.match(/^(\d+)(?:의(\d+))?\.\s/))) { o = k[1] + '호' + (k[2] ? '의' + k[2] : ''); m = ''; }
      else if ((k = t.match(/^([가-하])\.\s/))) m = k[1] + '목';
      else if (!/^(\d+|[가-하])\)/.test(t) && !/^\[/.test(t)) { o = m = ''; }
      return { h, o, m, t };
    });
  }
  const jo = a => '제' + a[0] + '조' + (a[1] ? '의' + a[1] : '');
  const at = l => (l.h ? '제' + l.h + '항' : '') + (l.o ? '제' + l.o : '') + (l.m ? l.m : '');
  const link = (law, a) => 'https://www.law.go.kr/' + encodeURIComponent('법령') + '/' + encodeURIComponent(law) + (a ? '/' + encodeURIComponent(jo(a)) : '');
  const count = (t, w) => { let n = 0, i = -1; while ((i = t.indexOf(w, i + 1)) >= 0 && n < 6) n++; return n; };
  const FIRE = /소방|화재|위험물|다중이용|119|구조|응급|재난/;

  function prep(db) {
    if (db._ok) return db;
    db.laws.forEach(l => { l._t = tight(l.n); l._a = l.a.map(a => ({ a, law: l, ti: norm(a[2]), tx: norm(a[3]) })); }); db._all = [].concat(...db.laws.map(l => l._a)); db._ok = true; return db;
  }
  /* 질문 안의 법 이름과 조 번호를 떼어 냄 */
  function target(db, q) {
    let s = norm(q), law = null; const flat = tight(q);
    const names = []; Object.keys(NICK).forEach(k => names.push([tight(k), NICK[k]])); db.laws.forEach(l => names.push([l._t, l.n]));
    let hit = names.filter(n => flat.includes(n[0])).sort((x, y) => y[0].length - x[0].length)[0];
    if (hit) { let full = hit[1]; const rest = flat.slice(flat.indexOf(hit[0]) + hit[0].length), sfx = /^(시행령|시행규칙)/.exec(rest); if (sfx && !/시행/.test(full)) full += ' ' + sfx[1]; law = db.laws.find(l => l.n === full) || null;
      if (law) { let i = 0, k = 0, st = -1; const need = hit[0] + (sfx ? sfx[1] : ''); for (; i < s.length && k < need.length; i++) { if (tight(s[i]) === '') continue; if (s[i] === need[k]) { if (!k) st = i; k++; } else if (k) { i = st; k = 0; } } if (k === need.length) s = s.slice(0, st) + ' ' + s.slice(i); } }
    const m = /제?\s*(\d+)\s*조(?:\s*의\s*(\d+))?(?:\s*제?\s*(\d+)\s*항)?(?:\s*제?\s*(\d+)\s*호)?/.exec(s);
    return { law, no: m ? [+m[1], +(m[2] || 0), +(m[3] || 0), +(m[4] || 0)] : null, rest: m ? s.replace(m[0], ' ') : s };
  }
  function find(db, q, max) {
    prep(db); const T = target(db, q), ws = words(T.rest), pool = T.law ? T.law._a : db._all, N = pool.length || 1;
    const pack = (x, best, s) => ({ law: x.law.n, ef: x.law.ef, a: x.a, jo: jo(x.a), title: x.a[2], at: best && best.length ? at(best[0]) : '', best: best || [], s, url: link(x.law.n, x.a) });
    if (T.no) {
      const L = pool.filter(x => x.a[0] === T.no[0] && x.a[1] === T.no[1]).map(x => { const ls = lines(x.a[3]), b = T.no[2] || T.no[3] ? ls.filter(l => (!T.no[2] || l.h === T.no[2]) && (!T.no[3] || l.o === T.no[3] + '호')) : []; let s = FIRE.test(x.law.n) ? 1 : 0; ws.forEach(w => { if (x.law._t.includes(tight(w.w))) s += 5; if (x.ti.includes(w.w)) s += 4; else if (x.tx.includes(w.w)) s += 2; }); return pack(x, b, s); });
      L.sort((a, b) => b.s - a.s); return { items: L.slice(0, max || 30), total: L.length, words: ws, law: T.law && T.law.n, exact: true };
    }
    if (!ws.length) return T.law ? { items: T.law._a.slice(0, max || 30).map(x => pack(x, [], 0)), total: T.law._a.length, words: ws, law: T.law.n, whole: true } : { items: [], total: 0, words: ws };
    /* 줄마다 값: 드문 낱말일수록, 여러 번 나올수록 큼. 묻는 것(횟수 · 기한 · 금액)이 적힌 줄에 조금 더 */
    const ask = /몇\s*(번|회)|횟수|주기/.test(q) ? /(연|매년|분기|반기|\d+년에|\d+개월에)[^.]{0,12}\d*\s*회|\d+회 이상/ : /며칠|언제까지|기한|기간|몇\s*일/.test(q) ? /\d+(일|개월|년)\s*(이내|전까지|간|동안)/ : /얼마|벌금|과태료|벌칙/.test(q) ? /만원|벌금|과태료/ : null;   // 묻는 것이 횟수 · 기한 · 금액이면 그 숫자가 적힌 곳을 먼저
    /* 드문 낱말일수록 무겁게 */
    ws.forEach(w => { let n = 0, m = 0; pool.forEach(x => { if (x.ti.includes(w.w) || x.tx.includes(w.w)) n++; else if (w.alt.some(a => x.tx.includes(a) || x.ti.includes(a))) m++; }); w.idf = Math.log(1 + N / (1 + n + m * .5)); w.n = n + m; });
    const live = ws.filter(w => w.n), sum = live.reduce((s, w) => s + w.idf, 0) || 1, out = [];
    pool.forEach(x => {
      let s = 0, cov = 0; const on = [];
      live.forEach(w => {
        const f = (y, k) => { const ti = x.ti.includes(y), c = count(x.tx, y); if (!ti && !c) return 0; return ((ti ? 2.4 : 0) + c / (c + 1.2) * 1.5) * k; };
        let v = f(w.w, 1), y = w.w; if (!v) w.alt.forEach(a => { const z = f(a, .55); if (z > v) { v = z; y = a; } }); if (x.law._t.includes(tight(w.w))) v += .5;
        if (v) { s += v * w.idf; cov += w.idf * (y === w.w ? 1 : .8); on.push(y); }
      });
      if (!on.length) return; cov /= sum; s *= .25 + cov * cov;
      if (ask && ask.test(x.tx)) s *= 1.3; if (FIRE.test(x.law.n)) s *= 1.25; if (/시행령$|시행규칙$/.test(x.law.n)) s *= .9; s /= 1 + Math.max(0, x.tx.length - 900) / 9000;
      out.push([s, x, on]);
    });
    out.sort((a, b) => b[0] - a[0]);
    const W = new Map(); live.forEach(w => [w.w].concat(w.alt).forEach(y => W.set(y, Math.max(W.get(y) || 0, w.idf * (y === w.w ? 1 : .6))))); const top1 = Math.max(0, ...live.map(w => w.idf));
    const next = live.slice(1).map((w, i) => new RegExp(live[i].w.replace(/[^가-힣a-z0-9]/g, '.') + '(?:을|를|이|가|의|에게|에)?\\s?' + w.w.replace(/[^가-힣a-z0-9]/g, '.')));   // 넣은 말이 나란히 붙어 있는 줄
    const cut = out.length ? out[0][0] * .22 : 0, good = out.filter(o => o[0] >= cut), items = good.slice(0, max || 30).map(o => {
      /* 낱말이 가장 많이 모인 항 · 호를 고름 */
      const ls = lines(o[1].a[3]).map(l => { const t = norm(l.t); let v = 0; o[2].forEach(y => { if (t.includes(y)) v += (W.get(y) || 1) * (1 + Math.min(2, count(t, y) - 1) * .1); }); if (v && next.some(n => n.test(t))) v += top1 * .3; if (v && ask && ask.test(t)) v += top1 * .5; return Object.assign(l, { v }); }), top = Math.max(...ls.map(l => l.v));
      const b = top > 0 ? ls.filter(l => l.v === top).slice(0, 3) : [], r = pack(o[1], b, o[0]);
      if (b.length > 1) { const h = b[0].h && b.every(l => l.h === b[0].h) ? '제' + b[0].h + '항' : ''; r.at = h; }   // 여러 곳이면 함께 든 항까지만
      if (b[0] && b[0].o) r.up = ls.find(l => l.h === b[0].h && !l.o);   // 호의 앞머리(「다음 각 호 … 벌금에 처한다」)
      return r;
    });
    return { items, total: good.length, words: ws, on: [...new Set([].concat(...ws.map(w => [w.w].concat(w.alt))))], law: T.law && T.law.n };
  }
  const api = { find, words, lines, link, norm, tight, jo, at, NICK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LawFind = api;
})(typeof window === 'undefined' ? globalThis : window);
