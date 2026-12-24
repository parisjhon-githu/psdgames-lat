import mimetypes
import os
import uuid
from pathlib import Path

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response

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


def _bucket_config() -> dict[str, str]:
    endpoint = (
        os.getenv("ENDPOINT")
        or os.getenv("BUCKET_ENDPOINT")
        or os.getenv("AWS_ENDPOINT_URL")
        or ""
    ).strip()
    region = (
        os.getenv("REGION")
        or os.getenv("BUCKET_REGION")
        or os.getenv("AWS_DEFAULT_REGION")
        or "auto"
    ).strip()
    bucket = (
        os.getenv("BUCKET")
        or os.getenv("RAILWAY_BUCKET_NAME")
        or os.getenv("BUCKET_NAME")
        or os.getenv("AWS_BUCKET_NAME")
        or ""
    ).strip()
    access_key = (
        os.getenv("ACCESS_KEY_ID")
        or os.getenv("ACCESS_KEY")
        or os.getenv("AWS_ACCESS_KEY_ID")
        or ""
    ).strip()
    secret_key = (
        os.getenv("SECRET_ACCESS_KEY")
        or os.getenv("SECRET_KEY")
        or os.getenv("AWS_SECRET_ACCESS_KEY")
        or ""
    ).strip()
    public_base = (os.getenv("MARKET_BUCKET_PUBLIC_BASE_URL") or "").strip().rstrip("/")

    return {
        "endpoint": endpoint,
        "region": region,
        "bucket": bucket,
        "access_key": access_key,
        "secret_key": secret_key,
        "public_base": public_base,
    }


def _s3_client(cfg: dict[str, str]):
    if not (cfg["endpoint"] and cfg["bucket"] and cfg["access_key"] and cfg["secret_key"]):
        return None
    return boto3.client(
        "s3",
        endpoint_url=cfg["endpoint"],
        region_name=cfg["region"] or "auto",
        aws_access_key_id=cfg["access_key"],
        aws_secret_access_key=cfg["secret_key"],
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


@router.post("/uploads")
async def upload_listing_image(file: UploadFile = File(...)):
    content_type = (file.content_type or "").lower().strip()
    ext = ALLOWED_TYPES.get(content_type)
    if not ext:
        raise HTTPException(status_code=400, detail="Formato no permitido. Usa JPG, PNG, WEBP o GIF.")

    data = await file.read()
    if not data or len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="La imagen debe pesar máximo 5 MB.")

    key = f"market/{uuid.uuid4().hex}{ext}"
    cfg = _bucket_config()
    s3 = _s3_client(cfg)

    if s3 is not None:
        try:
            s3.put_object(
                Bucket=cfg["bucket"],
                Key=key,
                Body=data,
                ContentType=content_type,
            )
        except (ClientError, BotoCoreError) as exc:
            raise HTTPException(status_code=502, detail=f"Error subiendo al bucket: {exc}") from exc

        if cfg["public_base"]:
            return {"url": f"{cfg['public_base']}/{key}"}
        return {"url": f"/api/market/media/{key}"}

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / filename).write_bytes(data)
    return {"url": f"/static/uploads/market/{filename}"}


@router.get("/media/{object_key:path}")
def get_bucket_media(object_key: str):
    clean_key = object_key.lstrip("/")
    if not clean_key.startswith("market/") or ".." in clean_key:
        raise HTTPException(status_code=400, detail="Ruta de imagen inválida.")

    cfg = _bucket_config()
    s3 = _s3_client(cfg)
    if s3 is None:
        raise HTTPException(status_code=404, detail="Bucket no configurado.")

    try:
        obj = s3.get_object(Bucket=cfg["bucket"], Key=clean_key)
        body = obj["Body"].read()
    except (ClientError, BotoCoreError) as exc:
        raise HTTPException(status_code=404, detail="Imagen no encontrada.") from exc

    content_type = obj.get("ContentType") or mimetypes.guess_type(clean_key)[0] or "application/octet-stream"
    return Response(
        content=body,
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=86400"},
    )
