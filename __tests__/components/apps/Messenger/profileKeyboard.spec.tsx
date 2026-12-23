/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import Profile from "components/apps/Messenger/Profile";

jest.mock("components/apps/Messenger/hooks", () => ({
  useNip05Domain: () => "",
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("messenger profile picture", () => {
  const openMenu = jest.fn();
  let container: HTMLDivElement;
  let root: Root;

  const press = async (key: string): Promise<KeyboardEvent> => {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key,
    });

    await act(async () => {
      container
        .querySelector<HTMLElement>("[tabindex='0']")
        ?.dispatchEvent(event);
    });

    return event;
  };

  beforeEach(() => {
    openMenu.mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test.each(["Enter", " "])(
    "opens its menu below the picture when %p is pressed",
    async (key) => {
      await act(async () =>
        root.render(<Profile onMouseDown={openMenu} userName="Alice" />)
      );

      const picture = container.querySelector<HTMLElement>("[role='button']");

      jest
        .spyOn(picture as HTMLElement, "getBoundingClientRect")
        .mockReturnValue({ bottom: 80, left: 20 } as DOMRect);

      expect(picture?.getAttribute("aria-label")).toContain("Alice");

      const event = await press(key);

      expect(event.defaultPrevented).toBe(true);
      expect(openMenu).toHaveBeenCalledTimes(1);
      expect(openMenu.mock.lastCall).toEqual([
        expect.objectContaining({ clientX: 20, clientY: 80 }),
      ]);
    }
  );

  test("leaves other keys alone", async () => {
    await act(async () => root.render(<Profile onMouseDown={openMenu} />));

    const event = await press("Tab");

    expect(event.defaultPrevented).toBe(false);
    expect(openMenu).not.toHaveBeenCalled();
  });

  test("isn't a control when there's no menu to open", async () => {
    await act(async () => root.render(<Profile userName="Alice" />));

    expect(
      container.querySelectorAll("[role], [tabindex], [aria-label]")
    ).toHaveLength(0);
  });
});
