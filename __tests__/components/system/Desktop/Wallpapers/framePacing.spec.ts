describe("frame rate cap", () => {
  test("runs every loop of a wallpaper, not only the first one", async () => {
    let callbacks: FrameRequestCallback[] = [];
    const runFrame = (time: number): void => {
      const frameCallbacks = callbacks;

      callbacks = [];
      frameCallbacks.forEach((callback) => callback(time));
    };

    globalThis.requestAnimationFrame = (callback) => callbacks.push(callback);
    globalThis.cancelAnimationFrame = jest.fn();

    await import("components/system/Desktop/Wallpapers/framePacing");

    globalThis.dispatchEvent(
      new MessageEvent("message", { data: { framePacing: { maxFps: 30 } } })
    );

    const loops = [0, 0].map((_, index, counts) => {
      const loop = (): void => {
        // eslint-disable-next-line no-param-reassign
        counts[index] += 1;
        requestAnimationFrame(loop);
      };

      requestAnimationFrame(loop);

      return () => counts[index];
    });

    for (let frame = 1; frame <= 60; frame += 1) runFrame(frame * (1000 / 60));

    expect(loops.map((getCount) => getCount())).toStrictEqual([30, 30]);
  });
});
