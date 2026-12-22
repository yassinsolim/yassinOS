import { decodeQoi } from "components/apps/Photos/qoi";

const PNG_SIGNATURE = "89504e470d0a1a0a";
const createQoi = (width: number, height: number, data: number[]): Buffer => {
  const header = Buffer.alloc(14);

  header.write("qoif");
  header.writeUInt32BE(width, 4);
  header.writeUInt32BE(height, 8);
  header[12] = 4;

  return Buffer.concat([
    header,
    Buffer.from(data),
    Buffer.from([0, 0, 0, 0, 0, 0, 0, 1]),
  ]);
};

describe("QOI images", () => {
  const pixel = [0xfe, 1, 2, 3];

  test("decodes a truncated image", () => {
    const png = decodeQoi(createQoi(4, 4, pixel));

    expect(png.subarray(0, 8).toString("hex")).toBe(PNG_SIGNATURE);
    expect(png.readUInt32BE(16)).toBe(4);
  });

  test.each([0, 0x7fffffff, 0xffffffff])("rejects a width of %p", (width) => {
    expect(decodeQoi(createQoi(width, 1, pixel))).toHaveLength(0);
  });
});
