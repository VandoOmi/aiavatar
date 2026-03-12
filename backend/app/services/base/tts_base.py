"""Abstrakte Basis-Klasse für TTS-Provider."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass
class LipSyncFrame:
    """Ein einzelner Lip-Sync Frame mit Zeitstempel."""
    time_ms: float      # Zeitpunkt in Millisekunden
    amplitude: float    # Normalisierte Amplitude (0.0 - 1.0)
    mouth_shape: str    # "closed", "small", "medium", "open"


@dataclass
class AudioResult:
    """Ergebnis einer TTS-Synthese."""
    audio_bytes: bytes
    sample_rate: int = 22050
    format: str = "wav"
    lip_sync_data: list[LipSyncFrame] = field(default_factory=list)
    duration_ms: float = 0.0


@dataclass
class VoiceInfo:
    """Info über eine verfügbare Stimme."""
    id: str
    name: str
    language: str


class BaseTTS(ABC):
    """Interface für alle TTS-Provider.

    Um einen neuen Provider hinzuzufügen:
    1. Erstelle eine neue Klasse die BaseTTS erbt
    2. Implementiere synthesize() und get_voices()
    3. Registriere den Provider in registry.py
    """

    @abstractmethod
    async def synthesize(self, text: str, language: str | None = None) -> AudioResult:
        """Synthetisiert Text zu Audio mit Lip-Sync-Daten."""
        ...

    @abstractmethod
    async def get_voices(self) -> list[VoiceInfo]:
        """Listet verfügbare Stimmen auf."""
        ...

    async def health_check(self) -> bool:
        """Prüft ob der TTS-Provider funktioniert."""
        try:
            voices = await self.get_voices()
            return len(voices) > 0
        except Exception:
            return False
