import { AbsoluteFill, Composition, staticFile } from "remotion";
import { Narration, Subtitles, narrationMetadata } from "remotion-voxcpm/remotion";
import type { NarrationManifest } from "remotion-voxcpm";
import manifestJson from "./manifest.json";

// manifest.json is produced by:
//   npx remotion-voxcpm generate config.json --out . --mock     (silent placeholder)
//   npx remotion-voxcpm generate config.json --out .            (real VoxCPM2 audio)
// Copy the generated audio/ folder into your Remotion project's public/
// directory so staticFile() can serve it.
const manifest = manifestJson as NarrationManifest;

const Storybook: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#1b2340" }}>
      {/* Your scenes go here. Use manifest.lines[i].startFrame / endFrame
          (and the visual payload) to cut visuals exactly on narration. */}
      <Narration manifest={manifest} srcFor={(line) => staticFile(line.audioFile)} />
      <Subtitles manifest={manifest} highlight={["Nara", "cahaya", "lentera"]} />
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Storybook"
      component={Storybook}
      width={1920}
      height={1080}
      // Duration and fps come from the measured narration, not a guess.
      calculateMetadata={() => narrationMetadata(manifest)}
    />
  );
};
