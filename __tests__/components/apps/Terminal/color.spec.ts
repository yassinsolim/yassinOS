import { colorAttributes, rgbAnsi } from "components/apps/Terminal/color";

describe("Terminal color attributes", () => {
  test("has 16 colors keyed 0 to 9 and A to F", () => {
    const keys = Object.keys(colorAttributes);

    expect(keys).toHaveLength(16);
    expect(keys.filter((key) => /\d/.test(key))).toHaveLength(10);
    expect(keys.filter((key) => /[A-F]/.test(key))).toHaveLength(6);
  });

  test("has every rgb value in the 0-255 range", () => {
    Object.values(colorAttributes).forEach(({ rgb }) => {
      rgb.forEach((value) => {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(255);
      });
    });
  });

  test("uses the classic blue for color 1 and bright white for F", () => {
    expect(colorAttributes[1]).toEqual({
      name: "Blue",
      rgb: [0, 55, 218],
    });
    expect(colorAttributes.F).toEqual({
      name: "Bright White",
      rgb: [242, 242, 242],
    });
  });
});

describe("rgbAnsi", () => {
  test("writes a foreground escape by default", () => {
    expect(rgbAnsi(1, 2, 3)).toBe("[38;2;1;2;3m");
  });

  test("writes a background escape when asked", () => {
    expect(rgbAnsi(1, 2, 3, true)).toBe("[48;2;1;2;3m");
  });
});
