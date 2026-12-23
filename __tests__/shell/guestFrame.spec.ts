import { type AppManifest, manifestById } from "shell/manifest";
import { guestDocument } from "shell/next/guest";

const workers: { onmessage?: (event: unknown) => void }[] = [];

class FakeWorker {
  public onmessage?: (event: unknown) => void;

  public constructor() {
    workers.push(this);
  }

  public postMessage = jest.fn();

  public terminate = jest.fn();
}

describe("guest frame", () => {
  let frame: HTMLIFrameElement;
  let sent: jest.SpyInstance<
    void,
    [message: unknown, options?: StructuredSerializeOptions]
  >;

  const guest = (): Window & typeof globalThis =>
    frame.contentWindow as Window & typeof globalThis;
  const text = (): string | null | undefined =>
    guest().document.querySelector("#out")?.textContent;
  const last = (): { id: string; type: string } =>
    sent.mock.lastCall?.[0] as { id: string; type: string };
  const tell = (message: Record<string, unknown>): void => {
    guest().dispatchEvent(
      new (guest().MessageEvent)("message", {
        data: { protocol: 1, ...message },
        source: window,
      })
    );
  };
  const run = (appId: string): void => {
    const page = new DOMParser().parseFromString(
      guestDocument(manifestById(appId) as AppManifest),
      "text/html"
    );
    const source = page.querySelector("script:not([type])")?.textContent ?? "";

    guest().document.body.innerHTML = page.body.innerHTML;

    const script = guest().document.createElement("script");

    script.textContent = source;
    guest().document.body.append(script);
  };

  beforeEach(() => {
    workers.length = 0;
    frame = document.createElement("iframe");
    document.body.append(frame);
    Object.assign(guest(), {
      Worker: FakeWorker,
      cancelAnimationFrame: jest.fn(),
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: jest.fn(() => 1),
    });
    Object.assign(guest().URL, {
      createObjectURL: () => "blob:guest",
      revokeObjectURL: jest.fn(),
    });
    sent = jest.spyOn(window, "postMessage").mockImplementation();
    // jsdom has no opaque origins, so the parent refuses the read instead
    Object.defineProperty(window, "origin", {
      configurable: true,
      get: () => {
        throw new DOMException("cross-origin frame", "SecurityError");
      },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, "origin");
    frame.remove();
    jest.restoreAllMocks();
  });

  it.each(["frame-monitor", "files", "wasm-bench"])(
    "%s reaches the shell without reading its origin",
    (appId) => {
      run(appId);

      expect(sent).toHaveBeenCalledWith(
        expect.objectContaining({ type: "shell:ready" }),
        window.location.origin
      );
    }
  );

  it("drops Wasm that arrives while paused and offers the run again", () => {
    run("wasm-bench");
    tell({
      appId: "wasm-bench",
      capabilities: ["wasm-bench"],
      type: "shell:grant",
    });
    tell({ type: "shell:resume" });

    const intro = text();

    guest().document.querySelector<HTMLButtonElement>("#run")?.click();
    expect(last().type).toBe("shell:request");

    tell({ type: "shell:pause" });
    tell({ id: last().id, module: [0], ok: true, type: "shell:result" });
    expect(workers).toHaveLength(0);
    expect(text()).toBe("Paused.");

    tell({ type: "shell:resume" });
    expect(text()).toBe(intro);
  });
});
