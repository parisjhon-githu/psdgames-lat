"""
Modelos Pydantic para configuración (tasa y recargo).
"""
from decimal import Decimal
from pydantic import BaseModel, Field, field_validator


class ConfigCurrentResponse(BaseModel):
    """Respuesta GET /config - Tasa y recargo actuales."""
    usdt_ves_rate: Decimal = Field(description="Tasa actual USDT → VES")
    recargo_pct: Decimal = Field(description="Recargo porcentual para recompra P2P (ej: 0.05 = 5%)")
    handling_fee_pct: Decimal = Field(description="Handling fee Binance Pay (0.99%)")


class ConfigUpdateRequest(BaseModel):
    """Request PUT /config - Actualizar tasa y/o recargo."""
    usdt_ves_rate: Decimal | None = Field(
        default=None, gt=0, description="Nueva tasa USDT → VES"
    )
    recargo_pct: Decimal | None = Field(
        default=None, ge=0, le=1, description="Nuevo recargo porcentual (0-1)"
    )

    @field_validator("usdt_ves_rate", "recargo_pct", mode="before")
    @classmethod
    def _validate_decimal(cls, v: str | float | Decimal | None) -> Decimal | None:
        if v is None:
            return None
        if isinstance(v, Decimal):
            return v
        return Decimal(str(v))


class ConfigUpdateResponse(BaseModel):
    """Respuesta PUT /config - Confirmación de actualización."""
    message: str
    updated: ConfigCurrentResponse