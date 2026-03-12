<script lang="ts">
  import { onMount } from "svelte";
  import Avatar from "./lib/components/Avatar.svelte";
  import ChatPanel from "./lib/components/ChatPanel.svelte";
  import AudioControls from "./lib/components/AudioControls.svelte";
  import { healthCheck } from "./lib/api/client";
  import {
    lastAssistantMessage,
    isStreaming,
  } from "./lib/stores/chatStore";
  import {
    playLipSync,
    stopLipSync,
    currentEmotion,
  } from "./lib/stores/avatarStore";
  import { synthesize, playAudioBase64 } from "./lib/api/ttsApi";

  let backendOnline = $state(false);
  let checkingHealth = $state(true);
  let autoSpeak = $state(true);
  let currentLanguage = $state("de");
  let lastSpokenText = "";

  onMount(async () => {
    backendOnline = await healthCheck();
    checkingHealth = false;

    // Poll backend health every 10s
    const interval = setInterval(async () => {
      backendOnline = await healthCheck();
    }, 10000);

    return () => clearInterval(interval);
  });

  // Auto-TTS when assistant finishes speaking
  $effect(() => {
    const msg = $lastAssistantMessage;
    const streaming = $isStreaming;

    if (!streaming && autoSpeak && msg && msg !== lastSpokenText) {
      lastSpokenText = msg;
      speakText(msg);
    }
  });

  async function speakText(text: string) {
    try {
      currentEmotion.set("happy");
      const result = await synthesize(text, currentLanguage);
      playLipSync(result.lip_sync);
      await playAudioBase64(result.audio_base64, result.format);
      stopLipSync();
      currentEmotion.set("neutral");
    } catch {
      stopLipSync();
      currentEmotion.set("neutral");
    }
  }
</script>

<div class="app-layout">
  <div class="sidebar">
    <div class="sidebar-header">
      <h1>AI Avatar</h1>
      <div class="status" class:online={backendOnline}>
        {#if checkingHealth}
          ⏳ Verbinde...
        {:else if backendOnline}
          🟢 Online
        {:else}
          🔴 Backend offline
        {/if}
      </div>
    </div>

    <div class="controls">
      <label class="toggle">
        <input type="checkbox" bind:checked={autoSpeak} />
        <span>Auto-Sprache</span>
      </label>
      <select bind:value={currentLanguage}>
        <option value="de">Deutsch</option>
        <option value="en">English</option>
      </select>
    </div>

    <div class="avatar-section">
      <Avatar />
    </div>

    <div class="audio-section">
      <AudioControls />
    </div>
  </div>

  <div class="main-panel">
    <ChatPanel />
  </div>
</div>

<style>
  .app-layout {
    display: flex;
    height: 100vh;
    gap: 0;
  }

  .sidebar {
    width: 400px;
    min-width: 350px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    border-right: 1px solid var(--color-border);
  }

  .sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 8px;
  }

  .sidebar-header h1 {
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--color-primary);
  }

  .status {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }

  .status.online {
    color: #4caf50;
  }

  .controls {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    background: var(--color-surface);
    border-radius: var(--radius);
  }

  .toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    color: var(--color-text-muted);
  }

  .toggle input {
    accent-color: var(--color-primary);
  }

  select {
    background: var(--color-bg);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    padding: 4px 8px;
    font-size: 0.85rem;
    cursor: pointer;
  }

  .avatar-section {
    flex: 1;
    min-height: 250px;
  }

  .audio-section {
    flex-shrink: 0;
  }

  .main-panel {
    flex: 1;
    padding: 12px;
    padding-left: 0;
  }
</style>
