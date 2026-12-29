/* 글 점검의 판단 부분: 어색한 말투 찾기(tone) 와 고친 글 대조(compare).
   쓰는 곳: 편집 화면 [교안 도구], 문서 점검(F8), 개인정보 가리기 4번 칸. 시험은 node tools/dev/say_check_test.js
   보는 관점은 119 소방 AI 스튜디오 「AI 문체 개선」(문서 MIT) 을 참고했고 규칙과 코드는 새로 썼다. 인터넷을 쓰지 않는다. */
(function (root) {
  'use strict';
  /* 한 번만 나와도 알리는 것: [이름, 찾을 말, 알림, 바꿀 말(함수나 글, 없으면 직접 고침)] */
  var ONCE = [
    ['겹친 피동', /(되어|보여|쓰여|나뉘어|잊혀|불려|읽혀|닫혀|열려)(집니다|진다|졌다|졌습니다|지는|지고|지며|져(?!\s?있))/g, '피동을 두 번 겹쳐 썼습니다 (되어집니다 → 됩니다)', function (m) {
      var st = { '되어': '되', '보여': '보이', '쓰여': '쓰이', '나뉘어': '나뉘', '잊혀': '잊히', '불려': '불리', '읽혀': '읽히', '닫혀': '닫히', '열려': '열리' }[m[1]], c = st.slice(-1).charCodeAt(0), stem = st.slice(0, -1);
      var nieun = function (j) { return stem + String.fromCharCode(c + j); };
      return { '집니다': nieun(17) + '니다', '진다': nieun(4) + '다', '졌다': past(st) + '다', '졌습니다': past(st) + '습니다', '지는': st + '는', '지고': st + '고', '지며': st + '며', '져': past(st, true) }[m[2]];
    }],
    ['번역투', /(함|대응|교육|훈련|분석|조사|처치|관리|업무|과정|활동|활용|수행|측면|예방|진압|구조|이송|판단)에\s?있어서?(?=[\s,])/g, '「~에 있어서」는 「~에서」 · 「~할 때」로 씁니다', function (m) { return m[1] === '함' ? null : m[1] + '에서'; }],
    ['번역투', /(역할|의미|특징|중요성|가치|영향력|장점|단점|목적|기능)[을를]\s?가지고\s?있/g, '「~을 가지고 있다」는 「~이 있다」 · 「~하다」로 줄입니다', function (m) { return m[1] + (jong(m[1]) ? '이' : '가') + ' 있'; }],
    ['부풀린 말', /시사하는\s?바가?\s?(크|큽니다|큰|많)|단순한\s?[가-힣]{1,8}[을를]\s?넘어|새로운\s?지평|패러다임(의)?\s?전환|게임\s?체인저|아무리\s?강조해도\s?지나치지/g, '뜻이 흐려집니다. 무엇이 어떻게 좋은지 사실로 적거나 뺍니다'],
    ['부풀린 말', /(혁신적|획기적|독보적|압도적)(인|으로)/g, '평가하는 말입니다. 근거가 되는 사실이나 숫자가 옆에 있는지 봅니다'],
    ['군말', /(^|[.?!]\s+)결론적으로(는)?[,\s]/g, '「결론적으로」는 빼도 뜻이 같습니다'],
    ['뜻풀이', /(이는|이것은|이\s문장은|즉,?)\s[^.?!\n]{4,80}(다는|라는|자는)\s?(뜻|의미)입니다/g, '앞 문장을 다시 설명합니다. 두 문장을 하나로 합칩니다'],
    ['사람처럼 쓴 말', /(데이터|통계|수치|숫자|기록|결과|그래프|표|사례)[가이는은]\s[^.?!\n]{0,24}(말해\s?줍|말해\s?준|이야기해\s?줍|증명해\s?줍|웅변)/g, '자료가 말한다고 쓰지 않고 「~에 나타납니다」로 씁니다']
  ];
  /* 되풀이될 때만 알리는 것: [이름, 찾을 말, 몇 번부터(글 3,000자마다, 많아도 여섯 배까지), 알림] */
  var MANY = [
    ['A가 아니라 B', /[가-힣]*(?:[^만\s]이|가|게)\s아니라(?=[\s,])/g, 2, '「A가 아니라 B」 꼴이 되풀이됩니다. 꼭 필요한 하나만 남기고 B 만 바로 적습니다'],
    ['긴 줄표', /[가-힣)]\s?—\s?(?=[^\n—]{2,60}(?:다|요|까)[.?!\s])/g, 2, '긴 줄표(—)가 되풀이됩니다. 마침표나 쉼표로 끊습니다'],
    ['~를 통해', /[가-힣]+[을를]\s통해(?:서)?(?=[\s,])/g, 3, '「~를 통해」가 되풀이됩니다. 「~로」 · 「~해서」로 바꿉니다'],
    ['~에 대해', /[가-힣]+에\s대(?:해|하여|한)(?=[\s,])/g, 4, '「~에 대해」가 되풀이됩니다. 「~를」로 바꿀 수 있는지 봅니다'],
    ['~인 셈입니다', /[가-힣]*(?:인|한|는|은)\s셈입니다/g, 2, '「~인 셈입니다」가 되풀이됩니다'],
    ['~하는 것입니다', /[가-힣]*는\s것입니다/g, 3, '「~하는 것입니다」가 되풀이됩니다. 「~합니다」로 끝냅니다']
  ];
  var CONJ = /(?:^|[.?!]\s+|\n\s*)(또한|그리고|따라서|하지만|그러나|그래서|즉|먼저|특히)(?=[\s,])/g;

  function jong(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 ? c % 28 : 0; }
  function past(st, yo) { var h = { '되': '됐', '보이': '보였', '쓰이': '쓰였', '나뉘': '나뉘었', '잊히': '잊혔', '불리': '불렸', '읽히': '읽혔', '닫히': '닫혔', '열리': '열렸' }[st]; if (!yo) return h; return { '되': '돼', '보이': '보여', '쓰이': '쓰여', '나뉘': '나뉘어', '잊히': '잊혀', '불리': '불려', '읽히': '읽혀', '닫히': '닫혀', '열리': '열려' }[st]; }
  function every(re, t, fn) { var m; re.lastIndex = 0; while ((m = re.exec(t))) { fn(m); if (m[0] === '') re.lastIndex++; } }

  /* 어색한 말투 찾기. chunks = 글 하나 또는 [{id, text}] → [{id, a, z, find, kind, msg, rep}] (따온 말 “ ” 「 」 안은 보지 않는다) */
  function tone(chunks) {
    if (typeof chunks === 'string') chunks = [{ id: 0, text: chunks }];
    var out = [], total = 0;
    chunks = chunks.map(function (c) { var t = String(c.text || ''); total += t.replace(/\s/g, '').length; return { id: c.id, raw: t, text: t.replace(/“[^”\n]*”|"[^"\n]*"|「[^」\n]*」|『[^』\n]*』/g, function (q) { return q.replace(/[^\n]/g, '\u0001'); }) }; });
    chunks.forEach(function (c) {
      ONCE.forEach(function (r) { every(r[1], c.text, function (m) {
        var lead = r[0] === '군말' ? m[1].length : 0, find = m[0].slice(lead).replace(/[,\s]+$/, ''), rep = r[3] ? r[3](m) : null;
        out.push({ id: c.id, a: m.index + lead, z: m.index + lead + find.length, find: find, kind: r[0], msg: r[2], rep: rep || null });
      }); });
      var by = {}; every(CONJ, c.text, function (m) { (by[m[1]] = by[m[1]] || []).push(m.index + m[0].length - m[1].length); });
      Object.keys(by).forEach(function (w) { if (by[w].length >= 3) by[w].forEach(function (a) { out.push({ id: c.id, a: a, z: a + w.length, find: w, kind: '같은 접속사', msg: '「' + w + '」로 시작하는 문장이 ' + by[w].length + '번 나옵니다. 문장을 잇거나 뺍니다', rep: null }); }); });
    });
    MANY.forEach(function (r) {
      var hit = []; chunks.forEach(function (c) { every(r[1], c.text, function (m) { hit.push({ id: c.id, a: m.index, z: m.index + m[0].length, find: m[0].trim(), kind: r[0], msg: '', rep: null }); }); });
      if (hit.length < Math.min(r[2] * 6, Math.max(r[2], Math.ceil(total / 3000 * r[2])))) return;
      hit.forEach(function (h) { h.msg = r[3] + ' (모두 ' + hit.length + '번)'; out.push(h); });
    });
    var order = {}; chunks.forEach(function (c, i) { order[c.id] = i; });
    out.sort(function (x, y) { return order[x.id] - order[y.id] || x.a - y.a; });
    return out;
  }

  /* 소방 표준 용어: 「소방분야 전문용어 표준화 고시」(소방청고시 제2026-31호, 2026. 9. 22.) 별표에서 옮김. [기존 용어, 찾을 말, 표준 용어(글로 바꿀 수 없으면 null), 보여 줄 표준 용어]
     부서(→ 배치)와 구조대(救助袋 → 대피용 자루)는 조직 이름과 글자가 같아 기계가 가릴 수 없어 뺐다. 고시 제3조제2항에 따라 기존 용어를 함께 쓸 수 있으므로 틀린 말로 다루지 않는다. */
  var TERMS = [
    ['요구조자', /요구조자/g, '구조 대상자'], ['농연', /농연/g, '짙은 연기'], ['스크레이퍼', /스크레이퍼/g, '긁개'], ['해정기', /해정기/g, '문 개방기'],
    ['수보', /(?:119\s?)?수보(?=\s|[를가는와의로,.)·]|요원|대원|한|하|된|$)/g, '신고 접수'], ['소방호스클램프', /소방\s?호스\s?클램프/g, '소방 호스 집게'], ['선탑자', /선탑자/g, '운행 책임자'],
    ['봄베', /봄베/g, '공기통'], ['잔화', /잔화(?=\s|[를가는와의로,.)·]|정리|제거|처리|확인|$)/g, '잔불'], ['OB백', /OB\s?백/g, '분만 가방'], ['귀소', /귀소(?!\s?본능)/g, '복귀'],
    ['동보', /동보(?![고호훈])/g, '동시 알림'], ['기관원', /기관원/g, '운전 요원'], ['차고 셔터', /차고\s?셔터/g, '차고 문'], ['제독', /제독(?!차|장비|기|약|함|소[^\s])/g, '오염 제거'], ['술기', /술기(?!운)/g, null, '방법, ~법, 처치']
  ];
  /* 바꾼 말의 받침에 맞춰 뒤에 붙은 조사를 고친다: 농연이 → 짙은 연기가 */
  var JOSA = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와'], ['으로', '로'], ['이나', '나'], ['이라', '라']];
  function josa(old, rep, rest) {
    var a = jong(old), b = jong(rep), m;
    for (var i = JOSA.length - 1; i >= 0; i--) {
      var ro = i === 4, x = a && !(ro && a === 8) ? 0 : 1, y = b && !(ro && b === 8) ? 0 : 1, w = JOSA[i][x];
      if ((m = new RegExp('^' + w + (i === 6 ? '' : '(?![가-힣])')).exec(rest))) return [w, JOSA[i][y]];
    }
    return ['', ''];
  }
  /* 표준 용어가 따로 있는 말 찾기 → [{id, a, z, find, old, to, kind, msg, rep}] */
  function terms(chunks) {
    if (typeof chunks === 'string') chunks = [{ id: 0, text: chunks }];
    var out = [];
    chunks.forEach(function (c) {
      var t = String(c.text || ''), v = t.replace(/「[^」\n]*」|『[^』\n]*』|“[^”\n]*”/g, function (q) { return q.replace(/[^\n]/g, '\u0001'); }), one = [];
      TERMS.forEach(function (r) { every(r[1], v, function (m) {
        var a = m.index, z = a + m[0].length; if (/[가-힣]/.test(v[a - 1] || '')) return; // 활동보고서 · 정보기관원 · 환자수보다 처럼 다른 낱말의 토막
        var near = v.slice(Math.max(0, a - 14), z + 22); if (near.replace(/\s/g, '').indexOf((r[2] || '\u0002').replace(/\s/g, '')) >= 0) return; // 두 말을 나란히 적은 곳
        var rep = r[2]; if (r[0] === '봄베' && /(산소|가스|수소|질소)\s?$/.test(v.slice(0, a))) rep = null;
        var j = rep ? josa(m[0], rep, v.slice(z)) : ['', ''];
        one.push({ id: c.id, a: a, z: z + j[0].length, find: m[0] + j[0], old: r[0], to: r[3] || r[2], kind: '표준 용어', msg: '소방 표준 용어는 「' + (r[3] || r[2]) + '」입니다 (소방청고시 제2026-31호). 자리 잡을 때까지 기존 용어를 함께 쓸 수 있습니다', rep: rep ? rep + j[1] : null });
      }); });
      one.sort(function (x, y) { return x.a - y.a; }); out = out.concat(one);
    });
    return out;
  }

  /* 고친 글 대조: 바뀌면 안 되는 사실만 뽑아 두 글을 견준다 */
  var UNIT = '명|인|건|개소|개|곳|대|회|번|차|층|동|호|분|초|시간|시|일|주|개월|월|년|세|살|쪽|장|점|배|팀|조|급|도|℃|°C|%|퍼센트|원|만|억|㎡|m²|㎥|mm|cm|km|m|kg|g|mg|mL|L|ℓ|MPa|kPa|V|kW|리터|미터|킬로미터|센티미터|주간|학년|기|과목|차시|교시|단계|항목|가지';
  function num(s) { return String(+s.replace(/,/g, '')); }
  function facts(text) {
    var t = String(text || ''), list = [], left;
    function add(kind, key, show, at) { list.push({ kind: kind, key: kind + '|' + key, show: show.trim(), at: at }); }
    function take(re, fn) { left = left.replace(re, function () { var a = Array.prototype.slice.call(arguments), at = a[a.length - 2]; if (typeof at !== 'number') at = a[a.length - 3]; return fn(a, at) === false ? a[0] : a[0].replace(/[^\n]/g, '\u0001'); }); }
    left = t;
    take(/제\s?(\d+)\s?조(?:의\s?(\d+))?(?:\s?제?\s?(\d+)\s?항)?(?:\s?제?\s?(\d+)\s?호)?/g, function (m, at) { add('조문', [m[1], m[2] || '', m[3] || '', m[4] || ''].join('-'), m[0], at); });
    take(/([’'‘]?)(\d{4}|\d{2})\s?[.\-\/년]\s?(\d{1,2})\s?[.\-\/월]\s?(\d{1,2})(?:\s?[.일])?(?!\d)/g, function (m, at) { var y = +m[2], mo = +m[3], d = +m[4]; if (mo < 1 || mo > 12 || d < 1 || d > 31 || (m[2].length === 2 && !m[1])) return false; if (y < 100) y += 2000; add('날짜', y + '-' + mo + '-' + d, m[0], at); });
    take(/(\d{1,2})\s?월\s?(\d{1,2})\s?일/g, function (m, at) { add('날짜', +m[1] + '-' + +m[2], m[0], at); });
    take(/(오전|오후)?\s?(\d{1,2})\s?(?:시(?!간)(?:\s?(\d{1,2})\s?분|\s?(반))?|:(\d{2})(?!\d))/g, function (m, at) { var h = +m[2]; if (h > 24) return false; if (m[1] === '오후' && h < 12) h += 12; add('시각', h + ':' + (+(m[3] || m[5] || (m[4] ? 30 : 0))), m[0], at); });
    take(new RegExp('(\\d[\\d,]*(?:\\.\\d+)?)\\s?(만|억|천)?\\s?(' + UNIT + ')?(?![A-Za-z])', 'g'), function (m, at) {
      var n = +m[1].replace(/,/g, ''), k = { '만': 1e4, '억': 1e8, '천': 1e3 }[m[2]]; if (k) n *= k; else if (m[3] === '만') { n *= 1e4; m[3] = ''; } else if (m[3] === '억') { n *= 1e8; m[3] = ''; }
      add('숫자', String(+n.toFixed(6)) + unit(m[3]), m[0], at);
    });
    take(/(?:「([^」\n]{2,60})」|『([^』\n]{2,60})』)/g, function (m, at) { add('문서 이름', (m[1] || m[2]).replace(/\s/g, ''), m[0], at); });
    take(/([가-힣]{1,12}(?:소방서|소방본부|소방학교|안전센터|구조대|구급대|항공대|소방청|안전원|병원|대학교|연구원|위원회|경찰서|시청|구청))(?![가-힣]{2})/g, function (m, at) { add('기관', m[1], m[1], at); });
    take(/[A-Za-z][A-Za-z0-9\-]{1,}/g, function (m, at) { add('영문', m[0].toLowerCase(), m[0], at); });
    return list;
  }
  function unit(u) { return !u ? '' : { '퍼센트': '%', '리터': 'L', 'ℓ': 'L', '미터': 'm', '킬로미터': 'km', '센티미터': 'cm', '°C': '℃', 'm²': '㎡', '개소': '곳', '인': '명' }[u] || u; }
  /* 글의 세기: 꼭 해야 함 · 해도 됨 · 하면 안 됨 · 그럴 것 같음 · 아님 */
  var FORCE = [
    ['꼭 해야 한다는 말', /(?:해|하여|되어|돼|여|아|어|워|려|켜|춰|눠|와|봐)야\s?(?:합니다|한다|함|하며|하고|할|하는|만|됩니다|된다)|의무(?:이|입|적|가)|반드시|필수/g],
    ['해도 된다는 말', /(?:할|될|을|를|볼|쓸|낼|줄|갈|받을)\s?수\s?있/g],
    ['하면 안 된다는 말', /(?:하|되|으|아|어)면\s?안\s?[되됩된]|아니\s?된다|안\s?됩니다|금지|삼가|하지\s?(?:마|말|않아야)/g],
    ['그럴 것 같다는 말', /것으로\s?(?:보|추정|예상|판단)|(?:으로|로)\s?보입니다|추정|가능성|예상/g],
    ['아니라는 말', /않|못[하한합했]|없[습다음는어었으]|아닙니다|아니[다며고]|아님|미실시|미확보/g]
  ];
  function compare(before, after) {
    var A = facts(before), B = facts(after), cnt = {}, gone = [], born = [];
    B.forEach(function (x) { (cnt[x.key] = cnt[x.key] || []).push(x); });
    A.forEach(function (x) { var l = cnt[x.key]; if (l && l.length) l.shift(); else gone.push(x); });
    Object.keys(cnt).forEach(function (k) { born = born.concat(cnt[k]); });
    /* 같은 사실이 저쪽 글에 한 번이라도 있으면 (되풀이를 줄이거나 늘린 것) 알리지 않는다 */
    var ka = {}, kb = {}; A.forEach(function (x) { ka[x.key] = 1; }); B.forEach(function (x) { kb[x.key] = 1; });
    gone = uniq(gone.filter(function (x) { return !kb[x.key]; })); born = uniq(born.filter(function (x) { return !ka[x.key]; }).sort(function (x, y) { return x.at - y.at; }));
    var force = FORCE.map(function (f) { var a = (before.match(f[1]) || []).length, b = (after.match(f[1]) || []).length; return { name: f[0], a: a, b: b }; }).filter(function (f) { return f.a !== f.b; });
    return { gone: gone.map(ctx(before)), born: born.map(ctx(after)), force: force, changed: ratio(before, after) };
  }
  function uniq(l) { var s = {}; return l.filter(function (x) { return s[x.key] ? false : (s[x.key] = 1); }); }
  function ctx(t) { return function (x) { var a = Math.max(0, x.at - 16), z = Math.min(t.length, x.at + x.show.length + 18); return { kind: x.kind, show: x.show, at: x.at, pre: (a ? '…' : '') + t.slice(a, x.at).replace(/\s+/g, ' '), post: t.slice(x.at + x.show.length, z).replace(/\s+/g, ' ') + (z < t.length ? '…' : '') }; }; }
  /* 글자 그대로 남은 문장이 얼마나 되는지 (0 = 그대로, 1 = 모두 바뀜) */
  function ratio(a, b) {
    var cut = function (t) { return t.split(/(?<=[.?!])\s+|\n+/).map(function (s) { return s.replace(/\s+/g, ''); }).filter(function (s) { return s.length > 3; }); };
    var x = cut(a), y = {}; cut(b).forEach(function (s) { y[s] = 1; }); if (!x.length) return 0;
    return x.filter(function (s) { return !y[s]; }).length / x.length;
  }
  var api = { tone: tone, terms: terms, compare: compare, facts: facts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SayCheck = api;
})(typeof window !== 'undefined' ? window : this);
