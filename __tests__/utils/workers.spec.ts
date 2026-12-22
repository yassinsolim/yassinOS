import { decodeImageToBuffer } from "utils/imageDecoder";
import { resizeImage } from "utils/functions";

const terminate = jest.fn();

class FailingWorker extends EventTarget {
  public terminate = terminate;

  public postMessage(): void {
    setTimeout(() => this.dispatchEvent(new Event("error")), 0);
  }
}

describe("worker failures", () => {
  beforeEach(() => {
    terminate.mockClear();
    Object.assign(globalThis, { Worker: FailingWorker });
  });

  test("resizeImage returns the original image", async () => {
    Object.assign(HTMLCanvasElement.prototype, {
      transferControlToOffscreen: () => ({}),
    });

    const blob = new Blob(["a"]);

    expect(await resizeImage(blob, 1)).toBe(blob);
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  test.each([".jxl", ".heic"])("decoding %p finishes", async (extension) => {
    expect(
      await decodeImageToBuffer(extension, Buffer.from("a"))
    ).toBeUndefined();
    expect(terminate).toHaveBeenCalledTimes(1);
  });
});
