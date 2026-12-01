import os
import sys
import time
import unicodedata
from datetime import datetime
from functools import lru_cache
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import ExifTags, Image
from sqlalchemy.orm import Session

from app.core.constants import SCREENSHOT_NAME_RE, VIDEO_EXTENSIONS
from app.models.models import Photo
from app.services.progress_tracker import (
    is_cancel_requested,
    reset_cancel,
    update_progress,
)

try:
    from pillow_heif import register_heif_opener

    register_heif_opener()
except ImportError:
    pass

SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".heic", ".heif"}


def get_image_timestamp(file_path: str, img: Optional[Image.Image] = None) -> datetime:
    os_time = os.path.getmtime(file_path)
    best_time = datetime.fromtimestamp(os_time)

    try:
        target_img = img if img is not None else Image.open(file_path)
        exif_data = target_img.getexif()

        if exif_data:
            all_tags = dict(exif_data)
            if 0x8769 in exif_data:
                all_tags.update(exif_data.get_ifd(0x8769))

            for tag_id, value in all_tags.items():
                tag_name = ExifTags.TAGS.get(tag_id, tag_id)
                if tag_name in ["DateTimeOriginal", "DateTime", "DateTimeDigitized"] and isinstance(value, str):
                    clean_str = value.strip().replace("\x00", "")[:19]
                    try:
                        parsed_time = datetime.strptime(clean_str, "%Y:%m:%d %H:%M:%S")
                        if tag_name == "DateTimeOriginal":
                            return parsed_time
                        best_time = parsed_time
                    except ValueError:
                        pass
    except Exception:
        pass
    return best_time


def _get_oriented_dimensions(img: Image.Image) -> Tuple[int, int]:
    """Extract EXIF-oriented (width, height) directly from an opened Pillow image."""
    w, h = img.size
    try:
        exif = img.getexif()
        if exif and exif.get(0x0112) in (5, 6, 7, 8):
            return h, w
    except Exception:
        pass
    return w, h


@lru_cache(maxsize=8)
def _get_dct_lowfreq_basis(img_size: int, hash_size: int) -> np.ndarray:
    """Precompute unnormalized 1D DCT-II basis matrix (img_size, hash_size) matching scipy.fftpack.dct."""
    n = np.arange(img_size, dtype=np.float64)[:, None]
    k = np.arange(hash_size, dtype=np.float64)[None, :]
    return 2.0 * np.cos(np.pi * (2.0 * n + 1.0) * k / (2.0 * img_size))


def calculate_phash(
    img: Image.Image, hash_size: int = 16, highfreq_factor: int = 4
) -> str:
    """Pure NumPy + Pillow 2D DCT-II perceptual hash matching imagehash.phash(img, hash_size=16) bit-for-bit."""
    if hash_size < 2:
        raise ValueError("Hash size must be greater than or equal to 2")
    img_size = hash_size * highfreq_factor
    gray = img.convert("L").resize((img_size, img_size), Image.Resampling.LANCZOS)
    pixels = np.asarray(gray, dtype=np.float64)
    basis = _get_dct_lowfreq_basis(img_size, hash_size)
    dctlowfreq = (basis.T @ pixels) @ basis
    med = np.median(dctlowfreq)
    diff = (dctlowfreq > med).reshape(-1)
    if diff.size % 8 == 0:
        return np.packbits(diff).tobytes().hex()
    bit_string = "".join("1" if b else "0" for b in diff)
    width = (len(bit_string) + 3) // 4
    return f"{int(bit_string, 2):0>{width}x}"


