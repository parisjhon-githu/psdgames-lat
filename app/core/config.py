"""
Configuración central de la aplicación.
Carga variables de entorno y expone settings tipados.
"""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings de la aplicación cargados desde .env"""

    model_config = SettingsConfigDict(
        env_file=Path(__file__).parent.parent.parent / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Tasa de cambio USDT a VES (ej: 36.50)
    usdt_ves_rate: float = 36.50

    # Recargo porcentual para recompra P2P (ej: 0.05 = 5%)
    recargo_pct: float = 0.05

    # Handling fee Binance Pay (0.99% = 0.0099)
    handling_fee_pct: float = 0.0099

    # Configuración de la API
    api_title: str = "PSDGames.lat API"
    api_version: str = "1.0.0"
    api_description: str = "Catálogo y cotizaciones de códigos digitales gaming (PSN/Xbox USA) para Venezuela — PSDGames.lat"

    # Host/Port para uvicorn
    host: str = "0.0.0.0"
    port: int = 8000


@lru_cache
def get_settings() -> Settings:
    """Retorna settings cacheados (singleton)."""
    return Settings()