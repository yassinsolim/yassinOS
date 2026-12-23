import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { ErrorBoundary } from "components/pages/ErrorBoundary";

const Broken = (): React.ReactElement => {
  throw new Error("broken");
};

describe("ErrorBoundary", () => {
  let container: HTMLDivElement;
  let root: Root;
  let errors: jest.SpyInstance<void, unknown[]>;

  // jsdom can't reload, it reports each attempt instead
  const reloads = (): number =>
    errors.mock.calls.filter(([error]) => String(error).includes("navigation"))
      .length;
  const crash = (FallbackRender?: React.ReactNode): void => {
    act(() => root.unmount());
    root = createRoot(container);
    act(() =>
      root.render(
        <ErrorBoundary FallbackRender={FallbackRender}>
          <Broken />
        </ErrorBoundary>
      )
    );
  };

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    sessionStorage.clear();
    errors = jest.spyOn(console, "error").mockImplementation();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.restoreAllMocks();
  });

  it("reloads once, then shows the error", () => {
    crash();
    expect(reloads()).toBe(1);

    crash();
    expect(reloads()).toBe(1);
    expect(container.textContent).toContain("Error occurred");
  });

  it("reloads again for a crash much later", () => {
    const start = Date.now();

    crash();
    jest.spyOn(Date, "now").mockReturnValue(start + 120_000);
    crash();

    expect(reloads()).toBe(2);
  });

  it("shows the fallback without a reload", () => {
    crash("fallback");

    expect(reloads()).toBe(0);
    expect(container.textContent).toBe("fallback");
  });
});
