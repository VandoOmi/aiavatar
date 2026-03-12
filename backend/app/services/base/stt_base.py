"""Abstrakte Basis-Klasse für STT-Provider."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass
class TranscriptionSegment:
    """Ein transkribiertes Segment mit Zeitstempeln."""
    text: str
    start_ms: float
    end_ms: float
    confidence: float = 0.0


@dataclass
class TranscriptionResult:
    """Ergebnis einer STT-Transkription."""
    text: str
    language: str = ""
    confidence: float = 0.0
    segments: list[TranscriptionSegment] = field(default_factory=list)


class BaseSTT(ABC):
    """Interface für alle STT-Provider.

    Um einen neuen Provider hinzuzufügen:
    1. Erstelle eine neue Klasse die BaseSTT erbt
    2. Implementiere transcribe()
    3. Registriere den Provider in registry.py
    """

    @abstractmethod
    async def transcribe(self, audio_bytes: bytes, language: str | None = None) -> TranscriptionResult:
        """Transkribiert Audio-Daten zu Text."""
        ...

    async def health_check(self) -> bool:
        """Prüft ob der STT-Provider funktioniert."""
        return True
