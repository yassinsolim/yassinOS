import { analyzeFileToText } from "utils/mediainfo";

const mockRead = jest.fn();

jest.mock("mediainfo.js", () => ({
  __esModule: true,
  default: () =>
    Promise.resolve({
      analyzeData: (
        _getSize: () => number,
        readChunk: (size: number, offset: number) => Uint8Array
      ) => {
        mockRead(Buffer.from(readChunk(2, 3)).toString());

        return Promise.resolve("");
      },
    }),
}));

test("reads the part of the file which is asked for", async () => {
  // Small buffers are views into a pool which is shared with other buffers
  await analyzeFileToText(Buffer.from("....abcdefg").subarray(4));

  expect(mockRead).toHaveBeenCalledWith("de");
});
