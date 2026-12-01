import type {
  BeatAnimationCue,
  CharacterProfile,
  SceneConfig,
  StoryboardBeat,
  SubtitleCue,
  VisualStyle,
} from '../types.ts';

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  scene: SceneConfig;
  beat: StoryboardBeat;
  beatLocalTime: number; // 0 .. beat.duration
  globalTime: number; // 0 .. 30
  subtitles: SubtitleCue[];
  audioAmplitude: number; // 0 .. 1
  isSpeaking: boolean;
  showEndCredit?: boolean;
}

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawAtmosphereSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cue: BeatAnimationCue,
  style: VisualStyle,
) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (cue.atmosphere === 'golden-hour') {
    grad.addColorStop(0, '#F3DFC8');
    grad.addColorStop(0.55, '#F8ECDD');
    grad.addColorStop(1, '#E7D8CB');
  } else if (cue.atmosphere === 'soft-rain') {
    grad.addColorStop(0, '#DCE4EE');
    grad.addColorStop(0.6, '#E8EEF4');
    grad.addColorStop(1, '#D3DBE6');
  } else if (cue.atmosphere === 'warm-indoor') {
    grad.addColorStop(0, '#EFE9E0');
    grad.addColorStop(1, '#E4DCD0');
  } else {
    // morning-sun
    grad.addColorStop(0, '#E3EFF9');
    grad.addColorStop(0.6, '#F4F7FA');
    grad.addColorStop(1, '#EAECEF');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (style === 'watercolor') {
    // Soft translucent watercolor wash blooms
    const washes = [
      { x: w * 0.22, y: h * 0.25, r: 240, color: 'rgba(130, 168, 214, 0.14)' },
      { x: w * 0.78, y: h * 0.28, r: 260, color: 'rgba(232, 184, 146, 0.15)' },
      { x: w * 0.5, y: h * 0.72, r: 300, color: 'rgba(148, 186, 172, 0.12)' },
    ];
    for (const wash of washes) {
      const wg = ctx.createRadialGradient(wash.x, wash.y, 10, wash.x, wash.y, wash.r);
      wg.addColorStop(0, wash.color);
      wg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wash.x, wash.y, wash.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSettingBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: SceneConfig,
  cue: BeatAnimationCue,
  t: number,
) {
  const theme = scene.settingTheme;
  const strokeColor =
    scene.style === 'watercolor'
      ? 'rgba(78, 68, 60, 0.45)'
      : scene.style === 'clay'
      ? 'rgba(60, 56, 52, 0.18)'
      : 'rgba(38, 43, 56, 0.35)';

  if (theme === 'cafe' || theme === 'dorm') {
    // Cozy wall paneling
    ctx.fillStyle = theme === 'cafe' ? '#F3EFE9' : '#ECEAE4';
    ctx.fillRect(0, 0, w, h * 0.78);

    // Large window
    const winX = w * 0.27;
    const winY = h * 0.08;
    const winW = w * 0.46;
    const winH = h * 0.46;

    ctx.fillStyle =
      cue.atmosphere === 'soft-rain'
        ? '#CBD8E6'
        : cue.atmosphere === 'golden-hour'
        ? '#FBE7CE'
        : '#D9ECFA';
    roundRectPath(ctx, winX, winY, winW, winH, 16);
    ctx.fill();

    // Soft tree silhouette outside window
    ctx.fillStyle =
      cue.atmosphere === 'golden-hour'
        ? 'rgba(130, 152, 128, 0.45)'
        : 'rgba(116, 154, 134, 0.42)';
    ctx.beginPath();
    ctx.arc(winX + winW * 0.22, winY + winH * 0.78, 72, 0, Math.PI * 2);
    ctx.arc(winX + winW * 0.38, winY + winH * 0.72, 56, 0, Math.PI * 2);
    ctx.arc(winX + winW * 0.78, winY + winH * 0.76, 68, 0, Math.PI * 2);
    ctx.fill();

    // Window frame & mullions
    ctx.strokeStyle = '#C9C0B4';
    ctx.lineWidth = 8;
    roundRectPath(ctx, winX, winY, winW, winH, 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.stroke();

    // Hanging warm pendant lamp
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h * 0.11);
    ctx.stroke();

    ctx.fillStyle = '#E8C49A';
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h * 0.16);
    ctx.lineTo(w * 0.55, h * 0.16);
    ctx.lineTo(w * 0.525, h * 0.11);
    ctx.lineTo(w * 0.475, h * 0.11);
    ctx.closePath();
    ctx.fill();

    // Warm light cone
    const lampGlow = ctx.createRadialGradient(w * 0.5, h * 0.17, 10, w * 0.5, h * 0.35, 240);
    lampGlow.addColorStop(0, 'rgba(255, 232, 185, 0.34)');
    lampGlow.addColorStop(1, 'rgba(255, 232, 185, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.32, 240, 0, Math.PI * 2);
    ctx.fill();

    if (theme === 'dorm') {
      // Cozy bookshelf on left
      ctx.fillStyle = '#D7C7B2';
      roundRectPath(ctx, w * 0.05, h * 0.18, w * 0.16, h * 0.38, 8);
      ctx.fill();
      const bookColors = ['#6D8EA0', '#B67B7B', '#7B9B87', '#D3A868', '#5E6B84'];
      for (let row = 0; row < 2; row++) {
        const shelfY = h * (0.29 + row * 0.15);
        ctx.fillStyle = '#B9A68E';
        ctx.fillRect(w * 0.06, shelfY, w * 0.14, 6);
        for (let b = 0; b < 5; b++) {
          ctx.fillStyle = bookColors[(b + row * 2) % bookColors.length];
          roundRectPath(ctx, w * 0.068 + b * 24, shelfY - 38, 18, 38, 3);
          ctx.fill();
        }
      }
    }
  } else if (theme === 'rooftop' || theme === 'park') {
    // Soft drifting clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    const drift = (t * 8) % 160;
    for (const [cx, cy, s] of [
      [w * 0.2 + drift * 0.4, h * 0.16, 1],
      [w * 0.72 - drift * 0.25, h * 0.22, 0.85],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 34 * s, 0, Math.PI * 2);
      ctx.arc(cx + 28 * s, cy - 10 * s, 28 * s, 0, Math.PI * 2);
      ctx.arc(cx + 56 * s, cy, 30 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant campus hills / buildings
    ctx.fillStyle = cue.atmosphere === 'golden-hour' ? '#D6C6BA' : '#C7D3E0';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.quadraticCurveTo(w * 0.25, h * 0.48, w * 0.55, h * 0.58);
    ctx.quadraticCurveTo(w * 0.8, h * 0.5, w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    if (theme === 'rooftop') {
      // Rooftop railing
      ctx.strokeStyle = '#9BA5B4';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56);
      ctx.lineTo(w, h * 0.56);
      ctx.stroke();
      for (let rx = 80; rx < w; rx += 140) {
        ctx.beginPath();
        ctx.moveTo(rx, h * 0.56);
        ctx.lineTo(rx, h * 0.76);
        ctx.stroke();
      }
    } else {
      // Cherry blossom / campus foliage
      const treeColor =
        cue.atmosphere === 'golden-hour'
          ? 'rgba(235, 193, 198, 0.85)'
          : 'rgba(239, 206, 212, 0.85)';
      ctx.fillStyle = treeColor;
      ctx.beginPath();
      ctx.arc(w * 0.12, h * 0.28, 95, 0, Math.PI * 2);
      ctx.arc(w * 0.88, h * 0.26, 105, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // bus-stop
    ctx.fillStyle = '#CFD8E4';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    // Bus shelter glass frame
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    roundRectPath(ctx, w * 0.16, h * 0.16, w * 0.68, h * 0.52, 12);
    ctx.fill();
    ctx.strokeStyle = '#7E8C9E';
    ctx.lineWidth = 7;
    roundRectPath(ctx, w * 0.16, h * 0.16, w * 0.68, h * 0.52, 12);
    ctx.stroke();

    // Warm streetlamp glow
    const lamp = ctx.createRadialGradient(w * 0.12, h * 0.18, 8, w * 0.12, h * 0.18, 170);
    lamp.addColorStop(0, 'rgba(255, 224, 150, 0.6)');
    lamp.addColorStop(1, 'rgba(255, 224, 150, 0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(w * 0.12, h * 0.18, 170, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft rain particles if soft-rain
  if (cue.atmosphere === 'soft-rain') {
    ctx.strokeStyle = 'rgba(130, 155, 185, 0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      const rx = ((seededNoise(i * 3.1) * w + t * 45) % w);
      const ry = ((seededNoise(i * 7.3) * h + t * 280) % (h * 0.72));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
      ctx.stroke();
    }
  }

  // Foreground wooden table / bench edge (grounds the two characters)
  ctx.fillStyle = scene.style === 'clay' ? '#C9A886' : '#D5B895';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
  ctx.fillStyle = 'rgba(120, 90, 60, 0.14)';
  ctx.fillRect(0, h * 0.74, w, 8);
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  prop: BeatAnimationCue['prop'],
  t: number,
  style: VisualStyle,
) {
  const cx = w * 0.5;
  const cy = h * 0.74;
  const outline = style === 'clay' ? 'rgba(60,50,40,0.2)' : '#2B3240';

  if (prop === 'coffee-cup') {
    // Two cozy ceramic mugs on table
    for (const offset of [-38, 38]) {
      ctx.fillStyle = offset < 0 ? '#FFFFFF' : '#E7EEF5';
      ctx.strokeStyle = outline;
      ctx.lineWidth = style === '2d' ? 3 : 2;
      roundRectPath(ctx, cx + offset - 18, cy - 34, 36, 36, 8);
      ctx.fill();
      if (style !== 'clay') ctx.stroke();

      // Gentle steam wisps
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const sway = Math.sin(t * 2.5 + offset) * 5;
      ctx.moveTo(cx + offset, cy - 42);
      ctx.quadraticCurveTo(cx + offset + sway, cy - 58, cx + offset - sway * 0.5, cy - 72);
      ctx.stroke();
    }
  } else if (prop === 'notebook' || prop === 'laptop') {
    ctx.fillStyle = prop === 'laptop' ? '#D6DCE6' : '#FBF8F1';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, cx - 54, cy - 18, 108, 22, 5);
    ctx.fill();
    if (style !== 'clay') ctx.stroke();

    if (prop === 'laptop') {
      ctx.fillStyle = '#4B5565';
      roundRectPath(ctx, cx - 48, cy - 68, 96, 54, 6);
      ctx.fill();
      ctx.fillStyle = '#E8F0FE';
      roundRectPath(ctx, cx - 42, cy - 62, 84, 42, 4);
      ctx.fill();
    }
  } else if (prop === 'plant') {
    ctx.fillStyle = '#C98A6B';
    roundRectPath(ctx, cx - 22, cy - 34, 44, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#6A9C78';
    ctx.beginPath();
    ctx.ellipse(cx - 12, cy - 48, 12, 20, -0.4, 0, Math.PI * 2);
    ctx.ellipse(cx + 12, cy - 48, 12, 20, 0.4, 0, Math.PI * 2);
    ctx.ellipse(cx, cy - 56, 10, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'umbrella') {
    ctx.strokeStyle = '#53687E';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy - 62);
    ctx.stroke();
    ctx.fillStyle = '#6D88AD';
    ctx.beginPath();
    ctx.arc(cx, cy - 62, 32, Math.PI, 0);
    ctx.fill();
  }
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  char: CharacterProfile,
  x: number,
  y: number,
  facing: 1 | -1,
  style: VisualStyle,
  mood: BeatAnimationCue['mood'],
  pose: string,
  isSpeaking: boolean,
  mouthOpen: number,
  t: number,
) {
  ctx.save();
  // Gentle breathing motion
  const breathY = Math.sin(t * 2.2 + (char.id === 'A' ? 0 : 1.4)) * 3.5;
  const nodY =
    pose === 'nodding' || pose === 'encouraging-nod'
      ? Math.sin(t * 5.0) * 4
      : 0;
  ctx.translate(x, y + breathY);

  const outlineColor =
    style === 'watercolor'
      ? '#4A423B'
      : style === 'clay'
      ? 'rgba(40, 35, 30, 0.14)'
      : '#252B37';
  const strokeW = style === '2d' ? 3.5 : style === 'watercolor' ? 2.4 : 1.5;

  // Clay shadow helper
  const applyClayShading = (cx: number, cy: number, r: number) => {
    if (style !== 'clay') return;
    const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g;
    ctx.fill();
  };

  // Torso / Locked Outfit
  ctx.fillStyle = char.primaryColor;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = strokeW;
  ctx.beginPath();
  ctx.moveTo(-78, 175);
  ctx.quadraticCurveTo(-75, 62, 0, 56);
  ctx.quadraticCurveTo(75, 62, 78, 175);
  ctx.closePath();
  ctx.fill();
  applyClayShading(0, 115, 90);
  if (style !== 'clay') ctx.stroke();

  // Secondary collar / inner tee / cardigan detail
  ctx.fillStyle = char.secondaryColor;
  if (char.topStyle === 'cardigan' || char.topStyle === 'jacket') {
    ctx.beginPath();
    ctx.moveTo(-26, 60);
    ctx.lineTo(0, 118);
    ctx.lineTo(26, 60);
    ctx.closePath();
    ctx.fill();
  } else if (char.topStyle === 'hoodie') {
    // Hoodie hood rim + drawstrings
    ctx.beginPath();
    ctx.ellipse(0, 66, 38, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = char.secondaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 74);
    ctx.lineTo(-14, 112);
    ctx.moveTo(12, 74);
    ctx.lineTo(14, 112);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 62, 28, 10, 0, 0, Math.PI);
    ctx.fill();
  }

  // Expressive gesture arm
  const armWave =
    pose === 'celebrating' || pose === 'thumbs-up'
      ? Math.sin(t * 5) * 6
      : pose === 'talking-hands'
      ? Math.sin(t * 4) * 8
      : 0;
  if (
    pose === 'thumbs-up' ||
    pose === 'celebrating' ||
    pose === 'talking-hands' ||
    pose === 'fidgeting'
  ) {
    ctx.save();
    ctx.translate(facing * 52, 112 + armWave);
    ctx.fillStyle = char.primaryColor;
    roundRectPath(ctx, -15, -36, 30, 56, 14);
    ctx.fill();
    if (style !== 'clay') {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
    }
    // Hand
    ctx.fillStyle = char.skinTone;
    ctx.beginPath();
    ctx.arc(0, -40, 14, 0, Math.PI * 2);
    ctx.fill();
    if (pose === 'thumbs-up') {
      roundRectPath(ctx, -4, -62, 9, 20, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  // Neck
  ctx.fillStyle = char.skinTone;
  roundRectPath(ctx, -16, 26, 32, 42, 12);
  ctx.fill();

  // Head group (nods subtly)
  ctx.save();
  ctx.translate(0, nodY);

  // Back hair layer for bob-cut / ponytail
  ctx.fillStyle = char.hairColor;
  if (char.hairStyle === 'bob-cut') {
    roundRectPath(ctx, -58, -64, 116, 104, 44);
    ctx.fill();
  } else if (char.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(-facing * 52, -16, 22, 46, facing * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Face
  ctx.fillStyle = char.skinTone;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = strokeW;
  ctx.beginPath();
  ctx.ellipse(0, -14, 50, 55, 0, 0, Math.PI * 2);
  ctx.fill();
  applyClayShading(0, -18, 60);
  if (style !== 'clay') ctx.stroke();

  // Warm cheek blush
  ctx.fillStyle =
    mood === 'joyful' || mood === 'warm'
      ? 'rgba(235, 138, 138, 0.34)'
      : 'rgba(235, 155, 155, 0.2)';
  ctx.beginPath();
  ctx.ellipse(-26, 4, 10, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(26, 4, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (blinking every ~3.5s)
  const blinkCycle = (t + (char.id === 'A' ? 0.4 : 1.9)) % 3.6;
  const isBlinking = blinkCycle > 3.45;
  const eyeXOffset = facing * 4;

  ctx.fillStyle = '#222630';
  ctx.strokeStyle = '#222630';
  ctx.lineWidth = 3;

  for (const ex of [-18 + eyeXOffset, 18 + eyeXOffset]) {
    if (isBlinking || (mood === 'joyful' && pose === 'celebrating')) {
      ctx.beginPath();
      ctx.arc(ex, -14, 6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, -14, 5.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eye catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 1.5, -16.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222630';
    }
  }

  // Eyebrows based on mood
  ctx.strokeStyle = char.hairColor;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const browTilt =
    mood === 'nervous' || mood === 'stressed'
      ? -4
      : mood === 'determined'
      ? 3
      : 0;
  ctx.beginPath();
  ctx.moveTo(-26 + eyeXOffset, -28 - browTilt);
  ctx.lineTo(-10 + eyeXOffset, -30 + browTilt * 0.4);
  ctx.moveTo(10 + eyeXOffset, -30 + browTilt * 0.4);
  ctx.lineTo(26 + eyeXOffset, -28 - browTilt);
  ctx.stroke();

  // Glasses (if enabled for character continuity)
  if (char.glasses) {
    ctx.strokeStyle = '#3B4252';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-18 + eyeXOffset, -14, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18 + eyeXOffset, -14, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-5 + eyeXOffset, -14);
    ctx.lineTo(5 + eyeXOffset, -14);
    ctx.stroke();
  }

  // Mouth (lip-synced to actual TTS audio!)
  const mouthY = 16;
  const mouthX = facing * 3;
  if (isSpeaking && mouthOpen > 0.08) {
    const openH = Math.min(13, 3 + mouthOpen * 12);
    ctx.fillStyle = '#9E4747';
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY, 9, openH, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'nervous' || mood === 'stressed') {
    ctx.strokeStyle = '#6A4742';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(mouthX - 10, mouthY + 2);
    ctx.quadraticCurveTo(mouthX, mouthY - 3, mouthX + 10, mouthY + 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#6A4742';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 3, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Front Hair Bangs
  ctx.fillStyle = char.hairColor;
  ctx.beginPath();
  if (char.hairStyle === 'messy-part') {
    ctx.arc(0, -34, 52, Math.PI, 0);
    ctx.lineTo(44, -22);
    ctx.quadraticCurveTo(18, -42, -4, -24);
    ctx.quadraticCurveTo(-24, -44, -48, -22);
    ctx.closePath();
  } else if (char.hairStyle === 'bob-cut') {
    ctx.arc(0, -34, 53, Math.PI, 0);
    ctx.lineTo(48, -18);
    ctx.quadraticCurveTo(22, -32, 0, -24);
    ctx.quadraticCurveTo(-22, -32, -48, -18);
    ctx.closePath();
  } else {
    ctx.arc(0, -34, 52, Math.PI, 0);
    ctx.quadraticCurveTo(14, -36, -12, -26);
    ctx.quadraticCurveTo(-36, -34, -50, -18);
    ctx.closePath();
  }
  ctx.fill();

  // Nervous sweat drop for nervous/stressed mood
  if (mood === 'nervous' && isSpeaking) {
    ctx.fillStyle = '#99C9F2';
    ctx.beginPath();
    ctx.moveTo(42, -28);
    ctx.quadraticCurveTo(50, -16, 42, -12);
    ctx.quadraticCurveTo(34, -16, 42, -28);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

function drawStylePostProcess(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: VisualStyle,
  t: number,
) {
  if (style === 'watercolor') {
    // Subtle warm paper edge vignette
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
    vg.addColorStop(0, 'rgba(255, 255, 255, 0)');
    vg.addColorStop(1, 'rgba(218, 206, 188, 0.25)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'live-action') {
    // Soft bokeh circles + warm 35mm vignette
    const bokehSpots = [
      [w * 0.14, h * 0.2, 24],
      [w * 0.85, h * 0.18, 30],
      [w * 0.76, h * 0.36, 18],
    ];
    for (const [bx, by, br] of bokehSpots) {
      ctx.fillStyle = 'rgba(255, 244, 214, 0.24)';
      ctx.beginPath();
      ctx.arc(bx + Math.sin(t * 0.8 + bx) * 4, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(18, 22, 30, 0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'clay') {
    // Warm miniature studio rim vignette
    const vg = ctx.createRadialGradient(w / 2, h * 0.42, w * 0.22, w / 2, h * 0.5, w * 0.7);
    vg.addColorStop(0, 'rgba(255, 252, 246, 0)');
    vg.addColorStop(1, 'rgba(65, 55, 45, 0.18)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawBurnedInSubtitles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  subtitles: SubtitleCue[],
  beatLocalTime: number,
) {
  const activeCue = subtitles.find(
    (s) => beatLocalTime >= s.startOffset && beatLocalTime <= s.endOffset,
  );
  if (!activeCue || activeCue.lines.length === 0) return;

  // Measured bottom gradient scrim for guaranteed 4.5:1+ contrast
  const scrim = ctx.createLinearGradient(0, h * 0.72, 0, h);
  scrim.addColorStop(0, 'rgba(15, 20, 30, 0)');
  scrim.addColorStop(1, 'rgba(15, 20, 30, 0.68)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  const lines = activeCue.lines.slice(0, 2); // Strictly max 2 lines
  const fontSize = Math.round(h * 0.047); // ~34px on 720p
  const lineHeight = fontSize * 1.28;
  const bottomMargin = h * 0.065;
  const startY = h - bottomMargin - (lines.length - 1) * lineHeight;

  ctx.save();
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  lines.forEach((line, i) => {
    const y = startY + i * lineHeight;
    // Crisp dark outline + soft drop shadow for bold white legibility
    ctx.strokeStyle = 'rgba(12, 16, 24, 0.9)';
    ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.18));
    ctx.strokeText(line, w / 2, y);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line, w / 2, y);
  });
  ctx.restore();
}

export function renderSceneFrame({
  ctx,
  width,
  height,
  scene,
  beat,
  beatLocalTime,
  subtitles,
  audioAmplitude,
  isSpeaking,
  showEndCredit = false,
}: RenderFrameParams): void {
  // Clay style uses authentic 10fps stop-motion quantization
  const animTime =
    scene.style === 'clay'
      ? Math.floor(beatLocalTime * 10) / 10
      : beatLocalTime;

  const progress = Math.min(1, Math.max(0, animTime / Math.max(beat.duration, 1)));

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Camera framing transform
  let scale = 1;
  let offsetX = 0;
  const offsetY = 0;
  const motion = beat.animationCue.cameraMotion;
  if (motion === 'slow-zoom-in') {
    scale = 1 + progress * 0.065;
  } else if (motion === 'warm-pullback') {
    scale = 1.07 - progress * 0.07;
  } else if (motion === 'gentle-pan-left') {
    scale = 1.05;
    offsetX = 18 - progress * 36;
  } else if (motion === 'gentle-pan-right') {
    scale = 1.05;
    offsetX = -18 + progress * 36;
  }

  ctx.save();
  ctx.translate(width / 2 + offsetX, height / 2 + offsetY);
  ctx.scale(scale, scale);
  ctx.translate(-width / 2, -height / 2);

  // 1. Sky & Setting
  drawAtmosphereSky(ctx, width, height, beat.animationCue, scene.style);
  drawSettingBackground(ctx, width, height, scene, beat.animationCue, animTime);

  // 2. Locked Characters (consistent outfits, hair, colors in every beat)
  const charA = scene.characters[0];
  const charB = scene.characters[1];

  const isASpeaker = beat.speakerId === 'A';
  const charAPose = isASpeaker
    ? beat.animationCue.speakerPose
    : beat.animationCue.listenerPose;
  const charBPose = !isASpeaker
    ? beat.animationCue.speakerPose
    : beat.animationCue.listenerPose;

  const synthMouth =
    isSpeaking
      ? Math.max(audioAmplitude, 0.25 + 0.45 * Math.abs(Math.sin(animTime * 11.5)))
      : 0;

  drawCharacter(
    ctx,
    charA,
    width * 0.3,
    height * 0.52,
    1,
    scene.style,
    beat.animationCue.mood,
    charAPose,
    isASpeaker && isSpeaking,
    isASpeaker ? synthMouth : 0,
    animTime,
  );

  drawCharacter(
    ctx,
    charB,
    width * 0.7,
    height * 0.52,
    -1,
    scene.style,
    beat.animationCue.mood,
    charBPose,
    !isASpeaker && isSpeaking,
    !isASpeaker ? synthMouth : 0,
    animTime,
  );

  // 3. Foreground Table Prop
  drawProp(ctx, width, height, beat.animationCue.prop, animTime, scene.style);

  // 4. Style Lighting & Grain
  drawStylePostProcess(ctx, width, height, scene.style, animTime);

  ctx.restore();

  // 5. Top-left subtle beat stamp during preview / crisp burned-in subtitles at bottom
  drawBurnedInSubtitles(ctx, width, height, subtitles, beatLocalTime);

  // 6. Optional end credit pill-free bar in final 1.2s of video export
  if (showEndCredit) {
    const creditName = scene.creatorName.trim() || 'Student Creator';
    ctx.save();
    ctx.fillStyle = 'rgba(20, 25, 36, 0.78)';
    ctx.fillRect(0, 0, width, 54);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Made with Google AI Studio · Script by ${creditName}`, width / 2, 27);
    ctx.restore();
  }

  ctx.restore();
}
