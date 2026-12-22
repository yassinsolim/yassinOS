/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import useViewportContextState from "contexts/viewport/useViewportContextState";

let currentElement: Element | null | undefined;

const Viewport: FC = () => {
  currentElement = useViewportContextState().fullscreenElement;

  return <div />;
};

describe("viewport full screen state", () => {
  const container = document.createElement("div");
  let root: Root;
  const changeFullscreen = async (
    element?: Element,
    property = "fullscreenElement",
    eventName = "fullscreenchange"
  ): Promise<void> => {
    Object.defineProperty(document, property, {
      configurable: true,
      value: element,
    });
    await act(async () => {
      document.dispatchEvent(new Event(eventName));
    });
  };

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    root = createRoot(container);
    await act(async () => root.render(<Viewport />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    Reflect.deleteProperty(document, "fullscreenElement");
    Reflect.deleteProperty(document, "webkitFullscreenElement");
    Reflect.deleteProperty(navigator, "keyboard");
  });

  test("a late keyboard lock doesn't bring back full screen", async () => {
    const lock = Promise.withResolvers<void>();

    Object.defineProperty(navigator, "keyboard", {
      configurable: true,
      value: {
        lock: () => lock.promise,
        unlock: jest.fn(),
      },
    });

    await changeFullscreen(document.documentElement);
    expect(currentElement).toBe(document.documentElement);

    await changeFullscreen();
    await act(async () => lock.resolve());
    expect(currentElement).toBeFalsy();
  });

  test("follows full screen in browsers with the prefixed API", async () => {
    await changeFullscreen(
      document.body,
      "webkitFullscreenElement",
      "webkitfullscreenchange"
    );

    expect(currentElement).toBe(document.body);
  });
});
