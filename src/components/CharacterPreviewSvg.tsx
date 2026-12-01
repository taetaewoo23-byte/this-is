import type { CharacterProfile, VisualStyle } from '../types.ts';

interface CharacterPreviewProps {
  characters: [CharacterProfile, CharacterProfile];
  style: VisualStyle;
}

export function CharacterPreviewCard({ characters, style }: CharacterPreviewProps) {
  return (
    <div className="rounded-2xl bg-[#EEF2F7] border border-[#E2E7F0] p-4 flex items-center justify-around gap-4">
      {characters.map((char) => (
        <div key={char.id} className="flex flex-col items-center text-center gap-2">
          <svg
            viewBox="0 0 120 120"
            className="w-24 h-24 rounded-2xl bg-white/80 border border-[#DCE2EC]"
            aria-label={`${char.name} preview`}
          >
            {/* Torso */}
            <path
              d="M 24 120 Q 26 76 60 72 Q 94 76 96 120 Z"
              fill={char.primaryColor}
              stroke={style === 'clay' ? 'none' : '#252B37'}
              strokeWidth={style === '2d' ? 2.5 : 1.5}
            />
            {/* Collar */}
            <path
              d="M 46 74 L 60 96 L 74 74 Z"
              fill={char.secondaryColor}
            />
            {/* Back hair */}
            {char.hairStyle === 'bob-cut' && (
              <rect
                x="30"
                y="18"
                width="60"
                height="56"
                rx="24"
                fill={char.hairColor}
              />
            )}
            {char.hairStyle === 'ponytail' && (
              <ellipse
                cx="30"
                cy="44"
                rx="12"
                ry="22"
                fill={char.hairColor}
              />
            )}
            {/* Head */}
            <ellipse
              cx="60"
              cy="44"
              rx="25"
              ry="28"
              fill={char.skinTone}
              stroke={style === 'clay' ? 'none' : '#252B37'}
              strokeWidth={style === '2d' ? 2.5 : 1.5}
            />
            {/* Eyes */}
            <circle cx="51" cy="44" r="2.8" fill="#222630" />
            <circle cx="69" cy="44" r="2.8" fill="#222630" />
            {/* Glasses */}
            {char.glasses && (
              <g stroke="#3B4252" strokeWidth="1.8" fill="none">
                <circle cx="51" cy="44" r="6.5" />
                <circle cx="69" cy="44" r="6.5" />
                <line x1="57.5" y1="44" x2="62.5" y2="44" />
              </g>
            )}
            {/* Smile */}
            <path
              d="M 54 56 Q 60 61 66 56"
              fill="none"
              stroke="#6A4742"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Bangs */}
            <path
              d="M 34 36 A 26 26 0 0 1 86 36 Q 70 28 56 36 Q 44 26 34 36 Z"
              fill={char.hairColor}
            />
          </svg>
          <div>
            <p className="text-sm font-semibold text-[#1B2230]">{char.name || `Speaker ${char.id}`}</p>
            <p className="text-xs text-[#5A6475] max-w-[140px] truncate">{char.outfitNote}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
