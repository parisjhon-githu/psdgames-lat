"""
Endpoints de configuración: tasa USDT/VES y recargo.
"""
from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_pricing_service
from app.models.config import ConfigCurrentResponse, ConfigUpdateRequest, ConfigUpdateResponse
from app.services.pricing_service import PricingService

router = APIRouter(prefix="/config", tags=["Configuración"])


@router.get(
    "",
    response_model=ConfigCurrentResponse,
    summary="Obtener configuración actual",
    description="Retorna tasa USDT/VES, recargo P2P y handling fee actuales.",
)
async def get_config(
    pricing: PricingService = Depends(get_pricing_service),
) -> ConfigCurrentResponse:
    """Obtiene tasa y recargo actuales."""
    return ConfigCurrentResponse(
        usdt_ves_rate=pricing.tasa_usdt_ves,
        recargo_pct=pricing.recargo_pct,
        handling_fee_pct=pricing.handling_fee_pct,
    )


@router.put(
    "",
    response_model=ConfigUpdateResponse,
    summary="Actualizar configuración",
    description="Actualiza tasa USDT/VES y/o recargo P2P. Los cambios son inmediatos.",
)
async def update_config(
    request: ConfigUpdateRequest,
    pricing: PricingService = Depends(get_pricing_service),
) -> ConfigUpdateResponse:
    """
    Actualiza tasa y/o recargo.

    Al menos uno de los dos campos debe enviarse.
    Los cambios afectan inmediatamente a nuevas cotizaciones.
    """
    if request.usdt_ves_rate is None and request.recargo_pct is None:
        raise HTTPException(
            status_code=400,
            detail="Debe proporcionar al menos 'usdt_ves_rate' o 'recargo_pct'",
        )

    settings = pricing._settings  # Acceso directo para actualizar

    updated_fields = []
    if request.usdt_ves_rate is not None:
        settings.usdt_ves_rate = float(request.usdt_ves_rate)
        updated_fields.append("tasa USDT/VES")

    if request.recargo_pct is not None:
        settings.recargo_pct = float(request.recargo_pct)
        updated_fields.append("recargo P2P")

    # Forzar recarga de settings en pricing service
    pricing.refresh_settings()

    return ConfigUpdateResponse(
        message=f"Configuración actualizada: {', '.join(updated_fields)}",
        updated=ConfigCurrentResponse(
            usdt_ves_rate=pricing.tasa_usdt_ves,
            recargo_pct=pricing.recargo_pct,
            handling_fee_pct=pricing.handling_fee_pct,
        ),
    )