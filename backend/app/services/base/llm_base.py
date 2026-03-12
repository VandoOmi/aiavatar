"""Abstrakte Basis-Klasse für LLM-Provider."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import AsyncIterator


@dataclass
class ChatMessage:
    """Eine einzelne Chat-Nachricht."""
    role: str          # "system", "user", "assistant"
    content: str


@dataclass
class ChatResult:
    """Ergebnis eines LLM-Chat-Aufrufs."""
    content: str
    model: str = ""
    usage: dict = field(default_factory=dict)


class BaseLLM(ABC):
    """Interface für alle LLM-Provider.

    Um einen neuen Provider hinzuzufügen:
    1. Erstelle eine neue Klasse die BaseLLM erbt
    2. Implementiere chat() und stream_chat()
    3. Registriere den Provider in registry.py
    """

    @abstractmethod
    async def chat(self, messages: list[ChatMessage]) -> ChatResult:
        """Sendet Nachrichten an das LLM und gibt die vollständige Antwort zurück."""
        ...

    @abstractmethod
    async def stream_chat(self, messages: list[ChatMessage]) -> AsyncIterator[str]:
        """Streamt die LLM-Antwort Token für Token."""
        ...

    @abstractmethod
    async def list_models(self) -> list[str]:
        """Listet verfügbare Modelle auf."""
        ...

    async def health_check(self) -> bool:
        """Prüft ob der LLM-Provider erreichbar ist."""
        try:
            models = await self.list_models()
            return len(models) > 0
        except Exception:
            return False
