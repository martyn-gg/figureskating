"""Measure the pattern-dance diagrams into sources/withheld-patterns/<slug>.json.

NOT INTO THE SITE since 28/12/2026: the patterns are withheld until the governing bodies
whose diagrams they are measured from give permission (components/DancePattern.astro).

Run from the repository root:  python3 tools/dance-pattern/gen.py
Needs pymupdf, numpy, scipy, scikit-image, networkx and Pillow, and the PDFs in
sources/ (not in git; sources/*/MANIFEST.md says where each came from).

THE PATTERN is U.S. Figure Skating's. Its rulebook draws the diagrams as vectors, so
each step is the rulebook's own Bezier curve, mapped onto a 60 x 30 m rink
(extract.py), and filed under the step whose label sits nearest, one stroke to one
label. A step drawn in two strokes (an arc broken at its beat numeral) has the
unlabelled stroke folded into whichever neighbour it continues.

THE CROSS-CHECK is Skate Canada's. Its diagrams are raster images, so the same
dances are traced from the pixels (raster.py), a stroke the drawing joins to the
next is split at the corner between them, and the two are compared step by step
after fitting a scale along and across the rink: the two bodies draw the same
pattern at different sizes, and the scale is recorded with the result.

Each file also records what tools/dance.mjs holds it to: the largest gap between
consecutive steps, how far the diagram's own second half sits from the first
turned through 180 degrees, and the beat numeral printed beside each step.
"""
import json, re, os, numpy as np, sys
sys.path.insert(0, 'tools/dance-pattern')
import pymupdf
from extract import extract, best, page_geometry, pts, bez
from raster import digitise_labelled
RB = 'sources/usfs/2026-27_Rulebook.pdf'
f2 = lambda v: float(f'{v:.2f}')

def bezpath(segs):
    """Cubic Beziers as an SVG path; a new subpath where one stroke ends short of the
    next (a step the diagram draws in two pieces)."""
    d = ''; cur = None
    for a, b, c, e in segs:
        a = np.array(a)
        if cur is None or np.linalg.norm(a - cur) > 0.02:
            d += f' M{f2(a[0])} {f2(a[1])}'
        d += f' C{f2(b[0])} {f2(b[1])} {f2(c[0])} {f2(c[1])} {f2(e[0])} {f2(e[1])}'
        cur = np.array(e)
    return d.strip()

def smooth(P, w=3):
    if len(P) < 2*w+1: return P
    k = np.ones(2*w+1)/(2*w+1)
    Q = np.stack([np.convolve(np.pad(P[:, i], w, mode='edge'), k, 'valid') for i in (0, 1)], 1)
    Q[0], Q[-1] = P[0], P[-1]; return Q

def rdp(P, eps):
    if len(P) < 3: return P
    a, b = P[0], P[-1]; u = b - a; L = np.linalg.norm(u) + 1e-12
    d = np.abs(u[0]*(P[:, 1]-a[1]) - u[1]*(P[:, 0]-a[0])) / L
    i = int(np.argmax(d))
    if d[i] > eps: return np.vstack([rdp(P[:i+1], eps)[:-1], rdp(P[i:], eps)])
    return np.vstack([a, b])

def linepath(P):
    P = rdp(smooth(P), 0.04)
    return 'M' + ' L'.join(f'{f2(x)} {f2(y)}' for x, y in P)

def kink(P):
    """Split a polyline where two steps that touch meet: the sharpest turn."""
    Q = smooth(P, 2); v = np.diff(Q, axis=0); ang = np.arctan2(v[:, 1], v[:, 0])
    w = 4; best, bi = 0, None
    for i in range(w, len(ang) - w):
        d = abs((ang[i+w-1] - ang[i-w] + np.pi) % (2*np.pi) - np.pi)
        if d > best: best, bi = d, i
    return P[:bi+1], P[bi:], np.degrees(best)

