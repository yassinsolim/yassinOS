/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { type Props } from "react-rnd";
import useRnd from "components/system/Window/RndWindow/useRnd";

jest.mock("components/system/Window/RndWindow/useDraggable", () => ({
  __esModule: true,
  default: () => [{ x: 0, y: 0 }, jest.fn()],
}));
jest.mock("components/system/Window/RndWindow/useResizable", () => ({
  __esModule: true,
  default: () => [{ height: 100, width: 100 }, jest.fn()],
}));
jest.mock("components/system/Window/functions", () => ({
  isWindowOutsideBounds: () => false,
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({ processes: {} }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ setWindowStates: jest.fn() }),
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("iframes while a window is moved", () => {
  let rnd: Props;
  let iframe: HTMLIFrameElement;
  let root: Root;

  const TestWindow: FC = () => {
    rnd = useRnd("Test");

    return <div />;
  };

  beforeEach(async () => {
    iframe = document.createElement("iframe");
    document.body.append(iframe);
    root = createRoot(document.createElement("div"));

    await act(async () => root.render(<TestWindow />));
  });

  afterEach(() => iframe.remove());

  test.each(["onDragStart", "onResizeStart"] as const)(
    "take the pointer again if the window closes after %s",
    async (handler) => {
      (rnd[handler] as () => void)();

      expect(iframe.style.pointerEvents).toBe("none");

      await act(async () => root.unmount());

      expect(iframe.style.pointerEvents).toBe("initial");
    }
  );

  test("stay off when a window that isn't moving closes", async () => {
    // another window is being dragged
    iframe.style.pointerEvents = "none";

    await act(async () => root.unmount());

    expect(iframe.style.pointerEvents).toBe("none");
  });
});
