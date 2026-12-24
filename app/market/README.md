# app/market/ (MVP PSDGames.lat Marketplace & Middleman)

## Cómo conectarlo en `app/main.py`
```python
from fastapi.staticfiles import StaticFiles
from market import router as market_router

app.include_router(market_router)
app.mount("/market/static", StaticFiles(directory="market/static"), name="market_static")
```

## Variables recomendadas en Railway
- `MARKET_AUTH_SECRET`: clave secreta larga para firmar tokens.
- `DATABASE_URL`: cuando conectes PostgreSQL para persistir `schema.sql` (el MVP incluye `MarketStore` en memoria para arrancar rápido).
