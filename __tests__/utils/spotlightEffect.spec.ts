import { spotlightEffect } from "utils/spotlightEffect";

const moveMouse = (): void => {
  document.dispatchEvent(new MouseEvent("mousemove"));
};

describe("spotlight effect", () => {
  beforeEach(() => {
    jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        callback(0);

        return 0;
      });
    document.elementFromPoint = () => document.body;
  });

  afterEach(() => jest.restoreAllMocks());

  test("tracks the mouse once per element, however often its ref runs", () => {
    const element = document.createElement("td");
    const getRect = jest.spyOn(element, "getBoundingClientRect");

    document.body.append(element);
    spotlightEffect(element, true);
    spotlightEffect(element, true);
    spotlightEffect(element, true);
    moveMouse();

    expect(getRect).toHaveBeenCalledTimes(1);
    element.remove();
    moveMouse();
  });

  test("works again for an element that was removed and added back", () => {
    const element = document.createElement("td");
    const getRect = jest.spyOn(element, "getBoundingClientRect");

    document.body.append(element);
    spotlightEffect(element, true);
    element.remove();
    moveMouse();
    document.body.append(element);
    spotlightEffect(element, true);
    moveMouse();

    expect(getRect).toHaveBeenCalledTimes(1);
    element.remove();
    moveMouse();
  });
});
