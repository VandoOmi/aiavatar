<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { Application, Container, Graphics } from "pixi.js";
  import {
    currentMouthShape,
    currentEmotion,
    isBlinking,
    isSpeaking,
    startBlinkLoop,
    stopBlinkLoop,
    type MouthShape,
    type Emotion,
  } from "../stores/avatarStore";

  let canvasContainer: HTMLDivElement;
  let app: Application;

  // Avatar parts
  let body: Graphics;
  let leftEye: Graphics;
  let rightEye: Graphics;
  let mouth: Graphics;

  // Reactive values
  let mouthShape: MouthShape = "closed";
  let emotion: Emotion = "neutral";
  let blinking = false;
  let speaking = false;

  // Idle sway
  let swayAngle = 0;
  let swaySpeed = 0.015;

  const unsubs: (() => void)[] = [];

  onMount(async () => {
    app = new Application();
    await app.init({
      background: 0x1a1a2e,
      resizeTo: canvasContainer,
      antialias: true,
    });
    canvasContainer.appendChild(app.canvas);

    const avatar = new Container();
    avatar.x = app.screen.width / 2;
    avatar.y = app.screen.height / 2;
    app.stage.addChild(avatar);

    // Body
    body = new Graphics();
    drawBody(body);
    avatar.addChild(body);

    // Eyes
    leftEye = new Graphics();
    rightEye = new Graphics();
    drawEyes(leftEye, rightEye, false);
    avatar.addChild(leftEye);
    avatar.addChild(rightEye);

    // Mouth
    mouth = new Graphics();
    drawMouth(mouth, "closed");
    avatar.addChild(mouth);

    // Animation loop
    app.ticker.add(() => {
      // Idle sway
      swayAngle += swaySpeed;
      avatar.rotation = Math.sin(swayAngle) * 0.02;
      avatar.y = app.screen.height / 2 + Math.sin(swayAngle * 0.7) * 3;

      // Center on resize
      avatar.x = app.screen.width / 2;
    });

    startBlinkLoop();

    // Store subscriptions
    unsubs.push(
      currentMouthShape.subscribe((v) => {
        mouthShape = v;
        drawMouth(mouth, mouthShape);
      })
    );
    unsubs.push(
      currentEmotion.subscribe((v) => {
        emotion = v;
      })
    );
    unsubs.push(
      isBlinking.subscribe((v) => {
        blinking = v;
        drawEyes(leftEye, rightEye, blinking);
      })
    );
    unsubs.push(
      isSpeaking.subscribe((v) => {
        speaking = v;
      })
    );
  });

  onDestroy(() => {
    stopBlinkLoop();
    unsubs.forEach((u) => u());
    if (app) app.destroy(true);
  });

  function drawBody(g: Graphics) {
    g.clear();

    // Hair (back)
    g.fill({ color: 0x4a2d6b });
    g.ellipse(0, -80, 85, 95);
    g.fill();

    // Head
    g.fill({ color: 0xfce4d6 });
    g.ellipse(0, -60, 65, 75);
    g.fill();

    // Hair (front bangs)
    g.fill({ color: 0x4a2d6b });
    g.ellipse(0, -120, 70, 30);
    g.fill();
    g.ellipse(-35, -110, 25, 35);
    g.fill();
    g.ellipse(35, -110, 25, 35);
    g.fill();

    // Neck
    g.fill({ color: 0xfce4d6 });
    g.rect(-12, 10, 24, 20);
    g.fill();

    // Body / Shirt
    g.fill({ color: 0x3a86c4 });
    g.roundRect(-55, 25, 110, 90, 15);
    g.fill();

    // Collar detail
    g.fill({ color: 0x2d6fa3 });
    g.moveTo(-15, 25);
    g.lineTo(0, 45);
    g.lineTo(15, 25);
    g.fill();
  }

  function drawEyes(left: Graphics, right: Graphics, blink: boolean) {
    left.clear();
    right.clear();

    if (blink) {
      // Closed eyes - lines
      left.stroke({ color: 0x333333, width: 2 });
      left.moveTo(-25, -65);
      left.lineTo(-10, -65);
      left.stroke();

      right.stroke({ color: 0x333333, width: 2 });
      right.moveTo(10, -65);
      right.lineTo(25, -65);
      right.stroke();
    } else {
      // Open eyes - anime style
      // White
      left.fill({ color: 0xffffff });
      left.ellipse(-18, -65, 12, 14);
      left.fill();
      right.fill({ color: 0xffffff });
      right.ellipse(18, -65, 12, 14);
      right.fill();

      // Iris
      left.fill({ color: 0x6b4ce6 });
      left.ellipse(-18, -64, 8, 10);
      left.fill();
      right.fill({ color: 0x6b4ce6 });
      right.ellipse(18, -64, 8, 10);
      right.fill();

      // Pupil
      left.fill({ color: 0x1a1a2e });
      left.circle(-18, -63, 4);
      left.fill();
      right.fill({ color: 0x1a1a2e });
      right.circle(18, -63, 4);
      right.fill();

      // Highlight
      left.fill({ color: 0xffffff });
      left.circle(-14, -68, 2.5);
      left.fill();
      right.fill({ color: 0xffffff });
      right.circle(22, -68, 2.5);
      right.fill();
    }
  }

  function drawMouth(g: Graphics, shape: MouthShape) {
    g.clear();

    const y = -38;

    switch (shape) {
      case "closed":
        g.stroke({ color: 0xcc7777, width: 2 });
        g.moveTo(-8, y);
        g.quadraticCurveTo(0, y + 3, 8, y);
        g.stroke();
        break;
      case "small":
        g.fill({ color: 0xcc5555 });
        g.ellipse(0, y, 5, 3);
        g.fill();
        break;
      case "medium":
        g.fill({ color: 0xcc5555 });
        g.ellipse(0, y, 8, 5);
        g.fill();
        break;
      case "open":
        g.fill({ color: 0xcc5555 });
        g.ellipse(0, y, 10, 8);
        g.fill();
        // Tongue hint
        g.fill({ color: 0xdd8888 });
        g.ellipse(0, y + 3, 5, 3);
        g.fill();
        break;
    }
  }
</script>

<div class="avatar-container" bind:this={canvasContainer}></div>

<style>
  .avatar-container {
    width: 100%;
    height: 100%;
    border-radius: var(--radius);
    overflow: hidden;
  }
</style>
