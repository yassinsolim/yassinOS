import { runPython } from "components/apps/Terminal/python";

type PyodideMock = {
  loadPackage: (name: string, options?: unknown) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
};

const runPythonAsync = jest.fn(() => Promise.resolve("42"));
const loadPackage = jest.fn(() => Promise.resolve());

const pyodide: PyodideMock = { loadPackage, runPythonAsync };

jest.mock("utils/functions", () => ({
  ...jest.requireActual<object>("utils/functions"),
  loadFiles: () => Promise.resolve(),
}));

describe("runPython", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.pyodide = pyodide;
  });

  afterEach(() => {
    window.pyodide = undefined;
  });

  test("captures stdout for falsy results", async () => {
    runPythonAsync.mockResolvedValueOnce().mockResolvedValueOnce("hi\n");
    await runPython("print('hi')", jest.fn());

    expect(runPythonAsync).toHaveBeenLastCalledWith("sys.stdout.getvalue()");
  });

  test("uses the version command for 'ver'", async () => {
    runPythonAsync.mockResolvedValue("3.12");
    await runPython("ver", jest.fn());

    expect(runPythonAsync).toHaveBeenCalledWith(
      expect.stringContaining("sys.version")
    );
  });

  test("loads micropip only when the code imports it", async () => {
    runPythonAsync.mockResolvedValue("");
    await runPython("import micropip; micropip.install('x')", jest.fn());

    expect(loadPackage).toHaveBeenCalledWith("micropip", {
      checkIntegrity: false,
    });
  });

  test("prints errors from the interpreter", async () => {
    const print = jest.fn();
    runPythonAsync.mockRejectedValue(new Error("SyntaxError: bad"));

    await runPython("1 +", print);

    expect(print).toHaveBeenCalledWith("SyntaxError: bad");
  });
});
