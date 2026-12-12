"""
Carga y validación del catálogo desde JSON.
"""
import json
from pathlib import Path
from typing import Any

from app.core.config import get_settings
from app.models.catalog import ProductInCatalog


class CatalogLoader:
    """Carga y valida el catálogo de productos desde archivo JSON."""

    def __init__(self, catalog_path: str | None = None):
        self.catalog_path = catalog_path or getattr(
            get_settings(), "catalog_path", "app/data/catalog.json"
        )
        self._cache: dict[str, ProductInCatalog] | None = None

    def load(self) -> dict[str, ProductInCatalog]:
        """
        Carga el catálogo desde JSON y valida con Pydantic.
        Retorna dict {product_id: ProductInCatalog}.
        """
        if self._cache is not None:
            return self._cache

        path = Path(self.catalog_path)
        if not path.is_absolute():
            # Resolver relativo a la raíz del proyecto
            path = Path(__file__).parent.parent.parent / self.catalog_path

        if not path.exists():
            raise FileNotFoundError(f"Catálogo no encontrado: {path}")

        with open(path, "r", encoding="utf-8") as f:
            data: dict[str, Any] = json.load(f)

        products = {}
        raw_items = data.get("products") or data.get("items") or []
        for item in raw_items:
            try:
                item_data = dict(item)
                if "precio_venta_usdt" not in item_data and "price_usdt" in item_data:
                    item_data["precio_venta_usdt"] = item_data["price_usdt"]
                product = ProductInCatalog.model_validate(item_data)
                products[product.id] = product
            except Exception as exc:
                print(f"[CatalogLoader] Error en ítem {item.get('id')}: {exc}")

        self._cache = products
        return products

    def reload(self) -> dict[str, ProductInCatalog]:
        """Fuerza recarga del catálogo (limpia cache)."""
        self._cache = None
        return self.load()

    def get_product(self, product_id: str) -> ProductInCatalog | None:
        """Obtiene un producto por ID (carga catálogo si no está cacheado)."""
        catalog = self.load()
        return catalog.get(product_id)

    def get_active_products(self) -> list[ProductInCatalog]:
        """Retorna solo productos activos."""
        catalog = self.load()
        return [p for p in catalog.values() if p.active]


# Instancia global singleton
_catalog_loader: CatalogLoader | None = None


def get_catalog_loader() -> CatalogLoader:
    """Retorna instancia singleton del loader."""
    global _catalog_loader
    if _catalog_loader is None:
        _catalog_loader = CatalogLoader()
    return _catalog_loader
