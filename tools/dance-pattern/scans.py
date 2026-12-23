"""FIVE BRITISH TEST DANCES FROM SCANNED DIAGRAMS — 23/12/2026.

The Novice Foxtrot, Golden Skaters Waltz, Festival Cha Cha, Riverside Rhumba and Festival
Quickstep are not in any rulebook that draws them as vectors. Each is an image, and each
image draws every step as its own stroke, so the strokes are found (raster.py's skeleton)
and matched to the steps BY EYE: `order` lists, step by step, a pixel on that step's stroke.
A step the scan breaks in two lists two.

`centre` is the middle of the ice in the image: the point half way between where the pattern
starts and where its repeat starts, since the second half is the first turned through 180
degrees. `half` is the pixels to the side and end barriers. The Novice Foxtrot and Golden
Skaters Waltz are drawn on a rink outline. The other three are drawn on the two axes alone, so
their size is chosen: the widest lobe 12.5 m out and the ends 27 m, like the two that are drawn,
and the record says `fitted`.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from raster import order_skeleton

SOLO = 'sources/bis/BIS Solo Ice Dance National Criteria 2627 Update Nov26.pdf'
B = "British Ice Skating's National Solo Dance Criteria 2026/27, page "
SCANS = {
 'novice-foxtrot': dict(img=(SOLO, 12), scale=2, thr=130, source=B + '12', centre=(434, 763), half=(428, 757), join=True, start=(670, 1465),
   order=[[(739,1440)],[(787,1366)],[(755,1226)],[(606,1170)],[(540,1092)],[(568,944)],[(724,887)],[(788,811)],[(757,654)],
     [(613,602)],[(548,527)],[(580,371)],[(736,315)],[(768,198)],[(736,103),(613,92)],[(557,233)],[(454,294)],[(332,253)]]),
 'golden-skaters-waltz': dict(img=(SOLO, 14), scale=2, thr=150, source=B + '14', centre=(553, 805), half=(468, 698),
   order=[[(899,1372)],[(923,1309)],[(884,1224)],[(765,1198)],[(674,1114)],[(692,956)],[(888,846)],[(917,694)],[(764,568)],[(928,379)],
     [(880,232)],[(818,191)],[(711,218)],[(536,364)],[(408,244)],[(307,173)]]),
 'festival-cha-cha': dict(img=(SOLO, 15), scale=4, thr=140, source=B + '15', fitted=(207, 531), centre=(1443, 636), trim={11: 0.3},
   order=[[(1416,1155)],[(1520,1143)],[(1588,1137)],[(1630,1117)],[(1635,1048)],[(1558,931)],[(1610,835)],[(1627,786)],[(1602,722)],[(1549,666)],[(1519,639)],
     [(1529,568)],[(1596,499)],[(1588,432)],[(1614,389)],[(1578,282)],[(1641,161)],[(1570,111)]]),
 'riverside-rhumba': dict(img=('sources/isa-au/C-Riverside-Rhumba.pdf', 2), scale=2, thr=150, source="Ice Skating Australia's Riverside Rhumba sheet",
   fitted=(390, 632), centre=(626, 766),
   order=[[(937,1397)],[(1007,1321)],[(993,1237)],[(906,1174)],[(817,1168)],[(748,1027)],[(862,953)],[(915,979)],[(1013,892)],[(933,788)],[(877,796)],[(813,732)],
     [(811,656)],[(789,610)],[(779,537)],[(921,380)],[(945,225)],[(933,174)],[(798,136)],[(704,238)],[(663,264)],[(537,279)],[(425,185)],[(387,142)]]),
 'festival-quickstep': dict(img='sources/other/festival-quickstep-diagram.jpg', scale=3, thr=140,
   source="the dance's own sheet, kept by the Skate Dance Diagrams archive", fitted=(496, 1061), centre=(704, 1264),
   order=[[(1087,594)],[(1188,438)],[(1123,314)],[(1046,231)],[(954,241)],[(854,289)],[(745,232)],[(622,204)],[(527,218)],[(442,215)],[(351,271)],[(247,327)],[(202,541)],
     [(368,728)],[(444,785)],[(531,978)],[(410,1183)],[(377,1275)],[(371,1398)],[(388,1547)],[(380,1633)],[(336,1759)]]),
}


def image(src):
    if isinstance(src, str): return Image.open(src).convert('L')
    import pymupdf
    d = pymupdf.open(src[0]); p = d[src[1] - 1]
    x = max(p.get_images(full=True), key=lambda im: im[2] * im[3])[0]
    px = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.Pixmap(d, x))
    return Image.frombytes('RGB', (px.width, px.height), px.samples).convert('L')


def scanned(slug, linepath, anchor, f2):
    import yaml
    S = SCANS[slug]
    im = image(S['img']); im = im.resize((im.width * S['scale'], im.height * S['scale']), Image.LANCZOS)
    lab, _ = ndi.label(np.array(im) < S['thr'], structure=np.ones((3, 3)))
    cx, cy = S['centre']; hx, hy = S.get('half') or S['fitted']
    ax, ay = (15, 30) if 'half' in S else (12.5, 27)
    m = lambda P: np.stack([(cy - P[:, 1]) * ay / hy, (P[:, 0] - cx) * ax / hx], 1)
    ys, xs = np.nonzero(lab)
    pieces, dist, used = [], [], []
    for seeds in S['order']:
        part = []
        for x, y in seeds:
            d = np.hypot(xs - x, ys - y); i = int(d.argmin()); dist.append(float(d[i]))
            used.append(int(lab[ys[i], xs[i]])); part.append(order_skeleton(lab == used[-1]))
        P = part[0]
        for Q in part[1:]:
            _, a, b = min((np.linalg.norm(P[a] - Q[b]), a, b) for a in (0, -1) for b in (0, -1))
            P = np.vstack([P if a == -1 else P[::-1], Q if b == 0 else Q[::-1]])
        pieces.append(m(P))
    # every seed on ink, and no stroke given to two steps
    assert max(dist) < 12 and len(set(used)) == len(used), (slug, max(dist), len(used) - len(set(used)))
    near = lambda P, q: min(np.linalg.norm(P[0] - q), np.linalg.norm(P[-1] - q))
    if near(pieces[1], pieces[0][0]) < near(pieces[1], pieces[0][-1]): pieces[0] = pieces[0][::-1]
    for i in range(1, len(pieces)):
        e = pieces[i-1][-1]
        if np.linalg.norm(pieces[i][-1] - e) < np.linalg.norm(pieces[i][0] - e): pieces[i] = pieces[i][::-1]
    for n, f in S.get('trim', {}).items():   # the end of a stroke that runs into a ruled line
        pieces[n-1] = pieces[n-1][:int(len(pieces[n-1]) * (1 - f))]
    if S.get('start'): pieces[0] = np.vstack([m(np.array([S['start']], float)), pieces[0]])   # the start line, where the scan is faint
    if S.get('join'):
        # a faint scan loses the ends of its strokes: each runs on to near the middle of the gap
        for i in range(len(pieces) - 1):
            a, b = pieces[i][-1].copy(), pieces[i+1][0].copy(); g = b - a; L = np.linalg.norm(g)
            if L > 0.5:
                k = 0.5 - 0.12 / L
                pieces[i] = np.vstack([pieces[i], a + g * k]); pieces[i+1] = np.vstack([b - g * k, pieces[i+1]])
    D = yaml.safe_load(open(f'src/data/elements/{slug}.md').read().split('---')[1])['dance']
    codes = [s['edge'] for s in D['steps']] if D.get('steps') else [r['lead'] for r in D['chart']]
    assert len(codes) == len(pieces), (slug, len(codes), len(pieces))
    gaps = [float(np.linalg.norm(pieces[i][-1] - pieces[i+1][0])) for i in range(len(pieces) - 1)]
    rep = float(np.linalg.norm(pieces[-1][-1] + pieces[0][0]))
    # which way each stroke bends, against the edge its step names: a left outside and a
    # right inside forward edge both curve to the left, and the other way about
    wrong = []
    for k, (P, c) in enumerate(zip(pieces, codes)):
        import re
        e = re.search(r'([LR])([FB])(O|I)(?![OI3])', c)
        if not e: continue
        a, b, z = P[0], P[len(P)//2], P[-1]
        turn = (b[0]-a[0])*(z[1]-b[1]) - (b[1]-a[1])*(z[0]-b[0])   # +y is to the right of travel
        left = (e[1] == 'L') == (e[3] == 'O')
        if e[2] == 'B': left = not left
        sag = abs(turn) / (np.linalg.norm(z - a) + 1e-9)
        if sag > 0.12 and (turn < 0) != left: wrong.append(f'{k+1} {c}')
    print(f'  {slug}: widest gap {max(gaps):.2f} m, the repeat starts {rep:.2f} m from the end, bends against its edge: {", ".join(wrong) or "none"}')
    out = {'source': S['source'], 'measured': 'raster', 'circuit': 'half',
           'steps': [{'n': str(k+1), 'label': codes[k], 'd': linepath(P), 'at': anchor(P)} for k, P in enumerate(pieces)],
           'check': {'method': 'strokes matched to steps by eye (scans.py)', 'maxGap': f2(max(gaps)), 'repeatGap': f2(rep)}}
    if 'fitted' in S: out['fitted'] = True
    return out


"""TWO MORE BRITISH DANCES — 23/12/2026, both from sheets Martyn found the archive for.

