import { createElement, type CSSProperties, type ReactElement } from "react";
import { Audio, Sequence, useCurrentFrame } from "remotion";
import type { ManifestLine, NarrationManifest } from "../types.js";

/**
 * Remotion components that consume a remotion-voxcpm manifest.
 *
 * Timing comes entirely from the manifest (measured audio durations laid
 * out in frames), so narration, subtitles, and your scene cuts read the
 * same numbers and cannot drift apart.
 */

export type SrcResolver = (line: ManifestLine) => string;

export interface NarrationProps {
  manifest: NarrationManifest;
  /**
   * Turn a manifest line into a playable src. In a Remotion project this
   * is usually `(line) => staticFile(line.audioFile)` after copying the
   * generated `audio/` folder into `public/`.
   */
  srcFor?: SrcResolver;
  volume?: number;
}

/** Sequences one <Audio> per narration line at its exact start frame. */
export function Narration({ manifest, srcFor, volume }: NarrationProps): ReactElement {
  const resolve: SrcResolver = srcFor ?? ((line) => line.audioFile);
  return createElement(
    "div",
    null,
    manifest.lines.map((line) =>
      createElement(
        Sequence,
        {
          key: line.id,
          from: line.startFrame,
          durationInFrames: Math.max(1, line.endFrame - line.startFrame),
          layout: "none",
        },
        createElement(Audio, {
          src: resolve(line),
          ...(volume !== undefined ? { volume } : {}),
        }),
      ),
    ),
  );
}

/** The line being spoken at a frame, or null during gaps. */
export function getLineAtFrame(
  manifest: NarrationManifest,
  frame: number,
): ManifestLine | null {
  return (
    manifest.lines.find((line) => frame >= line.startFrame && frame < line.endFrame) ?? null
  );
}

export interface SubtitlesProps {
  manifest: NarrationManifest;
  /** Words to emphasize (case-insensitive) inside the current line. */
  highlight?: string[];
  style?: CSSProperties;
  highlightStyle?: CSSProperties;
  className?: string;
}

const defaultSubtitleStyle: CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  bottom: "6%",
  textAlign: "center",
  fontSize: 44,
  fontWeight: 700,
  lineHeight: 1.25,
  color: "#ffffff",
  textShadow: "0 2px 12px rgba(0,0,0,0.65)",
  padding: "0 8%",
};

const defaultHighlightStyle: CSSProperties = { color: "#ffd166" };

/**
 * Shows the current line's text while it is spoken. Style it via `style`
 * or take over rendering entirely with getLineAtFrame().
 */
export function Subtitles({
  manifest,
  highlight = [],
  style,
  highlightStyle,
  className,
}: SubtitlesProps): ReactElement | null {
  const frame = useCurrentFrame();
  const line = getLineAtFrame(manifest, frame);
  if (!line) return null;

  const keywords = new Set(highlight.map((word) => word.toLowerCase()));
  const parts = line.text.split(/(\s+)/).map((part, index) => {
    const bare = part.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
    const emphasized = bare.length > 0 && keywords.has(bare);
    return createElement(
      "span",
      {
        key: index,
        ...(emphasized ? { style: { ...defaultHighlightStyle, ...highlightStyle } } : {}),
      },
      part,
    );
  });

  return createElement(
    "div",
    { style: { ...defaultSubtitleStyle, ...style }, className },
    ...parts,
  );
}

export interface NarrationMetadata {
  durationInFrames: number;
  fps: number;
}

/**
 * For Remotion's calculateMetadata: size the composition to the narration.
 *
 *   <Composition
 *     calculateMetadata={() => narrationMetadata(manifest)}
 *     ...
 *   />
 */
export function narrationMetadata(manifest: NarrationManifest): NarrationMetadata {
  return { durationInFrames: manifest.totalFrames, fps: manifest.fps };
}
