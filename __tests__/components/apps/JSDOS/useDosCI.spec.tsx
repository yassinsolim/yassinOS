/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { type DosInstance } from "emulators-ui/dist/types/js-dos";
import useDosCI from "components/apps/JSDOS/useDosCI";

const PROCESS_ID = "JSDOS__/game.jsdos";
const CLOSE_TIMEOUT = 1000;
let mockClosing = false;

jest.mock("contexts/process", () => {
  const actions = { argument: jest.fn(), linkElement: jest.fn() };

  return {
    useProcesses: () => ({
      ...actions,
      processes: { "JSDOS__/game.jsdos": { closing: mockClosing } },
    }),
  };
});
jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    exists: () => Promise.resolve(false),
    readFile: () => Promise.resolve(Buffer.from("game")),
  };

  return { useFileSystem: () => fileSystem };
});
jest.mock("components/system/Window/useTitle", () => {
  const title = { appendFileToTitle: jest.fn() };

  return { __esModule: true, default: () => title };
});
jest.mock("hooks/useSnapshots", () => {
  const snapshots = { createSnapshot: jest.fn() };

  return { useSnapshots: () => snapshots };
});

const ci = {
  exit: jest.fn(),
  persist: () => Promise.reject(new Error("Out of memory")),
  screenshot: () => Promise.reject(new Error("No frame")),
};
const run = jest.fn(() => Promise.resolve(ci));
const stop = jest.fn();
const dosInstance = { run, stop } as unknown as DosInstance;
const containerRef = createRef<HTMLDivElement>();

const JSDOS: FC = () => {
  useDosCI(PROCESS_ID, "/game.jsdos", containerRef, dosInstance);

  return (
    <div ref={containerRef}>
      <canvas />
    </div>
  );
};

const flush = (): Promise<void> =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(CLOSE_TIMEOUT);
  });

describe("closing JSDOS", () => {
  const revokeObjectURL = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockClosing = false;
    Object.assign(URL, { createObjectURL: () => "blob:1", revokeObjectURL });
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("stops the emulator when its state can't be saved", async () => {
    const root = createRoot(document.createElement("div"));

    await act(async () => root.render(<JSDOS />));
    await flush();

    expect(run).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:1");

    mockClosing = true;
    await act(async () => root.render(<JSDOS />));
    await act(async () => root.unmount());
    await flush();

    expect(stop).toHaveBeenCalled();
    expect(ci.exit).toHaveBeenCalled();
  });
});
