import base64
import io
import numpy as np
from PIL import Image, ImageFilter, ImageOps, ImageStat


def load_and_preprocess_image(raw_bytes: bytes) -> tuple[Image.Image, dict]:
    """
    Validates image integrity, applies EXIF orientation correction,
    applies gentle contrast normalization and denoising where helpful,
    and extracts dominant color palette.
    """
    img = Image.open(io.BytesIO(raw_bytes))
    img.load()
    img = ImageOps.exif_transpose(img).convert("RGB")
    width, height = img.size

    # Measure dynamic range; normalize contrast gently if very flat.
    stat = ImageStat.Stat(img.convert("L"))
    stddev = stat.stddev[0] if stat.stddev else 50.0
    working = img.copy()
    contrast_applied = False
    if stddev < 28.0:
        working = ImageOps.autocontrast(working, cutoff=1)
        contrast_applied = True

    # Light median denoise for noisy compressed posters without blurring crisp edges.
    if max(width, height) >= 800:
        working = working.filter(ImageFilter.MedianFilter(size=3))

    palette = extract_palette(img, n_colors=5)
    meta = {
        "width": width,
        "height": height,
        "contrast_applied": contrast_applied,
        "luma_stddev": round(float(stddev), 2),
    }
    return working, {"palette": palette, "meta": meta}


def extract_palette(img: Image.Image, n_colors: int = 5) -> list[str]:
    thumb = img.copy()
    thumb.thumbnail((160, 160))
    quant = thumb.quantize(colors=n_colors, method=Image.Quantize.MEDIANCUT)
    pal = quant.getpalette() or []
    counts = quant.getcolors() or []
    counts.sort(key=lambda item: item[0], reverse=True)
    hex_colors: list[str] = []
    for _, idx in counts[:n_colors]:
        base = idx * 3
        if base + 2 < len(pal):
            r, g, b = pal[base], pal[base + 1], pal[base + 2]
            hex_colors.append(f"#{r:02X}{g:02X}{b:02X}")
    return hex_colors or ["#09090B", "#FACC15", "#FFFFFF"]


def image_to_data_url(img: Image.Image, fmt: str = "PNG") -> str:
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    mime = "image/png" if fmt.upper() == "PNG" else "image/jpeg"
    return f"data:{mime};base64,{encoded}"


def data_url_to_image(data_url_or_b64: str) -> Image.Image:
    payload = data_url_or_b64.split(",", 1)[1] if "," in data_url_or_b64 else data_url_or_b64
    raw = base64.b64decode(payload)
    img = Image.open(io.BytesIO(raw))
    img.load()
    return img.convert("RGB")
