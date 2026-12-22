/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import ScreenSaver from "components/system/Dialogs/ScreenSaver";

const MAX_READS = 5;
const mockReadFile = jest.fn();

jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => ({ readFile: mockReadFile }),
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    close: jest.fn(),
    processes: { ScreenSaver: { url: "/empty.xscr" } },
  }),
}));

describe("screen saver", () => {
  test("reads an empty file once", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);

    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    // Stop answering after a few reads, so a loop fails instead of hanging
    mockReadFile.mockImplementation(() =>
      mockReadFile.mock.calls.length > MAX_READS
        ? new Promise(() => {
            // Never resolves
          })
        : Promise.resolve(Buffer.from(""))
    );

    await act(async () => root.render(<ScreenSaver id="ScreenSaver" />));

    expect(mockReadFile).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
  });
});
