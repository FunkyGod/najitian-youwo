#!/usr/bin/env python3
"""把 public/assets 的图片压缩为 WebP 到指定目录（placeholder.webp / bg/*.webp / cg/*.webp / char/*.webp）。
用法: python tools/compress-images.py [目标目录] [quality]
"""
import os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets')
DST = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'assets-webp')
QUALITY = int(sys.argv[2]) if len(sys.argv) > 2 else 72

total_in = total_out = count = 0
for base, _, files in os.walk(SRC):
    for f in sorted(files):
        src = os.path.join(base, f)
        ext = os.path.splitext(f)[1].lower()
        if ext not in ('.jpg', '.jpeg', '.png'):
            continue
        rel = os.path.relpath(src, SRC)
        out_rel = os.path.splitext(rel)[0] + '.webp'
        dst = os.path.join(DST, out_rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        im = Image.open(src)
        if im.mode in ('P', 'LA'):
            im = im.convert('RGBA')
        elif im.mode not in ('RGB', 'RGBA'):
            im = im.convert('RGB')
        im.save(dst, 'WEBP', quality=QUALITY, method=6)
        size_in = os.path.getsize(src)
        size_out = os.path.getsize(dst)
        total_in += size_in
        total_out += size_out
        count += 1
        print(f'{out_rel}: {size_in} -> {size_out}')

print(f'[compress-images] {count} files, {total_in/1048576:.2f} MiB -> {total_out/1048576:.2f} MiB (q={QUALITY}) -> {DST}')