def partners(page, own=None):
    p = pymupdf.open(RB)[page-1]; D = p.get_drawings()
    out = []
    strokes, labels, beats, ratio = page_geometry(RB, page)
    fills = [d for d in D if d['type'] == 'f' and d['rect'].width > 200]
    rink = max(fills, key=lambda d: d['rect'].width*d['rect'].height)['rect']
    cx, cy = (rink.x0+rink.x1)/2, (rink.y0+rink.y1)/2; sx, sy = 15/(rink.width/2), 30/(rink.height/2)
    m = lambda pt: np.array([(cy-pt.y)*sy, (pt.x-cx)*sx])
    for d in D:
        if d['type'] != 's' or not d.get('color') or max(d['color']) > 0.5: continue
        if (d.get('dashes') or '[] 0') == '[] 0' or all(it[0] == 'l' for it in d['items']): continue
        segs = []
        for it in d['items']:
            if it[0] == 'c': segs.append([m(it[1]), m(it[2]), m(it[3]), m(it[4])])
            elif it[0] == 'l': a, b = m(it[1]), m(it[2]); segs.append([a, a+(b-a)/3, a+2*(b-a)/3, b])
        if own is not None:
            # a half-circuit diagram dashes the option on both halves; keep the one
            # beside the labelled steps, since the drawing turns those for the repeat
            Q = np.vstack([bez(*map(np.array, g)) for g in segs])
            near = min(np.sqrt(((own - q)**2).sum(1)).min() for q in Q)
            far = min(np.sqrt(((-own - q)**2).sum(1)).min() for q in Q)
            if far < near: continue
        out.append(bezpath(segs))
    return out

def anchor(P, off=1.6):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    i = int(np.searchsorted(d, d[-1]/2)); i = min(max(i, 1), len(P)-2)
    t = P[i+1] - P[i-1]; t = t/np.linalg.norm(t); n = np.array([-t[1], t[0]])
    if np.dot(n, P[i]) < 0: n = -n
    q = P[i] + n*off
    return [f2(q[0]), f2(q[1])]

def chart_of(slug):
    fm = open(f'src/data/elements/{slug}.md').read().split('---')[1]
    import yaml
    D = yaml.safe_load(fm)['dance']
    return D.get('chart')

def same_steps(slug):
    import yaml
    return yaml.safe_load(open(f'src/data/elements/{slug}.md').read().split('---')[1])['dance'].get('sameSteps', False)

def partners_differ(slug):
    import yaml
    D = yaml.safe_load(open(f'src/data/elements/{slug}.md').read().split('---')[1])['dance']
    rows = D.get('chart') or []
    return (not D.get('sameSteps')) and any(r.get('follow') and r.get('follow') != r.get('lead') for r in rows)

def steps_of(R):
    out = []
    for s in R['steps']:
        if s.get('point'):
            # a hop or a toe pick: no tracing, a mark where it happens
            q = np.array(s['segs'][0][0]); n = q / (np.linalg.norm(q) + 1e-9)
            out.append({'n': s['n'], 'label': s['text'], 'd': '', 'point': [f2(q[0]), f2(q[1])],
                        'at': [f2(q[0] + n[0] * 1.6), f2(q[1] + n[1] * 1.6)]})
        else:
            out.append({'n': s['n'], 'label': s['text'], 'd': bezpath(s['segs']), 'at': anchor(pts(s['segs']))})
    return out

def checks(R, slug, chart, circuit, beats_ok):
    return {'method': R['method'], 'diagramFitsTurnedOrDrawn': f2(R['repeat']['maxDev']),
            'maxGap': f2(max(R['gaps'])), 'maxLabelDistance': f2(max(s['labelDist'] for s in R['steps'])),
            # where one diagram numbers both partners' steps, their beat numerals
            # crowd each other and cannot be told apart: none are recorded
            'beats': [[n, v] for n, v, _ in R['beats']] if beats_ok else []}

