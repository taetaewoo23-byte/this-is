import { Type } from '@google/genai';
import type { ExpressionItem, SceneConfig } from '../../src/types.ts';
import {
  BEAT_SCHEMA,
  countWords,
  findMissingExpressions,
  formatClientErrorMessage,
  generateStoryboardContent,
  getGeminiClient,
  normalizeBeat,
  parseUpstreamError,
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
    const { expressions, scene } = await readJsonBody<{
      expressions: ExpressionItem[];
      scene: SceneConfig;
    }>(req);

    const validExpressions = (expressions || []).filter(
      (e) => e.text.trim().length > 0,
    );
    if (validExpressions.length < 5) {
      sendJson(res, 400, {
        error: 'Please provide at least 5 English expressions.',
      });
      return;
    }

    const ai = getGeminiClient();
    const charA = scene.characters[0];
    const charB = scene.characters[1];

    const expressionListText = validExpressions
      .map(
        (e, i) =>
          `${i + 1}. "${e.text.trim()}" (Korean meaning: ${e.meaning || 'everyday expression'})`,
      )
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

    const parsed = JSON.parse(response.text ?? '{"beats":[]}') as {
      beats: RawBeatOutput[];
    };
    if (!Array.isArray(parsed.beats) || parsed.beats.length !== 4) {
      throw new Error('Model did not return 4 storyboard beats.');
    }

    let beats = parsed.beats.map((b, idx) => normalizeBeat(b, idx));
    const totalWords = beats.reduce((s, b) => s + countWords(b.englishLine), 0);
    const missing = findMissingExpressions(beats, validExpressions);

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
        console.warn(
          'Optional refinement pass skipped:',
          parseUpstreamError(refineErr).message,
        );
      }
    }

    sendJson(res, 200, { beats });
  } catch (err) {
    console.error('Storyboard generate error:', err);
    const { httpStatus, message } = formatClientErrorMessage(
      err,
      'Failed to generate storyboard.',
    );
    sendJson(res, httpStatus, { error: message });
  }
}
