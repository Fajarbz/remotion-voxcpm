import type { NarrationLine, VoicePresetName } from "./types.js";

/**
 * Voice-design presets.
 *
 * VoxCPM2 designs a voice from a natural-language description placed in
 * parentheses at the start of the input text. These presets are tuned for
 * Indonesian narration (the model's Indonesian delivery is a strength) and
 * cover the three registers storytellers ask for most: adult, teen, child.
 */
export interface VoicePreset {
  name: VoicePresetName;
  /** Indonesian label shown by `remotion-voxcpm presets`. */
  label: string;
  /** English voice-design description sent to the model. */
  description: string;
}

export const VOICE_PRESETS: Record<VoicePresetName, VoicePreset> = {
  dewasa: {
    name: "dewasa",
    label: "Perempuan dewasa — hangat, natural (narator utama)",
    description: "An adult woman, warm and natural Indonesian voice",
  },
  remaja: {
    name: "remaja",
    label: "Remaja perempuan — cerah, ceria",
    description: "A teenage girl, bright and cheerful Indonesian voice",
  },
  anak: {
    name: "anak",
    label: "Anak perempuan kecil — imut, nada tinggi",
    description: "A young little girl, cute high-pitched Indonesian voice",
  },
};

export const DEFAULT_VOICE: VoicePresetName = "dewasa";

export function isVoicePresetName(value: string): value is VoicePresetName {
  return value === "dewasa" || value === "remaja" || value === "anak";
}

/**
 * Build the exact input string handed to voxcpm2-cli for one line.
 *
 * - cloneRef: the reference audio carries the voice, text goes in raw.
 * - prompt:   "(custom description)text"
 * - preset:   "(preset description)text"
 */
export function buildPromptText(
  line: NarrationLine,
  defaultVoice: VoicePresetName = DEFAULT_VOICE,
): string {
  if (line.cloneRef) {
    return line.text;
  }
  const description = line.prompt ?? VOICE_PRESETS[line.voice ?? defaultVoice].description;
  return `(${description})${line.text}`;
}

/**
 * A stable string describing *how* a line is voiced. Part of the cache key,
 * so changing the voice regenerates the audio even if the text is unchanged.
 */
export function voiceSignature(
  line: NarrationLine,
  defaultVoice: VoicePresetName = DEFAULT_VOICE,
): string {
  if (line.cloneRef) return `clone:${line.cloneRef}`;
  if (line.prompt) return `prompt:${line.prompt}`;
  return `preset:${line.voice ?? defaultVoice}`;
}