def usfs(slug, page, label, dashed=None, follow_page=None):
    chart = chart_of(slug)
    R, scores = best(RB, page, chart)
    circuit = R['circuit']
    rec = {'source': f'U.S. Figure Skating 2026-27 Rulebook, {label}', 'measured': 'vector', 'circuit': circuit,
           'steps': steps_of(R)}
    if dashed:
        pp = partners(page, np.vstack([pts(s['segs']) for s in R['steps']]) if circuit == 'half' else None)
        if pp: rec['dashed'] = {'is': dashed, 'd': pp}
    # A STEP WHOSE START IS DRAWN ONLY DASHED (17/12/2026, the Golden Waltz's 26c, both of
    # whose options the diagram dashes where it leaves 26a): the dashed stroke nearest the
    # step's start is joined to the front of it, so the step runs on from the one before.
    if slug in JOIN_DASHED and rec.get('dashed'):
        n = JOIN_DASHED[slug]; i = [x['n'] for x in rec['steps']].index(n)
        prev_end = np.array([float(v) for v in re.findall(r'-?[\d.]+', rec['steps'][i-1]['d'])[-2:]])
        first = lambda d: np.array([float(v) for v in re.findall(r'-?[\d.]+', d)[:2]])
        last = lambda d: np.array([float(v) for v in re.findall(r'-?[\d.]+', d)[-2:]])
        best_d = min(rec['dashed']['d'], key=lambda d: min(np.linalg.norm(first(d) - prev_end), np.linalg.norm(last(d) - prev_end)))
        rec['steps'][i]['d'] = best_d + ' ' + rec['steps'][i]['d']
    both_numbered = chart and not same_steps(slug) and circuit == 'half'
    rec['check'] = checks(R, slug, chart, circuit, not both_numbered)
    # THE FOLLOW. Where the partners skate different steps, the follow's are read
    # too: off the follow's own diagram where the rulebook gives one, or off the
    # half of a shared diagram that carries the follow's numbers. A follow skates
    # beside the lead, so the follow's sequence is placed where the lead's is.
    if partners_differ(slug):
        fp = follow_page or page
        try:
            F, _ = best(RB, fp, chart, who='follow')
        except Exception:
            F = None
        order = [str(r['n']) for r in chart if r.get('follow')]
        good = F is not None and [s['n'] for s in F['steps']] == order and max(F['gaps']) <= 2.5 \
            and max(s['labelDist'] for s in F['steps']) <= 2.0 and F['repeat']['maxDev'] <= 2.5
        # (the last test is looser than a lead's: a stroke only the lead skates sits
        # off the follow's path, and that is the diagram, not a misreading)
        if good:
            l0 = np.array(R['steps'][0]['segs'][0][0]); f0 = np.array(F['steps'][0]['segs'][0][0])
            if F['circuit'] == 'half' and np.linalg.norm(-f0 - l0) < np.linalg.norm(f0 - l0):
                for o in F['steps']: o['segs'] = [[-np.array(q) for q in sg] for sg in o['segs']]
            flabel = f'page {pymupdf.open(RB)[fp-1].get_text().split(chr(10))[0]}' + (", the follow's diagram" if follow_page else '')
            rec['follow'] = {'source': f'U.S. Figure Skating 2026-27 Rulebook, {flabel}', 'steps': steps_of(F),
                             'check': checks(F, slug, chart, F['circuit'], not both_numbered)}
        else:
            print(f'  {slug}: the follow\'s steps do not read cleanly yet; lead only')
    return rec

SC = 'sources/skate-canada/Pattern-Dance-Competition-Technical-Requirements-2025.pdf'
SC_PAGE = {'canasta': 3, 'fiesta': 6, 'dutch': 2, 'baby': 4}

def sc_image(img):
    """The diagram is a raster image inside Skate Canada's PDF; take it out whole."""
    out = f'tools/dance-pattern/sc-{img}.png'
    if not os.path.exists(out):
        d = pymupdf.open(SC); p = d[SC_PAGE[img] - 1]
        xref = [im for im in p.get_images(full=True) if im[2] > 300][0][0]
        pymupdf.Pixmap(d, xref).save(out)
    return out

def skate_canada(slug, img, sp, rp, labels, splits, circuit, label):
    S, rest, _, _ = digitise_labelled(sc_image(img), sp, rp)
    pieces = []
    for i, P in enumerate(S):
        if i in splits:
            a, b, deg = kink(P); pieces += [a, b]; print(f'  {slug}: piece {i} split at a {deg:.0f} degree turn')
        else: pieces.append(P)
    assert len(pieces) == len(labels), (slug, len(pieces), len(labels))
    steps = [{'n': str(k+1), 'label': labels[k], 'd': linepath(P), 'at': anchor(P)} for k, P in enumerate(pieces)]
    gaps = [np.linalg.norm(pieces[i][-1] - pieces[i+1][0]) for i in range(len(pieces)-1)]
    return {'source': f'Skate Canada, Pattern Dance Competition Technical Requirements (12/06/2025), {label}',
            'measured': 'raster', 'circuit': circuit, 'steps': steps, 'check': {'maxGap': f2(max(gaps))}}

