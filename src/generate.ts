import { spawn } from "node:child_process";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { cacheKeyFor } from "./cache.js";
import { buildManifest, type TimedLine } from "./manifest.js";
import { buildPromptText, DEFAULT_VOICE } from "./presets.js";
import type { GenerateOptions, NarrationConfig, NarrationManifest } from "./types.js";
import { estimateDurationMs, silentWav, wavDurationMs } from "./wav.js";

export interface ResolvedPaths {
  binPath: string;
  baseModelPath: string;
  acousticModelPath: string;
}

/**
 * Where the VoxCPM2 runtime and weights live. Explicit options win, then
 * environment variables, then the conventional layout from the README:
 * `./voxcpm/voxcpm2-cli` and `./voxcpm/models/*.gguf` relative to cwd.
 */
export function resolvePaths(options: GenerateOptions): ResolvedPaths {
  return {
    binPath: options.binPath ?? process.env.VOXCPM_BIN ?? "voxcpm2-cli",
    baseModelPath:
      options.baseModelPath ??
      process.env.VOXCPM_BASE_MODEL ??
      path.join("voxcpm", "models", "VoxCPM2-BaseLM-Q8_0.gguf"),
    acousticModelPath:
      options.acousticModelPath ??
      process.env.VOXCPM_ACOUSTIC_MODEL ??
      path.join("voxcpm", "models", "VoxCPM2-Acoustic-F16.gguf"),
  };
}

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with code ${code}: ${stderr.trim().slice(-500)}`));
    });
  });
}

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * Duration of a generated WAV. ffprobe is authoritative when present;
 * otherwise the built-in WAV parser handles it. Either way the manifest
 * gets a measured duration, never an estimate (mock mode aside).
 */
export async function measureDurationMs(file: string): Promise<number> {
  try {
    const seconds = await new Promise<string>((resolve, reject) => {
      const child = spawn(
        "ffprobe",
        ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
        { stdio: ["ignore", "pipe", "pipe"] },
      );
      let out = "";
      child.stdout.on("data", (chunk: Buffer) => {
        out += chunk.toString();
      });
      child.on("error", reject);
      child.on("close", (code) =>
        code === 0 ? resolve(out.trim()) : reject(new Error(`ffprobe exited ${code}`)),
      );
    });
    const parsed = Number.parseFloat(seconds);
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed * 1000);
    throw new Error("ffprobe returned no duration");
  } catch {
    return wavDurationMs(await readFile(file));
  }
}

function validateConfig(config: NarrationConfig): void {
  if (!Array.isArray(config.lines) || config.lines.length === 0) {
    throw new Error("Config must contain at least one line in `lines`.");
  }
  const seen = new Set<string>();
  for (const line of config.lines) {
    if (!/^[A-Za-z0-9_-]+$/.test(line.id)) {
      throw new Error(
        `Line id "${line.id}" is not file-safe. Use letters, digits, "-" and "_" only.`,
      );
    }
    if (seen.has(line.id)) throw new Error(`Duplicate line id "${line.id}".`);
    seen.add(line.id);
    if (!line.text?.trim()) throw new Error(`Line "${line.id}" has empty text.`);
  }
}

/**
 * Generate narration audio for every line and write `manifest.json`.
 *
 * Real mode shells out to voxcpm2-cli once per uncached line:
 *   voxcpm2-cli --cpu --n-gpu-layers 0 [-r ref.wav] -t "(voice)text" \
 *     -o out.wav <base.gguf> <acoustic.gguf>
 * Both CPU flags are required — `--cpu` alone does not disable GPU layers
 * in llama.cpp-omni builds. Expect minutes per sentence on CPU; the
 * content-hash cache means you only pay that once per unique line.
 */
export async function generateNarration(
  config: NarrationConfig,
  options: GenerateOptions,
): Promise<NarrationManifest> {
  validateConfig(config);
  const fps = options.fps ?? config.fps ?? 30;
  const mock = options.mock ?? false;
  const defaultVoice = config.voice ?? DEFAULT_VOICE;
  const paths = resolvePaths(options);

  const audioDir = path.join(options.outDir, "audio");
  const cacheDir = path.join(options.outDir, ".cache");
  await mkdir(audioDir, { recursive: true });
  await mkdir(cacheDir, { recursive: true });

  if (!mock) {
    for (const [label, file] of [
      ["voxcpm2-cli binary", paths.binPath],
      ["base model", paths.baseModelPath],
      ["acoustic model", paths.acousticModelPath],
    ] as const) {
      if (!(await exists(file))) {
        throw new Error(
          `Missing ${label}: ${file}\n` +
            "Run `remotion-voxcpm doctor` for setup help, or use --mock to test the pipeline without the model.",
        );
      }
    }
  }

  const timed: TimedLine[] = [];

  for (const [index, line] of config.lines.entries()) {
    const key = cacheKeyFor(line, { defaultVoice, mock });
    const cacheFile = path.join(cacheDir, `${key}.wav`);
    const audioFile = `audio/${line.id}.wav`;
    const outFile = path.join(options.outDir, audioFile);
    const cached = !options.force && (await exists(cacheFile));

    if (!cached) {
      if (mock) {
        await writeFile(cacheFile, silentWav(estimateDurationMs(line.text)));
      } else {
        const args = ["--cpu", "--n-gpu-layers", "0"];
        if (line.cloneRef) args.push("-r", line.cloneRef);
        args.push(
          "-t",
          buildPromptText(line, defaultVoice),
          "-o",
          cacheFile,
          paths.baseModelPath,
          paths.acousticModelPath,
        );
        await run(paths.binPath, args);

        // Voice designs (especially child/teen) can come out very quiet;
        // normalize to a broadcast-friendly loudness when ffmpeg exists.
        if (options.loudnorm ?? true) {
          const normalized = `${cacheFile}.norm.wav`;
          try {
            await run("ffmpeg", [
              "-y",
              "-v",
              "error",
              "-i",
              cacheFile,
              "-af",
              "loudnorm=I=-16:TP=-1.5:LRA=11",
              normalized,
            ]);
            await copyFile(normalized, cacheFile);
          } catch {
            // ffmpeg is optional; keep the raw generation.
          }
        }
      }
    }

    await copyFile(cacheFile, outFile);
    const durationMs = await measureDurationMs(outFile);
    timed.push({ line, audioFile, durationMs });
    options.onLine?.({
      id: line.id,
      index,
      total: config.lines.length,
      cached,
      durationMs,
    });
  }

  const manifest = buildManifest(timed, {
    fps,
    mock,
    ...(config.gapAfterMs !== undefined ? { defaultGapAfterMs: config.gapAfterMs } : {}),
  });
  await writeFile(
    path.join(options.outDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}
