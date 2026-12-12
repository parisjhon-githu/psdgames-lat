"""
Dependencias FastAPI para inyección de servicios.
"""
from functools import lru_cache

from fastapi import Depends

from app.services.catalog_service import CatalogService
from app.services.pricing_service import PricingService


@lru_cache
def get_pricing_service() -> PricingService:
    """Provee instancia singleton de PricingService."""
    return PricingService()


@lru_cache
def get_catalog_service(
    pricing: PricingService = Depends(get_pricing_service),
) -> CatalogService:
    """Provee instancia singleton de CatalogService con pricing inyectado."""
    return CatalogService(pricing_service=pricing)