The British Waltz sheet (NISA's Ice Dance Manual, 1998) draws the lobes up a straight line,
each partner in a column of their own, every step a separate stroke. It shows no barrier and
not how the lobes go round the ends, so they are laid along one side at a chosen length and
the caption says both.

The 22 Step is one circuit with the two partners' strokes crossing each other, so the follow's
line, the thin one, is read off by eye in the diagram's own pixels and joined by a curve. It
draws no barrier. Its scale is the same both ways, which keeps the shape drawn, and is set so
the widest step is 12.5 m from the midline. That makes a lap of about 80 m; a skater filmed in it
covers the 9 m between two of the rink's lines in 1.75 s and a lap in 14.6 s, which is 75 m."""
BRITISH = {
 'lead': (513, [(1000, 1985), (888, 1873), (827, 1792), (905, 1657), (1120, 1592), (1256, 1508), (1272, 1336), (1151, 1151), (948, 1100), (863, 994), (932, 844), (1155, 747), (1284, 668), (1293, 534)]),
 'follow': (165, [(298, 1998), (189, 1877), (134, 1793), (214, 1666), (416, 1595), (548, 1507), (574, 1366), (459, 1160), (245, 1107), (148, 994), (220, 852), (448, 759), (575, 673), (562, 531)]),
}


def codes_of(slug):
    import yaml
    return yaml.safe_load(open(f'src/data/elements/{slug}.md').read().split('---')[1])['dance']['chart']


def bends(P, c):
    """False where a stroke curves against the edge its step names."""
    import re
    e = re.search(r'([LR])([FB])(O|I)(?![OI3])', c)
    if not e: return True
    a, b, z = P[0], P[len(P)//2], P[-1]
    turn = (b[0]-a[0])*(z[1]-b[1]) - (b[1]-a[1])*(z[0]-b[0])
    left = (e[1] == 'L') == (e[3] == 'O')
    if e[2] == 'B': left = not left
    return abs(turn) / (np.linalg.norm(z - a) + 1e-9) <= 0.12 or (turn < 0) == left


def report(slug, who, pieces, codes, f2):
    gaps = [float(np.linalg.norm(pieces[i][-1] - pieces[i+1][0])) for i in range(len(pieces) - 1)]
    wrong = [f'{i+1} {c}' for i, (P, c) in enumerate(zip(pieces, codes)) if not bends(P, c)]
    print(f'  {slug}, {who}: widest gap {max(gaps):.2f} m, bends against its edge: {", ".join(wrong) or "none"}')
    return {'method': 'by eye (scans.py)', 'maxGap': f2(max(gaps))}


def british_waltz(linepath, anchor, f2):
    im = Image.open('sources/other/british-waltz-pattern.png').convert('L').resize((1742, 2400), Image.LANCZOS)
    lab, _ = ndi.label(np.array(im) < 140, structure=np.ones((3, 3)))
    chart, out = codes_of('british-waltz'), {}
    k = 48 / 882
    for who, (axis, pts) in BRITISH.items():
        m = lambda P: np.stack([(593 - P[:, 1] / 2) * k, 6.3 + (P[:, 0] / 2 - axis) * k], 1)
        ids = [int(lab[y, x]) for x, y in pts]
        assert 0 not in ids and len(set(ids)) == 14, who
        pieces = []
        for i, c in enumerate(ids):
            P = order_skeleton(lab == c)
            if i == 0: P = P[P[:, 1] < 2058]          # the ruled start line runs into step 1
            if P[0][1] < P[-1][1]: P = P[::-1]        # every step travels up the page
            pieces.append(m(P))
        codes = [r[who] for r in chart]
        out[who] = ([{'n': str(i+1), 'label': c, 'd': linepath(P), 'at': anchor(P)} for i, (P, c) in enumerate(zip(pieces, codes))],
                    report('british-waltz', who, pieces, codes, f2))
    src = "the National Ice Skating Association's Ice Dance Manual, 1998"
    return {'source': src, 'measured': 'raster', 'circuit': 'side', 'fitted': True,
            'note': 'The sheet sets the lobes out along a straight line, so how they bend round the ends of the rink is not shown.',
            'steps': out['lead'][0], 'check': out['lead'][1], 'follow': {'source': src, 'steps': out['follow'][0], 'check': out['follow'][1]}}


TWENTY_TWO = [
 [(537,652),(556,639),(576,617)], [(589,599),(602,578),(612,557)], [(611,545),(618,515),(619,490),(614,455),(603,430),(584,406)],
 [(588,401),(574,375),(567,345),(567,325),(572,303),(582,282),(600,266),(626,250)], [(622,241),(634,220),(641,197),(641,180),(634,157)],
 [(624,163),(612,137),(594,112)], [(584,116),(570,98),(550,84),(525,74),(503,70),(488,71)], [(470,66),(450,59),(430,56),(409,55)],
 [(407,50),(390,47),(370,47),(351,49)], [(349,55),(332,53),(310,55),(285,61),(262,70),(241,81),(225,94),(211,106)],
 [(208,100),(190,109),(172,126),(160,141),(156,153)], [(157,155),(140,164),(122,182),(109,202),(100,224)], [(105,226),(95,250),(87,273),(83,301)],
 [(85,303),(80,330),(77,357),(77,375)], [(81,378),(82,410),(88,451)], [(91,447),(98,473),(109,498)], [(123,499),(131,522),(144,544),(159,563),(174,578)],
 [(181,583),(200,602),(219,617)], [(218,620),(240,637),(260,647),(280,655)], [(282,660),(305,669),(335,677),(352,681)], [(360,686),(376,685),(400,687),(424,685)],
 [(431,695),(455,692),(490,684),(515,674),(538,656)]]


def twenty_two_step(linepath, anchor, f2):
    from scipy.interpolate import splprep, splev
    ink = np.array(Image.open('sources/other/twenty-two-step-diagram.gif').convert('L')) < 150
    ys, xs = np.nonzero(ink); k = 12.5 / 301
    codes = [r['follow'] for r in codes_of('twenty-two-step')]
    pieces, off = [], []
    for pts in TWENTY_TWO:
        Q = np.array(pts, float)
        t, _ = splprep(Q.T, s=len(Q) * 0.6, k=min(3, len(Q) - 1)); P = np.stack(splev(np.linspace(0, 1, 24), t), 1)
        off += [float(np.hypot(xs - x, ys - y).min()) for x, y in P]
        pieces.append(np.stack([(371 - P[:, 1]) * k, (P[:, 0] - 378) * k], 1))
    print(f'  twenty-two-step: the curves lie {np.mean(off):.1f} px from ink on average, {max(off):.1f} at most, of {k*100:.0f} cm each')
    assert max(off) < 4
    return {'source': "the dance's own sheet, kept by the Skate Dance Diagrams archive", 'measured': 'raster', 'circuit': 'full', 'fitted': True,
            'steps': [{'n': str(i+1), 'label': c, 'd': linepath(P), 'at': anchor(P)} for i, (P, c) in enumerate(zip(pieces, codes))],
            'check': report('twenty-two-step', 'follow', pieces, codes, f2)}
