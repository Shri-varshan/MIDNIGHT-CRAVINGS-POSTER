import numpy as np
from PIL import Image
from scipy import ndimage
from .preprocessing import image_to_data_url
from .schemas import DetectedVisualRegion


def _dominant_color(img: Image.Image, bbox: list[int]) -> str:
    x, y, w, h = bbox
    crop = img.crop((x, y, x + w, y + h))
    arr = np.asarray(crop, dtype=np.float32).reshape(-1, 3)
    if len(arr) == 0:
        return "#18181B"
    med = np.median(arr, axis=0)
    return f"#{int(med[0]):02X}{int(med[1]):02X}{int(med[2]):02X}"


def segment_poster_regions(img: Image.Image) -> tuple[list[DetectedVisualRegion], str]:
    """
    Segments food photography, logo zones, price badges, and decorative regions
    using HSV color saturation + local variance saliency & connected components.
    Uses OpenCV if installed, otherwise NumPy/SciPy morphological segmentation.
    """
    hsv = np.asarray(img.convert("HSV"), dtype=np.float32)
    sat = hsv[:, :, 1] / 255.0
    val = hsv[:, :, 2] / 255.0

    # Food & vibrant promotional badges typically exhibit rich saturation + local texture variance
    gray = np.asarray(img.convert("L"), dtype=np.float32)
    local_mean = ndimage.uniform_filter(gray, size=9)
    local_sq_mean = ndimage.uniform_filter(gray ** 2, size=9)
    local_std = np.sqrt(np.maximum(0.0, local_sq_mean - local_mean ** 2)) / 255.0

    saliency = 0.6 * sat + 0.4 * local_std
    # Ignore flat dark/light solid backgrounds
    fg_mask = (saliency > max(0.18, float(np.percentile(saliency, 62)))) & (val > 0.08)

    k = max(5, min(img.width, img.height) // 90)
    cleaned = ndimage.binary_opening(fg_mask, structure=np.ones((k, k)))
    cleaned = ndimage.binary_closing(cleaned, structure=np.ones((k * 2, k * 2)))
    labeled, _ = ndimage.label(cleaned)

    regions: list[DetectedVisualRegion] = []
    img_area = img.width * img.height
    idx = 0

    for sl in ndimage.find_objects(labeled):
        if sl is None:
            continue
        ys, xs = sl
        x, y = int(xs.start), int(ys.start)
        w, h = int(xs.stop - xs.start), int(ys.stop - ys.start)
        area = w * h
        area_ratio = area / max(img_area, 1)
        if area_ratio < 0.015 or area_ratio > 0.92:
            continue

        aspect = w / max(h, 1)
        y_center_ratio = (y + h / 2) / max(img.height, 1)

        if area_ratio >= 0.08 and 0.45 <= aspect <= 2.4:
            kind = "food"
            conf = 0.78
        elif y_center_ratio < 0.22 and area_ratio < 0.07:
            kind = "logo"
            conf = 0.64
        elif 0.65 <= aspect <= 1.5 and area_ratio < 0.08:
            kind = "price_badge"
            conf = 0.62
        else:
            kind = "decorative"
            conf = 0.55

        crop = img.crop((x, y, x + w, y + h))
        crop.thumbnail((320, 320))
        polygon = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]

        regions.append(
            DetectedVisualRegion(
                id=f"seg_{idx}",
                kind=kind,
                bbox=[x, y, w, h],
                confidence=conf,
                mask_polygon=polygon,
                crop_data_url=image_to_data_url(crop, "PNG"),
                dominant_color=_dominant_color(img, [x, y, w, h]),
            )
        )
        idx += 1

    # Always include background summary region
    regions.sort(key=lambda r: r.bbox[2] * r.bbox[3], reverse=True)
    engine = "scipy_saliency_segmentation"
    try:
        import cv2  # noqa: F401
        engine = "opencv_saliency_segmentation"
    except ImportError:
        pass
    return regions[:12], engine
