#!/usr/bin/env python3
"""TapTap 开发者平台宣传素材：横版 1920x1080、方图 1440x1440、图标 512x512。
基于原创水彩主视觉（Art 生成，raw 原图保留在 materials/raw/）叠加统一风格标题排版。
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAT = os.path.join(ROOT, 'publish', 'taptap-platform', 'materials')
RAW = os.path.join(MAT, 'raw')
def _find_font(name):
    candidates = [
        os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'Microsoft', 'Windows', 'Fonts', name),
        os.path.join(os.environ.get('WINDIR', 'C:/Windows'), 'Fonts', name),
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    raise SystemExit(f'未找到字体：{name}')

F_KAI = _find_font('LXGWWenKai-Medium.ttf')
F_SANS = _find_font('MiSans-Medium.ttf')
F_SANS_M = _find_font('MiSans-Regular.ttf')
F_LATIN = _find_font('NotoSansSC-VF.ttf')

TITLE = '那几天，有我'
SUB = 'SOME DAYS, WITH YOU'
BROWN = (92, 58, 44)
BROWN_SOFT = (128, 86, 66)
CORAL = (224, 128, 108)


def draw_tracked(draw, xy, text, font, fill, tracking=0, anchor='la', shadow=None):
    """逐字绘制支持字间距；xy 为起始坐标（anchor: la=左对齐, ma=居中）"""
    widths = [draw.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x, y = xy
    if anchor == 'ma':
        x -= total / 2
    elif anchor == 'ra':
        x -= total
    for ch, w in zip(text, widths):
        if shadow:
            draw.text((x + shadow[0], y + shadow[1]), ch, font=font, fill=shadow[2])
        draw.text((x, y), ch, font=font, fill=fill)
        x += w + tracking
    return total


def draw_heart(d, cx, cy, r, fill):
    """用几何图形绘制小爱心，避免字体缺字"""
    d.ellipse([cx - r, cy - r * 0.55, cx, cy + r * 0.35], fill=fill)
    d.ellipse([cx, cy - r * 0.55, cx + r, cy + r * 0.35], fill=fill)
    d.polygon([(cx - r * 0.92, cy + 0.02 * r), (cx + r * 0.92, cy + 0.02 * r), (cx, cy + r * 1.15)], fill=fill)


def make_banner():
    im = Image.open(os.path.join(RAW, 'banner-raw.png')).convert('RGB').resize((1920, 1080), Image.LANCZOS)
    overlay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    # 左侧留白轻微暖色提亮，保证标题清晰但不破坏整体画面
    for x in range(0, 760):
        a = int(60 * max(0.0, 1 - x / 760))
        d.line([(x, 0), (x, 1080)], fill=(252, 244, 232, a))

    title_font = ImageFont.truetype(F_KAI, 132)
    sub_font = ImageFont.truetype(F_LATIN, 27)
    tag_font = ImageFont.truetype(F_KAI, 38)
    small_font = ImageFont.truetype(F_SANS_M, 25)

    # 标题分两行：那几天，/ 有我 —— 竖排式留白构图，避免压到人物
    tx = 112
    ty = 300
    # 柔光描边阴影
    for ch_i, line in enumerate(['那几天，', '有我']):
        # PIL 多层轻微偏移模拟柔和底光
        for dx, dy, col in [(3, 4, (255, 250, 242, 170)), (2, 3, (255, 248, 238, 150))]:
            pass
        draw_tracked(d, (tx, ty + ch_i * 158), line, title_font, BROWN, tracking=10, shadow=(3, 4, (255, 249, 240)))
    # 装饰细线 + 小爱心
    ly = ty + 2 * 158 + 14
    d.line([(tx + 4, ly), (tx + 150, ly)], fill=BROWN_SOFT + (220,), width=2)
    draw_heart(d, tx + 174, ly - 1, 10, CORAL + (235,))
    d.line([(tx + 200, ly), (tx + 346, ly)], fill=BROWN_SOFT + (220,), width=2)
    # 英文副标题
    draw_tracked(d, (tx + 2, ly + 30), SUB, sub_font, BROWN_SOFT, tracking=5)
    out = Image.alpha_composite(im.convert('RGBA'), overlay).convert('RGB')
    p = os.path.join(MAT, 'banner-1920x1080.jpg')
    out.save(p, 'JPEG', quality=90, optimize=True, progressive=True)
    print('banner ->', p, out.size, os.path.getsize(p))


def make_square():
    im = Image.open(os.path.join(RAW, 'square-raw.png')).convert('RGB').resize((1440, 1440), Image.LANCZOS)
    overlay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    # 顶部留白区轻暖色提亮
    for y in range(0, 330):
        a = int(70 * max(0.0, 1 - y / 330))
        d.line([(0, y), (1440, y)], fill=(252, 245, 234, a))

    title_font = ImageFont.truetype(F_KAI, 138)
    sub_font = ImageFont.truetype(F_LATIN, 27)

    draw_tracked(d, (720, 78), TITLE, title_font, BROWN, tracking=14, anchor='ma', shadow=(3, 4, (255, 249, 240)))
    draw_tracked(d, (720, 248), SUB, sub_font, BROWN_SOFT, tracking=7, anchor='ma')
    # 小爱心点缀
    draw_heart(d, 720, 308, 11, CORAL + (235,))

    out = Image.alpha_composite(im.convert('RGBA'), overlay).convert('RGB')
    p = os.path.join(MAT, 'square-1440x1440.jpg')
    out.save(p, 'JPEG', quality=90, optimize=True, progressive=True)
    print('square ->', p, out.size, os.path.getsize(p))


def make_icon():
    im = Image.open(os.path.join(RAW, 'icon-raw.png')).convert('RGB').resize((512, 512), Image.LANCZOS)
    p = os.path.join(MAT, 'icon-512.png')
    im.save(p, 'PNG', optimize=True)
    print('icon ->', p, im.size, os.path.getsize(p))


if __name__ == '__main__':
    os.makedirs(MAT, exist_ok=True)
    make_banner()
    make_square()
    make_icon()
