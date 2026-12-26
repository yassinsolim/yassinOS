import { type OffscreenRenderProps } from "components/system/Desktop/Wallpapers/types";
import {
  type LocaleTimeDate,
  formatLocaleDateTime,
  CLOCK_TEXT_HEIGHT_OFFSET,
} from "components/system/Taskbar/Clock/functions";
import { getNtpAdjustedTime } from "components/system/Taskbar/Clock/ntp";
import { type ClockSource } from "contexts/session/types";
import formats from "styles/defaultTheme/formats";

const MILLISECONDS_IN_SECOND = 1000;

const fontSize = "12px";
const textColor = "rgba(255, 255, 255, 90%)";

let mode: ClockSource;
let offscreenCanvas: OffscreenCanvas;
let offscreenContext: OffscreenCanvasRenderingContext2D;

const getNow = (): Date =>
  !mode || mode === "local" ? new Date() : getNtpAdjustedTime();

const textPosition = {
  x: 0,
  y: 0,
};

const styleClock = (): void => {
  offscreenContext.scale(global.devicePixelRatio, global.devicePixelRatio);
  offscreenContext.fillStyle = textColor;
  offscreenContext.font = `${fontSize} ${formats.systemFont}`;
  offscreenContext.textAlign = "center";
  offscreenContext.textBaseline = "middle";

  textPosition.y =
    Math.floor(offscreenCanvas.height / global.devicePixelRatio / 2) +
    CLOCK_TEXT_HEIGHT_OFFSET;
  textPosition.x = Math.floor(
    offscreenCanvas.width / global.devicePixelRatio / 2
  );
};

const drawClockText = (dateTime: LocaleTimeDate): void => {
  if (!offscreenContext) {
    offscreenContext = offscreenCanvas.getContext(
      "2d"
    ) as OffscreenCanvasRenderingContext2D;

    if (!offscreenContext) return;

    styleClock();
  }

  offscreenContext.clearRect(
    0,
    0,
    offscreenCanvas.width,
    offscreenCanvas.height
  );
  offscreenContext.fillText(dateTime.time, textPosition.x, textPosition.y);
};

let lastTick: LocaleTimeDate | undefined;

const sendTick = (dateTime = formatLocaleDateTime(getNow())): void => {
  lastTick = dateTime;
  globalThis.postMessage(dateTime);
  if (offscreenCanvas) drawClockText(dateTime);
};

// checked every second to follow sleep and clock changes, but the text only
// changes once a minute: no message, redraw or compositor frame in between
const sendChangedTick = (): void => {
  const dateTime = formatLocaleDateTime(getNow());

  if (dateTime.time !== lastTick?.time || dateTime.date !== lastTick.date) {
    sendTick(dateTime);
  }
};

// paused (the embedding page covers us), the clock stops ticking
type ClockPause = { paused: boolean };

let paused = false;
let alignTimer: ReturnType<typeof setTimeout> | undefined;
let tickTimer: ReturnType<typeof setInterval> | undefined;

const stopTicking = (): void => {
  globalThis.clearTimeout(alignTimer);
  globalThis.clearInterval(tickTimer);
  alignTimer = undefined;
  tickTimer = undefined;
};

const startTicking = (): void => {
  stopTicking();
  sendTick();
  alignTimer = globalThis.setTimeout(() => {
    sendChangedTick();
    tickTimer = globalThis.setInterval(sendChangedTick, MILLISECONDS_IN_SECOND);
  }, MILLISECONDS_IN_SECOND - new Date().getMilliseconds());
};

const isClockPause = (data: unknown): data is ClockPause =>
  typeof (data as Partial<ClockPause> | null)?.paused === "boolean";

let initialized = false;

globalThis.addEventListener(
  "message",
  ({
    data,
  }: {
    data: ClockPause | ClockSource | OffscreenRenderProps | "init";
  }) => {
    if (!initialized) {
      if (data === "init") {
        initialized = true;
        globalThis.postMessage("source");
      }
      return;
    }

    if (isClockPause(data)) {
      ({ paused } = data);

      if (paused) stopTicking();
      else if (mode) startTicking();

      return;
    }

    if (
      "OffscreenCanvas" in global &&
      (data as OffscreenRenderProps)?.devicePixelRatio
    ) {
      const { canvas, clockSize, devicePixelRatio } =
        data as OffscreenRenderProps;

      global.devicePixelRatio = devicePixelRatio;

      if (canvas instanceof OffscreenCanvas) {
        offscreenCanvas = canvas;
      }

      if (
        offscreenCanvas instanceof OffscreenCanvas &&
        clockSize?.height &&
        clockSize?.width &&
        devicePixelRatio
      ) {
        offscreenCanvas.height = Math.floor(
          Number(clockSize.height) * devicePixelRatio
        );
        offscreenCanvas.width = Math.floor(
          Number(clockSize.width) * devicePixelRatio
        );
        styleClock();
      }

      sendTick();

      return;
    }

    if (data === "local" || data === "ntp") mode = data;

    if (paused) sendTick();
    else startTicking();
  },
  { passive: true }
);
