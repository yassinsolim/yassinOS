import {
  WINDOW_OFFSCREEN_BUFFER_PX,
  cascadePosition,
  centerPosition,
  isWindowOutsideBounds,
  minMaxSize,
} from "components/system/Window/functions";

const setViewport = (width: number, height: number): void => {
  Object.defineProperty(window, "innerWidth", { value: width });
  Object.defineProperty(window, "innerHeight", { value: height });
};

const windowAt = (
  x: number,
  y: number,
  width = 100,
  height = 100
): unknown => ({
  componentWindow: {
    getBoundingClientRect: () => ({ height, width, x, y }),
  },
});

describe("window size functions", () => {
  beforeEach(() => {
    setViewport(1280, 800);
  });

  test("cascadePosition offsets the newest instance from its parent", () => {
    const processes = {
      Terminal: windowAt(100, 100),
      Terminal__1: windowAt(220, 220),
    };

    expect(
      cascadePosition("Terminal__2", processes, ["Terminal__1"], 26)
    ).toEqual({ x: 246, y: 246 });
  });

  test("cascadePosition refuses to place a window that would leave the screen", () => {
    const processes = {
      Terminal: windowAt(1200, 700),
    };

    expect(
      cascadePosition("Terminal__1", processes, ["Terminal"], 26)
    ).toBeUndefined();
  });

  test("centerPosition centers inside the viewport without the taskbar", () => {
    expect(centerPosition({ height: "400", width: "400" })).toEqual({
      x: 440,
      y: 185,
    });
  });

  test("isWindowOutsideBounds wants every edge inside by default", () => {
    const state = {
      position: { x: 0, y: 0 },
      size: { height: 100, width: 100 },
    };
    const bounds = { x: 1280, y: 770 };

    expect(isWindowOutsideBounds(state, bounds)).toBe(false);

    // any edge outside the bounds is outside, whatever the size
    expect(
      isWindowOutsideBounds({ ...state, position: { x: -1, y: 0 } }, bounds)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ ...state, position: { x: 0, y: -1 } }, bounds)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ ...state, position: { x: 1181, y: 0 } }, bounds)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ ...state, position: { x: 1180, y: 0 } }, bounds)
    ).toBe(false);
    expect(
      isWindowOutsideBounds({ ...state, position: { x: 0, y: 671 } }, bounds)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ ...state, position: { x: 0, y: 670 } }, bounds)
    ).toBe(false);
  });

  test("the offscreen check keeps a sliver of the window inside the buffer", () => {
    const bounds = { x: 1280, y: 770 };
    const size = { height: 100, width: 400 };

    // LEFT: 150 px of the window must stay on screen when it hangs off the left
    expect(
      isWindowOutsideBounds({ position: { x: -251, y: 0 }, size }, bounds, true)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ position: { x: -250, y: 0 }, size }, bounds, true)
    ).toBe(false);
    // RIGHT: the right edge may hang 50 px over the bounds
    expect(
      isWindowOutsideBounds({ position: { x: 1231, y: 0 }, size }, bounds, true)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ position: { x: 1230, y: 0 }, size }, bounds, true)
    ).toBe(false);
    // TOP: the top edge may hang 15 px off the screen
    expect(
      isWindowOutsideBounds({ position: { x: 0, y: -16 }, size }, bounds, true)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ position: { x: 0, y: -15 }, size }, bounds, true)
    ).toBe(false);
    // BOTTOM: the bottom edge may hang 15 px over the bounds
    expect(
      isWindowOutsideBounds({ position: { x: 0, y: 756 }, size }, bounds, true)
    ).toBe(true);
    expect(
      isWindowOutsideBounds({ position: { x: 0, y: 755 }, size }, bounds, true)
    ).toBe(false);
  });

  test("minMaxSize lifts a size under the minimum and caps one over the viewport", () => {
    expect(minMaxSize({ height: 10, width: 10 }, false)).toEqual({
      height: 30,
      width: 166,
    });
    expect(minMaxSize({ height: 4000, width: 4000 }, false)).toEqual({
      height: 770,
      width: 1280,
    });
  });

  test("minMaxSize keeps the aspect a locked window wants", () => {
    // both sides over the cap: the height wins and the width keeps the ratio it had
    expect(minMaxSize({ height: 4000, width: 4000 }, true)).toEqual({
      height: 770,
      width: 1280,
    });
    // the width is capped and the height follows the width it lost
    expect(minMaxSize({ height: 100, width: 4000 }, true)).toEqual({
      height: 32,
      width: 1280,
    });
  });

  test("the offscreen buffer has a margin for every side", () => {
    expect(WINDOW_OFFSCREEN_BUFFER_PX).toEqual({
      BOTTOM: 15,
      LEFT: 150,
      RIGHT: 50,
      TOP: 15,
    });
  });
});
