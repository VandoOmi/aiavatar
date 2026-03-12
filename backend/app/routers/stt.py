"""STT Router — Speech-to-Text Endpoint."""

from __future__ import annotations

import logging

from fastapi import APIRouter, File, UploadFile

from app.services.registry import get_registry

logger = logging.getLogger(__name__)
router = APIRouter(tags=["stt"])


@router.post("/stt")
async def transcribe(file: UploadFile = File(...), language: str | None = None):
    """Transkribiert eine Audio-Datei zu Text.

    Akzeptiert WAV, MP3, WebM, OGG Audio-Dateien.
    Optional kann die Sprache angegeben werden (sonst auto-detect).
    """
    stt = get_registry().stt

    audio_bytes = await file.read()
    result = await stt.transcribe(audio_bytes, language=language)

    return {
        "text": result.text,
        "language": result.language,
        "confidence": result.confidence,
        "segments": [
            {
                "text": seg.text,
                "start_ms": seg.start_ms,
                "end_ms": seg.end_ms,
                "confidence": seg.confidence,
            }
            for seg in result.segments
        ],
    }
