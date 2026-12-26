"""Process raw art in assets/art/ into web assets under public/assets/."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageDraw
import io

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "assets" / "art"
PUB = ROOT / "public" / "assets"
for d in ("bg", "char", "cg", "ui"):
    (PUB / d).mkdir(parents=True, exist_ok=True)

BGS = [
    "bg_title", "bg_bedroom_boy", "bg_bedroom_girl", "bg_kitchen",
    "bg_convenience_store", "bg_living_room", "bg_balcony_night",
    "bg_street_morning", "bg_street_evening", "bg_clinic",
]
CGS = ["cg_ending_1", "cg_ending_2", "cg_ending_3", "cg_ending_4"]
CHARS = [
    "girl_normal", "girl_pain", "girl_smile", "girl_shy", "girl_angry",
    "girl_touched", "boy_normal", "boy_worry", "boy_smile", "boy_panic",
]


def save_jpeg_fit(im: Image.Image, out: Path, limit: int, q_start: int = 86):
    im = im.convert("RGB").resize((1080, 1920), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.1, percent=55, threshold=3))
    for q in range(q_start, 60, -1):
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q, optimize=True, progressive=True, subsampling=1)
        if buf.tell() <= limit:
            out.write_bytes(buf.getvalue())
            return q, buf.tell()
    raise RuntimeError(f"cannot fit {out}")


def alpha_bbox(im: Image.Image, thresh: int = 24):
    a = im.getchannel("A").point(lambda v: 255 if v > thresh else 0)
    return a.getbbox()


def process_portrait(name: str):
    src = Image.open(RAW / f"{name}_raw.png").convert("RGBA")
    bbox = alpha_bbox(src)
    im = src.crop(bbox)
    # canvas 900x1400; 10% top headroom; character occupies remaining 90%
    W, H = 900, 1400
    top = 140
    max_w, max_h = W, H - top
    scale = min(max_w / im.width, max_h / im.height)
    nw, nh = round(im.width * scale), round(im.height * scale)
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    x = (W - nw) // 2
    y = H - nh  # bottom aligned, top = 140 when height-limited
    canvas.alpha_composite(im, (x, y))
    out = PUB / "char" / f"{name}.png"
    canvas.save(out, "PNG", optimize=True)
    size = out.stat().st_size
    if size > 600 * 1024:
        # Reduce colors while preserving alpha
        for colors in (256, 192, 128):
            q = canvas.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            buf = io.BytesIO()
            q.save(buf, "PNG", optimize=True)
            if buf.tell() <= 600 * 1024:
                out.write_bytes(buf.getvalue())
                size = buf.tell()
                break
        else:
            out.write_bytes(buf.getvalue())
            size = buf.tell()
    return out, size, canvas.size


def make_placeholder():
    W, H = 540, 960
    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    top = (245, 235, 220)
    bottom = (168, 200, 224)
    for y in range(H):
        t = y / (H - 1)
        c = tuple(round(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
        d.line([(0, y), (W, y)], fill=c)
    # soft hill
    d.ellipse((-120, 620, 420, 1120), fill=(127, 163, 122))
    d.ellipse((220, 700, 700, 1200), fill=(122, 156, 116))
    # simple heart
    cx, cy, s = W // 2, 400, 70
    d.ellipse((cx - s, cy - s // 2, cx, cy + s // 2), fill=(232, 180, 160))
    d.ellipse((cx, cy - s // 2, cx + s, cy + s // 2), fill=(232, 180, 160))
    d.polygon([(cx - s + 6, cy + s // 4), (cx + s - 6, cy + s // 4), (cx, cy + s + 10)], fill=(232, 180, 160))
    out = PUB / "placeholder.jpg"
    im.save(out, "JPEG", quality=82, optimize=True, progressive=True)
    return out, out.stat().st_size


def main():
    report = []
    for name in BGS:
        im = Image.open(RAW / f"{name}_raw.png")
        out = PUB / "bg" / f"{name}.jpg"
        q, size = save_jpeg_fit(im, out, 450 * 1024, 85)
        report.append((f"bg/{name}.jpg", size, f"q={q}"))
    for name in CGS:
        im = Image.open(RAW / f"{name}_raw.png")
        out = PUB / "cg" / f"{name}.jpg"
        q, size = save_jpeg_fit(im, out, 520 * 1024, 88)
        report.append((f"cg/{name}.jpg", size, f"q={q}"))
    for name in CHARS:
        out, size, dim = process_portrait(name)
        report.append((f"char/{name}.png", size, f"{dim[0]}x{dim[1]}"))
    out, size = make_placeholder()
    report.append(("placeholder.jpg", size, "540x960"))
    for r in report:
        print(f"{r[0]:32s} {r[1]/1024:7.1f} KB  {r[2]}")


if __name__ == "__main__":
    main()
