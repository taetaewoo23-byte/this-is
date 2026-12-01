import { Plus, Trash2, ArrowRight, Film } from 'lucide-react';
import type { ExpressionItem } from '../types.ts';
import { MOVIE_PACKS, type MoviePack } from '../data/presets.ts';

interface ExpressionsStepProps {
  expressions: ExpressionItem[];
  activePackId: string | null;
  onChangeExpressions: (items: ExpressionItem[]) => void;
  onSelectPack: (pack: MoviePack) => void;
  onNext: () => void;
}

export function ExpressionsStep({
  expressions,
  activePackId,
  onChangeExpressions,
  onSelectPack,
  onNext,
}: ExpressionsStepProps) {
  const filledCount = expressions.filter((e) => e.text.trim().length > 0).length;
  const canProceed = filledCount >= 5;
  const activePack = MOVIE_PACKS.find((p) => p.id === activePackId);

  const handleUpdate = (id: string, field: 'text' | 'meaning', value: string) => {
    onChangeExpressions(
      expressions.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const handleAdd = () => {
    onChangeExpressions([
      ...expressions,
      { id: `expr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: '', meaning: '' },
    ]);
  };

  const handleRemove = (id: string) => {
    if (expressions.length <= 5) {
      // Keep at least 5 fields visible; clear contents instead
      onChangeExpressions(
        expressions.map((item) => (item.id === id ? { ...item, text: '', meaning: '' } : item)),
      );
      return;
    }
    onChangeExpressions(expressions.filter((item) => item.id !== id));
  };

  const handleClearAll = () => {
    onChangeExpressions(
      Array.from({ length: 5 }, (_, idx) => ({
        id: `blank-${idx}-${Date.now()}`,
        text: '',
        meaning: '',
      })),
    );
  };

  const fillBonusSuggestion = () => {
    if (!activePack?.bonusSuggestion) return;
    const emptyIdx = expressions.findIndex((e) => e.text.trim().length === 0);
    if (emptyIdx !== -1) {
      const updated = [...expressions];
      updated[emptyIdx] = {
        ...updated[emptyIdx],
        text: activePack.bonusSuggestion.text,
        meaning: activePack.bonusSuggestion.meaning,
      };
      onChangeExpressions(updated);
    } else {
      onChangeExpressions([
        ...expressions,
        {
          id: `bonus-${Date.now()}`,
          text: activePack.bonusSuggestion.text,
          meaning: activePack.bonusSuggestion.meaning,
        },
      ]);
    }
  };

  return (
    <section className="space-y-8">
      {/* Intro Header */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-[#3B5BDB]">
          Step 1 of 5 · Expression Notebook
        </p>
        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1B2230] max-w-2xl">
          Turn movie expressions into your own 30-second animated short.
        </h1>
        <p className="text-base sm:text-lg text-[#5A6475] max-w-2xl leading-relaxed">
          Enter at least 5 English expressions you want to practice, or load a movie study set below. Every phrase will appear verbatim in your story.
        </p>
      </div>

      {/* Quick-Load Movie Study Sets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#1B2230]">Movie Expression Sets</h2>
          <button
            type="button"
            onClick={handleClearAll}
            className="text-sm font-medium text-[#5A6475] hover:text-[#1B2230] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
          >
            Clear all fields
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {MOVIE_PACKS.map((pack) => {
            const isSelected = activePackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => onSelectPack(pack)}
                className={`text-left p-5 rounded-2xl border transition-all min-h-[112px] flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#EEF2FF] border-[#3B5BDB] shadow-xs'
                    : 'bg-white border-[#E4E7EC] hover:border-[#BFC8D8]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold text-[#1B2230]">
                      {pack.title}
                    </span>
                    <Film className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#3B5BDB]' : 'text-[#7C8698]'}`} />
                  </div>
                  <p className="text-xs font-medium text-[#5A6475]">{pack.koreanTag}</p>
                </div>
                <p className="text-sm text-[#4B5565] leading-snug">{pack.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Expression Fields */}
      <div className="rounded-3xl bg-white border border-[#E4E7EC] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#EEF0F4]">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#1B2230]">
              Your Expressions
            </h2>
            <p className="text-sm text-[#5A6475]">
              Exact wording you type here will be spoken and highlighted in the script.
            </p>
          </div>
          <span
            className={`font-mono-tabular text-sm font-semibold ${
              canProceed ? 'text-[#0D9488]' : 'text-[#5A6475]'
            }`}
          >
            {filledCount} / 5 min ready
          </span>
        </div>

        {/* Bonus suggestion helper when Notting Hill or Minari (4 expressions) leaves 5th blank */}
        {activePack?.bonusSuggestion && !canProceed && (
          <div className="rounded-2xl bg-[#F4F6FB] border border-[#DDE3F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#364152]">
              <strong>{activePack.title}</strong> includes 4 core expressions. Type a 5th expression below or use a suggested everyday phrase:
            </p>
            <button
              type="button"
              onClick={fillBonusSuggestion}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#CBD4E6] hover:border-[#3B5BDB] text-sm font-semibold text-[#3B5BDB] whitespace-nowrap shrink-0"
            >
              + Add "{activePack.bonusSuggestion.text}"
            </button>
          </div>
        )}

        <div className="divide-y divide-[#EEF0F4]">
          {expressions.map((expr, index) => (
            <div
              key={expr.id}
              className="py-4 first:pt-2 last:pb-2 flex flex-col sm:flex-row sm:items-center gap-3"
            >
              <span className="font-mono-tabular text-sm font-semibold text-[#7C8698] w-7 shrink-0">
                {String(index + 1).padStart(2, '0')}
              </span>

              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block">
                  <span className="sr-only">English expression {index + 1}</span>
                  <input
                    type="text"
                    value={expr.text}
                    onChange={(e) => handleUpdate(expr.id, 'text', e.target.value)}
                    placeholder="English expression (e.g. You've got this.)"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base sm:text-lg font-medium text-[#1B2230] placeholder:text-[#9AA5B8]"
                  />
                </label>

                <label className="block">
                  <span className="sr-only">Korean meaning {index + 1}</span>
                  <input
                    type="text"
                    value={expr.meaning}
                    onChange={(e) => handleUpdate(expr.id, 'meaning', e.target.value)}
                    placeholder="한국어 뜻 (선택 · 예: 넌 할 수 있어)"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-base text-[#4B5565] placeholder:text-[#9AA5B8]"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => handleRemove(expr.id)}
                aria-label={`Clear or remove expression ${index + 1}`}
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#7C8698] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors self-end sm:self-center shrink-0"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          ))}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleAdd}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#F2F4F8] hover:bg-[#E6EAF2] text-[#1B2230] font-semibold text-base flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>Add Expression</span>
          </button>

          <button
            type="button"
            disabled={!canProceed}
            onClick={onNext}
            className={`min-h-[52px] px-7 py-3.5 rounded-xl font-semibold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 ${
              canProceed
                ? 'bg-[#3B5BDB] hover:bg-[#324EC4] text-white shadow-sm'
                : 'bg-[#E4E7EC] text-[#8B95A7] cursor-not-allowed'
            }`}
          >
            <span>Continue to Scene & Style</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
