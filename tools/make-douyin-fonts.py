#!/usr/bin/env python3
"""为抖音小站适配包生成中文字体子集：仅保留游戏内实际用到的字符，避免中文方框与体积膨胀。"""
import os, json, subprocess, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'publish', 'douyin', 'fonts')
os.makedirs(OUT, exist_ok=True)

chars = set()
def add(text):
    if isinstance(text, str):
        for ch in text:
            chars.add(ch)

def walk_json(obj):
    if isinstance(obj, str): add(obj)
    elif isinstance(obj, list):
        for x in obj: walk_json(x)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            add(k); walk_json(v)

walk_json(json.load(open(os.path.join(ROOT, 'src/story/story.json'), encoding='utf-8')))
walk_json(json.load(open(os.path.join(ROOT, 'src/story/fallback.json'), encoding='utf-8')))
for p in glob.glob(os.path.join(ROOT, 'src/douyin/**/*.js'), recursive=True):
    add(open(p, encoding='utf-8').read())
# 基础 ASCII、常用标点与 UI 符号兜底
add(''.join(chr(i) for i in range(32, 127)))
add('，。！？…、；：—~～“”‘’《》·「」『』（）【】♥？✕ ')
text = ''.join(sorted(chars))
txt_path = os.path.join(OUT, 'chars.txt')
open(txt_path, 'w', encoding='utf-8').write(text)

LOCAL_FONTS = os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'Microsoft', 'Windows', 'Fonts')
WIN_FONTS = os.path.join(os.environ.get('WINDIR', 'C:/Windows'), 'Fonts')
def find_font(name):
    for d in (LOCAL_FONTS, WIN_FONTS):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return p
    raise SystemExit(f'未找到字体：{name}')

FONTS = [
    (find_font('LXGWWenKai-Regular.ttf'), 'BodySubset.ttf'),
    (find_font('LXGWWenKai-Medium.ttf'), 'TitleSubset.ttf'),
]
for src, name in FONTS:
    dst = os.path.join(OUT, name)
    cmd = ['python', '-m', 'fontTools.subset', src, '--text-file=' + txt_path, '--output-file=' + dst, '--layout-features=*', '--no-hinting', '--desubroutinize']
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print('FAIL', name, r.stderr[-500:])
        raise SystemExit(1)
    print(name, os.path.getsize(dst), 'bytes; chars=', len(chars))
