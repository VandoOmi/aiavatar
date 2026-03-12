"""Ollama LLM Provider — Kommuniziert mit einem lokalen Ollama-Server."""

from __future__ import annotations

import logging
from typing import AsyncIterator

import ollama as ollama_client

from app.config import AppConfig
from app.services.base.llm_base import BaseLLM, ChatMessage, ChatResult

logger = logging.getLogger(__name__)


class OllamaLLM(BaseLLM):
    """LLM-Provider der über Ollama mit lokalen Modellen kommuniziert."""

    def __init__(self, config: AppConfig) -> None:
        self._config = config.llm.ollama
        self._client = ollama_client.AsyncClient(host=self._config.base_url)

    def _build_messages(self, messages: list[ChatMessage]) -> list[dict]:
        """Konvertiert ChatMessages zu Ollama-Format und fügt System-Prompt hinzu."""
        ollama_messages: list[dict] = []

        # System-Prompt als erste Nachricht, falls nicht bereits vorhanden
        has_system = any(m.role == "system" for m in messages)
        if not has_system and self._config.system_prompt:
            ollama_messages.append({
                "role": "system",
                "content": self._config.system_prompt,
            })

        for msg in messages:
            ollama_messages.append({"role": msg.role, "content": msg.content})

        return ollama_messages

    async def chat(self, messages: list[ChatMessage]) -> ChatResult:
        """Sendet Nachrichten an Ollama und gibt die vollständige Antwort zurück."""
        response = await self._client.chat(
            model=self._config.model,
            messages=self._build_messages(messages),
            options={
                "temperature": self._config.temperature,
                "num_predict": self._config.max_tokens,
            },
        )

        return ChatResult(
            content=response["message"]["content"],
            model=response.get("model", self._config.model),
            usage={
                "prompt_tokens": response.get("prompt_eval_count", 0),
                "completion_tokens": response.get("eval_count", 0),
            },
        )

    async def stream_chat(self, messages: list[ChatMessage]) -> AsyncIterator[str]:
        """Streamt die Ollama-Antwort Token für Token."""
        stream = await self._client.chat(
            model=self._config.model,
            messages=self._build_messages(messages),
            options={
                "temperature": self._config.temperature,
                "num_predict": self._config.max_tokens,
            },
            stream=True,
        )

        async for chunk in stream:
            token = chunk["message"]["content"]
            if token:
                yield token

    async def list_models(self) -> list[str]:
        """Listet lokal verfügbare Ollama-Modelle auf."""
        response = await self._client.list()
        return [model["name"] for model in response.get("models", [])]

    async def health_check(self) -> bool:
        """Prüft ob Ollama erreichbar ist."""
        try:
            await self._client.list()
            return True
        except Exception as e:
            logger.warning("Ollama health check failed: %s", e)
            return False
