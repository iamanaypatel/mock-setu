#!/usr/bin/env python3
"""Generate crisp Mock Setu brand mark, horizontal logo, and favicon assets."""
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "public" / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)

MARK_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Mock Setu mark">
  <rect x="2" y="2" width="60" height="60" rx="14" fill="#1D4ED8"/>
  <path d="M12 42 C18 22, 46 22, 52 42" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
  <path d="M10 44 H54" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>
  <line x1="22" y1="29" x2="22" y2="44" stroke="#DBEAFE" stroke-width="3" stroke-linecap="round"/>
  <line x1="32" y1="25" x2="32" y2="44" stroke="#DBEAFE" stroke-width="3" stroke-linecap="round"/>
  <line x1="42" y1="29" x2="42" y2="44" stroke="#DBEAFE" stroke-width="3" stroke-linecap="round"/>
  <circle cx="32" cy="17" r="3.5" fill="#FFFFFF"/>
</svg>
"""

LOGO_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 64" width="260" height="64" role="img" aria-label="Mock Setu">
  <rect x="2" y="4" width="56" height="56" rx="13" fill="#1D4ED8"/>
  <path d="M11 40 C16.5 22, 43.5 22, 49 40" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M9.5 42.5 H50.5" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  <line x1="20.5" y1="28.5" x2="20.5" y2="42.5" stroke="#DBEAFE" stroke-width="2.8" stroke-linecap="round"/>
  <line x1="30" y1="24.5" x2="30" y2="42.5" stroke="#DBEAFE" stroke-width="2.8" stroke-linecap="round"/>
  <line x1="39.5" y1="28.5" x2="39.5" y2="42.5" stroke="#DBEAFE" stroke-width="2.8" stroke-linecap="round"/>
  <circle cx="30" cy="17.5" r="3.2" fill="#FFFFFF"/>
  <text x="72" y="34" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="25" font-weight="800" fill="#111827" letter-spacing="-0.4">Mock <tspan fill="#1D4ED8">Setu</tspan></text>
  <text x="73" y="51" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="11.5" font-weight="600" fill="#4B5563" letter-spacing="0.3">BILINGUAL CBT PRACTICE</text>
</svg>
"""

(ASSETS / "logo-mark.svg").write_text(MARK_SVG, encoding="utf-8")
(ASSETS / "logo.svg").write_text(LOGO_SVG, encoding="utf-8")

def draw_mark_image(size: int) -> Image.Image:
    scale = 4
    S = size * scale
    img = Image.new("RGBA", (S, S), (255, 255, 255, 0))
    d = ImageDraw.Draw(img)
    pad = int(2 * S / 64)
    r = int(14 * S / 64)
    d.rounded_rectangle([pad, pad, S - pad, S - pad], radius=r, fill=(29, 78, 216, 255))

    def pt(x, y):
        return (x * S / 64.0, y * S / 64.0)

    # Pillars (drawn BEFORE arch so arch smoothly caps them)
    pw = max(2, int(2.8 * S / 64))
    for px, py_top in [(22, 31), (32, 27), (42, 31)]:
        d.line([pt(px, py_top), pt(px, 44)], fill=(219, 234, 254, 255), width=pw)

    # Arch (cubic Bezier)
    pts = []
    for i in range(41):
        t = i / 40.0
        u = 1 - t
        x = u**3 * 12 + 3 * u**2 * t * 18 + 3 * u * t**2 * 46 + t**3 * 52
        y = u**3 * 42 + 3 * u**2 * t * 22 + 3 * u * t**2 * 22 + t**3 * 42
        pts.append(pt(x, y))
    arch_w = max(3, int(5 * S / 64))
    d.line(pts, fill=(255, 255, 255, 255), width=arch_w, joint="curve")
    rad = arch_w / 2.0
    for cx, cy in [pts[0], pts[-1]]:
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(255, 255, 255, 255))

    # Deck line
    deck_w = max(3, int(4.5 * S / 64))
    p_l, p_r = pt(10, 44), pt(54, 44)
    d.line([p_l, p_r], fill=(255, 255, 255, 255), width=deck_w)
    dr = deck_w / 2.0
    for cx, cy in [p_l, p_r]:
        d.ellipse([cx - dr, cy - dr, cx + dr, cy + dr], fill=(255, 255, 255, 255))

    # Beacon dot
    cx, cy = pt(32, 16.5)
    cr = 3.5 * S / 64.0
    d.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(255, 255, 255, 255))

    return img.resize((size, size), Image.Resampling.LANCZOS)

def find_font(bold=False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/SFNS.ttf",
    ]
    for c in candidates:
        if Path(c).exists():
            return c
    return None

def draw_full_logo() -> Image.Image:
    W, H = 430, 128
    img = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    mark = draw_mark_image(112)
    img.paste(mark, (8, 8), mark)
    d = ImageDraw.Draw(img)
    bold_path = find_font(bold=True)
    reg_path = find_font(bold=False)
    title_font = ImageFont.truetype(bold_path, 48) if bold_path else ImageFont.load_default()
    sub_font = ImageFont.truetype(bold_path or reg_path, 19) if (bold_path or reg_path) else ImageFont.load_default()

    x0 = 136
    y0 = 18
    mock_txt = "Mock "
    d.text((x0, y0), mock_txt, font=title_font, fill=(17, 24, 39, 255))
    bbox = d.textbbox((x0, y0), mock_txt, font=title_font)
    setu_x = bbox[2]
    d.text((setu_x, y0), "Setu", font=title_font, fill=(29, 78, 216, 255))
    sub_bbox = d.textbbox((x0 + 2, 78), "BILINGUAL CBT PRACTICE", font=sub_font)
    setu_bbox = d.textbbox((setu_x, y0), "Setu", font=title_font)
    d.text((x0 + 2, 78), "BILINGUAL CBT PRACTICE", font=sub_font, fill=(75, 85, 99, 255))
    max_x = max(sub_bbox[2], setu_bbox[2]) + 16
    return img.crop((0, 0, max_x, H))

mark_128 = draw_mark_image(128)
favicon_64 = draw_mark_image(64)
logo_520 = draw_full_logo()

mark_png = ASSETS / "_tmp_mark.png"
logo_png = ASSETS / "_tmp_logo.png"
favicon_png = ASSETS / "favicon.png"

mark_128.save(mark_png, "PNG")
logo_520.save(logo_png, "PNG")
favicon_64.save(favicon_png, "PNG")

subprocess.run(["cwebp", "-lossless", "-q", "95", str(mark_png), "-o", str(ASSETS / "logo-mark.webp")], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
subprocess.run(["cwebp", "-lossless", "-q", "95", str(logo_png), "-o", str(ASSETS / "logo.webp")], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

mark_png.unlink(missing_ok=True)
logo_png.unlink(missing_ok=True)
print("Generated:", sorted(p.name for p in ASSETS.iterdir()))
