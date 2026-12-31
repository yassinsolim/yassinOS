import { readFileSync } from "fs";
import { join } from "path";

const UI_PATH = join(process.cwd(), "native/ui");
const POLL_MS = 1000;

type Invoke = jest.Mock<Promise<unknown>, [string, unknown?]>;

const find = (id: string): HTMLElement =>
  document.querySelector(`#${id}`) as HTMLElement;

const flush = async (): Promise<void> => {
  await jest.advanceTimersByTimeAsync(0);
};

const click = async (id: string): Promise<void> => {
  find(id).focus();
  find(id).click();
  await flush();
};

describe("native bridge page", () => {
  const replies: Record<string, () => Promise<unknown>> = {};
  let invoke: Invoke;

  // The page is a module that awaits at the top level, which jsdom can't run
  const load = async (): Promise<void> => {
    const html = readFileSync(join(UI_PATH, "index.html")).toString();
    const script = document.createElement("script");

    document.body.innerHTML =
      /<body>([\s\S]*)<\/body>/.exec(html)?.[1].replace(/<script.*/, "") ?? "";
    invoke = jest.fn(async (command: string) => replies[command]?.() ?? {});
    Object.assign(globalThis, { __TAURI_INTERNALS__: { invoke } });

    script.textContent = `(async () => {${readFileSync(join(UI_PATH, "bridge.js")).toString()}\n})();`;
    document.body.append(script);
    await flush();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    Object.keys(replies).forEach((command) => {
      Reflect.deleteProperty(replies, command);
    });
    replies.load_target = jest
      .fn()
      .mockResolvedValue({ app: "Desktop", host: "192.168.1.20" });
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it("shows the reason the bridge gives for a failure", async () => {
    // Tauri rejects with a plain string
    replies.preview_launch = jest
      .fn()
      .mockRejectedValue("Host is not allowed.");
    await load();

    await click("preview");

    expect(find("detail").textContent).toBe("Host is not allowed.");
  });

  it("moves focus into the confirm row and back out", async () => {
    await load();

    await click("save");
    expect(document.activeElement).toBe(find("confirm-no"));

    await click("confirm-no");
    expect(find("confirm").hidden).toBe(true);
    expect(document.activeElement).toBe(find("save"));

    await click("launch");
    await click("confirm-yes");
    expect(document.activeElement).toBe(find("launch"));
  });

  it("only launches the target that is on screen", async () => {
    await load();
    (find("host") as HTMLInputElement).value = "192.168.1.99";

    await click("launch");
    await click("confirm-yes");
    expect(invoke).not.toHaveBeenCalledWith("launch_stream", expect.anything());
    expect(find("detail").textContent).toContain("Save the target");

    await click("save");
    await click("confirm-yes");
    await click("launch");
    await click("confirm-yes");

    expect(invoke.mock.calls.map(([command]) => command).slice(-2)).toEqual([
      "save_target",
      "launch_stream",
    ]);
  });

  it("ignores a status report that arrives after Cancel", async () => {
    let report: ((value: unknown) => void) | undefined;

    replies.launch_status = async () =>
      new Promise((resolve) => {
        report = resolve;
      });
    await load();

    await click("launch");
    await click("confirm-yes");
    await jest.advanceTimersByTimeAsync(POLL_MS);
    await click("cancel");
    report?.({ message: "Moonlight is running.", running: true });
    await flush();

    expect(find("detail").textContent).toBe("Cancelled the launch.");
  });
});
