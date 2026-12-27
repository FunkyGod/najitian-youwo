#!/usr/bin/env python3
"""抖音小站不允许 .webp/.ogg：把 public/assets 图片压成 JPG/PNG（缩小尺寸 + 优化），保持原扩展名与目录结构。
用法: python tools/compress-images-douyin.py [目标目录]
"""
import os, sys, shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets')
DST = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'publish', 'douyin', 'assets')

def out_path(rel):
    p = os.path.join(DST, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    return p

total_in = total_out = 0
for base, _, files in os.walk(SRC):
    for f in sorted(files):
        src = os.path.join(base, f)
        ext = os.path.splitext(f)[1].lower()
        if ext not in ('.jpg', '.jpeg', '.png'):
            continue
        rel = os.path.relpath(src, SRC)
        dst = out_path(rel)
        size_in = os.path.getsize(src)
        total_in += size_in
        im = Image.open(src)
        if ext in ('.jpg', '.jpeg'):
            w, h = im.size
            if w > 810:
                im = im.resize((810, round(h * 810 / w)), Image.LANCZOS)
            im.convert('RGB').save(dst, 'JPEG', quality=72, optimize=True, progressive=True)
        else:
            # 角色立绘：保持 P 透明通道，缩小到 675x1050 并优化
            w, h = im.size
            if w > 675:
                im = im.resize((675, round(h * 675 / w)), Image.LANCZOS)
            im.save(dst, 'PNG', optimize=True, compress_level=9)
            if os.path.getsize(dst) > size_in * 0.95:
                shutil.copy2(src, dst)
        size_out = os.path.getsize(dst)
        total_out += size_out
        print(f'{rel}: {size_in} -> {size_out}')
print(f'[compress-images-douyin] {total_in/1048576:.2f} MiB -> {total_out/1048576:.2f} MiB -> {DST}')
