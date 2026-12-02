import os
import re
import json
import base64
import io
import requests
import numpy as np
from PIL import Image
from scipy import ndimage
from .schemas import DetectedTextRegion, RoleTag

PRICE_RE = re.compile(r"(₹|rs\.?|\$|€|£)\s*\d+|\b\d+\s*/-", re.I)
DISCOUNT_RE = re.compile(r"(\d+\s*%\s*off|buy\s*\d+\s*get\s*\d+|bogo|flat\s*\d+|free\s+delivery|offer|deal|combo)", re.I)
CONTACT_RE = re.compile(r"(\+?\d[\d\s\-]{7,}|www\.|https?://|@[a-z0-9_.]+|order\s+now|call)", re.I)


def classify_text_role(text: str, y_ratio: float, font_size: int) -> tuple[RoleTag, bool]:
    t = text.strip()
    if not t:
        return "general", False
    if PRICE_RE.search(t):
        return "price", False
    if DISCOUNT_RE.search(t):
        return "offer", False
    if CONTACT_RE.search(t):
        return "brand_contact", True
    if y_ratio < 0.16 and len(t) <= 34:
        return "brand_name", True
    if font_size >= 48:
        return "heading", False
    if y_ratio > 0.85:
        return "brand_contact", True
    if len(t.split()) <= 4:
        return "dish_name", False
    return "description", False


def _sample_text_color(img: Image.Image, bbox: list[int]) -> str:
    x, y, w, h = bbox
    crop = img.crop((max(0, x), max(0, y), min(img.width, x + w), min(img.height, y + h)))
    arr = np.asarray(crop, dtype=np.float32).reshape(-1, 3)
    if len(arr) == 0:
        return "#FFFFFF"
    # Pick high-contrast foreground pixel cluster relative to median background.
    bg = np.median(arr, axis=0)
    dists = np.linalg.norm(arr - bg, axis=1)
    fg = arr[dists > np.percentile(dists, 75)] if len(arr) > 8 else arr
    col = np.median(fg if len(fg) > 0 else arr, axis=0)
    return f"#{int(col[0]):02X}{int(col[1]):02X}{int(col[2]):02X}"


def _detect_candidate_text_boxes(img: Image.Image) -> list[list[int]]:
    """
    Structural candidate region detector using directional gradient energy
    when no OCR binary/API key is configured. Never fabricates text characters.
    """
    gray = np.asarray(img.convert("L"), dtype=np.float32)
    gx = np.abs(ndimage.sobel(gray, axis=1))
    gy = np.abs(ndimage.sobel(gray, axis=0))
    energy = gx + 0.5 * gy
    thresh = np.percentile(energy, 86)
    mask = energy > thresh
    # Horizontal morphological closing to merge letters into line bands
    struct = np.ones((3, max(9, img.width // 60)), dtype=bool)
    closed = ndimage.binary_closing(mask, structure=struct)
    labeled, num = ndimage.label(closed)
    boxes: list[list[int]] = []
    min_w = max(40, int(img.width * 0.06))
    min_h = max(14, int(img.height * 0.014))
    max_h = int(img.height * 0.22)
    for slice_tuple in ndimage.find_objects(labeled):
        if slice_tuple is None:
            continue
        ys, xs = slice_tuple
        w = int(xs.stop - xs.start)
        h = int(ys.stop - ys.start)
        if w >= min_w and min_h <= h <= max_h and (w / max(h, 1)) >= 1.4:
            boxes.append([int(xs.start), int(ys.start), w, h])
    boxes.sort(key=lambda b: (b[1], b[0]))
    return boxes[:18]


def _run_paddle_ocr(img: Image.Image) -> tuple[list[DetectedTextRegion], str]:
    from paddleocr import PaddleOCR  # type: ignore

    ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
    res = ocr.ocr(np.asarray(img), cls=True)
    regions: list[DetectedTextRegion] = []
    idx = 0
    for block in res or []:
        for line in block or []:
            pts, (text, conf) = line[0], line[1]
            xs = [int(p[0]) for p in pts]
            ys = [int(p[1]) for p in pts]
            x, y = max(0, min(xs)), max(0, min(ys))
            w = max(12, max(xs) - x)
            h = max(12, max(ys) - y)
            y_ratio = y / max(img.height, 1)
            font_est = max(14, int(h * 0.85))
            cat, is_brand = classify_text_role(text, y_ratio, font_est)
            center_x = x + w / 2
            align = "center" if abs(center_x - img.width / 2) < img.width * 0.12 else ("right" if x > img.width * 0.55 else "left")
            regions.append(
                DetectedTextRegion(
                    id=f"ocr_{idx}",
                    text=text,
                    bbox=[x, y, w, h],
                    confidence=round(float(conf), 3),
                    orientation=0.0,
                    reading_order=idx,
                    category=cat,
                    is_branding=is_brand,
                    font_size_est=font_est,
                    color_hex=_sample_text_color(img, [x, y, w, h]),
                    align=align,
                )
            )
            idx += 1
    return regions, "paddleocr"


def _run_vision_llm_ocr(img: Image.Image) -> tuple[list[DetectedTextRegion], str, list[str]]:
    openai_key = os.getenv("OPENAI_API_KEY")
    gemini_key = os.getenv("GEMINI_API_KEY")
    warnings: list[str] = []

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    prompt = (
        f"Analyze this restaurant promotional poster ({img.width}x{img.height} px). "
        "Extract every visible text block as JSON with key 'texts': a list of objects containing "
        "text, bbox ([x, y, width, height] in pixels), confidence (0..1), category "
        "(one of heading, subheading, dish_name, price, offer, description, brand_name, brand_contact, general), "
        "is_branding (boolean), align (left|center|right). Return ONLY valid JSON."
    )

    if openai_key:
        model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        resp = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {openai_key}"},
            json={
                "model": model,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{b64}"}},
                        ],
                    }
                ],
            },
            timeout=45.0,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        return _parse_llm_texts(img, parsed.get("texts", [])), f"openai:{model}", warnings

    if gemini_key:
        model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        resp = requests.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            headers={"x-goog-api-key": gemini_key},
            json={
                "contents": [
                    {
                        "parts": [
                            {"text": prompt},
                            {"inline_data": {"mime_type": "image/png", "data": b64}},
                        ]
                    }
                ],
                "generationConfig": {"responseMimeType": "application/json"},
            },
            timeout=45.0,
        )
        resp.raise_for_status()
        text_out = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text_out)
        return _parse_llm_texts(img, parsed.get("texts", [])), f"gemini:{model}", warnings

    raise RuntimeError("No Vision LLM key configured")


