import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildManifest,
  buildPromptText,
  cacheKeyFor,
  estimateDurationMs,
  generateNarration,
  parseWav,
  silentWav,
  wavDurationMs,
} from "../dist/index.js";

test("silentWav round-trips through the WAV parser", () => {
  const buffer = silentWav(2500, 16000);
  const info = parseWav(buffer);
  assert.equal(info.sampleRate, 16000);
  assert.equal(info.channels, 1);
  assert.equal(info.bitsPerSample, 16);
  assert.ok(Math.abs(info.durationMs - 2500) <= 1, `got ${info.durationMs}`);
  assert.equal(wavDurationMs(buffer), info.durationMs);
});

test("WAV parser skips extra chunks before data", () => {
  const base = silentWav(1000, 8000);
  // Splice a LIST chunk (odd size, so padding matters) between fmt and data.
  const listPayload = Buffer.from("INFOtest!", "ascii"); // 9 bytes
  const list = Buffer.alloc(8 + listPayload.length + 1);
  list.write("LIST", 0, "ascii");
  list.writeUInt32LE(listPayload.length, 4);
  listPayload.copy(list, 8);
  const spliced = Buffer.concat([base.subarray(0, 36), list, base.subarray(36)]);
  spliced.writeUInt32LE(spliced.length - 8, 4);
  assert.ok(Math.abs(wavDurationMs(spliced) - 1000) <= 1);
});

test("WAV parser rejects non-WAV input", () => {
  assert.throws(() => parseWav(Buffer.alloc(64)), /RIFF\/WAVE/);
});

test("estimateDurationMs scales with text and has a floor", () => {
  assert.equal(estimateDurationMs("Halo!"), 800);
  const long = estimateDurationMs("a".repeat(150));
  assert.equal(long, 10000);
});

test("preset prompt building: preset, custom prompt, clone", () => {
  const line = { id: "a", text: "Halo dunia." };
  assert.equal(
    buildPromptText(line),
    "(An adult woman, warm and natural Indonesian voice)Halo dunia.",
  );
  assert.equal(
    buildPromptText({ ...line, voice: "anak" }),
    "(A young little girl, cute high-pitched Indonesian voice)Halo dunia.",
  );
  assert.equal(
    buildPromptText({ ...line, prompt: "A calm male narrator" }),
    "(A calm male narrator)Halo dunia.",
  );
  // Clone mode: reference audio carries the voice, text goes in raw.
  assert.equal(buildPromptText({ ...line, cloneRef: "ref.wav" }), "Halo dunia.");
  // Config-level default voice applies when the line has none.
  assert.match(buildPromptText(line, "remaja"), /teenage girl/);
});

test("cache key is stable and sensitive to text/voice/mock", () => {
  const line = { id: "a", text: "Halo dunia." };
  assert.equal(cacheKeyFor(line), cacheKeyFor({ ...line, id: "different-id" }));
  assert.notEqual(cacheKeyFor(line), cacheKeyFor({ ...line, text: "Halo dunia!" }));
  assert.notEqual(cacheKeyFor(line), cacheKeyFor({ ...line, voice: "anak" }));
  assert.notEqual(cacheKeyFor(line), cacheKeyFor(line, { mock: true }));
});

test("manifest timing: gaps, frames, trailing gap excluded", () => {
  const manifest = buildManifest(
    [
      { line: { id: "a", text: "satu", gapAfterMs: 500 }, audioFile: "audio/a.wav", durationMs: 2000 },
      { line: { id: "b", text: "dua", visual: { scene: 2 } }, audioFile: "audio/b.wav", durationMs: 1000 },
    ],
    { fps: 30, mock: true },
  );
  assert.equal(manifest.lines[0].startMs, 0);
  assert.equal(manifest.lines[0].endMs, 2000);
  assert.equal(manifest.lines[0].startFrame, 0);
  assert.equal(manifest.lines[0].endFrame, 60);
  assert.equal(manifest.lines[1].startMs, 2500);
  assert.equal(manifest.lines[1].startFrame, 75);
  assert.equal(manifest.lines[1].endFrame, 105);
  assert.deepEqual(manifest.lines[1].visual, { scene: 2 });
  // Total ends with the last line, not after its gap.
  assert.equal(manifest.totalDurationMs, 3500);
  assert.equal(manifest.totalFrames, 105);
});

test("mock generation end-to-end with cache reuse", async () => {
  const outDir = await mkdtemp(path.join(tmpdir(), "remotion-voxcpm-"));
  try {
    const config = {
      fps: 30,
      voice: "dewasa",
      lines: [
        { id: "intro", text: "Halo, selamat datang di cerita kami." },
        { id: "isi", text: "Di sebuah desa kecil, hiduplah seekor kelinci pemberani.", voice: "anak" },
      ],
    };
    const events = [];
    const manifest = await generateNarration(config, {
      outDir,
      mock: true,
      onLine: (event) => events.push(event),
    });

    assert.equal(manifest.mock, true);
    assert.equal(manifest.lines.length, 2);
    assert.ok(manifest.totalFrames > 0);
    assert.ok(events.every((event) => !event.cached));

    const onDisk = JSON.parse(await readFile(path.join(outDir, "manifest.json"), "utf8"));
    assert.deepEqual(onDisk, manifest);

    const audio = await readFile(path.join(outDir, manifest.lines[0].audioFile));
    assert.ok(Math.abs(wavDurationMs(audio) - manifest.lines[0].durationMs) <= 50);

    // Second run: everything from cache, identical manifest.
    const events2 = [];
    const manifest2 = await generateNarration(config, {
      outDir,
      mock: true,
      onLine: (event) => events2.push(event),
    });
    assert.ok(events2.every((event) => event.cached));
    assert.deepEqual(manifest2, manifest);
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});

test("invalid configs are rejected with clear errors", async () => {
  await assert.rejects(
    generateNarration({ lines: [] }, { outDir: "/tmp/never", mock: true }),
    /at least one line/,
  );
  await assert.rejects(
    generateNarration(
      { lines: [{ id: "bad id!", text: "halo" }] },
      { outDir: "/tmp/never", mock: true },
    ),
    /not file-safe/,
  );
  await assert.rejects(
    generateNarration(
      {
        lines: [
          { id: "a", text: "satu" },
          { id: "a", text: "dua" },
        ],
      },
      { outDir: "/tmp/never", mock: true },
    ),
    /Duplicate line id/,
  );
});
