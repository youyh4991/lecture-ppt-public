/* P형 수신기 실습의 판정 (화면과 따로 둔 부분. tools/dev/receiver_test.js 가 시험함)
   상태를 받아 다음 상태를 돌려줄 뿐, 화면은 건드리지 않습니다.
   근거: 「수신기의 형식승인 및 제품검사의 기술기준」(소방청고시 제2024-8호) 제12조(화재등 · 지구등 · 주음향장치 · 지구음향장치, 수동으로 복귀시키기 전까지 화재표시 유지),
         같은 기준의 스위치 주의등, 대구소방안전본부 「6컷으로 보는 화재경보시 대처방법」(확인 → 화재면 신고 / 아니면 경종 정지 → 발신기 · 감지기 복구 → 수신기 복구 → 경종 스위치 원위치) */
(function (root) {
  'use strict';
  var FLOOR = { fire: 3, 'false': 5 }, ZONES = ['지하 1층', '1층', '2층', '3층', '4층', '5층', '계단', '승강로'];
  function init() { return { sc: '', at: 'room', seen: false, judged: false, lit: false, main: false, zone: false, pressed: false, called: false, done: false, log: [] }; }   // main · zone = true 면 정지 위치
  function lamps(s) { return { fire: s.lit, zone: s.lit ? FLOOR[s.sc] : 0, call: s.lit && s.sc === 'false', warn: s.main || s.zone, ac: true, mainRing: s.lit && !s.main, zoneRing: s.lit && !s.zone }; }
  function act(s0, a) {
    var s = Object.assign({}, s0, { log: s0.log.slice() }), z = ZONES[FLOOR[s.sc] - 1];
    function ok(m, l) { if (l) s.log.push(l); return { s: s, ok: true, msg: m }; } function no(m) { return { s: s0, ok: false, msg: m }; }
    if (a === 'start:fire' || a === 'start:false') { s = init(); s.sc = a.slice(6); s.lit = true; s.pressed = s.sc === 'false'; return ok('경종이 울립니다. 수신기에서 불이 켜진 곳을 먼저 봅니다.', '수신기로 화재 신호가 들어왔습니다'); }
    if (!s.sc) return no('평상시 화면입니다. 아래에서 상황을 고르면 시작합니다.');
    if (s.done) return no('이 상황은 끝났습니다. 아래에서 다른 상황을 고릅니다.');
    if (a === 'test') return no('시험 스위치입니다. 신호가 들어온 지금은 쓰지 않습니다.');
    if (a === 'go') { if (s.at === 'site') return no('이미 현장에 있습니다.'); s.at = 'site'; if (!s.seen) { s.seen = true; return ok('불꽃과 연기가 있는지, 감지기와 발신기는 어떤지 봅니다.', z + ' 현장을 확인했습니다'); } return ok(s.pressed ? '발신기의 버튼이 눌려 있습니다. 버튼을 눌러 원래대로 돌립니다.' : '발신기는 원래대로 돌아와 있습니다. 수신기로 돌아갑니다.'); }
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
    if (!s.seen) return 'go';
    if (s.sc === 'fire') return s.at === 'site' ? 'isfire' : 'go';
    if (!s.judged) return s.at === 'site' ? 'nofire' : 'go';
    if (s.lit) { if (s.pressed) { if (s.at === 'room') return !s.main ? 'main' : !s.zone ? 'zone' : 'go'; return 'button'; } return s.at === 'room' ? 'reset' : 'back'; }
    return s.at !== 'room' ? 'back' : s.main ? 'main' : 'zone';
  }
  var L = { init: init, act: act, lamps: lamps, next: next, ZONES: ZONES, FLOOR: FLOOR };
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Receiver = L;
})(this);
