import { emulatorCores } from "components/apps/Emulator/config";
import {
  config,
  CONTROL_BAR_HEIGHT,
  DEFAULT_QUALITY_SIZE,
  YT_TYPE,
  VideoResizeKey,
  ytQualitySizeMap,
} from "components/apps/VideoPlayer/config";

describe("Emulator cores", () => {
  test("lists one core per console with its extensions", () => {
    expect(emulatorCores["Super Nintendo Entertainment System"]).toEqual({
      core: "snes",
      ext: [".sfc", ".smc"],
    });
    expect(emulatorCores["Sega Genesis / Mega Drive"]).toEqual({
      core: "segaMD",
      ext: [".gen", ".md", ".smd"],
    });
  });

  test("uses a distinct core per console", () => {
    const cores = Object.values(emulatorCores).map(({ core }) => core);

    // The Game Boy and Game Boy Color share the `gb` core
    const nonShared = cores.filter((core) => core !== "gb");

    expect(new Set(nonShared).size).toBe(nonShared.length);
  });

  test("every extension starts with a dot and is unique within a console", () => {
    Object.values(emulatorCores).forEach(({ ext }) => {
      ext.forEach((extension) => expect(extension).toMatch(/^\./));
      expect(new Set(ext).size).toBe(ext.length);
    });
  });
});

describe("VideoPlayer config", () => {
  test("keeps the control bar above the video and auto plays", () => {
    expect(CONTROL_BAR_HEIGHT).toBe(30);
    expect(config.autoplay).toBe(true);
    expect(config.inactivityTimeout).toBeGreaterThan(0);
  });

  test("sizes every YouTube quality as width x height", () => {
    Object.values(ytQualitySizeMap).forEach(([height, width]) => {
      expect(width).toBeGreaterThan(height);
      expect(height).toBeGreaterThan(0);
    });
    expect(ytQualitySizeMap.medium).toEqual(DEFAULT_QUALITY_SIZE);
  });

  test("scales the video by each quality step's ratio", () => {
    Object.keys(VideoResizeKey).forEach((key) => {
      const scale = VideoResizeKey[key];

      expect(scale).toBeGreaterThan(0);
    });
    expect(VideoResizeKey["1"]).toBe(4);
    expect(VideoResizeKey["4"]).toBe(0.5);
  });

  test("plays youtube through its own mime type", () => {
    expect(YT_TYPE).toBe("video/youtube");
  });
});
