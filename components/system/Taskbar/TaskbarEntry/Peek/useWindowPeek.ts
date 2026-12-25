import { useEffect, useState } from "react";
import { useProcesses } from "contexts/process";
import {
  MAX_ICON_SIZE,
  MILLISECONDS_IN_SECOND,
  ONE_TIME_PASSIVE_EVENT,
  PEEK_MAX_WIDTH,
} from "utils/constants";
import {
  getExtension,
  getHtmlToImage,
  imageSrc as getImageSrc,
  isCanvasDrawn,
} from "utils/functions";

const FPS = 15;

const renderFrame = async (
  previewElement: HTMLElement,
  animate: React.RefObject<boolean>,
  callback: (url: string) => void
): Promise<void> => {
  if (!animate.current) return;

  const nextFrame = (): number =>
    window.requestAnimationFrame(() =>
      renderFrame(previewElement, animate, callback)
    );
  const htmlToImage = await getHtmlToImage();
  let dataCanvas: HTMLCanvasElement | undefined;

  try {
    const spacing =
      previewElement.tagName === "VIDEO" ? { margin: "0", padding: "0" } : {};

    dataCanvas = await htmlToImage?.toCanvas(previewElement, {
      ...(previewElement.clientWidth > PEEK_MAX_WIDTH && {
        canvasHeight: Math.round(
          (PEEK_MAX_WIDTH / previewElement.clientWidth) *
            previewElement.clientHeight
        ),
        canvasWidth: PEEK_MAX_WIDTH,
      }),
      filter: (element) => !(element instanceof HTMLSourceElement),
      skipAutoScale: true,
      style: {
        inset: "0",
        ...spacing,
      },
    });
  } catch {
    // Ignore failure to capture
  }

  if (dataCanvas && dataCanvas.width > 0 && dataCanvas.height > 0) {
    if (isCanvasDrawn(dataCanvas)) {
      const previewImage = new Image();
      const dataUrl = dataCanvas.toDataURL();

      previewImage.addEventListener(
        "load",
        () => {
          if (!animate.current) return;
          callback(dataUrl);
          window.setTimeout(nextFrame, MILLISECONDS_IN_SECOND / FPS);
        },
        ONE_TIME_PASSIVE_EVENT
      );
      previewImage.decoding = "async";
      previewImage.src = dataUrl;
    } else {
      nextFrame();
    }
  }
};

const useWindowPeek = (id: string): string => {
  const {
    processes: { [id]: process },
  } = useProcesses();
  const { hidePeek, peekElement, peekImage, componentWindow, icon } =
    process || {};
  const [imageSrc, setImageSrc] = useState("");

  useEffect(() => {
    // Scoped to this run, so a re-run cannot revive the previous capture loop
    const animate = { current: true };
    let previewTimer = 0;

    if (hidePeek || peekImage) {
      setImageSrc(
        peekImage || getImageSrc(icon, MAX_ICON_SIZE, 1, getExtension(icon))
      );
    } else {
      const previewElement = peekElement || componentWindow;

      if (previewElement) {
        previewTimer = window.setTimeout(
          () =>
            window.requestAnimationFrame(() =>
              renderFrame(previewElement, animate, setImageSrc)
            ),
          document.querySelector(".peekWindow") ? 0 : MILLISECONDS_IN_SECOND / 2
        );
      }
    }

    return () => {
      window.clearTimeout(previewTimer);
      animate.current = false;
    };
  }, [componentWindow, hidePeek, icon, peekElement, peekImage]);

  return imageSrc;
};

export default useWindowPeek;
