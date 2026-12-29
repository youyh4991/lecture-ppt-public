/* P형 수신기 실습의 판정 (화면과 따로 둔 부분. tools/dev/receiver_test.js 가 시험함)
   상태를 받아 다음 상태를 돌려줄 뿐, 화면은 건드리지 않습니다.
   근거: 「수신기의 형식승인 및 제품검사의 기술기준」(소방청고시 제2024-8호) 제12조(화재등 · 지구등 · 주음향장치 · 지구음향장치, 수동으로 복귀시키기 전까지 화재표시 유지),
         같은 기준의 스위치 주의등, 대구소방안전본부 「6컷으로 보는 화재경보시 대처방법」(확인 → 화재면 신고 / 아니면 경종 정지 → 발신기 · 감지기 복구 → 수신기 복구 → 경종 스위치 원위치) */
(function (root) {
  'use strict';
  var FLOOR = { fire: 3, 'false': 5 }, ZONES = ['지하 1층', '1층', '2층', '3층', '4층', '5층', '계단', '승강로'];
  /* r = R형이면 true. 출동한 대원이 도착했을 때 누군가 지구경종을 정지해 둔 상태(pre)에서 시작함 */
  function init(r) { return { r: !!r, pre: false, sc: '', at: 'room', seen: false, judged: false, lit: false, main: false, zone: false, pressed: false, called: false, done: false, log: [] }; }   // main · zone = true 면 정지 위치
  function lamps(s) { return { fire: s.lit, zone: s.lit ? FLOOR[s.sc] : 0, call: s.lit && s.sc === 'false', warn: s.main || s.zone, ac: true, mainRing: s.lit && !s.main, zoneRing: s.lit && !s.zone }; }
  function act(s0, a) {
    var s = Object.assign({}, s0, { log: s0.log.slice() }), z = ZONES[FLOOR[s.sc] - 1];
    function ok(m, l) { if (l) s.log.push(l); return { s: s, ok: true, msg: m }; } function no(m) { return { s: s0, ok: false, msg: m }; }
    if (a === 'start:fire' || a === 'start:false') { s = init(s.r); s.sc = a.slice(6); s.lit = true; s.pressed = s.sc === 'false'; if (s.r) { s.zone = s.pre = true; return ok('화면에서 위치를 읽습니다. 지구경종이 정지되어 있습니다. 확인하기 전에는 화재로 보고 다시 울리게 합니다.', '화면에 ' + ZONES[FLOOR[s.sc] - 1] + ' 신호가 떠 있습니다'); } return ok('경종이 울립니다. 수신기에서 불이 켜진 곳을 먼저 봅니다.', '수신기로 화재 신호가 들어왔습니다'); }
    if (!s.sc) return no('평상시 화면입니다. 아래에서 상황을 고르면 시작합니다.');
    if (s.done) return no('이 상황은 끝났습니다. 아래에서 다른 상황을 고릅니다.');
    if (a === 'test') return no('시험 스위치입니다. 신호가 들어온 지금은 쓰지 않습니다.');
    if (a === 'go') { if (s.at === 'site') return no('이미 현장에 있습니다.'); if (s.pre) return no('지구경종이 정지되어 있습니다. 건물 안 사람이 듣도록 먼저 되돌립니다.'); s.at = 'site'; if (!s.seen) { s.seen = true; return ok('불꽃과 연기가 있는지, 감지기와 발신기는 어떤지 봅니다.', z + ' 현장을 확인했습니다'); } return ok(s.pressed ? '발신기의 버튼이 눌려 있습니다. 버튼을 눌러 원래대로 돌립니다.' : '발신기는 원래대로 돌아와 있습니다. 수신기로 돌아갑니다.'); }
    if (a === 'back') { s.at = 'room'; return ok(s.pressed ? '발신기가 아직 눌려 있습니다.' : '복구 스위치를 누릅니다.'); }
    if (a === 'isfire') {
      if (s.at !== 'site') return no('현장을 먼저 확인합니다.');
      if (s.sc !== 'fire') return no('불꽃과 연기가 없습니다. 발신기 버튼을 다시 봅니다.');
      s.judged = s.called = s.done = true; return ok('화재입니다. 경보는 울리는 그대로 두고, 119에 신고하고 건물 안에 알립니다.', '119에 신고하고 대피를 알렸습니다');
    }
    if (a === 'nofire') {
      if (s.at !== 'site') return no('현장을 먼저 확인합니다.');
      if (s.sc === 'fire') return no('쓰레기통에서 불꽃과 연기가 납니다. 화재입니다.');
      s.judged = true; s.at = 'room'; return ok('화재가 아닙니다. 주경종과 지구경종을 정지합니다.', '누군가 발신기를 누른 것을 확인했습니다');
    }
    if (a === 'button') {
      if (s.at !== 'site') return no('발신기는 현장에 있습니다.');
      if (!s.pressed) return no(s.sc === 'fire' ? '감지기가 이미 화재를 알렸습니다. 신고와 전파가 먼저입니다.' : '발신기는 원래대로 돌아와 있습니다.');
      s.pressed = false; s.judged = true; return ok('발신기가 원래대로 돌아왔습니다. 수신기로 가서 복구합니다.', '발신기를 원래대로 돌렸습니다');
    }
    if (a === 'main' || a === 'zone') {
      var name = a === 'main' ? '주경종' : '지구경종';
      if (s.at !== 'room') return no('스위치는 수신기에 있습니다.');
      if (!s[a] && !s.judged) return no('아직 누르지 않습니다. 경종을 임의로 정지하지 않고, 현장 확인부터 합니다.');
      if (a === 'zone' && s.pre) { s.zone = s.pre = false; return ok('지구경종이 다시 울립니다. 이제 현장으로 갑니다.', '정지되어 있던 지구경종을 되돌렸습니다'); }
      s[a] = !s[a];
      if (s[a]) s.log = s.log.filter(function (l) { return !/경종을 정지했습니다$/.test(l); });
      if (s[a]) return ok(name + '을 정지했습니다. 스위치주의등이 깜빡입니다.', (s.main && s.zone ? '주경종과 지구경종' : name) + '을 정지했습니다');
      if (!s.lit && !s.main && !s.zone) { s.done = true; return ok('평상시 상태로 돌아왔습니다. 정지한 채로 남은 스위치가 없는지 봅니다.', '경종 스위치를 원래 위치로 돌렸습니다'); }
      return ok(name + ' 스위치를 원래 위치로 돌렸습니다.');
    }
    if (a === 'reset') {
      if (s.at !== 'room') return no('복구 스위치는 수신기에 있습니다.');
      if (!s.seen) return no('아직 누르지 않습니다. 어디에서 온 신호인지 확인하기 전에 표시를 지우지 않습니다.');
      if (s.sc === 'fire') return no('화재입니다. 복구하지 않고 신고와 전파를 합니다.');
      if (s.pressed) return no('발신기가 눌려 있어 신호가 다시 들어옵니다. 발신기부터 원래대로 돌립니다.');
      if (!s.lit) return no('이미 복구했습니다. 경종 스위치를 원래 위치로 돌립니다.');
      s.lit = false; if (!s.main && !s.zone) { s.done = true; return ok('화재등과 지구등이 꺼지고 평상시 상태로 돌아왔습니다.', '수신기를 복구했습니다'); }
      return ok('화재등과 지구등이 꺼졌습니다. 정지한 경종 스위치를 원래 위치로 돌립니다.', '수신기를 복구했습니다');
    }
    return no('');
  }
  /* 지금 상태에서 알맞은 다음 동작 (힌트, 리모컨) */
  function next(s, order) {
    if (!s.sc) return 'start:' + order[0];
    if (s.done) { var i = order.indexOf(s.sc) + 1; return i && i < order.length ? 'start:' + order[i] : ''; }
    if (s.pre) return 'zone';
    if (!s.seen) return 'go';
    if (s.sc === 'fire') return s.at === 'site' ? 'isfire' : 'go';
    if (!s.judged) return s.at === 'site' ? 'nofire' : 'go';
    if (s.lit) { if (s.pressed) { if (s.at === 'room') return !s.main ? 'main' : !s.zone ? 'zone' : 'go'; return 'button'; } return s.at === 'room' ? 'reset' : 'back'; }
    return s.at !== 'room' ? 'back' : s.main ? 'main' : 'zone';
  }

  /* ---------- 수신기 점검: 동작시험 · 도통시험 · 예비전원시험 (네 회로만 씀) ----------
     숨은 결함은 할 때마다 바뀜. 스위치 하나라도 눌려 있으면 스위치주의등이 켜짐 */
  var CZ = ['지하 1층', '1층', '2층', '3층', '예비', '예비', '예비', '예비'], USE = 4, BAD = [{ cut: 3, batt: false }, { cut: 2, batt: true }, { cut: 4, batt: true }, { cut: 1, batt: false }], TN = { fire: '동작시험', line: '도통시험', batt: '예비전원시험', auto: '자동복구' };
  function cinit(n) { return { sc: '', at: 'room', n: n || 0, bad: BAD[(n || 0) % BAD.length], on: { fire: false, line: false, batt: false, auto: false }, sel: 0, lit: 0, got: { fire: [], line: [] }, stage: 0, found: 0, main: false, zone: false, pressed: false, judged: false, seen: false, done: false, log: [] }; }   // stage 0 동작 → 1 도통 → 2 예비전원
  function all(s, k) { return s.got[k].length === USE; }
  function clamps(s) { var o = s.on, cut = o.line && s.sel ? s.sel === s.bad.cut : o.batt ? s.bad.batt : false, any = o.line && s.sel || o.batt; return { fire: !!s.lit, zone: s.lit, call: false, ac: true, warn: o.fire || o.line || o.batt || o.auto, mainRing: !!s.lit, zoneRing: !!s.lit, ok: !!any && !cut, cut: !!any && cut, batt: o.batt }; }
  function cact(s0, a) {
    var s = Object.assign({}, s0, { on: Object.assign({}, s0.on), got: { fire: s0.got.fire.slice(), line: s0.got.line.slice() }, log: s0.log.slice() }), o = s.on, m, i;
    function ok(t, l) { if (l) s.log.push(l); return { s: s, ok: true, msg: t }; } function no(t) { return { s: s0, ok: false, msg: t }; }
    if (a === 'start:check') { s = cinit(s.sc ? s.n + 1 : s.n); s.sc = 'check'; return ok('건물에 점검을 알린 뒤 시작합니다. 자동복구와 동작시험 스위치를 누릅니다.', '점검을 알렸습니다'); }
    if (!s.sc) return no('시작을 누르면 점검을 시작합니다.'); if (s.done) return no('점검이 끝났습니다. 다시 하면 결함이 바뀝니다.');
    if (a === 'main' || a === 'zone') return no('이 실습에서는 경종이 울리는지도 봅니다. 정지하지 않고 시험합니다.');
    if (a === 'reset') { if (!s.lit) return no('복구할 표시가 없습니다.'); s.lit = 0; s.sel = 0; return ok('표시를 지웠습니다. 다음 회로를 고릅니다.'); }
    if (a === 'auto') { if (s.stage) return no('자동복구는 동작시험에서 씁니다.'); o.auto = !o.auto; return ok(o.auto ? (o.fire ? '자동복구가 켜졌습니다. 회로를 1번부터 고릅니다.' : '자동복구가 켜졌습니다. 회로를 바꿀 때마다 앞의 표시가 지워집니다. 동작시험 스위치를 누릅니다.') : cend(s, '자동복구를 원래대로 돌렸습니다.')); }
    if (a === 'fire' || a === 'line' || a === 'batt') {
      i = { fire: 0, line: 1, batt: 2 }[a];
      if (!o[a]) {
        if (o.fire || o.line || o.batt || i === 1 && o.auto || i === 2 && o.auto) return no('앞의 시험 스위치를 먼저 원래대로 돌립니다.');
        if (i > s.stage) return no(s.stage ? '도통시험을 먼저 마칩니다.' : '동작시험을 먼저 합니다.'); if (i < s.stage) return no(TN[a] + '은 마쳤습니다.');
        o[a] = true; s.sel = 0; return ok(a === 'fire' ? (o.auto ? '회로 단추를 1번부터 차례로 누릅니다. 화재등, 지구등, 경종을 확인합니다.' : '자동복구가 꺼져 있습니다. 회로마다 복구 스위치를 눌러야 합니다.') : a === 'line' ? '회로 단추를 1번부터 차례로 누릅니다. 정상등과 이상등 가운데 무엇이 켜지는지 봅니다.' : '정상등과 이상등을 보고 아래에서 판정합니다.', '');
      }
      if (a !== 'batt' && !all(s, a)) return no('아직 보지 않은 회로가 있습니다. 네 회로를 모두 봅니다.');
      if (a === 'line' && !s.found) return no('어느 회로가 단선인지 먼저 판정합니다.'); if (a === 'batt' && !s.judged) return no('예비전원이 정상인지 먼저 판정합니다.');
      o[a] = false; s.sel = s.lit = 0; return ok(cend(s, TN[a] + ' 스위치를 원래대로 돌렸습니다.'));
    }
    if (m = /^z(\d)$/.exec(a)) {
      i = +m[1]; if (i > USE) return no('예비 회로입니다. 1번부터 4번까지 봅니다.'); if (!o.fire && !o.line) return no(s.stage === 2 ? '예비전원시험은 회로를 고르지 않습니다.' : '시험 스위치를 먼저 누릅니다.');
      if (o.fire) { if (s.lit && !o.auto) return no('앞 회로의 표시가 남아 있습니다. 복구 스위치를 누르거나 자동복구를 켭니다.'); s.sel = s.lit = i; if (s.got.fire.indexOf(i) < 0) s.got.fire.push(i); return ok(all(s, 'fire') ? '네 회로가 모두 작동합니다. 동작시험과 자동복구 스위치를 원래대로 돌립니다.' : i + '번 회로: 화재등과 ' + CZ[i - 1] + ' 지구등이 켜지고 경종이 울립니다.', all(s, 'fire') && !all(s0, 'fire') ? '동작시험: 네 회로 모두 작동했습니다' : ''); }
      s.sel = i; if (s.got.line.indexOf(i) < 0) s.got.line.push(i); return ok(i + '번 회로: ' + (i === s.bad.cut ? '이상등이 켜졌습니다.' : '정상등이 켜졌습니다.') + (all(s, 'line') && !s.found ? ' 어느 회로가 단선인지 아래에서 고릅니다.' : ''));
    }
    if (m = /^cut:(\d)$/.exec(a)) { if (!o.line || !all(s, 'line')) return no('네 회로를 모두 본 뒤에 판정합니다.'); if (+m[1] !== s.bad.cut) return no(m[1] + '번 회로는 정상등이 켜졌습니다. 회로 단추를 다시 눌러 봅니다.'); s.found = +m[1]; return ok('맞습니다. ' + s.found + '번 회로가 단선입니다. 선과 종단저항을 살펴 고칩니다. 도통시험 스위치를 원래대로 돌립니다.', '도통시험: ' + s.found + '번(' + CZ[s.found - 1] + ') 회로 단선'); }
    if (m = /^batt:(ok|bad)$/.exec(a)) { if (!o.batt) return no('예비전원시험 스위치를 먼저 누릅니다.'); if ((m[1] === 'bad') !== s.bad.batt) return no(s.bad.batt ? '이상등이 켜져 있습니다. 다시 봅니다.' : '정상등이 켜져 있습니다. 다시 봅니다.'); s.judged = true; return ok((s.bad.batt ? '맞습니다. 예비전원이 불량입니다. 축전지와 연결 상태를 확인합니다.' : '맞습니다. 예비전원이 정상입니다.') + ' 스위치를 원래대로 돌립니다.', '예비전원시험: ' + (s.bad.batt ? '불량' : '정상')); }
    return no('이 실습에서는 쓰지 않는 단추입니다.');
  }
  function cend(s, t) {
    var o = s.on; if (o.fire || o.line || o.batt || o.auto) return t;
    if (!s.stage && all(s, 'fire')) { s.stage = 1; return t + ' 다음은 도통시험입니다. 도통시험 스위치를 누릅니다.'; }
    if (s.stage === 1 && s.found) { s.stage = 2; return t + ' 다음은 예비전원시험입니다. 예비전원시험 스위치를 누릅니다.'; }
    if (s.stage === 2 && s.judged) { s.done = true; s.log.push('스위치를 모두 원래대로 돌렸습니다'); return '점검을 마쳤습니다. 스위치주의등이 꺼졌습니다. 찾은 결함은 적어 두고 바로 고칩니다.'; }
    return t;
  }
  function cnext(s) {
    var o = s.on, k = s.stage ? 'line' : 'fire', i; if (!s.sc) return 'start:check'; if (s.done) return '';
    if (s.stage === 2) return !o.batt ? 'batt' : !s.judged ? (s.bad.batt ? 'batt:bad' : 'batt:ok') : 'batt';
    if (!s.stage && !all(s, 'fire') && !o.auto) return 'auto'; if (all(s, k)) return k === 'line' && !s.found ? (o.line ? 'cut:' + s.bad.cut : 'line') : o[k] ? k : 'auto'; if (!o[k]) return k;
    for (i = 1; i <= USE; i++) if (s.got[k].indexOf(i) < 0) return 'z' + i;
  }
  function cbuttons(s) { if (s.on.line && all(s, 'line') && !s.found) return [1, 2, 3, 4].map(function (i) { return ['cut:' + i, i + '번 ' + CZ[i - 1] + ' 단선', 0]; }); if (s.on.batt && !s.judged) return [['batt:ok', '예비전원 정상', 0], ['batt:bad', '예비전원 불량', 0]]; return []; }
  var check = { init: cinit, act: cact, lamps: clamps, next: cnext, buttons: cbuttons, ZONES: CZ, FLOOR: { check: 1 } };
  var L = { check: check, init: init, act: act, lamps: lamps, next: next, ZONES: ZONES, FLOOR: FLOOR };
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Receiver = L;
})(this);
