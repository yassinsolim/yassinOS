/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import Transfer from "components/system/Dialogs/Transfer";
import { type ObjectReader } from "components/system/Dialogs/Transfer/useTransferDialog";
import themes from "styles/themes";

const PROCESS_ID = "Transfer";
const mockCloseWithTransition = jest.fn();
const mockTitle = jest.fn();
const mockArgument = jest.fn();
let mockProcess: Record<string, unknown> = {};

jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    argument: mockArgument,
    closeWithTransition: mockCloseWithTransition,
    processes: { Transfer: mockProcess },
    title: mockTitle,
  }),
}));

type PendingReader = ObjectReader & {
  fail: () => void;
  finish: () => void;
};

const createReader = (name: string): PendingReader => {
  let finish: () => void = jest.fn();
  let fail: () => void = jest.fn();
  const result = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = () => reject(new Error(name));
  });

  return {
    abort: jest.fn(),
    directory: "/Desktop",
    done: jest.fn(),
    fail,
    finish,
    name,
    operation: "Extracting",
    read: () => result,
  };
};

describe("transfer dialog", () => {
  let root: Root;
  const render = (process: Record<string, unknown>): Promise<void> =>
    act(async () => {
      mockProcess = process;
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <Transfer key={PROCESS_ID} id={PROCESS_ID} />
        </ThemeProvider>
      );
    });

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    root = createRoot(document.createElement("div"));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
  });

  test("stays open until the slowest entry is done", async () => {
    const [first, last] = [createReader("a"), createReader("b")];

    await render({ fileReaders: [first, last] });
    await act(async () => last.finish());

    expect(mockCloseWithTransition).not.toHaveBeenCalled();

    await act(async () => first.finish());

    expect(mockCloseWithTransition).toHaveBeenCalledTimes(1);
  });

  test("completes when an entry fails", async () => {
    const [first, last] = [createReader("a"), createReader("b")];

    await render({ fileReaders: [first, last] });
    await act(async () => first.finish());
    await act(async () => last.fail());

    expect(last.done).toHaveBeenCalledTimes(1);
    expect(mockCloseWithTransition).toHaveBeenCalledTimes(1);
  });

  test("has a valid progress for empty files", async () => {
    const reader = {
      abort: jest.fn(),
      addEventListener: jest.fn(),
      readAsArrayBuffer: jest.fn(),
    };

    await render({
      fileReaders: [[new File([], "empty.txt"), "/Desktop", reader]],
    });

    expect(mockArgument).toHaveBeenCalledWith(PROCESS_ID, "progress", 0);
    expect(mockTitle).not.toHaveBeenCalledWith(PROCESS_ID, "NaN% complete");
  });
});
