"""
Endpoints de margen/ganancia para operador (internos).
Separados de la cotización pública.
"""
from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_catalog_service
from app.models.catalog import MarginListResponse, MarginSummary
from app.services.catalog_service import CatalogService

router = APIRouter(prefix="/margen", tags=["Margen (Operador)"])


@router.get(
    "",
    response_model=MarginListResponse,
    summary="Listar márgenes de todos los productos",
    description="Resumen de costo, venta, ganancia neta y margen % para el operador.",
)
async def list_margins(
    active_only: bool = True,
    service: CatalogService = Depends(get_catalog_service),
) -> MarginListResponse:
    """Lista márgenes de todos los productos."""
    return service.list_margins(active_only=active_only)


@router.get(
    "/{product_id}",
    response_model=MarginSummary,
    summary="Margen de un producto específico",
    description="Detalle de margen para un producto (costo, venta USDT, ganancia, VES).",
)
async def get_margin(
    product_id: str,
    service: CatalogService = Depends(get_catalog_service),
) -> MarginSummary:
    """Obtiene margen de un producto por ID."""
    margin = service.get_margin(product_id)
    if margin is None:
        raise HTTPException(status_code=404, detail=f"Producto '{product_id}' no encontrado")
    return margin