def cha_cha(page, label):
    """The Cha Cha by hand. Its step 7 is a slalom on both blades, which the diagram
    draws as two tracks side by side, and the right track runs unbroken from step 6
    through the slalom into step 8, so no reading that gives each step its own
    stroke can find the boundaries. They are found here instead, from the drawing:
    step 7 starts where the second track starts (where the other foot goes down),
    and the slalom gives way to step 8 at its share of the track by beats, 4 to
    1.5, because the rulebook draws each step's length in proportion to its beats
    (DD 1.02). Steps 7 and 8 are drawn as both tracks; every other step is one
    stroke, taken in the order the path runs."""
    S, labels, beats, _ = page_geometry(RB, page)
    P = {i: pts(s) for i, s in enumerate(S)}
    def run(i, rev=False): return P[i][::-1] if rev else P[i]
    def arclen(Q): return np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    def cut_at(Q, k): return Q[:k+1], Q[k:]
    right, left = P[20][::-1], P[13]          # both run up the rink from their start
    # step 6 | step 7: where the second track begins
    a = int(np.argmin(np.linalg.norm(right - left[0], axis=1)))
    six, rest = cut_at(right, a)
    # step 7 | step 8: by beats along what remains, 4 of 5.5
    L = arclen(rest); b = int(np.searchsorted(L, L[-1] * 4 / 5.5))
    r7, r8 = cut_at(rest, b)
    bl = int(np.argmin(np.linalg.norm(left - rest[b], axis=1)))
    l7, l8 = cut_at(left, bl)
    order = [(15, True), (16, True), (17, True), (18, True), (19, True), None, None, None,
             (21, True), (22, True), (23, True), (24, True), (12, True), (1, True)]
    pieces = []
    for k, o in enumerate(order):
        if k == 5: pieces.append([six])
        elif k == 6: pieces.append([r7, l7])
        elif k == 7: pieces.append([l8, r8])
        else: pieces.append([run(*o)])
    texts = {l['n']: l['text'] for l in labels}
    steps = []
    for k, parts in enumerate(pieces):
        n = str(k + 1)
        d = ' '.join(linepath(Q) for Q in parts)
        steps.append({'n': n, 'label': texts.get(n, ''), 'd': d, 'at': anchor(np.vstack(parts))})
    ends = [(parts[0][0], parts[-1][-1]) for parts in pieces]
    gaps = [float(np.linalg.norm(ends[i][1] - ends[i+1][0])) for i in range(len(ends) - 1)]
    for i, g in enumerate(gaps):
        assert g < 2.5, f'cha-cha: steps {i+1} and {i+2} are {g:.1f} m apart'
    return {'source': f'U.S. Figure Skating 2026-27 Rulebook, {label}', 'measured': 'vector', 'circuit': 'half',
            'steps': steps, 'check': {'method': 'by hand (see cha_cha)', 'maxGap': f2(max(gaps)), 'beats': []}}

