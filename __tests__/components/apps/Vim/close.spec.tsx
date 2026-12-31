/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import Vim from "components/apps/Vim";

jest.mock("components/apps/Vim/StyledVim", () => ({
  __esModule: true,
  default: "div",
}));
jest.mock("components/system/Files/FileManager/useEmscriptenMount", () => ({
  __esModule: true,
  default: () => jest.fn(),
}));
jest.mock("components/system/Files/FileManager/useFileDrop", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("components/system/Window/useTitle", () => ({
  __esModule: true,
  default: () => ({ prependFileToTitle: jest.fn() }),
}));
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => ({
    readFile: jest.fn(),
    updateFolder: jest.fn(),
    writeFile: jest.fn(),
  }),
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    closeWithTransition: jest.fn(),
    processes: { Vim: {} },
  }),
}));
jest.mock("utils/functions", () => ({
  haltEvent: jest.fn(),
  loadFiles: () => Promise.resolve(),
}));

test("closing Vim stops its program, updating it doesn't", async () => {
  const exit = jest.fn();
  const root = createRoot(document.createElement("div"));

  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await act(async () => root.render(<Vim id="Vim" />));

  window.VimWrapperModule = {
    VimModule: { asmLibraryArg: { _vimjs_prepare_exit: () => true }, exit },
  } as unknown as typeof window.VimWrapperModule;

  await act(async () => root.render(<Vim key={undefined} id="Vim" />));

  expect(exit).not.toHaveBeenCalled();

  await act(async () => root.unmount());

  expect(exit).toHaveBeenCalledTimes(1);
});
