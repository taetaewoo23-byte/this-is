import type { CharacterProfile, ExpressionItem, SettingTheme, VisualStyle } from '../types.ts';

export interface MoviePack {
  id: string;
  title: string;
  koreanTag: string;
  description: string;
  suggestedSituation: string;
  suggestedPlace: string;
  suggestedTheme: SettingTheme;
  expressions: Array<{ text: string; meaning: string }>;
  bonusSuggestion?: { text: string; meaning: string };
}

export const MOVIE_PACKS: MoviePack[] = [
  {
    id: 'inside-out-2',
    title: 'Inside Out 2',
    koreanTag: '감정 & 응원 표현 5개',
    description: 'Calm nerves before an exam or presentation and cheer a friend on.',
    suggestedPlace: 'Sunny university campus café by the window',
    suggestedTheme: 'cafe',
    suggestedSituation: 'Two Korean university friends meeting right before a big English class presentation.',
    expressions: [
      { text: "I've got butterflies (in my stomach)", meaning: '긴장돼서 떨려' },
      { text: 'freak out', meaning: '패닉에 빠지다, 기겁하다' },
      { text: "You've got this.", meaning: '넌 할 수 있어' },
      { text: 'be hard on yourself', meaning: '자신을 너무 몰아붙이다' },
      { text: "I'm over the moon.", meaning: '너무 기뻐' },
    ],
  },
  {
    id: 'notting-hill',
    title: 'Notting Hill',
    koreanTag: '일상 & 반전 표현 4개 + 추천 1개',
    description: 'Playful everyday slip-ups, changing plans, and turning luck around.',
    suggestedPlace: 'Rainy campus bus stop with warm streetlamp glow',
    suggestedTheme: 'bus-stop',
    suggestedSituation: 'Bumping into a friend after spilling coffee while rushing to study together.',
    expressions: [
      { text: 'change my mind', meaning: '마음을 바꾸다' },
      { text: 'kill two birds with one stone', meaning: '일석이조' },
      { text: 'Whoopsidaisies!', meaning: '아이쿠! (실수했을 때 쓰는 장난스러운 말)' },
      { text: 'a vicious circle', meaning: '악순환' },
    ],
    bonusSuggestion: { text: 'at the end of the day', meaning: '결국에는' },
  },
  {
    id: 'minari',
    title: 'Minari',
    koreanTag: '도전 & 정착 표현 4개 + 추천 1개',
    description: 'Starting fresh in a new city, budgeting life, and bittersweet moments.',
    suggestedPlace: 'Quiet rooftop garden overlooking university dorms at golden hour',
    suggestedTheme: 'rooftop',
    suggestedSituation: 'Two roommates talking over instant noodles during their first semester in Seoul.',
    expressions: [
      { text: 'make ends meet', meaning: '겨우 먹고살다, 생활비를 감당하다' },
      { text: 'start from scratch', meaning: '처음부터 시작하다' },
      { text: 'put down roots', meaning: '자리를 잡다, 정착하다' },
      { text: 'bittersweet', meaning: '씁쓸하면서도 달콤한' },
    ],
    bonusSuggestion: { text: 'step by step', meaning: '한 걸음씩' },
  },
];

export const PLACE_PRESETS: Array<{ label: string; theme: SettingTheme }> = [
  { label: 'Sunny university campus café by the window', theme: 'cafe' },
  { label: 'Quiet library rooftop terrace at golden hour', theme: 'rooftop' },
  { label: 'Cozy dorm kitchen late at night', theme: 'dorm' },
  { label: 'Rainy campus bus stop with warm streetlamps', theme: 'bus-stop' },
  { label: 'Cherry blossom path near the student union', theme: 'park' },
];

export const SITUATION_PRESETS: string[] = [
  'Two Korean university friends meeting right before a big English class presentation.',
  'Overcoming midterm burnout and deciding to study together at a café.',
  'Settling into a new semester studio apartment and encouraging each other.',
  'Having a bittersweet farewell chat before an exchange semester abroad.',
];

export interface StyleOption {
  id: VisualStyle;
  label: string;
  koreanLabel: string;
  description: string;
  badgeText: string;
}

export const STYLE_OPTIONS: StyleOption[] = [
  {
    id: '2d',
    label: '2D Animation',
    koreanLabel: '2D 애니메이션',
    description: 'Clean ink lines, soft pastel cel-shading, and expressive campus characters.',
    badgeText: 'Crisp Cel-Shaded',
  },
  {
    id: 'clay',
    label: 'Clay',
    koreanLabel: '클레이 스톱모션',
    description: 'Handcrafted matte clay textures with cozy miniature studio lighting.',
    badgeText: 'Tactile Stop-Motion',
  },
  {
    id: 'watercolor',
    label: 'Watercolor',
    koreanLabel: '수채화 일러스트',
    description: 'Gentle paper grain, layered washes, and delicate storybook ink.',
    badgeText: 'Soft Wash & Paper',
  },
  {
    id: 'live-action',
    label: 'Live-Action Style',
    koreanLabel: '실사 단편영화 스타일',
    description: 'Warm 35mm indie short-film framing with shallow depth-of-field bokeh.',
    badgeText: '35mm Indie Film',
  },
];

export const OUTFIT_PALETTES = [
  {
    name: 'Sage & Navy',
    primaryColor: '#5B7F74',
    secondaryColor: '#2B3A4E',
    note: 'Sage hoodie with navy backpack',
  },
  {
    name: 'Oat & Denim',
    primaryColor: '#D9CBB8',
    secondaryColor: '#4A6382',
    note: 'Oatmeal knit cardigan with denim accents',
  },
  {
    name: 'Slate Blue & Cream',
    primaryColor: '#4C6EF5',
    secondaryColor: '#ECEFF4',
    note: 'Calm cobalt jacket over cream tee',
  },
  {
    name: 'Dusty Rose & Charcoal',
    primaryColor: '#C27D84',
    secondaryColor: '#343A40',
    note: 'Dusty rose sweater with charcoal collar',
  },
  {
    name: 'Mustard & Olive',
    primaryColor: '#D4A359',
    secondaryColor: '#495E4A',
    note: 'Warm mustard knit over olive shirt',
  },
];

export const DEFAULT_CHARACTERS: [CharacterProfile, CharacterProfile] = [
  {
    id: 'A',
    name: 'Minjun',
    roleLabel: 'Speaker A',
    hairStyle: 'messy-part',
    glasses: true,
    topStyle: 'hoodie',
    primaryColor: '#5B7F74',
    secondaryColor: '#2B3A4E',
    hairColor: '#252932',
    skinTone: '#F4D5BE',
    voiceName: 'Puck',
    outfitNote: 'Sage hoodie, round glasses, navy collar',
  },
  {
    id: 'B',
    name: 'Seoyeon',
    roleLabel: 'Speaker B',
    hairStyle: 'bob-cut',
    glasses: false,
    topStyle: 'cardigan',
    primaryColor: '#4C6EF5',
    secondaryColor: '#E9ECEF',
    hairColor: '#2A2321',
    skinTone: '#F7DBC6',
    voiceName: 'Kore',
    outfitNote: 'Cobalt knit cardigan over cream shirt',
  },
];

export function createExpressionItems(pack: MoviePack): ExpressionItem[] {
  return pack.expressions.map((item, idx) => ({
    id: `${pack.id}-${idx}-${Date.now()}`,
    text: item.text,
    meaning: item.meaning,
  }));
}
