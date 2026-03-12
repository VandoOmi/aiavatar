"""Piper TTS Provider — Lokale Text-to-Speech mit Piper."""

from __future__ import annotations

import asyncio
import io
import logging
import struct
import wave
from pathlib import Path
from typing import TYPE_CHECKING

import numpy as np

if TYPE_CHECKING:
    from app.config import AppConfig

from app.services.base.tts_base import AudioResult, BaseTTS, LipSyncFrame, VoiceInfo

logger = logging.getLogger(__name__)


class PiperTTS(BaseTTS):
    """TTS-Provider der Piper für lokale Sprachsynthese nutzt."""

    def __init__(self, config: AppConfig) -> None:
        self._config = config.tts.piper
        self._voices = self._config.voices
        # Resolve relative paths against the backend directory
        data_path = Path(self._config.data_dir)
        if not data_path.is_absolute():
            data_path = Path(__file__).resolve().parent.parent.parent.parent / data_path
        self._data_dir = data_path
        self._piper_voice_cache: dict[str, object] = {}

    def _get_voice_name(self, language: str | None) -> str:
        """Gibt den Piper-Stimmnamen für die Sprache zurück."""
        lang = language or self._config.default_language
        if lang.startswith("de"):
            return self._voices.de
        elif lang.startswith("en"):
            return self._voices.en
        return self._voices.de  # Fallback

    @staticmethod
    def _extract_lip_sync(audio_data: bytes, sample_rate: int) -> list[LipSyncFrame]:
        """Extrahiert Lip-Sync-Daten aus Audio anhand der Amplitude."""
        # PCM 16-bit little-endian → numpy array
        samples = np.frombuffer(audio_data, dtype=np.int16).astype(np.float32)
        if len(samples) == 0:
            return []

        # Normalisieren
        max_val = np.max(np.abs(samples))
        if max_val > 0:
            samples = samples / max_val

        # Analyse in 50ms Fenstern (20 FPS lip sync)
        window_size = int(sample_rate * 0.05)
        frames: list[LipSyncFrame] = []

        for i in range(0, len(samples), window_size):
            chunk = samples[i:i + window_size]
            amplitude = float(np.mean(np.abs(chunk)))
            time_ms = (i / sample_rate) * 1000.0

            # Amplitude → Mund-Form
            if amplitude < 0.05:
                mouth = "closed"
            elif amplitude < 0.15:
                mouth = "small"
            elif amplitude < 0.35:
                mouth = "medium"
            else:
                mouth = "open"

            frames.append(LipSyncFrame(
                time_ms=time_ms,
                amplitude=amplitude,
                mouth_shape=mouth,
            ))

        return frames

    @staticmethod
    def _pcm_to_wav(pcm_data: bytes, sample_rate: int, sample_width: int = 2, channels: int = 1) -> bytes:
        """Konvertiert rohe PCM-Daten zu WAV-Format."""
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(channels)
            wf.setsampwidth(sample_width)
            wf.setframerate(sample_rate)
            wf.writeframes(pcm_data)
        return buf.getvalue()

    async def synthesize(self, text: str, language: str | None = None) -> AudioResult:
        """Synthetisiert Text zu Audio mit Lip-Sync-Daten über Piper TTS."""
        voice_name = self._get_voice_name(language)

        try:
            from piper import PiperVoice

            # Voice laden/cachen
            if voice_name not in self._piper_voice_cache:
                model_path = self._data_dir / f"{voice_name}.onnx"
                if not model_path.exists():
                    # Versuche das Modell herunterzuladen
                    logger.info("Downloading Piper voice model: %s", voice_name)
                    await self._download_voice(voice_name)

                self._piper_voice_cache[voice_name] = await asyncio.to_thread(
                    PiperVoice.load, str(model_path)
                )

            voice = self._piper_voice_cache[voice_name]

            # Synthesize in thread pool (CPU-bound, blocks event loop otherwise)
            def _do_synthesize():
                pcm_chunks: list[bytes] = []
                for chunk in voice.synthesize(text):
                    pcm_chunks.append(chunk.audio_int16_bytes)
                return b"".join(pcm_chunks)

            sample_rate = voice.config.sample_rate
            pcm_data = await asyncio.to_thread(_do_synthesize)

            # Lip-Sync-Daten extrahieren
            lip_sync = self._extract_lip_sync(pcm_data, sample_rate)

            # PCM → WAV
            wav_data = self._pcm_to_wav(pcm_data, sample_rate)

            duration_ms = (len(pcm_data) / (sample_rate * 2)) * 1000  # 16-bit = 2 bytes pro sample

            return AudioResult(
                audio_bytes=wav_data,
                sample_rate=sample_rate,
                format="wav",
                lip_sync_data=lip_sync,
                duration_ms=duration_ms,
            )

        except ImportError:
            logger.error("piper-tts package not installed. Run: pip install piper-tts")
            raise RuntimeError("piper-tts not installed")
        except FileNotFoundError:
            logger.error("Piper voice model not found: %s", voice_name)
            raise RuntimeError(f"Voice model not found: {voice_name}")

    async def _download_voice(self, voice_name: str) -> None:
        """Placeholder — Voice-Download-Logik."""
        self._data_dir.mkdir(parents=True, exist_ok=True)
        raise FileNotFoundError(
            f"Voice model '{voice_name}' not found in {self._data_dir}. "
            f"Download it from https://github.com/rhasspy/piper/releases and place the "
            f".onnx and .onnx.json files in {self._data_dir}/"
        )

    async def get_voices(self) -> list[VoiceInfo]:
        """Listet konfigurierte Stimmen auf."""
        return [
            VoiceInfo(id=self._voices.de, name="Thorsten (Deutsch)", language="de"),
            VoiceInfo(id=self._voices.en, name="Lessac (English)", language="en"),
        ]

    async def health_check(self) -> bool:
        """Prüft ob Piper-Modelle vorhanden sind."""
        try:
            model_path = self._data_dir / f"{self._voices.de}.onnx"
            return model_path.exists()
        except Exception:
            return False
