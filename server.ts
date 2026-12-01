import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  BeatRole,
  ExpressionItem,
  SceneConfig,
  StoryboardBeat,
  VoiceName,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseUpstreamError(err: unknown): { code: number; status?: string; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const statusCode =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : typeof (err as { code?: number })?.code === 'number'
      ? (err as { code: number }).code
      : undefined;

  // @google/genai often serializes JSON error payloads into err.message
  const jsonStart = rawMsg.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMsg.slice(jsonStart)) as {
        error?: { code?: number; status?: string; message?: string };
      };
      if (parsed?.error) {
        return {
          code: parsed.error.code ?? statusCode ?? 500,
          status: parsed.error.status,
          message: parsed.error.message || rawMsg,
        };
      }
    } catch {
      // ignore JSON parse failure
    }
  }

  return {
    code: statusCode ?? 500,
    message: rawMsg,
  };
}

function isTransientError(err: unknown): boolean {
  const info = parseUpstreamError(err);
  if (info.code === 503 || info.code === 429 || info.code === 500 || info.code === 502 || info.code === 504) {
    return true;
  }
  const msg = info.message.toLowerCase();
  return (
    info.status === 'UNAVAILABLE' ||
    msg.includes('high demand') ||
    msg.includes('unavailable') ||
    msg.includes('temporarily') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function formatClientErrorMessage(err: unknown, fallback: string): { httpStatus: number; message: string } {
  const info = parseUpstreamError(err);
  if (info.code === 503 || info.status === 'UNAVAILABLE') {
    return {
      httpStatus: 503,
      message: 'The Gemini model is temporarily busy due to high demand. Please wait a few seconds and try again.',
    };
  }
  if (info.code === 429 || info.status === 'RESOURCE_EXHAUSTED') {
    return {
      httpStatus: 429,
      message: 'Too many requests right now. Please wait a moment and try again.',
    };
  }
  if (info.code === 403 || info.message.includes('API_KEY_INVALID') || info.message.includes('GEMINI_API_KEY')) {
    return {
      httpStatus: info.code === 403 ? 403 : 400,
      message: 'Please check your GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }
  return {
    httpStatus: info.code >= 400 && info.code < 600 ? info.code : 500,
    message: info.message || fallback,
  };
}

async function callWithRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 800,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === maxAttempts) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 350);
      const delay = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      await sleep(delay);
    }
  }
  throw lastError;
}

async function generateStoryboardContent(
  ai: GoogleGenAI,
  contents: string,
  config: {
    systemInstruction?: string;
    responseMimeType: string;
    responseSchema: Record<string, unknown>;
  },
) {
  try {
    return await callWithRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            ...config,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      3,
      1000,
    );
  } catch (err) {
    // If gemini-4-hydrogen is experiencing a 503 high-demand spike, fall back to gemini-3.1-flash-lite
    if (isTransientError(err)) {
      console.warn('gemini-4-hydrogen temporarily unavailable; falling back to gemini-3.1-flash-lite.');
      return await callWithRetry(
        () =>
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents,
            config,
          }),
        3,
        1200,
      );
    }
    throw err;
  }
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function findMissingExpressions(
  beats: Array<{ englishLine: string }>,
  expressions: ExpressionItem[],
): string[] {
  const combined = beats.map((b) => b.englishLine).join(' ');
  const combinedLower = combined.toLowerCase();
  return expressions
    .map((e) => e.text.trim())
    .filter((t) => t.length > 0 && !combined.includes(t) && !combinedLower.includes(t.toLowerCase()));
}