def _parse_llm_texts(img: Image.Image, items: list[dict]) -> list[DetectedTextRegion]:
    regions: list[DetectedTextRegion] = []
    for idx, item in enumerate(items):
        bbox = item.get("bbox") or [40, 40 + idx * 60, max(120, img.width // 2), 48]
        x, y, w, h = [int(v) for v in bbox[:4]]
        x = max(0, min(x, img.width - 10))
        y = max(0, min(y, img.height - 10))
        w = max(16, min(w, img.width - x))
        h = max(14, min(h, img.height - y))
        text = str(item.get("text", "")).strip()
        if not text:
            continue
        cat = item.get("category") or "general"
        valid_cats = {
            "heading", "subheading", "dish_name", "price", "offer",
            "description", "brand_name", "brand_contact", "general",
        }
        if cat not in valid_cats:
            cat, _ = classify_text_role(text, y / max(img.height, 1), max(16, int(h * 0.8)))
        regions.append(
            DetectedTextRegion(
                id=f"ocr_{idx}",
                text=text,
                bbox=[x, y, w, h],
                confidence=float(item.get("confidence", 0.85)),
                orientation=0.0,
                reading_order=idx,
                category=cat,
                is_branding=bool(item.get("is_branding", cat in {"brand_name", "brand_contact"})),
                font_size_est=max(16, int(h * 0.82)),
                color_hex=_sample_text_color(img, [x, y, w, h]),
                align=item.get("align", "left") if item.get("align") in {"left", "center", "right"} else "left",
            )
        )
    return regions


def detect_text_regions(img: Image.Image) -> tuple[list[DetectedTextRegion], str, list[str]]:
    warnings: list[str] = []
    try:
        regions, engine = _run_paddle_ocr(img)
        return regions, engine, warnings
    except ImportError:
        pass
    except Exception as exc:
        warnings.append(f"PaddleOCR failed ({exc}); falling back.")

    if os.getenv("OPENAI_API_KEY") or os.getenv("GEMINI_API_KEY"):
        try:
            regions, engine, llm_warnings = _run_vision_llm_ocr(img)
            return regions, engine, warnings + llm_warnings
        except Exception as exc:
            safe_err = re.sub(r"key=[^&\s)]+", "key=[REDACTED]", str(exc))
            if "403" in safe_err:
                warnings.append("Gemini API key returned 403 (enable billing in AI Studio or use PaddleOCR); falling back to structural box detection.")
            else:
                warnings.append(f"Vision LLM OCR unavailable ({safe_err[:120]}); falling back to structural text-box detection.")

    boxes = _detect_candidate_text_boxes(img)
    warnings.append(
        "No dedicated OCR engine (PaddleOCR or OPENAI_API_KEY/GEMINI_API_KEY) is active. "
        "Detected structural text bounding boxes with low confidence for manual text entry/review."
    )
    candidates: list[DetectedTextRegion] = []
    for idx, box in enumerate(boxes):
        x, y, w, h = box
        y_ratio = y / max(img.height, 1)
        cat: RoleTag = "brand_name" if y_ratio < 0.14 else ("brand_contact" if y_ratio > 0.86 else ("heading" if idx == 0 else "general"))
        candidates.append(
            DetectedTextRegion(
                id=f"ocr_box_{idx}",
                text="",
                bbox=box,
                confidence=0.25,
                orientation=0.0,
                reading_order=idx,
                category=cat,
                is_branding=cat in {"brand_name", "brand_contact"},
                font_size_est=max(18, int(h * 0.8)),
                color_hex=_sample_text_color(img, box),
                align="center" if abs((x + w / 2) - img.width / 2) < img.width * 0.15 else "left",
            )
        )
    return candidates, "structural_candidate_only", warnings
