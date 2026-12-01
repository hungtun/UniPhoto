import hashlib
import io
import json
import mimetypes
import ntpath
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from collections import OrderedDict
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.constants import (
    BLUR_SCORE_THRESHOLD,
    CANONICAL_AESTHETIC_TAGS,
    LARGE_IMAGE_MIN_BYTES,
)
from app.models.models import CleanupHistory, Cluster, Photo
from app.repositories.photo_repository import _apply_excluded_prefixes, photo_repo

_HEIF_REGISTERED: bool = False
_WIN_DRIVE_RE = re.compile(r"^[A-Za-z]:[\\/]")
_WIN_DRIVE_ONLY_RE = re.compile(r"^[A-Za-z]:$")

_THUMB_RAM_LOCK = threading.Lock()
_THUMB_RAM_CACHE: "OrderedDict[str, bytes]" = OrderedDict()
_THUMB_RAM_TOTAL_BYTES: int = 0
_THUMB_RAM_MAX_ENTRIES: int = 400
_THUMB_RAM_MAX_BYTES: int = 32 * 1024 * 1024
_THUMB_DISK_LOCK = threading.Lock()
_THUMB_DISK_MAX_FILES: int = 2500

_CLEANUP_LOCK = threading.Lock()
_CLEANUP_LAST_RUN: Dict[Tuple[str, str, str], float] = {}

_MEDIA_MIME_MAP: Dict[str, str] = {
    ".mp4": "video/mp4",
    ".m4v": "video/x-m4v",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
    ".avi": "video/x-msvideo",
}


def _ensure_pil_ready():
    """Lazily import Pillow + pillow_heif only when decoding/resizing thumbnails."""
    global _HEIF_REGISTERED
    from PIL import Image, ImageOps

    if not _HEIF_REGISTERED:
        _HEIF_REGISTERED = True
        try:
            from pillow_heif import register_heif_opener

            register_heif_opener()
        except ImportError:
            pass
    return Image, ImageOps


def _size_only_rank_key(photo: Photo):
    """Khóa xếp hạng ưu tiên dung lượng lớn nhất: file_size lớn -> id nhỏ."""
    return (photo.file_size or 0, -(photo.id or 0))


def _aesthetic_photo_rank_key(photo: Photo):
    """Khóa xếp hạng ưu tiên điểm thẩm mỹ AI cho cụm ảnh tương tự đã chấm điểm."""
    return (
        photo.aesthetic_score if photo.aesthetic_score is not None else -1.0,
        photo.quality_score or 0.0,
        photo.file_size or 0,
        -(photo.id or 0),
    )


def _serialize_photo(
    photo: Photo, is_best: bool = False, include_scores: bool = False
) -> Dict[str, Any]:
    parsed_tags: List[str] = []
    if include_scores and photo.aesthetic_tags:
        try:
            raw_tags = json.loads(photo.aesthetic_tags)
            if isinstance(raw_tags, list):
                parsed_tags = [
                    str(t) for t in raw_tags if str(t) in CANONICAL_AESTHETIC_TAGS
                ]
        except Exception:
            parsed_tags = []

    file_path_str = photo.file_path or ""
    path_mod = ntpath if _WIN_DRIVE_RE.match(file_path_str) else os.path
    parent_dir = path_mod.dirname(file_path_str)
    folder_name = path_mod.basename(parent_dir) or parent_dir

    return {
        "id": photo.id,
        "file_name": path_mod.basename(file_path_str),
        "folder_name": folder_name,
        "file_path": photo.file_path,
        "file_size": photo.file_size,
        "width": photo.width,
        "height": photo.height,
        "timestamp": photo.timestamp,
        "status": photo.status,
        "media_type": photo.media_type or "image",
        "is_screenshot": bool(photo.is_screenshot),
        "blur_score": round(photo.blur_score, 1)
        if photo.blur_score is not None
        else None,
        "duration_seconds": round(photo.duration_seconds, 1)
        if photo.duration_seconds is not None
        else None,
        "in_bin": bool(photo.in_bin),
        "is_best": is_best,
        "quality_score": round(photo.quality_score, 1)
        if (include_scores and photo.quality_score is not None)
        else None,
        "sharpness_score": round(photo.sharpness_score, 1)
        if (include_scores and photo.sharpness_score is not None)
        else None,
        "exposure_score": round(photo.exposure_score, 1)
        if (include_scores and photo.exposure_score is not None)
        else None,
        "contrast_score": round(photo.contrast_score, 1)
        if (include_scores and photo.contrast_score is not None)
        else None,
        "aesthetic_score": round(photo.aesthetic_score, 1)
        if (include_scores and photo.aesthetic_score is not None)
        else None,
        "composition_score": round(photo.composition_score, 1)
        if (include_scores and photo.composition_score is not None)
        else None,
        "face_score": round(photo.face_score, 1)
        if (include_scores and photo.face_score is not None)
        else None,
        "pose_score": None,
        "tilt_angle": round(photo.tilt_angle, 1)
        if (include_scores and photo.tilt_angle is not None)
        else None,
        "has_closed_eyes": bool(photo.has_closed_eyes)
        if (include_scores and photo.has_closed_eyes is not None)
        else None,
        "aesthetic_tags": parsed_tags,
        "thumbnail_url": (
            f"http://{'127.0.0.1' if settings.HOST in ('0.0.0.0', '::', '') else settings.HOST}"
            f":{settings.PORT}{settings.API_V1_STR}/photos/{photo.id}/thumbnail"
        ),
        "media_url": (
            f"http://{'127.0.0.1' if settings.HOST in ('0.0.0.0', '::', '') else settings.HOST}"
            f":{settings.PORT}{settings.API_V1_STR}/photos/{photo.id}/media"
        ),
    }


def _db_url_str(db: Session) -> str:
    try:
        bind = db.get_bind()
        if bind is not None and hasattr(bind, "url"):
            return str(bind.url)
    except Exception:
        pass
    return ""


def _is_memory_db(db: Session) -> bool:
    return ":memory:" in _db_url_str(db) or ":memory:" in (settings.DATABASE_URL or "")


def _ram_thumb_get(cache_key: str) -> Optional[bytes]:
    with _THUMB_RAM_LOCK:
        data = _THUMB_RAM_CACHE.get(cache_key)
        if data is not None:
            _THUMB_RAM_CACHE.move_to_end(cache_key)
        return data


def _ram_thumb_put(cache_key: str, data: bytes) -> None:
    global _THUMB_RAM_TOTAL_BYTES
    size = len(data)
    if size == 0 or size > _THUMB_RAM_MAX_BYTES:
        return
    with _THUMB_RAM_LOCK:
        old = _THUMB_RAM_CACHE.pop(cache_key, None)
        if old is not None:
            _THUMB_RAM_TOTAL_BYTES -= len(old)
        _THUMB_RAM_CACHE[cache_key] = data
        _THUMB_RAM_TOTAL_BYTES += size
        while (
            len(_THUMB_RAM_CACHE) > _THUMB_RAM_MAX_ENTRIES
            or _THUMB_RAM_TOTAL_BYTES > _THUMB_RAM_MAX_BYTES
        ):
            _, evicted = _THUMB_RAM_CACHE.popitem(last=False)
            _THUMB_RAM_TOTAL_BYTES -= len(evicted)


