import type { ExpressionItem, StoryboardBeat, SubtitleCue } from '../types.ts';

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function countTotalBeatWords(beats: StoryboardBeat[]): number {
  return beats.reduce((sum, beat) => sum + countWords(beat.englishLine), 0);
}

export interface TextSegment {
  text: string;
  matchedExpression?: ExpressionItem;
}

/**
 * Splits a beat's English line into segments so every exact user-typed
 * expression is highlighted cleanly in the storyboard UI.
 */
export function segmentLineByExpressions(
  line: string,
  expressions: ExpressionItem[],
): TextSegment[] {
  const valid = expressions
    .filter((e) => e.text.trim().length > 0)
    .sort((a, b) => b.text.length - a.text.length);

  if (!line || valid.length === 0) {
    return [{ text: line }];
  }

  interface MatchSpan {
    start: number;
    end: number;
    expr: ExpressionItem;
  }

  const spans: MatchSpan[] = [];
  const lowerLine = line.toLowerCase();

  for (const expr of valid) {
    const target = expr.text.trim();
    // Try exact case match first, then case-insensitive exact match
    let searchFrom = 0;
    while (searchFrom < line.length) {
      let idx = line.indexOf(target, searchFrom);
      if (idx === -1) {
        idx = lowerLine.indexOf(target.toLowerCase(), searchFrom);
      }
      if (idx === -1) break;

      const end = idx + target.length;
      const overlaps = spans.some((s) => !(end <= s.start || idx >= s.end));
      if (!overlaps) {
        spans.push({ start: idx, end, expr });
      }
      searchFrom = end;
    }
  }

  if (spans.length === 0) {
    return [{ text: line }];
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: line.slice(cursor, span.start) });
    }
    segments.push({
      text: line.slice(span.start, span.end),
      matchedExpression: span.expr,
    });
    cursor = span.end;
  }
  if (cursor < line.length) {
    segments.push({ text: line.slice(cursor) });
  }
  return segments;
}

export function getMissingExpressions(
  beats: StoryboardBeat[],
  expressions: ExpressionItem[],
): ExpressionItem[] {
  const fullText = beats.map((b) => b.englishLine).join(' ');
  const fullLower = fullText.toLowerCase();
  return expressions.filter((expr) => {
    const t = expr.text.trim();
    if (!t) return false;
    return !fullText.includes(t) && !fullLower.includes(t.toLowerCase());
  });
}

/**
 * Wraps a short phrase into at most 2 balanced lines (<= maxCharsPerLine each).
 */
export function wrapMaxTwoLines(text: string, maxCharsPerLine = 34): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  if (text.length <= maxCharsPerLine) {
    return [text.trim()];
  }

  // Try balanced split across 2 lines
  let bestSplit = 1;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const overflow =
      Math.max(0, l1.length - maxCharsPerLine) * 5 +
      Math.max(0, l2.length - maxCharsPerLine) * 5;
    const imbalance = Math.abs(l1.length - l2.length);
    const score = overflow + imbalance;
    if (score < bestScore) {
      bestScore = score;
      bestSplit = i;
    }
  }

  return [
    words.slice(0, bestSplit).join(' '),
    words.slice(bestSplit).join(' '),
  ];
}

/**
 * Converts a beat's spoken English line into timed subtitle cues
 * matching the voice word-for-word, max 2 lines per cue.
 */
export function buildBeatSubtitles(
  englishLine: string,
  audioDuration: number,
  beatDuration: number,
): SubtitleCue[] {
  const words = englishLine.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const maxCharsPerCue = 64; // fits 2 lines of ~32 chars cleanly at bottom of 16:9 frame
  const chunks: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const candidate = [...current, words[i]].join(' ');
    const endsSentence = /[.!?]$/.test(words[i]);
    if (current.length > 0 && candidate.length > maxCharsPerCue) {
      chunks.push(current.join(' '));
      current = [words[i]];
    } else {
      current.push(words[i]);
      if (endsSentence && i < words.length - 1 && candidate.length >= 22) {
        chunks.push(current.join(' '));
        current = [];
      }
    }
  }
  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  // Distribute timing proportional to character length across the spoken audio window
  const startPad = 0.12;
  const effectiveAudioDuration = Math.min(
    Math.max(audioDuration, 1.5),
    Math.max(beatDuration - 0.15, 1.5),
  );
  const totalChars = chunks.reduce((s, c) => s + Math.max(c.length, 4), 0);

  let cursor = startPad;
  return chunks.map((chunk, idx) => {
    const weight = Math.max(chunk.length, 4) / totalChars;
    const dur = effectiveAudioDuration * weight;
    const startOffset = cursor;
    const endOffset =
      idx === chunks.length - 1
        ? Math.min(beatDuration, startPad + effectiveAudioDuration + 0.35)
        : startOffset + dur;
    cursor = endOffset;

    return {
      text: chunk,
      lines: wrapMaxTwoLines(chunk, 34),
      startOffset,
      endOffset,
    };
  });
}
