"""
Modelos Pydantic para catálogo, cotizaciones y márgenes.
"""
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.core.constants import Platform, Region


class ProductBase(BaseModel):
    """Campos base de un producto."""
    platform: Platform
    region: Region
    denomination_usd: int = Field(gt=0, description="Denominación en USD (valor nominal)")
    name: str
    description: str | None = None


class ProductInCatalog(ProductBase):
    """Producto tal como se guarda en el catálogo (JSON)."""
    id: str
    costo_offgamers_usdt: Decimal = Field(
        ge=0, description="Costo en USDT incluyendo handling fee Binance Pay (0.99%)"
    )
    precio_venta_usdt: Decimal = Field(
        ge=0, description="Precio de venta al cliente en USDT"
    )
    active: bool = True

    @field_validator("costo_offgamers_usdt", "precio_venta_usdt", mode="before")
    @classmethod
    def _validate_decimal(cls, v: str | float | Decimal) -> Decimal:
        if isinstance(v, Decimal):
            return v
        return Decimal(str(v))


class ProductPublic(BaseModel):
    """Producto para respuesta pública (sin costos internos)."""
    id: str
    platform: Platform
    region: Region
    denomination_usd: int
    name: str
    description: str | None = None
    precio_venta_usdt: Decimal
    active: bool = True


class QuoteRequest(BaseModel):
    """Request para cotización (futuro: cantidad, etc)."""
    product_id: str
    quantity: int = Field(default=1, ge=1, le=100)


class QuoteResponse(BaseModel):
    """Cotización pública para cliente (USDT + VES)."""
    product_id: str
    product_name: str
    platform: Platform
    region: Region
    denomination_usd: int

    # Precios en USDT
    precio_venta_usdt: Decimal
    cantidad: int
    subtotal_usdt: Decimal

    # Conversión a VES (dinámica)
    tasa_usdt_ves: Decimal
    recargo_pct: Decimal
    precio_venta_ves_exacto: Decimal
    precio_venta_ves_redondeado: int  # Para mostrar en mensajes (sin decimales)
    subtotal_ves_exacto: Decimal
    subtotal_ves_redondeado: int

    # Metadata
    timestamp: str


class MarginSummary(BaseModel):
    """Resumen de margen para el operador (interno)."""
    product_id: str
    product_name: str
    platform: Platform
    region: Region
    denomination_usd: int

    # Costos y venta en USDT
    costo_offgamers_usdt: Decimal
    precio_venta_usdt: Decimal
    ganancia_neta_usdt: Decimal
    margen_pct: Decimal  # (ganancia / costo) * 100

    # Conversión a VES (referencia con tasa actual)
    tasa_usdt_ves: Decimal
    recargo_pct: Decimal
    precio_venta_ves_exacto: Decimal
    precio_venta_ves_redondeado: int
    ganancia_neta_ves_exacto: Decimal
    ganancia_neta_ves_redondeado: int


class CatalogListResponse(BaseModel):
    """Respuesta paginada de listado de catálogo."""
    products: list[ProductPublic]
    total: int


class MarginListResponse(BaseModel):
    """Respuesta de listado de márgenes."""
    margins: list[MarginSummary]
    total: int