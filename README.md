# PSDGames.lat API

API para gestionar catálogo y cotizaciones de códigos digitales de gaming (PSN y Xbox, región USA) para Venezuela — **PSDGames.lat**

## Características

- Catálogo de tarjetas PSN USA ($10, $25, $50, $75, $100) y Xbox USA
- Cálculo dinámico de precios en USDT y VES
- Tasa USDT/VES y recargo configurables en tiempo real
- Cálculo de margen/ganancia neta para el operador
- Sin precios fijos en VES (cálculo dinámico al consultar)

## Requisitos

- Python 3.10+
- pip

## Instalación

```bash
# Clonar/entrar al proyecto
cd gaming-codes-api

# Crear entorno virtual
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Linux/Mac

# Instalar dependencias
pip install -r requirements.txt
```

## Configuración

Crear archivo `.env` en la raíz del proyecto:

```env
# Tasa USDT a VES (ejemplo: 36.50)
USDT_VES_RATE=36.50

# Recargo porcentual para recompra P2P (ejemplo: 0.05 = 5%)
RECARGO_PCT=0.05

# Handling fee Binance Pay (0.99% = 0.0099)
HANDLING_FEE_PCT=0.0099
```

## Ejecutar servidor

```bash
# Desarrollo (con auto-reload)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Producción
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## Despliegue en Railway

1. Conectar repositorio a Railway
2. Railway detecta automáticamente `Procfile` y `requirements.txt`
3. La variable `PORT` se asigna automáticamente ($PORT)
4. Configurar variables de entorno en Railway Dashboard:
   - `USDT_VES_RATE`
   - `RECARGO_PCT`
   - `HANDLING_FEE_PCT`

## Endpoints principales

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/catalogo` | Listar todo el catálogo |
| GET | `/catalogo/{product_id}` | Detalle de un producto |
| GET | `/cotizacion/{product_id}` | Cotización pública (USDT + VES) |
| GET | `/margen` | Resumen de márgenes (operador) |
| GET | `/margen/{product_id}` | Margen de un producto (operador) |
| GET | `/config` | Ver tasa y recargo actuales |
| PUT | `/config` | Actualizar tasa y/o recargo |

## Frontend

- Tienda principal: `/`
- Cotizador: `/cotizador`

## Documentación API

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Estructura del proyecto

```
app/
├── core/           # Configuración y constantes
├── data/           # Catálogo JSON y loader
├── models/         # Modelos Pydantic
├── services/       # Lógica de negocio
└── api/            # Endpoints FastAPI
```