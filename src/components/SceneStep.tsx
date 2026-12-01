import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import type { CharacterProfile, SceneConfig, VisualStyle } from '../types.ts';
import {
  OUTFIT_PALETTES,
  PLACE_PRESETS,
  SITUATION_PRESETS,
  STYLE_OPTIONS,
} from '../data/presets.ts';
import { CharacterPreviewCard } from './CharacterPreviewSvg.tsx';

interface SceneStepProps {
  scene: SceneConfig;
  isGenerating: boolean;
  error: string | null;
  onChangeScene: (next: SceneConfig) => void;
  onBack: () => void;
  onGenerateStoryboard: () => void;
}

function StyleThumbnail({ style }: { style: VisualStyle }) {
  if (style === '2d') {
    return (
      <svg viewBox="0 0 120 72" className="w-full h-24 rounded-xl bg-[#E9F1FA] border border-[#D8E2F0]">
        <circle cx="92" cy="20" r="10" fill="#FDE68A" stroke="#252B37" strokeWidth="2" />
        <path d="M0 54 Q40 42 80 52 T120 48 L120 72 L0 72 Z" fill="#A5C9B8" stroke="#252B37" strokeWidth="2" />
        <rect x="24" y="34" width="26" height="30" rx="10" fill="#5B7F74" stroke="#252B37" strokeWidth="2" />
        <circle cx="37" cy="24" r="11" fill="#F4D5BE" stroke="#252B37" strokeWidth="2" />
      </svg>
    );
  }
  if (style === 'clay') {
    return (
      <svg viewBox="0 0 120 72" className="w-full h-24 rounded-xl bg-[#EFE9E1] border border-[#DFD6C9]">
        <defs>
          <radialGradient id="clayBall" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFF7ED" />
            <stop offset="100%" stopColor="#D69E7E" />
          </radialGradient>
        </defs>
        <path d="M0 54 Q55 44 120 56 L120 72 L0 72 Z" fill="#C9A886" />
        <ellipse cx="42" cy="48" rx="16" ry="18" fill="#6D88AD" />
        <circle cx="42" cy="26" r="13" fill="url(#clayBall)" />
        <circle cx="84" cy="40" r="12" fill="#81A68E" />
      </svg>
    );
  }
  if (style === 'watercolor') {
    return (
      <svg viewBox="0 0 120 72" className="w-full h-24 rounded-xl bg-[#FAF6EF] border border-[#E5DEC9]">
        <circle cx="38" cy="30" r="24" fill="rgba(130, 168, 214, 0.32)" />
        <circle cx="76" cy="38" r="26" fill="rgba(226, 174, 138, 0.32)" />
        <circle cx="58" cy="56" r="22" fill="rgba(148, 186, 172, 0.28)" />
        <path d="M26 56 Q56 44 96 56" fill="none" stroke="#4A423B" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 72" className="w-full h-24 rounded-xl bg-[#273043] border border-[#38445C]">
      <circle cx="24" cy="20" r="9" fill="rgba(255, 232, 180, 0.35)" />
      <circle cx="96" cy="24" r="12" fill="rgba(255, 232, 180, 0.25)" />
      <circle cx="62" cy="32" r="7" fill="rgba(255, 255, 255, 0.2)" />
      <path d="M0 52 L120 52 L120 72 L0 72 Z" fill="#3B465E" />
      <rect x="44" y="28" width="32" height="32" rx="12" fill="#5B7F74" opacity="0.85" />
    </svg>
  );
}

export function SceneStep({
  scene,
  isGenerating,
  error,
  onChangeScene,
  onBack,
  onGenerateStoryboard,
}: SceneStepProps) {
  const updateCharacter = (idx: 0 | 1, patch: Partial<CharacterProfile>) => {
    const nextChars: [CharacterProfile, CharacterProfile] = [
      idx === 0 ? { ...scene.characters[0], ...patch } : scene.characters[0],
      idx === 1 ? { ...scene.characters[1], ...patch } : scene.characters[1],
    ];
    onChangeScene({ ...scene, characters: nextChars });
  };

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-[#3B5BDB]">
          Step 2 of 5 · Scene, Characters & Visual Style
        </p>
        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1B2230]">
          Set your stage and lock character colors.
        </h1>
        <p className="text-base sm:text-lg text-[#5A6475] max-w-2xl">
          Every beat of your 30-second video will keep these same original characters, outfits, and colors.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Place, Situation, Style */}
        <div className="lg:col-span-7 space-y-6">
          {/* Place */}
          <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#1B2230]">1. Place</h2>
            <div className="flex flex-wrap gap-2">
              {PLACE_PRESETS.map((preset) => {
                const active = scene.place === preset.label;
                return (
                  <button
                    key={preset.theme}
                    type="button"
                    onClick={() =>
                      onChangeScene({
                        ...scene,
                        place: preset.label,
                        settingTheme: preset.theme,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border transition-colors text-left ${
                      active
                        ? 'bg-[#EEF2FF] border-[#3B5BDB] text-[#364FC7]'
                        : 'bg-[#F8F9FC] border-[#DCE1EA] text-[#4B5565] hover:border-[#BFC8D8]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={scene.place}
              onChange={(e) => onChangeScene({ ...scene, place: e.target.value })}
              placeholder="Or type your own campus / everyday place..."
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base text-[#1B2230]"
            />
          </div>

          {/* Situation */}
          <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#1B2230]">2. Situation</h2>
            <div className="flex flex-wrap gap-2">
              {SITUATION_PRESETS.map((sit, i) => {
                const active = scene.situation === sit;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onChangeScene({ ...scene, situation: sit })}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border transition-colors text-left ${
                      active
                        ? 'bg-[#EEF2FF] border-[#3B5BDB] text-[#364FC7]'
                        : 'bg-[#F8F9FC] border-[#DCE1EA] text-[#4B5565] hover:border-[#BFC8D8]'
                    }`}
                  >
                    {sit}
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              value={scene.situation}
              onChange={(e) => onChangeScene({ ...scene, situation: e.target.value })}
              placeholder="Describe what happens in the 30-second scene..."
              className="w-full px-4 py-3 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base text-[#1B2230]"
            />
          </div>

          {/* Visual Style Menu */}
          <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1B2230]">3. Visual Style</h2>
              <p className="text-sm text-[#5A6475]">
                Applies uniformly across all 4 animated clips.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {STYLE_OPTIONS.map((opt) => {
                const selected = scene.style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeScene({ ...scene, style: opt.id })}
                    className={`text-left p-4 rounded-2xl border transition-all flex flex-col gap-3 ${
                      selected
                        ? 'bg-[#EEF2FF] border-[#3B5BDB] shadow-xs'
                        : 'bg-[#F8F9FC] border-[#DCE1EA] hover:border-[#BFC8D8]'
                    }`}
                  >
                    <StyleThumbnail style={opt.id} />
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-base font-bold text-[#1B2230]">
                          {opt.label}
                        </span>
                        <span className="text-xs text-[#5A6475]">{opt.koreanLabel}</span>
                      </div>
                      <p className="text-sm text-[#4B5565] leading-snug">{opt.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Locked Characters & Creator Credit */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1B2230]">
                4. Characters & Outfits
              </h2>
              <p className="text-sm text-[#5A6475]">
                Original fictional students — locked across every beat.
              </p>
            </div>

            <CharacterPreviewCard characters={scene.characters} style={scene.style} />

            {([0, 1] as const).map((idx) => {
              const char = scene.characters[idx];
              return (
                <div
                  key={char.id}
                  className="pt-4 border-t border-[#EEF0F4] space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#1B2230]">
                      Character {char.id}
                    </span>
                    <label className="flex items-center gap-2 text-sm text-[#4B5565] cursor-pointer min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={char.glasses}
                        onChange={(e) => updateCharacter(idx, { glasses: e.target.checked })}
                        className="w-4 h-4 accent-[#3B5BDB]"
                      />
                      <span>Glasses</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={char.name}
                      onChange={(e) => updateCharacter(idx, { name: e.target.value })}
                      placeholder="Name"
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base font-medium text-[#1B2230]"
                    />
                    <select
                      aria-label={`Character ${char.id} voice`}
                      value={char.voiceName}
                      onChange={(e) =>
                        updateCharacter(idx, {
                          voiceName: e.target.value as CharacterProfile['voiceName'],
                        })
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-sm text-[#1B2230]"
                    >
                      <option value="Puck">Voice: Puck (Warm Male)</option>
                      <option value="Kore">Voice: Kore (Bright Female)</option>
                      <option value="Zephyr">Voice: Zephyr (Calm Neutral)</option>
                      <option value="Charon">Voice: Charon (Deep Calm)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {OUTFIT_PALETTES.map((pal) => {
                      const active = char.primaryColor === pal.primaryColor;
                      return (
                        <button
                          key={pal.name}
                          type="button"
                          onClick={() =>
                            updateCharacter(idx, {
                              primaryColor: pal.primaryColor,
                              secondaryColor: pal.secondaryColor,
                              outfitNote: pal.note,
                            })
                          }
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition-colors ${
                            active
                              ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#364FC7]'
                              : 'border-[#DCE1EA] bg-white text-[#4B5565] hover:border-[#BFC8D8]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: pal.primaryColor }}
                          />
                          <span>{pal.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="pt-4 border-t border-[#EEF0F4] space-y-2">
              <label className="block text-sm font-semibold text-[#1B2230]">
                Your Name (for Final Credit)
              </label>
              <input
                type="text"
                value={scene.creatorName}
                onChange={(e) => onChangeScene({ ...scene, creatorName: e.target.value })}
                placeholder="e.g. Jiwon Kim"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base text-[#1B2230]"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[52px] px-5 py-3 rounded-xl bg-white border border-[#DCE1EA] hover:bg-[#F2F4F8] text-[#1B2230] font-semibold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              disabled={isGenerating || !scene.place.trim() || !scene.situation.trim()}
              onClick={onGenerateStoryboard}
              className="flex-1 min-h-[52px] px-6 py-3.5 rounded-xl bg-[#3B5BDB] hover:bg-[#324EC4] disabled:bg-[#CBD2DF] text-white font-semibold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Writing 4-Beat Script...</span>
                </>
              ) : (
                <>
                  <span>Write 4-Beat Storyboard</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
