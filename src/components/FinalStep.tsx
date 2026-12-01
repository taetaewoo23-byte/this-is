import { useRef, useState } from 'react';
import { ArrowLeft, Download, Eye, EyeOff, Loader2, X } from 'lucide-react';
import type { BeatMedia, ExpressionItem, SceneConfig, StoryboardBeat } from '../types.ts';
import { segmentLineByExpressions } from '../utils/subtitles.ts';
import { exportFullVideo, type ExportProgress } from '../utils/videoExporter.ts';
import { CinemaPlayer } from './CinemaPlayer.tsx';

interface FinalStepProps {
  expressions: ExpressionItem[];
  scene: SceneConfig;
  beats: StoryboardBeat[];
  mediaByBeat: Record<number, BeatMedia>;
  onUpdateCreatorName: (name: string) => void;
  onBackToStoryboard: () => void;
}

export function FinalStep({
  expressions,
  scene,
  beats,
  mediaByBeat,
  onUpdateCreatorName,
  onBackToStoryboard,
}: FinalStepProps) {
  const [activeBeatNumber, setActiveBeatNumber] = useState<number>(1);
  const [showKorean, setShowKorean] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [cachedVideo, setCachedVideo] = useState<{ url: string; ext: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const validExpressions = expressions.filter((e) => e.text.trim().length > 0);
  const activeBeat = beats.find((b) => b.beatNumber === activeBeatNumber) || beats[0];
  const segments = activeBeat
    ? segmentLineByExpressions(activeBeat.englishLine, validExpressions)
    : [];

  const triggerBrowserDownload = (url: string, ext: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `scenelingo-30s-film.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownload = async () => {
    if (cachedVideo) {
      triggerBrowserDownload(cachedVideo.url, cachedVideo.ext);
      return;
    }

    setExportError(null);
    setIsExporting(true);
    setExportProgress({ elapsedSeconds: 0, totalSeconds: 30, percent: 0 });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { blob, extension } = await exportFullVideo(
        scene,
        beats,
        mediaByBeat,
        (prog) => setExportProgress(prog),
        controller.signal,
      );
      const url = URL.createObjectURL(blob);
      setCachedVideo({ url, ext: extension });
      triggerBrowserDownload(url, extension);
    } catch (err) {
      if ((err as Error).message !== 'Export cancelled.') {
        setExportError(
          err instanceof Error ? err.message : 'Could not export video file.',
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancelExport = () => {
    abortRef.current?.abort();
    setIsExporting(false);
  };

  const creditName = scene.creatorName.trim() || 'Your Name';

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-[#0D9488]">
          Step 5 of 5 · Final 30-Second Film
        </p>
        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#1B2230]">
          Watch, practice, and download your film.
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Final Player + Download Action + Required Credit */}
        <div className="lg:col-span-8 space-y-5">
          <CinemaPlayer
            scene={scene}
            beats={beats}
            mediaByBeat={mediaByBeat}
            showEndCreditAtEnd={true}
            onTimeUpdate={(_t, beat) => {
              if (beat.beatNumber !== activeBeatNumber) {
                setActiveBeatNumber(beat.beatNumber);
              }
            }}
          />

          {/* Export / Download Progress Panel */}
          {isExporting && exportProgress && (
            <div className="rounded-2xl bg-white border border-[#DCE1EA] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1B2230]">
                  <Loader2 className="w-4 h-4 text-[#3B5BDB] animate-spin" />
                  <span>
                    Rendering 30s video with English voice & burned-in subtitles...
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelExport}
                  className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold text-[#5A6475] hover:text-[#1B2230] flex items-center gap-1"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
              </div>
              <div className="w-full h-2.5 bg-[#EAECEF] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#3B5BDB] transition-all duration-150"
                  style={{ width: `${exportProgress.percent}%` }}
                />
              </div>
              <p className="text-xs font-mono-tabular text-[#5A6475]">
                {Math.round(exportProgress.elapsedSeconds)}s / {exportProgress.totalSeconds}s ({exportProgress.percent}%)
              </p>
            </div>
          )}

          {exportError && (
            <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-sm text-[#B91C1C]">
              {exportError}
            </div>
          )}

          {/* Big Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownload}
              className="flex-1 min-h-[56px] px-7 py-3.5 rounded-2xl bg-[#3B5BDB] hover:bg-[#324EC4] disabled:bg-[#9AA9E8] text-white font-semibold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-sm transition-colors whitespace-nowrap"
            >
              <Download className="w-5 h-5" />
              <span>
                {cachedVideo ? 'Download 30s Video Again' : 'Download 30s Video'}
              </span>
            </button>

            <button
              type="button"
              onClick={onBackToStoryboard}
              className="min-h-[56px] px-6 py-3.5 rounded-2xl bg-white border border-[#DCE1EA] hover:bg-[#F2F4F8] text-[#1B2230] font-semibold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Edit Storyboard</span>
            </button>
          </div>

          {/* Required Credit Banner */}
          <div className="rounded-2xl bg-white border border-[#E4E7EC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="font-display text-base sm:text-lg font-semibold text-[#1B2230]">
              Made with Google AI Studio · Script by {creditName}
            </p>
            <label className="flex items-center gap-2 text-sm text-[#5A6475]">
              <span className="whitespace-nowrap">Your Name:</span>
              <input
                type="text"
                value={scene.creatorName}
                onChange={(e) => {
                  onUpdateCreatorName(e.target.value);
                  setCachedVideo(null);
                }}
                placeholder="Your Name"
                className="min-h-[40px] w-40 px-3 py-1.5 rounded-xl bg-[#F8F9FC] border border-[#DCE1EA] focus:border-[#3B5BDB] focus:bg-white focus:outline-none text-sm font-medium text-[#1B2230]"
              />
            </label>
          </div>
        </div>

        {/* Right: Korean University Student Study Companion */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Active Line Spotlight */}
          {activeBeat && (
            <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono-tabular text-[#5A6475]">
                <span>
                  Beat {activeBeat.beatNumber} · {activeBeat.role}
                </span>
                <span>
                  {activeBeat.startTime}–{activeBeat.endTime}s
                </span>
              </div>
              <p className="text-base sm:text-lg text-[#1B2230] leading-relaxed font-medium">
                {segments.map((seg, idx) =>
                  seg.matchedExpression ? (
                    <mark
                      key={idx}
                      className="bg-[#EEF2FF] text-[#364FC7] font-bold px-1.5 py-0.5 rounded-md"
                    >
                      {seg.text}
                    </mark>
                  ) : (
                    <span key={idx}>{seg.text}</span>
                  ),
                )}
              </p>
            </div>
          )}

          {/* Expression Review List */}
          <div className="rounded-3xl bg-white border border-[#E4E7EC] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF0F4]">
              <h2 className="font-display text-base font-bold text-[#1B2230]">
                Expression Study List
              </h2>
              <button
                type="button"
                onClick={() => setShowKorean((v) => !v)}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-[#F2F4F8] hover:bg-[#E6EAF2] text-xs font-semibold text-[#1B2230] flex items-center gap-1.5 whitespace-nowrap"
              >
                {showKorean ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showKorean ? 'Hide Korean' : 'Show Korean'}</span>
              </button>
            </div>

            <div className="divide-y divide-[#EEF0F4]">
              {validExpressions.map((expr, i) => (
                <div key={expr.id} className="py-3 first:pt-1 last:pb-1 space-y-0.5">
                  <p className="text-base font-semibold text-[#1B2230]">
                    <span className="font-mono-tabular text-xs text-[#7C8698] mr-2">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {expr.text}
                  </p>
                  {showKorean && expr.meaning && (
                    <p className="text-sm text-[#5A6475] pl-6">{expr.meaning}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
