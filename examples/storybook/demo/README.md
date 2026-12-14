# Storybook demo — real generated narration

These files are **real narration audio**, generated locally with VoxCPM2
through this tool — not mock/silent placeholders. Voice preset: `dewasa`
(adult woman, warm and natural Indonesian voice). Loudness-normalized to
−16 LUFS by the pipeline's ffmpeg step.

| Line | Text | Audio | Duration |
|------|------|-------|----------|
| `pembuka` | Jauh di atas langit, hiduplah seorang anak kecil bernama Nara, penjaga cahaya galaksi. | [pembuka.mp3](audio/pembuka.mp3) · [wav](audio/pembuka.wav) | 5.60 s |
| `masalah` | Suatu malam, angin gelap datang dan memadamkan semua bintang satu per satu. | [masalah.mp3](audio/masalah.mp3) · [wav](audio/masalah.wav) | 4.80 s |
| `penutup` | Dengan lentera kecilnya, Nara menyalakan kembali cahaya itu. Sekecil apa pun cahayamu, ia tetap berarti. | [penutup.mp3](audio/penutup.mp3) · [wav](audio/penutup.wav) | 7.04 s |

Full narration with the manifest's 400 ms gaps between lines:
[narration.mp3](narration.mp3) (18.24 s). The frame-accurate timing the
tool measured from this audio is in [manifest.json](manifest.json)
(`"mock": false`, 548 frames @ 30 fps).

## How it was generated

```bash
export VOXCPM_BIN=/path/to/voxcpm2-cli
export VOXCPM_BASE_MODEL=/path/to/VoxCPM2-BaseLM-Q8_0.gguf
export VOXCPM_ACOUSTIC_MODEL=/path/to/VoxCPM2-Acoustic-F16.gguf
npx remotion-voxcpm generate examples/storybook/config.json \
  --out examples/storybook/demo
```

Generation ran on a CPU-only Linux VM (GGUF Q8 base + F16 acoustic weights
via llama.cpp-omni) and took **6 minutes 15 seconds** for the three lines.
That is the honest CPU cost — and exactly why the pipeline caches by
content hash, so re-running after editing one line only regenerates that
line. The MP3s are 128 kbps listening copies of the generated WAVs
(`ffmpeg -codec:a libmp3lame -b:a 128k`); the WAVs are the original tool
output.

The mock example one level up ([`../manifest.json`](../manifest.json),
`"mock": true`) is unchanged and still what CI and the quickstart use —
no model download needed there.
