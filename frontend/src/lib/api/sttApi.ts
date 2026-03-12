const API_BASE = "http://localhost:8765";

export interface TranscriptionResult {
  text: string;
  language: string;
  confidence: number;
}

export async function transcribe(
  audioBlob: Blob,
  language?: string
): Promise<TranscriptionResult> {
  const form = new FormData();
  form.append("file", audioBlob, "recording.wav");
  if (language) form.append("language", language);

  const res = await fetch(`${API_BASE}/api/stt`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`STT ${res.status}: ${body}`);
  }

  return res.json();
}
