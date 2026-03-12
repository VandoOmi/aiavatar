import { writable, derived } from "svelte/store";
import { streamChat, type ChatMessage } from "../api/chatApi";

export const messages = writable<ChatMessage[]>([]);
export const isStreaming = writable(false);
export const currentStreamText = writable("");
export const error = writable<string | null>(null);

let cancelStream: (() => void) | null = null;

export const lastAssistantMessage = derived(messages, ($messages) => {
  for (let i = $messages.length - 1; i >= 0; i--) {
    if ($messages[i].role === "assistant") return $messages[i].content;
  }
  return "";
});

export function sendMessage(text: string) {
  if (!text.trim()) return;

  const userMsg: ChatMessage = { role: "user", content: text };

  messages.update((m) => [...m, userMsg]);
  isStreaming.set(true);
  currentStreamText.set("");
  error.set(null);

  let history: ChatMessage[] = [];
  messages.subscribe((m) => (history = m))();

  let accumulated = "";

  cancelStream = streamChat(text, history, {
    onToken(token) {
      accumulated += token;
      currentStreamText.set(accumulated);
    },
    onDone(fullText) {
      messages.update((m) => [
        ...m,
        { role: "assistant", content: fullText },
      ]);
      isStreaming.set(false);
      currentStreamText.set("");
      cancelStream = null;
    },
    onError(err) {
      error.set(err);
      isStreaming.set(false);
      currentStreamText.set("");
      cancelStream = null;
    },
  });
}

export function stopStream() {
  if (cancelStream) {
    cancelStream();
    cancelStream = null;
    isStreaming.set(false);
    currentStreamText.set("");
  }
}

export function clearMessages() {
  messages.set([]);
  error.set(null);
}
