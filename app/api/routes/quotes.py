"""
Endpoints de cotización pública para clientes.
"""
from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.dependencies import get_catalog_service, get_pricing_service
from app.models.catalog import QuoteResponse
from app.services.pricing_service import PricingService
from app.services.catalog_service import CatalogService


router = APIRouter(prefix="/cotizacion", tags=["Cotización"])


@router.get(
    "/{product_id}",
    response_model=QuoteResponse,
    summary="Cotización de un producto",
    description="Calcula precio en USDT y VES para un producto (vista cliente).",
)
async def get_quote(
    product_id: str,
    quantity: int = Query(1, ge=1, le=100, description="Cantidad de unidades"),
    catalog: CatalogService = Depends(get_catalog_service),
    pricing: PricingService = Depends(get_pricing_service),
) -> QuoteResponse:
    """
    Genera cotización pública para un producto.

    Incluye:
    - Precio en USDT (unitario y subtotal)
    - Conversión dinámica a VES (exacta y redondeada para mostrar)
    - Tasa y recargo aplicados
    """
    product = catalog.get_product_internal(product_id)
    if product is None:
        raise HTTPException(status_code=404, detail=f"Producto '{product_id}' no encontrado")

    # Calcular pricing en VES
    pricing_result = pricing.calculate_quote(
        precio_venta_usdt=product.precio_venta_usdt,
        costo_usdt=product.costo_offgamers_usdt,
        cantidad=quantity,
    )

    from datetime import datetime, timezone

    return QuoteResponse(
        product_id=product.id,
        product_name=product.name,
        platform=product.platform,
        region=product.region,
        denomination_usd=product.denomination_usd,
        precio_venta_usdt=product.precio_venta_usdt,
        cantidad=quantity,
        subtotal_usdt=pricing_result.subtotal_usdt,
        tasa_usdt_ves=pricing_result.tasa_usdt_ves,
        recargo_pct=pricing_result.recargo_pct,
        precio_venta_ves_exacto=pricing_result.precio_venta_ves_exacto,
        precio_venta_ves_redondeado=pricing_result.precio_venta_ves_redondeado,
        subtotal_ves_exacto=pricing_result.subtotal_ves_exacto,
        subtotal_ves_redondeado=pricing_result.subtotal_ves_redondeado,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )