"""
Endpoints de catálogo público.
"""
from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.dependencies import get_catalog_service
from app.models.catalog import CatalogListResponse, ProductPublic
from app.services.catalog_service import CatalogService

router = APIRouter(prefix="/catalogo", tags=["Catálogo"])


@router.get(
    "",
    response_model=CatalogListResponse,
    summary="Listar catálogo completo",
    description="Retorna todos los productos activos del catálogo (sin costos internos).",
)
async def list_catalog(
    active_only: bool = Query(True, description="Solo productos activos"),
    service: CatalogService = Depends(get_catalog_service),
) -> CatalogListResponse:
    """Lista productos del catálogo."""
    return service.list_products(active_only=active_only)


@router.get(
    "/{product_id}",
    response_model=ProductPublic,
    summary="Obtener producto por ID",
    description="Retorna detalle de un producto específico (vista pública).",
)
async def get_product(
    product_id: str,
    service: CatalogService = Depends(get_catalog_service),
) -> ProductPublic:
    """Obtiene un producto por su ID."""
    product = service.get_product(product_id)
    if product is None:
        raise HTTPException(status_code=404, detail=f"Producto '{product_id}' no encontrado")
    return product