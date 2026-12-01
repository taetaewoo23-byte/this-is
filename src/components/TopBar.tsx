import type { StudioStep } from '../types.ts';

interface TopBarProps {
  currentStep: StudioStep;
  maxReachedIndex: number;
  onNavigate: (step: StudioStep) => void;
  onReset: () => void;
}

const STEPS: Array<{ id: StudioStep; label: string }> = [
  { id: 'expressions', label: '1. Expressions' },
  { id: 'scene', label: '2. Scene' },
  { id: 'storyboard', label: '3. Storyboard' },
  { id: 'video', label: '4. Video' },
  { id: 'final', label: '5. Final' },
];

export function TopBar({
  currentStep,
  maxReachedIndex,
  onNavigate,
  onReset,
}: TopBarProps) {
  const currentIdx = STEPS.findIndex((s) => s.id === currentStep);

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#F6F7FA]/90 backdrop-blur-md border-b border-[#E4E7EC]">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('expressions')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#1B2230] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B5BDB]"
        >
          SceneLingo
        </button>

        {/* Zone 2: Single-line Step Navigation Links */}
        <nav
          aria-label="Studio steps"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {STEPS.map((step, idx) => {
            const isActive = step.id === currentStep;
            const isReachable = idx <= maxReachedIndex;
            return (
              <button
                key={step.id}
                type="button"
                disabled={!isReachable}
                onClick={() => isReachable && onNavigate(step.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#3B5BDB] border-[#3B5BDB] font-semibold'
                    : isReachable
                    ? 'text-[#4B5565] border-transparent hover:text-[#1B2230] hover:border-[#CBD2DF]'
                    : 'text-[#9AA5B8] border-transparent cursor-not-allowed'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </nav>

        {/* Mobile compact step readout */}
        <span className="md:hidden text-xs font-medium text-[#5A6475] font-mono-tabular whitespace-nowrap shrink-0">
          Step {currentIdx + 1} / 5
        </span>

        {/* Zone 3: Single Primary Contextual Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-[#1B2230] bg-white border border-[#DCE1EA] hover:bg-[#F0F2F6] transition-colors whitespace-nowrap shrink-0"
          >
            Start Fresh
          </button>
        </div>
      </div>
    </header>
  );
}
