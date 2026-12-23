import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import useDoubleClick from "hooks/useDoubleClick";
import { TRANSITIONS_IN_MILLISECONDS } from "utils/constants";

const handler = jest.fn();
const Target = (): React.ReactElement => (
  <button {...useDoubleClick(handler)} type="button">
    <i />
    <b />
  </button>
);

describe("useDoubleClick", () => {
  let container: HTMLDivElement;
  let root: Root;

  const part = (name: string): HTMLElement =>
    container.querySelector(name) as HTMLElement;
  const move = (name: string, times: number): void => {
    for (let count = 0; count < times; count += 1) {
      part(name).dispatchEvent(new Event("pointermove", { bubbles: true }));
    }
  };

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.useFakeTimers();
    handler.mockReset();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<Target />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
  });

  it("runs once for two clicks", () => {
    part("i").click();
    move("i", 12);
    part("i").click();
    part("i").click();

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("forgets the first click after a drag or a wait", () => {
    part("i").click();
    move("i", 13);
    part("i").click();
    jest.advanceTimersByTime(TRANSITIONS_IN_MILLISECONDS.DOUBLE_CLICK);
    part("i").click();

    expect(handler).not.toHaveBeenCalled();
  });

  it("stops watching the first target after a click pair on two targets", () => {
    const added = jest.spyOn(part("i"), "addEventListener");
    const removed = jest.spyOn(part("i"), "removeEventListener");

    part("i").click();
    part("b").click();

    const [, listener] = added.mock.lastCall as [string, () => void];

    expect(removed).toHaveBeenCalledWith("pointermove", listener);
  });

  it("does not count moves from an earlier click against a new pair", () => {
    part("i").click();
    move("i", 8);
    jest.advanceTimersByTime(TRANSITIONS_IN_MILLISECONDS.DOUBLE_CLICK);
    part("i").click();
    move("i", 8);
    part("i").click();

    expect(handler).toHaveBeenCalledTimes(1);
  });
});
