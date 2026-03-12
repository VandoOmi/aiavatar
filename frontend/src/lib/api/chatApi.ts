import { apiWs } from "./client";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface StreamCallback {
  onToken: (token: string) => void;
  onDone: (fullText: string) => void;
  onError: (error: string) => void;
}

export function streamChat(
  message: string,
  history: ChatMessage[],
  callbacks: StreamCallback
): () => void {
  const ws = apiWs("/api/ws/chat");
  let closed = false;

  ws.onopen = () => {
    ws.send(JSON.stringify({ message, history }));
  };

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    switch (data.type) {
      case "token":
        callbacks.onToken(data.data);
        break;
      case "done":
        callbacks.onDone(data.data);
        ws.close();
        break;
      case "error":
        callbacks.onError(data.data);
        ws.close();
        break;
    }
  };

  ws.onerror = () => {
    if (!closed) callbacks.onError("WebSocket connection failed");
  };

  ws.onclose = () => {
    closed = true;
  };

  return () => {
    closed = true;
    if (ws.readyState === WebSocket.OPEN) ws.close();
  };
}
