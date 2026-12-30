"""첫 화면의 「소방활동 현황 · 주요 출동 · 주요 발표」 자료를 모아 json 한 파일로 만듦.
  python3 fire_live.py <낼 파일>                한 번만 모음(시험용)
  python3 fire_live.py --watch <live 가지 폴더>  자동 작업이 쓰는 방식. 어제 실적이 아직 없으면 아침에는 들어올 때까지 간격을 두고 다시 봄
기관 사이트는 다른 사이트의 화면에서 바로 읽지 못하게 막혀 있어, 이 프로그램이 대신 받아 둠(공개 저장소의 .github/workflows/fire-live.yml 이 돌림. 예약 시각은 그 파일에).
 - 인천: 인천소방본부 「일일소방활동상황」 게시판에 날마다 올라오는 소방종합상황일보(pdf · hwpx · hwp)의 첫 표에서 「일 계」 줄의 화재 · 구조 · 구급 건수(전일 24시 기준)
   (첫 화면의 「인천 재난현황」은 화재 · 구조 · 구급 **출동** 건수라 소방청 숫자와 기준이 다름. 일보를 못 읽어도 이것으로 대신하지 않음)
 - 전국: 소방청 첫 화면의 「일일소방활동」 일계. 등록일만 적혀 있어 그 전날을 실적 날짜로 봄
 - 주요 발표: 소방청 보도자료, 인천소방본부 보도자료(최근 30일)
 - 주요 출동: 언론사 RSS(뉴시스 · 경향신문)에서 화재 · 구조 · 사고 제목만 고름. 기사 본문과 사진은 옮기지 않고 제목 · 언론사 · 시각 · 주소만 둠
못 받은 것은 앞서 받아 둔 값을 그대로 두고(받은 시각도 그대로), 지어내지 않음."""
import concurrent.futures as cf, datetime as dt, email.utils, html, io, json, os, re, struct, subprocess, sys, time, urllib.parse, urllib.request, zipfile, zlib
import xml.etree.ElementTree as ET
KST = dt.timezone(dt.timedelta(hours=9)); NOW = dt.datetime.now(KST); NFA = 'https://www.nfa.go.kr'; IC = 'https://www.incheon.go.kr'


BASIS = '전일 24시'   # 이 표시가 있는 숫자만 화면에 나옴 (app/fire-now.js). 예전 출동 건수 자료가 섞이지 않게 함


