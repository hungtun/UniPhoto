"""Zero-dependency constants shared across lightweight API serialization and ML scoring."""

import re

VIDEO_EXTENSIONS = {".mov", ".mp4", ".m4v", ".avi", ".mkv"}
LARGE_IMAGE_MIN_BYTES = 15 * 1024 * 1024
BLUR_SCORE_THRESHOLD = 55.0

SCREENSHOT_NAME_RE = re.compile(
    r"(?:screenshot|screen shot|ảnh màn hình|chụp màn hình|anh man hinh|"
    r"bildschirmfoto|capture d.écran|captura de pantalla|"
    r"スクリーンショット|截屏|屏幕截图)",
    re.IGNORECASE,
)

CANONICAL_AESTHETIC_TAGS = {
    "eyes_closed",
    "face_blurry",
    "tilted_horizon",
    "edge_subject",
    "eyes_open_sharp",
    "level_horizon",
    "rule_of_thirds",
}

TAG_PRIORITY_ORDER = [
    # Warnings first (highest impact first)
    "eyes_closed",
    "face_blurry",
    "tilted_horizon",
    "edge_subject",
    # Positive highlights
    "eyes_open_sharp",
    "level_horizon",
    "rule_of_thirds",
]
