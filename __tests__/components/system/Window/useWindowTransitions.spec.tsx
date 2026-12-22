import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import useWindowTransitions from "components/system/Window/useWindowTransitions";

const mockProcess: { componentWindow?: HTMLElement; maximized: boolean } = {
  maximized: true,
};

jest.mock("contexts/process", () => ({
  useProcesses: () => ({ processes: { App: mockProcess } }),
}));

const container = document.createElement("div");
let root: Root;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let transitions: ReturnType<typeof useWindowTransitions>;

const App: FC = () => {
  transitions = useWindowTransitions("App");

  return <div />;
};
const moveTo = (element: HTMLElement, x: number, y: number): void => {
  // eslint-disable-next-line no-param-reassign
  element.getBoundingClientRect = () => ({ x, y }) as DOMRect;
};
const nextFrame = (): Promise<unknown> =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

describe("maximized window", () => {
  test("still covers the desktop after a resize moved the window", async () => {
    const position = document.createElement("div");
    const componentWindow = document.createElement("section");

    position.append(componentWindow);
    mockProcess.componentWindow = componentWindow;
    moveTo(position, 900, 500);
    moveTo(componentWindow, 900, 500);

    root = createRoot(container);
    act(() => root.render(<App />));

    expect(transitions.variants?.maximize).toMatchObject({ x: -900, y: -500 });

    // The window is kept inside the smaller viewport, while its content is
    // still translated to the top left corner of the desktop
    moveTo(position, 300, 200);
    moveTo(componentWindow, -600, -300);

    await act(async () => {
      window.dispatchEvent(new Event("resize"));
      await nextFrame();
    });

    expect(transitions.variants?.maximize).toMatchObject({ x: -300, y: -200 });

    act(() => root.unmount());
  });
});
