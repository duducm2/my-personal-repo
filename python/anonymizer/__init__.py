"""User-initiated, non-destructive image anonymization engine."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Any

from .detect_faces import detect_face_regions
from .detect_text import detect_gif_frame_groups, detect_text_regions
from .pii_rules import match_sensitive_text
from .render import render_anonymized, render_anonymized_bytes
from .storage import (
    PREVIEW_DIR,
    confirm_anonymization,
    create_preview_file,
    get_anonymization_status,
    load_registry,
    normalize_rel,
    resolve_display_path,
    resolve_source_path,
    revert_anonymization,
)


def detect_regions(
    image_rel: str,
    method: str = "auto",
    params: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Detect anonymizable regions and recommend the best method for the image."""
    params = params or {}
    img_path = resolve_source_path(image_rel)
    keywords = params.get("keywords") or []
    if isinstance(keywords, str):
        keywords = [k.strip() for k in keywords.split(",") if k.strip()]

    # Always run lightweight detection for recommendation if method == "auto"
    faces = detect_face_regions(img_path) if method in ("auto", "faces") else []
    ocr_regions = (
        detect_text_regions(img_path)
        if method in ("auto", "all_text_pixelate", "all_text_lorem", "sensitive_text")
        else []
    )

    recommended = "all_text_pixelate"
    if faces:
        recommended = "faces"
    elif ocr_regions:
        sensitive_hits = [
            r for r in ocr_regions if match_sensitive_text(r.get("text", ""), keywords)
        ]
        if sensitive_hits:
            recommended = "sensitive_text"

    chosen = recommended if method == "auto" else method
    regions: list[dict[str, Any]] = []
    frame_groups: list[dict[str, Any]] = []

    is_gif = img_path.suffix.lower() == ".gif"
    if is_gif and chosen in ("all_text_pixelate", "all_text_lorem", "sensitive_text"):
        raw_groups = detect_gif_frame_groups(img_path)
        effect_map = {"all_text_pixelate": "pixelate", "all_text_lorem": "lorem", "sensitive_text": "solid"}
        eff = effect_map[chosen]
        for grp in raw_groups:
            g_regs: list[dict[str, Any]] = []
            for r in grp["ocr_regions"]:
                if chosen == "sensitive_text":
                    reasons = match_sensitive_text(r.get("text", ""), keywords)
                    if reasons:
                        g_regs.append({**r, "effect": eff, "reasons": reasons})
                else:
                    g_regs.append({**r, "effect": eff})
            frame_groups.append({"frames": grp["frames"], "regions": g_regs})
        if frame_groups and 0 in frame_groups[0]["frames"]:
            # Frame 0 preview regions exposed for UI overlay inspection; actual render uses frame_groups
            pass
    elif chosen == "faces":
        regions = faces or detect_face_regions(img_path)
    elif chosen == "all_text_pixelate":
        for r in ocr_regions:
            regions.append({**r, "effect": "pixelate"})
    elif chosen == "all_text_lorem":
        for r in ocr_regions:
            regions.append({**r, "effect": "lorem"})
    elif chosen == "sensitive_text":
        for r in ocr_regions:
            reasons = match_sensitive_text(r.get("text", ""), keywords)
            if reasons:
                regions.append({**r, "effect": "solid", "reasons": reasons})
    elif chosen == "whole_image":
        regions = []

    return {
        "ok": True,
        "method": chosen,
        "recommended": recommended,
        "regions": regions,
        "frame_groups": frame_groups,
        "ocr_regions": ocr_regions,
        "stats": {
            "faces": len(faces),
            "ocr_boxes": len(ocr_regions),
            "selected_regions": len(regions) or sum(len(g["regions"]) for g in frame_groups),
            "frame_groups": len(frame_groups),
        },
    }


def render_preview(image_rel: str, recipe: dict[str, Any]) -> dict[str, Any]:
    """Render an anonymized preview PNG/GIF into my-data/anon-previews/."""
    img_path = resolve_source_path(image_rel)
    payload, width, height, ext = render_anonymized_bytes(img_path, recipe)
    preview_id, preview_path = create_preview_file(payload, ext=ext)
    return {
        "ok": True,
        "preview_id": preview_id,
        "preview_url": f"/api/anonymize/preview/{preview_id}{ext}",
        "width": width,
        "height": height,
        "preview_path": str(preview_path),
    }


def confirm_from_preview(
    image_rel: str,
    preview_id: str | None,
    recipe: dict[str, Any],
) -> dict[str, Any]:
    """Persist the confirmed anonymized image (from preview or fresh render) and update registry."""
    img_path = resolve_source_path(image_rel)
    expected_ext = ".gif" if img_path.suffix.lower() == ".gif" else ".png"
    img_bytes: bytes | None = None
    if preview_id:
        safe_id = "".join(ch for ch in preview_id if ch.isalnum())
        cand = PREVIEW_DIR / f"{safe_id}{expected_ext}"
        if cand.is_file():
            img_bytes = cand.read_bytes()
    if img_bytes is None:
        img_bytes, _, _, _ = render_anonymized_bytes(img_path, recipe)

    row = confirm_anonymization(normalize_rel(img_path), img_bytes, recipe)
    return {"ok": True, "row": row}


__all__ = [
    "confirm_from_preview",
    "detect_regions",
    "get_anonymization_status",
    "load_registry",
    "render_preview",
    "resolve_display_path",
    "revert_anonymization",
]
