# Contributing

Thanks for your interest in remotion-voxcpm! This is a small, focused
pipeline tool — contributions that keep it that way are very welcome.

## Development setup

```bash
git clone https://github.com/veneraxyz/remotion-voxcpm.git
cd remotion-voxcpm
npm install
npm test          # builds, then runs the node:test suite (mock mode only)
npm run example:mock
```

You do **not** need the VoxCPM2 model to develop or test: the test suite
and the example run entirely in mock mode. If you do have the model set up,
`npx remotion-voxcpm doctor` verifies your paths.

## Guidelines

- **Tests first for behavior changes.** Timing math, WAV parsing, cache
  keys, and prompt building are all covered in `test/` — extend them when
  you touch that logic. Tests must pass without the model, ffmpeg, or
  network access.
- **Keep runtime dependencies at zero.** The core library uses only Node
  built-ins; React/Remotion are peer dependencies for the components entry.
- **Honesty in docs.** Mock audio is silence, CPU generation is slow, the
  model is not bundled — keep those facts prominent wherever they matter.
- **Voice presets** are tuned by ear. If you propose a new preset, include
  the exact design prompt and a short sample description (language,
  register, what it suits).
- **Voice cloning** features must keep the "only clone voices you have the
  right to use" guidance intact.

## Pull requests

1. Fork, branch from `main`.
2. `npm test` green, `npm run typecheck` clean.
3. Update `CHANGELOG.md` under an "Unreleased" heading.
4. Describe what changed and why; link any related issue.

## Reporting bugs

Include your OS, Node version, the exact command, and `doctor` output.
For generation quality issues, note the preset/prompt and the line text —
but remember model quality itself is upstream
([openbmb/voxcpm](https://github.com/openbmb/voxcpm)); this repo owns the
pipeline around it.
