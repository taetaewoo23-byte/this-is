import { useCallback, useState } from 'react';
import type {
  BeatMedia,
  ExpressionItem,
  SceneConfig,
  StoryboardBeat,
  StudioStep,
} from './types.ts';
import {
  DEFAULT_CHARACTERS,
  MOVIE_PACKS,
  createExpressionItems,
  type MoviePack,
} from './data/presets.ts';
import { buildBeatSubtitles } from './utils/subtitles.ts';
import { TopBar } from './components/TopBar.tsx';
import { ExpressionsStep } from './components/ExpressionsStep.tsx';
import { SceneStep } from './components/SceneStep.tsx';
import { StoryboardStep } from './components/StoryboardStep.tsx';
import { VideoStep } from './components/VideoStep.tsx';
import { FinalStep } from './components/FinalStep.tsx';

const STEP_ORDER: StudioStep[] = ['expressions', 'scene', 'storyboard', 'video', 'final'];

function createInitialScene(): SceneConfig {
  const defaultPack = MOVIE_PACKS[0];
  return {
    place: defaultPack.suggestedPlace,
    settingTheme: defaultPack.suggestedTheme,
    situation: defaultPack.suggestedSituation,
    style: '2d',
    creatorName: '',
    characters: DEFAULT_CHARACTERS.map((c) => ({ ...c })) as [
      typeof DEFAULT_CHARACTERS[0],
      typeof DEFAULT_CHARACTERS[1],
    ],
  };
}

