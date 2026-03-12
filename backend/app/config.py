"""Zentrale Konfiguration — lädt config.yaml und stellt typisierte Config-Objekte bereit."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, Field


_CONFIG_PATH = Path(__file__).resolve().parent.parent / "config.yaml"


# ---------------------------------------------------------------------------
# Pydantic Config Models
# ---------------------------------------------------------------------------

class ServerConfig(BaseModel):
    host: str = "127.0.0.1"
    port: int = 8765
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:1420"])


class OllamaConfig(BaseModel):
    base_url: str = "http://localhost:11434"
    model: str = "mistral"
    system_prompt: str = "Du bist ein freundlicher AI-Avatar-Assistent."
    temperature: float = 0.7
    max_tokens: int = 512


class LLMConfig(BaseModel):
    provider: str = "ollama"
    ollama: OllamaConfig = Field(default_factory=OllamaConfig)


class PiperVoices(BaseModel):
    de: str = "de_DE-thorsten-medium"
    en: str = "en_US-lessac-medium"


class PiperConfig(BaseModel):
    voices: PiperVoices = Field(default_factory=PiperVoices)
    default_language: str = "de"
    speed: float = 1.0
    data_dir: str = "./tts_models"


class TTSConfig(BaseModel):
    provider: str = "piper"
    piper: PiperConfig = Field(default_factory=PiperConfig)


class FasterWhisperConfig(BaseModel):
    model_size: str = "small"
    device: str = "cuda"
    compute_type: str = "float16"
    language: str | None = None


class STTConfig(BaseModel):
    provider: str = "faster-whisper"
    faster_whisper: FasterWhisperConfig = Field(default_factory=FasterWhisperConfig)


class AvatarConfig(BaseModel):
    idle_blink_min_interval: float = 3.0
    idle_blink_max_interval: float = 7.0
    idle_sway_speed: float = 0.5
    idle_sway_amount: float = 3.0
    lip_sync_smoothing: float = 0.3


class AppConfig(BaseModel):
    server: ServerConfig = Field(default_factory=ServerConfig)
    llm: LLMConfig = Field(default_factory=LLMConfig)
    tts: TTSConfig = Field(default_factory=TTSConfig)
    stt: STTConfig = Field(default_factory=STTConfig)
    avatar: AvatarConfig = Field(default_factory=AvatarConfig)


# ---------------------------------------------------------------------------
# Singleton loader
# ---------------------------------------------------------------------------

_config: AppConfig | None = None


def load_config(path: Path | None = None) -> AppConfig:
    """Lädt die Konfiguration aus config.yaml (einmalig, dann gecacht)."""
    global _config
    if _config is not None:
        return _config

    config_path = path or _CONFIG_PATH
    data: dict[str, Any] = {}
    if config_path.exists():
        with open(config_path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f) or {}

    _config = AppConfig.model_validate(data)
    return _config


def get_config() -> AppConfig:
    """Gibt die geladene Config zurück (lädt automatisch falls nötig)."""
    if _config is None:
        return load_config()
    return _config
