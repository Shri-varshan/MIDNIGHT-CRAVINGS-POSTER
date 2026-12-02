from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

RoleTag = Literal[
    "heading",
    "subheading",
    "dish_name",
    "price",
    "offer",
    "description",
    "brand_name",
    "brand_logo",
    "brand_contact",
    "food_image",
    "background",
    "decorative",
    "general",
]


class DetectedTextRegion(BaseModel):
    id: str
    text: str
    bbox: list[int]  # [x, y, width, height]
    confidence: float = Field(ge=0.0, le=1.0)
    orientation: float = 0.0
    reading_order: int = 0
    category: RoleTag = "general"
    is_branding: bool = False
    font_size_est: int = 36
    color_hex: str = "#FFFFFF"
    align: Literal["left", "center", "right"] = "left"


class DetectedVisualRegion(BaseModel):
    id: str
    kind: Literal["food", "logo", "price_badge", "decorative", "background"]
    bbox: list[int]  # [x, y, width, height]
    confidence: float = Field(ge=0.0, le=1.0)
    mask_polygon: list[list[int]] = Field(default_factory=list)
    crop_data_url: Optional[str] = None
    dominant_color: str = "#18181B"


class ProviderStatus(BaseModel):
    ocr_engine: str
    segmentation_engine: str
    inpainting_engine: str
    llm_provider: str
    opencv_available: bool
    paddleocr_available: bool
    lama_available: bool


class AnalyzeResponse(BaseModel):
    width: int
    height: int
    palette: list[str]
    working_image_data_url: str
    inpainted_image_data_url: str
    ocr_results: list[DetectedTextRegion]
    regions: list[DetectedVisualRegion]
    warnings: list[str]
    provider_info: ProviderStatus


class MaskBox(BaseModel):
    x: int
    y: int
    width: int
    height: int
    polygon: Optional[list[list[int]]] = None


class InpaintRequest(BaseModel):
    image_base64: str
    masks: list[MaskBox]


class InpaintResponse(BaseModel):
    inpainted_image_data_url: str
    engine: str
    masks_applied: int


class CopySuggestRequest(BaseModel):
    dish_name: str = ""
    price: str = ""
    discount: str = ""
    category: str = ""
    promotion_type: str = "promo"
    tone: str = "bold, appetizing"
    target_audience: str = ""
    seed_text: str = ""


class CopySuggestResponse(BaseModel):
    provider: str
    headlines: list[str]
    slogans: list[str]
    descriptions: list[str]
    discount_messages: list[str]
    ctas: list[str]
    captions: list[str]


class HealthResponse(BaseModel):
    status: str
    providers: ProviderStatus
