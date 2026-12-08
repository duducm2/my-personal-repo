"""Pillow-based renderer for region and whole-image anonymization effects."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageSequence

LOREM_WORDS = (
    "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor "
    "incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud"
).split()

_FONT_CANDIDATES = [
    Path(r"C:\Windows\Fonts\arial.ttf"),
    Path(r"C:\Windows\Fonts\segoeui.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
]


def _load_font(size: int) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    size = max(8, int(size))
    for cand in _FONT_CANDIDATES:
        if cand.is_file():
            try:
                return ImageFont.truetype(str(cand), size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _sample_border_color(img: Image.Image, bbox: tuple[int, int, int, int]) -> tuple[int, int, int]:
    x0, y0, x1, y1 = bbox
    w, h = img.size
    pad_x0 = max(0, x0 - 2)
    pad_y0 = max(0, y0 - 2)
    pad_x1 = min(w, x1 + 2)
    pad_y1 = min(h, y1 + 2)
    crop = np.array(img.crop((pad_x0, pad_y0, pad_x1, pad_y1)).convert("RGB"))
    if crop.size == 0:
        return (245, 245, 245)
    edges = np.concatenate([crop[0, :], crop[-1, :], crop[:, 0], crop[:, -1]], axis=0)
    med = np.median(edges, axis=0)
    return (int(med[0]), int(med[1]), int(med[2]))


def _contrast_color(bg: tuple[int, int, int]) -> tuple[int, int, int]:
    lum = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]
    return (42, 42, 46) if lum > 140 else (232, 232, 236)


def _lorem_for_width(draw: ImageDraw.ImageDraw, font: ImageFont.ImageFont | ImageFont.FreeTypeFont, max_w: int, seed_idx: int) -> str:
    words: list[str] = []
    idx = seed_idx % len(LOREM_WORDS)
    while True:
        candidate = " ".join(words + [LOREM_WORDS[idx % len(LOREM_WORDS)]])
        bbox = draw.textbbox((0, 0), candidate, font=font)
        if bbox[2] - bbox[0] > max_w and words:
            break
        words.append(LOREM_WORDS[idx % len(LOREM_WORDS)])
        idx += 1
        if len(words) >= 16:
            break
    if not words:
        return "lorem"
    return " ".join(words)


def _region_mask(size: tuple[int, int], region: dict[str, Any]) -> Image.Image:
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    rtype = region.get("type", "rect")
    if rtype == "stroke":
        pts = region.get("points") or []
        width = max(4, int(region.get("width", 18)))
        if len(pts) >= 2:
            flat = [(int(round(p[0])), int(round(p[1]))) for p in pts]
            draw.line(flat, fill=255, width=width, joint="curve")
            r = width // 2
            for px, py in flat:
                draw.ellipse((px - r, py - r, px + r, py + r), fill=255)
        elif len(pts) == 1:
            px, py = int(round(pts[0][0])), int(round(pts[0][1]))
            r = width // 2
            draw.ellipse((px - r, py - r, px + r, py + r), fill=255)
    elif rtype == "ellipse":
        x, y = int(round(region["x"])), int(round(region["y"]))
        w, h = max(1, int(round(region["w"]))), max(1, int(round(region["h"])))
        draw.ellipse((x, y, x + w, y + h), fill=255)
    else:
        x, y = int(round(region["x"])), int(round(region["y"]))
        w, h = max(1, int(round(region["w"]))), max(1, int(round(region["h"])))
        draw.rectangle((x, y, x + w, y + h), fill=255)
    return mask


def _patch_pixelate(img: Image.Image, bbox: tuple[int, int, int, int], region: dict[str, Any], strength: int) -> Image.Image:
    x0, y0, x1, y1 = bbox
    cw, ch = max(1, x1 - x0), max(1, y1 - y0)
    crop = img.crop(bbox)
    block = max(6, int(round(min(ch, cw) * (0.35 + 0.12 * strength))))
    if region.get("source") == "ocr":
        block = max(block, int(round(ch * 0.6)))
    small_w = max(1, cw // block)
    small_h = max(1, ch // block)
    return crop.resize((small_w, small_h), Image.Resampling.BILINEAR).resize((cw, ch), Image.Resampling.NEAREST)


def _patch_blur(img: Image.Image, bbox: tuple[int, int, int, int], region: dict[str, Any], strength: int) -> Image.Image:
    x0, y0, x1, y1 = bbox
    cw, ch = max(1, x1 - x0), max(1, y1 - y0)
    pad = max(12, int(round(min(cw, ch) * 0.25)))
    px0, py0 = max(0, x0 - pad), max(0, y0 - pad)
    px1, py1 = min(img.width, x1 + pad), min(img.height, y1 + pad)
    crop = img.crop((px0, py0, px1, py1))
    radius = max(8, int(round(min(cw, ch) * (0.12 + 0.04 * strength))))
    blurred = crop.filter(ImageFilter.GaussianBlur(radius=radius))
    return blurred.crop((x0 - px0, y0 - py0, x1 - px0, y1 - py0))


def _patch_solid(bbox: tuple[int, int, int, int], region: dict[str, Any]) -> Image.Image:
    x0, y0, x1, y1 = bbox
    cw, ch = max(1, x1 - x0), max(1, y1 - y0)
    fill = tuple(region.get("color") or (28, 25, 23))
    return Image.new("RGB", (cw, ch), fill)


def _patch_lorem(img: Image.Image, bbox: tuple[int, int, int, int], idx: int) -> Image.Image:
    x0, y0, x1, y1 = bbox
    cw, ch = max(1, x1 - x0), max(1, y1 - y0)
    bg = _sample_border_color(img, bbox)
    fg = _contrast_color(bg)
    patch = Image.new("RGB", (cw, ch), bg)
    draw = ImageDraw.Draw(patch)
    font_size = max(8, int(round(ch * 0.72)))
    font = _load_font(font_size)
    text = _lorem_for_width(draw, font, max(10, cw - 4), idx)
    tb = draw.textbbox((0, 0), text, font=font)
    th = tb[3] - tb[1]
    ty = max(0, (ch - th) // 2) - tb[1]
    draw.text((2, ty), text, font=font, fill=fg)
    return patch


def apply_regions_to_frame(
    frame_rgb: Image.Image,
    regions: list[dict[str, Any]],
    *,
    method: str = "manual",
    strength: int = 3,
) -> Image.Image:
    """Apply anonymization regions (or whole_image blur) onto a single RGB PIL Image."""
    img = frame_rgb.convert("RGB")
    strength = max(1, min(5, int(strength)))

    if method == "whole_image" and not regions:
        radius = max(10, int(round(min(img.size) * (0.015 * strength))))
        return img.filter(ImageFilter.GaussianBlur(radius=radius))

    iw, ih = img.size
    for idx, region in enumerate(regions):
        rtype = region.get("type", "rect")
        effect = region.get("effect", "pixelate")

        if rtype == "rect":
            x0 = max(0, min(iw, int(round(region["x"]))))
            y0 = max(0, min(ih, int(round(region["y"]))))
            x1 = max(x0, min(iw, x0 + max(1, int(round(region["w"])))))
            y1 = max(y0, min(ih, y0 + max(1, int(round(region["h"])))))
            if x1 <= x0 or y1 <= y0:
                continue
            bbox = (x0, y0, x1, y1)
            crop_mask = None
        else:
            full_mask = _region_mask(img.size, region)
            bbox = full_mask.getbbox()
            if not bbox:
                continue
            x0, y0, x1, y1 = bbox
            crop_mask = full_mask.crop(bbox)

        if effect == "solid":
            patch = _patch_solid(bbox, region)
        elif effect == "blur":
            patch = _patch_blur(img, bbox, region, strength)
        elif effect == "lorem":
            patch = _patch_lorem(img, bbox, idx)
        else:
            patch = _patch_pixelate(img, bbox, region, strength)

        if crop_mask is not None:
            img.paste(patch, (x0, y0), crop_mask)
        else:
            img.paste(patch, (x0, y0))

    return img


def _regions_for_frame(recipe: dict[str, Any], frame_idx: int) -> list[dict[str, Any]]:
    base_regions = list(recipe.get("regions") or [])
    frame_groups = recipe.get("frame_groups") or []
    extra: list[dict[str, Any]] = []
    for grp in frame_groups:
        if frame_idx in (grp.get("frames") or ()):
            extra.extend(grp.get("regions") or [])
    frame_map = recipe.get("frame_regions") or {}
    if str(frame_idx) in frame_map:
        extra.extend(frame_map[str(frame_idx)] or [])
    return extra + base_regions


def render_anonymized(image_path: Path, recipe: dict[str, Any]) -> Image.Image:
    """Render an anonymized PIL Image from an original file and a recipe dict."""
    with Image.open(image_path) as raw:
        img = raw.convert("RGB")

    strength = int(recipe.get("strength", 3))
    regions = _regions_for_frame(recipe, 0)
    return apply_regions_to_frame(
        img,
        regions,
        method=str(recipe.get("method") or "manual"),
        strength=strength,
    )


def render_anonymized_bytes(image_path: Path, recipe: dict[str, Any]) -> tuple[bytes, int, int, str]:
    """Render anonymized bytes, preserving multi-frame animation when input is an animated GIF.

    Returns (bytes_payload, width, height, ext).
    """
    strength = int(recipe.get("strength", 3))
    method = str(recipe.get("method") or "manual")

    with Image.open(image_path) as raw:
        w, h = raw.size
        is_anim_gif = (
            image_path.suffix.lower() == ".gif"
            and bool(getattr(raw, "is_animated", False))
            and int(getattr(raw, "n_frames", 1)) > 1
        )
        if not is_anim_gif:
            rgb = raw.convert("RGB")
            out_img = apply_regions_to_frame(
                rgb,
                _regions_for_frame(recipe, 0),
                method=method,
                strength=strength,
            )
            buf = io.BytesIO()
            out_img.save(buf, format="PNG")
            return buf.getvalue(), w, h, ".png"

        loop = int(raw.info.get("loop", 0))
        durations: list[int] = []
        paletted_frames: list[Image.Image] = []

        for idx, frame in enumerate(ImageSequence.Iterator(raw)):
            durations.append(int(frame.info.get("duration", raw.info.get("duration", 100))))
            rgb_frame = frame.convert("RGB")
            rgb_frame.info.clear()
            anon_rgb = apply_regions_to_frame(
                rgb_frame,
                _regions_for_frame(recipe, idx),
                method=method,
                strength=strength,
            )
            q = anon_rgb.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            q.info.pop("transparency", None)
            q.info.pop("background", None)
            paletted_frames.append(q)

        buf = io.BytesIO()
        paletted_frames[0].save(
            buf,
            format="GIF",
            save_all=True,
            append_images=paletted_frames[1:],
            duration=durations,
            loop=loop,
            optimize=True,
        )
        return buf.getvalue(), w, h, ".gif"
