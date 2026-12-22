/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import Details from "components/system/Taskbar/Search/Details";
import PeekWindow from "components/system/Taskbar/TaskbarEntry/Peek/PeekWindow";
import themes from "styles/themes";

const mockClose = jest.fn();
const mockFileSystem = {
  fs: {},
  stat: () => Promise.resolve({ isDirectory: () => false, mtimeMs: 0 }),
};
const mockMinimize = jest.fn();
const mockSetForegroundId = jest.fn();

jest.mock("components/system/Taskbar/Search/functions", () => ({
  fileType: () => "File",
  getResultInfo: () => Promise.resolve({ icon: "", pid: "App", url: "/a.txt" }),
}));
jest.mock("components/system/Taskbar/Search/StyledDetails", () => "div");
jest.mock("components/system/Files/FileEntry/SubIcons", () => () => "");
jest.mock(
  "components/system/Taskbar/TaskbarEntry/Peek/usePeekTransition",
  () => () => ({})
);
jest.mock(
  "components/system/Taskbar/TaskbarEntry/Peek/useWindowPeek",
  () => () => "data:,"
);
jest.mock("components/system/Window/Titlebar/useWindowActions", () => () => ({
  onClose: mockClose,
}));
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => mockFileSystem,
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    minimize: mockMinimize,
    processes: { App: { minimized: true } },
  }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({
    setForegroundId: mockSetForegroundId,
    updateRecentFiles: jest.fn(),
  }),
}));

const container = document.createElement("div");
let root: Root;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("taskbar panels", () => {
  beforeEach(() => {
    root = createRoot(container);
    document.body.append(container);
  });

  afterEach(() => act(() => root.unmount()));

  test("closing a minimized window from its preview doesn't restore it", () => {
    act(() =>
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <PeekWindow id="App" />
        </ThemeProvider>
      )
    );
    act(() => container.querySelector("button")?.click());

    expect(mockClose).toHaveBeenCalledTimes(1);
    expect(mockMinimize).not.toHaveBeenCalled();
    expect(mockSetForegroundId).not.toHaveBeenCalled();
  });

  test("search details have a focusable, named back button", async () => {
    const setActiveItem = jest.fn();

    await act(async () =>
      root.render(
        <Details
          openApp={jest.fn()}
          setActiveItem={setActiveItem}
          url="/a.txt"
          singleLineView
        />
      )
    );

    const back = container.querySelector<HTMLButtonElement>(
      "button[aria-label=Back]"
    );

    act(() => back?.click());

    expect(setActiveItem).toHaveBeenCalledWith("");
  });
});
