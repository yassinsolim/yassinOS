import { getImageType } from "components/apps/V86/image";

const KILOBYTE = 1024;

describe("V86 image type", () => {
  test("detects a bzimage by the .bin extension", () => {
    expect(getImageType(".bin", 1)).toBe("bzimage");
  });

  test("detects supported floppy sizes in whole kilobytes", () => {
    expect(getImageType(".img", 720 * KILOBYTE)).toBe("fda");
    expect(getImageType(".img", 1440 * KILOBYTE)).toBe("fda");
    expect(getImageType(".img", 2880 * KILOBYTE)).toBe("fda");
  });

  test("treats a 512 byte floppy as an fda image", () => {
    expect(getImageType(".img", 512)).toBe("fda");
  });

  test("detects a hard disk image by size", () => {
    expect(getImageType(".img", 16 * KILOBYTE)).toBe("hda");
    expect(getImageType(".vhd", 40 * KILOBYTE)).toBe("hda");
  });

  test("does not treat a size above a floppy with extra bytes as a floppy", () => {
    expect(getImageType(".img", 720 * KILOBYTE + 1)).toBe("hda");
    expect(getImageType(".img", 720 * KILOBYTE - 1)).toBe("hda");
  });
});
