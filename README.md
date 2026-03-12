# AI Avatar

Lokale Desktop-Anwendung mit einem animierten 2D-Anime-Avatar, der per LLM (Ollama) mit dir chatten kann — inklusive Sprachein-/ausgabe (STT + TTS). Alles läuft komplett lokal.

## Architektur

```
┌─────────────────────┐     REST / WebSocket     ┌──────────────────────┐
│   Tauri Desktop App │ ◄──────────────────────► │   FastAPI Backend    │
│   (Svelte + PixiJS) │     localhost:8765       │   (Python)           │
│                     │                           │                      │
│  • Chat UI          │                           │  • Ollama LLM        │
│  • Avatar (PixiJS)  │                           │  • Piper TTS         │
│  • Audio Controls   │                           │  • Whisper STT       │
└─────────────────────┘                           └──────────────────────┘
```

## Technologie-Stack

| Komponente | Technologie |
|---|---|
| LLM | [Ollama](https://ollama.ai) (lokal, Mistral, etc.) |
| TTS | [Piper](https://github.com/rhasspy/piper) (ONNX, DE + EN) |
| STT | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (CUDA) |
| Backend | Python 3.10+, FastAPI, Uvicorn |
| Frontend | Svelte 5, TypeScript, Vite 6 |
| Desktop | Tauri 2 (Rust-basierter Webview) |
| Avatar | PixiJS 8 (programmierte 2D-Grafik) |

## Modularität

Jede AI-Komponente (LLM, TTS, STT) wird über abstrakte Basisklassen (`ABC`) definiert. Neuen Provider hinzufügen:

1. Neue Klasse erstellen, die von `BaseLLM` / `BaseTTS` / `BaseSTT` erbt
2. In `config.yaml` den Provider-Namen ändern
3. Fertig — kein anderer Code muss geändert werden

## Voraussetzungen

- **Python 3.10+**
- **Node.js 18+**
- **Rust** (für Tauri): https://www.rust-lang.org/tools/install
- **Ollama**: https://ollama.ai/download
- **NVIDIA GPU** (optional, für GPU-beschleunigtes STT)

## Installation

### 1. Ollama einrichten

```bash
# Ollama installieren, dann Modell herunterladen:
ollama pull mistral
```

### 2. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate     # Windows
# source venv/bin/activate  # Linux/Mac

pip install -r requirements.txt
```

### 3. Frontend

```bash
cd frontend
npm install
```

## Starten

### Backend starten

```bash
cd backend
python run.py
```

Das Backend läuft auf `http://localhost:8765`. Healthcheck: `GET /health`

### Frontend starten (Entwicklung)

```bash
cd frontend
npm run tauri dev
```

### Nur Web-Frontend (ohne Tauri)

```bash
cd frontend
npm run dev
```

Öffne `http://localhost:1420`

## Konfiguration

Alle Einstellungen in `backend/config.yaml`:

```yaml
llm:
  provider: "ollama"
  ollama:
    model: "mistral"        # Beliebiges Ollama-Modell
    temperature: 0.7

tts:
  provider: "piper"
  piper:
    voices:
      de: "de_DE-thorsten-medium"
      en: "en_US-lessac-medium"

stt:
  provider: "faster-whisper"
  faster_whisper:
    model_size: "small"      # tiny, base, small, medium, large-v3
    device: "cuda"           # oder "cpu"
```

## Projektstruktur

```
aiavatar/
├── backend/
│   ├── config.yaml                    # Zentrale Konfiguration
│   ├── requirements.txt
│   ├── run.py                         # Startskript
│   └── app/
│       ├── main.py                    # FastAPI App-Factory
│       ├── config.py                  # Pydantic Config-Modelle
│       ├── routers/
│       │   ├── chat.py                # Chat REST + WebSocket
│       │   ├── tts.py                 # TTS Endpunkte
│       │   └── stt.py                 # STT Endpunkt
│       └── services/
│           ├── registry.py            # Service-Registry (Singleton)
│           ├── base/
│           │   ├── llm_base.py        # ABC für LLM
│           │   ├── tts_base.py        # ABC für TTS
│           │   └── stt_base.py        # ABC für STT
│           ├── llm/
│           │   └── ollama_llm.py      # Ollama-Provider
│           ├── tts/
│           │   └── piper_tts.py       # Piper-Provider
│           └── stt/
│               └── whisper_stt.py     # faster-whisper-Provider
│
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── svelte.config.js
    ├── index.html
    ├── src/
    │   ├── main.ts
    │   ├── App.svelte                 # Haupt-Layout
    │   ├── app.css                    # Globale Styles
    │   └── lib/
    │       ├── api/
    │       │   ├── client.ts          # API-Basis / Healthcheck
    │       │   ├── chatApi.ts         # WebSocket Chat-Client
    │       │   ├── ttsApi.ts          # TTS REST-Client
    │       │   └── sttApi.ts          # STT REST-Client
    │       ├── stores/
    │       │   ├── chatStore.ts       # Chat-State (Svelte Store)
    │       │   └── avatarStore.ts     # Avatar-Animation-State
    │       └── components/
    │           ├── ChatPanel.svelte   # Chat-Oberfläche
    │           ├── AudioControls.svelte # Mikrofon-Steuerung
    │           └── Avatar.svelte      # PixiJS 2D-Avatar
    └── src-tauri/
        ├── Cargo.toml
        ├── tauri.conf.json
        └── src/
            ├── main.rs
            └── lib.rs
```

## Lizenz

Open Source — MIT
