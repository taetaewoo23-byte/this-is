import { ArrowLeft, ArrowRight, Check, AlertCircle, RefreshCw } from 'lucide-react';
import type { ExpressionItem, SceneConfig, StoryboardBeat } from '../types.ts';
import {
  countTotalBeatWords,
  countWords,
  getMissingExpressions,
  segmentLineByExpressions,
  wrapMaxTwoLines,
} from '../utils/subtitles.ts';

interface StoryboardStepProps {
  expressions: ExpressionItem[];
  scene: SceneConfig;
  beats: StoryboardBeat[];
  regeneratingBeat: number | null;
  error: string | null;
  onUpdateBeat: (beatNumber: 1 | 2 | 3 | 4, patch: Partial<StoryboardBeat>) => void;
  onRegenerateBeat: (beatNumber: 1 | 2 | 3 | 4) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StoryboardStep({
  expressions,
  scene,
  beats,
  regeneratingBeat,
  error,
  onUpdateBeat,
  onRegenerateBeat,
  onBack,
  onNext,
}: StoryboardStepProps) {
  const validExpressions = expressions.filter((e) => e.text.trim().length > 0);
  const totalWords = countTotalBeatWords(beats);
  const inWordTarget = totalWords >= 60 && totalWords <= 70;
  const missing = getMissingExpressions(beats, validExpressions);

  return (
    <section className="space-y-6">
      {/* Header & Word Budget Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#3B5BDB]">
            Step 3 of 5 · 30-Second Storyboard (4 Beats)
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1B2230]">
            Review, edit, or regenerate any beat.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm bg-white border border-[#E4E7EC] rounded-2xl px-4 py-3">
          <span className="font-mono-tabular font-semibold text-[#1B2230]">
            {totalWords} words
          </span>
          <span aria-hidden="true" className="text-[#CBD2DF]">·</span>
          <span className={inWordTarget ? 'text-[#0D9488] font-medium' : 'text-[#B45309] font-medium'}>
            {inWordTarget ? 'Within 60–70 word target' : 'Target: 60–70 words total'}
          </span>
        </div>
      </div>

      {/* Verbatim Expression Coverage Bar */}
      <div className="rounded-2xl bg-white border border-[#E4E7EC] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#1B2230]">
            Expression Coverage (Exact Typed Text)
          </h2>
          <span className="text-xs font-mono-tabular text-[#5A6475]">
            {validExpressions.length - missing.length} / {validExpressions.length} matched
          </span>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {validExpressions.map((expr) => {
            const isMissing = missing.some((m) => m.id === expr.id);
            return (
              <div key={expr.id} className="flex items-center gap-1.5">
                {isMissing ? (
                  <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
                ) : (
                  <Check className="w-4 h-4 text-[#0D9488] shrink-0" />
                )}
                <span
                  className={
                    isMissing
                      ? 'text-[#B45309] font-medium'
                      : 'text-[#1B2230] font-medium'
                  }
                >
                  {expr.text}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* 4 Beat Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {beats.map((beat) => {
          const isRegen = regeneratingBeat === beat.beatNumber;
          const beatWords = countWords(beat.englishLine);
          const segments = segmentLineByExpressions(beat.englishLine, validExpressions);
          const subtitleLines = wrapMaxTwoLines(beat.englishLine, 36).slice(0, 2);
          const speakerName =
            beat.speakerId === 'A' ? scene.characters[0].name : scene.characters[1].name;

          return (
            <article
              key={beat.beatNumber}
              className="rounded-3xl bg-white border border-[#E4E7EC] p-5 sm:p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-4">
                {/* Unboxed Metadata + Regenerate Beat Button */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EEF0F4]">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-display font-bold text-[#1B2230]">
                      Beat {beat.beatNumber}
                    </span>
                    <span aria-hidden="true" className="text-[#CBD2DF]">·</span>
                    <span className="font-mono-tabular text-[#3B5BDB] font-semibold">
                      {beat.startTime}–{beat.endTime}s
                    </span>
                    <span aria-hidden="true" className="text-[#CBD2DF]">·</span>
                    <span className="font-semibold text-[#4B5565]">{beat.role}</span>
                    <span aria-hidden="true" className="text-[#CBD2DF]">·</span>
                    <span className="font-mono-tabular text-[#5A6475]">{beatWords}w</span>
                  </div>

                  <button
                    type="button"
                    disabled={regeneratingBeat !== null}
                    onClick={() => onRegenerateBeat(beat.beatNumber)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#F2F4F8] hover:bg-[#E6EAF2] disabled:opacity-50 text-xs sm:text-sm font-semibold text-[#1B2230] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRegen ? 'animate-spin' : ''}`} />
                    <span>{isRegen ? 'Rewriting...' : 'Regenerate Beat'}</span>
                  </button>
                </div>

                {/* Speaker Selector */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#5A6475]">Speaker</span>
                  <div className="flex items-center gap-1 p-1 bg-[#F2F4F8] rounded-xl">
                    {(['A', 'B'] as const).map((id) => {
                      const char = id === 'A' ? scene.characters[0] : scene.characters[1];
                      const active = beat.speakerId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateBeat(beat.beatNumber, { speakerId: id })}
                          className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#3B5BDB] shadow-xs'
                              : 'text-[#5A6475] hover:text-[#1B2230]'
                          }`}
                        >
                          {char.name || `Speaker ${id}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scene Description */}
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#5A6475]">Scene Description</span>
                  <textarea
                    rows={2}
                    value={beat.sceneDescription}
                    onChange={(e) =>
                      onUpdateBeat(beat.beatNumber, { sceneDescription: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-sm text-[#364152] leading-relaxed"
                  />
                </label>

                {/* Spoken English Line Editor */}
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#5A6475]">
                    English Line ({speakerName})
                  </span>
                  <textarea
                    rows={2}
                    value={beat.englishLine}
                    onChange={(e) =>
                      onUpdateBeat(beat.beatNumber, { englishLine: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base font-medium text-[#1B2230] leading-relaxed"
                  />
                </label>

                {/* Expression Highlight View */}
                <div className="rounded-xl bg-[#F8F9FC] border border-[#EAECEF] px-3.5 py-2.5 space-y-1">
                  <p className="text-xs font-semibold text-[#5A6475]">Highlighted Expressions</p>
                  <p className="text-base text-[#1B2230] leading-relaxed">
                    {segments.map((seg, idx) =>
                      seg.matchedExpression ? (
                        <mark
                          key={idx}
                          className="bg-[#EEF2FF] text-[#364FC7] font-semibold px-1.5 py-0.5 rounded-md underline decoration-[#3B5BDB]/50 underline-offset-4"
                        >
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      ),
                    )}
                  </p>
                </div>

                {/* Burned-in Subtitle Line Preview (max 2 lines, bold white) */}
                <div className="rounded-xl bg-[#1F2635] px-4 py-3 text-center space-y-0.5">
                  <p className="text-[11px] font-medium text-[#9AA5B8] mb-1">
                    Subtitle Preview (word-for-word · max 2 lines)
                  </p>
                  {subtitleLines.map((line, i) => (
                    <p key={i} className="text-sm sm:text-base font-bold text-white leading-snug">
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Navigation Footer */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-xl bg-white border border-[#DCE1EA] hover:bg-[#F2F4F8] text-[#1B2230] font-semibold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Scene</span>
        </button>

        <button
          type="button"
          disabled={beats.length !== 4 || regeneratingBeat !== null}
          onClick={onNext}
          className="min-h-[52px] px-7 py-3.5 rounded-xl bg-[#3B5BDB] hover:bg-[#324EC4] disabled:bg-[#CBD2DF] text-white font-semibold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Create 30s Animated Video</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
}
