/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import Paint from "components/apps/Paint";
import useRuffle from "components/apps/Ruffle/useRuffle";
import useTic80 from "components/apps/Tic80/useTic80";
import themes from "styles/themes";

const SLOW_FILE = "/slow.file";
const FAST_FILE = "/fast.file";

const mockReads: Record<string, (data: Buffer | Promise<Buffer>) => void> = {};
const mockProcess = { libs: ["app.js"], url: "" };
const mockProcesses = {
  argument: jest.fn(),
  linkElement: jest.fn(),
  processes: { App: mockProcess },
  title: jest.fn(),
};
const mockFileSystem = {
  readFile: (url: string) => {
    const { promise, resolve } = Promise.withResolvers<Buffer>();

    mockReads[url] = resolve;

    return promise;
  },
};
const mockSession = {
  foregroundId: "",
  setForegroundId: jest.fn(),
  setWallpaper: jest.fn(),
};
const mockContentWindow = { document } as unknown as Window;
const mockGetContentWindow = (): Window => mockContentWindow;

jest.mock("contexts/process", () => ({ useProcesses: () => mockProcesses }));
jest.mock("contexts/process/directory", () => ({
  __esModule: true,
  default: { App: { title: "App" } },
}));
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => mockFileSystem,
}));
jest.mock("contexts/session", () => ({ useSession: () => mockSession }));
jest.mock("components/system/Files/FileManager/useFileDrop", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("hooks/useIsolatedContentWindow", () => ({
  __esModule: true,
  default: () => mockGetContentWindow,
}));
jest.mock("utils/functions", () => ({
  ...jest.requireActual<object>("utils/functions"),
  bufferToUrl: (buffer: Buffer) => `blob:${buffer.toString()}`,
  loadFiles: () => Promise.resolve(),
}));

const setLoading = jest.fn();

type AppProps = {
  url: string;
  useApp: typeof useRuffle;
};

const App: FC<AppProps> = ({ url, useApp }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useApp({ containerRef, id: "App", loading: true, setLoading, url });

  return (
    <div ref={containerRef}>
      <canvas id="canvas" />
    </div>
  );
};

const container = document.createElement("div");
let root: Root;

const renderApp = async (
  url: string,
  useApp: AppProps["useApp"]
): Promise<void> =>
  act(async () => root.render(<App url={url} useApp={useApp} />));
const renderPaint = async (url: string): Promise<void> => {
  mockProcesses.processes = { App: { ...mockProcess, url } };
  // Paint is memoized, so the extra prop makes it read the new process
  await act(async () =>
    root.render(
      <ThemeProvider theme={themes.defaultTheme}>
        <Paint id="App" {...{ url }} />
      </ThemeProvider>
    )
  );
};
const finishRead = async (url: string): Promise<void> =>
  act(async () => mockReads[url](Buffer.from(url)));
const lastTitle = (): string =>
  (mockProcesses.title.mock.calls.at(-1) as [string, string])[1];

describe("opening another file while one is still being read", () => {
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.clearAllMocks();
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  describe("Ruffle", () => {
    const load = jest.fn(() => Promise.resolve());
    const createPlayer = jest.fn(() =>
      Object.assign(document.createElement("div"), {
        isPlaying: true,
        load,
        pause: jest.fn(),
        play: jest.fn(),
      })
    );

    beforeEach(() => {
      window.RufflePlayer = { config: {}, newest: () => ({ createPlayer }) };
    });

    afterEach(() => {
      window.RufflePlayer = undefined;
    });

    test("plays only the newest file, in one player", async () => {
      await renderApp(SLOW_FILE, useRuffle);
      await renderApp(FAST_FILE, useRuffle);
      await finishRead(FAST_FILE);
      await finishRead(SLOW_FILE);

      expect(createPlayer).toHaveBeenCalledTimes(1);
      expect(load).toHaveBeenCalledTimes(1);
      expect(load).toHaveBeenCalledWith({ data: Buffer.from(FAST_FILE) });
      expect(lastTitle()).toBe("App - fast");
    });

    test("takes a dropped file when opened without one", async () => {
      await renderApp("", useRuffle);

      expect(container.querySelector(".drop")).not.toBeNull();
      expect(setLoading).toHaveBeenCalledWith(false);

      await renderApp(FAST_FILE, useRuffle);
      await finishRead(FAST_FILE);

      expect(container.querySelector(".drop")).toBeNull();
      expect(load).toHaveBeenCalledTimes(1);
    });
  });

  describe("TIC-80", () => {
    const revokeObjectURL = jest.fn();

    beforeEach(() => {
      URL.revokeObjectURL = revokeObjectURL;
    });

    test("runs only the newest cartridge", async () => {
      await renderApp(SLOW_FILE, useTic80);
      await renderApp(FAST_FILE, useTic80);
      await finishRead(FAST_FILE);
      await finishRead(SLOW_FILE);

      expect(mockContentWindow.Module.arguments).toEqual([
        `blob:${FAST_FILE}?e=.tic`,
      ]);
      expect(lastTitle()).toBe("App - fast.file");
    });

    test("frees a cartridge when it is replaced or closed", async () => {
      await renderApp(SLOW_FILE, useTic80);
      await finishRead(SLOW_FILE);
      expect(revokeObjectURL).not.toHaveBeenCalled();

      await renderApp(FAST_FILE, useTic80);
      await finishRead(FAST_FILE);
      expect(revokeObjectURL).toHaveBeenLastCalledWith(`blob:${SLOW_FILE}`);

      await act(async () => root.unmount());
      expect(revokeObjectURL).toHaveBeenLastCalledWith(`blob:${FAST_FILE}`);
      root = createRoot(container);
    });

    test("stops loading when a cartridge can't be read", async () => {
      await renderApp(SLOW_FILE, useTic80);
      expect(setLoading).not.toHaveBeenCalled();

      await act(async () =>
        mockReads[SLOW_FILE](Promise.reject(new Error("ENOENT")))
      );
      expect(setLoading).toHaveBeenCalledWith(false);
    });
  });

  describe("Paint", () => {
    const openFromFile = jest.fn();
    const frameWindow = new EventTarget();
    const loadFrame = async (): Promise<void> => {
      const frame = container.querySelector("iframe") as HTMLIFrameElement;

      Object.assign(frameWindow, {
        file_new: jest.fn(),
        open_from_file: openFromFile,
        systemHooks: {},
      });
      Object.defineProperty(frame, "contentWindow", { value: frameWindow });
      await act(async () => {
        frame.dispatchEvent(new Event("load"));
      });
    };

    afterEach(() => {
      mockProcesses.processes = { App: mockProcess };
    });

    test("opens only the newest file", async () => {
      await renderPaint(SLOW_FILE);
      await loadFrame();
      await renderPaint(FAST_FILE);
      await finishRead(FAST_FILE);
      await finishRead(SLOW_FILE);

      expect(openFromFile).toHaveBeenCalledTimes(1);
      expect(openFromFile).toHaveBeenCalledWith(expect.any(File), FAST_FILE);
      expect(lastTitle()).toBe("fast.file - App");
    });

    test("comes to the front when its page is clicked", async () => {
      await renderPaint("");
      await loadFrame();
      frameWindow.dispatchEvent(new Event("click"));

      expect(mockSession.setForegroundId).toHaveBeenCalledWith("App");
    });
  });
});
