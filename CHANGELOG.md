# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Real-audio storybook demo in `examples/storybook/demo/`: three Indonesian
  narration lines generated locally with VoxCPM2 (`dewasa` preset) through
  the CLI — per-line WAV + MP3, a concatenated `narration.mp3`, and the
  measured `manifest.json` (`"mock": false`). Demo sections in both READMEs.
  The mock example is unchanged.

## [0.1.0] - 2026-12-14

### Added

- Core pipeline: `generateNarration()` turns a narration config into
  per-line WAV files plus a frame-accurate `manifest.json`, invoking
  `voxcpm2-cli` (llama.cpp-omni) with GGUF VoxCPM2 weights.
- Content-hash caching: unchanged lines are never regenerated.
- Mock mode (`--mock`): silent placeholder audio with estimated durations,
  so the full pipeline runs in CI and demos without model weights.
- Voice presets `dewasa`, `remaja`, `anak` (Indonesian adult/teen/child),
  custom voice-design prompts, and reference-audio voice cloning.
- ffmpeg loudness normalization (−16 LUFS) when available; built-in WAV
  duration parser so ffprobe is optional.
- CLI: `generate`, `doctor`, `presets`.
- Remotion components (`remotion-voxcpm/remotion`): `<Narration>`,
  `<Subtitles>` with keyword highlighting, `narrationMetadata()` for
  `calculateMetadata`, and `getLineAtFrame()`.
- Storybook example with a three-line Indonesian narration.
- English README, Indonesian README summary, CI on Node 20/22.
