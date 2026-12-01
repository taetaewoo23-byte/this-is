import type { ExpressionItem, SceneConfig, StoryboardBeat } from '../../src/types.ts';
import {
  BEAT_SCHEMA,
  BEAT_TIMINGS,
  countWords,
  findMissingExpressions,
  formatClientErrorMessage,
  generateStoryboardContent,
  getGeminiClient,
  normalizeBeat,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
  type RawBeatOutput,
} from '../_lib/gemini.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const { expressions, scene, beats, targetBeatNumber } = await readJsonBody<{
      expressions: ExpressionItem[];
      scene: SceneConfig;
      beats: StoryboardBeat[];
      targetBeatNumber: 1 | 2 | 3 | 4;
    }>(req);

    const validExpressions = (expressions || []).filter(
      (e) => e.text.trim().length > 0,
    );
    const targetIdx = targetBeatNumber - 1;
    const timing = BEAT_TIMINGS[targetIdx];
    if (!timing) {
      sendJson(res, 400, { error: 'Invalid beat number.' });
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
    sendJson(res, 200, { beat });
  } catch (err) {
    console.error('Regenerate beat error:', err);
    const { httpStatus, message } = formatClientErrorMessage(
      err,
      'Failed to regenerate beat.',
    );
    sendJson(res, httpStatus, { error: message });
  }
}
