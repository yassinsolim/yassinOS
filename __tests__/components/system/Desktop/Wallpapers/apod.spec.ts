import { wallpaperHandler } from "components/system/Desktop/Wallpapers/handlers";

const respondWith = (json: unknown): void => {
  globalThis.fetch = jest.fn(() =>
    Promise.resolve({ json: () => Promise.resolve(json) } as Response)
  );
};

describe("astronomy picture of the day", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  // useWallpaper only shows another wallpaper when it gets an empty URL
  test("has no wallpaper when offline", async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError("Offline")));

    await expect(
      wallpaperHandler.APOD({ isAlt: false })
    ).resolves.toMatchObject({ wallpaperUrl: "" });
  });

  test("has no wallpaper when a random picture is rate limited", async () => {
    respondWith({ error: { code: "OVER_RATE_LIMIT" } });

    await expect(wallpaperHandler.APOD({ isAlt: true })).resolves.toMatchObject(
      { wallpaperUrl: "" }
    );
  });

  test("uses a random picture", async () => {
    const url = "https://apod.nasa.gov/picture.jpg";

    respondWith([{ url }]);

    await expect(wallpaperHandler.APOD({ isAlt: true })).resolves.toMatchObject(
      { wallpaperUrl: url }
    );
  });
});
