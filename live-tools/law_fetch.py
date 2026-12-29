#!/usr/bin/env python3
"""첫 화면 검색의 [법제처] 칸이 쓰는 조문 모음(assets/law/laws.json)을 국가법령정보센터에서 받아 만든다.

쓰는 법:  python3 tools/law_fetch.py [낼 파일]      (기본 assets/law/laws.json, 표준 라이브러리만 씀)
- 앞에 받아 둔 파일이 있으면, 이번에 못 받은 법령은 앞의 것을 그대로 둔다(받은 날도 그대로).
- 시행일이 앞의 것과 같으면 본문을 다시 받지 않는다. 처음부터 다시 받으려면 --all
- 법령을 더하려면 아래 목록에 이름을 정확히 적는다(가운뎃점은 ㆍ). 법률의 시행령 · 시행규칙은 끝에 + 를 붙이면 함께 받는다.
결과: {at, laws: [{n 이름, s 일련번호, ef 시행일, at 받은 날, a: [[조, 가지, 제목, 본문], ...]}]}   본문은 항 · 호 · 목마다 줄바꿈
"""
import concurrent.futures as cf, datetime, html, json, os, re, sys, time, urllib.parse, urllib.request

LAWS = '''소방기본법+
화재의 예방 및 안전관리에 관한 법률+
소방시설 설치 및 관리에 관한 법률+
소방시설공사업법+
위험물안전관리법+
다중이용업소의 안전관리에 관한 특별법+
소방의 화재조사에 관한 법률+
119구조ㆍ구급에 관한 법률+
119긴급신고의 관리 및 운영에 관한 법률+
소방장비관리법+
의용소방대 설치 및 운영에 관한 법률+
소방공무원 보건안전 및 복지 기본법+
소방공무원법
소방공무원임용령
소방공무원임용령 시행규칙
소방공무원 승진임용 규정
소방공무원 교육훈련규정
소방공무원 복무규정
소방공무원 복제 규칙
소방공무원 징계령
긴급구조대응활동 및 현장지휘에 관한 규칙
재난 및 안전관리 기본법+
초고층 및 지하연계 복합건축물 재난관리에 관한 특별법+
응급의료에 관한 법률+
국가공무원법
국가공무원 복무규정
공무원보수규정
공무원수당 등에 관한 규정
공무원 여비 규정
공무원 행동강령
공무원 재해보상법
부정청탁 및 금품등 수수의 금지에 관한 법률+
행정업무의 운영 및 혁신에 관한 규정
공공기관의 정보공개에 관한 법률
개인정보 보호법+
중대재해 처벌 등에 관한 법률+
산업안전보건법
도로교통법
건축법
저작권법'''.split('\n')
SITE = 'https://www.law.go.kr/'


def get(url, tries=9):
    err = None
    for i in range(tries):   # 누리집이 자주 끊겨서 되풀이해 받음
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=10) as r: b = r.read().decode('utf-8', 'replace')
            if len(b) > 1000: return b
            err = '빈 응답'
        except Exception as e: err = e
        time.sleep(.6 + i * .3)
    raise RuntimeError(err)


def clean(s):
    s = re.sub(r'<span class="sfon">.*?</span>', '', s, flags=re.S)   # <개정 …> 표시
    s = html.unescape(re.sub(r'<[^>]+>', '', s)).replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def articles(page):
    out = []
    for m in re.finditer(r'<div class="lawcon">(.*?)</div>', page, re.S):
        body = m.group(1); k = re.search(r'value="(\d+):(\d+):\d+:\d+"', body); lab = re.search(r'<label[^>]*>(.*?)</label>', body, re.S)
        if not k or not lab: continue
        head = clean(lab.group(1)); t = re.match(r'제\d+조(?:의\d+)?\s*\((.*)\)$', head)
        if not t: continue   # 장 제목 · 삭제된 조
        rows = [clean(p) for p in re.findall(r'<p[^>]*>(.*?)</p>', body, re.S)]
        rows = [r for r in rows if r]
        if rows and rows[0].startswith(head): rows[0] = rows[0][len(head):].strip()
        txt = '\n'.join(r for r in rows if r)
        if txt and not re.fullmatch(r'삭제.*', txt): out.append([int(k.group(1)), int(k.group(2)), t.group(1), txt])
    return out


def one(name, old):
    if old and old['at'] == TODAY and '--check' not in sys.argv: return old   # 오늘 이미 확인함 (--check: 그래도 법제처에서 다시 확인)
    p = get(SITE + urllib.parse.quote('법령/' + name))
    f = lambda i: (re.search(r'id="frm_%s\s*"[^>]*value="([^"]*)"' % i, p) or [0, ''])[1]
    seq, ef = f('lsiSeq'), f('efYd')
    if not seq or not ef: raise RuntimeError('법령을 찾지 못함')
    if old and old['s'] == seq and old['ef'] == ef: return dict(old, at=TODAY)
    page = get(SITE + 'LSW/lsInfoR.do?lsiSeq=%s&efYd=%s&chrClsCd=010202&ancYnChk=0&efGubun=Y' % (seq, ef))
    h = re.search(r'<h2[^>]*>(.*?)</h2>', page, re.S); title = clean(h.group(1)) if h else ''
    title = re.sub(r'\s*\(.*?약칭.*$', '', title).strip()
    if title and title.replace(' ', '') != name.replace(' ', ''): raise RuntimeError('다른 법령이 열림: ' + title)
    a = articles(page)
    if len(a) < 3: raise RuntimeError('조문을 읽지 못함 (%d)' % len(a))
    return {'n': name, 's': seq, 'ef': ef, 'at': TODAY, 'a': a}


def main():
    global TODAY
    TODAY = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime('%Y-%m-%d')
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; out = args[0] if args else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/law/laws.json')
    names = []
    for l in LAWS: names += [l[:-1], l[:-1] + ' 시행령', l[:-1] + ' 시행규칙'] if l.endswith('+') else [l]
    prev = {}
    if os.path.isfile(out): prev = {x['n']: x for x in json.load(open(out, encoding='utf-8'))['laws']}
    got, bad = {}, []
    def save():
        laws = [got.get(n) or prev.get(n) for n in names if n in got or n in prev]
        if not laws: sys.exit('하나도 받지 못했습니다')
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        json.dump({'at': max(x['at'] for x in laws), 'laws': laws}, open(out + '.tmp', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(out + '.tmp', out)
        return laws
    with cf.ThreadPoolExecutor(8) as ex:
        jobs = {ex.submit(one, n, None if '--all' in sys.argv else prev.get(n)): n for n in names}
        for j in cf.as_completed(jobs):
            n = jobs[j]
            try: got[n] = j.result(); save()   # 받는 대로 저장: 도중에 멈춰도 이어서 받을 수 있음
            except Exception as e:
                bad.append('%s: %s%s' % (n, e, ' (앞의 것을 둠)' if n in prev else ''))
                if n in prev: got[n] = prev[n]
    laws = save()
    print('법제처에서 확인한 법령 %d개' % (len(got) - sum(1 for b in bad if '앞의 것을 둠' in b)))
    print('법령 %d개, 조문 %d개, %.1fMB' % (len(laws), sum(len(x['a']) for x in laws), os.path.getsize(out) / 1e6))
    for b in sorted(bad): print('  못 받음 ' + b)


if __name__ == '__main__': main()
