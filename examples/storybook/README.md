# Storybook example

A three-line Indonesian children's-story narration, the exact shape this
tool was built for.

## Try it in mock mode (no model download)

From the repository root:

```bash
npm install
npm run example:mock
```

This regenerates `manifest.json` and `audio/*.wav` next to `config.json`.
**Mock audio is silence** with estimated durations — it exists so you can
wire up your composition, subtitles, and scene timing before committing to
a 3.4 GB model download. Never ship mock audio as narration.

## Generate real narration

1. Set up the VoxCPM2 runtime and weights (see the main README), then
   verify with `npx remotion-voxcpm doctor`.
2. Run without `--mock`:

   ```bash
   npx remotion-voxcpm generate examples/storybook/config.json --out examples/storybook
   ```

   On CPU this takes minutes per line. Lines are cached by content hash,
   so re-runs only regenerate what changed.
3. Copy `audio/` into your Remotion project's `public/` folder and use
   `Composition.tsx` as the starting point for your root file.

## What to look at

- `config.json` — narration lines, voice preset, gaps, visual payloads.
- `manifest.json` — measured durations and frame ranges per line.
- `Composition.tsx` — `<Narration>`, `<Subtitles>`, and
  `narrationMetadata()` wiring.
