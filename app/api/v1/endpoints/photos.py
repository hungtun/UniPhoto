from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Path, Query, Request, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.photo import (
    BinActionRequest,
    BinListResponse,
    CategoryListResponse,
    ClusterListResponse,
    DuplicateListResponse,
    EmptyBinResponse,
    OpenMultipleRequest,
)
from app.services import photo_service

router = APIRouter()


@router.get("/summary", summary="Tổng hợp thống kê thư viện, danh mục dọn dẹp và lịch sử")
def get_library_summary(
    sync: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    try:
        return photo_service.get_library_summary(db=db, sync=sync)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi tổng hợp thư viện: {e}",
        )


@router.get(
    "/category/{kind}",
    response_model=CategoryListResponse,
    summary="Lấy danh sách ảnh/video theo danh mục (blurry, screenshots, large, all)",
)
def get_photos_by_category(
    kind: str = Path(..., pattern="^(blurry|screenshots|large|all)$"),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    sort: str = Query(default="size", pattern="^(size|newest|oldest)$"),
    sync: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    try:
        return photo_service.list_category(
            db=db, kind=kind, limit=limit, offset=offset, sort=sort, sync=sync
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi tải danh mục {kind}: {e}",
        )


@router.get("/bin", response_model=BinListResponse, summary="Lấy danh sách mục trong Thùng chờ")
def get_bin_items(
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    sync: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    try:
        return photo_service.list_bin(db=db, limit=limit, offset=offset, sync=sync)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi tải Thùng chờ: {e}",
        )


@router.post("/bin/add", summary="Đưa ảnh/video đã chọn vào Thùng chờ")
def add_items_to_bin(request: BinActionRequest, db: Session = Depends(get_db)):
    try:
        return photo_service.add_to_bin(db=db, photo_ids=request.photo_ids)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi đưa vào Thùng chờ: {e}",
        )


@router.post("/bin/restore", summary="Khôi phục ảnh/video từ Thùng chờ")
def restore_items_from_bin(request: BinActionRequest, db: Session = Depends(get_db)):
    try:
        return photo_service.restore_from_bin(
            db=db, photo_ids=request.photo_ids, all_items=request.all
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi khôi phục từ Thùng chờ: {e}",
        )


@router.post(
    "/bin/empty",
    response_model=EmptyBinResponse,
    summary="Dọn sạch Thùng chờ (chuyển vào Thùng rác hệ điều hành)",
)
def empty_bin_items(
    request: Optional[BinActionRequest] = Body(default=None),
    db: Session = Depends(get_db),
):
    try:
        photo_ids = request.photo_ids if request else None
        return photo_service.empty_bin(db=db, photo_ids=photo_ids)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi dọn sạch Thùng chờ: {e}",
        )


@router.get("/{photo_id}/thumbnail", summary="Tạo và trả ảnh thumbnail (.jpg) trực tiếp từ RAM")
def get_photo_thumbnail(
    photo_id: int,
    request: Request,
    size: int = Query(default=360, ge=100, le=1600),
    db: Session = Depends(get_db),
):
    try:
        etag = photo_service.get_thumbnail_etag(db=db, photo_id=photo_id, max_size=size)
        if_none_match = request.headers.get("if-none-match")
        if if_none_match and (
            if_none_match == etag
            or etag in (part.strip() for part in if_none_match.split(","))
        ):
            return Response(
                status_code=status.HTTP_304_NOT_MODIFIED,
                headers={
                    "ETag": etag,
                    "Cache-Control": "public, max-age=86400",
                },
            )

        image_bytes, etag = photo_service.get_thumbnail_with_etag(
            db=db, photo_id=photo_id, max_size=size
        )
        return Response(
            content=image_bytes,
            media_type="image/jpeg",
            headers={
                "ETag": etag,
                "Cache-Control": "public, max-age=86400",
            },
        )
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi tạo thumbnail: {e}",
        )


def _iter_media_range(
    file_path: str, start: int, length: int, chunk_size: int = 256 * 1024
):
    f = open(file_path, "rb")
    try:
        if start > 0:
            f.seek(start)
        remaining = length
        while remaining > 0:
            chunk = f.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk
    finally:
        f.close()


