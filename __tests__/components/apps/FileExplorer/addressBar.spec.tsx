import { act, createRef } from "react";
import { type Root, createRoot } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import AddressBar from "components/apps/FileExplorer/AddressBar";
import themes from "styles/themes";

const mockProcesses = {
  open: jest.fn(),
  processes: { FileExplorer: { icon: "", url: "/" } },
  url: jest.fn(),
};
const mockFiles = {
  exists: () => Promise.resolve(true),
  stat: (path: string) =>
    Promise.resolve({ isDirectory: () => !path.includes(".txt") }),
  updateFolder: jest.fn(),
};
const mockSession = { updateRecentFiles: jest.fn() };

// The browser build always uses the POSIX rules
jest.mock("path", () => jest.requireActual<object>("path/posix"));
jest.mock("contexts/process", () => ({ useProcesses: () => mockProcesses }));
jest.mock("contexts/fileSystem", () => ({ useFileSystem: () => mockFiles }));
jest.mock("contexts/session", () => ({ useSession: () => mockSession }));
jest.mock("components/apps/FileExplorer/useAddressBarContextMenu", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("components/system/Files/FileEntry/functions", () => ({
  getProcessByFileExtension: () => "MonacoEditor",
}));

describe("address bar", () => {
  let container: HTMLDivElement;
  let root: Root;

  const go = async (address: string): Promise<void> => {
    const input = container.querySelector("input") as HTMLInputElement;

    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set?.call(input, address);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })
      );
      await Promise.resolve();
    });
  };

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.clearAllMocks();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <AddressBar ref={createRef<HTMLInputElement>()} id="FileExplorer" />
        </ThemeProvider>
      )
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it.each(["/Users/Public/", "Users/Public", "/Users//Public/Music/.."])(
    "opens the folder %s by its full path",
    async (address) => {
      await go(address);

      expect(mockProcesses.url).toHaveBeenCalledWith(
        "FileExplorer",
        "/Users/Public"
      );
    }
  );

  it("opens and remembers a file by its full path", async () => {
    await go("Users//notes.txt");

    expect(mockProcesses.open).toHaveBeenCalledWith("MonacoEditor", {
      url: "/Users/notes.txt",
    });
    expect(mockSession.updateRecentFiles).toHaveBeenCalledWith(
      "/Users/notes.txt",
      "MonacoEditor"
    );
  });
});
