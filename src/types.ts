export type VisualStyle = '2d' | 'clay' | 'watercolor' | 'live-action';

export type SettingTheme = 'cafe' | 'rooftop' | 'dorm' | 'bus-stop' | 'park';

export type HairStyle = 'short-wavy' | 'bob-cut' | 'messy-part' | 'ponytail';

export type TopStyle = 'hoodie' | 'cardigan' | 'jacket' | 'sweater';

export type VoiceName = 'Puck' | 'Kore' | 'Zephyr' | 'Charon' | 'Fenrir';

export interface ExpressionItem {
  id: string;
  text: string;
  meaning: string;
}

export interface CharacterProfile {
  id: 'A' | 'B';
  name: string;
  roleLabel: string;
  hairStyle: HairStyle;
  glasses: boolean;
  topStyle: TopStyle;
  primaryColor: string;
  secondaryColor: string;
  hairColor: string;
  skinTone: string;
  voiceName: VoiceName;
  outfitNote: string;
}

export interface SceneConfig {
  place: string;
  settingTheme: SettingTheme;
  situation: string;
  style: VisualStyle;
  creatorName: string;
  characters: [CharacterProfile, CharacterProfile];
}

export type BeatRole = 'Hook' | 'Problem' | 'Turn' | 'Close';

export type BeatMood =
  | 'nervous'
  | 'stressed'
  | 'warm'
  | 'joyful'
  | 'determined'
  | 'surprised';

export type CameraMotion =
  | 'slow-zoom-in'
  | 'gentle-pan-left'
  | 'gentle-pan-right'
  | 'warm-pullback';

export type SpeakerPose =
  | 'fidgeting'
  | 'talking-hands'
  | 'encouraging-nod'
  | 'thumbs-up'
  | 'celebrating'
  | 'thinking';

export type ListenerPose =
  | 'listening'
  | 'worried'
  | 'smiling'
  | 'cheering'
  | 'nodding';

export type SceneProp =
  | 'coffee-cup'
  | 'notebook'
  | 'laptop'
  | 'umbrella'
  | 'plant'
  | 'backpack';

export type AtmosphereMode =
  | 'morning-sun'
  | 'warm-indoor'
  | 'soft-rain'
  | 'golden-hour';

export interface BeatAnimationCue {
  mood: BeatMood;
  cameraMotion: CameraMotion;
  speakerPose: SpeakerPose;
  listenerPose: ListenerPose;
  prop: SceneProp;
  atmosphere: AtmosphereMode;
}

export interface StoryboardBeat {
  beatNumber: 1 | 2 | 3 | 4;
  role: BeatRole;
  startTime: number;
  endTime: number;
  duration: number;
  speakerId: 'A' | 'B';
  sceneDescription: string;
  englishLine: string;
  animationCue: BeatAnimationCue;
}

export interface SubtitleCue {
  text: string;
  lines: string[];
  startOffset: number;
  endOffset: number;
}

export interface BeatMedia {
  beatNumber: 1 | 2 | 3 | 4;
  audioDataUrl: string;
  audioDuration: number;
  subtitles: SubtitleCue[];
  status: 'idle' | 'generating' | 'ready' | 'error';
  error?: string;
}

export type StudioStep = 'expressions' | 'scene' | 'storyboard' | 'video' | 'final';
