import { join } from "path";
import { useTheme } from "styled-components";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { wallpaperHandler } from "components/system/Desktop/Wallpapers/handlers";
import {
  BASE_CANVAS_SELECTOR,
  BASE_VIDEO_SELECTOR,
  PRELOAD_ID,
  REDUCED_MOTION_PERCENT,
  STABLE_DIFFUSION_DELAY_IN_MIN,
  WALLPAPER_PATHS,
  WALLPAPER_WORKERS,
  WALLPAPER_WORKER_NAMES,
  bgPositionSize,
  cancelWallpaperRun,
  isCurrentWallpaperRun,
  nextWallpaperRun,
} from "components/system/Desktop/Wallpapers/constants";
import {
  type WallpaperMessage,
  type WallpaperConfig,
  type WallpaperData,
} from "components/system/Desktop/Wallpapers/types";
import { useFileSystem } from "contexts/fileSystem";
import { useSession } from "contexts/session";
import useWorker from "hooks/useWorker";
import {
  ROOM_WALLPAPER,
  SPAN_WALLPAPER,
  isSpanWallpaper,
  loadSpanWallpaper,
} from "utils/embed";
import { isParentPaused, onParentPauseChange } from "utils/embedBridge";
import {
  DEFAULT_WALLPAPER,
  IMAGE_FILE_EXTENSIONS,
  MILLISECONDS_IN_MINUTE,
  NATIVE_IMAGE_FORMATS,
  PICTURES_FOLDER,
  PROMPT_FILE,
  SLIDESHOW_FILE,
  SLIDESHOW_TIMEOUT_IN_MILLISECONDS,
  UNSUPPORTED_SLIDESHOW_EXTENSIONS,
  VIDEO_FILE_EXTENSIONS,
} from "utils/constants";
import {
  bufferToUrl,
  cleanUpBufferUrl,
  createOffscreenCanvas,
  getExtension,
  getSearchParam,
  isBeforeBg,
  parseBgPosition,
  preloadImage,
} from "utils/functions";

let slideshowFiles: string[] = [];

// embedded (the portfolio's monitor passes ?embed=1&quality=low|high), a low
// quality wallpaper renders at half resolution and 30 fps
const EMBED_LOW = { devicePixelRatio: 0.5, maxFps: 30 };
const isLowQualityEmbed = (): boolean =>
  getSearchParam("embed") === "1" && getSearchParam("quality") === "low";

