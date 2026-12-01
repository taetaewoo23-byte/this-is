import type { BeatMedia, SceneConfig, StoryboardBeat } from '../types.ts';
import { renderSceneFrame } from './cinemaRenderer.ts';

export interface ExportProgress {
  elapsedSeconds: number;
  totalSeconds: number;
  percent: number;
}

/**
 * Exports the complete 30-second animated short film (4 beats in sequence,
 * natural English TTS voiceover, and burned-in white bold subtitles) as a
 * downloadable video file using MediaRecorder + Web Audio mixing.
 */
export async function exportFullVideo(
  scene: SceneConfig,
  beats: StoryboardBeat[],
  mediaByBeat: Record<number, BeatMedia>,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal,
): Promise<{ blob: Blob; extension: string }> {
  const width = 1280;
  const height = 720;
  const totalDuration = 30;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize video canvas.');
  }

  const audioCtx = new AudioContext();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  // Decode all 4 beat WAV tracks upfront
  const decodedBuffers: Record<number, AudioBuffer> = {};
  for (const beat of beats) {
    const media = mediaByBeat[beat.beatNumber];
    if (media?.audioDataUrl) {
      const resp = await fetch(media.audioDataUrl);
      const arrBuf = await resp.arrayBuffer();
      decodedBuffers[beat.beatNumber] = await audioCtx.decodeAudioData(arrBuf);
    }
  }

  const dest = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  analyser.connect(dest);

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = chosenMime
    ? new MediaRecorder(combinedStream, { mimeType: chosenMime, videoBitsPerSecond: 3_500_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  // Schedule all 4 TTS tracks at exact beat start offsets
  const baseAudioTime = audioCtx.currentTime + 0.08;
  const activeSources: AudioBufferSourceNode[] = [];
  for (const beat of beats) {
    const buf = decodedBuffers[beat.beatNumber];
    if (buf) {
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(analyser);
      src.start(baseAudioTime + beat.startTime + 0.12);
      activeSources.push(src);
    }
  }

  const freqData = new Uint8Array(analyser.frequencyBinCount);

  return new Promise<{ blob: Blob; extension: string }>((resolve, reject) => {
    let rafId = 0;
    const startPerf = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      activeSources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignore already stopped
        }
      });
      audioCtx.close().catch(() => {});
    };

    if (signal) {
      signal.addEventListener('abort', () => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        cleanup();
        reject(new Error('Export cancelled.'));
      });
    }

    recorder.onstop = () => {
      cleanup();
      const mimeType = recorder.mimeType || chosenMime || 'video/webm';
      const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: mimeType });
      resolve({ blob, extension });
    };

    recorder.onerror = () => {
      cleanup();
      reject(new Error('Video recording failed.'));
    };

    recorder.start(250);

    const tick = () => {
      if (signal?.aborted) return;

      const elapsed = (performance.now() - startPerf) / 1000;
      const clamped = Math.min(totalDuration, elapsed);

      const currentBeat =
        beats.find((b) => clamped >= b.startTime && clamped < b.endTime) ||
        beats[beats.length - 1];
      const beatLocalTime = Math.max(0, clamped - currentBeat.startTime);
      const media = mediaByBeat[currentBeat.beatNumber];
      const subtitles = media?.subtitles ?? [];
      const spokenEnd = (media?.audioDuration ?? 4.5) + 0.15;
      const isSpeaking = beatLocalTime >= 0.12 && beatLocalTime <= spokenEnd;

      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += freqData[i];
      const amplitude = Math.min(1, sum / (24 * 140));

      renderSceneFrame({
        ctx,
        width,
        height,
        scene,
        beat: currentBeat,
        beatLocalTime,
        globalTime: clamped,
        subtitles,
        audioAmplitude: amplitude,
        isSpeaking,
        showEndCredit: clamped >= 28.2,
      });

      onProgress({
        elapsedSeconds: clamped,
        totalSeconds: totalDuration,
        percent: Math.round((clamped / totalDuration) * 100),
      });

      if (elapsed >= totalDuration) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
