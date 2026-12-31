/* 직원과 공유: 교안을 「보는 HTML 파일」(화면 · 내용 · 코드)이나 「MD 문서」로 내려받음. 편집 화면의 [내보내기] 에서 필요할 때만 불러옴.
   HTML 의 화면은 app/share-view.js 가 그린다. 숨긴 장과 숨긴 요소는 빼고, 노트(강의 대본)는 고른 때만 넣는다. */
const Share = (() => {
  const MEMO = /^\[(참고|그림|사진|영상|사진 출처|사진 · 영상|확인 필요|확인함|기술 메모|수정|보강|증강판|저사양판|[0-9]판|UI 효과|질의 대비|질문 대비|자료 요청)[^\]\n]*\]/;
  /* 작업 메모([참고] · [확인 필요] …)는 유인물과 같은 방식으로 뺌 */
  function cleanNotes(t) { let skip = false; return String(t || '').split('\n').filter(l => { if (/^\[[^\]\n]{1,20}\]/.test(l)) skip = MEMO.test(l); else if (!l.trim()) skip = false; return !skip; }).join('\n').replace(/\n{3,}/g, '\n\n').trim(); }
  /* 나눠 주지 않기로 한 그림: 제복 업체 사진 · 개인 사진 · 지침 책에서 자른 그림 */
  const KEEP_IN = /^assets\/(ref-firegear\/(photo|vehicle)|profile\/character|cpr-ref)\//;
  function privatePics(deck) { const set = new Set(), add = (u) => { for (const m of String(u || '').matchAll(/assets\/[^\s|,&?#]+/g)) if (KEEP_IN.test(m[0])) set.add(m[0]); }; for (const s of deck.slides) { if (s.hidden) continue; add(s.bg && s.bg.image); for (const e of s.elements) if (!e.hide) { add(e.src); add(e.url); } } return set.size; }

  function plain(html) {
    const d = new DOMParser().parseFromString('<body>' + String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n</$1>'), 'text/html').body;
    return d.textContent.replace(/\u00a0/g, ' ').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{2,}/g, '\n').trim();
  }
  function rawText(html) { return new DOMParser().parseFromString('<body>' + String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n</$1>'), 'text/html').body.textContent.replace(/\u00a0/g, ' ').replace(/\s+$/, ''); }
  const fileOf = (src) => /^data:/i.test(src) ? '붙여 넣은 그림' : decodeURIComponent(String(src).split(/[?#]/)[0].split('/').pop() || '그림');
  const mono = (e) => e.role === 'code' || /mono|coding/.test((e.style || {}).font || '');
  /* 한 장의 내용: 제목과 [{t: text | list | code | table | image | fx | link | source}] */
  function outline(s) {
    const texts = s.elements.filter(e => (e.type === 'text' || e.type === 'shape') && plain(e.html));
    const size = (e) => (e.style || {}).fontSize || 0;
    const head = texts.find(e => e.role === 'title' || e.role === 'heading') || (() => { const big = texts.filter(e => /[가-힣A-Za-z]{2}/.test(plain(e.html))), mx = Math.max(0, ...big.map(size)); return big.filter(e => size(e) >= mx * .6).sort((a, b) => a.y - b.y || a.x - b.x)[0]; })(); // 제목 칸이 없으면 큰 글자 가운데 맨 위
    const out = [], src = [], pics = new Set();
    if (s.bg && s.bg.image) { pics.add(s.bg.image); out.push({ t: 'image', src: s.bg.image, alt: '바탕 그림' }); }
    for (const e of s.elements) {
      if (e === head) continue;
      if (e.type === 'text' || e.type === 'shape') {
        const x = plain(e.html); if (!x || !/[\p{L}\p{N}]/u.test(x)) continue; // 화살표 · 점 같은 장식
        if (mono(e)) out.push({ t: 'code', text: rawText(e.html) });
        else if (/^(출처|자료)\s*[:：]/.test(x)) src.push({ t: 'source', text: x.replace(/\n/g, ' ') });
        else out.push({ t: (e.style || {}).list || /<li[\s>]/i.test(e.html) ? 'list' : 'text', text: x });
      } else if (e.type === 'table') out.push({ t: 'table', rows: (e.rows || []).map(r => r.map(c => plain(c && typeof c === 'object' ? c.html || c.text || '' : c).replace(/\n/g, ' '))) });
      else if (e.type === 'chart') { const c = parseChartData(e.data); out.push({ t: 'table', chart: true, unit: e.unit || '', rows: [[''].concat(c.series.map(x => x.name))].concat(c.labels.map((l, i) => [l].concat(c.series.map(x => String(x.values[i]))))) }); }
      else if (e.type === 'math') out.push({ t: 'code', text: e.tex || '' });
      else if (e.type === 'image' && e.src && !pics.has(e.src)) { pics.add(e.src); out.push({ t: 'image', src: e.src, alt: plain(e.alt) || fileOf(e.src) }); }
      else if (e.type === 'embed' && e.url) {
        const fx = fxInfo(e.url), p = parseEmbed(e.url);
        if (fx) out.push({ t: 'fx', name: fx.name, text: fx.text, path: e.url.split('?')[0] });
        else if (/^https?:/i.test(e.url)) out.push({ t: 'link', name: p.kind === 'youtube' ? 'YouTube 영상' : p.kind === 'video' ? '영상' : '웹 화면', url: e.url });
        else if (p.kind !== 'none') out.push({ t: 'link', name: (p.kind === 'video' ? '영상 파일: ' : '프로그램 화면: ') + fileOf(e.url), url: '' });
      }
    }
    return { title: head ? plain(head.html).replace(/\n/g, ' ') : ((out.find(b => b.t === 'fx' && b.text) || {}).text || '(제목 없음)'), blocks: out.concat(src) };
  }

  /* 나눠 줄 교안 사본: 숨긴 장 · 숨긴 요소를 빼고, 노트는 고른 때만 작업 메모를 뺀 채로 */
  function strip(deck, notes) {
    const d = JSON.parse(JSON.stringify(deck)); d.slides = d.slides.filter(s => !s.hidden);
    for (const s of d.slides) { s.elements = s.elements.filter(e => !e.hide); s.notes = notes ? cleanNotes(s.notes) : ''; }
    return d;
  }
  /* 공개 사본에서 바꾸기로 한 그림 · 영상(public-decks.json 의 swap)은 나눠 주는 파일에서도 바꿈. 원본 교안은 그대로 */
  async function swapPics(deck, name) {
    const j = await fetch('public-decks.json').then(r => r.ok ? r.json() : null).catch(() => null), m = j && j.swap && j.swap[name]; if (!m) return deck;
    const fix = (o) => { for (const k in o) { if (typeof o[k] === 'string') { for (const a in m) if (o[k].includes(a)) o[k] = o[k].split(a).join(m[a]); } else if (o[k] && typeof o[k] === 'object') fix(o[k]); } };
    fix(deck.slides); return deck;
  }
  const codeOf = (o) => JSON.stringify(o, (k, v) => k === 'notes' ? undefined : typeof v === 'string' ? v.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]{80,}/g, m => m.slice(0, m.indexOf(',')) + ',…(그림 내용 생략)') : v, 2);
  async function fxCodes(deck) {
    const out = {};
    for (const s of deck.slides) for (const e of s.elements) if (e.type === 'embed') {
      const path = String(e.url || '').split('?')[0]; if (!/^fx\/[\w-]+\.html$/.test(path) || out[path]) continue;
      const code = await fetch(path).then(r => r.ok ? r.text() : null).catch(() => null); if (code) out[path] = { name: fxInfo(e.url).name, code };
    }
    return out;
  }
  async function viewData(deck, opt) {
    return { title: deck.title || '', made: new Date().toLocaleDateString('ko-KR'), notes: !!opt.notes, code: !!opt.code,
      slides: deck.slides.map(s => { const o = outline(s); return { title: o.title, notes: s.notes || '', blocks: o.blocks.map(b => b.src ? Object.assign({}, b, { src: '', file: fileOf(b.src) }) : b), code: opt.code ? codeOf(s) : '' }; }),
      deckCode: opt.code ? codeOf(Object.assign({}, deck, { slides: undefined })) : '', fx: opt.code ? await fxCodes(deck) : {} };
  }

  /* ---------- MD ---------- */
  const md = (t) => String(t).replace(/([\\`*_~<>\[\]])/g, '\\$1').split('\n').map(l => l.replace(/^(\s*)([#+-])(?=\s|#)/, '$1\\$2').replace(/^(\s*\d+)([.)])(?=\s)/, '$1\\$2')).join('  \n');
  const cell = (t) => md(t).replace(/ {2}\n/g, ' ').replace(/\|/g, '\\|');
  const fence = (t, lang) => { let f = '```'; while (String(t).includes(f)) f += '`'; return f + (lang || '') + '\n' + t + '\n' + f; };
  async function toMd(deck, opt, pic) { // pic(src) → 문서에 적을 그림 파일 주소 (없으면 이름만 적음)
    const L = ['# ' + md(deck.title || '교안').replace(/ {2}\n/g, ' '), '', `슬라이드 ${deck.slides.length}장 · ${new Date().toLocaleDateString('ko-KR')}`, ''];
    deck.slides.forEach((s, i) => {
      const o = outline(s); L.push('---', '', `## ${i + 1}. ${md(o.title).replace(/^(\d+)\\/, '$1')}`, '');
      for (const b of o.blocks) {
        if (b.t === 'text') L.push(md(b.text), '');
        else if (b.t === 'list') L.push(...b.text.split('\n').map(x => '- ' + md(x.replace(/^[-•·]\s*/, ''))), '');
        else if (b.t === 'code') L.push(fence(b.text), '');
        else if (b.t === 'table') { const n = Math.max(1, ...b.rows.map(r => r.length)), row = (r) => '| ' + Array.from({ length: n }, (_, k) => cell(r[k] == null ? '' : r[k])).join(' | ') + ' |'; if (b.chart) L.push(`(도표${b.unit ? ' · 단위: ' + md(b.unit) : ''})`, ''); if (b.rows.length) L.push(row(b.rows[0]), '|' + ' --- |'.repeat(n), ...b.rows.slice(1).map(row), ''); }
        else if (b.t === 'image') { const f = pic(b.src); L.push(f ? `![${md(b.alt)}](${f})` : `(그림: ${md(b.alt)})`, ''); }
        else if (b.t === 'fx') L.push(`(움직이는 효과: ${md(b.name)}${b.text ? ' · ' + md(b.text).replace(/ {2}\n/g, ' ') : ''})`, '');
        else if (b.t === 'link') L.push(b.url ? `[${md(b.name)}](<${b.url}>)` : `(${md(b.name)})`, '');
        else L.push('> ' + md(b.text), '');
      }
      if (opt.notes && s.notes) L.push('### 강의 대본', '', md(s.notes), '');
      if (opt.code) L.push('### 이 장의 코드', '', fence(codeOf(s), 'json'), '');
    });
    if (opt.code) { L.push('---', '', '## 부록. 교안 전체 설정 코드', '', fence(codeOf(Object.assign({}, deck, { slides: undefined })), 'json'), ''); const fx = await fxCodes(deck); for (const k in fx) L.push(`## 부록. 효과 화면 코드 — ${md(fx[k].name)}`, '', fence(fx[k].code, 'html'), ''); }
    return L.join('\n').replace(/\n{3,}/g, '\n\n');
  }
  async function makeMd(deck, name, opt) {
    const safe = name.replace(/[\\/:*?"<>|]/g, '_');
    if (!opt.pics) return { file: safe + '.md', blob: new Blob([await toMd(deck, opt, () => '')], { type: 'text/markdown;charset=utf-8' }), lost: 0, pics: 0 };
    const enc = new TextEncoder(), files = [], map = {}, used = new Set(); let lost = 0;
    const all = []; for (const s of deck.slides) for (const b of outline(s).blocks) if (b.t === 'image' && !all.includes(b.src)) all.push(b.src);
    for (const src of all) {
      try {
        const r = await fetch(API.resolveSrc(src)); if (!r.ok) throw new Error(r.status); const bl = await r.blob();
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' }[bl.type.split(';')[0]] || (fileOf(src).split('.').pop() || 'png');
        const base = String(files.length + 1).padStart(3, '0') + (/^data:/.test(src) ? '' : '-' + fileOf(src).replace(/\.\w+$/, '').replace(/[^\w가-힣-]+/g, '-').slice(0, 40)); const nm = `images/${base}.${ext}`;
        used.add(nm); map[src] = encodeURI(nm); files.push({ name: nm, data: new Uint8Array(await bl.arrayBuffer()), store: true });
      } catch (e) { lost++; }
    }
    const text = await toMd(deck, opt, (s) => map[s] || '');
    const z = await Zip.write([{ name: safe + '.md', data: enc.encode(text) }].concat(files));
    return { file: safe + ' (MD).zip', blob: new Blob([z], { type: 'application/zip' }), lost, pics: files.length };
  }

  /* ---------- HTML ---------- */
  async function html(deck, view, parts) { // parts: editor.js 의 exportHtml 이 모은 글꼴 · 모양 · 프로그램
    const js = await fetch('app/share-view.js').then(r => { if (!r.ok) throw new Error('app/share-view.js (' + r.status + ')'); return r.text(); });
    const j = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(deck.title)}</title><style>${parts.fontCss}</style><style>${parts.css}</style></head><body><script>window.EMBEDDED_DECK=${j(deck)};window.EMBEDDED_FILES=${parts.filesJson || '{}'};window.SHARE=${j(view)};<\/script><script>${parts.commonJs}<\/script><script type="text/plain" id="svPresent">${parts.timeJs}\n;${parts.presentJs}<\/script><script>${js}<\/script></body></html>`;
  }

  /* ---------- 고르는 창 ---------- */
  function open(ctx) { // ctx: { deck, name, exportHtml(share), save(blob, 이름) }
    const admin = typeof DeckVis === 'undefined' || DeckVis.isAdmin(), n = ctx.deck.slides.filter(s => !s.hidden).length, hid = ctx.deck.slides.length - n, priv = privatePics(ctx.deck);
    const bg = document.createElement('div'); bg.className = 'modal-bg share-bg';
    const opt = (id, t, d, on) => `<label style="display:flex;gap:10px;align-items:flex-start;padding:9px 0;cursor:pointer"><input type="checkbox" id="${id}"${on ? ' checked' : ''} style="width:18px;height:18px;margin-top:2px;flex:none"><span><b>${t}</b><br><span class="muted" style="font-size:13px">${d}</span></span></label>`;
    const kind = (v, t, d, on) => `<label style="display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid var(--ui-border2);border-radius:12px;margin-bottom:8px;cursor:pointer"><input type="radio" name="shKind" value="${v}"${on ? ' checked' : ''} style="width:18px;height:18px;margin-top:2px;flex:none"><span><b>${t}</b><br><span class="muted" style="font-size:13px">${d}</span></span></label>`;
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="직원과 공유" style="width:520px;max-width:95vw;max-height:92vh;overflow:auto;word-break:keep-all"><h3>직원과 공유</h3>
      ${kind('html', 'HTML 파일 (화면까지 그대로)', '받은 사람은 더블클릭만 하면 됩니다. 움직이는 화면, 내용, 코드를 한 파일에서 보고 발표도 할 수 있습니다.', ctx.kind !== 'md')}
      ${kind('md', 'MD 파일 (글 문서)', '글, 표, 그림을 장 순서대로 정리한 문서입니다. 디자인과 움직임은 담기지 않습니다.', ctx.kind === 'md')}
      <div style="margin-top:6px">${opt('shCode', '코드 넣기', '장마다 교안 코드와 쓰인 효과의 코드를 함께 넣습니다.', true)}
      <div id="shPicRow"${ctx.kind === 'md' ? '' : ' hidden'}>${opt('shPics', '그림 파일도 함께 받기', 'MD 파일과 그림 폴더를 zip 하나로 받습니다. 압축을 풀어서 엽니다.', true)}</div>
      ${admin ? opt('shNotes', '강의 대본(노트) 넣기', '[확인 필요], [참고] 같은 작업 메모는 빠집니다.', false) : ''}</div>
      <p class="muted" style="font-size:13px;margin:8px 0 0">슬라이드 ${n}장이 들어갑니다.${hid ? ` 숨긴 ${hid}장은 빠집니다.` : ''} 받은 파일은 누구에게나 다시 전달될 수 있습니다.</p>
      ${priv ? `<p style="font-size:14px;margin:10px 0 0;padding:10px 12px;border-radius:10px;background:var(--ui-danger-soft);color:var(--ui-danger)"><b>나눠 주지 않기로 한 그림이 ${priv}개 들어 있습니다</b><br>제복 업체 사진, 개인 사진, 지침 책에서 자른 그림입니다. 내보내기 전에 확인해 주세요.</p>` : ''}
      <div class="actions"><button class="btn" data-x>닫기</button><button class="btn ink" data-go>파일 받기</button></div></div>`;
    document.body.appendChild(bg);
    const $ = (s) => bg.querySelector(s), close = () => { bg.remove(); removeEventListener('keydown', onKey, true); }, isMd = () => $('[name=shKind]:checked').value === 'md';
    bg.addEventListener('change', () => { $('#shPicRow').hidden = !isMd(); });
    const onKey = (ev) => { if (!bg.isConnected) { removeEventListener('keydown', onKey, true); return; } if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); close(); } else if (!bg.contains(ev.target)) ev.stopImmediatePropagation(); }; // 뒤의 편집 화면이 키를 받지 않게
    addEventListener('keydown', onKey, true); bg.addEventListener('keydown', (ev) => ev.stopPropagation());
    let down = null; bg.onmousedown = (ev) => { down = ev.target; };
    bg.onclick = async (ev) => {
      if ((ev.target === bg && down === bg) || ev.target.closest('[data-x]')) { close(); return; }
      const go = ev.target.closest('[data-go]'); if (!go) return;
      const o = { code: $('#shCode').checked, notes: admin && !!$('#shNotes') && $('#shNotes').checked, pics: $('#shPics').checked }, asMd = isMd();
      go.disabled = true; go.textContent = '만드는 중…';
      try {
        const deck = await swapPics(strip(ctx.deck, o.notes), ctx.name); if (!deck.slides.length) throw new Error('보이는 슬라이드가 없습니다');
        if (asMd) { const r = await makeMd(deck, ctx.name, o); ctx.save(r.blob, r.file); toast(`MD 파일을 내려받았습니다${r.pics ? ` · 그림 ${r.pics}개 포함, 압축을 풀어서 여세요` : ''}${r.lost ? ` · 그림 ${r.lost}개는 넣지 못했습니다` : ''}`, 6000); }
        else { const view = await viewData(deck, o); await ctx.exportHtml({ deck, view, notes: o.notes }); }
        close();
      } catch (e) { go.disabled = false; go.textContent = '파일 받기'; alert('공유 파일을 만들지 못했습니다: ' + (e && e.message || e)); }
    };
    $('[name=shKind]:checked').focus();
  }
  return { open, html, toMd, outline, strip, swapPics, privatePics };
})();
