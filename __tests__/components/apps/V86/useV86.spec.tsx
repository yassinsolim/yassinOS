/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import useV86 from "components/apps/V86/useV86";

const PROCESS_ID = "V86__/disk.img";
const CLOSE_TIMEOUT = 1000;
let mockClosing = false;

jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    processes: { "V86__/disk.img": { closing: mockClosing, libs: [] } },
  }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ foregroundId: "" }),
}));
jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    exists: () => Promise.resolve(false),
    readFile: () => Promise.resolve(Buffer.from("disk")),
  };

  return { useFileSystem: () => fileSystem };
});
jest.mock("contexts/fileSystem/core", () => ({ fs9pV4ToV3: () => ({}) }));
jest.mock("components/system/Window/useTitle", () => {
  const title = { appendFileToTitle: jest.fn() };

  return { __esModule: true, default: () => title };
});
jest.mock("components/apps/V86/useV86ScreenSize", () => jest.fn());
jest.mock("hooks/useSnapshots", () => {
  const snapshots = { createSnapshot: jest.fn() };

  return { useSnapshots: () => snapshots };
});
jest.mock("utils/functions", () => ({
  ...jest.requireActual<object>("utils/functions"),
  getHtmlToImage: () => Promise.resolve(),
}));

const containerRef = createRef<HTMLDivElement>();
const setLoading = jest.fn();

const V86: FC = () => {
  useV86({
    containerRef,
    id: PROCESS_ID,
    loading: false,
    setLoading,
    url: "/disk.img",
  });

  return <div ref={containerRef} />;
};

const flush = (): Promise<void> =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(CLOSE_TIMEOUT);
  });

describe("V86", () => {
  const instances: {
    config: { memory_size: number };
    destroy: jest.Mock;
    load: () => void;
  }[] = [];
  const urls = new Set<string>();

  beforeEach(() => {
    jest.useFakeTimers();
    instances.length = 0;
    urls.clear();
    mockClosing = false;

    let urlCount = 0;

    Object.assign(URL, {
      createObjectURL: () => {
        urlCount += 1;
        urls.add(`blob:${urlCount}`);

        return `blob:${urlCount}`;
      },
      revokeObjectURL: (url: string) => urls.delete(url),
    });
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    Object.assign(window, {
      V86Starter: class {
        public destroy = jest.fn();

        public keyboard_set_status = jest.fn();

        public lock_mouse = jest.fn();

        public v86 = { cpu: { devices: { vga: { graphical_mode: false } } } };

        public load = (): void => undefined;

        public constructor(public config: { memory_size: number }) {
          instances.push(this);
        }

        public add_listener(_name: string, listener: () => void): void {
          this.load = listener;
        }

        public save_state = (): Promise<ArrayBuffer> =>
          Promise.reject(new Error("Out of memory"));
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("stops the emulator when its state can't be saved", async () => {
    const root = createRoot(document.createElement("div"));

    await act(async () => root.render(<V86 />));
    await flush();

    expect(instances).toHaveLength(1);

    await act(async () => instances[0].load());

    mockClosing = true;
    await act(async () => root.render(<V86 />));
    await act(async () => root.unmount());
    await flush();

    expect(instances[0].destroy).toHaveBeenCalled();
    expect(urls.size).toBe(0);
  });

  test("asks for less memory than v86 can address", async () => {
    Object.assign(navigator, { deviceMemory: 32 });

    const root = createRoot(document.createElement("div"));

    await act(async () => root.render(<V86 />));
    await flush();

    expect(instances[0].config.memory_size).toBeLessThan(2 ** 32);

    await act(async () => root.unmount());
  });
});
