#!/usr/bin/env python3
"""콩콩이(펫) 원본 이미지를 게임용 256x256 투명 PNG 로 변환 (내용을 아래쪽 정렬).
사용: python3 tools/prep_pet.py  (원본: tools/source/kongkong_original.png)"""
import os
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__))
im = Image.open(os.path.join(H, 'source', 'kongkong_original.png')).convert('RGBA')
im = im.crop(im.split()[3].getbbox())
w = 248; im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
out = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); out.alpha_composite(im, ((256 - w) // 2, 256 - im.height - 8))
out.save(os.path.join(H, '..', 'www', 'assets', 'characters', 'kongkong.png')); print('saved', im.size)
