"""
Constantes de negocio para el catálogo de códigos gaming.
"""
from enum import Enum


class Platform(str, Enum):
    """Plataformas soportadas."""
    PSN = "PSN"
    XBOX = "Xbox"
    NINTENDO = "Nintendo"
    ROBLOX = "Roblox"


class Region(str, Enum):
    """Regiones soportadas."""
    USA = "USA"
    GLOBAL = "Global"


class Currency(str, Enum):
    """Monedas soportadas."""
    USDT = "USDT"
    VES = "VES"


# Configuración por defecto del catálogo
DEFAULT_CATALOG_PATH = "app/data/catalog.json"

# Handling fee Binance Pay (0.99%)
HANDLING_FEE_PCT = 0.0099

# Redondeo para mostrar en mensajes (2 decimales para USDT, 0 para VES)
USDT_DISPLAY_DECIMALS = 2
VES_DISPLAY_DECIMALS = 0
