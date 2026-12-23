/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import StableDiffusion from "components/apps/StableDiffusion";
import defaultTheme from "styles/defaultTheme";

const mockRun = jest.fn<Promise<void>, []>();

jest.mock("components/apps/StableDiffusion/useCanvasContextMenu", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("components/system/Desktop/Wallpapers/StableDiffusion", () => ({
  runStableDiffusion: async () => mockRun(),
}));
jest.mock("hooks/useWebGPUCheck", () => ({ useWebGPUCheck: () => true }));
jest.mock("hooks/useWorker", () => ({
  __esModule: true,
  default: () => ({ current: undefined }),
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("stable diffusion without OffscreenCanvas", () => {
  let container: HTMLDivElement;
  let root: Root;

  const getButton = (): HTMLButtonElement =>
    container.querySelector("button") as HTMLButtonElement;
  const getStatus = (): string | undefined =>
    container.querySelector("[role='status']")?.textContent || undefined;

  beforeEach(async () => {
    mockRun.mockReset();
    Reflect.deleteProperty(window, "tvmjsGlobalEnv");
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);

    await act(async () =>
      root.render(
        <ThemeProvider theme={defaultTheme}>
          <StableDiffusion id="StableDiffusion" />
        </ThemeProvider>
      )
    );
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    jest.restoreAllMocks();
  });

  test("shows the progress message until the image is done", async () => {
    const { promise, resolve } = Promise.withResolvers<void>();

    mockRun.mockReturnValue(promise);

    await act(async () => getButton().click());

    expect(mockRun).toHaveBeenCalledTimes(1);

    await act(async () =>
      window.tvmjsGlobalEnv.logger("[init]", "Loading model")
    );

    expect(getStatus()).toBe("Loading model");
    expect(getButton().disabled).toBe(true);

    await act(async () => resolve());

    expect(getStatus()).toBeUndefined();
    expect(getButton().disabled).toBe(false);
  });

  test("can generate again after a failure", async () => {
    const error = new Error("Out of memory");
    const logError = jest.spyOn(console, "error").mockImplementation();

    mockRun.mockImplementation(async () => {
      window.tvmjsGlobalEnv.logger("[init]", "Loading model");
      throw error;
    });

    await act(async () => getButton().click());

    expect(logError).toHaveBeenCalledWith(expect.any(String), error);
    expect(getStatus()).toBeUndefined();
    expect(getButton().disabled).toBe(false);
  });
});