const useWallpaper = (
  desktopRef: React.RefObject<HTMLElement | null>
): void => {
  const { exists, lstat, readFile, readdir, updateFolder, writeFile } =
    useFileSystem();
  const { sessionLoaded, setWallpaper, wallpaperImage, wallpaperFit } =
    useSession();
  const { colors } = useTheme();
  const [wallpaperName] = useMemo(
    () => wallpaperImage.split(" "),
    [wallpaperImage]
  );
  const isAlt = wallpaperImage.endsWith(" ALT");
  // the room's span image replaces the animated wallpaper, so no worker
  const wallpaperWorker = useWorker<void>(
    sessionLoaded && !isSpanWallpaper()
      ? WALLPAPER_WORKERS[wallpaperName]
      : undefined
  );
  const wallpaperTimerRef = useRef(0);
  const wallpaperBlobUrlRef = useRef("");
  const sendFramePacing = useCallback((): void => {
    wallpaperWorker.current?.postMessage({
      framePacing: {
        maxFps: isLowQualityEmbed() ? EMBED_LOW.maxFps : 0,
        // the parent page asked for a pause (it covers us, like the portfolio's race)
        paused: document.hidden || isParentPaused(),
      },
    });
  }, [wallpaperWorker]);
  const failedOffscreenContext = useRef(false);
  const resetWallpaper = useCallback(
    (keepCanvas?: boolean): void => {
      // Unconditional: a superseded async wallpaper must not apply its result
      // even when the canvas is reused by the replacement.
      cancelWallpaperRun();
      desktopRef.current?.querySelector(BASE_VIDEO_SELECTOR)?.remove();

      if (wallpaperBlobUrlRef.current) {
        cleanUpBufferUrl(wallpaperBlobUrlRef.current);
        wallpaperBlobUrlRef.current = "";
      }

      if (!keepCanvas) {
        desktopRef.current?.querySelector(BASE_CANVAS_SELECTOR)?.remove();

        window.WallpaperDestroy?.();
      }

      if (wallpaperName !== "SLIDESHOW") {
        document.documentElement.style.removeProperty("--after-background");
        document.documentElement.style.removeProperty("--before-background");
      }
    },
    [desktopRef, wallpaperName]
  );
  const getPrompts = useCallback(async (): Promise<[string, string][]> => {
    const promptsFilePath = `${PICTURES_FOLDER}/${PROMPT_FILE}`;

    try {
      if (await exists(promptsFilePath)) {
        return JSON.parse(
          (await readFile(promptsFilePath))?.toString() || "[]"
        ) as [string, string][];
      }
    } catch {
      // Use the default prompt if the file is malformed
    }

    return [];
  }, [exists, readFile]);
  const loadWallpaper = useCallback(
    async (keepCanvas?: boolean) => {
      if (
        !desktopRef.current ||
        window.DEBUG_DISABLE_WALLPAPER ||
        getSearchParam("disableWallpaper") === "true"
      ) {
        return;
      }

      let config: WallpaperConfig | undefined;
      const { matches: prefersReducedMotion } = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      );
      let isTopWindow = !window.top || window === window.top;

      if (!isTopWindow) {
        try {
          isTopWindow = window.location.origin !== window.top?.location.origin;
        } catch {
          // Can't read origin, assume top window
          isTopWindow = true;
        }
      }

      if (wallpaperName === "VANTA") {
        config = {
          material: {
            options: {
              wireframe: isAlt || !isTopWindow,
            },
          },
          waveSpeed: prefersReducedMotion ? REDUCED_MOTION_PERCENT : 1,
        };
      } else if (wallpaperImage.startsWith("MATRIX")) {
        config = {
          animationSpeed: prefersReducedMotion ? REDUCED_MOTION_PERCENT : 1,
          volumetric: wallpaperImage.startsWith("MATRIX 3D"),
          ...(isTopWindow && !isAlt
            ? {}
            : {
                fallSpeed: -0.09,
                forwardSpeed: -0.25,
              }),
        };
      } else if (wallpaperName === "STABLE_DIFFUSION") {
        const runId = nextWallpaperRun();

        config = { prompts: await getPrompts() };

        if (!isCurrentWallpaperRun(runId)) return;
      }

      document.documentElement.style.setProperty(
        "background",
        document.documentElement.style.background.replace(/".*"/, "")
      );

      resetWallpaper(keepCanvas);

      if (
        !failedOffscreenContext.current &&
        typeof window.OffscreenCanvas === "function" &&
        wallpaperWorker.current
      ) {
        const workerConfig = {
          config,
          devicePixelRatio: isLowQualityEmbed()
            ? EMBED_LOW.devicePixelRatio
            : 1,
        };

        if (keepCanvas) {
          wallpaperWorker.current.postMessage(workerConfig);
          sendFramePacing();
        } else {
          const offscreen = createOffscreenCanvas(desktopRef.current);

          wallpaperWorker.current.postMessage(
            { canvas: offscreen, ...workerConfig },
            [offscreen]
          );
          sendFramePacing();

          if (wallpaperName === "STABLE_DIFFUSION") {
            const loadingStatus = document.createElement("div");

            loadingStatus.id = "loading-status";

            desktopRef.current?.append(loadingStatus);

            window.WallpaperDestroy = () => {
              loadingStatus.remove();
              window.WallpaperDestroy = undefined;
            };

            wallpaperWorker.current.addEventListener(
              "message",
              ({ data }: { data: WallpaperMessage }) => {
                if (data.type === "[error]") {
                  setWallpaper(DEFAULT_WALLPAPER);
                } else if (data.type) {
                  loadingStatus.textContent = data.message || "";
                } else if (!data.message) {
                  wallpaperTimerRef.current = window.setTimeout(
                    () => loadWallpaper(true),
                    MILLISECONDS_IN_MINUTE *
                      (window.STABLE_DIFFUSION_DELAY_IN_MIN_OVERRIDE ??
                        STABLE_DIFFUSION_DELAY_IN_MIN)
                  );
                }

                loadingStatus.style.display = data.message ? "block" : "none";
              }
            );
          } else {
            wallpaperWorker.current.addEventListener(
              "message",
              ({ data }: { data: WallpaperMessage }) => {
                if (data.type === "[error]") {
                  if (data.message.includes("getContext")) {
                    failedOffscreenContext.current = true;
                    loadWallpaper();
                  } else {
                    setWallpaper("SLIDESHOW");
                  }
                }
              }
            );
          }
        }
      } else if (WALLPAPER_PATHS[wallpaperName]) {
        const fallbackWallpaper = (): void =>
          setWallpaper(
            wallpaperName === DEFAULT_WALLPAPER
              ? "SLIDESHOW"
              : DEFAULT_WALLPAPER
          );
        const runId = nextWallpaperRun();

        WALLPAPER_PATHS[wallpaperName]()
          .then(({ default: wallpaper }) =>
            isCurrentWallpaperRun(runId)
              ? wallpaper?.(desktopRef.current, config, fallbackWallpaper)
              : undefined
          )
          .catch(() => {
            if (isCurrentWallpaperRun(runId)) fallbackWallpaper();
          });
      } else {
        setWallpaper(DEFAULT_WALLPAPER);
      }
    },
    [
      desktopRef,
      getPrompts,
      isAlt,
      resetWallpaper,
      sendFramePacing,
      setWallpaper,
      wallpaperImage,
      wallpaperName,
      wallpaperWorker,
    ]
  );

  // Nothing to animate while hidden, or while the parent page covers us
  // (yassinos:pause and yassinos:resume, checked by the embed bridge)
  useEffect(() => {
    const stopListening = onParentPauseChange(sendFramePacing);

    document.addEventListener("visibilitychange", sendFramePacing);

    return () => {
      document.removeEventListener("visibilitychange", sendFramePacing);
      stopListening();
    };
  }, [sendFramePacing]);
  const getAllImages = useCallback(
    async (baseDirectory: string): Promise<string[]> =>
      (await readdir(baseDirectory)).reduce<Promise<string[]>>(
        async (images, entry) => {
          const entryPath = join(baseDirectory, entry);

          return [
            ...(await images),
            ...((await lstat(entryPath)).isDirectory()
              ? await getAllImages(entryPath)
              : [
                  IMAGE_FILE_EXTENSIONS.has(getExtension(entryPath)) &&
                  !UNSUPPORTED_SLIDESHOW_EXTENSIONS.has(getExtension(entryPath))
                    ? entryPath
                    : "",
                ]),
          ].filter(Boolean);
        },
        Promise.resolve([])
      ),
    [readdir, lstat]
  );
  const getSlideshowUrl = useCallback(
    async (
      currentWallpaperUrl: string,
      isStale: () => boolean
    ): Promise<string> => {
      const slideshowFilePath = `${PICTURES_FOLDER}/${SLIDESHOW_FILE}`;

      if (!(await exists(slideshowFilePath))) {
        await writeFile(
          slideshowFilePath,
          JSON.stringify(
            (await exists(PICTURES_FOLDER))
              ? await getAllImages(PICTURES_FOLDER)
              : []
          )
        );
        await updateFolder(PICTURES_FOLDER, SLIDESHOW_FILE);
      }

      if (slideshowFiles.length === 0) {
        const files = JSON.parse(
          (await readFile(slideshowFilePath))?.toString() || "[]"
        ) as string[];

        if (isStale() || !Array.isArray(files)) return "";

        slideshowFiles = [...new Set(files)].sort(() => Math.random() - 0.5);
      }

      let wallpaperUrl = "";

      do {
        wallpaperUrl = slideshowFiles.shift() || "";

        const [nextWallpaper] = slideshowFiles;

        if (nextWallpaper) {
          document.querySelector(`#${PRELOAD_ID}`)?.remove();

          preloadImage(
            nextWallpaper.startsWith("/")
              ? `${window.location.origin}${nextWallpaper}`
              : nextWallpaper,
            PRELOAD_ID,
            "auto"
          );
        }

        if (wallpaperUrl.startsWith("/")) {
          wallpaperUrl = `${window.location.origin}${wallpaperUrl}`;
        }
      } while (
        currentWallpaperUrl === wallpaperUrl &&
        slideshowFiles.length > 1
      );

      return wallpaperUrl;
    },
    [exists, getAllImages, readFile, updateFolder, writeFile]
  );
  const getFileWallpaper = useCallback(
    async (
      currentWallpaperUrl: string,
      isStale: () => boolean
    ): Promise<WallpaperData | undefined> => {
      if (wallpaperName === "SLIDESHOW") {
        return {
          fallbackBackground: "",
          newWallpaperFit: "fill",
          updateTimeout: SLIDESHOW_TIMEOUT_IN_MILLISECONDS,
          wallpaperUrl: await getSlideshowUrl(currentWallpaperUrl, isStale),
        };
      }

      if (wallpaperHandler[wallpaperName]) {
        return wallpaperHandler[wallpaperName]({ isAlt });
      }

      if (!(await exists(wallpaperImage))) return undefined;

      let fileData = await readFile(wallpaperImage);
      const imgExt = getExtension(wallpaperImage);

      if (!NATIVE_IMAGE_FORMATS.has(imgExt)) {
        const { decodeImageToBuffer } = await import("utils/imageDecoder");
        const decodedData = await decodeImageToBuffer(imgExt, fileData);

        if (decodedData) fileData = decodedData;
      }

      // Once stale, no reset would revoke this URL
      if (isStale()) return undefined;

      wallpaperBlobUrlRef.current = bufferToUrl(fileData);

      return {
        fallbackBackground: "",
        newWallpaperFit: wallpaperFit,
        updateTimeout: 0,
        wallpaperUrl: wallpaperBlobUrlRef.current,
      };
    },
    [
      exists,
      getSlideshowUrl,
      isAlt,
      readFile,
      wallpaperFit,
      wallpaperImage,
      wallpaperName,
    ]
  );
  const loadFileWallpaper = useCallback(async (): Promise<void> => {
    // Read before the reset removes it
    const [, currentWallpaperUrl = ""] =
      /url\((.*)\)/.exec(
        document.documentElement.style.getPropertyValue(
          isBeforeBg() ? "--before-background" : "--after-background"
        )
      ) || [];

    resetWallpaper();

    const runId = nextWallpaperRun();
    const isStale = (): boolean => !isCurrentWallpaperRun(runId);
    const isSlideshow = wallpaperName === "SLIDESHOW";
    let wallpaper: WallpaperData | undefined;

    try {
      wallpaper = await getFileWallpaper(
        currentWallpaperUrl.replaceAll("\\", ""),
        isStale
      );
    } catch {
      // Load the default wallpaper instead
    }

    if (isStale()) return;

    if (!wallpaper?.wallpaperUrl) {
      loadWallpaper();

      return;
    }

    const { fallbackBackground, newWallpaperFit, updateTimeout, wallpaperUrl } =
      wallpaper;

    if (updateTimeout) {
      wallpaperTimerRef.current = window.setTimeout(
        loadFileWallpaper,
        updateTimeout
      );
    }

    if (VIDEO_FILE_EXTENSIONS.has(getExtension(wallpaperImage))) {
      const video = document.createElement("video");

      video.src = wallpaperUrl;

      video.autoplay = true;
      video.controls = false;
      video.disablePictureInPicture = true;
      video.disableRemotePlayback = true;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;

      video.style.position = "absolute";
      video.style.inset = "0";
      video.style.width = "100%";
      video.style.height = "100%";
      video.style.objectFit = "cover";
      video.style.objectPosition = "center center";
      video.style.zIndex = "-1";

      desktopRef.current?.append(video);

      return;
    }

    const applyWallpaper = (url: string): void => {
      if (isStale()) return;

      const wallpaperFitSetting = newWallpaperFit || wallpaperFit;
      let positionSize = bgPositionSize[wallpaperFitSetting];

      if (isSlideshow) {
        try {
          const { searchParams } = new URL(url);
          const { x, y } = Object.fromEntries(searchParams.entries());

          positionSize = `${parseBgPosition(x)} ${parseBgPosition(y)} / cover`;
        } catch {
          // Ignore failure to specify background position
        }
      }

      const repeat = wallpaperFitSetting === "tile" ? "repeat" : "no-repeat";
      const isTopWindow = window === window.top;
      const isAfterNextBackground = isBeforeBg();

      document.documentElement.style.setProperty(
        "--background-transition-timing",
        isSlideshow ? "1.25s" : "0s"
      );
      document.documentElement.style.setProperty(
        `--${isAfterNextBackground ? "after" : "before"}-background`,
        `url(${CSS.escape(
          url
        )}) ${positionSize} ${repeat} fixed border-box border-box ${
          isTopWindow ? colors.background : colors.text
        }`
      );
      document.documentElement.style.setProperty(
        "--after-background-opacity",
        isAfterNextBackground ? "1" : "0"
      );
      document.documentElement.style.setProperty(
        "--before-background-opacity",
        isAfterNextBackground ? "0" : "1"
      );

      if (!isTopWindow) {
        document.documentElement.style.setProperty(
          "--background-blend-mode",
          "difference"
        );
      }
    };

    if (fallbackBackground) {
      const checkImg = new Image();

      checkImg.addEventListener("load", () => applyWallpaper(wallpaperUrl));
      checkImg.addEventListener("error", () =>
        applyWallpaper(fallbackBackground)
      );
      checkImg.decoding = "async";
      checkImg.src = wallpaperUrl;
    } else {
      applyWallpaper(wallpaperUrl);
    }
  }, [
    colors,
    desktopRef,
    getFileWallpaper,
    loadWallpaper,
    resetWallpaper,
    wallpaperFit,
    wallpaperImage,
    wallpaperName,
  ]);

  // the room's still image, painted once it's decoded: embedded in the room
  // (wallpaper=span) the part behind the main screen, else the whole design
  const loadRoomWallpaper = useCallback((): void => {
    if (
      window.DEBUG_DISABLE_WALLPAPER ||
      getSearchParam("disableWallpaper") === "true"
    ) {
      return;
    }

    const { position, size, url } = isSpanWallpaper()
      ? SPAN_WALLPAPER
      : ROOM_WALLPAPER;

    resetWallpaper();

    const runId = nextWallpaperRun();

    loadSpanWallpaper()
      .then(() => {
        if (!isCurrentWallpaperRun(runId)) return;

        const { style } = document.documentElement;

        style.removeProperty("--background-blend-mode");
        style.setProperty(
          "--after-background",
          `url("${url}") ${position} / ${size} no-repeat ${colors.background}`
        );
        style.setProperty("--after-background-opacity", "1");
        style.setProperty("--before-background-opacity", "0");
      })
      .catch(() => {
        // the theme's background colour stays
      });
  }, [colors.background, resetWallpaper]);

  useEffect(() => {
    if (sessionLoaded) {
      if (isSpanWallpaper() || wallpaperName === DEFAULT_WALLPAPER) {
        loadRoomWallpaper();
      } else if (
        wallpaperName &&
        !WALLPAPER_WORKER_NAMES.includes(wallpaperName)
      ) {
        loadFileWallpaper();
      } else {
        loadWallpaper();
      }
    }

    return () => {
      window.clearTimeout(wallpaperTimerRef.current);
      wallpaperTimerRef.current = 0;
    };
  }, [
    loadFileWallpaper,
    loadRoomWallpaper,
    loadWallpaper,
    sessionLoaded,
    wallpaperName,
  ]);

  useEffect(() => {
    const resizeListener = (): void => {
      if (!desktopRef.current || !WALLPAPER_PATHS[wallpaperName]) return;

      const desktopRect = desktopRef.current.getBoundingClientRect();

      wallpaperWorker.current?.postMessage(desktopRect);

      const canvasElement =
        desktopRef.current.querySelector(BASE_CANVAS_SELECTOR);

      if (canvasElement instanceof HTMLCanvasElement) {
        canvasElement.style.width = `${desktopRect.width}px`;
        canvasElement.style.height = `${desktopRect.height}px`;
      }
    };

    window.addEventListener("resize", resizeListener, { passive: true });

    return () => window.removeEventListener("resize", resizeListener);
  }, [desktopRef, wallpaperName, wallpaperWorker]);
};

export default useWallpaper;
