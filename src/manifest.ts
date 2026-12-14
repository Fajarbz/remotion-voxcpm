import type { ManifestLine, NarrationLine, NarrationManifest } from "./types.js";

export interface TimedLine {
  line: NarrationLine;
  audioFile: string;
  durationMs: number;
}

/**
 * Lay lines out on a timeline: each line starts where the previous one
 * ended, plus its gap. Frames are derived by rounding millisecond
 * positions at the composition fps, so audio, subtitles, and scene cuts
 * all read from the same numbers and cannot drift apart.
 */
export function buildManifest(
  timed: TimedLine[],
  options: { fps: number; mock: boolean; defaultGapAfterMs?: number },
): NarrationManifest {
  const { fps, mock } = options;
  const defaultGap = options.defaultGapAfterMs ?? 250;
  const msToFrame = (ms: number) => Math.round((ms / 1000) * fps);

  const lines: ManifestLine[] = [];
  let cursorMs = 0;

  for (const { line, audioFile, durationMs } of timed) {
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    const manifestLine: ManifestLine = {
      id: line.id,
      text: line.text,
      audioFile,
      durationMs,
      startMs,
      endMs,
      startFrame: msToFrame(startMs),
      endFrame: msToFrame(endMs),
    };
    if (line.visual !== undefined) {
      manifestLine.visual = line.visual;
    }
    lines.push(manifestLine);
    cursorMs = endMs + (line.gapAfterMs ?? defaultGap);
  }

  // The trailing gap after the final line is breathing room the viewer
  // never sees; the composition ends when the last line ends.
  const last = lines[lines.length - 1];
  const totalDurationMs = last ? last.endMs : 0;

  return {
    version: 1,
    fps,
    mock,
    totalDurationMs,
    totalFrames: Math.max(last?.endFrame ?? 0, Math.ceil((totalDurationMs / 1000) * fps)),
    lines,
  };
}
