/* 개인정보 가리기의 판단 부분 (화면은 mask.html · app/mask.js, 시험은 node tools/dev/mask_test.js).
   글에서 개인정보를 찾아 [이름1] [전화1] 같은 자리표로 바꾸고, 나중에 되돌린다. 인터넷을 쓰지 않는다. */
(function (root) {
  'use strict';
  var SUR2 = '남궁|황보|제갈|사공|선우|독고';
  var SUR1 = '김이박최정강조윤장임한오서신권황안송류유홍전고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용';
  var RANKS = '소방총감|소방정감|소방감|소방준감|소방정|소방령|소방경|소방위|소방장|소방교|소방사|주무관|사무관|서기관|주사보|주사|서기보|서기';
  var POSTS = '학교장|교장|센터장|본부장|서장|과장|팀장|계장|대장|부장|실장|단장|원장|이사장|이사|대표|위원장|위원|교수|조교수|강사|교관|교사|간호사|구급대원|구조대원|대원|반장|담당자|담당|교육생|학생|환자|보호자|신고자|민원인|작성자|보고자|참석자|응급구조사|기사|선생님|선생';
  /* 직급 · 직위 뒤에 와도 이름이 아닌 말 */
  var NOTNAME = /^(이상|이하|이외|이후|이전|이내|이동|이번|이용|이수|이송|이사|이는|이고|이며|이나|이라|이다|이었|이미|전원|전체|전결|전보|전입|전출|전용|정원|정도|정기|정하|주관|주도|주요|주간|지시|지정|지휘|지원|지급|조치|조정|조사|신청|신규|신고|임명|임용|안내|안전|선발|선정|현장|현재|현황|방문|방침|연락|연수|도착|구급|구조|구성|강의|강사|성명|성과|성적|소속|소방|명단|명칭|인원|인솔|인사|유무|유형|교육|차량|차수|배치|배정|고충|고시|원칙|제출|제외|공지|공유|공석|기본|기준|기타|문의|문서|표창|표준|장비|장소|한정|한명|국가|모두|모집|서명|서면|승진|양성|오전|오후|우선|위치|위원|은퇴|하반|상반|여부|여성|남성|남자|여자|진행|진급|진단|최근|최종|최대|최소|추천|추가|추진|편성|함께|노력|반장|변경|변동|금년|금일|석식|설명|설문|손실|송부|심사|임시|장기|제도|천명|황색|하여|하고|하는|한다|합동|양식|신분|신임|조직|정보|정리|방법|도상|유의|주의|주말|주소|지역|차장|전문|전화|전달|전담|전임|평가|임무|명예|마감|구분|오른|여러|하나|육각|심정|정면|문장|이름|장에|고려|양어|양옆|손글|하늘의|모르|차관|방화|방수|성공|하시|공기|마치|금액|배포|한국|어원|신호|주세|소개|소집|인천|제목|조언|지령|선착|민방위|허릿|연구|하루|오는|도면|공채|공무|채용|유량|송수|도수|배수|이물|표시|정량|정성|기동|서비스|정확|주입|원피스|마름|장애|노약|방공|진압)/;
  /* 이름에 흔한 글자. 두 글자가 다 여기에 있어야 이름으로 보고, 아니면 물어본다 */
  var GIVEN = /^[늘울엽융협평팔샛솜든름람가강건겸경결광교구국권규균근금기길나남노다단달담대덕도동두라란람래려령례로록루류률리린림마만매명모묘무문미민바박반배백범별병보복봄봉부빈빛산삼상새샘서석선설섭성세소솔송수숙순슬승시식신심아안애양언엄여연열영예오옥온완용우욱운웅원월유윤율은을음의이익인일임자장재전정제조종주준중지진집찬창채천철청초춘충치칠태택평표필하학한해향헌혁현형혜호홍화환회효후훈훤휘흠흥희]{2}$/;
  var COMMON = /^(고가차|주주의|이수자|신청자|이용자|수강자|강의실|주소지|고객|공공)/;
  var JOSA = '(?:은|는|이|가|을|를|의|과|와|도|에게|께서|께|에|로|으로|님|씨|이며|이고|외|등)';
  var COLS = {
    '이름': /^(성명|이름|성함|교육생|교육생명|학생명|참석자|신청자|응답자|보호자|환자명|신고자|작성자|담당자|강사명)(\(.*\))?$/,
    '전화': /^(연락처|전화|전화번호|휴대폰|휴대전화|핸드폰|휴대폰번호|휴대전화번호|비상연락처)$/,
    '이메일': /^(이메일|메일|e-?mail|전자우편)$/i,
    '번호': /^(학번|군번|공무원번호|사번|교번|주민번호|주민등록번호|생년월일|식별번호|계좌번호|계좌)$/,
    '주소': /^(주소|자택주소|거주지|집주소)$/
  };
  var KINDS = ['이름', '전화', '이메일', '주민번호', '번호', '생년월일', '주소', '계좌', '카드', '차량번호', '직접'];

  function norm(kind, v) { return /전화|주민번호|계좌|카드/.test(kind) ? v.replace(/\D/g, '') : v.replace(/\s+/g, kind === '이름' ? '' : ' ').trim(); }

  /* 글 → 찾은 곳 [{s,e,kind,v,sure}] (겹치지 않게, 앞에서부터) */
  function find(text, opt) {
    opt = opt || {}; var out = [], m, re;
    function add(s, e, kind, sure) { if (e > s) out.push({ s: s, e: e, kind: kind, v: text.slice(s, e), sure: sure !== false }); }
    function each(r, fn) { r.lastIndex = 0; while ((m = r.exec(text))) { fn(m); if (m.index === r.lastIndex) r.lastIndex++; } }
    /* 앞뒤가 숫자이면 더 긴 번호의 일부이므로 잡지 않는다 */
    each(/(^|[^\d])(\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\s?[-–]?\s?[1-8](?:\d{6}|[*xX●]{6}))(?!\d)/g, function (m) { var s = m.index + m[1].length; add(s, s + m[2].length, '주민번호'); });
    each(/(^|[^\d-])(\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{4})(?![\d-])/g, function (m) { var s = m.index + m[1].length; add(s, s + m[2].length, '카드'); });
    each(/(^|[^\d-])(\+82[- .]?1[016789][- .]?\d{3,4}[- .]?\d{4}|01[016789][- .)]{0,2}\d{3,4}[- .]?\d{4}|\(?0(?:2|[3-6]\d|70|50\d?)\)?[- .]{0,2}\d{3,4}[- .]\d{4})(?![\d-])/g, function (m) { var s = m.index + m[1].length; add(s, s + m[2].length, '전화'); });
    each(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, function (m) { add(m.index, m.index + m[0].length, '이메일'); });
    each(/(^|[^\d-])(\d{2}-\d{2}-\d{6}-\d{2})(?![\d-])/g, function (m) { var s = m.index + m[1].length; add(s, s + m[2].length, '번호'); }); // 운전면허
    each(/(^|[^A-Za-z0-9])([MSROD]\d{8}|[MSROD]\d{3}[A-Z]\d{4})(?![A-Za-z0-9])/g, function (m) { var s = m.index + m[1].length; add(s, s + m[2].length, '번호'); }); // 여권
    each(/(계좌|은행|농협|신협|뱅크|수협|우체국|새마을금고|입금)([^\d\n]{0,14})(\d[\d-]{8,18}\d)/g, function (m) { var s = m.index + m[1].length + m[2].length; add(s, s + m[3].length, '계좌'); });
    each(/(^|[^\d-])(\d{2,6}-\d{2,6}-\d{2,7}(?:-\d{1,3})?)(?![\d-])/g, function (m) { var d = m[2].replace(/\D/g, ''), s = m.index + m[1].length; if (d.length >= 10 && d.length <= 14) add(s, s + m[2].length, '계좌', false); });
    each(/(^|[^\d가-힣])((?:서울|부산|대구|인천|광주|대전|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주)?\s?\d{2,3}[가-힣]\s?\d{4})(?!\d)(?!\s*(?:년|명|원|건|개|호|회))/g, function (m) { if (/[년월일명건개]/.test(m[2].replace(/^[가-힣]+/, '').match(/[가-힣]/)[0])) return; var s = m.index + m[1].length; add(s, s + m[2].length, '차량번호'); });
    each(/(생년월일|생일|출생)([^\d\n]{0,6})(\d{2,4}\s?[.\-\/년]\s?\d{1,2}\s?[.\-\/월]\s?\d{1,2}\s?[.일]?|\d{8}|\d{6})/g, function (m) { var s = m.index + m[1].length + m[2].length; add(s, s + m[3].length, '생년월일'); });
    each(/(\d{2,4}\s?[.년]\s?\d{1,2}\s?[.월]\s?\d{1,2}\s?[.일]?)(?=\s?생(?![가-힣]))/g, function (m) { add(m.index, m.index + m[1].length, '생년월일'); });
    /* 주소: 길 이름 + 건물 번호, 동 + 번지, 아파트 동 · 호 */
    var head = '(?:(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청북|충청남|전라북|전라남|경상북|경상남|충북|충남|전북|전남|경북|경남|제주)[가-힣]{0,7}[ \\t]?)?(?:[가-힣]{1,6}(?:시|군|구)[ \\t]?){0,2}(?:[가-힣0-9]{1,8}(?:읍|면)[ \\t]?)?';
    var tail = '(?:[, \\t]*\\(?[가-힣0-9A-Za-z]{1,12}(?:아파트|빌라|오피스텔|빌딩|타워|맨션)\\)?)?(?:[, \\t]*\\d{1,4}동)?(?:[, \\t]*(?:지하[ \\t]?)?\\d{1,2}층)?(?:[, \\t]*\\d{1,4}호)?';
    var after = '(?![\\d%])(?![ \\t]*(?:년|월|일|명|회|건|개|시|분|초|차|배|점|만|천|원|층|m|k|px|:|×|x|cm))';
    function addr(m) { var v = m[0].replace(/\s+$/, ''), region = /[가-힣](?:시|군|구|읍|면)\s?[가-힣]|^(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충[북남]|전[북남]|경[북남]|제주)/.test(v), detail = /번길|번지|\d동|\d호/.test(v);
      if (!region && /^(?:가|세|관|물|경|진|통|도|선|수|항|활주|바|따|새|서|별|대|아래|위|단위|실제|하나|그대|앞으|뒤)(?:로|길)|(?:으로|단위로|아래로|별로|대로)\s?\d/.test(v)) return; add(m.index, m.index + v.length, '주소', region || detail); }
    each(new RegExp(head + '[가-힣][가-힣0-9·]{0,10}(?:대로|로|길)(?:[ \\t]?\\d{1,4}(?:번길|길))?[ \\t]?\\d{1,4}(?:-\\d{1,4})?' + after + tail, 'g'), addr);
    each(new RegExp(head.replace('{0,2}(?:[가-힣0-9]', '{1,2}(?:[가-힣0-9]') + '[가-힣]{1,6}\\d?(?:동|리|가)[ \\t]?\\d{1,4}(?:-\\d{1,4})?(?:번지)?' + after + tail, 'g'), addr);
    each(/(^|[^\d])(\d{1,4}동\s?\d{1,4}호)(?![\d가-힣]*실)/g, function (m) { var s = m.index + m[1].length; add(s, s + m[2].length, '주소'); });
    /* 이름 1) 이름표 뒤  2) 직급 · 직위와 붙은 것  3) 표의 이름 칸 */
    var nm = '((?:' + SUR2 + ')[가-힣]{1,2}|[' + SUR1 + '][가-힣]{1,2}|[' + SUR1 + '] [가-힣] [가-힣])';
    /* 「이하늘 · 이동건」처럼 보통 말로 시작하는 이름도 있다: 이름표(성명:) 뒤면 가리고, 아니면 물어본다 */
    function name(s, v, sure) { if (new RegExp('^(?:' + RANKS + '|' + POSTS + ')$').test(v)) return; if (NOTNAME.test(v)) { if (v.length < 3 || (sure === true ? /[은는을를의로에]$/.test(v) : !likely(v) || /[시자가]$/.test(v))) return; sure = sure === true; } add(s, s + v.length, '이름', sure === undefined ? likely(v) : sure); }
    function likely(v) { var g = v.replace(/\s/g, '').replace(new RegExp('^(?:' + SUR2 + ')'), '김').slice(1); return g.length < 2 ? /^[가-힣]$/.test(g) : GIVEN.test(g) && !/[는을의에만]$/.test(g); }
    each(new RegExp('((?:성\\s?명|이\\s?름|성함|신고자|환자|보호자|민원인|작성자|보고자|담당자|교육생|강사|참석자|구조대상자|요구조자)\\s*[:：=]\\s*)' + nm + '(?![가-힣])', 'g'), function (m) { name(m.index + m[1].length, m[2], true); });
    each(new RegExp('((?:' + RANKS + '|' + POSTS + ')[ \\t]{1,2})((?:' + SUR2 + ')[가-힣]{1,2}|[' + SUR1 + '][가-힣]{2})(?=$|[^가-힣]|' + JOSA + '(?:[^가-힣]|$))', 'g'), function (m) { name(m.index + m[1].length, m[2]); });
    each(new RegExp('(^|[^가-힣])((?:' + SUR2 + ')[가-힣]{1,2}|[' + SUR1 + '][가-힣]{2})(?=[ \\t]?(?:' + RANKS + '|' + POSTS + '|님|씨)(?![가-힣]{3})|[ \\t]?[군양](?![가-힣]))', 'g'), function (m) { name(m.index + m[1].length, m[2]); });
    each(new RegExp('(^|[^가-힣])([' + SUR1 + '][가-힣])(?=\\s(?:' + RANKS + ')(?:[^가-힣]|$)|\\s?(?:님|씨)(?:[^가-힣]|$))', 'g'), function (m) { name(m.index + m[1].length, m[2]); });
    /* 표(탭 · 쉼표 · | )의 머리줄을 보고 칸을 통째로 */
    table(text).forEach(function (c) { add(c.s, c.e, c.kind); });
    /* 사용자가 직접 적은 말 */
    (opt.words || []).forEach(function (w) { w = String(w).trim(); if (!w) return; var i = -1; while ((i = text.indexOf(w, i + 1)) >= 0) add(i, i + w.length, '직접'); });
    /* 한 번 확실히 찾은 이름은 글 전체에서 */
    var names = {}; out.forEach(function (x) { if (x.kind === '이름' && x.sure && /^[가-힣\s]{2,7}$/.test(x.v)) names[norm('이름', x.v)] = 1; });
    (opt.names || []).forEach(function (n) { names[norm('이름', n)] = 1; });
    Object.keys(names).forEach(function (n) {
      var r = n.length >= 3 ? new RegExp(n.split('').join('\\s?'), 'g') : new RegExp('(?<![가-힣])' + n + '(?=$|[^가-힣]|' + JOSA + '(?:[^가-힣]|$))', 'g');
      each(r, function (m) { add(m.index, m.index + m[0].length, '이름'); });
    });
    /* 이름일 수도 있는 말 (가리지 않고 물어본다): 성씨 + 이름에 흔한 두 글자가 홀로 있는 세 글자 */
    function listed(m) { var e = m.index + m[0].length; return /[,、\/]\s?$/.test(text.slice(Math.max(0, m.index - 1), m.index + m[1].length)) || /^\s?[,、\/]\s?[가-힣]{2,4}(?![가-힣])/.test(text.slice(e, e + 8)); }
    if (opt.maybe !== false) each(new RegExp('(^|[^가-힣])([' + SUR1 + '][가-힣]{2})(?=$|[^가-힣]|(?:은|는|이|가|을|를|의|과|와|도|에게|께서)(?:[^가-힣]|$))', 'g'), function (m) { if ((!NOTNAME.test(m[2]) || listed(m)) && likely(m[2]) && !COMMON.test(m[2]) && (!/[가하다해용별식부한된됨함]$/.test(m[2]) || listed(m))) add(m.index + m[1].length, m.index + m[0].length, '이름', false); });
    /* 겹치면: 직접 적은 말 > 확실한 것 > 긴 것 */
    out.sort(function (a, b) { return (b.kind === '직접') - (a.kind === '직접') || b.sure - a.sure || (b.e - b.s) - (a.e - a.s) || a.s - b.s; });
    var kept = []; out.forEach(function (x) { if (!kept.some(function (y) { return x.s < y.e && y.s < x.e; })) kept.push(x); });
    return kept.sort(function (a, b) { return a.s - b.s; });
  }

  function cellOk(kind, v, sp) { var d = v.replace(/\D/g, '').length; return kind === '이름' ? (sp === '\t' ? v.length <= 30 : /^[가-힣\s]{2,5}$/.test(v)) && !/^(있음|없음|예|아니오|합계|평균|계|소계)$/.test(v) : kind === '이메일' ? v.indexOf('@') > 0 : kind === '주소' ? v.length >= 5 : d >= 3; }
  /* 엑셀에서 복사한 표: 머리줄의 칸 이름을 보고 그 아래 칸을 모두 잡는다 */
  function table(text) {
    var res = [], pos = 0, head = null, sep = null;
    text.split('\n').forEach(function (raw) {
      var line = raw.replace(/\r$/, ''), start = pos; pos += raw.length + 1;
      var sp = line.indexOf('\t') >= 0 ? '\t' : line.indexOf('|') >= 0 ? '|' : line.indexOf(',') >= 0 ? ',' : null;
      if (!sp) { head = null; return; }
      var cells = [], p = 0; line.split(sp).forEach(function (c) { var lead = c.length - c.replace(/^[\s"]+/, '').length, v = c.trim().replace(/^"|"$/g, '').trim(); cells.push({ v: v, s: start + p + lead, e: start + p + lead + v.length }); p += c.length + 1; });
      var kinds = cells.map(function (c) { var t = c.v.replace(/\s/g, ''); for (var k in COLS) if (COLS[k].test(t)) return k; return ''; });
      if (kinds.filter(Boolean).length && cells.length > 1 && !/\d{3}/.test(line)) { head = kinds; sep = sp; return; }
      if (!head || sp !== sep) return;
      cells.forEach(function (c, i) { if (head[i] && c.v && !/^[-:\s]+$/.test(c.v) && cellOk(head[i], c.v, sp)) res.push({ s: c.s, e: c.e, kind: head[i] }); });
    });
    return res;
  }

  /* 찾은 곳 가운데 off 에 없는 것을 자리표로. book: 이미 쓴 자리표(같은 값에는 같은 번호) */
  function mask(text, hits, off, book) {
    off = off || {}; book = book || { map: {}, n: {}, back: {} };
    var o = '', p = 0;
    hits.forEach(function (h) {
      var id = h.kind + '|' + norm(h.kind, h.v); if (off[id]) return;
      var t = book.map[id];
      if (!t) { var label = h.kind === '직접' ? '가림' : h.kind; do { book.n[label] = (book.n[label] || 0) + 1; t = '[' + label + book.n[label] + ']'; } while (text.indexOf(t) >= 0); book.map[id] = t; book.back[t] = h.v; }
      o += text.slice(p, h.s) + t; p = h.e;
    });
    return { text: o + text.slice(p), book: book };
  }
  /* 자리표 → 원래 말. AI 가 띄어쓰기를 바꿔 적은 [이름 1] 도 되돌린다 */
  function restore(text, book) {
    var used = {}, left = [];
    var t = text.replace(/\[\s?(이름|전화|이메일|주민번호|번호|생년월일|주소|계좌|카드|차량번호|가림)\s?(\d+)\s?\]/g, function (a, k, n) { var key = '[' + k + n + ']'; if (Object.prototype.hasOwnProperty.call(book.back, key)) { used[key] = 1; return book.back[key]; } left.push(key); return a; });
    return { text: t, used: Object.keys(used).length, left: left };
  }

  /* 가려도 넣으면 안 될 수 있는 자료를 알리는 말 */
  var WARN = [
    ['비공개 업무자료', /대외비|비공개|비밀|내부\s?검토|내부용|외부\s?유출|결재\s?(?:전|중)|공표\s?전|감사\s?(?:결과|자료)|징계|수사|인사\s?(?:발령안|기록)/g],
    ['건강에 관한 정보', /환자|진단명|진단서|병력|기저질환|복용|투약|혈압|맥박|의식\s?(?:상태|없)|우울|장애\s?등급|임신/g]
  ];
  function warn(text) { return WARN.map(function (w) { var a = text.match(w[1]) || [], u = []; a.forEach(function (x) { if (u.indexOf(x) < 0) u.push(x); }); return { name: w[0], words: u }; }).filter(function (w) { return w.words.length; }); }

  var api = { find: find, mask: mask, restore: restore, warn: warn, norm: norm, KINDS: KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MaskCore = api;
})(typeof window !== 'undefined' ? window : this);
