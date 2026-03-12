"""Faster-Whisper STT Provider — Lokale Speech-to-Text mit faster-whisper."""

from __future__ import annotations

import io
import logging
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.config import AppConfig

from app.services.base.stt_base import BaseSTT, TranscriptionResult, TranscriptionSegment

logger = logging.getLogger(__name__)


class WhisperSTT(BaseSTT):
    """STT-Provider der faster-whisper für lokale Spracherkennung nutzt."""

    def __init__(self, config: AppConfig) -> None:
        self._config = config.stt.faster_whisper
        self._model = None  # Lazy init

    def _get_model(self):
        """Lazy-Load des Whisper-Modells (dauert beim ersten Aufruf)."""
        if self._model is None:
            from faster_whisper import WhisperModel

            logger.info(
                "Loading Whisper model: %s (device=%s, compute=%s)",
                self._config.model_size,
                self._config.device,
                self._config.compute_type,
            )
            self._model = WhisperModel(
                self._config.model_size,
                device=self._config.device,
                compute_type=self._config.compute_type,
            )
            logger.info("Whisper model loaded successfully.")
        return self._model

    async def transcribe(self, audio_bytes: bytes, language: str | None = None) -> TranscriptionResult:
        """Transkribiert Audio-Daten zu Text."""
        import asyncio

        model = self._get_model()
        lang = language or self._config.language  # None = auto-detect

        # faster-whisper ist synchron → in Thread-Pool ausführen
        def _transcribe():
            audio_stream = io.BytesIO(audio_bytes)
            segments_iter, info = model.transcribe(
                audio_stream,
                language=lang,
                beam_size=5,
                vad_filter=True,  # Voice Activity Detection
            )

            segments: list[TranscriptionSegment] = []
            full_text_parts: list[str] = []

            for seg in segments_iter:
                segments.append(TranscriptionSegment(
                    text=seg.text.strip(),
                    start_ms=seg.start * 1000,
                    end_ms=seg.end * 1000,
                    confidence=seg.avg_logprob,
                ))
                full_text_parts.append(seg.text.strip())

            return TranscriptionResult(
                text=" ".join(full_text_parts),
                language=info.language or "",
                confidence=info.language_probability,
                segments=segments,
            )

        return await asyncio.get_event_loop().run_in_executor(None, _transcribe)

    async def health_check(self) -> bool:
        """Prüft ob das Whisper-Modell geladen werden kann."""
        try:
            self._get_model()
            return True
        except Exception as e:
            logger.warning("Whisper health check failed: %s", e)
            return False
