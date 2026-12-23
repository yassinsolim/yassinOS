import { existsSync } from "fs";
import { join } from "path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import ProjectReel, {
  getReelMedia,
} from "components/apps/Portfolio/ProjectReel";
import { projects } from "components/apps/Portfolio/data";
import { setParentPaused } from "utils/embedBridge";

const REELS = {
  AetherVSR: "aethervsr",
  Bowstack: "bowstack",
  "Call of Duty: Android ports": "cod-ports",
  NavOSS: "navoss",
  "Nordschleife Racer": "yassin-app",
  Waybionic: "waybionic",
  WebStrafe: "webstrafe",
  soundalike: "soundalike",
};
const media = getReelMedia("navoss");
const play = jest.fn(() => Promise.resolve());
const pause = jest.fn();
const onWatchingChange = jest.fn();
let reducedMotion = false;
let motionListeners: (() => void)[] = [];
let seen: ((isIntersecting: boolean) => void)[] = [];
let container: HTMLElement;
let root: Root;

const findDialog = (): HTMLDialogElement | null =>
  container.querySelector("dialog");
const render = (paused = false): void =>
  act(() =>
    root.render(
      <ProjectReel
        name="NavOSS"
        onWatchingChange={onWatchingChange}
        paused={paused}
        reel="navoss"
      />
    )
  );
const scrollTo = (isIntersecting: boolean): void =>
  act(() => seen.forEach((report) => report(isIntersecting)));
const openDialog = (): HTMLDialogElement => {
  act(() => container.querySelector<HTMLButtonElement>(".reel")?.click());

  return findDialog() as HTMLDialogElement;
};
const press = (from: Element, to: Element = from): void =>
  act(() => {
    from.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    to.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

beforeAll(() => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    IntersectionObserver: class {
      public constructor(callback: IntersectionObserverCallback) {
        seen.push((isIntersecting) =>
          callback(
            [{ isIntersecting } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          )
        );
      }

      public readonly disconnect = jest.fn();

      public readonly observe = jest.fn();
    },
  });
  Object.assign(window, {
    matchMedia: () => ({
      addEventListener: (_type: string, listener: () => void) =>
        motionListeners.push(listener),
      matches: reducedMotion,
      removeEventListener: jest.fn(),
    }),
  });
  Object.assign(HTMLMediaElement.prototype, { pause, play });
  // jsdom has <dialog> but none of its methods
  Object.assign(HTMLDialogElement.prototype, {
    close(this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    },
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
  });
});

beforeEach(() => {
  reducedMotion = false;
  motionListeners = [];
  seen = [];
  container = document.createElement("div");
  container.className = "scroll";
  document.body.append(container);
  root = createRoot(container);
  jest.clearAllMocks();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("project reels", () => {
  test("the eight flagship projects each have their own reel", () => {
    expect(
      Object.fromEntries(
        projects.flatMap(({ name, reel }) => (reel ? [[name, reel]] : []))
      )
    ).toEqual(REELS);
  });

  test("every reel has its poster and both videos in public", () => {
    const missing = Object.values(REELS)
      .flatMap((reel) => Object.values(getReelMedia(reel)))
      .filter((path) => !existsSync(join(process.cwd(), "public", path)));

    expect(missing).toEqual([]);
  });
});

describe("preview", () => {
  test("shows a sized poster and offers AV1 before H.264", () => {
    render();

    const poster = container.querySelector<HTMLImageElement>(".reel img");
    const video = container.querySelector<HTMLVideoElement>(".reel video");

    expect(poster?.getAttribute("src")).toBe(media.poster);
    expect(poster?.getAttribute("loading")).toBe("lazy");
    expect([poster?.width, poster?.height]).toEqual([1280, 720]);
    expect(
      [...(video?.querySelectorAll("source") || [])].map((source) => [
        source.getAttribute("src"),
        source.type,
      ])
    ).toEqual([
      [media.av1, 'video/mp4; codecs="av01.0.08M.08"'],
      [media.h264, "video/mp4"],
    ]);
    expect(video?.preload).toBe("none");
    expect(video?.muted).toBe(true);
    expect(video?.loop).toBe(true);
    expect(play).not.toHaveBeenCalled();
  });

  test("plays in view and pauses out of view", () => {
    render();
    scrollTo(true);
    expect(play).toHaveBeenCalledTimes(1);

    pause.mockClear();
    scrollTo(false);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledTimes(1);
  });

  test("pauses while the app holds it", () => {
    render();
    scrollTo(true);
    pause.mockClear();
    render(true);
    expect(pause).toHaveBeenCalledTimes(1);
  });

  test("pauses while the page embedding yassinOS asks for it", () => {
    render();
    scrollTo(true);
    pause.mockClear();
    act(() => setParentPaused(true));
    expect(pause).toHaveBeenCalledTimes(1);

    act(() => setParentPaused(false));
    expect(play).toHaveBeenCalledTimes(2);
  });

  test("stays on the poster with reduced motion, and still opens", () => {
    reducedMotion = true;
    render();
    scrollTo(true);
    expect(play).not.toHaveBeenCalled();
    expect(openDialog().open).toBe(true);
  });

  test("stops when reduced motion is turned on while playing", () => {
    render();
    scrollTo(true);
    pause.mockClear();
    reducedMotion = true;
    act(() => motionListeners.forEach((listener) => listener()));
    expect(pause).toHaveBeenCalledTimes(1);
  });
});

describe("dialog", () => {
  test("opens on click with controls, and reports it", () => {
    render();

    const dialog = openDialog();
    const video = dialog.querySelector("video");
    const title = dialog.querySelector("h3");
    const labelledBy = dialog.getAttribute("aria-labelledby");

    expect(dialog.open).toBe(true);
    expect(dialog.matches('[aria-modal="true"]')).toBe(true);
    expect(title?.textContent).toBe("NavOSS");
    expect(title?.id).toBe(labelledBy);
    expect(document.activeElement?.textContent).toBe("Close");
    expect(video?.controls).toBe(true);
    expect(video?.autoplay).toBe(true);
    expect(video?.muted).toBe(true);
    expect(onWatchingChange).toHaveBeenLastCalledWith(true);
  });

  test("closes on Escape, keeps the key and gives the focus back", () => {
    render();

    const dialog = openDialog();
    const escape = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
    });

    act(() => {
      dialog.dispatchEvent(escape);
    });

    expect(escape.defaultPrevented).toBe(true);
    expect(findDialog()).toBeNull();
    expect(document.activeElement).toBe(container.querySelector(".reel"));
    expect(onWatchingChange).toHaveBeenLastCalledWith(false);
  });

  test("closes from its button", () => {
    render();
    press(openDialog().querySelector("button") as HTMLButtonElement);
    expect(findDialog()).toBeNull();
  });

  test("closes on the backdrop, not on the video or a drag off it", () => {
    render();

    const dialog = openDialog();
    const video = dialog.querySelector("video") as HTMLVideoElement;

    press(video);
    press(video, dialog);
    expect(findDialog()).toBe(dialog);

    press(dialog);
    expect(findDialog()).toBeNull();
  });
});
