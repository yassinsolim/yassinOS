/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import useClassiCube from "components/apps/ClassiCube/useClassiCube";
import useSpaceCadet from "components/apps/SpaceCadet/useSpaceCadet";
import { type ContainerHookProps } from "components/system/Apps/AppContainer";

const mockLibs = ["game.js"];
const mockLoadFiles = jest.fn();
const mockMountEmFs = jest.fn();
let mockContentWindow: Window;
let mockSize = { height: 100, width: 100 };

const mockGetContentWindow = (): Window => mockContentWindow;

jest.mock("components/system/Files/FileManager/useEmscriptenMount", () => ({
  __esModule: true,
  default: () => mockMountEmFs,
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({ processes: { Game: { libs: mockLibs } } }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ windowStates: { Game: { size: mockSize } } }),
}));
jest.mock("hooks/useIsolatedContentWindow", () => ({
  __esModule: true,
  default: () => mockGetContentWindow,
}));
jest.mock("styled-components", () => ({
  useTheme: () => ({ sizes: { titleBar: { height: 30 } } }),
}));
jest.mock("utils/functions", () => ({
  haltEvent: jest.fn(),
  loadFiles: () => {
    mockLoadFiles();
  },
  pxToNum: Number,
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const gameProps: Omit<ContainerHookProps, "loading"> = {
  containerRef: { current: document.createElement("div") },
  id: "Game",
  setLoading: jest.fn(),
  url: "",
};

const ClassiCube: FC<{ loading: boolean }> = ({ loading }) => {
  useClassiCube({ ...gameProps, loading });

  return <div />;
};

const SpaceCadet: FC = () => {
  useSpaceCadet({ ...gameProps, loading: true });

  return <div />;
};

describe("game window timers", () => {
  let root: Root;

  beforeEach(() => {
    const frame = document.implementation.createHTMLDocument();

    frame.body.append(frame.createElement("canvas"));
    jest
      .spyOn(frame.body, "getBoundingClientRect")
      .mockReturnValue({ height: 100, width: 100 } as DOMRect);

    jest.useFakeTimers();
    mockLoadFiles.mockClear();
    mockSize = { height: 100, width: 100 };
    mockContentWindow = { document: frame } as Window;
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => jest.useRealTimers());

  test("space cadet loads once its window is open", async () => {
    await act(async () => root.render(<SpaceCadet />));
    await act(async () => jest.runAllTimers());

    expect(mockLoadFiles).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
  });

  test("space cadet isn't loaded if its window closes first", async () => {
    await act(async () => root.render(<SpaceCadet />));
    await act(async () => root.unmount());

    jest.runAllTimers();

    expect(mockLoadFiles).not.toHaveBeenCalled();
  });

  test("classicube only resizes to the latest size, and not once closed", async () => {
    const setCanvasSize = jest.fn();
    const resize = async (width: number, height: number): Promise<void> => {
      mockSize = { height, width };
      await act(async () => root.render(<ClassiCube loading={false} />));
    };

    await act(async () => root.render(<ClassiCube loading />));

    mockContentWindow.CCModule.setCanvasSize = setCanvasSize;

    await act(async () =>
      mockContentWindow.CCModule.postRun.forEach((run) => run())
    );
    await resize(200, 230);
    await resize(300, 330);
    await act(async () => jest.runAllTimers());

    expect(setCanvasSize.mock.calls).toEqual([[300, 300]]);

    setCanvasSize.mockClear();

    await resize(400, 430);
    await act(async () => root.unmount());

    jest.runAllTimers();

    expect(setCanvasSize).not.toHaveBeenCalled();
  });
});
