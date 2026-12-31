import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { captureLayout, encodeLayout, restoreLayout } from "shell/layout";
import { manifestById } from "shell/manifest";
import { closeWindow, emptyShell, openProcess } from "shell/model";
import NextDesktop from "shell/next/NextDesktop";

const mockStore = {
  read: jest.fn(),
  remove: jest.fn(),
  write: jest.fn<Promise<void>, [key: string, bytes: Uint8Array]>(),
};

jest.mock("shell/storage", () => ({
  openShellStore: () => Promise.resolve(mockStore),
}));
jest.mock("shell/next/AppHost", () => ({
  __esModule: true,
  default: () => "",
}));

const FRAME = {
  appId: "frame-monitor",
  height: 280,
  title: "Frame time",
  width: 360,
};
const open = (state = emptyShell(), number = 1): typeof state =>
  openProcess(state, FRAME, `frame-monitor-${number}`);
const settle = (run: () => void): Promise<void> =>
  act(async () => {
    run();
    await Promise.resolve();
  });

describe("next desktop storage", () => {
  let container: HTMLDivElement;
  let root: Root;
  let finishRead: (bytes?: Uint8Array) => void;
  let failRead: (error: Error) => void;

  const windows = (): string[] =>
    [...container.querySelectorAll("[data-shell-window]")].map(
      (item) => (item as HTMLElement).dataset.shellWindow as string
    );
  const launch = (title: string): void =>
    act(() =>
      [...container.querySelectorAll("button")]
        .find((item) => item.textContent?.endsWith(` ${title}`))
        ?.click()
    );

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    mockStore.read.mockReset().mockReturnValue(
      new Promise((resolve, reject) => {
        finishRead = resolve;
        failRead = reject;
      })
    );
    mockStore.write.mockReset().mockImplementation(() => Promise.resolve());
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await settle(() => root.render(<NextDesktop onSessions={jest.fn()} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  test("keeps a window opened before the saved layout arrives", async () => {
    launch("Frame time");
    await settle(() => finishRead(encodeLayout(open())));

    expect(windows()).toHaveLength(2);
    expect(new Set(windows()).size).toBe(2);
  });

  test("keeps the desktop when the saved layout can't be read", async () => {
    launch("Frame time");
    await settle(() => failRead(new Error("locked")));

    expect(windows()).toHaveLength(1);
  });

  test("writes one layout at a time and ends on the newest", async () => {
    const finishWrite: (() => void)[] = [];

    await settle(() => finishRead());
    mockStore.write.mockClear().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishWrite.push(resolve);
        })
    );
    launch("Frame time");
    launch("Frame time");
    launch("Frame time");
    expect(mockStore.write).toHaveBeenCalledTimes(1);

    await settle(finishWrite[0]);
    expect(mockStore.write).toHaveBeenCalledTimes(2);

    const saved = JSON.parse(
      new TextDecoder().decode(mockStore.write.mock.lastCall?.[1])
    ) as { windows: unknown[] };

    expect(saved.windows).toHaveLength(3);
  });
});

describe("window order and ids", () => {
  test("opens above every window after a lower one closed", () => {
    const three = open(open(open(), 2), 3);
    const state = open(closeWindow(three, three.windows[0].windowId), 4);
    const top = state.windows.find((entry) => entry.focused);
    const others = state.windows.filter((entry) => entry !== top);

    expect(top?.processId).toBe("frame-monitor-4");
    expect(top?.z).toBeGreaterThan(Math.max(...others.map(({ z }) => z)));
  });

  test("skips saved process ids that the shell never makes", () => {
    const saved = captureLayout(open());
    const restore = (processId: string): number =>
      restoreLayout(
        {
          ...saved,
          windows: saved.windows.map((entry) => ({ ...entry, processId })),
        },
        { height: 900, width: 1600 },
        manifestById
      ).windows.length;

    expect(restore("frame-monitor-7")).toBe(1);
    expect(restore("frame-monitor-7x")).toBe(0);
    expect(restore('frame-monitor-"]')).toBe(0);
  });
});
