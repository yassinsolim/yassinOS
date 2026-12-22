/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import OpenWith from "components/system/Dialogs/OpenWith";
import themes from "styles/themes";

const mockOpen = jest.fn();

jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    closeWithTransition: jest.fn(),
    open: mockOpen,
    processes: { OpenWith: { url: "/file.unknown" } },
  }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({
    foregroundId: "OpenWith",
    setForegroundId: jest.fn(),
    updateRecentFiles: jest.fn(),
  }),
}));

describe("open with dialog", () => {
  const container = document.createElement("div");
  let root: Root;
  const getButton = (name: string): HTMLButtonElement =>
    [...container.querySelectorAll("button")].find(
      ({ textContent }) => textContent === name
    ) as HTMLButtonElement;

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <OpenWith id="OpenWith" />
        </ThemeProvider>
      )
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test("keeps the keyboard focus on the app being selected", async () => {
    const app = getButton("Monaco Editor");

    app.focus();
    await act(async () => app.click());

    expect(document.activeElement).toBe(app);
    expect(document.querySelector("[aria-pressed=true]")).toBe(app);
  });

  test("can't be confirmed without an app", async () => {
    await act(async () => getButton("OK").click());

    expect(mockOpen).not.toHaveBeenCalled();

    await act(async () => getButton("Monaco Editor").click());
    await act(async () => getButton("OK").click());

    expect(mockOpen).toHaveBeenCalledWith("MonacoEditor", {
      url: "/file.unknown",
    });
  });
});
