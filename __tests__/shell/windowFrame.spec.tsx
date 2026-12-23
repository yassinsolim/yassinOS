/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import WindowFrame from "shell/next/WindowFrame";

jest.mock("shell/next/AppHost", () => () => "");

const pointer = (type: string, clientX: number): MouseEvent =>
  new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY: 0 });

describe("shell window dragging", () => {
  const onPlace = jest.fn();
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    onPlace.mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <WindowFrame
          appId="files"
          entry={{
            focused: true,
            height: 300,
            minimized: false,
            processId: "files",
            title: "Files",
            width: 400,
            windowId: "files-1",
            x: 10,
            y: 20,
            z: 1,
          }}
          onClose={jest.fn()}
          onHide={jest.fn()}
          onNudge={jest.fn()}
          onPlace={onPlace}
          onRaise={jest.fn()}
          paused={false}
          store={undefined}
        />
      )
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it.each(["pointerup", "pointercancel"])("ends on %s", (endEvent) => {
    const title = container.querySelector("[data-shell-window]") as HTMLElement;

    title.setPointerCapture = jest.fn();
    act(() => {
      title.dispatchEvent(pointer("pointerdown", 0));
    });
    title.dispatchEvent(pointer("pointermove", 5));

    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace).toHaveBeenCalledWith(
      "files-1",
      expect.objectContaining({ x: 15, y: 20 })
    );

    title.dispatchEvent(pointer(endEvent, 5));
    title.dispatchEvent(pointer("pointermove", 50));

    expect(onPlace).toHaveBeenCalledTimes(1);
  });
});
