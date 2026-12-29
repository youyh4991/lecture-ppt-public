"""첫 화면의 「소방활동 현황 · 주요 출동 · 주요 발표」 자료를 모아 json 한 파일로 만듦.  python3 fire_live.py <낼 파일>
기관 사이트는 다른 사이트의 화면에서 바로 읽지 못하게 막혀 있어, 이 프로그램이 대신 받아 둠(공개 저장소의 .github/workflows/fire-live.yml 이 30분쯤마다 돌림).
 - 인천: 인천소방본부 첫 화면의 「인천 재난현황」 일계 / 전국: 소방청 첫 화면의 「일일소방활동」
 - 주요 발표: 소방청 보도자료, 인천소방본부 보도자료(최근 30일)
 - 주요 출동: 언론사 RSS(뉴시스 · 경향신문)에서 화재 · 구조 · 사고 제목만 고름. 기사 본문과 사진은 옮기지 않고 제목 · 언론사 · 시각 · 주소만 둠
못 받은 것은 앞서 받아 둔 값을 그대로 두고(받은 시각도 그대로), 지어내지 않음."""
import concurrent.futures as cf, datetime as dt, email.utils, html, json, re, sys, time, urllib.parse, urllib.request
KST = dt.timezone(dt.timedelta(hours=9)); NOW = dt.datetime.now(KST); NFA = 'https://www.nfa.go.kr'; IC = 'https://www.incheon.go.kr'


def get(url, ok, data=None, n=9, wait=11):
    """기관 사이트가 자주 끊겨서 여러 번 받아 봄. ok(글) 이 참이어야 받은 것으로 침"""
    err = None
    for i in range(n):
        try:
            r = urllib.request.Request(url, data=data, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ko'})
            s = urllib.request.urlopen(r, timeout=wait).read().decode('utf8', 'replace')
            if ok(s): return s
            err = '내용이 다름'
        except Exception as e: err = str(e)
        time.sleep(1)
    raise RuntimeError(f'{url} {err}')


def text(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).replace('\ufeff', '').strip()


def incheon():
    d = json.loads(get(IC + '/di/DIFrsttAct/getFrsttActDataStats', lambda s: 'totFireCount' in s, b'frsttClCode='))
    f, r, e, day = d['totFireCount'], d['totStrctCount'], d['totRelifCount'], str(d['jobDte'])
    if not all(isinstance(x, int) and 0 <= x < 20000 for x in (f, r, e)) or f + r + e == 0 or not re.fullmatch(r'20\d{6}', day): raise RuntimeError(f'값이 이상함 {d}')
    return {'date': f'{day[:4]}-{day[4:6]}-{day[6:]}', 'fire': f, 'rescue': r, 'ems': e, 'url': IC + '/119/index'}


def nation():
    rows = json.loads(get(NFA + '/nfa/include/ajax_chart_piedata/index.jsp', lambda s: '전체' in s, b''))
    t = [x for x in rows if x.get('title') == '전체'][-1]; c = [int(x) for x in t['cnt'].split(',')]
    if len(c) != 4 or sum(c) == 0: raise RuntimeError(f'값이 이상함 {t}')
    m = re.search(r'(20\d\d)\D?(\d\d)\D?(\d\d)', str(t.get('created', '')))
    return {'date': '-'.join(m.groups()) if m else '', 'fire': c[0], 'rescue': c[1], 'ems': c[2], 'life': c[3], 'url': NFA + '/nfa/news/firesafe/dailyfire/'}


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
    s = get(IC + '/119/NE030401', lambda s: 'NE030401/' in s, n=6); out = []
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


def main(path):
    try: old = json.load(open(path, encoding='utf8'))
    except Exception: old = {}
    with cf.ThreadPoolExecutor(5) as ex: a, b, p, q, n = ex.map(safe, [incheon, nation, press_nfa, press_ic, incidents])
    at = NOW.strftime('%Y-%m-%dT%H:%M:%S+09:00'); cut = (NOW - dt.timedelta(hours=40)).strftime('%Y-%m-%d %H:%M'); d = {'at': at}
    d['incheon'] = {**a, 'at': at} if a else old.get('incheon'); d['nation'] = {**b, 'at': at} if b else old.get('nation')
    if p: d['press'] = sorted(p + (q or [x for x in old.get('press', []) if x['s'] != '소방청']), key=lambda x: x['d'], reverse=True)[:10]
    else: d['press'] = old.get('press', [])
    keep = {x['u']: x for x in old.get('calls', []) if x['d'] >= cut}   # RSS 는 100건만 주므로, 앞서 고른 큰 사건은 40시간 동안 이어서 둠
    if n is not None: d['calls'] = pick(list(({**keep, **{x['u']: x for x in n}}).values()))
    else: d['calls'] = list(keep.values())
    json.dump(d, open(path, 'w', encoding='utf8'), ensure_ascii=False, indent=1); print('인천', bool(a), '전국', bool(b), '발표', len(d['press']), '출동', len(d['calls']))
    return 0 if any([a, b, p, n]) else 1


if __name__ == '__main__': sys.exit(main(sys.argv[1]))
