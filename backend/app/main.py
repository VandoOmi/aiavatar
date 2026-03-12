"""FastAPI Hauptanwendung — Entry Point für den AI Avatar Backend-Server."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import load_config
from app.services.registry import get_registry

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / Shutdown Lifecycle."""
    # --- Startup ---
    config = load_config()
    logger.info("Starting AI Avatar Backend on %s:%s", config.server.host, config.server.port)

    registry = get_registry()
    await registry.initialize(config)
    logger.info("All services initialized successfully.")

    yield

    # --- Shutdown ---
    logger.info("Shutting down AI Avatar Backend.")


def create_app() -> FastAPI:
    """Erstellt und konfiguriert die FastAPI-App."""
    config = load_config()

    app = FastAPI(
        title="AI Avatar Backend",
        description="Lokaler AI Avatar mit LLM, TTS und STT",
        version="0.1.0",
        lifespan=lifespan,
    )

    # CORS für Tauri/Browser-Frontend
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.server.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Router einbinden
    from app.routers import chat, tts, stt
    app.include_router(chat.router, prefix="/api")
    app.include_router(tts.router, prefix="/api")
    app.include_router(stt.router, prefix="/api")

    @app.get("/health")
    async def health_check():
        """Health-Check Endpoint."""
        registry = get_registry()
        status = {
            "status": "ok",
            "services": {
                "llm": await registry.llm.health_check() if registry._llm else False,
                "tts": await registry.tts.health_check() if registry._tts else False,
                "stt": await registry.stt.health_check() if registry._stt else False,
            },
        }
        return status

    @app.get("/api/config")
    async def get_config_info():
        """Gibt die aktive Konfiguration zurück (ohne sensible Daten)."""
        return {
            "llm": {"provider": config.llm.provider, "model": config.llm.ollama.model},
            "tts": {"provider": config.tts.provider, "language": config.tts.piper.default_language},
            "stt": {"provider": config.stt.provider, "model": config.stt.faster_whisper.model_size},
            "avatar": config.avatar.model_dump(),
        }

    return app


app = create_app()
