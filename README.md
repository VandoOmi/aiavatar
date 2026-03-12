# AI Avatar

Lokale Desktop-Anwendung mit einem animierten 2D-Anime-Avatar, der per LLM (Ollama) mit dir chatten kann — inklusive Sprachein-/ausgabe (STT + TTS) und Lip-Sync-Animation. **Alles läuft komplett lokal, keine Cloud-Dienste nötig.**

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

## Features

- **Chat** mit lokalen LLMs (Ollama) — Text-Streaming via WebSocket
- **Text-to-Speech** (Piper) — Deutsche & Englische Stimmen, offline
- **Speech-to-Text** (faster-whisper) — Spracheingabe per Mikrofon
- **2D-Avatar** mit Lip-Sync, Blink- und Sway-Animationen (PixiJS)
- **Modulares Design** — Provider über `config.yaml` austauschbar

## Technologie-Stack

| Komponente | Technologie |
|---|---|
| LLM | [Ollama](https://ollama.ai) (lokal, Mistral, etc.) |
| TTS | [Piper](https://github.com/rhasspy/piper) (ONNX, DE + EN) |
| STT | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) |
| Backend | Python 3.10+, FastAPI, Uvicorn |
| Frontend | Svelte 5, TypeScript, Vite 6 |
| Desktop | Tauri 2 (Rust-basierter Webview) |
| Avatar | PixiJS 8 (programmierte 2D-Grafik) |

---

## Schnellstart (Komplettanleitung)

### Voraussetzungen installieren

| Software | Version | Download |
|---|---|---|
| Python | 3.10+ | https://www.python.org/downloads/ |
| Node.js | 18+ | https://nodejs.org/ |
| Ollama | latest | https://ollama.ai/download |
| Rust | latest | https://www.rust-lang.org/tools/install *(nur für Tauri Desktop-Build)* |

> **Hinweis:** Rust ist nur nötig, wenn du die Desktop-App (`npm run tauri dev`) bauen willst. Für die reine Web-Variante (`npm run dev`) reichen Python + Node.js + Ollama.

### Schritt 1 — Repository klonen

```bash
git clone <repo-url>
cd aiavatar
```

### Schritt 2 — Ollama einrichten

Installiere Ollama (siehe oben) und lade ein Sprachmodell herunter:

```bash
ollama pull mistral
```

Ollama muss im Hintergrund laufen (startet normalerweise automatisch nach der Installation).  
**Test:** `ollama list` sollte das Modell `mistral` anzeigen.

### Schritt 3 — Backend einrichten

```bash
cd backend

# Virtuelle Umgebung erstellen
python -m venv venv

# Aktivieren
venv\Scripts\activate          # Windows (PowerShell/CMD)
# source venv/bin/activate     # Linux / macOS

# Abhängigkeiten installieren
pip install -r requirements.txt
```

### Schritt 4 — TTS-Stimmmodelle herunterladen

Piper benötigt Sprachmodell-Dateien (~60 MB pro Stimme). Diese müssen manuell heruntergeladen werden:

```bash
# Im backend/ Verzeichnis:
mkdir tts_models
cd tts_models
```

**Deutsche Stimme (weiblich — Kerstin):**
```bash
# Windows PowerShell:
Invoke-WebRequest -Uri "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/de/de_DE/kerstin/low/de_DE-kerstin-low.onnx" -OutFile "de_DE-kerstin-low.onnx"
Invoke-WebRequest -Uri "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/de/de_DE/kerstin/low/de_DE-kerstin-low.onnx.json" -OutFile "de_DE-kerstin-low.onnx.json"

# Linux / macOS:
# curl -L -o de_DE-kerstin-low.onnx "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/de/de_DE/kerstin/low/de_DE-kerstin-low.onnx"
# curl -L -o de_DE-kerstin-low.onnx.json "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/de/de_DE/kerstin/low/de_DE-kerstin-low.onnx.json"
```

**Englische Stimme (weiblich — Lessac):**
```bash
# Windows PowerShell:
Invoke-WebRequest -Uri "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx" -OutFile "en_US-lessac-medium.onnx"
Invoke-WebRequest -Uri "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json" -OutFile "en_US-lessac-medium.onnx.json"

# Linux / macOS:
# curl -L -o en_US-lessac-medium.onnx "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx"
# curl -L -o en_US-lessac-medium.onnx.json "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"
```

> **Weitere Stimmen:** Alle verfügbaren Piper-Stimmen findest du unter https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0  
> Lade jeweils die `.onnx` + `.onnx.json` Dateien in `backend/tts_models/` und passe `config.yaml` an.

<details>
<summary><strong>Alternative deutsche Stimmen</strong></summary>

| Stimme | Geschlecht | Qualität | config.yaml-Name |
|---|---|---|---|
| `de_DE-kerstin-low` | weiblich | low | `de_DE-kerstin-low` |
| `de_DE-thorsten-medium` | männlich | medium | `de_DE-thorsten-medium` |
| `de_DE-thorsten-high` | männlich | high | `de_DE-thorsten-high` |
| `de_DE-thorsten_emotional-medium` | männlich | medium | `de_DE-thorsten_emotional-medium` |

Download-URL-Schema:  
`https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/de/de_DE/{name}/{quality}/de_DE-{name}-{quality}.onnx`

</details>

### Schritt 5 — Frontend einrichten

```bash
cd frontend
npm install
```

### Schritt 6 — Starten

**Terminal 1 — Backend:**
```bash
cd backend
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Linux / macOS
python run.py
```
Backend läuft auf `http://localhost:8765`.

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```
Öffne **http://localhost:1420** im Browser.

> **Desktop-App** (benötigt Rust): `npm run tauri dev` statt `npm run dev`

### Schritt 7 — Testen

Prüfe ob alles läuft:
```bash
# Healthcheck (alle Dienste sollten "true" sein):
curl http://localhost:8765/health
# Erwartete Antwort: {"status":"ok","services":{"llm":true,"tts":true,"stt":true}}
```

Dann im Browser auf http://localhost:1420 eine Nachricht im Chat eingeben — der Avatar sollte antworten und die Antwort vorlesen.

---

## Konfiguration

Alle Einstellungen befinden sich in `backend/config.yaml`:

```yaml
# LLM (Sprachmodell)
llm:
  provider: "ollama"
  ollama:
    model: "mistral"           # Beliebiges Ollama-Modell (llama3, gemma2, etc.)
    temperature: 0.7           # 0.0 = deterministisch, 1.0 = kreativ
    max_tokens: 512

# Text-to-Speech
tts:
  provider: "piper"
  piper:
    voices:
      de: "de_DE-kerstin-low"        # Deutsche Stimme (Dateiname ohne .onnx)
      en: "en_US-lessac-medium"      # Englische Stimme
    default_language: "de"           # Standard-Sprache
    speed: 1.0                       # Sprechgeschwindigkeit

# Speech-to-Text
stt:
  provider: "faster-whisper"
  faster_whisper:
    model_size: "small"        # tiny, base, small, medium, large-v3
    device: "cuda"             # "cuda" (NVIDIA GPU) oder "cpu"
    compute_type: "float16"    # "float16" (GPU) oder "int8" (CPU)
    language: null              # null = auto-detect, oder "de" / "en"
```

### Stimme wechseln

1. Lade die gewünschte Stimme (`.onnx` + `.onnx.json`) in `backend/tts_models/`
2. Ändere den Stimmnamen in `config.yaml` unter `tts.piper.voices.de` bzw. `.en`
3. Starte das Backend neu

### STT ohne GPU (CPU-Modus)

Falls du keine NVIDIA-GPU hast, ändere in `config.yaml`:

```yaml
stt:
  faster_whisper:
    device: "cpu"
    compute_type: "int8"
```

### Anderes LLM-Modell verwenden

```bash
ollama pull llama3        # oder gemma2, phi3, etc.
```

Dann in `config.yaml`:
```yaml
llm:
  ollama:
    model: "llama3"
```

---

## Modularität

Jede AI-Komponente (LLM, TTS, STT) wird über abstrakte Basisklassen (`ABC`) definiert. Neuen Provider hinzufügen:

1. Neue Klasse erstellen, die von `BaseLLM` / `BaseTTS` / `BaseSTT` erbt
2. In der Service-Registry registrieren
3. In `config.yaml` den Provider-Namen ändern
4. Fertig — kein anderer Code muss geändert werden

## Projektstruktur

```
aiavatar/
├── backend/
│   ├── config.yaml                    # Zentrale Konfiguration
│   ├── requirements.txt               # Python-Abhängigkeiten
│   ├── run.py                         # Startskript (Uvicorn)
│   ├── tts_models/                    # Piper Stimm-Modelle (.onnx)
│   │   ├── de_DE-kerstin-low.onnx
│   │   ├── de_DE-kerstin-low.onnx.json
│   │   ├── en_US-lessac-medium.onnx
│   │   └── en_US-lessac-medium.onnx.json
│   └── app/
│       ├── main.py                    # FastAPI App + Router-Mounting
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
    │       │   ├── client.ts          # API-Client + Healthcheck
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

## Troubleshooting

| Problem | Lösung |
|---|---|
| `WebSocket connection failed` | Backend läuft nicht oder Port 8765 belegt. Prüfe mit `curl http://localhost:8765/health` |
| Audio spielt nicht | Browser-Autoplay blockiert Audio. Klicke erst irgendwo auf die Seite, dann probier erneut |
| `ollama: connection refused` | Ollama läuft nicht. Starte Ollama oder prüfe mit `ollama list` |
| TTS 500 Error | Stimm-Modell fehlt. Prüfe ob die `.onnx` + `.onnx.json` Dateien in `backend/tts_models/` liegen |
| STT langsam auf CPU | Normal — setze `model_size: "tiny"` in `config.yaml` für schnellere (aber weniger genaue) Erkennung |
| Port 8765 belegt | Alte Python-Prozesse killen: `Get-Process python \| Stop-Process -Force` (Windows) |

## API-Endpunkte

| Methode | Pfad | Beschreibung |
|---|---|---|
| `GET` | `/health` | Healthcheck aller Dienste |
| `POST` | `/api/chat` | Chat-Nachricht senden (REST) |
| `WS` | `/api/ws/chat` | Chat mit Token-Streaming (WebSocket) |
| `POST` | `/api/tts` | Text → Audio + Lip-Sync |
| `POST` | `/api/stt` | Audio → Text (Multipart Upload) |

## Lizenz

Open Source — MIT
