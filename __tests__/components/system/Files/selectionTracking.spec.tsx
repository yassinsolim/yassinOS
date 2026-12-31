/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import useSelection from "components/system/Files/FileManager/Selection/useSelection";

jest.mock("contexts/menu", () => ({
  useMenu: () => ({ menu: {}, setMenu: jest.fn() }),
}));

const FOCUS_FUNCTIONS = { blurEntry: jest.fn(), focusEntry: jest.fn() };
const NO_ENTRIES: string[] = [];

const Files: FC = () => {
  const filesRef = useRef<HTMLOListElement>(null);
  const { selectionEvents } = useSelection(
    filesRef,
    NO_ENTRIES,
    FOCUS_FUNCTIONS
  );

  return <ol ref={filesRef} {...selectionEvents} />;
};

const fire = async (
  target: Element | Window,
  type: string,
  relatedTarget?: Element
): Promise<void> =>
  act(async () => {
    target.dispatchEvent(
      new MouseEvent(type, { bubbles: true, clientX: 9, relatedTarget })
    );
  });
// React turns mouseout into mouseleave
const leave = async (files: Element): Promise<void> =>
  fire(files, "mouseout", document.body);

describe("drag selection outside of the window", () => {
  const container = document.createElement("div");
  const scrollBy = jest.fn();
  let root: Root;

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    scrollBy.mockClear();
    document.body.append(container);
    root = createRoot(container);
    // Selecting ignores mouse moves until the next frame, so don't wait for it
    jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        callback(0);

        return 0;
      });
    await act(async () => root.render(<Files />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test("scrolls once per mouse move after leaving more than once", async () => {
    const files = container.querySelector("ol") as HTMLOListElement;

    files.scrollBy = scrollBy;

    await fire(files, "mousedown");
    await fire(files, "mousemove");
    await leave(files);
    await leave(files);
    await fire(window, "mousemove");
    expect(scrollBy).toHaveBeenCalledTimes(1);

    await fire(window, "mouseup");
    await fire(window, "mousemove");
    expect(scrollBy).toHaveBeenCalledTimes(1);

    await fire(files, "mousedown");
    await fire(files, "mousemove");
    await leave(files);
    await fire(window, "mousemove");
    expect(scrollBy).toHaveBeenCalledTimes(2);

    await fire(window, "mouseup");
  });
});
