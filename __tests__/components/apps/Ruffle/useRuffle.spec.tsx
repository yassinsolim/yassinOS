/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import useRuffle from "components/apps/Ruffle/useRuffle";

const mockReads: Record<string, (data: Buffer | Promise<Buffer>) => void> = {};
const mockProcess = { libs: ["ruffle.js"], url: "" };
const mockProcesses = {
  argument: jest.fn(),
  linkElement: jest.fn(),
  processes: { Ruffle: mockProcess },
};
const mockFileSystem = {
  readFile: (url: string) => {
    const { promise, resolve } = Promise.withResolvers<Buffer>();

    mockReads[url] = resolve;

    return promise;
  },
};

jest.mock("contexts/process", () => ({ useProcesses: () => mockProcesses }));
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => mockFileSystem,
}));
jest.mock("utils/functions", () => ({
  ...jest.requireActual<object>("utils/functions"),
  loadFiles: () => Promise.resolve(),
}));
jest.mock("components/system/Window/useTitle", () => ({
  __esModule: true,
  default: () => ({ appendFileToTitle: jest.fn() }),
}));

const load = jest.fn(() => Promise.resolve());
const createPlayer = jest.fn(() =>
  Object.assign(document.createElement("div"), {
    isPlaying: true,
    load,
    pause: jest.fn(),
    play: jest.fn(),
  })
);

const setLoading = jest.fn();

const App: FC<{ url: string }> = ({ url }) => {
  const containerRef = createRef<HTMLDivElement>();

  useRuffle({ containerRef, id: "Ruffle", loading: true, setLoading, url });

  return (
    <div ref={containerRef}>
      <span />
    </div>
  );
};

describe("useRuffle", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    window.RufflePlayer = { config: {}, newest: () => ({ createPlayer }) };
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    window.RufflePlayer = undefined;
  });

  test("creates one player that loads the newest file", async () => {
    mockProcesses.processes = { Ruffle: { ...mockProcess, url: "/one.swf" } };
    await act(async () => root.render(<App url="/one.swf" />));
    mockReads["/one.swf"](Buffer.from("one"));
    mockProcesses.processes = { Ruffle: { ...mockProcess, url: "/two.swf" } };
    await act(async () => root.render(<App url="/two.swf" />));
    mockReads["/two.swf"](Buffer.from("two"));
    await act(async () => {
      await Promise.resolve();
    });

    expect(createPlayer).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenLastCalledWith({ data: Buffer.from("two") });
  });

  test("ignores a file that can't be read", async () => {
    await act(async () => root.render(<App url="/bad.swf" />));
    await act(async () =>
      mockReads["/bad.swf"](Promise.reject(new Error("ENOENT")))
    );

    expect(load).not.toHaveBeenCalled();
  });
});
