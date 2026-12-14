# remotion-voxcpm

[![CI](https://github.com/veneraxyz/remotion-voxcpm/actions/workflows/ci.yml/badge.svg)](https://github.com/veneraxyz/remotion-voxcpm/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](package.json)

**Local text-to-speech narration for [Remotion](https://www.remotion.dev), powered by [VoxCPM2](https://github.com/openbmb/voxcpm) running on your own machine.**

Write your scene narration lines, generate the voice audio locally — free, no API key, no per-character billing — and get a frame-accurate manifest so narration, subtitles, and scene timing in your Remotion composition stay in sync by construction.

Built for Indonesian and SEA video creators: VoxCPM2's Indonesian delivery is genuinely natural, and the built-in voice presets cover adult, teen, and child narrators. Any language the model speaks works too.

> 🇮🇩 Dokumentasi ringkas bahasa Indonesia: [README.id.md](README.id.md)

## Demo — hear it

Real narration generated locally with this tool (Indonesian, `dewasa`
preset, loudness-normalized): **[▶ narration.mp3](examples/storybook/demo/narration.mp3)**
(18.24 s, three storybook lines with 400 ms gaps). Per-line MP3/WAV files,
the measured frame-accurate [manifest](examples/storybook/demo/manifest.json),
and the exact command are in
[`examples/storybook/demo`](examples/storybook/demo). Generation ran on a
CPU-only VM and took 6 minutes 15 seconds for the three lines — cached
after that, so visual iteration is free.

## Why

Cloud TTS is great until the bill arrives, the API is down, or your language sounds like a robot reading a phone book. VoxCPM2 runs locally (GGUF-quantized, CPU-friendly) and designs voices from a text description — no reference recording needed.

What was missing was the glue between "a WAV file per line" and "a Remotion timeline": measuring real durations, laying lines out in frames, caching so you don't regenerate everything after fixing one typo, and components that consume the result. That's this package.

## Quickstart (mock mode, 2 minutes, no model download)

Mock mode generates silent placeholder audio with estimated durations, so you can build and test your whole composition before downloading ~3.4 GB of model weights.

```bash
npm install remotion-voxcpm
```

Create `narration.json`:

```json
{
  "fps": 30,
  "voice": "dewasa",
  "lines": [
    { "id": "intro", "text": "Halo, selamat datang di cerita kami." },
    { "id": "isi", "text": "Di sebuah desa kecil, hiduplah seekor kelinci pemberani.", "voice": "anak" }
  ]
}
```

Generate:

```bash
npx remotion-voxcpm generate narration.json --out public/narration --mock
```

You get `public/narration/manifest.json` plus one WAV per line. Wire it into Remotion:

```tsx
import { AbsoluteFill, Composition, staticFile } from "remotion";
import { Narration, Subtitles, narrationMetadata } from "remotion-voxcpm/remotion";
import manifest from "../public/narration/manifest.json";

const Story = () => (
  <AbsoluteFill>
    <Narration manifest={manifest} srcFor={(line) => staticFile(`narration/${line.audioFile}`)} />
    <Subtitles manifest={manifest} highlight={["kelinci"]} />
  </AbsoluteFill>
);

export const Root = () => (
  <Composition
    id="Story"
    component={Story}
    width={1920}
    height={1080}
    calculateMetadata={() => narrationMetadata(manifest)}
  />
);
```

Composition duration now comes from measured narration, subtitles appear exactly while each line is spoken, and `manifest.lines[i].startFrame` / `endFrame` tell your scenes when to cut.

## Real narration: VoxCPM2 setup

Real generation shells out to `voxcpm2-cli` from [llama.cpp-omni](https://github.com/tc-mb/llama.cpp-omni) with GGUF weights from [DennisHuang648/VoxCPM2-GGUF](https://huggingface.co/DennisHuang648/VoxCPM2-GGUF). This package does **not** bundle the model — you download it once (~3.4 GB for the Q8 base + F16 acoustic pair) and it stays on your machine.

1. Build `voxcpm2-cli` from llama.cpp-omni (see that repo's instructions).
2. Download `VoxCPM2-BaseLM-Q8_0.gguf` and `VoxCPM2-Acoustic-F16.gguf`.
3. Point the tool at them, either by layout or environment:

   ```bash
   export VOXCPM_BIN=/path/to/voxcpm2-cli
   export VOXCPM_BASE_MODEL=/path/to/VoxCPM2-BaseLM-Q8_0.gguf
   export VOXCPM_ACOUSTIC_MODEL=/path/to/VoxCPM2-Acoustic-F16.gguf
   ```

   Or place them at `./voxcpm/voxcpm2-cli` and `./voxcpm/models/*.gguf` relative to where you run the CLI.
4. Verify, then generate without `--mock`:

   ```bash
   npx remotion-voxcpm doctor
   npx remotion-voxcpm generate narration.json --out public/narration
   ```

**Honest speed note:** on CPU this is minutes per sentence, not seconds. That's exactly why generation is cached by content hash — edit one line and only that line regenerates; everything else is reused. Generate narration once, iterate on visuals for free.

Optional but recommended: `ffmpeg` on your PATH. Generated audio is loudness-normalized to −16 LUFS (voice designs, especially child/teen, can come out quiet). Without ffmpeg the raw audio is kept; duration measurement falls back to a built-in WAV parser, so ffprobe is optional too.

## Config reference

```jsonc
{
  "fps": 30,              // composition fps (default 30)
  "voice": "dewasa",      // default preset for lines
  "gapAfterMs": 250,      // default silence after each line
  "lines": [
    {
      "id": "intro",              // file-safe id, becomes audio/intro.wav
      "text": "Halo dunia.",      // spoken text = subtitle text
      "voice": "anak",            // optional preset override
      "prompt": "A calm male narrator, deep Indonesian voice", // custom voice design
      "cloneRef": "ref.wav",      // optional voice cloning reference
      "gapAfterMs": 600,          // optional per-line gap
      "visual": { "scene": 1 }    // arbitrary payload, passed to manifest
    }
  ]
}
```

Voice precedence per line: `cloneRef` > `prompt` > `voice` > config `voice` > `dewasa`. Only clone voices you have the right to use.

## Voice presets

| Preset   | Voice                                  | Design prompt |
|----------|----------------------------------------|---------------|
| `dewasa` | Adult woman, warm and natural          | `(An adult woman, warm and natural Indonesian voice)` |
| `remaja` | Teenage girl, bright and cheerful      | `(A teenage girl, bright and cheerful Indonesian voice)` |
| `anak`   | Young little girl, cute, high-pitched  | `(A young little girl, cute high-pitched Indonesian voice)` |

Run `npx remotion-voxcpm presets` to list them from the CLI. Any other voice is one `prompt` away — describe it in English, e.g. `"A calm male narrator, deep Indonesian voice"`.

## CLI

```
remotion-voxcpm generate <config.json> [--out dir] [--fps n] [--mock] [--force]
                                       [--no-loudnorm] [--bin path]
                                       [--base-model path] [--acoustic-model path]
remotion-voxcpm doctor     # check binary, models, ffmpeg
remotion-voxcpm presets    # list voice presets
remotion-voxcpm --version  # print the installed version
```

## Library API

```ts
import { generateNarration } from "remotion-voxcpm";

const manifest = await generateNarration(config, {
  outDir: "public/narration",
  onLine: ({ id, cached, durationMs }) => console.log(id, cached, durationMs),
});
```

Also exported: `buildManifest`, `buildPromptText`, `cacheKeyFor`, `runDoctor`, `parseWav`, `silentWav`, `estimateDurationMs`, and all types. Remotion components live at `remotion-voxcpm/remotion`: `<Narration>`, `<Subtitles>`, `narrationMetadata()`, `getLineAtFrame()`.

## Manifest format

```json
{
  "version": 1,
  "fps": 30,
  "mock": false,
  "totalDurationMs": 18466,
  "totalFrames": 554,
  "lines": [
    {
      "id": "intro",
      "text": "Halo, selamat datang di cerita kami.",
      "audioFile": "audio/intro.wav",
      "durationMs": 5733,
      "startMs": 0,
      "endMs": 5733,
      "startFrame": 0,
      "endFrame": 172
    }
  ]
}
```

Durations are measured from the generated audio (ffprobe, or the built-in WAV parser), never estimated — except in mock mode, where `mock: true` says so plainly.

## Example

[`examples/storybook`](examples/storybook) is a complete three-line Indonesian children's-story narration with config, mock-generated manifest, and a minimal composition. `npm run example:mock` regenerates it.

## FAQ / limitations

- **Is the model included?** No. ~3.4 GB of weights don't belong in an npm package. You download them once from Hugging Face; see setup above.
- **How fast is real generation?** Minutes per sentence on CPU. Cache aggressively (built in), generate once, and iterate on visuals against the manifest. A GPU build of llama.cpp-omni will be much faster if your hardware supports it.
- **Mock audio in my render?** Mock mode is silence with estimated timing, flagged `mock: true` in the manifest and called out by the CLI. Re-run without `--mock` before publishing anything.
- **Other languages?** Presets target Indonesian, but `prompt` can describe any voice/language VoxCPM2 supports.
- **Windows/macOS?** The pipeline is plain Node + child processes; it works wherever `voxcpm2-cli` builds. CI covers the mock pipeline on Linux.

## Credits

- [VoxCPM2](https://github.com/openbmb/voxcpm) by OpenBMB — the TTS model.
- [llama.cpp-omni](https://github.com/tc-mb/llama.cpp-omni) — the GGUF runtime (`voxcpm2-cli`).
- [DennisHuang648/VoxCPM2-GGUF](https://huggingface.co/DennisHuang648/VoxCPM2-GGUF) — quantized weights.
- [Remotion](https://www.remotion.dev) — programmatic video in React.

This project is the pipeline/integration layer between them; all model credit belongs upstream. Check upstream licenses before commercial use of generated audio.

## License

MIT © Bintang Fajar. See [LICENSE](LICENSE).