function parseWavDurationSeconds(wavBuffer: Buffer): number {
  try {
    if (wavBuffer.length < 44) return 4.0;
    const byteRate = wavBuffer.readUInt32LE(28);
    if (!byteRate || byteRate <= 0) return 4.0;
    // Scan chunks for 'data'
    let offset = 12;
    while (offset + 8 <= wavBuffer.length) {
      const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
      const chunkSize = wavBuffer.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        return Math.max(0.5, chunkSize / byteRate);
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return Math.max(0.5, (wavBuffer.length - 44) / byteRate);
  } catch {
    return 4.0;
  }
}

const BEAT_TIMINGS: Array<{
  beatNumber: 1 | 2 | 3 | 4;
  role: BeatRole;
  startTime: number;
  endTime: number;
  duration: number;
}> = [
  { beatNumber: 1, role: 'Hook', startTime: 0, endTime: 7, duration: 7 },
  { beatNumber: 2, role: 'Problem', startTime: 7, endTime: 15, duration: 8 },
  { beatNumber: 3, role: 'Turn', startTime: 15, endTime: 23, duration: 8 },
  { beatNumber: 4, role: 'Close', startTime: 23, endTime: 30, duration: 7 },
];

const BEAT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    speakerId: {
      type: Type.STRING,
      description: "Must be 'A' or 'B'.",
    },
    sceneDescription: {
      type: Type.STRING,
      description:
        'Visual description of the shot (1-2 concise sentences) referencing the same characters, their locked outfits, and the setting.',
    },
    englishLine: {
      type: Type.STRING,
      description:
        'Natural spoken English dialogue for this beat. Must sound like real Korean university friends speaking everyday English.',
    },
    mood: {
      type: Type.STRING,
      description: "One of: 'nervous', 'stressed', 'warm', 'joyful', 'determined', 'surprised'",
    },
    cameraMotion: {
      type: Type.STRING,
      description:
        "One of: 'slow-zoom-in', 'gentle-pan-left', 'gentle-pan-right', 'warm-pullback'",
    },
    speakerPose: {
      type: Type.STRING,
      description:
        "One of: 'fidgeting', 'talking-hands', 'encouraging-nod', 'thumbs-up', 'celebrating', 'thinking'",
    },
    listenerPose: {
      type: Type.STRING,
      description: "One of: 'listening', 'worried', 'smiling', 'cheering', 'nodding'",
    },
    prop: {
      type: Type.STRING,
      description:
        "One of: 'coffee-cup', 'notebook', 'laptop', 'umbrella', 'plant', 'backpack'",
    },
    atmosphere: {
      type: Type.STRING,
      description: "One of: 'morning-sun', 'warm-indoor', 'soft-rain', 'golden-hour'",
    },
  },
  required: [
    'speakerId',
    'sceneDescription',
    'englishLine',
    'mood',
    'cameraMotion',
    'speakerPose',
    'listenerPose',
    'prop',
    'atmosphere',
  ],
};

interface RawBeatOutput {
  speakerId: string;
  sceneDescription: string;
  englishLine: string;
  mood: string;
  cameraMotion: string;
  speakerPose: string;
  listenerPose: string;
  prop: string;
  atmosphere: string;
}

function normalizeBeat(raw: RawBeatOutput, index: number): StoryboardBeat {
  const timing = BEAT_TIMINGS[index];
  const validMoods = ['nervous', 'stressed', 'warm', 'joyful', 'determined', 'surprised'] as const;
  const validCameras = [
    'slow-zoom-in',
    'gentle-pan-left',
    'gentle-pan-right',
    'warm-pullback',
  ] as const;
  const validSpeakerPoses = [
    'fidgeting',
    'talking-hands',
    'encouraging-nod',
    'thumbs-up',
    'celebrating',
    'thinking',
  ] as const;
  const validListenerPoses = [
    'listening',
    'worried',
    'smiling',
    'cheering',
    'nodding',
  ] as const;
  const validProps = [
    'coffee-cup',
    'notebook',
    'laptop',
    'umbrella',
    'plant',
    'backpack',
  ] as const;
  const validAtmospheres = [
    'morning-sun',
    'warm-indoor',
    'soft-rain',
    'golden-hour',
  ] as const;

  const pick = <T extends string>(val: string, list: readonly T[], fallback: T): T =>
    (list as readonly string[]).includes(val) ? (val as T) : fallback;

  return {
    beatNumber: timing.beatNumber,
    role: timing.role,
    startTime: timing.startTime,
    endTime: timing.endTime,
    duration: timing.duration,
    speakerId: raw.speakerId === 'B' ? 'B' : 'A',
    sceneDescription: raw.sceneDescription.trim(),
    englishLine: raw.englishLine.trim(),
    animationCue: {
      mood: pick(raw.mood, validMoods, 'warm'),
      cameraMotion: pick(raw.cameraMotion, validCameras, 'slow-zoom-in'),
      speakerPose: pick(raw.speakerPose, validSpeakerPoses, 'talking-hands'),
      listenerPose: pick(raw.listenerPose, validListenerPoses, 'listening'),
      prop: pick(raw.prop, validProps, 'coffee-cup'),
      atmosphere: pick(raw.atmosphere, validAtmospheres, 'morning-sun'),
    },
  };
}

const app = express();
app.use(express.json({ limit: '4mb' }));

