import "components/apps/StableDiffusion/sd.worker";

jest.mock("components/system/Desktop/Wallpapers/StableDiffusion", () => ({
  libs: [],
  runStableDiffusion: () => Promise.reject(new Error("Out of memory")),
}));

describe("Stable Diffusion worker", () => {
  test("clears the status after a failure, so images can be generated again", async () => {
    const postMessage = jest.fn();

    jest.spyOn(console, "error").mockImplementation();
    // jsdom has no DOMRect
    Object.assign(globalThis, {
      DOMRect: jest.fn(),
      importScripts: jest.fn(),
      postMessage,
    });
    ["init", { config: {} }].forEach((data) =>
      globalThis.dispatchEvent(new MessageEvent("message", { data }))
    );
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    expect(postMessage).toHaveBeenCalledWith({ message: "", type: "" });
  });
});
