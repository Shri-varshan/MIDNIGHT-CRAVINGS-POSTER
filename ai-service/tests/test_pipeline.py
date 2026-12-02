import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")

import base64
import io
import numpy as np
import pytest
from fastapi import HTTPException
from PIL import Image, ImageDraw
from app.main import health, inpaint_poster, run_poster_analysis, suggest_copy
from app.schemas import CopySuggestRequest, InpaintRequest, MaskBox


def make_sample_poster_bytes() -> bytes:
    img = Image.new("RGB", (600, 800), (15, 15, 18))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 600, 90], fill=(250, 204, 21))
    draw.text((30, 30), "OTHER BISTRO", fill=(10, 10, 12))
    draw.ellipse([120, 220, 480, 560], fill=(235, 95, 45))
    draw.ellipse([180, 280, 420, 500], fill=(250, 195, 65))
    draw.text((80, 620), "SPICY BURGER RS 199", fill=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_endpoint():
    res = health()
    assert res.status == "ok"
    assert res.providers.segmentation_engine in {
        "opencv_saliency_segmentation",
        "scipy_saliency_segmentation",
    }


def test_analyze_poster_pipeline():
    raw = make_sample_poster_bytes()
    data = run_poster_analysis(raw)
    assert data.width == 600
    assert data.height == 800
    assert len(data.palette) >= 3
    assert data.working_image_data_url.startswith("data:image/png;base64,")
    assert data.inpainted_image_data_url.startswith("data:image/png;base64,")
    assert len(data.regions) >= 1


def test_inpaint_endpoint_reconstructs_pixels():
    img = Image.new("RGB", (200, 200), (30, 30, 40))
    draw = ImageDraw.Draw(img)
    draw.rectangle([60, 60, 120, 100], fill=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    res = inpaint_poster(
        InpaintRequest(
            image_base64=f"data:image/png;base64,{b64}",
            masks=[MaskBox(x=58, y=58, width=64, height=44)],
        )
    )
    out_raw = base64.b64decode(res.inpainted_image_data_url.split(",", 1)[1])
    out_img = Image.open(io.BytesIO(out_raw)).convert("RGB")
    center_pixel = np.asarray(out_img)[80, 90]
    assert center_pixel.mean() < 80


def test_copywriter_requires_configured_provider(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    with pytest.raises(HTTPException) as exc:
        suggest_copy(CopySuggestRequest(dish_name="Loaded Fries", price="₹149"))
    assert exc.value.status_code == 503
