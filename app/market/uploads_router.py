import os
import uuid
from pathlib import Path
from fastapi import APIRouter, File, HTTPException, UploadFile

router = APIRouter(prefix="/api/market", tags=["market-uploads"])

BASE_MARKET_DIR = Path(__file__).resolve().parent
DEFAULT_UPLOAD_DIR = BASE_MARKET_DIR / "static" / "uploads" / "market"
UPLOAD_DIR = Path(os.getenv("MARKET_UPLOAD_DIR", str(DEFAULT_UPLOAD_DIR)))

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
MAX_FILE_BYTES = 5 * 1024 * 1024


@router.post("/uploads")
async def upload_listing_image(file: UploadFile = File(...)):
    ext = ALLOWED_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(status_code=400, detail="Formato no permitido. Usa JPG, PNG, WEBP o GIF.")

    data = await file.read()
    if not data or len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="La imagen debe pesar máximo 5 MB.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = UPLOAD_DIR / filename
    dest.write_bytes(data)

    return {"url": f"/static/uploads/market/{filename}"}
