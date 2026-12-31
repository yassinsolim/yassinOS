/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import useGlobalKeyboardShortcuts from "hooks/useGlobalKeyboardShortcuts";

const mockOpen = jest.fn();
let mockFullscreenElement: Element | undefined;

jest.mock("contexts/process", () => ({
  useProcesses: () => ({ open: mockOpen, processes: {} }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ foregroundId: "", stackOrder: [] }),
}));
jest.mock("contexts/viewport", () => ({
  useViewport: () => ({ fullscreenElement: mockFullscreenElement }),
}));
jest.mock("hooks/useProcessesRef", () => ({
  useProcessesRef: () => ({ current: {} }),
}));
jest.mock("components/system/Window/Titlebar/useWindowActions", () => ({
  __esModule: true,
  default: () => ({}),
}));

const Shortcuts: FC = () => {
  useGlobalKeyboardShortcuts();

  return <div />;
};

test("typing after fullscreen ends while Meta is held opens nothing", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

  const root = createRoot(document.createElement("div"));
  const setFullscreen = (element?: Element): Promise<void> => {
    mockFullscreenElement = element;

    return act(async () => root.render(<Shortcuts />));
  };
  const press = (type: string, key: string): boolean =>
    document.dispatchEvent(new KeyboardEvent(type, { key }));

  await setFullscreen(document.documentElement);
  press("keydown", "Meta");
  await setFullscreen();
  press("keyup", "Meta");
  await setFullscreen(document.documentElement);
  press("keydown", "r");

  expect(mockOpen).not.toHaveBeenCalled();

  press("keydown", "Meta");
  press("keydown", "r");

  expect(mockOpen).toHaveBeenCalledWith("Run");

  await act(async () => root.unmount());
});
