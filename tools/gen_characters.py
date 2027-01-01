#!/usr/bin/env python3
"""임시 SD 캐릭터 이미지 생성기 (256x256, 1:1, 투명 배경).
실제 일러스트가 나오면 www/assets/characters/<id>.png 를 같은 이름으로 덮어쓰면 됩니다.
사용: python3 tools/gen_characters.py [id ...]
"""
from PIL import Image, ImageDraw
import os, sys, math

S, OUT = 1024, 256
OL = (58, 42, 58, 255)
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, '..', 'www', 'assets', 'characters')

def rgb(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

class Pen:
    def __init__(s):
        s.im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def ell(s, box, fill, w=14): s.d.ellipse(box, fill=rgb(fill) if isinstance(fill, str) else fill, outline=OL, width=w)
    def poly(s, pts, fill, w=14):
        s.d.polygon(pts, fill=rgb(fill)); s.d.line(pts + [pts[0]], fill=OL, width=w, joint='curve')
    def rr(s, box, r, fill, w=14): s.d.rounded_rectangle(box, r, fill=rgb(fill), outline=OL, width=w)
    def alpha_ell(s, box, col, a):
        o = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(o).ellipse(box, fill=rgb(col, a)); s.im.alpha_composite(o)

def circle(p, c, r, fill, w=14): p.ell([c[0]-r, c[1]-r, c[0]+r, c[1]+r], fill, w)

# ---- 공통 부품 ----
def back_hair(p, c, style):
    p.ell([162, 100, 862, 740], c)                       # 머리 실루엣
    if style == 'long':
        p.rr([170, 400, 854, 880], 120, c)               # 긴 머리
    if style == 'bob':                                   # 단발
        p.rr([162, 300, 862, 700], 110, c)
    if style == 'medium':                                # 미디엄
        p.rr([166, 360, 858, 770], 120, c)
    if style == 'perm':                                  # 파마: 머리 둘레에 말린 덩어리
        for x, y, r in ((170, 330, 105), (200, 500, 100), (230, 650, 90), (854, 330, 105), (824, 500, 100), (794, 650, 90), (330, 130, 100), (512, 100, 100), (694, 130, 100)):
            circle(p, (x, y), r, c)
    if style == 'tails':                                 # 양갈래
        p.rr([90, 380, 250, 860], 80, c); p.rr([774, 380, 934, 860], 80, c)
    if style == 'twin':
        circle(p, (210, 190), 120, c); circle(p, (814, 190), 120, c)
        p.rr([120, 420, 260, 840], 60, c); p.rr([764, 420, 904, 840], 60, c)

def body(p, outfit, skin, legs=True):
    if legs:
        p.ell([392, 890, 512, 960], skin); p.ell([512, 890, 632, 960], skin)
    p.rr([380, 690, 644, 900], 70, outfit)
    p.ell([300, 730, 400, 830], skin); p.ell([624, 730, 724, 830], skin)   # 손

def face(p, skin, eye, brow=None, glasses=False, cool=False, shy=False):
    p.ell([222, 230, 802, 710], skin)
    p.alpha_ell([290, 550, 380, 610], '#ff7a90', 150); p.alpha_ell([644, 550, 734, 610], '#ff7a90', 150)
    for cx in (400, 624):
        p.ell([cx-46, 440, cx+46, 580], '#2a2236', 10)
        p.ell([cx-34, 455, cx+34, 575], eye, 0)
        p.d.ellipse([cx-22, 490, cx+22, 570], fill=(35, 28, 48, 255))
        circle(p, (cx+14, 482), 16, '#ffffff', 0); circle(p, (cx-14, 548), 8, '#ffffff', 0)
    p.d.arc([462, 560, 562, 640], 15, 165, fill=OL, width=11)
    if cool:
        for cx in (400, 624): p.d.rectangle([cx-50, 428, cx+50, 478], fill=rgb(skin)); p.d.line([(cx-50, 478), (cx+50, 478)], fill=OL, width=12)
    if shy:
        p.alpha_ell([270, 540, 400, 620], '#ff7a90', 120); p.alpha_ell([624, 540, 754, 620], '#ff7a90', 120)
        p.d.line([(842, 330), (842, 380)], fill=rgb('#7ad0ff'), width=0)
    if brow:
        for cx in (400, 624): p.d.line([(cx-40, 410), (cx+40, 400)], fill=rgb(brow), width=14)
    if glasses:
        for cx in (400, 624): p.d.ellipse([cx-70, 420, cx+70, 600], outline=rgb('#3a3a5a'), width=12)
        p.d.line([(470, 500), (554, 500)], fill=rgb('#3a3a5a'), width=12)

def bangs(p, c):
    outer = [(200, 380), (190, 230), (300, 130), (512, 100), (724, 130), (834, 230), (824, 380)]
    zig = [(760, 310), (700, 400), (630, 310), (560, 420), (490, 310), (420, 410), (350, 310), (290, 400)]
    p.poly(outer + zig, c)

def star_clip(p, c, col):
    circle(p, c, 40, col)

# ---- 루리의 뒷모습·옆모습 (걷는 방향에 따라 바뀜) ----
RURI_HAIR = '#4f7bd9'
def ribbon(p, x, y):
    for k in (-1, 1): p.poly([(x - 5, y - 5), (x + k * 95, y - 65), (x + k * 95, y + 65)], '#ff7aa8')
    circle(p, (x, y), 34, '#ff9ec0')

def strands(p, lines):                                   # 머릿결
    for pts in lines: p.d.line(pts, fill=rgb('#3c63b8'), width=12, joint='curve')

def ruri_hair_back(p):                                   # 뒤에서 본 머리 (gen_outfits.py 에서 목도리를 가리는 데에도 씀)
    p.ell([162, 100, 862, 740], RURI_HAIR)
    p.poly([(174, 520), (161, 420), (168, 320), (190, 230), (300, 130), (512, 100), (724, 130), (834, 230), (856, 320), (863, 420), (850, 520), (760, 640), (690, 552), (604, 690), (512, 586), (420, 690), (334, 552), (264, 640)], RURI_HAIR)
    strands(p, [[(690, 540), (680, 440), (652, 350)], [(512, 574), (512, 400)], [(334, 540), (344, 440), (372, 350)]])

def ruri_side(p, skin, eye, outfit):                     # 오른쪽을 보는 옆모습 (왼쪽은 게임에서 좌우로 뒤집어 씀)
    p.ell([162, 100, 862, 740], RURI_HAIR)
    p.ell([622, 732, 722, 832], skin)                                          # 앞으로 내민 손 (손에 든 장식이 여기서 시작)
    p.ell([396, 890, 518, 960], skin); p.ell([504, 890, 632, 960], skin)
    p.rr([404, 690, 632, 900], 70, outfit)
    p.ell([340, 232, 872, 712], skin)                                          # 얼굴
    p.alpha_ell([628, 556, 714, 616], '#ff7a90', 150)
    cx = 734
    p.ell([cx - 38, 440, cx + 38, 580], '#2a2236', 10); p.ell([cx - 28, 455, cx + 28, 575], eye, 0)
    p.d.ellipse([cx - 12, 490, cx + 26, 570], fill=(35, 28, 48, 255))
    circle(p, (cx + 12, 482), 15, '#ffffff', 0); circle(p, (cx - 8, 548), 8, '#ffffff', 0)
    p.d.arc([706, 574, 784, 634], 20, 155, fill=OL, width=11)
    p.poly([(174, 520), (161, 420), (168, 320), (190, 230), (300, 130), (512, 100), (724, 130), (834, 230), (858, 352), (800, 312), (744, 412), (690, 312), (640, 418), (612, 352), (602, 520), (562, 644), (510, 552), (442, 690), (374, 572), (290, 666), (246, 560)], RURI_HAIR)   # 앞머리와 옆머리
    strands(p, [[(510, 540), (516, 440), (498, 360)], [(374, 560), (378, 460), (398, 380)], [(246, 548), (246, 450), (268, 380)]])
    ribbon(p, 396, 222)
    p.ell([328, 738, 428, 838], skin)                                          # 뒤로 흔든 손

# ---- 고양이 (고양이들의 마을에 사는 네 발 고양이, 앉은 정면) ----
def tube(p, pts, r, cols, ol=14):
    """둥근 끝을 가진 굵은 곡선(꼬리). cols: [(끝 비율, 색), ...]"""
    path = []                                           # Catmull-Rom 으로 부드럽게
    q = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(q) - 2):
        for k in range(40):
            t = k / 40; a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
            path.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    n = len(path)
    for x, y in path: p.d.ellipse([x - r - ol, y - r - ol, x + r + ol, y + r + ol], fill=OL)
    for i, (x, y) in enumerate(path): p.d.ellipse([x - r, y - r, x + r, y + r], fill=rgb(next(c for e, c in cols if i / n <= e)))

