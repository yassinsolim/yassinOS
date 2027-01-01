/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import useEruda from "components/apps/DevTools/useEruda";

const processes = { DevTools: { closing: false, libs: ["eruda.js"] } };

const eruda = {
  add: jest.fn(),
  destroy: jest.fn(),
  get: jest.fn(() => ({ select: jest.fn() })),
  init: jest.fn(),
  show: jest.fn(),
};

jest.mock("contexts/process", () => ({
  useProcesses: () => ({ processes }),
}));
jest.mock("utils/functions", () => ({
  ...jest.requireActual<object>("utils/functions"),
  loadFiles: () => Promise.resolve(),
}));

const App: FC<{ url: string }> = ({ url }) => {
  const containerRef = createRef<HTMLDivElement>();

  useEruda({
    containerRef,
    id: "DevTools",
    loading: false,
    setLoading: jest.fn(),
    url,
  });

  return (
    <div ref={containerRef}>
      <div />
    </div>
  );
};

describe("useEruda", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    window.eruda = eruda as unknown as typeof window.eruda;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    window.eruda = undefined;
  });

  test("initializes eruda with the base tools on a narrow screen", async () => {
    Object.defineProperty(window, "innerWidth", { value: 300 });
    await act(async () => root.render(<App url="" />));

    expect(eruda.init).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: ["console", "elements", "network"],
      })
    );
    expect(eruda.show).toHaveBeenCalled();
  });

  test("adds wide-screen tools on a wide screen", async () => {
    Object.defineProperty(window, "innerWidth", { value: 800 });
    await act(async () => root.render(<App url="" />));

    expect(eruda.init).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: ["console", "elements", "network", "resources", "sources"],
      })
    );
  });

  test("shows the current file", async () => {
    await act(async () => root.render(<App url="/a.html" />));

    expect(eruda.show).toHaveBeenCalledWith("/a.html");
  });

  test("destroys eruda on close", async () => {
    processes.DevTools.closing = true;
    await act(async () => root.render(<App url="" />));
    await act(async () => root.render(<App url="/a.html" />));

    expect(eruda.destroy).toHaveBeenCalled();
  });
});
