import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  BeatRole,
  ExpressionItem,
  SceneConfig,
  StoryboardBeat,
} from '../../src/types.ts';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => void;
}

export function sendJson(res: ApiResponse, statusCode: number, data: unknown): void {
  const statusFn = res.status;
  if (typeof statusFn === 'function') {
    const target = statusFn.call(res, statusCode);
    if (typeof target.json === 'function') {
      target.json(data);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export async function readJsonBody<T>(req: ApiRequest): Promise<T> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body) as T;
    }
    return req.body as T;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {} as T;
  }
  return JSON.parse(raw) as T;
}

export function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    ''
  ).trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is missing. Set it in AI Studio Settings > Secrets or Vercel Project Settings > Environment Variables and redeploy.',
    );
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

export function parseUpstreamError(err: unknown): {
  code: number;
  status?: string;
  message: string;
} {
  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const statusCode =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : typeof (err as { code?: number })?.code === 'number'
      ? (err as { code: number }).code
      : undefined;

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

export function isTransientError(err: unknown): boolean {
  const info = parseUpstreamError(err);
  if (
    info.code === 503 ||
    info.code === 429 ||
    info.code === 500 ||
    info.code === 502 ||
    info.code === 504
  ) {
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

export function formatClientErrorMessage(
  err: unknown,
  fallback: string,
): { httpStatus: number; message: string } {
  const info = parseUpstreamError(err);
  if (info.code === 503 || info.status === 'UNAVAILABLE') {
    return {
      httpStatus: 503,
      message:
        'The Gemini model is temporarily busy due to high demand. Please wait a few seconds and try again.',
    };
  }
  if (info.code === 429 || info.status === 'RESOURCE_EXHAUSTED') {
    return {
      httpStatus: 429,
      message: 'Too many requests right now. Please wait a moment and try again.',
    };
  }
  if (
    info.message.includes('API_KEY_INVALID') ||
    info.message.includes('API key not valid') ||
    info.message.includes('GEMINI_API_KEY is missing')
  ) {
    return {
      httpStatus: info.code === 403 ? 403 : 400,
      message:
        'GEMINI_API_KEY is missing or invalid. Check AI Studio Settings > Secrets (or Vercel Environment Variables and redeploy).',
    };
  }
  return {
    httpStatus: info.code >= 400 && info.code < 600 ? info.code : 500,
    message: info.message || fallback,
  };
}

export async function callWithRetry<T>(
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

export async function generateStoryboardContent(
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
    if (isTransientError(err)) {
      console.warn(
        'gemini-4-hydrogen temporarily unavailable; falling back to gemini-3.1-flash-lite.',
      );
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

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function findMissingExpressions(
  beats: Array<{ englishLine: string }>,
  expressions: ExpressionItem[],
): string[] {
  const combined = beats.map((b) => b.englishLine).join(' ');
  const combinedLower = combined.toLowerCase();
  return expressions
    .map((e) => e.text.trim())
    .filter(
      (t) =>
        t.length > 0 &&
        !combined.includes(t) &&
        !combinedLower.includes(t.toLowerCase()),
    );
}

export function parseWavDurationSeconds(wavBuffer: Buffer): number {
  try {
    if (wavBuffer.length < 44) return 4.0;
    const byteRate = wavBuffer.readUInt32LE(28);
    if (!byteRate || byteRate <= 0) return 4.0;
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

export const BEAT_TIMINGS: Array<{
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

export const BEAT_SCHEMA = {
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

export interface RawBeatOutput {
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

export function normalizeBeat(raw: RawBeatOutput, index: number): StoryboardBeat {
  const timing = BEAT_TIMINGS[index];
  const validMoods = [
    'nervous',
    'stressed',
    'warm',
    'joyful',
    'determined',
    'surprised',
  ] as const;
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

export type { ExpressionItem, SceneConfig, StoryboardBeat };