def finnstep():
    """The Finnstep by hand, both partners (23/12/2026). Seventy steps, most of them half a
    beat long, on one circuit: the labels sit nearer other steps' strokes than their own, and
    nine of the steps are danced on the spot, which no reader of tracings can place. So each
    step is given its strokes by their number on the page, read off a picture of the page with
    the strokes numbered. The toe steps are the diagram's own black dots, and steps 34 to 42
    are points where the slide stops."""
    chart = chart_of('finnstep')
    def read(page, who, order):
        S, _, _, _ = page_geometry(RB, page)
        D = pymupdf.open(RB)[page-1].get_drawings()
        fills = [d for d in D if d['type'] == 'f' and d['rect'].width > 200]
        rink = max(fills, key=lambda d: d['rect'].width*d['rect'].height)['rect']
        m = lambda q: np.array([((rink.y0+rink.y1)/2-q.y)*60/rink.height, (q.x-(rink.x0+rink.x1)/2)*30/rink.width])
        dots = [m((d['rect'].tl+d['rect'].br)/2) for d in D if d['type'] == 'f' and d.get('fill') and max(d['fill']) < 0.4
                and 2 < d['rect'].width < 7 and abs(d['rect'].width-d['rect'].height) < 0.3]
        rows = [r for r in chart if r.get(who)]
        assert sorted(k for k in order) == sorted(str(r['n']) for r in rows if str(r['n']) in order), 'a step number the chart does not have'
        flip = lambda segs: [[g[3], g[2], g[1], g[0]] for g in reversed(segs)]
        ends = lambda segs: (np.array(segs[0][0]), np.array(segs[-1][3]))
        flat = [i for v in order.values() for i in v]
        assert len(flat) == len(set(flat)), 'a stroke given to two steps'
        out, cur, stop = [], ends(S[order['1'][0]])[1], None
        a, b = ends(S[order['1'][0]]); two = S[order['2'][0]]
        cur = a if min(np.linalg.norm(q-b) for q in ends(two)) < min(np.linalg.norm(q-a) for q in ends(two)) else b
        for r in rows:
            n = str(r['n'])
            if n in order:
                segs = []
                for i in order[n]:
                    g = S[i]; a, b = ends(g)
                    g = g if np.linalg.norm(a-cur) <= np.linalg.norm(b-cur) else flip(g)
                    segs += g; cur = ends(g)[1]
                out.append({'n': n, 'text': r[who], 'segs': segs, 'labelDist': 0.0})
            else:
                on_spot = 34 <= int(re.match(r'\d+', n).group()) <= 43
                q = cur if on_spot else min(dots, key=lambda q: np.linalg.norm(q-cur))
                if not on_spot: dots = [d for d in dots if np.linalg.norm(d-q) > 0.1]; cur = q
                out.append({'n': n, 'text': r[who], 'segs': [[q, q, q, q]], 'point': True, 'labelDist': 0.0})
        gaps = [float(np.linalg.norm(np.array(out[i]['segs'][-1][3]) - np.array(out[i+1]['segs'][0][0]))) for i in range(len(out)-1)]
        unused = sorted(set(range(len(S))) - set(flat))
        print(f'  finnstep, {who}: widest gap {max(gaps):.2f} m at step {out[int(np.argmax(gaps))]["n"]}, strokes left over {unused}')
        done = steps_of({'steps': out})
        # ten steps on one spot: one number for them all, "34-43", on the first
        for x in done:
            k = int(re.match(r'\d+', x['n']).group())
            if 34 <= k <= 43: x['tag'] = '34\u201343' if x['n'] == '34' else ''
        return done, {'method': 'by hand (see finnstep)', 'maxGap': f2(max(gaps)), 'beats': []}
    own = {str(n): [i] for n, i in zip([1,2,3,4,7,8,9,10,11], [63,64,65,66,67,68,69,1,2])}
    lead = {**own, '12a':[3],'12b':[4],'13':[5],'14':[6],'15':[7],'16':[8],'17':[9],'18':[0],'19a':[10],'19b':[11],'20':[12],'21':[15,16,13,14],'22':[17],'23':[18],'24':[19],
            '27':[20],'28':[21],'29':[22],'30':[23],'31':[24],'32':[25],'33a':[26],'33b':[27],'33c':[28,29],'44':[31],'45':[30],'46':[32],'47':[33],'48':[34],'49':[36],'50':[35],
            '51a':[38],'51b':[37],'52':[39],'53':[40],'54':[41,61],'55':[42],'56':[59],'57':[44],'58':[43],'59':[45],'60':[46],'61':[47,62],'62':[48],'63a':[60],'64':[49],
            '65':[50,52,51,53],'66':[55],'67':[54],'68':[56],'69':[57],'70':[58]}
    foll = {**own, '10':[21],'11':[22],'12a':[23,6,5,4],'13':[24],'14':[25],'15':[7],'16':[1],'17':[2],'18':[0],'19a':[34,35,36],'20':[3],'21':[39,40,37,38],'22':[41],'23':[26],'24':[27],
            '27':[28],'28':[29],'29':[30],'30':[31],'31':[32],'32':[33],'33a':[42,44,43],'44':[9],'45':[8],'46':[10],'47':[45],'48':[46],'49':[48],'50':[47],'51a':[60],'52':[49],'53':[50],
            '54':[51,70],'55':[52],'56':[59],'57':[54],'58':[53],'59':[55],'60':[56],'61':[57,71],'62':[58],'63a':[61],'63b':[62],'64':[11],'65':[12,14,13,15],'66':[17],'67':[16],'68':[18],'69':[19],'70':[20]}
    a, ca = read(411, 'lead', lead); b, cb = read(412, 'follow', foll)
    src = 'U.S. Figure Skating 2026-27 Rulebook, page Dance-'
    return {'source': src + "83, the lead's diagram", 'measured': 'vector', 'circuit': 'full', 'steps': a, 'check': ca,
            'follow': {'source': src + "84, the follow's diagram", 'steps': b, 'check': cb}}

RADIUS, CLEAR = 8.5, 0.5
def past_barrier(P):
    """How far the furthest of these points is past the barrier of a 60 x 30 m rink with
    8.5 m corners, in metres; negative is how far inside it."""
    x, y = np.abs(P[:, 0]), np.abs(P[:, 1]); dx, dy = x - (30 - RADIUS), y - (15 - RADIUS)
    return float(np.where((dx > 0) & (dy > 0), np.hypot(dx, dy) - RADIUS, np.maximum(x - 30, y - 15)).max())

