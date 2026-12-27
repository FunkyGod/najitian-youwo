#!/usr/bin/env python3
"""将 dist/assets/audio 压缩为 dist/audio-compact（同名 MP3，低码率），供各平台适配包复用。"""
import os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'dist', 'assets', 'audio')
DST = os.path.join(ROOT, 'dist', 'audio-compact')
FF = imageio_ffmpeg.get_ffmpeg_exe()

if os.path.exists(DST):
    shutil.rmtree(DST)
os.makedirs(DST, exist_ok=True)

jobs = []
for f in sorted(os.listdir(SRC)):
    if not f.lower().endswith('.mp3'):
        continue
    name = os.path.splitext(f)[0]
    # BGM 56kbps 立体声；短音效 48kbps 单声道；极短 UI 音效 40kbps
    if name.startswith('bgm_'):
        br, ch = '56k', '2'
    elif name in ('sfx_click', 'sfx_page'):
        br, ch = '40k', '1'
    else:
        br, ch = '48k', '1'
    jobs.append((os.path.join(SRC, f), os.path.join(DST, f), br, ch))

def run(job):
    src, dst, br, ch = job
    cmd = [FF, '-y', '-loglevel', 'error', '-i', src, '-c:a', 'libmp3lame', '-b:a', br, '-ac', ch, dst]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        return f'FAIL {src}: {r.stderr[-300:]}'
    return None

with ThreadPoolExecutor(max_workers=6) as ex:
    errs = [e for e in ex.map(run, jobs) if e]
if errs:
    print('\n'.join(errs))
    sys.exit(1)

def du(path):
    total = 0
    for base, _, files in os.walk(path):
        for f in files:
            total += os.path.getsize(os.path.join(base, f))
    return total

print(f'[compress-audio] {len(jobs)} files -> {DST} ({du(DST)/1048576:.2f} MiB)')
