import { cascadePosition } from "components/system/Window/functions";
import { getNextFocusableId } from "components/system/Window/useNextFocusable";
import { setTitle } from "contexts/process/functions";
import { type Process, type Processes } from "contexts/process/types";

const processAt = (x: number, y: number): Process =>
  ({
    componentWindow: {
      getBoundingClientRect: () => ({ height: 100, width: 100, x, y }),
    },
  }) as unknown as Process;

describe("window cascade", () => {
  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", { value: 1280 });
    Object.defineProperty(window, "innerHeight", { value: 800 });
  });

  test("offsets a second instance from the first one", () => {
    const processes = { Terminal: processAt(100, 100) } as Processes;

    expect(
      cascadePosition("Terminal__1", processes, ["Terminal"], 26)
    ).toEqual({ x: 126, y: 126 });
  });

  test("never cascades a window from its own stale stack entry", () => {
    const processes = { Terminal: processAt(100, 100) } as Processes;

    expect(
      cascadePosition("Terminal", processes, ["Terminal"], 26)
    ).toBeUndefined();
  });
});

describe("next focusable window", () => {
  const processes = {
    closed: { closing: true },
    front: {},
    hidden: { minimized: true },
    visible: {},
  } as unknown as Processes;

  test("skips closing, minimized and already removed windows", () => {
    expect(
      getNextFocusableId(
        "front",
        ["front", "gone", "closed", "hidden", "visible"],
        processes
      )
    ).toBe("visible");
  });

  test("is empty when nothing else can take focus", () => {
    expect(
      getNextFocusableId("front", ["front", "gone", "hidden"], processes)
    ).toBe("");
  });
});

describe("process settings", () => {
  const processes = { app: { title: "A" } } as unknown as Processes;

  test("keeps the same object when nothing changes", () => {
    expect(setTitle("app", "A")(processes)).toBe(processes);
    expect(setTitle("gone", "B")(processes)).toBe(processes);
  });

  test("returns a new object when a setting changes", () => {
    const next = setTitle("app", "B")(processes);

    expect(next).not.toBe(processes);
    expect(next.app.title).toBe("B");
  });
});