def keep_on_ice(rec):
    """THE CORNERS — 23/12/2026, Martyn: "step 31 is off the ice". U.S. Figure Skating's
    diagrams draw a rink whose corners are about 4.4 m round; the ice here has corners of
    8.5 m, so a step skated deep into a corner of theirs fell outside ours: sixteen dances,
    the Tango Romantica by 1.3 m. The whole pattern is drawn smaller about the centre until
    every step is CLEAR metres inside, both partners by the same amount. Every curve keeps
    its shape, which moving only the corner steps would not do. `scaled` records the factor
    and the caption gives it."""
    layers = [rec['steps']] + ([rec['follow']['steps']] if 'follow' in rec else [])
    P = np.vstack([q for L in layers for s in L for q in [sample_d(s) if s.get('d') else np.array([s['point']], float)] if len(q)])
    if past_barrier(P) <= -0.4: return   # near enough: a tenth of a per cent is not worth a caption
    lo, hi = 0.8, 1.0
    for _ in range(40):
        k = (lo + hi) / 2
        if past_barrier(P * k) <= -CLEAR - 0.005: lo = k
        else: hi = k
    k = lo
    num = lambda d: re.sub(r'-?\d+(?:\.\d+)?', lambda m: str(f2(float(m[0]) * k)), d)
    for L in layers:
        for s in L:
            if s.get('d'): s['d'] = num(s['d'])
            if s.get('point'): s['point'] = [f2(v * k) for v in s['point']]
    if rec.get('dashed'): rec['dashed']['d'] = [num(d) for d in rec['dashed']['d']]
    rec['scaled'] = float(f'{k:.3f}')

def place_labels(layers):
    """Step numbers that do not sit on each other or on a line. For each step, in
    order, candidate spots beside it: either side, at three distances, at three
    points along the step. The first that keeps clear of every number already
    placed (1.5 m, a number's height) and of every drawn line (0.7 m) wins; if
    none does, the one that keeps clearest. Each partner's numbers are placed on
    their own, since the switch never shows both. On a half circuit the faint
    repeat is a line too, and the numbers keep off it."""
    for steps, half in layers:
        polys = [sample_d(s) for s in steps]
        allpts = np.vstack([P for P in polys if len(P)])
        allpts = np.vstack([allpts, -allpts]) if half and len(allpts) else allpts
        placed = []
        for s, P in zip(steps, polys):
            if s.get('tag') == '': s['at'] = s['point']; continue
            if s.get('point'):
                base = [(np.array(s['point']), None)]
            else:
                d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
                base = []
                for frac in (0.5, 0.3, 0.7, 0.15, 0.85):
                    i = int(np.searchsorted(d, d[-1] * frac)); i = min(max(i, 1), len(P) - 2)
                    t = P[i+1] - P[i-1]; t = t / (np.linalg.norm(t) + 1e-9)
                    base.append((P[i], np.array([-t[1], t[0]])))
            best = None
            for q, nrm in base:
                dirs = [nrm, -nrm] if nrm is not None else [q / (np.linalg.norm(q) + 1e-9), -q / (np.linalg.norm(q) + 1e-9)]
                if nrm is not None and np.dot(nrm, q) < 0: dirs = [-nrm, nrm]
                for off in (1.5, 2.2, 3.0):
                    for dv in dirs:
                        c = q + dv * off
                        if abs(c[0]) > 31 or abs(c[1]) > 16.3: continue
                        dl = min([np.linalg.norm(c - p) for p in placed] or [9])
                        dp = np.sqrt(((allpts - c) ** 2).sum(1)).min() if len(allpts) else 9
                        score = min(dl / 1.5, dp / 0.7)
                        if best is None or score > best[0] + 1e-9: best = (score, c)
                        if score >= 1: break
                    if best and best[0] >= 1: break
                if best and best[0] >= 1: break
            s['at'] = [f2(best[1][0]), f2(best[1][1])]
            placed.append(best[1])

def sample_d(s):
    out = []; cur = None
    for cmd, args in re.findall(r'([MLC])([^MLC]*)', s.get('d') or ''):
        v = list(map(float, args.split()))
        if cmd in 'ML': cur = np.array(v[:2]); out.append(cur)
        else:
            p1, p2, p3 = np.array(v[0:2]), np.array(v[2:4]), np.array(v[4:6])
            for t in np.linspace(0.1, 1, 8):
                u = 1 - t; out.append(u*u*u*cur + 3*u*u*t*p1 + 3*u*t*t*p2 + t**3*p3)
            cur = p3
    return np.array(out) if out else np.zeros((0, 2))

def resample(P, n=30):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])], 1)


