<script lang="ts">
  import {
    messages,
    isStreaming,
    currentStreamText,
    error,
    sendMessage,
    stopStream,
    clearMessages,
  } from "../stores/chatStore";
  import type { ChatMessage } from "../api/chatApi";

  let inputText = $state("");
  let chatContainer: HTMLDivElement;

  function handleSend() {
    if (inputText.trim() && !$isStreaming) {
      sendMessage(inputText);
      inputText = "";
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function scrollToBottom() {
    if (chatContainer) {
      chatContainer.scrollTop = chatContainer.scrollHeight;
    }
  }

  $effect(() => {
    $messages;
    $currentStreamText;
    scrollToBottom();
  });
</script>

<div class="chat-panel">
  <div class="chat-header">
    <h2>Chat</h2>
    <button class="btn-icon" onclick={clearMessages} title="Chat leeren">🗑️</button>
  </div>

  <div class="chat-messages" bind:this={chatContainer}>
    {#each $messages as msg (msg)}
      <div class="message {msg.role}">
        <div class="message-bubble">
          {msg.content}
        </div>
      </div>
    {/each}

    {#if $isStreaming && $currentStreamText}
      <div class="message assistant">
        <div class="message-bubble streaming">
          {$currentStreamText}<span class="cursor">▊</span>
        </div>
      </div>
    {/if}

    {#if $error}
      <div class="message error">
        <div class="message-bubble">{$error}</div>
      </div>
    {/if}
  </div>

  <div class="chat-input">
    <textarea
      bind:value={inputText}
      onkeydown={handleKeydown}
      placeholder="Nachricht eingeben..."
      rows="1"
      disabled={$isStreaming}
    ></textarea>
    {#if $isStreaming}
      <button class="btn-send" onclick={stopStream}>⏹</button>
    {:else}
      <button class="btn-send" onclick={handleSend} disabled={!inputText.trim()}>➤</button>
    {/if}
  </div>
</div>

<style>
  .chat-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--color-surface);
    border-radius: var(--radius);
    overflow: hidden;
  }

  .chat-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-border);
  }

  .chat-header h2 {
    font-size: 1rem;
    font-weight: 600;
  }

  .btn-icon {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 1.1rem;
    padding: 4px;
    border-radius: 4px;
    color: var(--color-text-muted);
  }

  .btn-icon:hover {
    background: var(--color-surface-hover);
  }

  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .message {
    display: flex;
  }

  .message.user {
    justify-content: flex-end;
  }

  .message.assistant {
    justify-content: flex-start;
  }

  .message-bubble {
    max-width: 80%;
    padding: 10px 14px;
    border-radius: var(--radius);
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
    font-size: 0.9rem;
  }

  .message.user .message-bubble {
    background: var(--color-user-msg);
    border-bottom-right-radius: 2px;
  }

  .message.assistant .message-bubble {
    background: var(--color-bot-msg);
    border-bottom-left-radius: 2px;
  }

  .message.error .message-bubble {
    background: #4a1a1a;
    color: #ff6b6b;
  }

  .streaming .cursor {
    animation: blink 0.7s infinite;
  }

  @keyframes blink {
    50% { opacity: 0; }
  }

  .chat-input {
    display: flex;
    gap: 8px;
    padding: 12px 16px;
    border-top: 1px solid var(--color-border);
  }

  .chat-input textarea {
    flex: 1;
    background: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    color: var(--color-text);
    padding: 10px 12px;
    font-family: var(--font-family);
    font-size: 0.9rem;
    resize: none;
    outline: none;
  }

  .chat-input textarea:focus {
    border-color: var(--color-primary);
  }

  .btn-send {
    background: var(--color-primary);
    border: none;
    border-radius: var(--radius);
    color: white;
    font-size: 1.2rem;
    width: 42px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .btn-send:hover:not(:disabled) {
    background: var(--color-primary-hover);
  }

  .btn-send:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
