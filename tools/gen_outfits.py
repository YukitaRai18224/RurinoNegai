#!/usr/bin/env python3
"""루리 의상/장식 레이어 이미지 생성기 (256x256 투명 PNG, ruri.png 와 같은 캔버스에 겹쳐 그려짐).
실제 일러스트가 나오면 www/assets/outfits/<id>.png 를 같은 이름·같은 크기로 덮어쓰면 됩니다.
사용: python3 tools/gen_outfits.py [id ...]
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from gen_characters import Pen, circle, rgb, tube, OL, S, OUT, HERE

DEST = os.path.join(HERE, '..', 'www', 'assets', 'outfits')

def mirror(pts): return [(S - x, y) for x, y in pts]

def build(oid):
    p = Pen()
    if oid == 'straw_hat':
        p.ell([300, 30, 724, 270], '#ecd080'); p.rr([312, 180, 712, 250], 20, '#d84a4a', 10)
        p.ell([110, 190, 914, 340], '#e8c870')
        p.d.arc([140, 205, 884, 320], 10, 170, fill=rgb('#c8a040'), width=8)
    elif oid == 'flower_crown':
        cols = ['#ff9ec0', '#ffffff', '#ffd23a', '#ff9ec0', '#ffffff']
        n = 9
        for i in range(n):
            th = math.radians(22 + i * (136 / (n - 1)))
            x, y = 512 + 340 * math.cos(th), 330 - 215 * math.sin(th)
            p.ell([x - 22, y - 12, x + 22, y + 12], '#5ab85a', 6)
        for i in range(n):
            th = math.radians(22 + i * (136 / (n - 1)))
            x, y = 512 + 340 * math.cos(th), 330 - 215 * math.sin(th)
            circle(p, (x, y), 36, cols[i % len(cols)], 8); circle(p, (x, y), 13, '#ffb020' if cols[i % len(cols)] != '#ffd23a' else '#ff8a3a', 0)
    elif oid == 'cat_ears':
        for sgn in (1, -1):
            f = (lambda pts: pts) if sgn == 1 else mirror
            p.poly(f([(215, 310), (250, 50), (430, 175)]), '#ffffff')
            p.poly(f([(258, 250), (268, 125), (362, 188)]), '#ff9ab0', 0)
        p.d.arc([160, 70, 864, 650], 205, 335, fill=OL, width=44); p.d.arc([160, 70, 864, 650], 205, 335, fill=rgb('#ff9ab0'), width=26)
    elif oid == 'round_glasses':
        for cx in (400, 624): p.d.ellipse([cx - 82, 418, cx + 82, 582], outline=OL, width=18); p.d.ellipse([cx - 76, 424, cx + 76, 576], outline=rgb('#8a5a2a'), width=8)
        p.d.line([(480, 500), (544, 500)], fill=OL, width=14)
    elif oid == 'sunglasses':
        for x0 in (318, 548): p.rr([x0, 440, x0 + 160, 570], 40, '#26263a', 12)
        p.d.line([(478, 490), (548, 490)], fill=OL, width=16); p.d.line([(340, 465), (380, 465)], fill=rgb('#8a8aaa'), width=8); p.d.line([(570, 465), (610, 465)], fill=rgb('#8a8aaa'), width=8)
    elif oid == 'red_scarf':
        p.rr([320, 672, 704, 782], 50, '#e0404a'); p.rr([590, 740, 690, 930], 30, '#c8303a')
        for x in (400, 500, 600): p.d.line([(x, 690), (x - 20, 770)], fill=rgb('#ff8a8a'), width=10)
    elif oid == 'bow_tie':
        p.poly([(512, 740), (380, 680), (380, 800)], '#c83a5a'); p.poly([(512, 740), (644, 680), (644, 800)], '#c83a5a'); circle(p, (512, 740), 32, '#a82a48')
    elif oid == 'wings':   # 뒤쪽 레이어
        w = [(390, 730), (260, 600), (110, 540), (50, 640), (120, 700), (60, 790), (170, 830), (320, 810)]
        p.poly(w, '#ffffff'); p.poly(mirror(w), '#ffffff')
        for x0, y0, x1, y1 in ((300, 700, 130, 600), (290, 740, 110, 720), (300, 770, 130, 800)):
            p.d.line([(x0, y0), (x1, y1)], fill=rgb('#cfe6ff'), width=10); p.d.line([(S - x0, y0), (S - x1, y1)], fill=rgb('#cfe6ff'), width=10)
    elif oid == 'umbrella':
        p.d.line([(735, 800), (835, 420)], fill=OL, width=34); p.d.line([(735, 800), (835, 420)], fill=rgb('#8a5a2a'), width=18)
        p.d.pieslice([640, 220, 1020, 600], 180, 360, fill=rgb('#4a8fe0'), outline=OL, width=14)
        for a in (215, 250, 290, 325): p.d.line([(830, 410), (830 + 190 * math.cos(math.radians(a)), 410 + 190 * math.sin(math.radians(a)))], fill=rgb('#2a6ac0'), width=8)
    elif oid == 'light_stick':   # 팡파레 응원봉: 파랑(블루) + 보라(퍼플) 반반 별
        cx, cy, R, r = 900, 470, 100, 44
        pts = []
        for i in range(10):
            a = math.radians(-90 + i * 36); rr = R if i % 2 == 0 else r
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        p.d.line([(735, 800), (880, 560)], fill=OL, width=40); p.d.line([(735, 800), (880, 560)], fill=rgb('#e8e8f4'), width=22)
        circle(p, (878, 556), 20, '#9a5bd6', 10)
        p.alpha_ell([cx - 140, cy - 140, cx + 140, cy + 140], '#ffe9ff', 90)          # 은은한 빛
        p.poly(pts, '#3a8dff')
        half = Image.new('RGBA', p.im.size, (0, 0, 0, 0)); from PIL import ImageDraw as _D
        _D.Draw(half).polygon(pts, fill=rgb('#9a5bd6'))
        mask = Image.new('L', p.im.size, 0); _D.Draw(mask).rectangle([cx, 0, S, S], fill=255)
        p.im.paste(half, (0, 0), Image.composite(half.split()[3], Image.new('L', p.im.size, 0), mask))
        p.d.line(pts + [pts[0]], fill=OL, width=14, joint='curve')
        for x, y, r2 in ((cx - 30, cy - 20, 10), (cx + 36, cy + 8, 7)): circle(p, (x, y), r2, '#ffffff', 0)
    elif oid == 'stone_candy':   # 돌사탕: 솜사탕 분홍이 소용돌이치는 울퉁불퉁한 돌 모양 막대사탕
        cx, cy = 888, 500
        p.d.line([(735, 800), (860, 580)], fill=OL, width=36); p.d.line([(735, 800), (860, 580)], fill=rgb('#fff6ea'), width=18)
        p.poly([(cx - 104, cy + 18), (cx - 84, cy - 66), (cx - 22, cy - 104), (cx + 58, cy - 92), (cx + 106, cy - 28), (cx + 98, cy + 52), (cx + 40, cy + 100), (cx - 50, cy + 92)], '#a4a8b8')
        sw = [(cx + (8 + 11.5 * t) * math.cos(t), cy + (8 + 11.5 * t) * math.sin(t)) for t in [i * .12 for i in range(52)]]
        p.d.line(sw, fill=rgb('#ffb3d4'), width=20, joint='curve')
        for x, y in sw: circle(p, (x, y), 10, '#ffb3d4', 0)
        for x, y, r2 in ((cx - 50, cy - 56, 12), (cx - 26, cy - 74, 7)): circle(p, (x, y), r2, '#ffffff', 0)
        for x, y, r2 in ((cx + 74, cy + 32, 8), (cx - 72, cy + 40, 7), (cx + 62, cy - 62, 6)): circle(p, (x, y), r2, '#7d8194', 0)
    elif oid == 'halo':   # 헤일로: 머리 위에 떠 있는 금빛 고리 + 작은 깃털
        p.alpha_ell([290, 0, 734, 150], '#fff3b0', 90)                               # 은은한 빛
        box = [340, 22, 684, 118]
        p.d.ellipse(box, outline=OL, width=36); p.d.ellipse([349, 31, 675, 109], outline=rgb('#ffd95a'), width=18)
        p.d.arc([352, 34, 672, 106], 195, 285, fill=rgb('#fffbe0'), width=8)
        f = [(668, 78), (716, 36), (778, 22), (790, 50), (764, 92), (708, 112)]      # 고리에 꽂힌 깃털
        p.poly(f, '#ffffff', 10); p.d.line([(672, 96), (766, 42)], fill=rgb('#ffc2dc'), width=8)
    elif oid == 'cat_tail':   # 고양이 꼬리 (뒤쪽 레이어): 구름이(하양) → 치즈(주황) → 밤이(까망) 조각을 이은 삼색 꼬리
        tube(p, [(470, 800), (330, 900), (170, 900), (84, 790), (130, 660), (70, 590)], 44, [(.42, '#ffffff'), (.72, '#f7b45c'), (1, '#57506a')])
        p.poly([(318, 888), (262, 836), (262, 940)], '#ff7aa8', 10); p.poly([(318, 888), (374, 836), (374, 940)], '#ff7aa8', 10); circle(p, (318, 888), 22, '#ff9ec0', 9)   # 리본
    return p.im

IDS = ['straw_hat', 'flower_crown', 'cat_ears', 'round_glasses', 'sunglasses', 'red_scarf', 'bow_tie', 'wings', 'umbrella', 'light_stick', 'stone_candy', 'halo', 'cat_tail']
if __name__ == '__main__':
    os.makedirs(DEST, exist_ok=True)
    for oid in sys.argv[1:] or IDS:   # 인자를 주면 그 이미지만 생성
        build(oid).resize((OUT, OUT), Image.LANCZOS).save(os.path.join(DEST, oid + '.png')); print('saved', oid)
