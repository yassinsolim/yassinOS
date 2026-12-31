import { isSelectionIntersecting } from "components/system/Files/FileManager/Selection/functions";

const rect = (
  x: number,
  y: number,
  width: number,
  height: number
): DOMRect => ({
  bottom: y + height,
  height,
  left: x,
  right: x + width,
  toJSON: () => ({}),
  top: y,
  width,
  x,
  y,
});

describe("file selection box", () => {
  const container = rect(100, 100, 400, 300);
  // In a list scrolled by 1000px, drawn over the top 50px which are visible
  const selection = { height: 50, width: 200, x: 0, y: 1000 };

  beforeAll(() => {
    // jsdom has no DOMRect
    globalThis.DOMRect = jest.fn(rect) as unknown as typeof DOMRect;
  });

  test("selects the entries under it in a scrolled folder", () => {
    expect(
      isSelectionIntersecting(
        rect(110, 110, 80, 30),
        container,
        selection,
        1000
      )
    ).toBe(true);
  });

  test("leaves out entries scrolled out of view above it", () => {
    expect(
      isSelectionIntersecting(
        rect(110, -400, 80, 30),
        container,
        selection,
        1000
      )
    ).toBe(false);
  });

  test("leaves out entries below it", () => {
    expect(
      isSelectionIntersecting(
        rect(110, 200, 80, 30),
        container,
        selection,
        1000
      )
    ).toBe(false);
  });
});