export default function App() {
  const [step, setStep] = useState<StudioStep>('expressions');
  const [maxReachedIndex, setMaxReachedIndex] = useState<number>(0);

  const [activePackId, setActivePackId] = useState<string | null>(MOVIE_PACKS[0].id);
  const [expressions, setExpressions] = useState<ExpressionItem[]>(() =>
    createExpressionItems(MOVIE_PACKS[0]),
  );
  const [scene, setScene] = useState<SceneConfig>(() => createInitialScene());

  const [beats, setBeats] = useState<StoryboardBeat[]>([]);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [storyboardError, setStoryboardError] = useState<string | null>(null);
  const [regeneratingBeat, setRegeneratingBeat] = useState<number | null>(null);

  const [mediaByBeat, setMediaByBeat] = useState<Record<number, BeatMedia>>({});

  const goToStep = (nextStep: StudioStep) => {
    const idx = STEP_ORDER.indexOf(nextStep);
    setMaxReachedIndex((prev) => Math.max(prev, idx));
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPack = (pack: MoviePack) => {
    setActivePackId(pack.id);
    const items = createExpressionItems(pack);
    // Ensure at least 5 input rows are always shown
    while (items.length < 5) {
      items.push({
        id: `${pack.id}-extra-${items.length}-${Date.now()}`,
        text: '',
        meaning: '',
      });
    }
    setExpressions(items);
    setScene((prev) => ({
      ...prev,
      place: pack.suggestedPlace,
      settingTheme: pack.suggestedTheme,
      situation: pack.suggestedSituation,
    }));
  };

  const postJsonWithBusyRetry = async <T,>(
    url: string,
    payload: unknown,
    onRetryNotice?: () => void,
  ): Promise<T> => {
    const attemptFetch = async () => {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as T & { error?: string };
      return { resp, data };
    };

    let { resp, data } = await attemptFetch();
    if ((resp.status === 503 || resp.status === 429) && !resp.ok) {
      onRetryNotice?.();
      await new Promise((r) => setTimeout(r, 2500));
      ({ resp, data } = await attemptFetch());
    }
    if (!resp.ok) {
      throw new Error(data.error || 'Request failed. Please try again.');
    }
    return data;
  };

  const handleGenerateStoryboard = async () => {
    setStoryboardError(null);
    setIsGeneratingStoryboard(true);
    try {
      const data = await postJsonWithBusyRetry<{ beats?: StoryboardBeat[] }>(
        '/api/storyboard/generate',
        { expressions, scene },
        () =>
          setStoryboardError(
            'Gemini is momentarily busy — retrying automatically...',
          ),
      );
      if (!data.beats) {
        throw new Error('Failed to generate storyboard.');
      }
      setStoryboardError(null);
      setBeats(data.beats);
      setMediaByBeat({});
      goToStep('storyboard');
    } catch (err) {
      setStoryboardError(
        err instanceof Error ? err.message : 'Failed to generate storyboard.',
      );
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const handleUpdateBeat = (
    beatNumber: 1 | 2 | 3 | 4,
    patch: Partial<StoryboardBeat>,
  ) => {
    setBeats((prev) =>
      prev.map((b) => (b.beatNumber === beatNumber ? { ...b, ...patch } : b)),
    );
    // Invalidate generated audio for edited beat so voice & subtitles stay word-for-word synced
    setMediaByBeat((prev) => {
      if (!prev[beatNumber]) return prev;
      const copy = { ...prev };
      delete copy[beatNumber];
      return copy;
    });
  };

  const handleRegenerateBeat = async (beatNumber: 1 | 2 | 3 | 4) => {
    setStoryboardError(null);
    setRegeneratingBeat(beatNumber);
    try {
      const data = await postJsonWithBusyRetry<{ beat?: StoryboardBeat }>(
        '/api/storyboard/regenerate-beat',
        {
          expressions,
          scene,
          beats,
          targetBeatNumber: beatNumber,
        },
        () =>
          setStoryboardError(
            'Gemini is momentarily busy — retrying beat rewrite...',
          ),
      );
      if (!data.beat) {
        throw new Error('Failed to regenerate beat.');
      }
      setStoryboardError(null);
      setBeats((prev) =>
        prev.map((b) => (b.beatNumber === beatNumber ? data.beat! : b)),
      );
      setMediaByBeat((prev) => {
        const copy = { ...prev };
        delete copy[beatNumber];
        return copy;
      });
    } catch (err) {
      setStoryboardError(
        err instanceof Error ? err.message : 'Failed to regenerate beat.',
      );
    } finally {
      setRegeneratingBeat(null);
    }
  };

  const generateSingleBeatMedia = useCallback(
    async (beat: StoryboardBeat) => {
      setMediaByBeat((prev) => ({
        ...prev,
        [beat.beatNumber]: {
          beatNumber: beat.beatNumber,
          audioDataUrl: '',
          audioDuration: 4,
          subtitles: [],
          status: 'generating',
        },
      }));

      try {
        const speakerChar =
          beat.speakerId === 'A' ? scene.characters[0] : scene.characters[1];

        const resp = await fetch('/api/tts/beat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: beat.englishLine,
            voiceName: speakerChar.voiceName,
            mood: beat.animationCue.mood,
          }),
        });
        const data = (await resp.json()) as {
          audioDataUrl?: string;
          durationSeconds?: number;
          error?: string;
        };
        if (!resp.ok || !data.audioDataUrl) {
          throw new Error(data.error || 'Failed to generate English speech.');
        }

        const audioDuration = data.durationSeconds ?? 4.2;
        const subtitles = buildBeatSubtitles(
          beat.englishLine,
          audioDuration,
          beat.duration,
        );

        setMediaByBeat((prev) => ({
          ...prev,
          [beat.beatNumber]: {
            beatNumber: beat.beatNumber,
            audioDataUrl: data.audioDataUrl!,
            audioDuration,
            subtitles,
            status: 'ready',
          },
        }));
      } catch (err) {
        setMediaByBeat((prev) => ({
          ...prev,
          [beat.beatNumber]: {
            beatNumber: beat.beatNumber,
            audioDataUrl: '',
            audioDuration: 4,
            subtitles: [],
            status: 'error',
            error: err instanceof Error ? err.message : 'Voice generation failed.',
          },
        }));
      }
    },
    [scene.characters],
  );

  const runBeatsSequentially = useCallback(
    async (targetBeats: StoryboardBeat[]) => {
      if (targetBeats.length === 0) return;
      setMediaByBeat((prev) => {
        const next = { ...prev };
        for (const b of targetBeats) {
          next[b.beatNumber] = {
            beatNumber: b.beatNumber,
            audioDataUrl: '',
            audioDuration: 4,
            subtitles: [],
            status: 'generating',
          };
        }
        return next;
      });

      for (const beat of targetBeats) {
        await generateSingleBeatMedia(beat);
      }
    },
    [generateSingleBeatMedia],
  );

  const handleGoToVideo = () => {
    goToStep('video');
    const missingBeats = beats.filter((beat) => {
      const existing = mediaByBeat[beat.beatNumber];
      return !existing || existing.status === 'error' || existing.status === 'idle';
    });
    void runBeatsSequentially(missingBeats);
  };

  const handleRebuildAllClips = () => {
    void runBeatsSequentially(beats);
  };

  const handleReset = () => {
    const defaultPack = MOVIE_PACKS[0];
    setActivePackId(defaultPack.id);
    setExpressions(createExpressionItems(defaultPack));
    setScene(createInitialScene());
    setBeats([]);
    setMediaByBeat({});
    setStoryboardError(null);
    setMaxReachedIndex(0);
    setStep('expressions');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FA] text-[#1B2230]">
      <TopBar
        currentStep={step}
        maxReachedIndex={maxReachedIndex}
        onNavigate={goToStep}
        onReset={handleReset}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {step === 'expressions' && (
          <ExpressionsStep
            expressions={expressions}
            activePackId={activePackId}
            onChangeExpressions={(items) => {
              setExpressions(items);
              setActivePackId(null);
            }}
            onSelectPack={handleSelectPack}
            onNext={() => goToStep('scene')}
          />
        )}

        {step === 'scene' && (
          <SceneStep
            scene={scene}
            isGenerating={isGeneratingStoryboard}
            error={storyboardError}
            onChangeScene={setScene}
            onBack={() => goToStep('expressions')}
            onGenerateStoryboard={handleGenerateStoryboard}
          />
        )}

        {step === 'storyboard' && (
          <StoryboardStep
            expressions={expressions}
            scene={scene}
            beats={beats}
            regeneratingBeat={regeneratingBeat}
            error={storyboardError}
            onUpdateBeat={handleUpdateBeat}
            onRegenerateBeat={handleRegenerateBeat}
            onBack={() => goToStep('scene')}
            onNext={handleGoToVideo}
          />
        )}

        {step === 'video' && (
          <VideoStep
            scene={scene}
            beats={beats}
            mediaByBeat={mediaByBeat}
            onRetryBeat={(beatNum) => {
              const b = beats.find((item) => item.beatNumber === beatNum);
              if (b) generateSingleBeatMedia(b);
            }}
            onRegenerateAll={handleRebuildAllClips}
            onBack={() => goToStep('storyboard')}
            onNext={() => goToStep('final')}
          />
        )}

        {step === 'final' && (
          <FinalStep
            expressions={expressions}
            scene={scene}
            beats={beats}
            mediaByBeat={mediaByBeat}
            onUpdateCreatorName={(creatorName) =>
              setScene((prev) => ({ ...prev, creatorName }))
            }
            onBackToStoryboard={() => goToStep('storyboard')}
          />
        )}
      </main>
    </div>
  );
}
