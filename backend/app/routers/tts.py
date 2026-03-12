"""TTS Router — Text-to-Speech Endpoint."""

from __future__ import annotations

import logging
from dataclasses import asdict

from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel

from app.services.registry import get_registry

logger = logging.getLogger(__name__)
router = APIRouter(tags=["tts"])


class TTSRequest(BaseModel):
    text: str
    language: str | None = None  # None = default aus config


class TTSResponse(BaseModel):
    duration_ms: float
    lip_sync: list[dict]


@router.post("/tts")
async def synthesize(request: TTSRequest):
    """Synthetisiert Text zu Audio mit Lip-Sync-Daten.

    Gibt ein JSON zurück mit Audio als base64 und Lip-Sync-Daten,
    damit das Frontend Audio und Animation synchron starten kann.
    """
    import base64

    tts = get_registry().tts
    result = await tts.synthesize(request.text, request.language)

    return {
        "audio_base64": base64.b64encode(result.audio_bytes).decode("ascii"),
        "sample_rate": result.sample_rate,
        "format": result.format,
        "duration_ms": result.duration_ms,
        "lip_sync": [asdict(frame) for frame in result.lip_sync_data],
    }


@router.post("/tts/audio")
async def synthesize_audio(request: TTSRequest):
    """Gibt das synthetisierte Audio direkt als WAV-Datei zurück."""
    tts = get_registry().tts
    result = await tts.synthesize(request.text, request.language)

    return Response(
        content=result.audio_bytes,
        media_type="audio/wav",
        headers={
            "X-Duration-Ms": str(result.duration_ms),
        },
    )


@router.get("/tts/voices")
async def list_voices():
    """Listet verfügbare TTS-Stimmen auf."""
    tts = get_registry().tts
    voices = await tts.get_voices()
    return [{"id": v.id, "name": v.name, "language": v.language} for v in voices]
