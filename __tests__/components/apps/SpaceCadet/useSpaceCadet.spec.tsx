/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import useSpaceCadet from "components/apps/SpaceCadet/useSpaceCadet";

const mockProcess = { libs: ["space-cadet.js"] };
const mockProcesses = {
  processes: { SpaceCadet: mockProcess },
};
const mockFileSystem = {
  readFile: () => Promise.reject(new Error("No file")),
};

const mockContentWindow = {
  Module: undefined,
  document: (() => {
    const canvas = document.createElement("canvas");

    return {
      body: { getBoundingClientRect: () => ({ height: 480, width: 640 }) },
      querySelector: () => canvas,
    };
  })(),
} as unknown as Window;

const mockGetContentWindow = jest.fn(() => mockContentWindow);

jest.mock("contexts/process", () => ({ useProcesses: () => mockProcesses }));
jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => mockFileSystem,
}));
jest.mock("hooks/useIsolatedContentWindow", () => ({
  __esModule: true,
  default: () => mockGetContentWindow,
}));

const setLoading = jest.fn();

const App: FC<{ loading: boolean }> = ({ loading }) => {
  const containerRef = createRef<HTMLDivElement>();

  useSpaceCadet({
    containerRef,
    id: "SpaceCadet",
    loading,
    setLoading,
    url: "",
  });

  return (
    <div ref={containerRef}>
      <span />
    </div>
  );
};

describe("useSpaceCadet", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test("only looks for a content window while loading", async () => {
    await act(async () => root.render(<App loading />));

    expect(mockGetContentWindow).toHaveBeenCalled();

    await act(async () => root.render(<App loading={false} />));

    expect(mockGetContentWindow).toHaveBeenCalledTimes(1);
  });
});
