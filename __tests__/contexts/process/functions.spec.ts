import {
  closeProcess,
  maximizeProcess,
  minimizeProcess,
  openProcess,
  setIcon,
  setProcessArgument,
} from "contexts/process/functions";
import { PROCESS_DELIMITER } from "utils/constants";

jest.mock("utils/functions", () => ({
  ...jest.requireActual<object>("utils/functions"),
  preloadLibs: jest.fn(),
}));

jest.mock("contexts/process/directory", () => ({
  __esModule: true,
  default: {
    Browser: { icon: "browser", singleton: true },
    Terminal: { icon: "terminal" },
  },
}));

type TestProcess = {
  closing?: boolean;
  componentWindow?: { blur: () => void; focus: () => void };
  icon?: string;
  maximized?: boolean;
  minimized?: boolean;
  url?: string;
};
type TestProcesses = Record<string, TestProcess>;

const buildProcesses = (): TestProcesses => ({
  Terminal: {
    componentWindow: { blur: jest.fn(), focus: jest.fn() },
    icon: "terminal",
  },
});

describe("openProcess", () => {
  test("creates a process with a url suffix pid", () => {
    const next = openProcess("Terminal", { url: "/docs" })(
      buildProcesses()
    ) as unknown as TestProcesses;

    expect(Object.keys(next)).toStrictEqual([
      "Terminal",
      `Terminal${PROCESS_DELIMITER}/docs`,
    ]);
    expect(next[`Terminal${PROCESS_DELIMITER}/docs`].url).toBe("/docs");
  });

  test("reuses a singleton process instead of opening a second one", () => {
    const next = openProcess(
      "Browser",
      {},
      "new-icon"
    )({
      ...buildProcesses(),
      Browser: { icon: "browser" },
    }) as unknown as TestProcesses;

    expect(Object.keys(next)).toStrictEqual(["Terminal", "Browser"]);
    expect(next.Browser?.icon).toBe("browser");
    expect(next.Terminal?.icon).toBe("terminal");
  });

  test("focuses the singleton window when the process already exists", () => {
    const focus = jest.fn();
    const processes = {
      Browser: { componentWindow: { focus } },
      Terminal: { icon: "terminal" },
    };

    openProcess("Browser", {})(processes);

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  test("ignores a process which is not in the directory", () => {
    expect(
      Object.keys(openProcess("NotAnApp", {})(buildProcesses()))
    ).toStrictEqual(["Terminal"]);
  });
});

describe("closeProcess", () => {
  test("removes the process", () => {
    expect(
      Object.keys(closeProcess("Terminal")(buildProcesses()))
    ).toStrictEqual([]);
  });

  test("flags a process as closing instead of removing it", () => {
    expect(closeProcess("Terminal", true)(buildProcesses())).toMatchObject({
      Terminal: { closing: true },
    });
  });
});

describe("toggle settings", () => {
  test("maximizeProcess toggles maximized", () => {
    const processes = buildProcesses();

    expect(maximizeProcess("Terminal")(processes)).toMatchObject({
      Terminal: { maximized: true },
    });
    expect(
      maximizeProcess("Terminal")(maximizeProcess("Terminal")(processes))
    ).toMatchObject({ Terminal: { maximized: false } });
  });

  test("minimizeProcess toggles minimized", () => {
    expect(minimizeProcess("Terminal")(buildProcesses())).toMatchObject({
      Terminal: { minimized: true },
    });
  });
});

describe("setIcon & setProcessArgument", () => {
  test("changes an icon", () => {
    expect(setIcon("Terminal", "new-icon")(buildProcesses())).toMatchObject({
      Terminal: { icon: "new-icon" },
    });
  });

  test("changes a process argument", () => {
    expect(
      setProcessArgument("Terminal", "url", "/elsewhere")(buildProcesses())
    ).toMatchObject({ Terminal: { url: "/elsewhere" } });
  });
});