def cat(p, base, mark, eye, tail, collar, belly='#ffffff', ear='#ffb3c4', stripes=False, fluffy=False, sleepy=False, paws=None):
    m = lambda pts: [(S - x, y) for x, y in pts]
    tube(p, [(640, 880), (800, 900), (900, 800), (860, 660)], 40, tail)
    p.ell([318, 560, 706, 960], base)                                          # 몸
    p.d.ellipse([410, 690, 614, 940], fill=rgb(belly))
    if stripes:
        for y in (740, 810):
            p.poly([(330, y), (410, y + 14), (328, y + 34)], mark, 0); p.poly(m([(330, y), (410, y + 14), (328, y + 34)]), mark, 0)
    for x in (376, 520): p.ell([x, 868, x + 128, 966], paws or base)              # 앞발
    for f in (lambda q: q, m):                                                  # 귀
        p.poly(f([(206, 400), (214, 66), (478, 220)]), base); p.poly(f([(256, 290), (262, 154), (372, 216)]), ear, 0)
    if fluffy:                                                                  # 복슬복슬한 볼
        for x, y, r in ((214, 470, 74), (236, 570, 78), (318, 640, 72)): circle(p, (x, y), r, base); circle(p, (S - x, y), r, base)
    p.ell([186, 176, 838, 690], base)                                          # 머리
    if fluffy:
        for x, y, r in ((214, 470, 60), (236, 570, 64), (318, 636, 58)): circle(p, (x, y), r, base, 0); circle(p, (S - x, y), r, base, 0)
        p.poly([(440, 196), (470, 120), (505, 186), (540, 104), (580, 200)], base); p.d.ellipse([400, 190, 624, 300], fill=rgb(base))
    if stripes:
        p.poly([(486, 186), (538, 186), (512, 330)], mark, 0)
        for f in (lambda q: q, m):
            p.poly(f([(398, 200), (440, 192), (438, 296)]), mark, 0); p.poly(f([(196, 480), (290, 500), (200, 524)]), mark, 0)
    p.d.ellipse([400, 520, 624, 668], fill=rgb(belly))                         # 주둥이
    p.alpha_ell([264, 556, 366, 620], '#ff7a90', 140); p.alpha_ell([658, 556, 760, 620], '#ff7a90', 140)
    for cx in (386, 638):
        if sleepy: p.d.arc([cx - 56, 420, cx + 56, 520], 10, 170, fill=OL, width=18); continue
        p.ell([cx - 60, 392, cx + 60, 536], eye, 14); p.d.ellipse([cx - 26, 408, cx + 26, 526], fill=(35, 28, 48, 255))
        circle(p, (cx + 16, 436), 17, '#ffffff', 0); circle(p, (cx - 14, 496), 8, '#ffffff', 0)
    p.poly([(484, 544), (540, 544), (512, 574)], '#ff8aa0', 8)
    p.d.arc([452, 552, 512, 616], 0, 175, fill=OL, width=11); p.d.arc([512, 552, 572, 616], 5, 180, fill=OL, width=11)
    for y0, y1 in ((560, 540), (590, 596), (618, 650)):                       # 수염
        p.d.line([(300, y0), (150, y1)], fill=OL, width=8); p.d.line([(S - 300, y0), (S - 150, y1)], fill=OL, width=8)
    p.rr([400, 676, 624, 716], 20, collar, 10); circle(p, (512, 722), 28, '#ffd23a', 9); p.d.line([(512, 724), (512, 744)], fill=OL, width=8)   # 목걸이와 방울