@router.api_route(
    "/{photo_id}/media",
    methods=["GET", "HEAD"],
    summary="Stream file ảnh/video gốc hỗ trợ HTTP Byte Range (RFC 7233)",
)
def stream_photo_media(
    photo_id: int,
    request: Request,
    db: Session = Depends(get_db),
):
    try:
        file_path, file_size, media_type = photo_service.resolve_media_file(
            db=db, photo_id=photo_id
        )
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))

    base_headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
        "Content-Type": media_type,
    }

    if request.method == "HEAD":
        return Response(
            status_code=status.HTTP_200_OK,
            headers={
                **base_headers,
                "Content-Length": str(file_size),
            },
        )

    range_header = request.headers.get("range")
    if not range_header:
        return StreamingResponse(
            _iter_media_range(file_path, 0, file_size),
            status_code=status.HTTP_200_OK,
            media_type=media_type,
            headers={
                **base_headers,
                "Content-Length": str(file_size),
            },
        )

    byte_range = photo_service.parse_byte_range(range_header, file_size)
    if byte_range is None:
        return Response(
            status_code=status.HTTP_416_RANGE_NOT_SATISFIABLE,
            headers={
                "Content-Range": f"bytes */{file_size}",
                "Accept-Ranges": "bytes",
            },
        )

    start, end = byte_range
    content_length = end - start + 1
    return StreamingResponse(
        _iter_media_range(file_path, start, content_length),
        status_code=status.HTTP_206_PARTIAL_CONTENT,
        media_type=media_type,
        headers={
            **base_headers,
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Content-Length": str(content_length),
        },
    )


@router.get("/clusters", response_model=ClusterListResponse, summary="Lấy danh sách các cụm ảnh tương tự AI kèm ảnh đề xuất giữ")
def get_ai_clusters(
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    sync: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return photo_service.list_ai_clusters(
        db=db, limit=limit, offset=offset, sync=sync
    )


@router.get("/duplicates", response_model=DuplicateListResponse, summary="Lấy danh sách các nhóm ảnh trùng 100% (ưu tiên giữ file dung lượng lớn nhất)")
def get_duplicate_groups(
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    sync: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return photo_service.list_duplicate_groups(
        db=db, limit=limit, offset=offset, sync=sync
    )


@router.post("/rescore", summary="Chấm điểm lại các cụm ảnh tương tự AI và đồng bộ nhóm ảnh trùng theo dung lượng")
def rescore_photos(db: Session = Depends(get_db)):
    try:
        res = photo_service.rescore_all_photos(db=db)
        return {
            "message": f"Đã chấm điểm thẩm mỹ & chất lượng cho {res['scored_count']} ảnh tương tự.",
            **res,
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi chấm điểm ảnh: {e}",
        )


@router.post("/{photo_id}/open", summary="Mở ảnh trong Preview hoặc Finder của macOS")
def open_photo_on_mac(
    photo_id: int,
    mode: str = Query(default="preview", pattern="^(preview|finder)$"),
    db: Session = Depends(get_db),
):
    try:
        path = photo_service.open_single_photo(db=db, photo_id=photo_id, mode=mode)
        return {"message": f"Đã mở {path} ({mode})"}
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/open-multiple", summary="Mở cùng lúc cả nhóm ảnh trong Preview")
def open_multiple_photos_on_mac(
    request: OpenMultipleRequest, db: Session = Depends(get_db)
):
    try:
        count = photo_service.open_multiple_photos(db=db, photo_ids=request.photo_ids)
        return {"message": f"Đã mở {count} ảnh trong Preview"}
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post(
    "/delete-multiple",
    summary="Chuyển hàng loạt ảnh đã chọn vào Thùng rác macOS (Smart Cleanup)",
)
def delete_multiple_photos_by_ids(
    request: OpenMultipleRequest, db: Session = Depends(get_db)
):
    try:
        res = photo_service.remove_multiple_photos(db=db, photo_ids=request.photo_ids)
        return {
            "message": f"Đã chuyển {res['deleted_count']} ảnh vào Thùng rác",
            "deleted_count": res["deleted_count"],
            "freed_bytes": res["freed_bytes"],
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi chuyển hàng loạt ảnh vào Thùng rác: {e}",
        )


@router.delete(
    "/{photo_id}",
    summary="Chuyển ảnh vào Thùng rác macOS và xóa khỏi Database",
)
def delete_photo_by_id(photo_id: int, db: Session = Depends(get_db)):
    try:
        deleted_id = photo_service.remove_photo(db=db, photo_id=photo_id)
        return {"message": "Đã chuyển ảnh vào Thùng rác", "deleted_id": deleted_id}
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi chuyển ảnh vào Thùng rác: {e}",
        )


@router.post("/reset", summary="Xóa sạch toàn bộ Database để quét lại từ đầu")
def reset_database_and_cache(db: Session = Depends(get_db)):
    try:
        photo_service.reset_all_data(db=db)
        return {"message": "Đã làm sạch toàn bộ Database."}
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi làm sạch Database: {e}",
        )
