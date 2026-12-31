/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useIsVisible } from "hooks/useIsVisible";
import { useLinkHandler } from "hooks/useLinkHandler";
import { useMenuPreload } from "hooks/useMenuPreload";

const mockOpen = jest.fn();

jest.mock("contexts/process", () => ({
  useProcesses: () => ({ open: mockOpen }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ updateRecentFiles: jest.fn() }),
}));

describe("hooks", () => {
  const container = document.createElement("div");
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    root = createRoot(container);
  });

  test("stops observing an element once it's removed", async () => {
    const disconnect = jest.fn();
    const Entry: FC = () => {
      const elementRef = useRef<HTMLSpanElement>(null);

      useIsVisible(elementRef);

      return <span ref={elementRef} />;
    };

    Object.assign(globalThis, {
      IntersectionObserver: class {
        public disconnect = disconnect;

        public observe = jest.fn();
      },
    });
    await act(async () => root.render(<Entry />));

    expect(disconnect).not.toHaveBeenCalled();

    await act(async () => root.unmount());

    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  test("opens links to files with a percent sign", async () => {
    let openLink: ReturnType<typeof useLinkHandler> | undefined;
    const Content: FC = () => {
      openLink = useLinkHandler();

      return <span />;
    };

    await act(async () => root.render(<Content />));
    openLink?.(new Event("click"), "/100%.md", "/100%.md");
    await act(async () => root.unmount());

    expect(mockOpen).toHaveBeenCalledWith("Marked", { url: "/100%.md" });
  });

  test("preloads a menu again after it failed", async () => {
    const preload = jest
      .fn()
      .mockRejectedValueOnce(new Error("Offline"))
      .mockImplementation(() => Promise.resolve());
    const Menu: FC = () => <div {...useMenuPreload(preload)} />;
    const hover = (): Promise<void> =>
      act(async () => {
        container.firstElementChild?.dispatchEvent(
          new MouseEvent("mouseover", { bubbles: true })
        );
      });

    document.body.append(container);
    await act(async () => root.render(<Menu />));
    await hover();
    await hover();
    await hover();
    await act(async () => root.unmount());
    container.remove();

    expect(preload).toHaveBeenCalledTimes(2);
  });
});
