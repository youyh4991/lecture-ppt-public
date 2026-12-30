/* 공개하지 않는 대시보드 (dash/boards.js 다음에 불러온다. index.html · dashboard.html)
   목록과 숫자는 비공개 작업 저장소의 dashboards/ 폴더에만 있고 공개 사이트에는 이 파일(읽어 오는 방법)만 올라간다.
   · 내 PC: 같은 폴더에서 바로 읽는다
   · 공개 사이트(설치한 앱): 이 기기에 연결해 둔 GitHub 토큰으로 비공개 저장소에서 읽는다. 토큰이 없으면 아무 데도 묻지 않고 탭도 생기지 않는다
   읽은 것은 이 화면이 열려 있는 동안만 쓰고 기기에 저장하지 않는다. 시험: node tools/dev/private_boards_test.js */
window.RyuPrivate = (function () {
  'use strict';
  const REPO = 'lecture-ppt-maker', LIST = 'dashboards/boards.js', site = /^([^.]+)\.github\.io$/i.exec(location.hostname);
  let gh = null; try { gh = JSON.parse(localStorage.getItem('gyoan:gh') || 'null'); } catch (e) { }   // 교안 목록의 [GitHub 연결] 이 적어 둔 것 (app/common.js 의 GH)
  const token = (gh && gh.token) || '', on = !site || !!token, enc = p => p.split('/').map(encodeURIComponent).join('/');
  const RyuPrivate = { remote: !!site, on, error: '' };
  RyuPrivate.text = async path => {
    let r;
    try {
      r = site ? await fetch(`https://api.github.com/repos/${site[1]}/${REPO}/contents/${enc(path)}?ref=main`, { cache: 'no-store', headers: { Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + token } })
        : await fetch(enc(path), { cache: 'no-store' });
    } catch (e) { throw new Error('인터넷 연결을 확인해 주세요'); }
    if (r.ok) return r.text();
    const err = new Error(r.status === 401 ? 'GitHub 토큰이 만료되었거나 올바르지 않습니다. 관리자 모드의 [GitHub 연결] 에서 새 토큰을 넣어 주세요' : r.status === 404 || r.status === 403 ? '이 토큰으로는 비공개 저장소를 읽을 수 없습니다' : 'GitHub ' + r.status);
    err.status = r.status; throw err;
  };
  /* 화면 한 장을 딸린 파일까지 읽어 한 덩어리 글로: 비공개 폴더의 스크립트는 안에 넣고, app/ 의 꾸밈 파일은 이 사이트의 것을 쓴다 */
  RyuPrivate.page = async file => {
    let html = await RyuPrivate.text(file);
    const at = u => decodeURIComponent(new URL(u, 'http://x/' + enc(file)).pathname.slice(1));
    html = html.replace(/(<link\b[^>]*\bhref=")(?![a-z]+:|\/\/)([^"]+)"/g, (m, a, u) => a + new URL(enc(at(u)), location.href).href + '"');
    const parts = html.split(/<script src="(?![a-z]+:|\/\/)([^"]+)"><\/script>/);
    for (let i = 1; i < parts.length; i += 2) parts[i] = '<script>\n' + (await RyuPrivate.text(at(parts[i]))).replace(/<\/script/gi, '<\\/script') + '\n</script>';
    return parts.join('');
  };
  /* 목록을 더하고, 새로 생긴 줄을 돌려준다 */
  RyuPrivate.ready = !on ? Promise.resolve([]) : RyuPrivate.text(LIST).then(t => {
    const have = window.RYU_BOARDS = window.RYU_BOARDS || [], n = have.length;
    new Function('window', t)(window); return have.slice(n);
  }).catch(e => { if (site) RyuPrivate.error = e.message; return []; });   // 내 PC 에 폴더가 없는 것은 잘못이 아니다
  return RyuPrivate;
})();