def _get_thumb_cache_dir(db: Session) -> Optional[Path]:
    if _is_memory_db(db) or not settings.DATA_DIR:
        return None
    return Path(settings.DATA_DIR) / "thumb_cache"


def _read_disk_thumb(cache_dir: Optional[Path], cache_key: str) -> Optional[bytes]:
    if cache_dir is None:
        return None
    path = cache_dir / f"{cache_key}.jpg"
    try:
        if path.is_file():
            return path.read_bytes()
    except OSError:
        return None
    return None


def _prune_disk_thumb_cache(cache_dir: Path) -> None:
    try:
        with _THUMB_DISK_LOCK:
            entries: List[Tuple[int, str]] = []
            with os.scandir(cache_dir) as it:
                for entry in it:
                    if entry.name.endswith(".jpg") and entry.is_file():
                        try:
                            entries.append((entry.stat().st_mtime_ns, entry.path))
                        except OSError:
                            continue
            if len(entries) > _THUMB_DISK_MAX_FILES:
                entries.sort(key=lambda item: item[0])
                prune_count = max(1, len(entries) // 5)
                for _, file_path in entries[:prune_count]:
                    try:
                        os.unlink(file_path)
                    except OSError:
                        pass
    except OSError:
        pass


def _write_disk_thumb(cache_dir: Optional[Path], cache_key: str, data: bytes) -> None:
    if cache_dir is None or not data:
        return
    try:
        cache_dir.mkdir(parents=True, exist_ok=True)
        dest = cache_dir / f"{cache_key}.jpg"
        tmp = cache_dir / f".{cache_key}.{os.getpid()}.{threading.get_ident()}.tmp"
        tmp.write_bytes(data)
        os.replace(tmp, dest)
        _prune_disk_thumb_cache(cache_dir)
    except OSError:
        pass


def _resolve_thumbnail_target(
    db: Session, photo_id: int, max_size: int
) -> Tuple[Photo, str, str]:
    photo = photo_repo.get_by_id(db, photo_id)
    if not photo or not photo.file_path or not os.path.exists(photo.file_path):
        raise FileNotFoundError("Image file not found on the hard drive")
    try:
        st = os.stat(photo.file_path)
    except OSError as exc:
        raise FileNotFoundError("Image file not found on the hard drive") from exc

    cache_key = hashlib.sha256(
        f"{photo.file_path}|{st.st_mtime_ns}|{st.st_size}|{max_size}".encode("utf-8")
    ).hexdigest()[:24]
    return photo, cache_key, f'"{cache_key}"'


def get_thumbnail_etag(db: Session, photo_id: int, max_size: int = 360) -> str:
    """Resolve quoted ETag for a thumbnail using file stat without decoding image bytes."""
    _, _, etag = _resolve_thumbnail_target(db, photo_id, max_size)
    return etag


def _video_placeholder_jpeg(max_size: int) -> bytes:
    """Create a clean #1C1C1E placeholder JPEG with a centred light-grey play triangle."""
    from PIL import Image, ImageDraw

    w = max(100, int(max_size))
    h = max(75, int(round(w * 0.75)))
    img = Image.new("RGB", (w, h), (0x1C, 0x1C, 0x1E))
    draw = ImageDraw.Draw(img)

    cx, cy = w / 2.0, h / 2.0
    radius = max(16.0, min(w, h) * 0.16)
    triangle = [
        (cx - radius * 0.55, cy - radius * 0.85),
        (cx - radius * 0.55, cy + radius * 0.85),
        (cx + radius * 0.95, cy),
    ]
    draw.polygon(triangle, fill=(209, 209, 214))

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82)
    return buf.getvalue()


def _encode_thumbnail_bytes(photo: Photo, max_size: int) -> bytes:
    Image, ImageOps = _ensure_pil_ready()

    if (photo.media_type or "image") == "video":
        frame_rgb = None
        cap = None
        try:
            import cv2

            cap = cv2.VideoCapture(photo.file_path)
            if cap and cap.isOpened():
                cap.set(cv2.CAP_PROP_POS_MSEC, 1000.0)
                ok, frame = cap.read()
                if not ok or frame is None or frame.size == 0:
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    ok, frame = cap.read()
                if ok and frame is not None and frame.size > 0:
                    frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        except Exception:
            frame_rgb = None
        finally:
            if cap is not None:
                try:
                    cap.release()
                except Exception:
                    pass

        if frame_rgb is None:
            return _video_placeholder_jpeg(max_size)

        pil_img = Image.fromarray(frame_rgb)
        pil_img.thumbnail((max_size, max_size), Image.Resampling.BILINEAR)
        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=82)
        return buf.getvalue()

    with Image.open(photo.file_path) as img:
        img.draft("RGB", (max_size * 2, max_size * 2))
        img.thumbnail((max_size, max_size), Image.Resampling.BILINEAR)
        img = ImageOps.exif_transpose(img)
        img = img.convert("RGB")

        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=82)
        return buf.getvalue()


def get_thumbnail_with_etag(
    db: Session, photo_id: int, max_size: int = 360
) -> Tuple[bytes, str]:
    """Return (jpeg_bytes, etag_str) checking RAM LRU -> disk cache -> decode & store."""
    photo, cache_key, etag = _resolve_thumbnail_target(db, photo_id, max_size)

    cached = _ram_thumb_get(cache_key)
    if cached is not None:
        return cached, etag

    cache_dir = _get_thumb_cache_dir(db)
    disk_bytes = _read_disk_thumb(cache_dir, cache_key)
    if disk_bytes is not None:
        _ram_thumb_put(cache_key, disk_bytes)
        return disk_bytes, etag

    encoded = _encode_thumbnail_bytes(photo, max_size)
    _ram_thumb_put(cache_key, encoded)
    _write_disk_thumb(cache_dir, cache_key, encoded)
    return encoded, etag


def generate_thumbnail_bytes(db: Session, photo_id: int, max_size: int = 360) -> bytes:
    """Đọc ảnh/video gốc và nén thành thumbnail JPEG trực tiếp trên RAM (BytesIO)."""
    jpeg_bytes, _ = get_thumbnail_with_etag(db, photo_id, max_size=max_size)
    return jpeg_bytes


def resolve_media_file(db: Session, photo_id: int) -> Tuple[str, int, str]:
    """Resolve validated media file path, byte size, and MIME type for streaming."""
    photo = photo_repo.get_by_id(db, photo_id)
    if not photo or not photo.file_path or not os.path.isfile(photo.file_path):
        raise FileNotFoundError("Media file not found on the hard drive")

    file_size = os.path.getsize(photo.file_path)
    ext = os.path.splitext(photo.file_path)[1].lower()
    media_type = (
        _MEDIA_MIME_MAP.get(ext)
        or mimetypes.guess_type(photo.file_path)[0]
        or "application/octet-stream"
    )
    return photo.file_path, file_size, media_type


