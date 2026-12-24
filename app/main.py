"""
Punto de entrada principal - FastAPI App.
"""
from contextlib import asynccontextmanager
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import catalog, config, margin, quotes
from app.core.config import get_settings
from app.market import router as market_router
from app.market import uploads_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gestión de ciclo de vida de la aplicación."""
    settings = get_settings()
    print(f"🚀 {settings.api_title} v{settings.api_version} iniciando...")
    print(f"📊 Tasa USDT/VES: {settings.usdt_ves_rate}")
    print(f"💰 Recargo P2P: {settings.recargo_pct * 100}%")
    print(f"💳 Handling fee Binance Pay: {settings.handling_fee_pct * 100}%")
    yield
    print("👋 Apagando servidor...")


def create_app() -> FastAPI:
    """Factory para crear la aplicación FastAPI."""
    settings = get_settings()

    app = FastAPI(
        title=settings.api_title,
        version=settings.api_version,
        description=settings.api_description,
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Registrar routers
    app.include_router(catalog.router)
    app.include_router(quotes.router)
    app.include_router(margin.router)
    app.include_router(config.router)
    app.include_router(market_router)
    app.include_router(uploads_router.router)

    @app.get("/health", tags=["Health"])
    async def health_check():
        """Health check endpoint."""
        return {"status": "ok", "service": settings.api_title}

    base_dir = Path(__file__).resolve().parent
    static_dir = base_dir / "static"
    market_static_dir = base_dir / "market" / "static"
    upload_dir = Path(os.getenv("MARKET_UPLOAD_DIR", str(market_static_dir / "uploads" / "market")))
    upload_dir.mkdir(parents=True, exist_ok=True)

    if market_static_dir.exists():
        app.mount("/market/static", StaticFiles(directory=market_static_dir), name="market_static")

    # Sirve las imágenes subidas bajo /static/uploads/market/... (coincide con uploads_router.py)
    app.mount("/static/uploads/market", StaticFiles(directory=upload_dir), name="market_uploads")

    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=static_dir), name="static")

        @app.get("/", include_in_schema=False)
        def home():
            return FileResponse(static_dir / "index.html")

        @app.get("/cotizador", include_in_schema=False)
        def cotizador():
            return FileResponse(static_dir / "cotizador.html")

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=True,
    )