app.post('/api/storyboard/generate', async (req, res) => {
  try {
    const { expressions, scene } = req.body as {
      expressions: ExpressionItem[];
      scene: SceneConfig;
    };

    const validExpressions = (expressions || []).filter((e) => e.text.trim().length > 0);
    if (validExpressions.length < 5) {
      res.status(400).json({ error: 'Please provide at least 5 English expressions.' });
      return;
    }

    const ai = getGeminiClient();
    const charA = scene.characters[0];
    const charB = scene.characters[1];

    const expressionListText = validExpressions
      .map((e, i) => `${i + 1}. "${e.text.trim()}" (Korean meaning: ${e.meaning || 'everyday expression'})`)
      .join('\n');

    const systemInstruction = `You are a friendly short-film writer creating a 30-second animated English learning clip for Korean university students.
STRICT RULES:
1. Family-friendly, warm, relatable everyday campus/life story. NO real people, NO celebrities, NO copyrighted movie characters, NO brand logos.
2. Output EXACTLY 4 beats:
   - Beat 1 (0-7s Hook)
   - Beat 2 (7-15s Problem)
   - Beat 3 (15-23s Turn)
   - Beat 4 (23-30s Close)
3. EVERY expression listed by the user MUST appear inside the 4 spoken englishLine fields EXACTLY as typed (verbatim, same exact spelling and phrasing). Do NOT modify, conjugate, or drop words inside any expression!
4. TOTAL word count across all 4 englishLine fields combined MUST be between 60 and 70 words (aim for 63 to 67 words). Count carefully! Each beat should be roughly 14-18 words.
5. Keep the two characters (${charA.name} and ${charB.name}), their outfits (${charA.outfitNote}; ${charB.outfitNote}), and the place (${scene.place}) completely consistent across all 4 beats.`;

    const prompt = `Create a 4-beat 30-second short-film storyboard.
Place: ${scene.place}
Situation: ${scene.situation}
Visual Style: ${scene.style}
Character A: ${charA.name} (${charA.outfitNote})
Character B: ${charB.name} (${charB.outfitNote})

Required English Expressions (EVERY SINGLE ONE must appear verbatim across the 4 englishLine fields):
${expressionListText}

Remember:
- Total words across all 4 englishLine fields MUST be 60 to 70 words total.
- Use natural spoken contractions only if not breaking an expression's exact spelling.
- Alternate speakers naturally (e.g. A -> A or B -> B -> A/B) so it feels like a warm conversation.`;

    const storyboardSchema = {
      type: Type.OBJECT,
      properties: {
        beats: {
          type: Type.ARRAY,
          items: BEAT_SCHEMA,
        },
      },
      required: ['beats'],
    };

    const response = await generateStoryboardContent(ai, prompt, {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: storyboardSchema,
    });

    const parsed = JSON.parse(response.text ?? '{"beats":[]}') as { beats: RawBeatOutput[] };
    if (!Array.isArray(parsed.beats) || parsed.beats.length !== 4) {
      throw new Error('Model did not return 4 storyboard beats.');
    }

    let beats = parsed.beats.map((b, idx) => normalizeBeat(b, idx));
    let totalWords = beats.reduce((s, b) => s + countWords(b.englishLine), 0);
    let missing = findMissingExpressions(beats, validExpressions);

    // Refinement pass if word count is outside 60-70 or any exact expression is missing
    if (totalWords < 60 || totalWords > 70 || missing.length > 0) {
      const refinePrompt = `Adjust the 4 englishLine fields in this storyboard JSON so that:
1. Total word count across all 4 englishLine fields combined is STRICTLY between 62 and 68 words (currently ${totalWords} words).
2. Missing verbatim expressions that MUST be inserted exactly as written: ${missing.length > 0 ? missing.map((m) => `"${m}"`).join(', ') : 'None (keep all existing expressions intact)'}.
3. Keep all other expressions already present verbatim!
Current beats:
${beats.map((b) => `Beat ${b.beatNumber} (${b.role}, speaker ${b.speakerId}): "${b.englishLine}" | Scene: ${b.sceneDescription}`).join('\n')}

Required expressions list:
${expressionListText}`;

      try {
        const refineResponse = await generateStoryboardContent(ai, refinePrompt, {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: storyboardSchema,
        });

        const refinedParsed = JSON.parse(refineResponse.text ?? '{"beats":[]}') as {
          beats: RawBeatOutput[];
        };
        if (Array.isArray(refinedParsed.beats) && refinedParsed.beats.length === 4) {
          beats = refinedParsed.beats.map((b, idx) => normalizeBeat(b, idx));
        }
      } catch (refineErr) {
        console.warn('Optional refinement pass skipped:', parseUpstreamError(refineErr).message);
      }
    }

    res.json({ beats });
  } catch (err) {
    console.error('Storyboard generate error:', err);
    const { httpStatus, message } = formatClientErrorMessage(
      err,
      'Failed to generate storyboard.',
    );
    res.status(httpStatus).json({ error: message });
  }
});