def parse_byte_range(range_header: str, file_size: int) -> Optional[Tuple[int, int]]:
    """Parse single RFC 7233 byte range ('bytes=start-end', 'bytes=start-', 'bytes=-suffix')."""
    if file_size <= 0 or not range_header:
        return None
    raw = range_header.strip()
    if not raw.lower().startswith("bytes="):
        return None
    spec = raw[6:].strip()
    if not spec or "," in spec or "-" not in spec:
        return None

    start_str, _, end_str = spec.partition("-")
    start_str = start_str.strip()
    end_str = end_str.strip()

    if not start_str and not end_str:
        return None

    if not start_str:
        if not end_str.isdigit():
            return None
        suffix_len = int(end_str)
        if suffix_len <= 0:
            return None
        start = max(0, file_size - suffix_len)
        return start, file_size - 1

    if not start_str.isdigit():
        return None
    start = int(start_str)
    if start < 0 or start >= file_size:
        return None

    if not end_str:
        return start, file_size - 1

    if not end_str.isdigit():
        return None
    end = int(end_str)
    if end < start:
        return None
    return start, min(end, file_size - 1)


def _get_volumes_root() -> str:
    return os.environ.get("UNIPHOTO_VOLUMES_ROOT", "/Volumes").rstrip("/") or "/Volumes"


def _get_unmounted_volume_name(file_path: str) -> Optional[str]:
    """Trả về tên ổ đĩa ngoài nếu file_path nằm trên volume đang ngắt kết nối; ngược lại trả về None."""
    if not file_path:
        return None

    raw_forced = [
        v.strip()
        for v in os.environ.get("UNIPHOTO_UNMOUNTED_VOLUMES", "").split(",")
        if v.strip()
    ]

    if _WIN_DRIVE_RE.match(file_path):
        drive = file_path[:2].upper()
        forced_win = {v.upper().rstrip("\\/") for v in raw_forced}
        if drive in forced_win:
            return drive
        system_drive = (os.environ.get("SystemDrive", "C:").strip() or "C:").upper()[:2]
        if (
            sys.platform == "win32"
            and drive != system_drive
            and not os.path.exists(drive + "\\")
        ):
            return drive
        return None

    volumes_root = _get_volumes_root()
    forced_unmounted = {v.rstrip("/") for v in raw_forced}

    matched_root: Optional[str] = None
    real_root = os.path.realpath(volumes_root).rstrip("/")
    for candidate_root in (volumes_root, real_root):
        if candidate_root and file_path.startswith(candidate_root + "/"):
            matched_root = candidate_root
            break

    if matched_root is None:
        return None

    rel = file_path[len(matched_root) + 1 :]
    vol_name = rel.split("/", 1)[0]
    if not vol_name or "/" not in rel:
        return None

    vol_root = f"{volumes_root}/{vol_name}"
    matched_vol_root = f"{matched_root}/{vol_name}"
    if (
        vol_name in forced_unmounted
        or vol_root in forced_unmounted
        or matched_vol_root in forced_unmounted
    ):
        return vol_name

    if volumes_root == "/Volumes":
        is_mounted = os.path.exists(vol_root) and (
            os.path.islink(vol_root) or os.path.ismount(vol_root)
        )
    else:
        is_mounted = os.path.isdir(vol_root) or os.path.isdir(matched_vol_root)

    return None if is_mounted else vol_name


def _volume_root_prefixes() -> List[str]:
    volumes_root = _get_volumes_root()
    prefixes = [volumes_root + "/"]
    real_root = os.path.realpath(volumes_root).rstrip("/")
    if real_root and (real_root + "/") not in prefixes:
        prefixes.append(real_root + "/")
    return prefixes


def _disconnected_volume_prefixes(disconnected_volumes: List[str]) -> List[str]:
    if not disconnected_volumes:
        return []
    root_prefixes = _volume_root_prefixes()
    out: List[str] = []
    for vol in disconnected_volumes:
        if _WIN_DRIVE_ONLY_RE.match(vol):
            drive_upper = vol.upper()
            drive_lower = vol.lower()
            for d in (drive_upper, drive_lower):
                for sep in ("\\", "/"):
                    cand = f"{d}{sep}"
                    if cand not in out:
                        out.append(cand)
        else:
            for rp in root_prefixes:
                out.append(f"{rp}{vol}/")
    return out


def get_disconnected_volumes(db: Session) -> List[str]:
    """Trả về danh sách tên các ổ đĩa ngoài (sorted, unique) có ảnh trong DB nhưng hiện đang ngắt kết nối."""
    root_prefixes = _volume_root_prefixes()
    filters = [
        Photo.file_path.startswith(rp, autoescape=True) for rp in root_prefixes
    ]
    filters.append(Photo.file_path.op("GLOB")("[A-Za-z]:[/\\\\]*"))
    rows = db.query(Photo.file_path).filter(or_(*filters)).all()
    if not rows:
        return []

    unmounted: set[str] = set()
    checked_cache: Dict[Tuple[str, str], Optional[str]] = {}
    for (fp,) in rows:
        if _WIN_DRIVE_RE.match(fp):
            drive = fp[:2].upper()
            key = ("WIN_DRIVE", drive)
            if key not in checked_cache:
                checked_cache[key] = _get_unmounted_volume_name(fp)
            if checked_cache[key] is not None:
                unmounted.add(checked_cache[key])  # type: ignore[arg-type]
            continue

        for rp in root_prefixes:
            if fp.startswith(rp):
                rel = fp[len(rp) :]
                if "/" in rel:
                    vol_name = rel.split("/", 1)[0]
                    if vol_name:
                        key = (rp, vol_name)
                        if key not in checked_cache:
                            checked_cache[key] = _get_unmounted_volume_name(fp)
                        if checked_cache[key] is not None:
                            unmounted.add(checked_cache[key])  # type: ignore[arg-type]
                break

    return sorted(unmounted)


def list_ai_clusters(
    db: Session, limit: int = 100, offset: int = 0, sync: bool = False
) -> Dict[str, Any]:
    if offset <= 0:
        _maybe_cleanup_missing_photos(db, force=sync)
    disconnected = get_disconnected_volumes(db)
    excluded_prefixes = _disconnected_volume_prefixes(disconnected)

    total_clusters, total_bytes, total_photos, cluster_ids = (
        photo_repo.get_multi_photo_clusters_page(
            db, limit=limit, offset=offset, excluded_prefixes=excluded_prefixes
        )
    )
    items = []
    dirty = False

    cluster_map = (
        {
            c.id: c
            for c in db.query(Cluster).filter(Cluster.id.in_(cluster_ids)).all()
        }
        if cluster_ids
        else {}
    )

    photos_by_cid: Dict[int, List[Photo]] = {}
    for p in photo_repo.get_photos_by_clusters(db, cluster_ids):
        if p.cluster_id is not None:
            photos_by_cid.setdefault(p.cluster_id, []).append(p)

    for cid in cluster_ids:
        all_c_photos = photos_by_cid.get(cid, [])
        if disconnected:
            photos = [
                p
                for p in all_c_photos
                if _get_unmounted_volume_name(p.file_path) is None
            ]
            has_unmounted_member = len(photos) != len(all_c_photos)
        else:
            photos = all_c_photos
            has_unmounted_member = False

        if len(photos) < 2:
            continue

        has_aesthetic = any(p.aesthetic_score is not None for p in photos)
        rank_fn = _aesthetic_photo_rank_key if has_aesthetic else _size_only_rank_key
        best_photo = max(photos, key=rank_fn)

        cluster_obj: Optional[Cluster] = cluster_map.get(cid)
        if (
            not has_unmounted_member
            and cluster_obj
            and cluster_obj.best_photo_id != best_photo.id
        ):
            cluster_obj.best_photo_id = best_photo.id
            db.add(cluster_obj)
            dirty = True

        if has_aesthetic:
            photos.sort(
                key=lambda x: (
                    0 if x.id == best_photo.id else 1,
                    -(x.aesthetic_score if x.aesthetic_score is not None else -1.0),
                    -(x.quality_score or 0.0),
                    -(x.file_size or 0),
                    x.id or 0,
                )
            )
        else:
            photos.sort(
                key=lambda x: (
                    0 if x.id == best_photo.id else 1,
                    -(x.file_size or 0),
                    x.id or 0,
                )
            )

        items.append(
            {
                "cluster_id": cid,
                "best_photo_id": best_photo.id,
                "photo_count": len(photos),
                "has_aesthetic_scores": has_aesthetic,
                "photos": [
                    _serialize_photo(
                        p,
                        is_best=(p.id == best_photo.id),
                        include_scores=has_aesthetic,
                    )
                    for p in photos
                ],
            }
        )

    if dirty:
        db.commit()

    return {
        "total_clusters": total_clusters,
        "total_bytes": total_bytes,
        "total_photos": total_photos,
        "disconnected_volumes": disconnected,
        "items": items,
    }


