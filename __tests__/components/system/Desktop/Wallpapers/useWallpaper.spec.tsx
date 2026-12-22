/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import useWallpaper from "components/system/Desktop/Wallpapers/useWallpaper";
import themes from "styles/themes";

const mockSetWallpaper = jest.fn();
const mockWriteFile = jest.fn();
const mockFiles: Record<string, Promise<Buffer>> = {};
let mockWallpaperImage = "";

jest.mock("contexts/session", () => ({
  useSession: () => ({
    sessionLoaded: true,
    setWallpaper: mockSetWallpaper,
    wallpaperFit: "fill",
    wallpaperImage: mockWallpaperImage,
  }),
}));
jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    exists: (path: string) => Promise.resolve(path in mockFiles),
    readFile: (path: string) => mockFiles[path] ?? Promise.resolve(),
    updateFolder: () => Promise.resolve(),
    writeFile: (...args: unknown[]) => {
      mockWriteFile(...args);

      return Promise.resolve(true);
    },
  };

  return { useFileSystem: () => fileSystem };
});
jest.mock("hooks/useWorker", () => {
  const worker = {};

  return { __esModule: true, default: () => worker };
});

const desktopRef = createRef<HTMLDivElement>();

const Desktop: FC = () => {
  useWallpaper(desktopRef);

  return <div ref={desktopRef} />;
};

const getBackground = (): string =>
  ["before", "after"]
    .map((layer) =>
      document.documentElement.style.getPropertyValue(`--${layer}-background`)
    )
    .join("");

describe("wallpaper", () => {
  const revokeObjectURL = jest.fn();
  let root: Root;
  const setWallpaperImage = (wallpaperImage: string): Promise<void> =>
    act(async () => {
      mockWallpaperImage = wallpaperImage;
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <Desktop />
        </ThemeProvider>
      );
    });

  beforeEach(() => {
    let blobCount = 0;

    jest.clearAllMocks();
    Object.keys(mockFiles).forEach((path) => delete mockFiles[path]);
    Object.assign(globalThis, {
      CSS: { escape: (value: string) => value },
      IS_REACT_ACT_ENVIRONMENT: true,
      matchMedia: () => ({ matches: false }),
    });
    Object.assign(URL, {
      createObjectURL: () => {
        blobCount += 1;

        return `blob:${blobCount}`;
      },
      revokeObjectURL,
    });
    document.documentElement.removeAttribute("style");
    root = createRoot(document.createElement("div"));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
  });

  test("ignores an image which is read after another one was picked", async () => {
    let readSlowImage: (data: Buffer) => void = jest.fn();

    mockFiles["/slow.png"] = new Promise((resolve) => {
      readSlowImage = resolve;
    });
    mockFiles["/fast.png"] = Promise.resolve(Buffer.from("fast"));

    await setWallpaperImage("/slow.png");
    await setWallpaperImage("/fast.png");

    const background = getBackground();

    expect(background).toContain("blob:1");

    await act(async () => readSlowImage(Buffer.from("slow")));

    expect(getBackground()).toBe(background);
  });

  test("keeps the new wallpaper when the previous one fails to load", async () => {
    let failImage: (error: Error) => void = jest.fn();

    mockFiles["/broken.png"] = new Promise((_resolve, reject) => {
      failImage = reject;
    });
    mockFiles["/fast.png"] = Promise.resolve(Buffer.from("fast"));

    await setWallpaperImage("/broken.png");
    await setWallpaperImage("/fast.png");
    await act(async () => failImage(new Error("EIO")));

    expect(mockSetWallpaper).not.toHaveBeenCalled();
    expect(getBackground()).toContain("blob:1");
  });

  test("releases the video of the previous wallpaper", async () => {
    mockFiles["/video.mp4"] = Promise.resolve(Buffer.from("video"));
    mockFiles["/image.png"] = Promise.resolve(Buffer.from("image"));

    await setWallpaperImage("/video.mp4");

    expect(desktopRef.current?.querySelector("video")?.src).toBe("blob:1");

    await setWallpaperImage("/image.png");

    expect(desktopRef.current?.querySelector("video")).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });

  test("writes an empty slideshow when there are no pictures", async () => {
    await setWallpaperImage("SLIDESHOW");

    const [[, slideshow]] = mockWriteFile.mock.calls as [[string, string]];

    expect(JSON.parse(slideshow)).toStrictEqual([]);
    expect(mockSetWallpaper).toHaveBeenCalledTimes(1);
  });
});
