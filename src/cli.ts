#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { runDoctor } from "./doctor.js";
import { generateNarration } from "./generate.js";
import { VOICE_PRESETS } from "./presets.js";
import type { GenerateOptions, NarrationConfig } from "./types.js";

const HELP = `remotion-voxcpm: local VoxCPM2 narration for Remotion

Usage:
  remotion-voxcpm generate <config.json> [options]
  remotion-voxcpm doctor
  remotion-voxcpm presets
  remotion-voxcpm --version

generate options:
  --out <dir>            Output directory (default: ./narration)
  --fps <n>              Composition fps (default: config fps or 30)
  --mock                 Silent placeholder audio; no model needed.
                         For building/testing the pipeline only.
  --force                Ignore the cache and regenerate every line
  --no-loudnorm          Skip ffmpeg loudness normalization
  --bin <path>           voxcpm2-cli path      (env VOXCPM_BIN)
  --base-model <path>    BaseLM GGUF path      (env VOXCPM_BASE_MODEL)
  --acoustic-model <path> Acoustic GGUF path   (env VOXCPM_ACOUSTIC_MODEL)

doctor    Check the VoxCPM2 binary, model files, and ffmpeg.
presets   List the built-in voice presets.

Config example:
  {
    "fps": 30,
    "voice": "dewasa",
    "lines": [
      { "id": "intro", "text": "Halo, selamat datang di cerita kami." }
    ]
  }
`;

function flagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`Flag ${flag} needs a value.`);
  }
  return value;
}

async function cmdGenerate(args: string[]): Promise<void> {
  const configPath = args.find((arg) => !arg.startsWith("--"));
  if (!configPath) throw new Error("generate needs a config file: remotion-voxcpm generate <config.json>");

  const config = JSON.parse(await readFile(configPath, "utf8")) as NarrationConfig;
  const outDir = flagValue(args, "--out") ?? "narration";
  const fpsFlag = flagValue(args, "--fps");

  const options: GenerateOptions = {
    outDir,
    mock: args.includes("--mock"),
    force: args.includes("--force"),
    loudnorm: !args.includes("--no-loudnorm"),
    onLine: ({ id, index, total, cached, durationMs }) => {
      console.log(
        `[${index + 1}/${total}] ${id} — ${(durationMs / 1000).toFixed(2)}s${cached ? " (cached)" : ""}`,
      );
    },
  };
  if (fpsFlag !== undefined) options.fps = Number.parseInt(fpsFlag, 10);
  const bin = flagValue(args, "--bin");
  if (bin !== undefined) options.binPath = bin;
  const baseModel = flagValue(args, "--base-model");
  if (baseModel !== undefined) options.baseModelPath = baseModel;
  const acousticModel = flagValue(args, "--acoustic-model");
  if (acousticModel !== undefined) options.acousticModelPath = acousticModel;

  if (options.mock) {
    console.log("Mock mode: generating silent placeholder audio (no model needed).");
  }
  const manifest = await generateNarration(config, options);
  console.log(
    `\nDone: ${manifest.lines.length} lines, ${(manifest.totalDurationMs / 1000).toFixed(2)}s, ` +
      `${manifest.totalFrames} frames @ ${manifest.fps}fps`,
  );
  console.log(`Manifest: ${path.join(outDir, "manifest.json")}`);
  if (manifest.mock) {
    console.log("Reminder: mock audio is silence. Re-run without --mock for real narration.");
  }
}

async function cmdDoctor(): Promise<void> {
  const checks = await runDoctor();
  let blocked = false;
  for (const check of checks) {
    const mark = check.ok ? "✓" : check.required ? "✗" : "!";
    console.log(`${mark} ${check.name}: ${check.detail}`);
    if (!check.ok && check.hint) console.log(`    → ${check.hint}`);
    if (!check.ok && check.required) blocked = true;
  }
  console.log(
    blocked
      ? "\nReal generation is blocked until the ✗ items are fixed. Mock mode works regardless: --mock"
      : "\nAll required pieces are in place. Happy narrating!",
  );
  if (blocked) process.exitCode = 1;
}

function cmdPresets(): void {
  console.log("Built-in voice presets (use as \"voice\" in your config):\n");
  for (const preset of Object.values(VOICE_PRESETS)) {
    console.log(`  ${preset.name.padEnd(8)} ${preset.label}`);
    console.log(`  ${"".padEnd(8)} design: "(${preset.description})"`);
  }
  console.log(
    "\nCustom voice: set \"prompt\" on a line to any description.\n" +
      "Voice clone:  set \"cloneRef\" to a reference WAV you have rights to use.",
  );
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case "generate":
      await cmdGenerate(args);
      break;
    case "doctor":
      await cmdDoctor();
      break;
    case "presets":
      cmdPresets();
      break;
    case "--version":
    case "-v": {
      const pkg = JSON.parse(
        await readFile(new URL("../package.json", import.meta.url), "utf8"),
      ) as { version: string };
      console.log(pkg.version);
      break;
    }
    case undefined:
    case "help":
    case "--help":
    case "-h":
      console.log(HELP);
      break;
    default:
      console.error(`Unknown command: ${command}\n`);
      console.log(HELP);
      process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
