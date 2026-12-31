import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import useWindowActions from "components/system/Window/Titlebar/useWindowActions";

type MockProcess = {
  componentWindow: {
    focus: () => void;
    getAnimations: () => { finished: Promise<void> }[];
  };
};

const mockProcesses = {
  closeWithTransition: jest.fn(),
  maximize: jest.fn(),
  minimize: jest.fn(),
};
const mockRef: { current: Record<string, MockProcess> } = { current: {} };

jest.mock("contexts/process", () => ({ useProcesses: () => mockProcesses }));
jest.mock("contexts/session", () => ({
  useSession: () => ({
    removeFromStack: jest.fn(),
    setForegroundId: jest.fn(),
  }),
}));
jest.mock("components/system/Window/useNextFocusable", () => ({
  __esModule: true,
  default: () => "",
}));
jest.mock("hooks/useProcessesRef", () => ({ useProcessesRef: () => mockRef }));

const Maximize = (): React.ReactElement => (
  <button onClick={useWindowActions("Paint").onMaximize} type="button" />
);

describe("maximize during an animation", () => {
  let container: HTMLDivElement;
  let root: Root;
  let finish: () => void;
  let cancel: (error: Error) => void;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.clearAllMocks();

    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve;
      cancel = reject;
    });

    mockRef.current = {
      Paint: {
        componentWindow: {
          focus: jest.fn(),
          getAnimations: () => [{ finished }],
        },
      },
    };
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<Maximize />));
    act(() => container.querySelector("button")?.click());
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("still maximizes when the animation is cancelled", async () => {
    await act(() => {
      cancel(new Error("cancelled"));

      return Promise.resolve();
    });

    expect(mockProcesses.maximize).toHaveBeenCalledWith("Paint");
  });

  it("leaves a window closed meanwhile alone", async () => {
    mockRef.current = {};
    await act(() => {
      finish();

      return Promise.resolve();
    });

    expect(mockProcesses.maximize).not.toHaveBeenCalled();
  });
});
