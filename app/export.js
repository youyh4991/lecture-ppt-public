/* 내보내기 창: 받는 사람이 무엇을 할지 먼저 고르고 → 알맞은 형식 → 형식마다 고를 것. 편집 화면의 [내보내기] 에서 필요할 때만 불러옴.
   실제로 만드는 일은 넘겨받은 함수가 함: 동영상 · PowerPoint 의 짧은 영상 = app/rec.js, PowerPoint = app/pptx.js, HTML = 편집기의 exportHtml, MD · 공유 HTML = app/share.js */
const ExportBox = (() => {
  const WHO = [
    { id: 'see', t: '보기만 할 분', d: '열어서 보면 됩니다', list: ['movie', 'share', 'pdf'] },
    { id: 'teach', t: '강의할 분', d: '넘기거나 고쳐서 씁니다', list: ['pptx', 'solo', 'json'] },
    { id: 'read', t: '문서로 받을 분', d: '글과 표를 읽습니다', list: ['md', 'handout', 'pdf'] },
  ];
  const KIND = {
    movie: { t: '동영상 (MP4)', d: '휴대폰, TV, 카톡 어디서나 열립니다. 움직이는 효과와 소리가 보이는 그대로 담깁니다.' },
    share: { t: 'HTML 파일 (화면과 내용)', d: '더블클릭하면 장 목록과 움직이는 화면, 내용이 함께 나옵니다. 인터넷이 없어도 됩니다.' },
    pdf: { t: 'PDF / 인쇄', d: '장마다 한 쪽입니다. 움직이는 효과는 멈춘 그림으로 나옵니다.' },
    pptx: { t: 'PowerPoint (영상 효과 포함)', d: 'PowerPoint 에서 글을 고칠 수 있습니다. 움직이는 효과는 짧은 영상으로 들어가 저절로 재생됩니다.' },
    solo: { t: '단독 HTML (그대로 발표)', d: '파일 하나로 어느 컴퓨터에서나 이 발표 화면을 그대로 씁니다. 3D 화면도 직접 돌려 볼 수 있습니다.' },
    json: { t: 'RyuPT 교안 파일 (JSON)', d: '다른 RyuPT 에서 열거나 보관할 때 씁니다. 그림은 들어 있지 않고, 강의 대본과 숨긴 장은 들어 있습니다.' },
    md: { t: 'MD 파일 (글 문서)', d: '글, 표, 그림을 장 순서대로 정리한 문서입니다.' },
    handout: { t: '노트 포함 유인물 (PDF)', d: '화면과 노트를 함께 인쇄합니다. 배치는 다음 화면에서 고릅니다.' },
  };
  const mm = (s) => { s = Math.round(s); return s < 60 ? `${Math.max(5, Math.round(s / 5) * 5)}초` : `${Math.round(s / 60)}분`; };
  function open(ctx) { // { deck, name, admin, privatePics, estimate, clipCount, canRec, videoSize, extra, run: { movie, share, pdf, pptx, solo, json, md, handout } }
    const old = document.querySelector('.exp-bg'); if (old) old.remove();
    const bg = document.createElement('div'); bg.className = 'modal-bg exp-bg'; let who = 'see', kind = '';
    try { who = localStorage.getItem('ryu:exp') || 'see'; } catch (e) { } if (!WHO.some((w) => w.id === who)) who = 'see';
    const vis = ctx.deck.slides.filter((s) => !s.hidden), hid = ctx.deck.slides.length - vis.length;
    const chk = (id, t, d, on) => `<label class="exp-o"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span></label>`;
    const seg = (name, label, items, on) => `<fieldset class="exp-f"><legend>${label}</legend><div class="exp-s">${items.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${v === on ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
    const priv = ctx.privatePics ? `<p class="exp-w"><b>나눠 주지 않기로 한 그림이 ${ctx.privatePics}개 들어 있습니다</b><br>제복 업체 사진, 개인 사진, 지침 책에서 자른 그림입니다. 내보내기 전에 확인해 주세요.</p>` : '';
    const yt = vis.some((s) => s.elements.some((e) => e.type === 'embed' && /youtu|vimeo/.test(e.url || '')));
    const noRec = '<p class="exp-w"><b>이 기기에서는 화면을 찍을 수 없습니다</b><br>PC 의 Chrome 이나 Edge 로 열어 주세요. 휴대폰과 태블릿에서는 되지 않습니다.</p>';
    const notes = ctx.admin ? chk('exNotes', '강의 대본(노트) 넣기', '[확인 필요], [참고] 같은 작업 메모는 빠집니다.', false) : '';
    const first = () => `<h3>내보내기</h3><p class="exp-q">받는 분이 어떻게 쓰시나요?</p>
      <div class="exp-who" role="radiogroup" aria-label="받는 분">${WHO.map((w) => `<button type="button" role="radio" aria-checked="${w.id === who}" data-who="${w.id}"><b>${w.t}</b><small>${w.d}</small></button>`).join('')}</div>
      <div class="exp-list">${WHO.find((w) => w.id === who).list.filter((k) => ctx.admin || k !== 'json').map((k, i) => `<button type="button" data-kind="${k}"><span><b>${KIND[k].t}${i ? '' : ' <em>추천</em>'}</b><small>${KIND[k].d}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div>
      <p class="muted exp-n">파일 대신 <b>주소</b>로 보내려면 교안 목록에서 카드를 오른쪽 클릭해 「게스트 공개 (비밀번호)」를 고르고 공개 사이트를 갱신합니다.</p>${priv}
      <div class="actions">${ctx.extra ? `<button class="btn" data-extra style="margin-right:auto">${ctx.extra.label}</button>` : ''}<button class="btn" data-x>닫기</button></div>`;
    const second = () => {
      let body = '', go = '파일 받기';
      if (kind === 'movie') {
        go = '화면 고르고 시작'; body = !ctx.canRec ? noRec : seg('exHow', '넘기는 방법', [['auto', '저절로 넘기기'], ['manual', '내가 직접 넘기기']], 'auto')
          + `<div id="exAuto">${seg('exPace', '빠르기', [['fast', '빠르게'], ['normal', '보통'], ['slow', '천천히']], 'normal')}</div>`
          + chk('exMic', '내 목소리 녹음', '마이크로 말하는 소리를 함께 담습니다.', false)
          + `<div class="exp-r"><b>찍을 장</b><input type="number" id="exFrom" min="1" max="${ctx.deck.slides.length}" value="1" aria-label="첫 장"> 장부터 <input type="number" id="exTo" min="1" max="${ctx.deck.slides.length}" value="${ctx.deck.slides.length}" aria-label="끝 장"> 장까지</div>`
          + seg('exH', '화질', [['1080', '높음 (1080)'], ['720', '작은 파일 (720)']], '1080')
          + `<p class="exp-i"><b id="exTime"></b><br>[화면 고르고 시작] 을 누르면 무엇을 공유할지 묻습니다. <b>지금 이 탭</b>을 고르고 탭 소리도 켜 두세요. 찍은 것은 이 컴퓨터에만 저장됩니다.</p>`
          + (yt ? '<p class="exp-i">YouTube 영상 자리에는 주소가 나옵니다. 저작권이 있는 영상이라 파일에 담지 않습니다.</p>' : '');
      } else if (kind === 'pptx') {
        const n = ctx.clipCount.n; body = (n ? chk('exFx', `움직이는 효과를 영상으로 넣기 (${n}개)`, ctx.canRec ? '끄면 멈춘 그림으로 들어갑니다.' : 'PC 의 Chrome 이나 Edge 에서만 됩니다. 지금은 멈춘 그림으로 들어갑니다.', ctx.canRec)
          + `<div id="exFxOn">${seg('exSec', '영상 하나의 길이', [['5', '5초'], ['8', '8초'], ['12', '12초']], '8')}<p class="exp-i"><b id="exTime"></b><br>[화면 고르고 시작] 을 누르면 무엇을 공유할지 묻습니다. <b>지금 이 탭</b>을 고르면 효과를 하나씩 찍습니다. 3D 화면을 직접 돌려 보는 기능은 빠집니다.</p></div>` : '')
          + (ctx.videoSize ? chk('exVid', `동영상 파일 넣기 (${ctx.videoSize})`, '끄면 표지 그림만 들어갑니다.', true) : '') + notes
          + (yt ? '<p class="exp-i">YouTube 영상은 PowerPoint 안에서 인터넷으로 재생됩니다.</p>' : '');
      } else body = notes;
      return `<h3>${KIND[kind].t}</h3><p class="exp-q">${KIND[kind].d}</p>${body}
        <p class="muted exp-n">${vis.length}장이 들어갑니다.${hid ? ` 숨긴 ${hid}장은 빠집니다.` : ''} 받은 파일은 누구에게나 다시 전달될 수 있습니다.</p>${priv}
        <div class="actions"><button class="btn" data-back style="margin-right:auto">뒤로</button><button class="btn" data-x>닫기</button><button class="btn ink" data-go${kind === 'movie' && !ctx.canRec ? ' disabled' : ''}>${go}</button></div>`;
    };
    const $ = (s) => bg.querySelector(s), val = (n) => { const e = $(`[name=${n}]:checked`); return e && e.value; };
    const range = () => { const N = ctx.deck.slides.length, a = Math.min(N, Math.max(1, parseInt($('#exFrom').value, 10) || 1)), b = Math.min(N, Math.max(a, parseInt($('#exTo').value, 10) || N)); return [a - 1, b - 1]; };
    const refresh = () => {
      if (kind === 'movie' && ctx.canRec) { const man = val('exHow') === 'manual', [a, b] = range(); $('#exAuto').hidden = man; $('#exTime').textContent = man ? '강의하시는 시간만큼 걸립니다.' : `약 ${mm(ctx.estimate(ctx.deck.slides.slice(a, b + 1).filter((s) => !s.hidden), val('exPace')))} 걸립니다. 영상 길이와 같습니다.`; }
      if (kind === 'pptx') { const on = $('#exFx') && $('#exFx').checked && ctx.canRec; if ($('#exFxOn')) { $('#exFxOn').hidden = !on; $('#exTime').textContent = `찍는 데 약 ${mm(ctx.clipCount.n * (+val('exSec') + 3))} 걸립니다.`; } if ($('#exFx') && !ctx.canRec) $('#exFx').disabled = true; $('[data-go]').textContent = on ? '화면 고르고 시작' : '파일 받기'; }
    };
    const draw = () => { box.innerHTML = kind ? second() : first(); if (kind) refresh(); const f = $(kind ? '.exp-s input:checked, .exp-o input, [data-go]' : '.exp-who [aria-checked=true]'); if (f) f.focus(); };
    const css = document.createElement('style'); css.textContent = `.exp{width:600px;max-width:95vw;min-width:0;max-height:92vh;overflow:auto;word-break:keep-all}.exp h3{margin-bottom:4px}.exp-q{margin:0 0 14px;color:var(--ui-muted)}.exp-who{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}.exp-who button,.exp-list button{font:inherit;color:inherit;background:none;border:1px solid var(--ui-border2);border-radius:12px;padding:12px 14px;text-align:left;cursor:pointer}.exp-who button{padding:14px 10px;text-align:center}.exp-who small,.exp-list small,.exp-o small{display:block;margin-top:3px;font-size:13px;font-weight:400;line-height:1.55;color:var(--ui-muted)}.exp-who [aria-checked=true]{border-color:var(--ui-ink,#1b2a4a);box-shadow:inset 0 0 0 1.5px var(--ui-ink,#1b2a4a)}.exp-list{display:grid;gap:8px}.exp-list button{display:flex;gap:12px;align-items:center}.exp-list button:hover,.exp-who button:hover{background:var(--ui-hover,rgba(127,127,127,.09))}.exp-list span{flex:1}.exp-list i{font-style:normal;font-size:22px;color:var(--ui-muted)}.exp-list em{font-style:normal;font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;background:#FF5A1F;color:#101828;margin-left:4px}.exp-n{font-size:13px;margin:12px 0 0}.exp-i{font-size:14px;margin:10px 0 0;padding:11px 13px;border-radius:10px;background:var(--ui-hover,rgba(127,127,127,.1))}.exp-w{font-size:14px;margin:10px 0 0;padding:11px 13px;border-radius:10px;background:var(--ui-danger-soft);color:var(--ui-danger)}.exp-o{display:flex;gap:10px;align-items:flex-start;padding:9px 0;cursor:pointer}.exp-o input{width:18px;height:18px;margin-top:2px;flex:none}.exp-f{border:0;padding:0;margin:8px 0}.exp-f legend{font-weight:700;padding:0;margin-bottom:6px}.exp-s{display:flex;gap:6px;flex-wrap:wrap}.exp-s label{position:relative;flex:1 1 0;min-width:88px;cursor:pointer}.exp-s input{position:absolute;opacity:0;inset:0}.exp-s span{display:block;text-align:center;padding:10px 6px;border:1px solid var(--ui-border2);border-radius:10px}.exp-s input:checked+span{border-color:var(--ui-ink,#1b2a4a);box-shadow:inset 0 0 0 1.5px var(--ui-ink,#1b2a4a);font-weight:700}.exp-s input:focus-visible+span{outline:2px solid #FF5A1F;outline-offset:2px}.exp-r{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0}.exp-r b{margin-right:6px}.exp-r input{width:72px!important;flex:none}.exp [hidden]{display:none}@media(max-width:560px){.exp-who button{padding:12px 6px}.exp-who small{display:none}}`;
    const box = document.createElement('div'); box.className = 'modal exp'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '내보내기'); bg.append(css, box); document.body.appendChild(bg); draw();
    const close = () => { bg.remove(); removeEventListener('keydown', onKey, true); };
    const onKey = (ev) => { if (!bg.isConnected) { removeEventListener('keydown', onKey, true); return; } if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); if (kind) { kind = ''; draw(); } else close(); } else if (!bg.contains(ev.target)) ev.stopImmediatePropagation(); };
    addEventListener('keydown', onKey, true); bg.addEventListener('keydown', (ev) => ev.stopPropagation()); bg.addEventListener('change', refresh); bg.addEventListener('input', refresh);
    let down = null; bg.onmousedown = (ev) => { down = ev.target; };
    bg.onclick = (ev) => {
      if ((ev.target === bg && down === bg) || ev.target.closest('[data-x]')) { close(); return; }
      if (ev.target.closest('[data-extra]')) { close(); ctx.extra.fn(); return; }
      if (ev.target.closest('[data-back]')) { kind = ''; draw(); return; }
      const w = ev.target.closest('[data-who]'); if (w) { who = w.dataset.who; try { localStorage.setItem('ryu:exp', who); } catch (e) { } draw(); return; }
      const k = ev.target.closest('[data-kind]'); if (k) { const id = k.dataset.kind; if (/^(movie|pptx|solo)$/.test(id)) { kind = id; draw(); } else { close(); ctx.run[id](); } return; }
      if (ev.target.closest('[data-go]')) {
        const on = (id) => !!($(id) && $(id).checked), o = { notes: ctx.admin && on('#exNotes') };
        if (kind === 'movie') { const [a, b] = range(); Object.assign(o, { from: a, to: b, manual: val('exHow') === 'manual', pace: val('exPace'), mic: on('#exMic'), height: +val('exH') }); }
        if (kind === 'pptx') Object.assign(o, { fx: ctx.canRec && on('#exFx'), sec: +(val('exSec') || 8), videos: on('#exVid') });
        const id = kind; close(); ctx.run[id](o);
      }
    };
  }
  return { open };
})();
