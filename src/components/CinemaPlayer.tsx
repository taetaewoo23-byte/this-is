import { useEffect, useRef, useState, useCallback } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { BeatMedia, SceneConfig, StoryboardBeat } from '../types.ts';
import { renderSceneFrame } from '../utils/cinemaRenderer.ts';

interface CinemaPlayerProps {
  scene: SceneConfig;
  beats: StoryboardBeat[];
  mediaByBeat: Record<number, BeatMedia>;
  /** When provided, limits playback preview to a single beat (1..4); otherwise plays all 4 beats in order as one 30s film */
  singleBeatOnly?: 1 | 2 | 3 | 4;
  onTimeUpdate?: (globalTime: number, activeBeat: StoryboardBeat) => void;
  showEndCreditAtEnd?: boolean;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function CinemaPlayer({
  scene,
  beats,
  mediaByBeat,
  singleBeatOnly,
  onTimeUpdate,
  showEndCreditAtEnd = false,
}: CinemaPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const decodedBuffersRef = useRef<Record<number, AudioBuffer>>({});
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playingBeatNumRef = useRef<number | null>(null);

  const targetBeats = singleBeatOnly
    ? beats.filter((b) => b.beatNumber === singleBeatOnly)
    : beats;

  const minTime = targetBeats[0]?.startTime ?? 0;
  const maxTime = targetBeats[targetBeats.length - 1]?.endTime ?? 30;
  const totalSpan = Math.max(1, maxTime - minTime);

  const [isPlaying, setIsPlaying] = useState(false);
  const [globalTime, setGlobalTime] = useState(minTime);
  const globalTimeRef = useRef(minTime);
  const isPlayingRef = useRef(false);
  const lastRafTimeRef = useRef<number>(0);

  // Decode TTS WAV buffers when media updates
  useEffect(() => {
    let cancelled = false;
    const decodeAll = async () => {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      for (const beat of targetBeats) {
        const media = mediaByBeat[beat.beatNumber];
        if (media?.audioDataUrl && !decodedBuffersRef.current[beat.beatNumber]) {
          try {
            const resp = await fetch(media.audioDataUrl);
            const buf = await resp.arrayBuffer();
            const decoded = await ctx.decodeAudioData(buf);
            if (!cancelled) {
              decodedBuffersRef.current[beat.beatNumber] = decoded;
            }
          } catch (e) {
            console.warn('Could not decode beat audio:', e);
          }
        }
      }
    };
    decodeAll();
    return () => {
      cancelled = true;
    };
  }, [mediaByBeat, targetBeats]);

  // Reset cursor when switching single-beat vs full-film
  useEffect(() => {
    stopAudioSource();
    setIsPlaying(false);
    isPlayingRef.current = false;
    globalTimeRef.current = minTime;
    setGlobalTime(minTime);
  }, [minTime, singleBeatOnly]);

  const stopAudioSource = useCallback(() => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      activeSourceRef.current = null;
    }
    playingBeatNumRef.current = null;
  }, []);

  const startBeatAudio = useCallback(
    (beat: StoryboardBeat, beatLocalOffset: number) => {
      stopAudioSource();
      const ctx = audioCtxRef.current;
      const buf = decodedBuffersRef.current[beat.beatNumber];
      if (!ctx || !buf) return;

      const audioStartInBeat = 0.12;
      const bufferOffset = Math.max(0, beatLocalOffset - audioStartInBeat);
      if (bufferOffset >= buf.duration) return;

      if (!analyserRef.current) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(analyserRef.current);

      const delay = Math.max(0, audioStartInBeat - beatLocalOffset);
      src.start(ctx.currentTime + delay, bufferOffset);
      activeSourceRef.current = src;
      playingBeatNumRef.current = beat.beatNumber;
    },
    [stopAudioSource],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAudioSource();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [stopAudioSource]);

  const drawAtTime = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const activeBeat =
        targetBeats.find((b) => timeSec >= b.startTime && timeSec < b.endTime) ||
        targetBeats[targetBeats.length - 1];
      if (!activeBeat) return;

      const beatLocalTime = Math.max(0, timeSec - activeBeat.startTime);
      const media = mediaByBeat[activeBeat.beatNumber];
      const subtitles = media?.subtitles ?? [];
      const spokenEnd = (media?.audioDuration ?? 4.5) + 0.15;
      const isSpeaking =
        isPlayingRef.current && beatLocalTime >= 0.12 && beatLocalTime <= spokenEnd;

      let amp = 0;
      if (isSpeaking && analyserRef.current) {
        const arr = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(arr);
        let sum = 0;
        for (let i = 0; i < 16; i++) sum += arr[i];
        amp = Math.min(1, sum / (16 * 130));
      }

      renderSceneFrame({
        ctx,
        width: canvas.width,
        height: canvas.height,
        scene,
        beat: activeBeat,
        beatLocalTime,
        globalTime: timeSec,
        subtitles,
        audioAmplitude: amp,
        isSpeaking,
        showEndCredit: showEndCreditAtEnd && timeSec >= 28.2,
      });

      onTimeUpdate?.(timeSec, activeBeat);
    },
    [mediaByBeat, onTimeUpdate, scene, showEndCreditAtEnd, targetBeats],
  );

  // Render static frame when paused / props update
  useEffect(() => {
    if (!isPlaying) {
      drawAtTime(globalTime);
    }
  }, [drawAtTime, globalTime, isPlaying]);

  // Animation playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    lastRafTimeRef.current = performance.now();

    const loop = (now: number) => {
      if (!isPlayingRef.current) return;
      const dt = Math.min(0.1, (now - lastRafTimeRef.current) / 1000);
      lastRafTimeRef.current = now;

      const nextTime = globalTimeRef.current + dt;
      if (nextTime >= maxTime) {
        stopAudioSource();
        isPlayingRef.current = false;
        setIsPlaying(false);
        globalTimeRef.current = maxTime;
        setGlobalTime(maxTime);
        drawAtTime(maxTime - 0.01);
        return;
      }

      globalTimeRef.current = nextTime;
      setGlobalTime(nextTime);

      const activeBeat =
        targetBeats.find((b) => nextTime >= b.startTime && nextTime < b.endTime) ||
        targetBeats[targetBeats.length - 1];
      if (activeBeat && playingBeatNumRef.current !== activeBeat.beatNumber) {
        startBeatAudio(activeBeat, Math.max(0, nextTime - activeBeat.startTime));
      }

      drawAtTime(nextTime);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [drawAtTime, isPlaying, maxTime, startBeatAudio, stopAudioSource, targetBeats]);

  const togglePlay = async () => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }

    if (isPlayingRef.current) {
      stopAudioSource();
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }

    // If at end, restart from minTime
    if (globalTimeRef.current >= maxTime - 0.05) {
      globalTimeRef.current = minTime;
      setGlobalTime(minTime);
    }

    const activeBeat =
      targetBeats.find(
        (b) => globalTimeRef.current >= b.startTime && globalTimeRef.current < b.endTime,
      ) || targetBeats[0];

    isPlayingRef.current = true;
    setIsPlaying(true);
    if (activeBeat) {
      startBeatAudio(activeBeat, Math.max(0, globalTimeRef.current - activeBeat.startTime));
    }
  };

  const seekTo = async (targetSec: number) => {
    const clamped = Math.max(minTime, Math.min(maxTime - 0.02, targetSec));
    globalTimeRef.current = clamped;
    setGlobalTime(clamped);

    if (isPlayingRef.current) {
      const activeBeat =
        targetBeats.find((b) => clamped >= b.startTime && clamped < b.endTime) ||
        targetBeats[0];
      if (activeBeat) {
        startBeatAudio(activeBeat, Math.max(0, clamped - activeBeat.startTime));
      }
    } else {
      drawAtTime(clamped);
    }
  };

  const restart = () => {
    seekTo(minTime);
    if (!isPlayingRef.current) {
      togglePlay();
    }
  };

  const activeBeat =
    targetBeats.find((b) => globalTime >= b.startTime && globalTime < b.endTime) ||
    targetBeats[targetBeats.length - 1];

  return (
    <div className="rounded-3xl bg-white border border-[#E4E7EC] overflow-hidden shadow-sm">
      {/* 16:9 Cinema Canvas Stage */}
      <div className="relative bg-[#1B2230] aspect-video w-full">
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="w-full h-full block object-contain"
        />
      </div>

      {/* Controls & Scrubbable Beat Timeline */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Timeline Scrub Bar */}
        <div className="space-y-2">
          <input
            type="range"
            aria-label="Video playback timeline"
            min={minTime}
            max={maxTime}
            step={0.05}
            value={globalTime}
            onChange={(e) => seekTo(Number(e.target.value))}
            className="w-full accent-[#3B5BDB] h-2 bg-[#E4E7EC] rounded-lg cursor-pointer"
          />
          <div className="flex items-center justify-between text-xs sm:text-sm text-[#5A6475]">
            <span className="font-mono-tabular font-medium text-[#1B2230]">
              {formatTime(globalTime - minTime)} / {formatTime(totalSpan)}
            </span>
            {activeBeat && (
              <span className="truncate">
                Beat {activeBeat.beatNumber} · {activeBeat.role} ({activeBeat.startTime}–
                {activeBeat.endTime}s)
              </span>
            )}
          </div>
        </div>

        {/* Big Touch-Friendly Playback & Beat Jump Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#3B5BDB] hover:bg-[#324EC4] text-white font-semibold text-base flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={restart}
              aria-label="Restart from beginning"
              className="min-h-[48px] min-w-[48px] px-4 py-3 rounded-xl bg-[#F2F4F8] hover:bg-[#E7EBF2] text-[#1B2230] font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          </div>

          {/* Beat Jump Segment Buttons (for full 30s playback) */}
          {!singleBeatOnly && targetBeats.length === 4 && (
            <div className="flex items-center gap-1.5 bg-[#F2F4F8] p-1 rounded-xl overflow-x-auto">
              {targetBeats.map((b) => {
                const isCurrent = activeBeat?.beatNumber === b.beatNumber;
                return (
                  <button
                    key={b.beatNumber}
                    type="button"
                    onClick={() => seekTo(b.startTime)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isCurrent
                        ? 'bg-white text-[#3B5BDB] shadow-xs font-semibold'
                        : 'text-[#5A6475] hover:text-[#1B2230]'
                    }`}
                  >
                    {b.role}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
