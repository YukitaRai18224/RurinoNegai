#!/usr/bin/env python3
"""임시 SD 캐릭터 이미지 생성기 (256x256, 1:1, 투명 배경).
실제 일러스트가 나오면 www/assets/characters/<id>.png 를 같은 이름으로 덮어쓰면 됩니다.
사용: python3 tools/gen_characters.py
"""
from PIL import Image, ImageDraw
import os, math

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
    if style == 'twin':
        circle(p, (210, 190), 120, c); circle(p, (814, 190), 120, c)
        p.rr([120, 420, 260, 840], 60, c); p.rr([764, 420, 904, 840], 60, c)

def body(p, outfit, skin, legs=True):
    if legs:
        p.ell([392, 890, 512, 960], skin); p.ell([512, 890, 632, 960], skin)
    p.rr([380, 690, 644, 900], 70, outfit)
    p.ell([300, 730, 400, 830], skin); p.ell([624, 730, 724, 830], skin)   # 손

def face(p, skin, eye, brow=None, glasses=False):
    p.ell([222, 230, 802, 710], skin)
    p.alpha_ell([290, 550, 380, 610], '#ff7a90', 150); p.alpha_ell([644, 550, 734, 610], '#ff7a90', 150)
    for cx in (400, 624):
        p.ell([cx-46, 440, cx+46, 580], '#2a2236', 10)
        p.ell([cx-34, 455, cx+34, 575], eye, 0)
        p.d.ellipse([cx-22, 490, cx+22, 570], fill=(35, 28, 48, 255))
        circle(p, (cx+14, 482), 16, '#ffffff', 0); circle(p, (cx-14, 548), 8, '#ffffff', 0)
    p.d.arc([462, 560, 562, 640], 15, 165, fill=OL, width=11)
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

# ---- 캐릭터 정의 ----
def build(cid):
    p = Pen(); hair = skin = eye = outfit = None
    skin = '#ffe3c8'
    if cid == 'ruri':
        hair, eye, outfit = '#4f7bd9', '#6fb1ff', '#7fc4ff'
        back_hair(p, hair, 'short'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        p.poly([(700, 200), (800, 140), (800, 270)], '#ff7aa8'); p.poly([(700, 200), (610, 140), (610, 270)], '#ff7aa8'); circle(p, (705, 205), 34, '#ff9ec0')
    elif cid == 'chief':
        hair, eye, outfit = '#f2f2f2', '#6a8a5a', '#8a6a4a'; skin = '#f6d7b8'
        p.d.line([(790, 640), (790, 960)], fill=rgb('#7a5530'), width=30); circle(p, (790, 620), 46, '#b98a50')
        back_hair(p, hair, 'short'); body(p, outfit, skin); p.rr([380, 780, 644, 820], 10, '#5a3f26', 10)
        face(p, skin, eye, brow='#f2f2f2'); bangs(p, hair)
        p.ell([440, 560, 590, 640], '#f2f2f2', 10); p.ell([390, 650, 634, 830], '#f2f2f2'); p.d.arc([462, 600, 562, 660], 15, 165, fill=OL, width=10)
    elif cid == 'yoru':
        hair, eye, outfit = '#1f2a5a', '#b48cff', '#394b8f'
        back_hair(p, hair, 'long'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        circle(p, (300, 240), 56, '#ffe066'); circle(p, (325, 225), 46, hair, 0)
    elif cid == 'sora':
        hair, eye, outfit = '#8fd0ff', '#3aa0ff', '#ffffff'
        back_hair(p, hair, 'short'); body(p, outfit, skin); p.rr([420, 700, 604, 730], 14, '#8fd0ff', 10); face(p, skin, eye); bangs(p, hair)
        for c, r in (((700, 190), 44), ((765, 215), 36), ((640, 215), 34)): circle(p, c, r, '#ffffff')
    elif cid == 'yami':
        hair, eye, outfit = '#7a4a2a', '#c0803a', '#ffffff'
        back_hair(p, hair, 'short'); body(p, outfit, skin); p.rr([420, 740, 604, 900], 40, '#ff9a3c'); face(p, skin, eye); bangs(p, hair)
        p.rr([300, 140, 724, 260], 30, '#ffffff'); 
        for c in ((340, 90), (512, 40), (684, 90)): circle(p, c, 96, '#ffffff')
        p.rr([300, 215, 724, 265], 20, '#ffffff', 0)
    elif cid == 'raika':
        hair, eye, outfit = '#ffd93b', '#f2a900', '#f2a900'
        back_hair(p, hair, 'short'); body(p, outfit, skin); face(p, skin, eye); bangs(p, hair)
        p.poly([(270, 160), (360, 160), (320, 240), (380, 240), (270, 360), (300, 270), (250, 270)], '#ff7a00', 12)
    elif cid == 'lisa':
        hair, eye, outfit = '#e86a92', '#b04a70', '#b04a70'
        back_hair(p, hair, 'twin'); body(p, outfit, skin); p.rr([430, 695, 594, 740], 14, '#ffffff', 10)
        face(p, skin, eye, glasses=True); bangs(p, hair)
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
    elif cid == 'serene':
        hair, eye, outfit = '#dcd2ff', '#7ad0ff', '#f4f0ff'; skin = '#e4f4ff'
        back_hair(p, hair, 'long')
        p.poly([(380, 760), (644, 760), (690, 940), (620, 900), (560, 960), (512, 900), (460, 960), (400, 900), (334, 940)], '#f4f0ff')
        p.ell([300, 730, 400, 830], skin); p.ell([624, 730, 724, 830], skin)
        face(p, skin, eye); bangs(p, hair)
        for c, r in (((170, 560), 22), ((860, 480), 18), ((120, 340), 14)): circle(p, c, r, '#bfe9ff', 8)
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
    elif cid == 'nakhwa':
        hair, eye, outfit = '#ffc2d9', '#d6607a', '#ff9ec0'
        back_hair(p, hair, 'long'); body(p, outfit, skin); p.rr([380, 780, 644, 840], 12, '#c0406a', 10)
        face(p, skin, eye); bangs(p, hair)
        for a in range(5):
            x, y = 735 + 52 * math.cos(a * 1.2566), 215 + 52 * math.sin(a * 1.2566); circle(p, (x, y), 36, '#ffffff')
        circle(p, (735, 215), 28, '#ffd23a', 8)
        for x, y in ((150, 600), (880, 700), (240, 820)): p.ell([x, y, x + 34, y + 20], '#ffd0e0', 8)
    return p.im

IDS = ['ruri', 'chief', 'yoru', 'sora', 'yami', 'raika', 'lisa', 'neko', 'blue', 'purple', 'oz', 'serene', 'bada', 'nakhwa', 'mimi']
if __name__ == '__main__':
    os.makedirs(DEST, exist_ok=True)
    for cid in IDS:
        build(cid).resize((OUT, OUT), Image.LANCZOS).save(os.path.join(DEST, cid + '.png'))
        print('saved', cid)
