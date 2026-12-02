import os
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel
from .copywriter import generate_promotional_copy
from .inpainting import inpaint_regions
from .ocr import detect_text_regions
from .preprocessing import data_url_to_image, image_to_data_url, load_and_preprocess_image
from .schemas import (
    AnalyzeResponse,
    CopySuggestRequest,
    CopySuggestResponse,
    HealthResponse,
    InpaintRequest,
    InpaintResponse,
    MaskBox,
    ProviderStatus,
)
from .segmentation import segment_poster_regions

load_dotenv()

app = FastAPI(title="Midnight Cravings AI Poster Service", version="1.0.0")


class AnalyzeBase64Request(BaseModel):
    image_base64: str
    filename: str = "poster.png"


def verify_service_key(x_api_key: str | None = Header(default=None)):
    expected = os.getenv("AI_SERVICE_API_KEY", "").strip()
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid AI service API key")


def detect_providers() -> ProviderStatus:
    try:
        import cv2  # noqa: F401
        opencv_ok = True
    except ImportError:
        opencv_ok = False

    try:
        import paddleocr  # noqa: F401
        paddle_ok = True
    except ImportError:
        paddle_ok = False

    try:
        import simple_lama_inpainting  # noqa: F401
        lama_ok = True
    except ImportError:
        lama_ok = False

    llm = (
        f"openai:{os.getenv('OPENAI_MODEL', 'gpt-4o-mini')}"
        if os.getenv("OPENAI_API_KEY")
        else (f"gemini:{os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')}" if os.getenv("GEMINI_API_KEY") else "not_configured")
    )
    ocr_engine = "paddleocr" if paddle_ok else (llm if llm != "not_configured" else "structural_candidate_only")
    seg_engine = "opencv_saliency_segmentation" if opencv_ok else "scipy_saliency_segmentation"
    inpaint_engine = "opencv_telea" if opencv_ok else "scipy_harmonic_diffusion"

    return ProviderStatus(
        ocr_engine=ocr_engine,
        segmentation_engine=seg_engine,
        inpainting_engine=inpaint_engine,
        llm_provider=llm,
        opencv_available=opencv_ok,
        paddleocr_available=paddle_ok,
        lama_available=lama_ok,
    )


@app.get("/health", response_model=HealthResponse)
def health():
    return HealthResponse(status="ok", providers=detect_providers())


def run_poster_analysis(raw: bytes) -> AnalyzeResponse:
    if not raw or len(raw) > 12 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Poster image must be non-empty and under 12 MB.")

    try:
        working, prep = load_and_preprocess_image(raw)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid or corrupted image: {exc}")

    ocr_results, ocr_engine, warnings = detect_text_regions(working)
    regions, seg_engine = segment_poster_regions(working)

    inpaint_masks = [
        MaskBox(x=r.bbox[0], y=r.bbox[1], width=r.bbox[2], height=r.bbox[3])
        for r in ocr_results
        if r.is_branding or r.confidence >= 0.5
    ]
    inpainted_img, inpaint_engine = inpaint_regions(working, inpaint_masks)

    providers = detect_providers()
    providers.ocr_engine = ocr_engine
    providers.segmentation_engine = seg_engine
    providers.inpainting_engine = inpaint_engine

    return AnalyzeResponse(
        width=working.width,
        height=working.height,
        palette=prep["palette"],
        working_image_data_url=image_to_data_url(working, "PNG"),
        inpainted_image_data_url=image_to_data_url(inpainted_img, "PNG"),
        ocr_results=ocr_results,
        regions=regions,
        warnings=warnings,
        provider_info=providers,
    )


@app.post("/v1/analyze", response_model=AnalyzeResponse, dependencies=[Depends(verify_service_key)])
async def analyze_poster(request: Request):
    import base64

    content_type = request.headers.get("content-type", "")
    raw = b""
    if "application/json" in content_type:
        payload = await request.json()
        b64 = str(payload.get("image_base64", ""))
        b64_data = b64.split(",", 1)[1] if "," in b64 else b64
        try:
            raw = base64.b64decode(b64_data)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid base64 image: {exc}")
    elif "multipart/form-data" in content_type:
        form = await request.form()
        file = form.get("file")
        if file is not None and hasattr(file, "read"):
            raw = await file.read()
    else:
        raw = await request.body()

    return run_poster_analysis(raw)


@app.post("/v1/inpaint", response_model=InpaintResponse, dependencies=[Depends(verify_service_key)])
def inpaint_poster(req: InpaintRequest):
    try:
        img = data_url_to_image(req.image_base64)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image payload: {exc}")

    out_img, engine = inpaint_regions(img, req.masks)
    return InpaintResponse(
        inpainted_image_data_url=image_to_data_url(out_img, "PNG"),
        engine=engine,
        masks_applied=len(req.masks),
    )


@app.post("/v1/copy/suggest", response_model=CopySuggestResponse, dependencies=[Depends(verify_service_key)])
def suggest_copy(req: CopySuggestRequest):
    try:
        return generate_promotional_copy(req)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI copywriter request failed: {exc}")
