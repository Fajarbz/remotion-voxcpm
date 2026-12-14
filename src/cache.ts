import { createHash } from "node:crypto";
import { voiceSignature } from "./presets.js";
import type { NarrationLine, VoicePresetName } from "./types.js";

/**
 * Content-hash cache key for one line's audio.
 *
 * CPU generation is slow (minutes per sentence on modest hardware), so the
 * cache is the feature that makes iteration bearable: edit one line, and
 * only that line regenerates. The key covers everything that can change
 * the resulting audio — text, voice, model identity, and mock vs real —
 * and nothing that cannot (line id, gap, visual payload).
 */
export function cacheKeyFor(
  line: NarrationLine,
  options: { defaultVoice?: VoicePresetName; modelId?: string; mock?: boolean } = {},
): string {
  const payload = JSON.stringify({
    v: 1,
    text: line.text,
    voice: voiceSignature(line, options.defaultVoice),
    model: options.modelId ?? "voxcpm2-gguf-q8",
    mock: options.mock ?? false,
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 24);
}