def list_duplicate_groups(
    db: Session, limit: int = 100, offset: int = 0, sync: bool = False
) -> Dict[str, Any]:
    if offset <= 0:
        _maybe_cleanup_missing_photos(db, force=sync)
    disconnected = get_disconnected_volumes(db)
    excluded_prefixes = _disconnected_volume_prefixes(disconnected)

    total_groups, total_bytes, total_photos, phashes = (
        photo_repo.get_duplicate_groups_page(
            db, limit=limit, offset=offset, excluded_prefixes=excluded_prefixes
        )
    )
    items = []
    dirty = False

    photos_by_phash: Dict[str, List[Photo]] = {}
    for p in photo_repo.get_photos_by_phashes(db, phashes):
        if p.phash is not None:
            photos_by_phash.setdefault(p.phash, []).append(p)

    for idx, phash_val in enumerate(phashes, start=offset + 1):
        all_g_photos = photos_by_phash.get(phash_val, [])
        if disconnected:
            group_photos = [
                p
                for p in all_g_photos
                if _get_unmounted_volume_name(p.file_path) is None
            ]
            has_unmounted_member = len(group_photos) != len(all_g_photos)
        else:
            group_photos = all_g_photos
            has_unmounted_member = False

        if len(group_photos) < 2:
            continue

        # Nhóm ảnh trùng lặp 100% KHÔNG chấm điểm — chỉ ưu tiên giữ file có dung lượng lớn nhất
        best_photo = max(group_photos, key=_size_only_rank_key)

        if not has_unmounted_member:
            for p in group_photos:
                desired_status = (
                    "keep" if p.id == best_photo.id else "exact_duplicate"
                )
                if p.status != desired_status:
                    p.status = desired_status
                    db.add(p)
                    dirty = True

        group_photos.sort(
            key=lambda x: (
                0 if x.id == best_photo.id else 1,
                -(x.file_size or 0),
                x.id or 0,
            )
        )
        dup_count = sum(1 for p in group_photos if p.id != best_photo.id)

        items.append(
            {
                "group_index": idx,
                "phash": phash_val,
                "best_photo_id": best_photo.id,
                "total_photos": len(group_photos),
                "duplicate_count": dup_count,
                "photos": [
                    _serialize_photo(
                        p,
                        is_best=(p.id == best_photo.id),
                        include_scores=False,
                    )
                    for p in group_photos
                ],
            }
        )

    if dirty:
        db.commit()

    return {
        "total_groups": total_groups,
        "total_bytes": total_bytes,
        "total_photos": total_photos,
        "disconnected_volumes": disconnected,
        "items": items,
    }


def rescore_all_photos(db: Session) -> Dict[str, Any]:
    """Đồng bộ nhóm ảnh trùng lặp theo dung lượng file và chấm điểm lại các cụm ảnh tương tự AI."""
    cleanup_missing_photos(db)
    disconnected = get_disconnected_volumes(db)
    all_photos = db.query(Photo).all()
    _, multi_cluster_ids = photo_repo.get_multi_photo_cluster_ids(
        db, limit=1_000_000, offset=0
    )
    clustered_set = set(multi_cluster_ids)

    # Xóa sạch điểm tồn đọng trên các ảnh không thuộc cụm AI (bao gồm ảnh trùng lặp 100%)
    for photo in all_photos:
        if photo.cluster_id is None or photo.cluster_id not in clustered_set:
            photo.quality_score = None
            photo.sharpness_score = None
            photo.exposure_score = None
            photo.contrast_score = None
            photo.aesthetic_score = None
            photo.composition_score = None
            photo.face_score = None
            photo.pose_score = None
            photo.tilt_angle = None
            photo.has_closed_eyes = None
            photo.aesthetic_tags = None
            db.add(photo)

    db.flush()

    # Cập nhật lại bản keep cho các nhóm trùng lặp pHash theo dung lượng lớn nhất
    _, phashes = photo_repo.get_duplicate_phashes(db, limit=1_000_000, offset=0)
    for ph in phashes:
        g_photos = [p for p in photo_repo.get_photos_by_phash(db, ph) if not p.in_bin]
        if g_photos:
            if disconnected and any(
                _get_unmounted_volume_name(p.file_path) is not None for p in g_photos
            ):
                continue
            best = max(g_photos, key=_size_only_rank_key)
            for p in g_photos:
                p.status = "keep" if p.id == best.id else "exact_duplicate"
                db.add(p)

    db.commit()

    # Ủy quyền chấm điểm (chất lượng + khuôn mặt + bố cục) cho các cụm ảnh tương tự AI
    from app.services.aesthetic_scorer import score_clusters_aesthetics

    cluster_res = score_clusters_aesthetics(db)
    return {
        "scored_count": cluster_res["photos_scored"],
        "total_photos": len(all_photos),
        **cluster_res,
    }


def open_single_photo(db: Session, photo_id: int, mode: str = "preview") -> str:
    photo = photo_repo.get_by_id(db, photo_id)
    if not photo or not os.path.exists(photo.file_path):
        missing = photo.file_path if photo else f"ID {photo_id}"
        raise FileNotFoundError(f"File không tồn tại trên ổ cứng: {missing}")

    if sys.platform == "win32":
        norm_path = os.path.normpath(photo.file_path)
        if mode == "finder":
            subprocess.Popen(["explorer", f"/select,{norm_path}"])
        else:
            os.startfile(norm_path)  # type: ignore[attr-defined]
    elif sys.platform == "darwin":
        if mode == "finder":
            subprocess.run(["open", "-R", photo.file_path])
        else:
            subprocess.run(["open", photo.file_path])
    else:
        target = (
            os.path.dirname(photo.file_path)
            if mode == "finder"
            else photo.file_path
        )
        subprocess.Popen(["xdg-open", target])
    return photo.file_path


