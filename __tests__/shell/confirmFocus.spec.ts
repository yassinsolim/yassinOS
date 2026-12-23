import { act, createElement } from "react";
import { type Root, createRoot } from "react-dom/client";
import NextDesktop from "shell/next/NextDesktop";
import NextShell from "shell/next/NextShell";

describe("confirmation focus", () => {
  let container: HTMLDivElement;
  let root: Root;

  const findButton = (name: string): HTMLButtonElement => {
    const match = [...container.querySelectorAll("button")].find(
      ({ textContent }) => textContent?.trim() === name
    );

    if (!match) throw new Error(`No "${name}" button`);

    return match;
  };
  const click = async (name: string): Promise<void> => {
    const target = findButton(name);

    target.focus();
    await act(async () => {
      target.click();
      await Promise.resolve();
    });
  };
  const render = async (element: React.ReactElement): Promise<void> => {
    await act(async () => {
      root.render(element);
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
  };

  beforeAll(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  });

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(globalThis, "__TAURI_INTERNALS__");
  });

  it.each(["Reset layout", "Reset storage"])(
    "moves to Cancel and back for %s",
    async (name) => {
      await render(createElement(NextDesktop, { onSessions: jest.fn() }));

      await click(name);
      expect(document.activeElement).toBe(findButton("Cancel"));

      await click("Cancel");
      expect(document.activeElement).toBe(findButton(name));

      await click(name);
      await click("Confirm reset");
      expect(document.activeElement).toBe(findButton(name));
    }
  );

  it("focuses a window whose task button is used while it is in front", async () => {
    await render(createElement(NextDesktop, { onSessions: jest.fn() }));
    await act(async () => {
      container.querySelector<HTMLElement>("ul li button")?.click();
      await Promise.resolve();
    });

    const title = container.querySelector<HTMLElement>("[data-shell-window]");
    const task = container.querySelector<HTMLElement>("[aria-pressed]");

    expect(document.activeElement).toBe(title);

    act(() => {
      task?.focus();
      task?.click();
    });

    expect(document.activeElement).toBe(title);
  });

  it("follows the picker's save prompt", async () => {
    const replies: Record<string, jest.Mock> = {
      bridge_status: jest
        .fn()
        .mockResolvedValue({ executable: "moonlight", installed: true }),
      load_target: jest.fn().mockResolvedValue({
        app: "Desktop",
        host: "192.168.1.20",
        hostLabel: "",
      }),
      // Tauri rejects with a plain string
      save_target: jest.fn().mockRejectedValue("disk full"),
    };

    Object.assign(globalThis, {
      __TAURI_INTERNALS__: {
        invoke: async (command: string): Promise<unknown> =>
          (await replies[command]?.()) ?? {},
      },
    });

    await render(createElement(NextShell));

    await click("Save target");
    expect(document.activeElement).toBe(findButton("Cancel"));

    await click("Cancel");
    expect(document.activeElement).toBe(findButton("Save target"));

    await click("Save target");
    await click("Confirm save");
    expect(document.activeElement).toBe(findButton("Save target"));
  });
});