def calculate_blur_score(gray: Image.Image) -> float:
    """Lightweight scan-time contrast-normalized edge-sharpness ratio on downsampled grayscale."""
    if gray.mode != "L":
        gray = gray.convert("L")
    factor = max(1, max(gray.size) // 512)
    small = gray.reduce(factor) if factor > 1 else gray
    a = np.asarray(small, dtype=np.float32)
    if a.shape[0] < 3 or a.shape[1] < 3:
        return 100.0
    lap = (
        a[:-2, 1:-1]
        + a[2:, 1:-1]
        + a[1:-1, :-2]
        + a[1:-1, 2:]
        - 4.0 * a[1:-1, 1:-1]
    )
    gx = a[1:-1, 2:] - a[1:-1, :-2]
    gy = a[2:, 1:-1] - a[:-2, 1:-1]
    grad = np.hypot(gx, gy)
    mask = grad >= np.percentile(grad, 98)
    edge_grad = float(grad[mask].mean()) if mask.any() else 0.0
    if edge_grad < 3.0:
        return 100.0
    ratio = float(np.abs(lap)[mask].mean()) / edge_grad
    return round(min(100.0, ratio * 100.0), 1)


def detect_screenshot(file_path: str, img: Image.Image) -> bool:
    """Detect screenshots via localized filename, EXIF UserComment, or macOS Spotlight xattr."""
    base_nfc = unicodedata.normalize("NFC", os.path.basename(file_path)).lower()
    if SCREENSHOT_NAME_RE.search(base_nfc):
        return True

    try:
        exif = img.getexif()
        if exif:
            candidates = [exif.get(0x9286)]
            try:
                exif_ifd = exif.get_ifd(0x8769)
                if exif_ifd:
                    candidates.append(exif_ifd.get(0x9286))
            except Exception:
                pass
            for val in candidates:
                if isinstance(val, bytes):
                    text_val = val.decode("utf-8", errors="ignore").replace("\x00", "")
                    if "screenshot" in text_val.lower():
                        return True
                elif isinstance(val, str):
                    if "screenshot" in val.lower():
                        return True
    except Exception:
        pass

    if sys.platform == "darwin" and hasattr(os, "getxattr"):
        try:
            if os.getxattr(file_path, "com.apple.metadata:kMDItemIsScreenCapture") is not None:
                return True
        except OSError:
            pass

    return False


def _probe_video(path: str) -> Tuple[Optional[int], Optional[int], Optional[float]]:
    """Probe video dimensions and duration using OpenCV VideoCapture without embedding/scoring."""
    try:
        import cv2
    except ImportError:
        return None, None, None

    cap = None
    try:
        cap = cv2.VideoCapture(path)
        if not cap or not cap.isOpened():
            return None, None, None
        w_raw = cap.get(cv2.CAP_PROP_FRAME_WIDTH)
        h_raw = cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
        width = int(round(w_raw)) if w_raw and w_raw > 0 else None
        height = int(round(h_raw)) if h_raw and h_raw > 0 else None
        duration = (
            round(float(frame_count / fps), 2)
            if fps and fps > 0 and frame_count and frame_count > 0
            else None
        )
        return width, height, duration
    except Exception:
        return None, None, None
    finally:
        if cap is not None:
            try:
                cap.release()
            except Exception:
                pass


def scan_directory(folder_path: str, db: Session, progress_callback=None) -> Dict[str, Any]:
    abs_folder_path = os.path.abspath(folder_path)
    if not os.path.isdir(abs_folder_path):
        raise FileNotFoundError(f"Thư mục không tồn tại: {abs_folder_path}")

    reset_cancel()
    start_time = time.time()
    IGNORED_DIRS = {".git", ".venv", "venv", "node_modules", "__pycache__", "Library", ".Trash"}
    all_supported = SUPPORTED_EXTENSIONS | VIDEO_EXTENSIONS

    # Bước 0: Thu thập danh sách toàn bộ file ảnh/video trước để biết tổng số lượng file (total_files)
    all_image_paths: List[str] = []
    for root, dirs, files in os.walk(abs_folder_path):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in IGNORED_DIRS]
        for file_name in files:
            if file_name.startswith("."):
                continue
            ext = os.path.splitext(file_name)[1].lower()
            if ext in all_supported:
                all_image_paths.append(os.path.abspath(os.path.join(root, file_name)))

    total_found = len(all_image_paths)
    new_added = 0
    exact_duplicates = 0
    already_indexed = 0
    errors_count = 0
    processed_so_far = 0
    pending_commits = 0
    cancelled = False
    processed_items: List[Photo] = []

    update_progress("scanning", 0, total_found, "Đang bắt đầu quét...", 0, 0, 0)

    for idx, abs_file_path in enumerate(all_image_paths, start=1):
        if is_cancel_requested():
            cancelled = True
            break

        file_name = os.path.basename(abs_file_path)

        update_progress(
            phase="scanning",
            current=idx,
            total=total_found,
            current_file=file_name,
            new_added=new_added,
            exact_duplicates=exact_duplicates,
            already_indexed=already_indexed,
        )

        try:
            ext = os.path.splitext(abs_file_path)[1].lower()
            # 1. Kiểm tra xem file theo đường dẫn này đã từng được lưu vào DB chưa
            existing_file = db.query(Photo).filter(Photo.file_path == abs_file_path).first()
            if existing_file:
                if (existing_file.media_type or "image") == "image" and (
                    existing_file.width is None
                    or existing_file.height is None
                    or existing_file.blur_score is None
                    or existing_file.is_screenshot is None
                ):
                    with Image.open(abs_file_path) as img:
                        w, h = _get_oriented_dimensions(img)
                        blur_val = (
                            calculate_blur_score(img.convert("L"))
                            if existing_file.blur_score is None
                            else existing_file.blur_score
                        )
                        screenshot_flag = (
                            detect_screenshot(abs_file_path, img)
                            if existing_file.is_screenshot is None
                            else existing_file.is_screenshot
                        )
                    with db.begin_nested():
                        if existing_file.width is None or existing_file.height is None:
                            existing_file.width = w
                            existing_file.height = h
                        if existing_file.blur_score is None:
                            existing_file.blur_score = blur_val
                        if existing_file.is_screenshot is None:
                            existing_file.is_screenshot = screenshot_flag
                        existing_file.media_type = existing_file.media_type or "image"
                        db.add(existing_file)
                        db.flush()
                    pending_commits += 1
                    if pending_commits >= 100:
                        db.commit()
                        pending_commits = 0
                already_indexed += 1
                processed_items.append(existing_file)
                processed_so_far += 1
                if progress_callback:
                    progress_callback(idx, new_added, exact_duplicates, file_name)
                continue

            file_size = os.path.getsize(abs_file_path)

            if ext in VIDEO_EXTENSIONS:
                w, h, dur = _probe_video(abs_file_path)
                with db.begin_nested():
                    new_photo = Photo(
                        file_path=abs_file_path,
                        file_size=file_size,
                        width=w,
                        height=h,
                        duration_seconds=dur,
                        timestamp=datetime.fromtimestamp(os.path.getmtime(abs_file_path)),
                        phash=None,
                        status="keep",
                        media_type="video",
                        is_screenshot=False,
                        blur_score=None,
                    )
                    db.add(new_photo)
                    db.flush()
                new_added += 1
                pending_commits += 1
                if pending_commits >= 100:
                    db.commit()
                    pending_commits = 0
                processed_items.append(new_photo)
                processed_so_far += 1
                if progress_callback:
                    progress_callback(idx, new_added, exact_duplicates, file_name)
                continue

            # 2. Mở ảnh 1 lần bằng Pillow: đọc EXIF, kích thước hướng đúng, pHash, blur_score & screenshot (KHÔNG chấm điểm chất lượng sâu)
            with Image.open(abs_file_path) as img:
                dt_original = get_image_timestamp(abs_file_path, img)
                width, height = _get_oriented_dimensions(img)
                gray = img.convert("L")
                hash_str = calculate_phash(gray)
                blur_val = calculate_blur_score(gray)
                screenshot_flag = detect_screenshot(abs_file_path, img)

            # 3 & 4. Kiểm tra trùng lặp pHash và lưu vào DB theo lô 100 thao tác
            is_dup = False
            with db.begin_nested():
                existing_keep = (
                    db.query(Photo)
                    .filter(Photo.phash == hash_str, Photo.status == "keep")
                    .first()
                )

                if existing_keep:
                    is_dup = True
                    if file_size > (existing_keep.file_size or 0):
                        existing_keep.status = "exact_duplicate"
                        db.add(existing_keep)
                        status = "keep"
                    else:
                        status = "exact_duplicate"
                else:
                    existing_any = db.query(Photo).filter(Photo.phash == hash_str).first()
                    if existing_any:
                        is_dup = True
                        status = "exact_duplicate"
                    else:
                        status = "keep"

                new_photo = Photo(
                    file_path=abs_file_path,
                    file_size=file_size,
                    width=width,
                    height=height,
                    timestamp=dt_original,
                    phash=hash_str,
                    status=status,
                    media_type="image",
                    is_screenshot=screenshot_flag,
                    blur_score=blur_val,
                )
                db.add(new_photo)
                db.flush()

            if is_dup:
                exact_duplicates += 1
            else:
                new_added += 1

            pending_commits += 1
            if pending_commits >= 100:
                db.commit()
                pending_commits = 0

            processed_items.append(new_photo)
            processed_so_far += 1

        except Exception as e:
            errors_count += 1
            processed_so_far += 1
            print(f"Lỗi khi xử lý file {abs_file_path}: {e}")

        if progress_callback:
            progress_callback(idx, new_added, exact_duplicates, file_name)

    if pending_commits > 0:
        db.commit()
        pending_commits = 0

    if not cancelled and total_found == 0 and is_cancel_requested():
        cancelled = True

    if cancelled:
        update_progress(
            phase="cancelled",
            current=processed_so_far,
            total=total_found,
            current_file="Đã dừng quét thư mục",
            new_added=new_added,
            exact_duplicates=exact_duplicates,
            already_indexed=already_indexed,
        )
    else:
        update_progress(
            phase="done",
            current=total_found,
            total=total_found,
            current_file="Hoàn tất quét thư mục",
            new_added=new_added,
            exact_duplicates=exact_duplicates,
            already_indexed=already_indexed,
        )

    duration = round(time.time() - start_time, 3)

    return {
        "folder_path": abs_folder_path,
        "total_found": total_found,
        "new_added": new_added,
        "exact_duplicates": exact_duplicates,
        "already_indexed": already_indexed,
        "errors_count": errors_count,
        "duration_seconds": duration,
        "cancelled": cancelled,
        "items": processed_items,
    }