def baby_blues():
    """Three things the general reader gets wrong on this diagram, each handled by name.
    The "1 RFO" and "2" beside the start touch nothing and chain first, so anything
    shorter than two metres is a glyph, not a step. Steps 10 and 11 are printed as one
    unbroken stroke, so it is split where its curve turns. And step 14 runs down the
    far side of the start-repeat line, so it is read with the line swung wider and
    taken as the stroke that starts where step 13 ends."""
    L = lambda P: float(np.linalg.norm(np.diff(P, axis=0), axis=1).sum())
    S, _, _, _ = digitise_labelled(sc_image('baby'), [630, 973], [355, 388])
    S = [P for P in S if L(P) > 2.0]
    assert len(S) == 12, ('baby-blues', len(S))
    a, b, deg = kink(S[9]); print(f'  baby-blues: steps 10 and 11 split at a {deg:.0f} degree turn')
    pieces = S[:9] + [a, b] + S[10:]
    _, _, wide, _ = digitise_labelled(sc_image('baby'), [630, 973], [150, 300])
    end = pieces[-1][-1]
    cand = [P for P in wide if L(P) > 2.0 and not any(np.allclose(P.mean(0), Q.mean(0), atol=0.2) for Q in pieces)]
    best14 = min(cand, key=lambda P: min(np.linalg.norm(P[0] - end), np.linalg.norm(P[-1] - end)))
    if np.linalg.norm(best14[-1] - end) < np.linalg.norm(best14[0] - end): best14 = best14[::-1]
    pieces.append(best14)
    labels = ['RFO', 'LFI', 'RFI', 'LFO', 'RFI', 'LFI', 'RFOI', 'LFO', 'RFI', 'LFI', 'RFO', 'LFO', 'RFI', 'LFO']
    steps = [{'n': str(k+1), 'label': labels[k], 'd': linepath(P), 'at': anchor(P)} for k, P in enumerate(pieces)]
    gaps = [float(np.linalg.norm(pieces[i][-1] - pieces[i+1][0])) for i in range(len(pieces)-1)]
    return {'source': 'Skate Canada, Pattern Dance Competition Technical Requirements (12/06/2025), page 4',
            'measured': 'raster', 'circuit': 'half', 'steps': steps,
            'check': {'maxGap': f2(max(gaps)), 'gaps': [f2(g) for g in gaps]}}

def cross_check(rec, page, img, sp, rp, splits):
    """Trace the same dance off Skate Canada's diagram and hold it against U.S. Figure
    Skating's, step by step. The two bodies draw the pattern at different sizes, so
    the comparison fits a scale along and across the rink first, and reports it."""
    S, rest, _, _ = digitise_labelled(sc_image(img), sp, rp)
    pieces = []
    for i, P in enumerate(S):
        if i in splits: a, b, _ = kink(P); pieces += [a, b]
        else: pieces.append(P)
    U = best(RB, page, chart_of(rec['slug']))[0]['steps']
    assert len(pieces) == len(U), (img, len(pieces), len(U))
    A = [resample(pts(u['segs'])) for u in U]; B = [resample(P) for P in pieces]
    a, b = np.vstack(A), np.vstack(B); fit = []
    for k in range(2):
        M = np.c_[b[:, k], np.ones(len(b))]; fit.append(np.linalg.lstsq(M, a[:, k], rcond=None)[0])
    T = lambda P: np.stack([P[:, 0]*fit[0][0] + fit[0][1], P[:, 1]*fit[1][0] + fit[1][1]], 1)
    per = [float(np.linalg.norm(x - T(y), axis=1).mean()) for x, y in zip(A, B)]
    rec['check']['crossCheck'] = {
        'source': 'Skate Canada, Pattern Dance Competition Technical Requirements (12/06/2025), page %d' % SC_PAGE[img],
        'scaleAlong': f2(fit[0][0]), 'scaleAcross': f2(fit[1][0]),
        'meanApartAfterScaling': f2(np.mean(per)), 'worstStep': [U[int(np.argmax(per))]['n'], f2(max(per))]}
    return rec

