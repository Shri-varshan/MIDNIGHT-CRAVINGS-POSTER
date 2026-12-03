import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from .schemas import MaskBox


def build_mask_array(width: int, height: int, masks: list[MaskBox], pad: int = 4) -> np.ndarray:
    mask_img = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask_img)
    for m in masks:
        if m.polygon and len(m.polygon) >= 3:
            pts = [(int(p[0]), int(p[1])) for p in m.polygon]
            draw.polygon(pts, fill=255)
        else:
            x0 = max(0, m.x - pad)
            y0 = max(0, m.y - pad)
            x1 = min(width, m.x + m.width + pad)
            y1 = min(height, m.y + m.height + pad)
            draw.rectangle([x0, y0, x1, y1], fill=255)
    return np.asarray(mask_img, dtype=bool)


def inpaint_regions(img: Image.Image, masks: list[MaskBox]) -> tuple[Image.Image, str]:
    """
    Reconstructs masked regions using OpenCV Telea inpainting when cv2 is installed,
    or a fast ROI-cropped multi-scale harmonic boundary-diffusion solver using NumPy + SciPy.
    """
    if not masks:
        return img.copy(), "none_needed"

    mask = build_mask_array(img.width, img.height, masks)
    if not np.any(mask):
        return img.copy(), "none_needed"

    try:
        import cv2  # type: ignore

        bgr = np.asarray(img)[:, :, ::-1].copy()
        m_u8 = (mask.astype(np.uint8)) * 255
        out_bgr = cv2.inpaint(bgr, m_u8, inpaintRadius=5, flags=cv2.INPAINT_TELEA)
        out_rgb = out_bgr[:, :, ::-1]
        return Image.fromarray(out_rgb, mode="RGB"), "opencv_telea"
    except ImportError:
        pass

    result = np.asarray(img, dtype=np.float32).copy()
    valid = ~mask
    if not np.any(valid):
        return img.copy(), "scipy_harmonic_diffusion"

    # Process each connected masked cluster independently so wide-apart text boxes stay crisp & sub-second
    labeled_clusters, num_clusters = ndimage.label(mask)
    for cluster_slice in ndimage.find_objects(labeled_clusters):
        if cluster_slice is None:
            continue
        sy, sx = cluster_slice
        y0 = max(0, int(sy.start) - 18)
        y1 = min(img.height, int(sy.stop) + 18)
        x0 = max(0, int(sx.start) - 18)
        x1 = min(img.width, int(sx.stop) + 18)

        roi = result[y0:y1, x0:x1]
        roi_mask = mask[y0:y1, x0:x1]
        if not np.any(roi_mask) or np.all(roi_mask):
            continue

        _, nearest_idx = ndimage.distance_transform_edt(roi_mask, return_indices=True)
        border_band = ndimage.binary_dilation(roi_mask, iterations=5) & (~roi_mask)
        for c in range(3):
            channel = roi[:, :, c]
            filled = channel[nearest_idx[0], nearest_idx[1]]
            for sigma, iters in [(2.2, 3), (1.1, 2)]:
                for _ in range(iters):
                    blurred = ndimage.gaussian_filter(filled, sigma=sigma)
                    filled = np.where(roi_mask, blurred, channel)
            if np.any(border_band):
                border_std = float(np.std(channel[border_band]))
                if 1.5 < border_std < 18.0:
                    rng = np.random.default_rng(42 + c)
                    grain = rng.normal(0.0, border_std * 0.25, size=filled.shape)
                    filled = np.where(roi_mask, filled + grain, channel)
            roi[:, :, c] = np.clip(filled, 0, 255)

        result[y0:y1, x0:x1] = roi

    return Image.fromarray(result.astype(np.uint8), mode="RGB"), "scipy_harmonic_diffusion"