app.post('/api/storyboard/regenerate-beat', async (req, res) => {
  try {
    const { expressions, scene, beats, targetBeatNumber } = req.body as {
      expressions: ExpressionItem[];
      scene: SceneConfig;
      beats: StoryboardBeat[];
      targetBeatNumber: 1 | 2 | 3 | 4;
    };

    const validExpressions = (expressions || []).filter((e) => e.text.trim().length > 0);
    const targetIdx = targetBeatNumber - 1;
    const timing = BEAT_TIMINGS[targetIdx];
    if (!timing) {
      res.status(400).json({ error: 'Invalid beat number.' });
      return;
    }

    const otherBeats = beats.filter((b) => b.beatNumber !== targetBeatNumber);
    const otherWords = otherBeats.reduce((s, b) => s + countWords(b.englishLine), 0);
    const missingFromOthers = findMissingExpressions(otherBeats, validExpressions);
    const targetWordCount = Math.max(10, Math.min(22, 65 - otherWords));
    const minWords = Math.max(8, 60 - otherWords);
    const maxWords = Math.max(minWords + 2, 70 - otherWords);

    const charA = scene.characters[0];
    const charB = scene.characters[1];

    const ai = getGeminiClient();
    const prompt = `Rewrite ONLY Beat ${timing.beatNumber} (${timing.startTime}-${timing.endTime}s, ${timing.role}) of this 30-second short film so it fits smoothly with the other 3 beats.

Place: ${scene.place}
Situation: ${scene.situation}
Visual Style: ${scene.style}
Character A: ${charA.name} (${charA.outfitNote})
Character B: ${charB.name} (${charB.outfitNote})

Other 3 beats (DO NOT repeat their lines, just continue their story smoothly):
${otherBeats.map((b) => `Beat ${b.beatNumber} (${b.role}, speaker ${b.speakerId}): "${b.englishLine}" | Scene: ${b.sceneDescription}`).join('\n')}

CRITICAL CONSTRAINTS for Beat ${timing.beatNumber}:
1. The englishLine MUST include these expressions verbatim (character-for-character): ${missingFromOthers.length > 0 ? missingFromOthers.map((m) => `"${m}"`).join(', ') : 'Pick any fitting expression or wrap up naturally'}.
2. The englishLine word count MUST be between ${minWords} and ${maxWords} words (target ~${targetWordCount} words) so the 4-beat total stays 60-70 words.
3. Keep it warm, natural, family-friendly, and consistent with the characters and setting.`;

    const response = await generateStoryboardContent(ai, prompt, {
      responseMimeType: 'application/json',
      responseSchema: BEAT_SCHEMA,
    });

    const raw = JSON.parse(response.text ?? '{}') as RawBeatOutput;
    const beat = normalizeBeat(raw, targetIdx);
    res.json({ beat });
  } catch (err) {
    console.error('Regenerate beat error:', err);
    const { httpStatus, message } = formatClientErrorMessage(
      err,
      'Failed to regenerate beat.',
    );
    res.status(httpStatus).json({ error: message });
  }
});

app.post('/api/tts/beat', async (req, res) => {
  try {
    const { text, voiceName, mood } = req.body as {
      text: string;
      voiceName: VoiceName;
      mood: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const ai = getGeminiClient('v1beta');
    const styleDirectionMap: Record<string, string> = {
      nervous: 'Slightly nervous, gentle, conversational university student',
      stressed: 'Slightly worried, relatable, expressive everyday tone',
      warm: 'Warm, reassuring, friendly conversation partner',
      joyful: 'Bright, genuinely happy, upbeat and natural',
      determined: 'Confident, encouraging, steady conversational pace',
      surprised: 'Playful, slightly surprised, friendly conversational tone',
    };

    const styleDesc = styleDirectionMap[mood] || 'Natural, clear, friendly everyday English';
    const safeVoice: VoiceName = ['Puck', 'Kore', 'Zephyr', 'Charon', 'Fenrir'].includes(voiceName)
      ? voiceName
      : 'Kore';

    const runTtsInteraction = async (modelName: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts') =>
      callWithRetry(
        () =>
          ai.interactions.create({
            model: modelName,
            input: [
              {
                type: 'text',
                text: text.trim(),
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: styleDesc,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language: 'en-US',
                  voice: safeVoice,
                },
              ],
            },
          }),
        3,
        900,
      );

    let interaction;
    try {
      interaction = await runTtsInteraction('gemini-3.8-flash-lite-tts');
    } catch (err) {
      if (isTransientError(err) || parseUpstreamError(err).code === 404) {
        interaction = await runTtsInteraction('gemini-3.8-flash-tts');
      } else {
        throw err;
      }
    }

    const audio = interaction.output_audio;
    const base64Audio = audio?.data;

    if (!base64Audio) {
      throw new Error('Speech model returned no audio data.');
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    const durationSeconds = parseWavDurationSeconds(wavBuffer);
    const mimeType = audio?.mime_type || 'audio/wav';

    res.json({
      audioDataUrl: `data:${mimeType};base64,${base64Audio}`,
      durationSeconds,
    });
  } catch (err) {
    console.error('TTS error:', err);
    const { httpStatus, message } = formatClientErrorMessage(
      err,
      'Failed to generate English voiceover.',
    );
    res.status(httpStatus).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*path', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SceneLingo server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
