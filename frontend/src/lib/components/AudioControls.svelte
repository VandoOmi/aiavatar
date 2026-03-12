<script lang="ts">
  import { transcribe } from "../api/sttApi";
  import { sendMessage, isStreaming } from "../stores/chatStore";

  let isRecording = $state(false);
  let mediaRecorder: MediaRecorder | null = $state(null);
  let audioChunks: Blob[] = [];
  let statusText = $state("Mikrofon bereit");

  async function toggleRecording() {
    if (isRecording) {
      stopRecording();
    } else {
      await startRecording();
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      audioChunks = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunks, { type: "audio/webm" });
        statusText = "Transkribiere...";

        try {
          const result = await transcribe(blob);
          if (result.text.trim()) {
            sendMessage(result.text.trim());
            statusText = `Erkannt: "${result.text.trim()}"`;
          } else {
            statusText = "Keine Sprache erkannt";
          }
        } catch (err) {
          statusText = `Fehler: ${err instanceof Error ? err.message : "STT fehlgeschlagen"}`;
        }

        setTimeout(() => (statusText = "Mikrofon bereit"), 3000);
      };

      mediaRecorder.start();
      isRecording = true;
      statusText = "Aufnahme...";
    } catch (err) {
      statusText = "Mikrofon nicht verfügbar";
    }
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      isRecording = false;
    }
  }
</script>

<div class="audio-controls">
  <button
    class="mic-button"
    class:recording={isRecording}
    onclick={toggleRecording}
    disabled={$isStreaming}
    title={isRecording ? "Aufnahme stoppen" : "Aufnahme starten"}
  >
    {isRecording ? "⏹" : "🎤"}
  </button>
  <span class="status">{statusText}</span>
</div>

<style>
  .audio-controls {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 16px;
    background: var(--color-surface);
    border-radius: var(--radius);
  }

  .mic-button {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    border: 2px solid var(--color-border);
    background: var(--color-bg);
    cursor: pointer;
    font-size: 1.4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
  }

  .mic-button:hover:not(:disabled) {
    border-color: var(--color-primary);
  }

  .mic-button.recording {
    border-color: var(--color-primary);
    background: var(--color-primary);
    animation: pulse 1.5s infinite;
  }

  .mic-button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  @keyframes pulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.05); }
  }

  .status {
    color: var(--color-text-muted);
    font-size: 0.85rem;
  }
</style>
