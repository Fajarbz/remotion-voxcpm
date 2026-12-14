/**
 * Minimal WAV handling in pure TypeScript.
 *
 * The pipeline only needs two things from a WAV file: how long it is, and
 * (for mock mode) how to write silence of a given length. Implementing both
 * here keeps ffprobe optional — the tool works on a machine with nothing
 * but Node and the VoxCPM2 binary.
 */

export interface WavInfo {
  durationMs: number;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
}

/**
 * Parse a RIFF/WAVE buffer and compute its duration from the `fmt ` and
 * `data` chunks. Handles extra chunks (LIST, fact, bext, …) before `data`,
 * which ffmpeg and many editors like to insert.
 */
export function parseWav(buffer: Buffer): WavInfo {
  if (buffer.length < 44) {
    throw new Error("WAV file too small to contain a header");
  }
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Not a RIFF/WAVE file");
  }

  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bitsPerSample = 0;
  let byteRate = 0;
  let dataBytes: number | null = null;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;

    if (chunkId === "fmt ") {
      channels = buffer.readUInt16LE(chunkStart + 2);
      sampleRate = buffer.readUInt32LE(chunkStart + 4);
      byteRate = buffer.readUInt32LE(chunkStart + 8);
      bitsPerSample = buffer.readUInt16LE(chunkStart + 14);
    } else if (chunkId === "data") {
      // Some writers stream with a placeholder size of 0xFFFFFFFF; in that
      // case the data runs to the end of the file.
      dataBytes =
        chunkSize === 0xffffffff ? buffer.length - chunkStart : Math.min(chunkSize, buffer.length - chunkStart);
      break;
    }

    // Chunks are word-aligned: odd sizes carry one padding byte.
    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (!sampleRate || dataBytes === null) {
    throw new Error("WAV file is missing fmt or data chunk");
  }
  const effectiveByteRate = byteRate || sampleRate * channels * (bitsPerSample / 8);
  if (!effectiveByteRate) {
    throw new Error("WAV file has no usable byte rate");
  }

  return {
    durationMs: Math.round((dataBytes / effectiveByteRate) * 1000),
    sampleRate,
    channels,
    bitsPerSample,
  };
}

/** Convenience wrapper when only the duration matters. */
export function wavDurationMs(buffer: Buffer): number {
  return parseWav(buffer).durationMs;
}

/**
 * Write a silent 16-bit PCM mono WAV of the given duration.
 * Used by mock mode so the full pipeline runs without model weights.
 */
export function silentWav(durationMs: number, sampleRate = 16000): Buffer {
  const channels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const dataBytes = Math.round((durationMs / 1000) * byteRate);
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16); // fmt chunk size
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(channels * (bitsPerSample / 8), 32); // block align
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataBytes, 40);
  // Sample data stays zero-filled: silence.
  return buffer;
}

/**
 * Rough speaking-time estimate for mock mode: ~15 characters per second is
 * a comfortable Indonesian narration pace, with a floor so very short lines
 * ("Halo!") still occupy a visible slice of the timeline.
 */
export function estimateDurationMs(text: string): number {
  const charsPerSecond = 15;
  const minMs = 800;
  return Math.max(minMs, Math.round((text.trim().length / charsPerSecond) * 1000));
}