def get(url, ok, data=None, n=4, wait=11, raw=False):
    """기관 사이트가 자주 끊겨서 5 · 15 · 45초 쉬어 가며 네 번까지 받아 봄. ok(글) 이 참이어야 받은 것으로 침"""
    err = None
    for i in range(n):
        try:
            r = urllib.request.Request(url, data=data, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ko'})
            s = urllib.request.urlopen(r, timeout=wait).read()
            if not raw: s = s.decode('utf8', 'replace')
            if ok(s): return s
            err = '내용이 다름'
        except Exception as e: err = str(e)
        if i < n - 1: time.sleep(5 * 3 ** i)
    raise RuntimeError(f'{url} {err}')


def text(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).replace('\ufeff', '').strip()


# ---------- 인천: 소방종합상황일보 읽기 ----------
def sq(s): return re.sub(r'\s+', '', s or '')


def num(s):
    """'-' 는 0건. 숫자가 아니면(빈칸 · 「조사중」) 읽지 못한 것으로 침"""
    s = sq(s)
    if s == '-': return 0
    if not re.fullmatch(r'\d{1,3}(,?\d{3})*', s): raise RuntimeError(f'숫자가 아님 「{s}」')
    return int(s.replace(',', ''))


def hwpx_cells(b):
    """[(표 번호, 줄, 칸, 걸친 칸 수, 글)], 문서의 글"""
    root = ET.fromstring(zipfile.ZipFile(io.BytesIO(b)).read('Contents/section0.xml')); tag = lambda e: e.tag.rsplit('}', 1)[-1]; C = []
    for n, t in enumerate(e for e in root.iter() if tag(e) == 'tbl'):
        for c in (c for r in t if tag(r) == 'tr' for c in r if tag(c) == 'tc'):
            a = next(x for x in c if tag(x) == 'cellAddr'); p = next(x for x in c if tag(x) == 'cellSpan')
            C.append((n, int(a.get('rowAddr')), int(a.get('colAddr')), int(p.get('colSpan')), sq(''.join(''.join(x.itertext()) for x in c.iter() if tag(x) == 't'))))
    return C, sq(''.join(''.join(x.itertext()) for x in root.iter() if tag(x) == 't'))


def hwp_cells(b):
    import olefile
    o = olefile.OleFileIO(io.BytesIO(b)); d = o.openstream('BodyText/Section0').read()
    if o.openstream('FileHeader').read()[36] & 1: d = zlib.decompress(d, -15)
    C, T, i, n, cell = [], [], 0, -1, None
    while i + 4 <= len(d):
        h = struct.unpack_from('<I', d, i)[0]; i += 4; tag, size = h & 1023, h >> 20
        if size == 4095: size = struct.unpack_from('<I', d, i)[0]; i += 4
        r = d[i:i + size]; i += size
        if tag == 77: n += 1                                   # 표
        elif tag == 72:                                        # 칸 하나의 시작 (칸이 아닌 글상자 등은 짧음)
            cell = None
            if n >= 0 and size >= 34: cell = [n, *struct.unpack_from('<HHH', r, 8), '']; C.append(cell)
        elif tag == 67:                                        # 글
            j, t = 0, ''
            while j + 2 <= len(r):
                c = struct.unpack_from('<H', r, j)[0]; j += 2 if c > 31 or c in (0, 10, 13) or 24 <= c <= 31 else 16; t += chr(c) if c > 31 and not 0xD800 <= c < 0xE000 else ''
            T.append(t)
            if cell: cell[4] += sq(t)
    return [(t, row, col, span, s) for t, col, row, span, s in C], sq(''.join(T))


def from_cells(C):
    """첫 표에서 「일 계」 줄과 화재 · 구조 · 구급 · 생활안전 묶음의 「건수」 칸이 만나는 값"""
    for t, row in [(c[0], c[1]) for c in C if c[4] == '일계']:
        T = [c for c in C if c[0] == t]; out = []
        for name in ('화재', '구조', '구급', '생활안전'):
            g = [c for c in T if c[4] == name and c[1] < row]
            if len(g) != 1: break
            head = [c for c in T if g[0][1] < c[1] < row and c[2] == g[0][2] and c[4] == '건수']; v = [c for c in T if c[1] == row and c[2] == g[0][2]]
            if len(head) != 1 or len(v) != 1: break
            out.append(num(v[0][4]))
        if len(out) == 4: return out
    raise RuntimeError('일보에서 일계 표를 못 찾음')


def from_pdf(b):
    """글자의 가로 자리로 칸을 맞춤: 같은 표의 「일 평균」 줄(열한 칸이 모두 참)을 자로 씀. 빈칸이 있는 날에도 숫자가 밀리지 않음"""
    from pypdf import PdfReader
    s = PdfReader(io.BytesIO(b)).pages[0].extract_text(extraction_mode='layout'); L = s.split('\n'); mid = lambda m: (m.start() + m.end()) / 2
    k = next((i for i, x in enumerate(L) if re.match(r'\s*일\s*계\s', x)), None)
    if k is None or not re.search(r'화\s*재.*구\s*조.*구\s*급.*생\s*활\s*안\s*전', '\n'.join(L[:k])): raise RuntimeError('일보에서 일계 표를 못 찾음')
    avg = next((v for v in ([m for m in re.finditer(r'\S+', re.sub(r'\(?일\s*평\s*균\)?|^\s*20\d\d(?=\s)', lambda m: ' ' * len(m[0]), x))] for x in reversed(L[:k])) if len(v) == 11 and all(re.fullmatch(r'-|[\d,]+', m[0]) for m in v)), None)
    if not avg: raise RuntimeError('일 평균 줄을 못 찾음')
    day = {}
    for m in re.finditer(r'\S+', re.sub(r'^\s*일\s*계', lambda m: ' ' * len(m[0]), L[k])):
        c = min(range(11), key=lambda i: abs(mid(avg[i]) - mid(m)))
        if c in day: raise RuntimeError('칸이 겹침 ' + L[k].strip())
        day[c] = m[0]
    return [num(day.get(c)) for c in (1, 5, 7, 9)], sq(s)     # 신고 · 화재 넷 · 구조 둘 · 구급 둘 · 생활안전 둘


def read_report(b):
    """일보 파일 하나 → {날짜(전일), 화재, 구조, 구급}. 하나라도 어긋나면 쓰지 않음"""
    if b[:4] == b'%PDF': v, t = from_pdf(b)
    elif b[:2] == b'PK': C, t = hwpx_cells(b); v = from_cells(C)
    elif b[:4] == b'\xd0\xcf\x11\xe0': C, t = hwp_cells(b); v = from_cells(C)
    else: raise RuntimeError('모르는 파일 형식')
    m = re.search(r'【(20\d\d)\.(\d+)\.(\d+)\.?[(\[]', t)
    if not m or '전일24:00기준' not in t: raise RuntimeError('기준 시각을 못 찾음')
    d = dt.date(*map(int, m.groups()))
    fire, rescue, ems, life = v
    for name, pat, x in (('화재', r'화재출동[^(]{0,8}\(피해(\d+)', fire), ('생활안전', r'생활안전조치(\d+)건', life)):   # 같은 쪽의 다른 줄과 검산. 표에는 「-」인데 아래에 「피해 3」으로 적힌 날(2026. 11. 11.자)이 있었음
        c = re.search(pat, t)
        if c and int(c[1]) != x and (name == '화재' or b[:4] == b'%PDF'): raise RuntimeError(f'{name} 건수가 일보 안에서 서로 다름 {x} / {c[1]}')
    if not (fire <= 300 and rescue <= 3000 and 0 < ems <= 5000): raise RuntimeError(f'값이 이상함 {v}')
    return {'date': str(d - dt.timedelta(1)), 'fire': fire, 'rescue': rescue, 'ems': ems}


def incheon(old=None):
    """게시판의 가장 새 일보를 읽음. 앞서 읽은 글이면 다시 받지 않음"""
    s = get(IC + '/119/NE030201', lambda s: 'NE030201/' in s)
    P = re.findall(r'(?s)<a href="/119/NE030201/(\d+)[^"]*">(.*?)</a>.{0,900}?(20\d\d-\d\d-\d\d)', s)
    P = sorted(((int(i), text(t), dt.date.fromisoformat(d)) for i, t, d in P if '일보' in t), reverse=True)
    if not P: raise RuntimeError('일보 목록을 못 찾음')
    old = old if (old or {}).get('basis') == BASIS else {}
    for i, title, posted in P[:2]:
        if i <= old.get('post', 0): break
        try:
            r = read_report(get(f'{IC}/comm/getFile?srvcId=BBSTY1&upperNo={i}&fileTy=ATTACH&fileNo=1', lambda b: b[:4] in (b'%PDF', b'PK\x03\x04', b'\xd0\xcf\x11\xe0'), n=4, wait=20, raw=True))
            d = dt.date.fromisoformat(r['date']) + dt.timedelta(1); m = re.search(r'(\d+)월\s*(\d+)일', title)
            if d != posted and not (m and (d.month, d.day) == (int(m[1]), int(m[2])) and 0 <= (posted - d).days <= 10): raise RuntimeError(f'일보 날짜가 글과 다름 {d} / {title} {posted}')
            if r['date'] < old.get('date', ''): break
            return {**r, 'basis': BASIS, 'post': i, 'url': f'{IC}/119/NE030201/{i}'}
        except Exception as e: print('일보를 못 읽음:', i, title, e, file=sys.stderr)
    if old: return old
    raise RuntimeError('읽은 일보가 없음')


def nation():
    rows = json.loads(get(NFA + '/nfa/include/ajax_chart_piedata/index.jsp', lambda s: '전체' in s, b''))
    t = [x for x in rows if x.get('title') == '전체'][-1]; c = [int(x) for x in t['cnt'].split(',')]
    if len(c) != 4 or sum(c) == 0: raise RuntimeError(f'값이 이상함 {t}')
    m = re.search(r'(20\d\d)\D?(\d\d)\D?(\d\d)', str(t.get('created', '')))
    if not m: raise RuntimeError(f'등록일이 없음 {t}')
    d = dt.date(*map(int, m.groups()))
    return {'date': str(d), 'day': str(d - dt.timedelta(1)), 'basis': BASIS, 'fire': c[0], 'rescue': c[1], 'ems': c[2], 'life': c[3], 'url': NFA + '/nfa/news/firesafe/dailyfire/'}


def press_nfa():
    s = get(NFA + '/nfa/', lambda s: '보도자료' in s and 'cntId=' in s); out, seen = [], set()
    for m in re.finditer(r'(?s)<a[^>]+href="(/nfa/news/pressrelease/press/[^"]*cntId=(\d+)[^"]*)"[^>]*>(.*?)</a>', s):
        i = m[2]; b = m[3]; d = re.search(r'(20\d\d)\.(\d\d)\.(\d\d)', text(b))
        if i in seen or not d: continue
        parts = [x for x in (text(p) for p in re.split(r'</?(?:p|span|strong|div|h\d|em|dt|dd|li)[^>]*>', b)) if x and x not in ('보도자료', '새글', 'NEW') and not re.fullmatch(r'20\d\d\.\d\d\.\d\d', x)]
        if not parts: continue
        seen.add(i); t = parts[0]; body = ' '.join(parts[1:]).replace('\ufffd', '')
        sub = [x.strip(' .…') for x in re.split(r'\s*-\s+(?=\S)', body[len(t) - 3 if body[:8] == t[:8] else 0:]) if len(x.strip()) > 11]
        out.append({'t': t, 'd': '-'.join(d.groups()), 's': '소방청', 'n': [x for x in sub if x[:9] not in t][:2], 'u': f'{NFA}/nfa/news/pressrelease/press/?boardId=bbs_0000000000000010&mode=view&cntId={i}'})
    if not out: raise RuntimeError('보도자료를 못 찾음')
    return out[:8]


def press_ic():
    s = get(IC + '/119/NE030401', lambda s: 'NE030401/' in s); out = []
    for m in re.finditer(r'(?s)<a[^>]+href="[^"]*?/119/NE030401/(\d+)[^"]*"[^>]*>(.*?)</a>(.{0,1500}?)(20\d\d-\d\d-\d\d)', s):
        t = re.sub(r'\s*(새글|첨부파일.*)$', '', text(m[2]))
        if len(t) > 6 and (NOW.date() - dt.date.fromisoformat(m[4])).days <= 30: out.append({'t': t[:120], 'd': m[4], 's': '인천소방본부', 'n': [], 'u': f'{IC}/119/NE030401/{m[1]}'})
    return out[:4]


HIT = re.compile(r'화재|산불|(?<![가-힣])불(?=[…·.,\s]|$|길|나)|큰불|폭발|붕괴|매몰|고립|조난|실종|추락|침수|전복|좌초|누출|질식|소방|119|구조|구급|심정지|대응 ?[123]단계|중독')
OUT = re.compile(r'구조조정|구조적|구조 개편|지배구조|불구속|불기소|홈플러스|송치|기소|재판|선고|징역|벌금|항소|구형|영장|참사 \d+주기|주기…|추모|신년사|인사\]|토론|조례|예산안|협약|기부|간담회|캠페인|훈련|점검|채용|모집|공연|전시|주가|증시|지원금|보상|특별법|국회|의원|장관|대통령|기획|칼럼|사설|드라마|선수|경기력|\[게시판\]|기록 중단|외교|해외|미국|중국|일본|러시아|우크라|이스라엘|가자|이란|인도|필리핀|태국|베트남|튀르키예')
AREA = '서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split()


def score(t):
    m = re.search(r'(\d+)명 ?(?:사망|숨|심정지)|(?:사망|숨진)\D{0,3}(\d+)명', t); v = 0
    if m or re.search(r'사망|숨져|숨진|심정지', t): v += 5 + min(5, int((m and (m[1] or m[2])) or 1))
    if re.search(r'대응 ?[123]단계|동원령|큰불', t): v += 5
    if re.search(r'부상|중상|경상|다쳐|병원 이송', t): v += 3
    if re.search(r'폭발|붕괴|매몰|고립|누출|실종', t): v += 2
    if re.search(r'대피|진화|구조|화재|불', t): v += 1
    if re.search(r'소방', t): v += 1
    if '인천' in t: v += 4
    return v


def words(t): return {w[:3] for w in re.findall(r'[가-힣A-Za-z0-9]{2,}', re.sub(r'\(.*?\)|\[.*?\]', ' ', t))}


def incidents():
    src = [('뉴시스', 'https://www.newsis.com/RSS/country.xml'), ('뉴시스', 'https://www.newsis.com/RSS/society.xml'), ('경향신문', 'https://www.khan.co.kr/rss/rssdata/society_news.xml')]
    with cf.ThreadPoolExecutor(3) as ex: raw = list(ex.map(lambda a: safe(lambda: get(a[1], lambda s: '<item' in s, n=4)), src))
    if not any(raw): raise RuntimeError('언론사 RSS 를 못 받음')
    L, seen = [], set()
    for (name, _), s in zip(src, raw):
        for x in re.findall(r'(?s)<item.*?</item>', s or ''):
            f = lambda k: (re.search(rf'(?s)<{k}>(.*?)</{k}>', x) or [0, ''])[1].replace('<![CDATA[', '').replace(']]>', '').strip()
            t, u, d = text(f('title')), html.unescape(f('link')), f('pubDate') or f('dc:date')
            try: at = email.utils.parsedate_to_datetime(d) if ',' in d else dt.datetime.fromisoformat(d)
            except Exception: continue
            at = at.astimezone(KST)
            if u in seen or not re.match(r'https://www\.(newsis\.com|khan\.co\.kr)/', u) or not HIT.search(t) or OUT.search(t) or (NOW - at).total_seconds() > 40 * 3600: continue
            seen.add(u); L.append({'t': re.sub(r'\s*[\[(](영상|종합\d*보?|속보|포토)[\])]\s*', '', t), 'd': at.strftime('%Y-%m-%d %H:%M'), 's': name, 'u': u, 'v': score(t)})
    return L


def pick(L):
    """같은 사건은 하나로(제목의 낱말이 셋 넘게 겹치면 같은 사건으로 봄), 큰 사건부터"""
    out = []
    for x in sorted(L, key=lambda x: (-x['v'], x['d'])):
        w = words(x['t']); same = next((o for o in out if len(w & words(o['t'])) >= 3), None)
        if same:
            if x['s'] not in [same['s']] + [a['s'] for a in same.get('also', [])]: same.setdefault('also', []).append({'s': x['s'], 'u': x['u']})
        elif x['v'] >= 2: out.append(x)
    return out[:8]


def safe(f):
    try: return f()
    except Exception as e: print('못 받음:', e, file=sys.stderr); return None


PAIR = ('incheon', 'nation')   # 날마다 한 번 올라오는 두 숫자


def day(d, k):
    """그 숫자의 실적 날짜. 기준 표시가 없는 옛 자료는 없는 것으로 침"""
    x = d.get(k) or {}
    return (x.get('date' if k == 'incheon' else 'day') or '') if x.get('basis') == BASIS else ''


def missing(d, now): return [k for k in PAIR if day(d, k) < str(now.date() - dt.timedelta(1))]


def newer(d, old):
    """앞선 날짜의 숫자가 새 숫자를 덮지 못하게, 둘 가운데 날짜가 늦은 쪽을 둠"""
    return {**d, **{k: old[k] for k in PAIR if day(old, k) > day(d, k)}}


def values(x):
    """받은 시각(at)을 뺀 내용. 이것이 같으면 바뀐 것이 없는 것"""
    if isinstance(x, dict): return {k: values(v) for k, v in x.items() if k != 'at'}
    return [values(v) for v in x] if isinstance(x, list) else x


def collect(old, need=PAIR):
    """한 번 모음. need 에 없는 숫자는 기관 사이트에 묻지 않고 앞의 값을 둠.  → (자료, 하나라도 받았는지)"""
    jobs = [(lambda: incheon(old.get('incheon'))) if 'incheon' in need else None, nation if 'nation' in need else None, press_nfa, press_ic, incidents]
    with cf.ThreadPoolExecutor(5) as ex: a, b, p, q, n = ex.map(lambda f: f and safe(f), jobs)
    at = NOW.strftime('%Y-%m-%dT%H:%M:%S+09:00'); cut = (NOW - dt.timedelta(hours=40)).strftime('%Y-%m-%d %H:%M'); d = {'at': at}
    n0 = old.get('nation')
    if n0 and not n0.get('basis') and n0.get('date'): n0.update(day=str(dt.date.fromisoformat(n0['date']) - dt.timedelta(1)), basis=BASIS)   # 전국 숫자는 예전 자료도 같은 일계라 날짜만 맞춤
    keep = lambda k: old.get(k) if (old.get(k) or {}).get('basis') == BASIS else None   # 기준이 다른 옛 숫자는 이어 쓰지 않음
    d['incheon'] = {'at': at, **a} if a else keep('incheon'); d['nation'] = {**b, 'at': at} if b else keep('nation'); d = newer(d, old)
    if p: d['press'] = sorted(p + (q or [x for x in old.get('press', []) if x['s'] != '소방청']), key=lambda x: x['d'], reverse=True)[:10]
    else: d['press'] = old.get('press', [])
    kept = {x['u']: x for x in old.get('calls', []) if x['d'] >= cut}   # RSS 는 100건만 주므로, 앞서 고른 큰 사건은 40시간 동안 이어서 둠
    if n is not None: d['calls'] = pick(list(({**kept, **{x['u']: x for x in n}}).values()))
    else: d['calls'] = list(kept.values())
    print(at[5:16], '인천', day(d, 'incheon') or '없음', '전국', day(d, 'nation') or '없음', '발표', len(d['press']), '출동', len(d['calls']), flush=True)
    return d, any([a, b, p, n])


def dump(d, path): json.dump(d, open(path, 'w', encoding='utf8'), ensure_ascii=False, indent=1)


def main(path):
    try: old = json.load(open(path, encoding='utf8'))
    except Exception: old = {}
    d, ok = collect(old); dump(d, path)
    return 0 if ok else 1


# ---------- 자동 작업: live 가지에 두기, 아침에 기다리기 ----------
class Live:
    """live 가지를 받아 둔 폴더. 억지로 덮어 올리지(force) 않고 앞의 기록 위에 쌓음"""
    def __init__(self, folder): self.dir = folder; self.path = os.path.join(folder, 'fire.json')

    def git(self, *a):
        try: return subprocess.run(['git', '-C', self.dir, *a], capture_output=True, text=True, timeout=90).returncode == 0
        except subprocess.TimeoutExpired: return False

    def load(self, n=3):
        for i in range(n):
            if self.git('fetch', '-q', '--depth', '1', 'origin', 'live'): self.git('reset', '-q', '--hard', 'FETCH_HEAD'); break
            if i < n - 1: time.sleep(3)
        try: return json.load(open(self.path, encoding='utf8'))
        except Exception: return {}

    def save(self, d, sleep=time.sleep):
        """올림. 그사이 다른 것이 올라와 있으면 그것과 견주어 늦은 날짜를 남기고 다시 올림"""
        for i in range(4):
            dump(d, self.path); self.git('add', 'fire.json')
            self.git('commit', '-qm', f"소방활동 현황 (인천 {day(d, 'incheon') or '없음'} · 전국 {day(d, 'nation') or '없음'})")
            if self.git('push', '-q', 'origin', 'HEAD:refs/heads/live'): return True
            sleep(10); old = self.load(); d = newer(d, old)
            if values(d) == values(old): return True
        raise RuntimeError('live 가지에 올리지 못함')


hm = lambda h, m=0: dt.time(h, m)
WAIT, OPEN, CLOSE = hm(1), hm(6, 10), hm(11)   # 01시부터는 기다리고, 06:10 부터 자주 보고, 11시에는 그만둠(그 뒤는 예약 시각마다 한 번씩)
SLOW, FAST, LIMIT = 30, 12, 300                # 06:10 전 간격, 뒤 간격, 한 작업이 도는 시간(분). GitHub 의 한 작업은 6시간까지


def watch(live, now=lambda: dt.datetime.now(KST), sleep=time.sleep):
    """어제 실적 두 숫자가 다 들어오면 끝. → 'done' 다 들어옴 / 'later' 아침이 아니라 한 번만 봄 / 'more' 시간이 다 되어 다음 작업이 이어야 함 / 'fail' 아무것도 못 받음"""
    global NOW
    begin = now(); some = False
    while True:
        NOW = now(); old = live.load(); d, ok = collect(old, missing(old, NOW)); some = some or ok
        up = True
        if values(d) == values(old): print('  바뀐 것이 없어 올리지 않음', flush=True)
        else:
            try: live.save(d, sleep); print('  올림', flush=True)
            except RuntimeError as e: up = False; print(' ', e, flush=True)
        t = now(); left = missing(d, t)
        if up and not left: return 'done'
        if not WAIT <= t.time() < CLOSE: return 'later' if some and up else 'fail'
        wait = FAST
        if t.time() < OPEN: wait = max(10, min(SLOW, (dt.datetime.combine(t.date(), OPEN, KST) - t).total_seconds() / 60))
        print(f"  아직 없음: {' · '.join({'incheon': '인천', 'nation': '전국'}[k] for k in left) or '올리지 못한 것'}. {wait:.0f}분 뒤에 다시 봄", flush=True); sleep(wait * 60)
        if (now() - begin).total_seconds() >= LIMIT * 60: return 'more'


if __name__ == '__main__':
    if sys.argv[1] != '--watch': sys.exit(main(sys.argv[1]))
    r = watch(Live(sys.argv[2])); print('끝:', r)
    if os.environ.get('GITHUB_OUTPUT'): open(os.environ['GITHUB_OUTPUT'], 'a').write(f'result={r}\n')
    sys.exit(r == 'fail')
