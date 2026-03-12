"""ServiceRegistry — Zentrales Plugin-System für AI-Services.

Liest die config.yaml und instanziiert den konfigurierten Provider pro Service-Typ.
Router greifen über get_llm(), get_tts(), get_stt() auf die aktiven Services zu.
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.config import AppConfig

from app.services.base import BaseLLM, BaseTTS, BaseSTT

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Provider-Registries: Mapping von config-Name → Klasse
# Neue Provider hier hinzufügen.
# ---------------------------------------------------------------------------

_LLM_PROVIDERS: dict[str, type[BaseLLM]] = {}
_TTS_PROVIDERS: dict[str, type[BaseTTS]] = {}
_STT_PROVIDERS: dict[str, type[BaseSTT]] = {}


def register_llm(name: str, cls: type[BaseLLM]) -> None:
    _LLM_PROVIDERS[name] = cls


def register_tts(name: str, cls: type[BaseTTS]) -> None:
    _TTS_PROVIDERS[name] = cls


def register_stt(name: str, cls: type[BaseSTT]) -> None:
    _STT_PROVIDERS[name] = cls


# ---------------------------------------------------------------------------
# ServiceRegistry Singleton
# ---------------------------------------------------------------------------

class ServiceRegistry:
    """Hält die aktiven Service-Instanzen und stellt sie per DI bereit."""

    def __init__(self) -> None:
        self._llm: BaseLLM | None = None
        self._tts: BaseTTS | None = None
        self._stt: BaseSTT | None = None

    async def initialize(self, config: AppConfig) -> None:
        """Initialisiert alle Services basierend auf der Config."""
        # Registriere eingebaute Provider (lazy import um zirkuläre Imports zu vermeiden)
        self._register_builtin_providers()

        # LLM
        llm_provider = config.llm.provider
        if llm_provider in _LLM_PROVIDERS:
            logger.info("Initializing LLM provider: %s", llm_provider)
            self._llm = _LLM_PROVIDERS[llm_provider](config)
        else:
            logger.warning("Unknown LLM provider: %s (available: %s)", llm_provider, list(_LLM_PROVIDERS.keys()))

        # TTS
        tts_provider = config.tts.provider
        if tts_provider in _TTS_PROVIDERS:
            logger.info("Initializing TTS provider: %s", tts_provider)
            self._tts = _TTS_PROVIDERS[tts_provider](config)
        else:
            logger.warning("Unknown TTS provider: %s (available: %s)", tts_provider, list(_TTS_PROVIDERS.keys()))

        # STT
        stt_provider = config.stt.provider
        if stt_provider in _STT_PROVIDERS:
            logger.info("Initializing STT provider: %s", stt_provider)
            self._stt = _STT_PROVIDERS[stt_provider](config)
        else:
            logger.warning("Unknown STT provider: %s (available: %s)", stt_provider, list(_STT_PROVIDERS.keys()))

    def _register_builtin_providers(self) -> None:
        """Registriert die eingebauten Provider (nur beim ersten Mal)."""
        if _LLM_PROVIDERS:
            return  # Bereits registriert

        from app.services.llm.ollama_llm import OllamaLLM
        from app.services.tts.piper_tts import PiperTTS
        from app.services.stt.whisper_stt import WhisperSTT

        register_llm("ollama", OllamaLLM)
        register_tts("piper", PiperTTS)
        register_stt("faster-whisper", WhisperSTT)

    @property
    def llm(self) -> BaseLLM:
        if self._llm is None:
            raise RuntimeError("LLM service not initialized. Check config.yaml llm.provider.")
        return self._llm

    @property
    def tts(self) -> BaseTTS:
        if self._tts is None:
            raise RuntimeError("TTS service not initialized. Check config.yaml tts.provider.")
        return self._tts

    @property
    def stt(self) -> BaseSTT:
        if self._stt is None:
            raise RuntimeError("STT service not initialized. Check config.yaml stt.provider.")
        return self._stt


# Globale Singleton-Instanz
_registry = ServiceRegistry()


def get_registry() -> ServiceRegistry:
    return _registry
