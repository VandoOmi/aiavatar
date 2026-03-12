import { apiFetch } from "./client";

export interface LipSyncFrame {
  time_ms: number;
  amplitude: number;
  mouth_shape: string;
}

export interface TTSResult {
  audio_base64: string;
  format: string;
  sample_rate: number;
  duration_ms: number;
  lip_sync: LipSyncFrame[];
}

export interface VoiceInfo {
  id: string;
  name: string;
  language: string;
}

export async function synthesize(
  text: string,
  language: string = "de"
): Promise<TTSResult> {
  return apiFetch<TTSResult>("/api/tts", {
    method: "POST",
    body: JSON.stringify({ text, language }),
  });
}

export async function getVoices(): Promise<VoiceInfo[]> {
  return apiFetch<VoiceInfo[]>("/api/tts/voices");
}

export function playAudioBase64(base64: string, format: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: `audio/${format}` });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Audio playback failed"));
    };
    audio.play();
  });
}
