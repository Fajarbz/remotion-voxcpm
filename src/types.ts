/**
 * Shared types for remotion-voxcpm.
 *
 * A narration config is a list of lines. Each line becomes one audio file,
 * one subtitle cue, and one slice of the Remotion timeline.
 */

/** Built-in voice-design presets. See `presets.ts` for the exact prompts. */
export type VoicePresetName = "dewasa" | "remaja" | "anak";

export interface NarrationLine {
  /** Stable identifier, used for the audio file name. Letters, digits, `-`, `_`. */
  id: string;
  /** The exact text to speak (and to show as the subtitle). */
  text: string;
  /** Voice-design preset name. Defaults to the config-level voice, then "dewasa". */
  voice?: VoicePresetName;
  /**
   * Custom voice-design description, without parentheses,
   * e.g. "A calm male narrator, deep Indonesian voice".
   * Takes precedence over `voice`.
   */
  prompt?: string;
  /**
   * Path to a reference WAV for voice cloning. Takes precedence over
   * `prompt` and `voice`. Only clone voices you have the right to use.
   */
  cloneRef?: string;
  /** Silence inserted after this line, in milliseconds. */
  gapAfterMs?: number;
  /**
   * Arbitrary JSON payload passed through to the manifest untouched,
   * e.g. which visual/scene this line belongs to. Your Remotion
   * composition decides what it means.
   */
  visual?: unknown;
}

export interface NarrationConfig {
  /** Frames per second of the target composition. Default 30. */
  fps?: number;
  /** Default voice preset for lines that do not specify one. Default "dewasa". */
  voice?: VoicePresetName;
  /** Default silence after each line, in milliseconds. Default 250. */
  gapAfterMs?: number;
  lines: NarrationLine[];
}

export interface GenerateOptions {
  /** Directory that receives `audio/`, `manifest.json`, and `.cache/`. */
  outDir: string;
  /** Overrides `config.fps`. */
  fps?: number;
  /**
   * Generate silent WAVs with estimated durations instead of running the
   * model. Lets you build and test the whole pipeline (and CI) without
   * downloading ~3.4 GB of model weights. Mock audio is silence — never
   * ship it as narration.
   */
  mock?: boolean;
  /** Path to the `voxcpm2-cli` binary. Env: VOXCPM_BIN. */
  binPath?: string;
  /** Path to VoxCPM2-BaseLM GGUF. Env: VOXCPM_BASE_MODEL. */
  baseModelPath?: string;
  /** Path to VoxCPM2-Acoustic GGUF. Env: VOXCPM_ACOUSTIC_MODEL. */
  acousticModelPath?: string;
  /** Loudness-normalize with ffmpeg after generation. Default true. */
  loudnorm?: boolean;
  /** Ignore the content-hash cache and regenerate every line. */
  force?: boolean;
  /** Progress callback, called once per line. */
  onLine?: (event: LineEvent) => void;
}

export interface LineEvent {
  id: string;
  index: number;
  total: number;
  /** True when the audio came from the cache instead of the model. */
  cached: boolean;
  durationMs: number;
}

export interface ManifestLine {
  id: string;
  text: string;
  /** Path relative to the manifest location, e.g. "audio/intro.wav". */
  audioFile: string;
  durationMs: number;
  startMs: number;
  endMs: number;
  /** First frame of this line at the manifest fps (inclusive). */
  startFrame: number;
  /** Frame at which this line ends (exclusive). */
  endFrame: number;
  visual?: unknown;
}

export interface NarrationManifest {
  version: 1;
  fps: number;
  /** True when generated with `--mock` (silent placeholder audio). */
  mock: boolean;
  totalDurationMs: number;
  totalFrames: number;
  lines: ManifestLine[];
}
