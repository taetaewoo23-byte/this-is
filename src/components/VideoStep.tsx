import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import type { BeatMedia, SceneConfig, StoryboardBeat } from '../types.ts';
import { STYLE_OPTIONS } from '../data/presets.ts';
import { CinemaPlayer } from './CinemaPlayer.tsx';

interface VideoStepProps {
  scene: SceneConfig;
  beats: StoryboardBeat[];
  mediaByBeat: Record<number, BeatMedia>;
  onRetryBeat: (beatNumber: 1 | 2 | 3 | 4) => void;
  onRegenerateAll: () => void;
  onBack: () => void;
  onNext: () => void;
}

export function VideoStep({
  scene,
  beats,
  mediaByBeat,
  onRetryBeat,
  onRegenerateAll,
  onBack,
  onNext,
}: VideoStepProps) {
  const [previewScope, setPreviewScope] = useState<'all' | 1 | 2 | 3 | 4>('all');

  const readyCount = beats.filter((b) => mediaByBeat[b.beatNumber]?.status === 'ready').length;
  const isGeneratingAny = beats.some(
    (b) => mediaByBeat[b.beatNumber]?.status === 'generating',
  );
  const allReady = readyCount === 4;
  const styleLabel =
    STYLE_OPTIONS.find((s) => s.id === scene.style)?.label ?? scene.style;

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#3B5BDB]">
            Step 4 of 5 · Beat Clips & 30-Second Assembly
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1B2230]">
            Preview all 4 beats in {styleLabel}.
          </h1>
          <p className="text-base text-[#5A6475]">
            {scene.characters[0].name} and {scene.characters[1].name} keep the same outfits, colors, natural English voice, and word-for-word white bold subtitles across every beat.
          </p>
        </div>

        <button
          type="button"
          disabled={isGeneratingAny}
          onClick={onRegenerateAll}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#DCE1EA] hover:bg-[#F2F4F8] disabled:opacity-50 text-sm font-semibold text-[#1B2230] flex items-center gap-2 self-start lg:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isGeneratingAny ? 'animate-spin' : ''}`} />
          <span>Rebuild All Clips</span>
        </button>
      </div>

      {/* Main Layout: Cinema Stage + 4 Beat Status Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Segmented Scope Selector: Play all 4 in order OR inspect a single beat */}
          <div className="flex items-center gap-1.5 p-1.5 bg-[#EAECEF] rounded-2xl overflow-x-auto">
            <button
              type="button"
              onClick={() => setPreviewScope('all')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                previewScope === 'all'
                  ? 'bg-white text-[#3B5BDB] shadow-xs'
                  : 'text-[#5A6475] hover:text-[#1B2230]'
              }`}
            >
              All 4 Beats (0–30s)
            </button>
            {beats.map((b) => (
              <button
                key={b.beatNumber}
                type="button"
                onClick={() => setPreviewScope(b.beatNumber)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  previewScope === b.beatNumber
                    ? 'bg-white text-[#3B5BDB] shadow-xs font-semibold'
                    : 'text-[#5A6475] hover:text-[#1B2230]'
                }`}
              >
                Beat {b.beatNumber} · {b.role}
              </button>
            ))}
          </div>

          {allReady ? (
            <CinemaPlayer
              scene={scene}
              beats={beats}
              mediaByBeat={mediaByBeat}
              singleBeatOnly={previewScope === 'all' ? undefined : previewScope}
            />
          ) : (
            <div className="rounded-3xl bg-white border border-[#E4E7EC] aspect-video flex flex-col items-center justify-center p-8 text-center gap-4">
              <Loader2 className="w-10 h-10 text-[#3B5BDB] animate-spin" />
              <div className="space-y-1">
                <p className="font-display text-xl font-bold text-[#1B2230]">
                  Generating natural English voices & beat animations...
                </p>
                <p className="text-base text-[#5A6475] font-mono-tabular">
                  {readyCount} / 4 beat clips ready
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Beat-by-Beat Clip Checklist */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF0F4]">
              <h2 className="font-display text-lg font-bold text-[#1B2230]">4 Beat Clips</h2>
              <span className="font-mono-tabular text-sm font-semibold text-[#5A6475]">
                {readyCount} / 4 ready
              </span>
            </div>

            <div className="divide-y divide-[#EEF0F4]">
              {beats.map((beat) => {
                const media = mediaByBeat[beat.beatNumber];
                const status = media?.status ?? 'idle';
                const speakerName =
                  beat.speakerId === 'A'
                    ? scene.characters[0].name
                    : scene.characters[1].name;

                return (
                  <div key={beat.beatNumber} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewScope(beat.beatNumber)}
                        className="text-left group"
                      >
                        <span className="font-display text-sm font-bold text-[#1B2230] group-hover:text-[#3B5BDB]">
                          Beat {beat.beatNumber} · {beat.role}
                        </span>
                        <span className="block text-xs text-[#5A6475] font-mono-tabular">
                          {beat.startTime}–{beat.endTime}s · {speakerName}
                        </span>
                      </button>

                      {status === 'ready' && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-[#0D9488]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Ready</span>
                        </span>
                      )}
                      {status === 'generating' && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-[#3B5BDB]">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Voicing...</span>
                        </span>
                      )}
                      {status === 'error' && (
                        <button
                          type="button"
                          onClick={() => onRetryBeat(beat.beatNumber)}
                          className="min-h-[36px] px-3 py-1 rounded-lg bg-[#FEF2F2] text-[#DC2626] text-xs font-semibold flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-[#4B5565] line-clamp-2 leading-snug">
                      “{beat.englishLine}”
                    </p>

                    {status === 'error' && media?.error && (
                      <p className="text-xs text-[#DC2626]">{media.error}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-xl bg-white border border-[#DCE1EA] hover:bg-[#F2F4F8] text-[#1B2230] font-semibold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Storyboard</span>
        </button>

        <button
          type="button"
          disabled={!allReady}
          onClick={onNext}
          className="min-h-[52px] px-7 py-3.5 rounded-xl bg-[#3B5BDB] hover:bg-[#324EC4] disabled:bg-[#CBD2DF] text-white font-semibold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Continue to Final Screen</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
}