def open_multiple_photos(db: Session, photo_ids: List[int]) -> int:
    photos = photo_repo.get_by_ids(db, photo_ids)
    valid_paths = [p.file_path for p in photos if os.path.exists(p.file_path)]
    if not valid_paths:
        raise FileNotFoundError("Không tìm thấy file hợp lệ trên ổ cứng")

    if sys.platform == "win32":
        target_paths = valid_paths[:15]
        for p in target_paths:
            os.startfile(os.path.normpath(p))  # type: ignore[attr-defined]
        return len(target_paths)
    if sys.platform == "darwin":
        subprocess.run(["open", *valid_paths])
        return len(valid_paths)

    target_paths = valid_paths[:15]
    for p in target_paths:
        subprocess.Popen(["xdg-open", p])
    return len(target_paths)


def _rebalance_after_deletion(
    db: Session, affected_phashes: set[str], affected_clusters: set[int]
) -> None:
    for ph in affected_phashes:
        remaining = db.query(Photo).filter(Photo.phash == ph).all()
        if remaining:
            best = max(remaining, key=_size_only_rank_key)
            for p in remaining:
                desired = "keep" if p.id == best.id else "exact_duplicate"
                if p.status != desired:
                    p.status = desired
                    db.add(p)

    for cid in affected_clusters:
        cluster = db.query(Cluster).filter(Cluster.id == cid).first()
        if not cluster:
            continue
        remaining = photo_repo.get_photos_by_cluster(db, cid)
        if len(remaining) >= 2:
            has_aesthetic = any(p.aesthetic_score is not None for p in remaining)
            rank_fn = _aesthetic_photo_rank_key if has_aesthetic else _size_only_rank_key
            best = max(remaining, key=rank_fn)
            cluster.best_photo_id = best.id
            db.add(cluster)
        else:
            for p in remaining:
                p.cluster_id = None
                db.add(p)
            cluster.best_photo_id = None
            db.add(cluster)
            db.flush()
            db.delete(cluster)


_JXA_TRASH_SCRIPT = """ObjC.import('Foundation');
function run(argv) {
  var fm = $.NSFileManager.defaultManager;
  var failed = [];
  for (var i = 0; i < argv.length; i++) {
    var url = $.NSURL.fileURLWithPath($(argv[i]));
    var ok = fm.trashItemAtURLResultingItemURLError(url, null, null);
    if (!ok) failed.push(argv[i]);
  }
  return JSON.stringify(failed);
}"""


def _move_to_trash_dir_fallback(file_path: str, trash_dir: Path) -> None:
    """Chuyển file vào thư mục Thùng rác chỉ định kèm hậu tố chống ghi đè trùng tên."""
    trash_dir.mkdir(parents=True, exist_ok=True)
    base_name = os.path.basename(file_path)
    dest = trash_dir / base_name
    if os.path.lexists(dest):
        stem, ext = os.path.splitext(base_name)
        counter = 1
        while os.path.lexists(dest):
            dest = trash_dir / f"{stem} {time.strftime('%H-%M-%S')}-{counter}{ext}"
            counter += 1
    shutil.move(file_path, str(dest))


def _move_files_to_windows_recycle_bin(existing_paths: List[str]) -> int:
    """Chuyển an toàn danh sách file ảnh vào Windows Recycle Bin qua Win32 SHFileOperationW (không xóa vĩnh viễn)."""
    import ctypes
    from ctypes import wintypes

    class SHFILEOPSTRUCTW(ctypes.Structure):
        if ctypes.sizeof(ctypes.c_void_p) == 4:
            _pack_ = 1
        _fields_ = [
            ("hwnd", wintypes.HWND),
            ("wFunc", wintypes.UINT),
            ("pFrom", wintypes.LPCWSTR),
            ("pTo", wintypes.LPCWSTR),
            ("fFlags", wintypes.WORD),
            ("fAnyOperationsAborted", wintypes.BOOL),
            ("hNameMappings", ctypes.c_void_p),
            ("lpszProgressTitle", wintypes.LPCWSTR),
        ]

    FO_DELETE = 3
    flags = 0x0040 | 0x0010 | 0x0004 | 0x0400  # FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT | FOF_NOERRORUI

    shell32 = ctypes.windll.shell32
    shell32.SHFileOperationW.argtypes = [ctypes.POINTER(SHFILEOPSTRUCTW)]
    shell32.SHFileOperationW.restype = ctypes.c_int

    norm_paths = [os.path.normpath(os.path.abspath(p)) for p in existing_paths]
    chunk_size = 200
    for idx in range(0, len(norm_paths), chunk_size):
        batch = norm_paths[idx : idx + chunk_size]
        joined = "\0".join(batch) + "\0\0"
        buf = ctypes.create_unicode_buffer(joined)
        op = SHFILEOPSTRUCTW()
        op.hwnd = None
        op.wFunc = FO_DELETE
        op.pFrom = ctypes.cast(buf, wintypes.LPCWSTR)
        op.pTo = None
        op.fFlags = flags
        op.fAnyOperationsAborted = False
        op.hNameMappings = None
        op.lpszProgressTitle = None
        shell32.SHFileOperationW(ctypes.byref(op))

    ps_script = (
        "Add-Type -AssemblyName Microsoft.VisualBasic; "
        "[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile("
        "$env:UNIPHOTO_TRASH_TARGET, "
        "'OnlyErrorDialogs', "
        "'SendToRecycleBin')"
    )
    still_present: List[str] = []
    for orig_p, norm_p in zip(existing_paths, norm_paths):
        if os.path.exists(norm_p):
            env = os.environ.copy()
            env["UNIPHOTO_TRASH_TARGET"] = norm_p
            for ps_exe in ("powershell", "pwsh"):
                if not os.path.exists(norm_p):
                    break
                try:
                    subprocess.run(
                        [ps_exe, "-NoProfile", "-NonInteractive", "-Command", ps_script],
                        env=env,
                        capture_output=True,
                        text=True,
                        timeout=30,
                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                    )
                except (OSError, subprocess.SubprocessError):
                    continue
            if os.path.exists(norm_p):
                still_present.append(orig_p)

    if still_present:
        raise OSError(
            f"Không thể chuyển file vào Windows Recycle Bin: {still_present[0]}"
        )

    return sum(1 for p in existing_paths if not os.path.exists(p))


