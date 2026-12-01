import type { VoiceName } from '../../src/types.ts';
import {
  callWithRetry,
  formatClientErrorMessage,
  getGeminiClient,
  isTransientError,
  parseUpstreamError,
  parseWavDurationSeconds,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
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
    const { text, voiceName, mood } = await readJsonBody<{
      text: string;
      voiceName: VoiceName;
      mood: string;
    }>(req);

    if (!text || !text.trim()) {
      sendJson(res, 400, { error: 'Text is required for speech generation.' });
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

    const styleDesc =
      styleDirectionMap[mood] || 'Natural, clear, friendly everyday English';
    const safeVoice: VoiceName = ['Puck', 'Kore', 'Zephyr', 'Charon', 'Fenrir'].includes(
      voiceName,
    )
      ? voiceName
      : 'Kore';

    const runTtsInteraction = async (
      modelName: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts',
    ) =>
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

    sendJson(res, 200, {
      audioDataUrl: `data:${mimeType};base64,${base64Audio}`,
      durationSeconds,
    });
  } catch (err) {
    console.error('TTS error:', err);
    const { httpStatus, message } = formatClientErrorMessage(
      err,
      'Failed to generate English voiceover.',
    );
    sendJson(res, httpStatus, { error: message });
  }
}
