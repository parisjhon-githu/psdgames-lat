"""
Servicio de pricing: cálculos de conversión USDT → VES, redondeos y ganancias.
No guarda precios fijos en VES; todo se calcula dinámicamente al consultar.
"""
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

from app.core.config import get_settings


@dataclass
class VESPricingResult:
    """Resultado del cálculo de pricing en VES."""
    tasa_usdt_ves: Decimal
    recargo_pct: Decimal
    handling_fee_pct: Decimal

    # Precio de venta
    precio_venta_usdt: Decimal
    precio_venta_ves_exacto: Decimal
    precio_venta_ves_redondeado: int

    # Subtotal (para cantidad > 1)
    cantidad: int
    subtotal_usdt: Decimal
    subtotal_ves_exacto: Decimal
    subtotal_ves_redondeado: int

    # Ganancia neta (costo ya incluye handling fee)
    costo_usdt: Decimal
    ganancia_neta_usdt: Decimal
    ganancia_neta_ves_exacto: Decimal
    ganancia_neta_ves_redondeado: int


class PricingService:
    """
    Servicio para cálculos de precios y conversiones.
    Usa tasa y recargo desde configuración (settings).
    """

    def __init__(self):
        self._settings = get_settings()

    @property
    def tasa_usdt_ves(self) -> Decimal:
        return Decimal(str(self._settings.usdt_ves_rate))

    @property
    def recargo_pct(self) -> Decimal:
        return Decimal(str(self._settings.recargo_pct))

    @property
    def handling_fee_pct(self) -> Decimal:
        return Decimal(str(self._settings.handling_fee_pct))

    def calculate_ves_pricing(
        self,
        precio_venta_usdt: Decimal,
        costo_usdt: Decimal,
        cantidad: int = 1,
    ) -> VESPricingResult:
        """
        Calcula pricing completo en VES para un producto.

        Fórmula:
        - precio_venta_ves_exacto = precio_venta_usdt * tasa_usdt_ves * (1 + recargo_pct)
        - precio_venta_ves_redondeado = round(precio_venta_ves_exacto)  # entero para mostrar
        - ganancia_neta_usdt = precio_venta_usdt - costo_usdt
        - ganancia_neta_ves_exacto = ganancia_neta_usdt * tasa_usdt_ves * (1 + recargo_pct)
        - ganancia_neta_ves_redondeado = round(ganancia_neta_ves_exacto)
        """
        # Validaciones
        if precio_venta_usdt < 0 or costo_usdt < 0:
            raise ValueError("Precios y costos deben ser >= 0")
        if cantidad < 1:
            raise ValueError("Cantidad debe ser >= 1")

        tasa = self.tasa_usdt_ves
        recargo = self.recargo_pct
        factor_recargo = Decimal("1") + recargo

        # Precio de venta en VES (exacto)
        precio_venta_ves_exacto = (
            precio_venta_usdt * tasa * factor_recargo
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        # Precio de venta en VES (redondeado para mostrar en mensajes)
        precio_venta_ves_redondeado = int(
            precio_venta_ves_exacto.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        )

        # Subtotales
        subtotal_usdt = (precio_venta_usdt * cantidad).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        subtotal_ves_exacto = (precio_venta_ves_exacto * cantidad).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        subtotal_ves_redondeado = int(
            subtotal_ves_exacto.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        )

        # Ganancia neta en USDT
        ganancia_neta_usdt = (precio_venta_usdt - costo_usdt).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

        # Ganancia neta en VES (exacta)
        ganancia_neta_ves_exacto = (
            ganancia_neta_usdt * tasa * factor_recargo
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        # Ganancia neta en VES (redondeada)
        ganancia_neta_ves_redondeado = int(
            ganancia_neta_ves_exacto.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        )

        return VESPricingResult(
            tasa_usdt_ves=tasa,
            recargo_pct=recargo,
            handling_fee_pct=self.handling_fee_pct,
            precio_venta_usdt=precio_venta_usdt,
            precio_venta_ves_exacto=precio_venta_ves_exacto,
            precio_venta_ves_redondeado=precio_venta_ves_redondeado,
            cantidad=cantidad,
            subtotal_usdt=subtotal_usdt,
            subtotal_ves_exacto=subtotal_ves_exacto,
            subtotal_ves_redondeado=subtotal_ves_redondeado,
            costo_usdt=costo_usdt,
            ganancia_neta_usdt=ganancia_neta_usdt,
            ganancia_neta_ves_exacto=ganancia_neta_ves_exacto,
            ganancia_neta_ves_redondeado=ganancia_neta_ves_redondeado,
        )

    def calculate_quote(
        self,
        precio_venta_usdt: Decimal,
        costo_usdt: Decimal,
        cantidad: int = 1,
    ) -> VESPricingResult:
        """Alias semántico para cotización al cliente."""
        return self.calculate_ves_pricing(precio_venta_usdt, costo_usdt, cantidad)

    def refresh_settings(self) -> None:
        """Fuerza recarga de settings (útil si cambian en runtime)."""
        # get_settings() usa lru_cache, así que creamos nueva instancia
        get_settings.cache_clear()
        self._settings = get_settings()