# ---- 캐릭터 정의 ----
def build(cid):
    p = Pen(); hair = skin = eye = outfit = None
    skin = '#ffe3c8'
    if cid == 'ruri':
        hair, eye, outfit = '#4f7bd9', '#6fb1ff', '#7fc4ff'
        back_hair(p, hair, 'short'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        p.poly([(700, 200), (800, 140), (800, 270)], '#ff7aa8'); p.poly([(700, 200), (610, 140), (610, 270)], '#ff7aa8'); circle(p, (705, 205), 34, '#ff9ec0')
    elif cid == 'ruri_back':                                # 뒷모습: 리본은 왼쪽 머리에 있으므로 뒤에서 보면 왼쪽에 보임
        body(p, '#7fc4ff', skin); ruri_hair_back(p); ribbon(p, S - 705, 205)
    elif cid == 'ruri_side':
        ruri_side(p, skin, '#6fb1ff', '#7fc4ff')
    elif cid == 'chief':
        hair, eye, outfit = '#23232e', '#8a7ab0', '#3a4a5a'; skin = '#fbe0cc'   # 20대 후반 · 검은 장발 · 쿨
        back_hair(p, hair, 'long'); body(p, outfit, skin); p.rr([380, 780, 644, 815], 10, '#c8a45a', 10)
        p.poly([(450, 695), (574, 695), (512, 780)], '#e8e0d0', 10)
        face(p, skin, eye, cool=True); bangs(p, hair)
    elif cid == 'yoru':
        hair, eye, outfit = '#5fc88a', '#3a9a6a', '#bfe8cc'   # 10대 후반 · 초록 단발 · 차분
        back_hair(p, hair, 'bob'); body(p, outfit, skin); p.rr([430, 700, 594, 735], 14, '#ffffff', 10)
        face(p, skin, eye); bangs(p, hair)
    elif cid == 'sora':
        hair, eye, outfit = '#4aa8ff', '#2a78e0', '#ffffff'   # 10대 후반 · 파란 파마 · 하늘성 출신
        back_hair(p, hair, 'perm'); body(p, outfit, skin); p.rr([420, 700, 604, 730], 14, '#8fd0ff', 10); face(p, skin, eye); bangs(p, hair)
        for c, r in (((700, 190), 44), ((765, 215), 36), ((640, 215), 34)): circle(p, c, r, '#ffffff')
    elif cid == 'yami':
        hair, eye, outfit = '#ffd93b', '#e0902a', '#ff7a5a'   # 10대 초중반 · 노란 양갈래 · 사고뭉치
        back_hair(p, hair, 'tails'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        circle(p, (170, 420), 30, '#ff3a5a', 10); circle(p, (854, 420), 30, '#ff3a5a', 10)
    elif cid == 'raika':
        hair, eye, outfit = '#ff8a2a', '#8a5a2a', '#8a6a3a'   # 20대 초반 · 주황 미디엄 · 사슴 뿔 · 소심
        for sx in (1, -1):                                  # 사슴 뿔 (머리 뒤쪽)
            def pt(x, y): return (512 + sx * (x - 512), y)
            for line in ([(330, 150), (270, 90), (255, 30)], [(290, 110), (200, 90)], [(330, 150), (335, 50)]):
                pts = [pt(*q) for q in line]
                p.d.line(pts, fill=OL, width=44, joint='curve'); p.d.line(pts, fill=rgb('#b98a50'), width=26, joint='curve')
        back_hair(p, hair, 'medium'); body(p, outfit, skin); p.rr([430, 700, 594, 740], 14, '#d8c090', 10)
        face(p, skin, eye, shy=True); bangs(p, hair)
    elif cid == 'lisa':
        hair, eye, outfit = '#7a4ad0', '#c04aa0', '#3a2f6a'   # 보랏빛 머리 · 신비를 추구하는 소녀
        back_hair(p, hair, 'twin'); body(p, outfit, skin)
        for c in ((450, 790), (560, 835), (500, 760)): circle(p, c, 11, '#ffe066', 0)
        p.rr([430, 695, 594, 740], 14, '#d8c8ff', 10)
        face(p, skin, eye, glasses=True); bangs(p, hair)
        p.d.line([(745, 800), (800, 900)], fill=OL, width=34); p.d.line([(745, 800), (800, 900)], fill=rgb('#8a5a2a'), width=18)   # 돋보기
        p.d.ellipse([690, 700, 810, 820], outline=OL, width=30); p.d.ellipse([700, 710, 800, 810], fill=(200, 230, 255, 140), outline=rgb('#d8b84a'), width=12)
        circle(p, (200, 160), 30, '#ffe066', 8)
    elif cid == 'queen':
        hair, eye, outfit = '#1c1c26', '#d8a030', '#f4eee0'   # 20대 초반 · 검은 단발 · 차분한 헛소리 · 하늘의 성 소속
        p.poly([(330, 700), (694, 700), (760, 930), (264, 930)], '#2a3a6a')   # 망토
        back_hair(p, hair, 'bob'); body(p, outfit, skin); p.rr([380, 780, 644, 815], 10, '#d8b84a', 10)
        face(p, skin, eye, cool=True); bangs(p, hair)
        p.poly([(380, 160), (430, 60), (470, 140), (512, 30), (554, 140), (594, 60), (644, 160)], '#ffd23a')   # 작은 왕관
        circle(p, (512, 50), 14, '#ff4a6a', 6)
    elif cid == 'neko':
        hair, eye, outfit = '#f2a54a', '#4aa86a', '#ffe0b0'
        p.d.line([(660, 860), (800, 880), (880, 760), (840, 650)], fill=OL, width=64, joint='curve'); p.d.line([(660, 860), (800, 880), (880, 760), (840, 650)], fill=rgb(hair), width=40, joint='curve')
        p.poly([(220, 330), (190, 80), (420, 190)], hair); p.poly([(804, 330), (834, 80), (604, 190)], hair)
        p.poly([(250, 270), (235, 150), (350, 200)], '#ff9ab0', 0); p.poly([(774, 270), (789, 150), (674, 200)], '#ff9ab0', 0)
        back_hair(p, hair, 'short'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        circle(p, (512, 735), 26, '#ffd23a', 10)
        for y in (590, 625):
            p.d.line([(200, y), (290, y+10)], fill=OL, width=7); p.d.line([(824, y), (734, y+10)], fill=OL, width=7)
    elif cid == 'blue':
        hair, eye, outfit = '#3a8dff', '#2a6ad6', '#3a6ad6'
        back_hair(p, hair, 'short'); body(p, outfit, skin)
        for c in ((450, 800), (574, 830), (500, 860)): circle(p, c, 12, '#ffffff', 0)
        face(p, skin, eye); bangs(p, hair); p.rr([190, 300, 834, 350], 14, '#ffffff', 10)
        p.d.line([(190, 320), (120, 400)], fill=rgb('#ffffff'), width=22)
    elif cid == 'purple':
        hair, eye, outfit = '#9a5bd6', '#d65bd0', '#8a4ac6'
        back_hair(p, hair, 'long'); body(p, outfit, skin); p.rr([400, 790, 624, 850], 14, '#ffd0f0', 10)
        face(p, skin, eye); bangs(p, hair)
        for i, (x, y) in enumerate(((700, 200), (760, 260), (800, 330))): circle(p, (x, y), 22 - i * 3, '#ffd23a', 8)
    elif cid == 'oz':
        hair, eye, outfit = '#6a5a7a', '#ff9a3c', '#4a3a6a'; skin = '#eae0f4'
        back_hair(p, hair, 'short'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        p.poly([(250, 230), (780, 230), (640, 40), (560, -10), (470, 60)], '#3a2a5a')
        p.ell([130, 180, 894, 300], '#3a2a5a'); p.rr([330, 200, 690, 250], 10, '#ff9a3c', 10)
        p.ell([470, 195, 554, 255], '#ffffff', 8); circle(p, (512, 225), 14, '#6a3ac0', 0)   # 모자의 눈 문양(신비)
        for c, r in (((170, 560), 16), ((860, 520), 12), ((130, 360), 10)): circle(p, c, r, '#c9a6ff', 8)   # 떠다니는 기운
    elif cid == 'serene':
        hair, eye, outfit = '#dcd2ff', '#7ad0ff', '#f4f0ff'; skin = '#e4f4ff'
        back_hair(p, hair, 'long')
        p.poly([(380, 760), (644, 760), (690, 940), (620, 900), (560, 960), (512, 900), (460, 960), (400, 900), (334, 940)], '#f4f0ff')
        p.ell([300, 730, 400, 830], skin); p.ell([624, 730, 724, 830], skin)
        face(p, skin, eye); bangs(p, hair)
        p.d.pieslice([180, 140, 340, 300], 70, 290, fill=rgb('#ffe58a'), outline=OL, width=10); p.d.pieslice([214, 150, 350, 290], 70, 290, fill=rgb(hair))   # 머리 장식: 초승달
        pts = [(840, 210), (900, 330), (800, 420)]   # 별자리
        p.d.line(pts, fill=rgb('#7aa8ff'), width=8)
        for c, r in zip(pts + [(780, 260)], (20, 16, 18, 12)): circle(p, c, r, '#ffe58a', 8)
    elif cid == 'bada':
        hair, eye, outfit = '#2ec4b6', '#1a8fd6', '#ffffff'
        back_hair(p, hair, 'short'); body(p, outfit, skin); p.poly([(420, 700), (604, 700), (512, 810)], '#2a4a8a')
        face(p, skin, eye); bangs(p, hair)
        for i in range(3): p.d.arc([640 + i * 40, 160, 720 + i * 40, 240], 180, 360, fill=rgb('#ffffff'), width=16)
    elif cid == 'mimi':
        hair, eye, outfit = '#7be0c0', '#ff6a8a', '#ffd23a'
        back_hair(p, hair, 'short'); body(p, outfit, skin)
        for c in ((450, 790), (574, 820), (500, 860)): circle(p, c, 12, '#ff6a8a', 0)
        face(p, skin, eye); bangs(p, hair)
        p.poly([(420, 190), (604, 190), (512, -20)], '#ff6a8a'); p.d.line([(455, 130), (570, 130)], fill=rgb('#ffffff'), width=20); circle(p, (512, -10), 36, '#ffffff')
        p.d.line([(840, 700), (880, 400)], fill=OL, width=6); circle(p, (890, 330), 78, '#ff6a8a')
    elif cid == 'nakhwa':   # 마술사 · 연갈색 머리의 남성
        hair, eye, outfit = '#c9a574', '#c8862a', '#2b2d5a'
        back_hair(p, hair, 'short'); body(p, outfit, skin)
        p.poly([(440, 700), (584, 700), (512, 800)], '#ffffff'); p.poly([(512, 740), (452, 706), (452, 774)], '#d63a4a'); p.poly([(512, 740), (572, 706), (572, 774)], '#d63a4a'); circle(p, (512, 740), 20, '#a82a3a', 0)
        face(p, skin, eye); bangs(p, hair)
        p.ell([300, 120, 724, 200], '#26263a', 10); p.rr([372, -10, 652, 160], 26, '#26263a', 10); p.rr([372, 105, 652, 150], 6, '#d63a4a', 0)   # 모자
        for x, y in ((150, 600), (880, 700), (240, 820)): p.ell([x, y, x + 34, y + 20], '#ffd0e0', 8)                                     # 소매에서 떨어진 꽃잎
        p.d.line([(820, 800), (900, 540)], fill=OL, width=22); p.d.line([(820, 800), (900, 540)], fill=rgb('#f4f4f8'), width=10); circle(p, (903, 530), 16, '#ffd23a', 6)   # 마술봉
    elif cid == 'cat_cheese':   # 치즈: 줄무늬 치즈 고양이
        cat(p, '#f7b45c', '#dd8a34', '#8fd05a', [(.3, '#f7b45c'), (.42, '#dd8a34'), (.6, '#f7b45c'), (.72, '#dd8a34'), (1, '#f7b45c')], '#ff5a6a', belly='#fff3dc', stripes=True, paws='#fff3dc')
    elif cid == 'cat_bam':      # 밤이: 노란 눈의 까만 고양이
        cat(p, '#57506a', '#57506a', '#ffd23a', [(1, '#57506a')], '#b48aff', belly='#6d6582', ear='#a8869e')
        p.poly([(512, 236), (526, 268), (560, 272), (534, 294), (542, 328), (512, 310), (482, 328), (490, 294), (464, 272), (498, 268)], '#ffffff', 0)
    elif cid == 'cat_cloud':    # 구름이: 복슬복슬한 하얀 잠꾸러기
        cat(p, '#ffffff', '#ffffff', '#7ac0ff', [(1, '#ffffff')], '#7ac8ff', belly='#eef4ff', fluffy=True, sleepy=True)
    return p.im

SCALE = {'yami': 0.9}
IDS = ['ruri', 'ruri_back', 'ruri_side', 'chief', 'yoru', 'sora', 'yami', 'raika', 'lisa', 'neko', 'blue', 'purple', 'oz', 'serene', 'bada', 'nakhwa', 'mimi', 'queen', 'cat_cheese', 'cat_bam', 'cat_cloud']
if __name__ == '__main__':
    os.makedirs(DEST, exist_ok=True)
    for cid in sys.argv[1:] or IDS:                         # 인자를 주면 그 이미지만 생성
        im = build(cid)
        if cid in SCALE:                                    # 어린 캐릭터는 약간 작게 (발 위치 고정)
            k = SCALE[cid]; sm = im.resize((int(S * k), int(S * k)), Image.LANCZOS); im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); im.paste(sm, ((S - sm.width) // 2, S - sm.height))
        im.resize((OUT, OUT), Image.LANCZOS).save(os.path.join(DEST, cid + '.png'))
        print('saved', cid)
