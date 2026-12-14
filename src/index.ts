export { cacheKeyFor } from "./cache.js";
export { runDoctor, type DoctorCheck } from "./doctor.js";
export { generateNarration, measureDurationMs, resolvePaths, type ResolvedPaths } from "./generate.js";
export { buildManifest, type TimedLine } from "./manifest.js";
export {
  buildPromptText,
  DEFAULT_VOICE,
  isVoicePresetName,
  voiceSignature,
  VOICE_PRESETS,
  type VoicePreset,
} from "./presets.js";
export type {
  GenerateOptions,
  LineEvent,
  ManifestLine,
  NarrationConfig,
  NarrationLine,
  NarrationManifest,
  VoicePresetName,
} from "./types.js";
export { estimateDurationMs, parseWav, silentWav, wavDurationMs, type WavInfo } from "./wav.js";