DANCES = [  # slug, rulebook page index (1-based in the PDF), the page's own label, dashed lines
 ('dutch-waltz', 334, 'page Dance-6', None),
 ('canasta-tango', 336, 'page Dance-8', 'step 14 as a cross roll, which the rulebook allows'),
 ('rhythm-blues', 338, 'page Dance-10', 'step 15 crossed behind, which the rulebook allows'),
 ('swing-dance', 340, 'page Dance-12', "the second partner's track where the two skate apart, hand in hand"),
 ('fiesta-tango', 344, 'page Dance-16', None),
 ('hickory-hoedown', 346, 'page Dance-18', None),
 ('willow-waltz', 348, 'page Dance-20', None),
 ('ten-fox', 350, 'page Dance-22', None),
 ('fourteenstep', 353, 'page Dance-25', None),
 ('european-waltz', 356, 'page Dance-28', None),
 ('foxtrot', 359, 'page Dance-31', None),
 ('american-waltz', 362, 'page Dance-34', None),
 ('rocker-foxtrot', 368, 'page Dance-40', None),
 ('kilian', 371, 'page Dance-43', None),
 ('blues', 374, 'page Dance-46', None),
 ('starlight-waltz', 381, 'page Dance-53, the lead\'s diagram', None),
 ('viennese-waltz', 385, 'page Dance-57, the lead\'s diagram', None),
 ('westminster-waltz', 389, 'page Dance-61, the lead\'s diagram', None),
 ('quickstep', 393, 'page Dance-65', None),
 ('argentine-tango', 396, 'page Dance-68, the lead\'s diagram', None),
 ('ravensburger-waltz', 426, 'page Dance-98, the lead\'s diagram', None),
 ('rhumba', 430, 'page Dance-102', None),
 ('paso-doble', 377, "page Dance-49, the lead's diagram", None),
 ('cha-cha-congelado', 406, 'page Dance-78', None),
 ('silver-samba', 433, "page Dance-105, the lead's diagram", None),
 ('yankee-polka', 450, "page Dance-122, the lead's diagram", None),
 ('tango', 365, 'page Dance-37', None),
 ('tango-romantica', 438, "page Dance-110, the lead's diagram", None),
 ('tea-time-foxtrot', 445, "page Dance-117, the lead's diagram", None),
 ('golden-waltz', 417, "page Dance-89, the lead's diagram",
  "the start of the lead's step 26c, which the diagram draws dashed for both its options, the spread eagle and the rocker"),
]
JOIN_DASHED = {'golden-waltz': '26c'}
DANCES += [
 ('austrian-waltz', 401, "page Dance-73, the lead's diagram", None),
 ('midnight-blues', 422, "page Dance-94, the lead's diagram", None),
]
CROSS = {'dutch-waltz': ('dutch', [300,562], [58,120], []),
         'canasta-tango': ('canasta', [228,538], [140,140], []),
         'fiesta-tango': ('fiesta', [320,578], [82,136], [1, 8])}
only = set(sys.argv[1:])
out = {}
FOLLOW_PAGE = {'paso-doble': 378, 'starlight-waltz': 382, 'viennese-waltz': 386, 'westminster-waltz': 390,
               'argentine-tango': 397, 'ravensburger-waltz': 427, 'silver-samba': 434, 'yankee-polka': 451,
               'tango-romantica': 439, 'tea-time-foxtrot': 446, 'golden-waltz': 418,
               'austrian-waltz': 402, 'midnight-blues': 423}
for slug, page, label, dashed in DANCES:
    if only and slug not in only: continue
    rec = usfs(slug, page, label, dashed, FOLLOW_PAGE.get(slug)); rec['slug'] = slug
    if slug in CROSS:
        img, sp, rp, splits = CROSS[slug]; rec = cross_check(rec, page, img, sp, rp, splits)
    del rec['slug']
    out[slug] = rec
if not only or 'cha-cha' in only:
    out['cha-cha'] = cha_cha(342, 'page Dance-14')
# THE BABY BLUES — 18/12/2026. Skate Canada's own preliminary dance, not in U.S. Figure
# Skating's rulebook, so it is the one dance measured from Skate Canada's diagram alone:
# its strokes, its labels and its beats are all printed on that one page (baby_blues).
if not only or 'baby-blues' in only:
    out['baby-blues'] = baby_blues()
if not only or 'finnstep' in only:
    out['finnstep'] = finnstep()
# FIVE BRITISH TEST DANCES — 23/12/2026, from scanned diagrams (scans.py).
from scans import SCANS, scanned, british_waltz, twenty_two_step
for slug in SCANS:
    if not only or slug in only: out[slug] = scanned(slug, linepath, anchor, f2)
if not only or 'british-waltz' in only: out['british-waltz'] = british_waltz(linepath, anchor, f2)
if not only or 'twenty-two-step' in only: out['twenty-two-step'] = twenty_two_step(linepath, anchor, f2)
for rec in out.values():
    keep_on_ice(rec)
    half = rec['circuit'] == 'half'
    place_labels([(rec['steps'], half)] + ([(rec['follow']['steps'], half)] if 'follow' in rec else []))
OUT = 'sources/withheld-patterns'  # git ignores it; src/data/patterns would publish them
os.makedirs(OUT, exist_ok=True)
for k, v in out.items():
    json.dump(v, open(f'{OUT}/{k}.json', 'w'), indent=1)
    print(k, len(v['steps']), 'follow' if 'follow' in v else '')
