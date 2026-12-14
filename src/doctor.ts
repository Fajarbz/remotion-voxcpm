import { spawn } from "node:child_process";
import { access, constants } from "node:fs/promises";
import { resolvePaths } from "./generate.js";
import type { GenerateOptions } from "./types.js";

export interface DoctorCheck {
  name: string;
  ok: boolean;
  /** Required checks block real generation; optional ones only degrade it. */
  required: boolean;
  detail: string;
  hint?: string;
}

async function fileOk(file: string): Promise<boolean> {
  try {
    await access(file, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

function commandOk(command: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(command, ["-version"], { stdio: "ignore" });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}

/**
 * Check everything real (non-mock) generation needs, with a fix hint for
 * each missing piece. Mock mode needs none of this — only Node.
 */
export async function runDoctor(
  options: Partial<GenerateOptions> = {},
): Promise<DoctorCheck[]> {
  const paths = resolvePaths({ outDir: ".", ...options });
  const checks: DoctorCheck[] = [];

  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  checks.push({
    name: "Node.js >= 18",
    ok: nodeMajor >= 18,
    required: true,
    detail: `found ${process.versions.node}`,
    ...(nodeMajor >= 18 ? {} : { hint: "Install Node 18 or newer from https://nodejs.org" }),
  });

  const binOk = await fileOk(paths.binPath);
  checks.push({
    name: "voxcpm2-cli binary",
    ok: binOk,
    required: true,
    detail: binOk ? paths.binPath : `not found at ${paths.binPath}`,
    ...(binOk
      ? {}
      : {
          hint:
            "Build it from https://github.com/tc-mb/llama.cpp-omni, then set VOXCPM_BIN to the voxcpm2-cli path.",
        }),
  });

  for (const [name, file, env] of [
    ["VoxCPM2 base model (GGUF)", paths.baseModelPath, "VOXCPM_BASE_MODEL"],
    ["VoxCPM2 acoustic model (GGUF)", paths.acousticModelPath, "VOXCPM_ACOUSTIC_MODEL"],
  ] as const) {
    const ok = await fileOk(file);
    checks.push({
      name,
      ok,
      required: true,
      detail: ok ? file : `not found at ${file}`,
      ...(ok
        ? {}
        : {
            hint:
              `Download from https://huggingface.co/DennisHuang648/VoxCPM2-GGUF ` +
              `(~3.4 GB total for both files), then set ${env}.`,
          }),
    });
  }

  const ffmpegOk = await commandOk("ffmpeg");
  checks.push({
    name: "ffmpeg (loudness normalization)",
    ok: ffmpegOk,
    required: false,
    detail: ffmpegOk ? "found" : "not found — generation still works, audio may be quiet",
    ...(ffmpegOk ? {} : { hint: "Install ffmpeg from https://ffmpeg.org/download.html" }),
  });

  const ffprobeOk = await commandOk("ffprobe");
  checks.push({
    name: "ffprobe (duration measurement)",
    ok: ffprobeOk,
    required: false,
    detail: ffprobeOk ? "found" : "not found — built-in WAV parser will be used",
  });

  return checks;
}
