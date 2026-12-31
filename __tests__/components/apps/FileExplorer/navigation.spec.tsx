/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act, createRef } from "react";
import { type Root, createRoot } from "react-dom/client";
import FileExplorer from "components/apps/FileExplorer";
import SearchBar from "components/apps/FileExplorer/SearchBar";

const mockFileSystem = { fs: {}, rootFs: { mntMap: {} } };
const mockGetIconFromIni = jest.fn();
const mockGetResultInfo = jest.fn();
const mockSetIcon = jest.fn();
const mockShowMenu = jest.fn();
const mockOpen = jest.fn();
const mockTitle = jest.fn();
const mockContextMenu = (
  getItems: () => { label: string }[]
): { onContextMenuCapture: () => void } => ({
  onContextMenuCapture: () => {
    mockShowMenu(getItems().map(({ label }) => label));
  },
});
const mockUpdateRecentFiles = jest.fn();
const mockProcess = { icon: "", url: "/A" };
const mockResults: Record<string, { ref: string }[]> = {
  "": [],
  new: [{ ref: "/A/new.txt" }],
  old: [{ ref: "/AB/old.txt" }, { ref: "/A/old.txt" }],
};

jest.mock("components/apps/FileExplorer/Navigation", () => () => "");
jest.mock("components/apps/FileExplorer/StyledFileExplorer", () => "div");
jest.mock("components/apps/FileExplorer/StyledSearch", () => "div");
jest.mock("components/system/Files/FileEntry/functions", () => ({
  getIconFromIni: (...args: unknown[]): unknown => mockGetIconFromIni(...args),
}));
jest.mock("components/system/Files/FileManager", () => () => "");
jest.mock("components/system/Taskbar/Search/functions", () => ({
  getResultInfo: (...args: unknown[]): unknown => mockGetResultInfo(...args),
}));
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => mockFileSystem,
}));
jest.mock("contexts/fileSystem/core", () => ({
  getMountUrl: () => "",
  isMountedFolder: () => false,
}));
jest.mock("contexts/menu", () => ({
  useMenu: () => ({ contextMenu: mockContextMenu }),
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    icon: mockSetIcon,
    open: mockOpen,
    processes: { FileExplorer: mockProcess },
    title: mockTitle,
    url: jest.fn(),
  }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ updateRecentFiles: mockUpdateRecentFiles }),
}));
jest.mock("utils/search", () => ({
  FILE_INDEX: "",
  SEARCH_INPUT_PROPS: {},
  SEARCH_LIB: "",
  useSearch: (term: string): unknown => mockResults[term],
}));

const container = document.createElement("div");
let root: Root;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const createExplorer = (): React.JSX.Element => (
  <FileExplorer key="explorer" id="FileExplorer" />
);
const type = (value: string): void => {
  const input = container.querySelector("input") as HTMLInputElement;

  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("File Explorer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    root = createRoot(container);
    document.body.append(container);
  });

  afterEach(() => act(() => root.unmount()));

  test("ignores the icon of a folder which was left before it loaded", async () => {
    let finishIcon: (icon: string) => void = jest.fn();

    mockGetIconFromIni.mockImplementation((_fs: unknown, url: string) =>
      url === "/A"
        ? new Promise((resolve) => {
            finishIcon = resolve;
          })
        : Promise.resolve("/b.webp")
    );
    mockProcess.url = "/A";
    await act(async () => root.render(createExplorer()));

    mockProcess.url = "/B";
    // FileExplorer is memoized, so render it again with new props
    await act(async () =>
      root.render(
        <FileExplorer key="explorer" id="FileExplorer" {...{ a: 1 }} />
      )
    );

    expect(mockSetIcon).toHaveBeenLastCalledWith("FileExplorer", "/b.webp");

    await act(async () => finishIcon("/a.webp"));

    expect(mockSetIcon).toHaveBeenLastCalledWith("FileExplorer", "/b.webp");
  });

  test("lists results of the open folder first", async () => {
    mockProcess.url = "/A";
    mockGetResultInfo.mockResolvedValue({});
    act(() => root.render(<SearchBar ref={createRef()} id="FileExplorer" />));
    type("old");
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    await act(async () => {});

    expect(mockShowMenu).toHaveBeenLastCalledWith(["old.txt", "old.txt"]);
    expect(
      mockGetResultInfo.mock.calls.map(([, path]: unknown[]) => path)
    ).toStrictEqual(["/A/old.txt", "/AB/old.txt"]);
  });

  test("doesn't show results of an earlier search over the current ones", async () => {
    const finishOld: (() => void)[] = [];

    mockProcess.url = "/A";
    mockGetResultInfo.mockImplementation((_fs: unknown, path: string) =>
      path.includes("old")
        ? new Promise((resolve) => {
            finishOld.push(() => resolve({}));
          })
        : Promise.resolve({})
    );
    act(() => root.render(<SearchBar ref={createRef()} id="FileExplorer" />));
    type("old");
    type("new");
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    await act(async () => {});

    expect(mockShowMenu).toHaveBeenLastCalledWith(["new.txt"]);

    await act(async () => finishOld.forEach((finish) => finish()));

    expect(mockShowMenu).toHaveBeenLastCalledWith(["new.txt"]);
  });
});
