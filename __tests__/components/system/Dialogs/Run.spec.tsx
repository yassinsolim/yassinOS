/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import Run from "components/system/Dialogs/Run";
import themes from "styles/themes";

const mockOpen = jest.fn();
const mockCloseWithTransition = jest.fn();

jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    closeWithTransition: mockCloseWithTransition,
    open: mockOpen,
    processes: { Run: {} },
  }),
}));
jest.mock("contexts/process/directory", () => ({
  __esModule: true,
  default: { Messenger: {}, MonacoEditor: {} },
}));
jest.mock("contexts/session", () => {
  const session = {
    foregroundId: "Run",
    runHistory: [],
    setRunHistory: jest.fn(),
    updateRecentFiles: jest.fn(),
  };

  return { useSession: () => session };
});
jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    exists: (path: string) => Promise.resolve(path === "/notes.txt"),
    lstat: (path: string) =>
      path === "/notes.txt"
        ? Promise.resolve({ isDirectory: () => false })
        : Promise.reject(new Error("ENOENT")),
  };

  return { useFileSystem: () => fileSystem };
});
jest.mock("components/system/Files/FileManager/useFileDrop", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("components/apps/FileExplorer/AddressBar", () => ({
  ADDRESS_INPUT_PROPS: {},
}));
jest.mock("components/apps/Terminal/functions", () => ({
  parseCommand: (command: string) => command.split(" "),
}));
jest.mock("utils/ipfs", () => ({
  getIpfsResource: () => Promise.reject(new Error("No gateway")),
}));

describe("run dialog", () => {
  const container = document.createElement("div");
  let root: Root;
  const getInput = (): HTMLInputElement =>
    container.querySelector("input") as HTMLInputElement;
  const getOkButton = (): HTMLButtonElement =>
    [...container.querySelectorAll("button")].find(
      ({ textContent }) => textContent === "OK"
    ) as HTMLButtonElement;
  const run = async (resource: string): Promise<void> => {
    const input = getInput();

    await act(async () => {
      input.value = resource;
      input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    });
    await act(async () => getOkButton().click());
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    window.alert = jest.fn();
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <Run id="Run" />
        </ThemeProvider>
      )
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test("can be used again when an IPFS resource fails to load", async () => {
    await run("ipfs://missing");

    expect(window.alert).toHaveBeenCalledTimes(1);
    expect(getInput().disabled).toBe(false);
    expect(document.activeElement).toBe(getInput());
    expect(mockCloseWithTransition).not.toHaveBeenCalled();
  });

  test("opens nostr links without looking for a file", async () => {
    await run("nostr:npub1");

    expect(mockOpen).toHaveBeenCalledWith("Messenger", { url: "nostr:npub1" });
    expect(mockCloseWithTransition).toHaveBeenCalledWith("Run");
  });

  test("opens a file with a program's short name", async () => {
    await run("code /notes.txt");

    expect(mockOpen).toHaveBeenCalledWith("MonacoEditor", {
      url: "/notes.txt",
    });
    expect(window.alert).not.toHaveBeenCalled();
  });

  test("lets the keyboard focus leave the input for a button", async () => {
    await act(async () => {
      getInput().value = "nostr:";
      getInput().dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    });

    // Browsers cancel a focus change when another element is focused on blur
    const focusInput = jest.spyOn(getInput(), "focus");

    await act(async () => getOkButton().focus());

    expect(focusInput).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(getOkButton());
  });

  test("closes on Escape from any control", async () => {
    await act(async () =>
      [...container.querySelectorAll("button")]
        .at(-1)
        ?.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, key: "Escape" })
        )
    );

    expect(mockCloseWithTransition).toHaveBeenCalledWith("Run");
  });
});