def _move_files_to_trash(file_paths: List[str]) -> int:
    """Chuyển an toàn danh sách file ảnh vào Thùng rác hệ điều hành (macOS Trash / Windows Recycle Bin — không xóa vĩnh viễn)."""
    existing_paths = [p for p in file_paths if p and os.path.exists(p)]
    if not existing_paths:
        return 0

    custom_trash = os.environ.get("UNIPHOTO_TRASH_DIR", "").strip()
    if custom_trash:
        trash_dir = Path(custom_trash)
        moved = 0
        for p in existing_paths:
            _move_to_trash_dir_fallback(p, trash_dir)
            moved += 1
        return moved

    if sys.platform == "darwin":
        failed_from_jxa: set[str] = set()
        abs_paths = [os.path.abspath(p) for p in existing_paths]
        chunk_size = 500
        for idx in range(0, len(abs_paths), chunk_size):
            batch = abs_paths[idx : idx + chunk_size]
            try:
                proc = subprocess.run(
                    ["osascript", "-l", "JavaScript", "-e", _JXA_TRASH_SCRIPT, *batch],
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                if proc.returncode == 0 and proc.stdout.strip():
                    parsed = json.loads(proc.stdout.strip())
                    if isinstance(parsed, list):
                        failed_from_jxa.update(str(item) for item in parsed)
            except (OSError, subprocess.SubprocessError, ValueError):
                pass

        fallback_trash = Path.home() / ".Trash"
        moved = 0
        for p in existing_paths:
            if os.path.abspath(p) in failed_from_jxa or os.path.exists(p):
                if os.path.exists(p):
                    _move_to_trash_dir_fallback(p, fallback_trash)
            if not os.path.exists(p):
                moved += 1
        return moved

    elif sys.platform == "win32":
        return _move_files_to_windows_recycle_bin(existing_paths)

    fallback_trash = Path.home() / ".local" / "share" / "Trash" / "files"
    moved = 0
    for p in existing_paths:
        if os.path.exists(p):
            _move_to_trash_dir_fallback(p, fallback_trash)
        if not os.path.exists(p):
            moved += 1
    return moved


def remove_photo(db: Session, photo_id: int) -> int:
    """Chuyển ảnh vào Thùng rác macOS, xóa khỏi Database và cân bằng lại cụm/nhóm."""
    photo = photo_repo.get_by_id(db, photo_id)
    if not photo:
        raise FileNotFoundError("Không tìm thấy ảnh trong Database")

    affected_phashes = {photo.phash} if photo.phash else set()
    affected_clusters = {photo.cluster_id} if photo.cluster_id else set()

    if os.path.exists(photo.file_path):
        _move_files_to_trash([photo.file_path])

    db.delete(photo)
    db.flush()
    _rebalance_after_deletion(db, affected_phashes, affected_clusters)
    db.commit()
    return photo_id


def remove_multiple_photos(db: Session, photo_ids: List[int]) -> Dict[str, Any]:
    """Chuyển hàng loạt ảnh vào Thùng rác macOS, xóa bản ghi DB tương ứng và cân bằng lại cụm/nhóm."""
    photos = photo_repo.get_by_ids(db, photo_ids)
    deleted_count = 0
    freed_bytes = 0
    affected_phashes: set[str] = set()
    affected_clusters: set[int] = set()

    existing_paths = [
        p.file_path for p in photos if p.file_path and os.path.exists(p.file_path)
    ]
    failed_paths: set[str] = set()

    if existing_paths:
        try:
            _move_files_to_trash(existing_paths)
        except OSError:
            for path in existing_paths:
                if os.path.exists(path):
                    try:
                        _move_files_to_trash([path])
                    except OSError:
                        failed_paths.add(path)

    for photo in photos:
        if photo.file_path and (
            photo.file_path in failed_paths or os.path.exists(photo.file_path)
        ):
            continue
        freed_bytes += photo.file_size or 0
        if photo.phash:
            affected_phashes.add(photo.phash)
        if photo.cluster_id:
            affected_clusters.add(photo.cluster_id)
        db.delete(photo)
        deleted_count += 1

    db.flush()
    _rebalance_after_deletion(db, affected_phashes, affected_clusters)
    if deleted_count > 0:
        db.add(CleanupHistory(photo_count=deleted_count, freed_bytes=freed_bytes))
    db.commit()
    return {"deleted_count": deleted_count, "freed_bytes": freed_bytes}


def _basename_for_path(file_path: str) -> str:
    if not file_path:
        return ""
    path_mod = ntpath if _WIN_DRIVE_RE.match(file_path) else os.path
    return path_mod.basename(file_path)


def list_category(
    db: Session,
    kind: str,
    limit: int = 100,
    offset: int = 0,
    sort: str = "size",
    sync: bool = False,
) -> Dict[str, Any]:
    """Liệt kê các mục theo danh mục: blurry, screenshots, large, all (ẩn mục trong Thùng chờ & ổ đĩa ngắt kết nối)."""
    if kind not in ("blurry", "screenshots", "large", "all"):
        raise ValueError(f"Unsupported category kind: {kind}")
    if sort not in ("size", "newest", "oldest"):
        raise ValueError(f"Unsupported sort mode: {sort}")

    if offset <= 0:
        _maybe_cleanup_missing_photos(db, force=sync)
    disconnected = get_disconnected_volumes(db)
    excluded_prefixes = _disconnected_volume_prefixes(disconnected)

    base_q = _apply_excluded_prefixes(
        db.query(Photo).filter(func.coalesce(Photo.in_bin, 0) == 0),
        excluded_prefixes,
    )

    if kind == "blurry":
        base_q = base_q.filter(
            func.coalesce(Photo.media_type, "image") == "image",
            func.coalesce(Photo.is_screenshot, 0) == 0,
            Photo.blur_score.isnot(None),
            Photo.blur_score < BLUR_SCORE_THRESHOLD,
        )
    elif kind == "screenshots":
        base_q = base_q.filter(
            func.coalesce(Photo.media_type, "image") == "image",
            func.coalesce(Photo.is_screenshot, 0) == 1,
        )
    elif kind == "large":
        base_q = base_q.filter(
            or_(
                func.coalesce(Photo.media_type, "image") == "video",
                Photo.file_size >= LARGE_IMAGE_MIN_BYTES,
            )
        )

    agg = base_q.with_entities(
        func.count(Photo.id),
        func.coalesce(func.sum(Photo.file_size), 0),
    ).one()
    total_count = int(agg[0] or 0)
    total_bytes = int(agg[1] or 0)

    if sort == "newest":
        ordered_q = base_q.order_by(Photo.timestamp.desc(), Photo.id.desc())
    elif sort == "oldest":
        ordered_q = base_q.order_by(Photo.timestamp.asc(), Photo.id.asc())
    else:
        ordered_q = base_q.order_by(Photo.file_size.desc(), Photo.id.desc())

    rows = ordered_q.offset(offset).limit(limit).all() if total_count > 0 else []
    return {
        "kind": kind,
        "total_count": total_count,
        "total_bytes": total_bytes,
        "disconnected_volumes": disconnected,
        "items": [_serialize_photo(p, is_best=False, include_scores=False) for p in rows],
    }


def get_library_summary(db: Session, sync: bool = False) -> Dict[str, Any]:
    """Tổng hợp thống kê thư viện, dung lượng có thể dọn (không đếm trùng) và lịch sử dọn dẹp."""
    _maybe_cleanup_missing_photos(db, force=sync)
    disconnected = get_disconnected_volumes(db)
    excluded_prefixes = _disconnected_volume_prefixes(disconnected)

    rows_q = _apply_excluded_prefixes(
        db.query(
            Photo.id,
            Photo.phash,
            Photo.cluster_id,
            Photo.file_size,
            Photo.media_type,
            Photo.is_screenshot,
            Photo.blur_score,
            Photo.timestamp,
            Photo.in_bin,
            Photo.file_path,
        ),
        excluded_prefixes,
    )
    rows = rows_q.all()

    library_count = len(rows)
    library_bytes = sum(int(r.file_size or 0) for r in rows)

    visible_rows = [r for r in rows if not bool(r.in_bin)]
    bin_rows = [r for r in rows if bool(r.in_bin)]

    # 1. Exact duplicate groups (phash with 2+ visible members)
    by_phash: Dict[str, list] = {}
    for r in visible_rows:
        if r.phash:
            by_phash.setdefault(r.phash, []).append(r)
    dup_groups = [g for g in by_phash.values() if len(g) >= 2]
    dup_groups.sort(key=lambda g: g[0].phash or "")

    dup_count = 0
    dup_bytes = 0
    dup_reclaimable = 0
    dup_preview_ids: List[int] = []
    reclaimable_id_sizes: Dict[int, int] = {}

    for g in dup_groups:
        sorted_g = sorted(g, key=lambda r: (-(r.file_size or 0), r.id or 0))
        kept = sorted_g[0]
        dup_count += len(sorted_g)
        dup_bytes += sum(int(r.file_size or 0) for r in sorted_g)
        for r in sorted_g:
            if len(dup_preview_ids) < 3:
                dup_preview_ids.append(r.id)
            if r.id != kept.id:
                sz = int(r.file_size or 0)
                dup_reclaimable += sz
                reclaimable_id_sizes[r.id] = sz

    # 2. AI similar clusters (cluster_id with 2+ visible members)
    by_cluster: Dict[int, list] = {}
    for r in visible_rows:
        if r.cluster_id is not None:
            by_cluster.setdefault(r.cluster_id, []).append(r)
    sim_groups = [g for g in by_cluster.values() if len(g) >= 2]
    sim_groups.sort(key=lambda g: g[0].cluster_id or 0)

    sim_count = 0
    sim_bytes = 0
    sim_reclaimable = 0
    sim_preview_ids: List[int] = []

    for g in sim_groups:
        sorted_g = sorted(g, key=lambda r: (-(r.file_size or 0), r.id or 0))
        kept = sorted_g[0]
        sim_count += len(sorted_g)
        sim_bytes += sum(int(r.file_size or 0) for r in sorted_g)
        for r in sorted_g:
            if len(sim_preview_ids) < 3:
                sim_preview_ids.append(r.id)
            if r.id != kept.id:
                sz = int(r.file_size or 0)
                sim_reclaimable += sz
                reclaimable_id_sizes[r.id] = sz

    # 3. Blurry images (non-screenshot images with blur_score < BLUR_SCORE_THRESHOLD)
    blurry_rows = sorted(
        [
            r
            for r in visible_rows
            if (r.media_type or "image") == "image"
            and not bool(r.is_screenshot)
            and r.blur_score is not None
            and r.blur_score < BLUR_SCORE_THRESHOLD
        ],
        key=lambda r: (r.blur_score if r.blur_score is not None else 999.0, -(r.file_size or 0), r.id),
    )
    blurry_bytes = sum(int(r.file_size or 0) for r in blurry_rows)
    for r in blurry_rows:
        reclaimable_id_sizes[r.id] = int(r.file_size or 0)

    # 4. Screenshots
    screenshot_rows = sorted(
        [
            r
            for r in visible_rows
            if (r.media_type or "image") == "image" and bool(r.is_screenshot)
        ],
        key=lambda r: (-(r.file_size or 0), r.id),
    )
    screenshot_bytes = sum(int(r.file_size or 0) for r in screenshot_rows)
    for r in screenshot_rows:
        reclaimable_id_sizes[r.id] = int(r.file_size or 0)

    # 5. Videos & Large Files (excluded from total_reclaimable_bytes union)
    large_rows = sorted(
        [
            r
            for r in visible_rows
            if (r.media_type or "image") == "video"
            or int(r.file_size or 0) >= LARGE_IMAGE_MIN_BYTES
        ],
        key=lambda r: (-(r.file_size or 0), r.id),
    )
    large_bytes = sum(int(r.file_size or 0) for r in large_rows)

    # 6. Bin
    bin_rows_sorted = sorted(bin_rows, key=lambda r: (-(r.file_size or 0), r.id))
    bin_bytes = sum(int(r.file_size or 0) for r in bin_rows_sorted)

    total_reclaimable_bytes = sum(reclaimable_id_sizes.values())

    # 7. Persistent Cleanup History
    hist_agg = db.query(
        func.coalesce(func.sum(CleanupHistory.freed_bytes), 0),
        func.coalesce(func.sum(CleanupHistory.photo_count), 0),
    ).one()
    recent_hist = (
        db.query(CleanupHistory)
        .order_by(CleanupHistory.created_at.desc(), CleanupHistory.id.desc())
        .limit(12)
        .all()
    )

    return {
        "library": {"count": library_count, "bytes": library_bytes},
        "total_reclaimable_bytes": total_reclaimable_bytes,
        "disconnected_volumes": disconnected,
        "categories": {
            "duplicates": {
                "count": dup_count,
                "group_count": len(dup_groups),
                "bytes": dup_bytes,
                "reclaimable_bytes": dup_reclaimable,
                "preview_photo_ids": dup_preview_ids,
            },
            "similars": {
                "count": sim_count,
                "group_count": len(sim_groups),
                "bytes": sim_bytes,
                "reclaimable_bytes": sim_reclaimable,
                "preview_photo_ids": sim_preview_ids,
            },
            "blurry": {
                "count": len(blurry_rows),
                "bytes": blurry_bytes,
                "reclaimable_bytes": blurry_bytes,
                "preview_photo_ids": [r.id for r in blurry_rows[:3]],
            },
            "screenshots": {
                "count": len(screenshot_rows),
                "bytes": screenshot_bytes,
                "reclaimable_bytes": screenshot_bytes,
                "preview_photo_ids": [r.id for r in screenshot_rows[:3]],
            },
            "large": {
                "count": len(large_rows),
                "bytes": large_bytes,
                "reclaimable_bytes": 0,
                "preview_photo_ids": [r.id for r in large_rows[:3]],
            },
            "bin": {
                "count": len(bin_rows_sorted),
                "bytes": bin_bytes,
                "reclaimable_bytes": bin_bytes,
                "preview_photo_ids": [r.id for r in bin_rows_sorted[:3]],
            },
        },
        "history": {
            "total_freed_bytes": int(hist_agg[0] or 0),
            "total_freed_count": int(hist_agg[1] or 0),
            "recent": [
                {
                    "id": h.id,
                    "created_at": h.created_at.isoformat() if h.created_at else "",
                    "photo_count": int(h.photo_count or 0),
                    "freed_bytes": int(h.freed_bytes or 0),
                }
                for h in recent_hist
            ],
        },
    }


def add_to_bin(db: Session, photo_ids: List[int]) -> Dict[str, int]:
    """Đưa các ảnh/video đã chọn vào Thùng chờ trong ứng dụng (chưa xóa file thật)."""
    if not photo_ids:
        return {"count": 0, "bytes": 0}
    photos = (
        db.query(Photo)
        .filter(Photo.id.in_(photo_ids), func.coalesce(Photo.in_bin, 0) == 0)
        .all()
    )
    total_bytes = 0
    for p in photos:
        p.in_bin = True
        db.add(p)
        total_bytes += int(p.file_size or 0)
    db.commit()
    return {"count": len(photos), "bytes": total_bytes}


def restore_from_bin(
    db: Session, photo_ids: List[int], all_items: bool = False
) -> Dict[str, int]:
    """Khôi phục ảnh/video từ Thùng chờ trở lại thư viện."""
    if all_items:
        photos = db.query(Photo).filter(func.coalesce(Photo.in_bin, 0) == 1).all()
    elif photo_ids:
        photos = (
            db.query(Photo)
            .filter(Photo.id.in_(photo_ids), func.coalesce(Photo.in_bin, 0) == 1)
            .all()
        )
    else:
        photos = []

    for p in photos:
        p.in_bin = False
        db.add(p)
    db.commit()
    return {"count": len(photos)}


def list_bin(
    db: Session, limit: int = 100, offset: int = 0, sync: bool = False
) -> Dict[str, Any]:
    """Liệt kê các mục đang nằm trong Thùng chờ (ẩn ổ đĩa ngắt kết nối)."""
    if offset <= 0:
        _maybe_cleanup_missing_photos(db, force=sync)
    disconnected = get_disconnected_volumes(db)
    excluded_prefixes = _disconnected_volume_prefixes(disconnected)

    base_q = _apply_excluded_prefixes(
        db.query(Photo).filter(func.coalesce(Photo.in_bin, 0) == 1),
        excluded_prefixes,
    )
    agg = base_q.with_entities(
        func.count(Photo.id),
        func.coalesce(func.sum(Photo.file_size), 0),
    ).one()
    total_count = int(agg[0] or 0)
    total_bytes = int(agg[1] or 0)

    rows = (
        base_q.order_by(Photo.file_size.desc(), Photo.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
        if total_count > 0
        else []
    )
    return {
        "total_count": total_count,
        "total_bytes": total_bytes,
        "disconnected_volumes": disconnected,
        "items": [_serialize_photo(p, is_best=False, include_scores=False) for p in rows],
    }


def empty_bin(
    db: Session, photo_ids: Optional[List[int]] = None
) -> Dict[str, Any]:
    """Chuyển các mục trong Thùng chờ vào Thùng rác hệ điều hành và ghi nhận lịch sử dọn dẹp."""
    query = db.query(Photo).filter(func.coalesce(Photo.in_bin, 0) == 1)
    if photo_ids:
        query = query.filter(Photo.id.in_(photo_ids))
    targets = query.all()

    mounted_targets: List[Photo] = []
    disconnected_ids: set[int] = set()
    for p in targets:
        if _get_unmounted_volume_name(p.file_path) is not None:
            disconnected_ids.add(p.id)
        else:
            mounted_targets.append(p)

    existing_paths = [
        p.file_path
        for p in mounted_targets
        if p.file_path and os.path.exists(p.file_path)
    ]
    failed_paths: Dict[str, str] = {}
    if existing_paths:
        try:
            _move_files_to_trash(existing_paths)
        except OSError:
            for path in existing_paths:
                if os.path.exists(path):
                    try:
                        _move_files_to_trash([path])
                    except OSError as item_err:
                        failed_paths[path] = str(item_err)

    deleted_count = 0
    freed_bytes = 0
    affected_phashes: set[str] = set()
    affected_clusters: set[int] = set()
    results: List[Dict[str, Any]] = []

    for p in targets:
        fname = _basename_for_path(p.file_path)
        if p.id in disconnected_ids:
            results.append(
                {
                    "id": p.id,
                    "file_name": fname,
                    "ok": False,
                    "error": "volume_disconnected",
                }
            )
            continue

        if p.file_path and (
            p.file_path in failed_paths or os.path.exists(p.file_path)
        ):
            results.append(
                {
                    "id": p.id,
                    "file_name": fname,
                    "ok": False,
                    "error": failed_paths.get(p.file_path, "trash_move_failed"),
                }
            )
            continue

        freed_bytes += int(p.file_size or 0)
        if p.phash:
            affected_phashes.add(p.phash)
        if p.cluster_id:
            affected_clusters.add(p.cluster_id)
        db.delete(p)
        deleted_count += 1
        results.append(
            {
                "id": p.id,
                "file_name": fname,
                "ok": True,
                "error": None,
            }
        )

    db.flush()
    _rebalance_after_deletion(db, affected_phashes, affected_clusters)
    if deleted_count > 0:
        db.add(CleanupHistory(photo_count=deleted_count, freed_bytes=freed_bytes))
    db.commit()

    failed_count = sum(1 for r in results if not r["ok"])
    return {
        "deleted_count": deleted_count,
        "freed_bytes": freed_bytes,
        "failed_count": failed_count,
        "results": results,
    }


def cleanup_missing_photos(db: Session) -> int:
    """Xóa các bản ghi trong DB mà file thật trên ổ cứng đã bị xóa/di chuyển ngoài Finder
    (bảo toàn dữ liệu cho các ảnh nằm trên ổ đĩa ngoài /Volumes/... đang tạm thời ngắt kết nối)."""
    rows = db.query(Photo.id, Photo.file_path, Photo.phash, Photo.cluster_id).all()
    missing_ids: List[int] = []
    affected_phashes: set[str] = set()
    affected_clusters: set[int] = set()

    for photo_id, file_path, phash, cluster_id in rows:
        if not file_path or not os.path.exists(file_path):
            if file_path and _get_unmounted_volume_name(file_path) is not None:
                continue
            missing_ids.append(photo_id)
            if phash:
                affected_phashes.add(phash)
            if cluster_id:
                affected_clusters.add(cluster_id)

    if missing_ids:
        chunk_size = 500
        for idx in range(0, len(missing_ids), chunk_size):
            batch_ids = missing_ids[idx : idx + chunk_size]
            db.query(Photo).filter(Photo.id.in_(batch_ids)).delete(
                synchronize_session=False
            )
        db.flush()
        _rebalance_after_deletion(db, affected_phashes, affected_clusters)
        db.commit()

    return len(missing_ids)


def _maybe_cleanup_missing_photos(
    db: Session, force: bool = False, min_interval_s: float = 15.0
) -> int:
    """Throttle missing-file sweeps across rapid list/summary requests on file-backed DBs."""
    db_url = _db_url_str(db)
    if (
        force
        or ":memory:" in db_url
        or os.environ.get("UNIPHOTO_DISABLE_CLEANUP_CACHE") == "1"
    ):
        removed = cleanup_missing_photos(db)
        key = (
            db_url,
            os.environ.get("UNIPHOTO_UNMOUNTED_VOLUMES", ""),
            os.environ.get("UNIPHOTO_VOLUMES_ROOT", ""),
        )
        with _CLEANUP_LOCK:
            _CLEANUP_LAST_RUN[key] = time.monotonic()
        return removed

    key = (
        db_url,
        os.environ.get("UNIPHOTO_UNMOUNTED_VOLUMES", ""),
        os.environ.get("UNIPHOTO_VOLUMES_ROOT", ""),
    )
    now = time.monotonic()
    with _CLEANUP_LOCK:
        last_run = _CLEANUP_LAST_RUN.get(key)
        if last_run is not None and (now - last_run) < min_interval_s:
            return 0

    removed = cleanup_missing_photos(db)
    with _CLEANUP_LOCK:
        _CLEANUP_LAST_RUN[key] = time.monotonic()
    return removed


def reset_all_data(db: Session) -> None:
    """Xóa sạch toàn bộ dữ liệu trong bảng clusters và photos."""
    db.query(Photo).update({Photo.cluster_id: None})
    db.query(Cluster).update({Cluster.best_photo_id: None})
    db.commit()

    db.query(Photo).delete()
    db.query(Cluster).delete()
    db.commit()
