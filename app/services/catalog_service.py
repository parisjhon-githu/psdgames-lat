"""
Servicio de catálogo: lógica de productos, búsqueda y cálculos básicos.
"""
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from app.data.loader import get_catalog_loader
from app.models.catalog import (
    ProductInCatalog,
    ProductPublic,
    CatalogListResponse,
    MarginSummary,
    MarginListResponse,
)
from app.services.pricing_service import PricingService


class CatalogService:
    """Servicio para operaciones del catálogo."""

    def __init__(self, pricing_service: Optional[PricingService] = None):
        self.loader = get_catalog_loader()
        self.pricing = pricing_service or PricingService()

    def list_products(self, active_only: bool = True) -> CatalogListResponse:
        """Lista todos los productos del catálogo."""
        if active_only:
            products = self.loader.get_active_products()
        else:
            products = list(self.loader.load().values())

        public_products = [self._to_public(p) for p in products]
        return CatalogListResponse(products=public_products, total=len(public_products))

    def get_product(self, product_id: str) -> ProductPublic | None:
        """Obtiene un producto público por ID."""
        product = self.loader.get_product(product_id)
        if product is None or not product.active:
            return None
        return self._to_public(product)

    def get_product_internal(self, product_id: str) -> ProductInCatalog | None:
        """Obtiene producto con datos internos (costos) por ID."""
        product = self.loader.get_product(product_id)
        if product is None or not product.active:
            return None
        return product

    def get_margin(self, product_id: str) -> MarginSummary | None:
        """Calcula margen/ganancia para un producto (vista operador)."""
        product = self.loader.get_product(product_id)
        if product is None or not product.active:
            return None
        return self._calculate_margin(product)

    def list_margins(self, active_only: bool = True) -> MarginListResponse:
        """Lista márgenes de todos los productos."""
        if active_only:
            products = self.loader.get_active_products()
        else:
            products = list(self.loader.load().values())

        margins = [self._calculate_margin(p) for p in products]
        return MarginListResponse(margins=margins, total=len(margins))

    def _to_public(self, product: ProductInCatalog) -> ProductPublic:
        """Convierte producto interno a público (oculta costos)."""
        return ProductPublic(
            id=product.id,
            platform=product.platform,
            region=product.region,
            denomination_usd=product.denomination_usd,
            name=product.name,
            description=product.description,
            precio_venta_usdt=product.precio_venta_usdt,
            active=product.active,
        )

    def _calculate_margin(self, product: ProductInCatalog) -> MarginSummary:
        """Calcula resumen de margen para un producto."""
        # Ganancia neta en USDT
        ganancia_neta_usdt = (
            product.precio_venta_usdt - product.costo_offgamers_usdt
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        # Margen porcentual sobre costo
        if product.costo_offgamers_usdt > 0:
            margen_pct = (
                (ganancia_neta_usdt / product.costo_offgamers_usdt) * Decimal("100")
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        else:
            margen_pct = Decimal("0")

        # Conversión a VES con tasa actual
        pricing = self.pricing.calculate_ves_pricing(
            precio_venta_usdt=product.precio_venta_usdt,
            costo_usdt=product.costo_offgamers_usdt,
        )

        return MarginSummary(
            product_id=product.id,
            product_name=product.name,
            platform=product.platform,
            region=product.region,
            denomination_usd=product.denomination_usd,
            costo_offgamers_usdt=product.costo_offgamers_usdt,
            precio_venta_usdt=product.precio_venta_usdt,
            ganancia_neta_usdt=ganancia_neta_usdt,
            margen_pct=margen_pct,
            tasa_usdt_ves=pricing.tasa_usdt_ves,
            recargo_pct=pricing.recargo_pct,
            precio_venta_ves_exacto=pricing.precio_venta_ves_exacto,
            precio_venta_ves_redondeado=pricing.precio_venta_ves_redondeado,
            ganancia_neta_ves_exacto=pricing.ganancia_neta_ves_exacto,
            ganancia_neta_ves_redondeado=pricing.ganancia_neta_ves_redondeado,
        )