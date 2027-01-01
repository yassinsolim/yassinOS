import {
  TASKBAR_BUTTON_PROPS,
  clickOnEnterOrSpace,
  maybeCloseTaskbarMenu,
} from "components/system/Taskbar/functions";

const menu = document.createElement("div");
const taskbar = document.createElement("div");
const page = document.createElement("div");
const outside = document.createElement("div");

const focusEvent = (relatedTarget?: Element): React.FocusEvent<HTMLElement> =>
  ({
    relatedTarget,
  }) as React.FocusEvent<HTMLElement>;

const toggle = jest.fn();

describe("taskbar button helpers", () => {
  beforeAll(() => {
    // the taskbar follows the menu, so it is the menu's next sibling
    document.body.append(menu, taskbar, outside);
    taskbar.append(page);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    page.title = "";
  });

  test("TASKBAR_BUTTON_PROPS is a keyboard-operable div button", () => {
    expect(TASKBAR_BUTTON_PROPS).toEqual({
      as: "div",
      onKeyDown: clickOnEnterOrSpace,
      role: "button",
      tabIndex: 0,
    });
  });

  test("clickOnEnterOrSpace clicks a div on Enter and on Space", () => {
    for (const key of ["Enter", " "]) {
      const target = document.createElement("div");
      const click = jest.fn();
      target.addEventListener("click", click);

      clickOnEnterOrSpace({
        currentTarget: target,
        key,
        preventDefault: jest.fn(),
        repeat: false,
      } as unknown as React.KeyboardEvent<HTMLElement>);

      expect(click).toHaveBeenCalledTimes(1);
    }
  });

  test("clickOnEnterOrSpace ignores other keys, repeats and real buttons", () => {
    for (const key of ["ArrowDown", "Escape"]) {
      const target = document.createElement("div");
      const click = jest.fn();
      target.addEventListener("click", click);

      clickOnEnterOrSpace({
        currentTarget: target,
        key,
        preventDefault: jest.fn(),
        repeat: false,
      } as unknown as React.KeyboardEvent<HTMLElement>);

      expect(click).not.toHaveBeenCalled();
    }

    const repeatTarget = document.createElement("div");
    const repeatClick = jest.fn();
    repeatTarget.addEventListener("click", repeatClick);

    clickOnEnterOrSpace({
      currentTarget: repeatTarget,
      key: "Enter",
      preventDefault: jest.fn(),
      repeat: true,
    } as unknown as React.KeyboardEvent<HTMLElement>);

    expect(repeatClick).not.toHaveBeenCalled();
  });

  test("maybeCloseTaskbarMenu closes when focus leaves to the page", () => {
    maybeCloseTaskbarMenu(focusEvent(outside), menu, toggle);

    expect(toggle).toHaveBeenCalledWith(false);
  });

  test("maybeCloseTaskbarMenu stays open when focus moves inside the menu", () => {
    const inside = document.createElement("div");

    menu.append(inside);
    maybeCloseTaskbarMenu(focusEvent(inside), menu, toggle);

    expect(toggle).not.toHaveBeenCalled();
  });

  test("maybeCloseTaskbarMenu refocuses the button that opened the menu", () => {
    // the focus moved to another taskbar button with its own title: the menu
    // closes, unless that button is the one this menu belongs to
    page.title = "Start";
    const focus = jest.spyOn(page, "focus");

    maybeCloseTaskbarMenu(focusEvent(page), menu, toggle, page, "Start");

    expect(toggle).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  test("maybeCloseTaskbarMenu closes when a taskbar entry takes focus", () => {
    maybeCloseTaskbarMenu(focusEvent(page), menu, toggle, page, "Start", true);

    expect(toggle).toHaveBeenCalledWith(false);
  });

  test("maybeCloseTaskbarMenu closes from its own button when entries close", () => {
    maybeCloseTaskbarMenu(
      focusEvent(page),
      menu,
      toggle,
      undefined,
      "Type here to search",
      true
    );

    expect(toggle).toHaveBeenCalledWith(false);
  });
});
