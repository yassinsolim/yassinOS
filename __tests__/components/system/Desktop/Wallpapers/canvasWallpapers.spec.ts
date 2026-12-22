import CoastalLandscape from "components/system/Desktop/Wallpapers/ShaderToy/CoastalLandscape";
import hexells from "components/system/Desktop/Wallpapers/hexells";

let mockScriptsLoaded = Promise.resolve();

jest.mock("utils/functions", () => ({
  loadFiles: () => mockScriptsLoaded,
}));

const start = jest.fn();
const stop = jest.fn();

class Demo {
  public destroy = stop;

  public constructor() {
    start();
  }
}

describe("canvas wallpapers", () => {
  const desktop = document.createElement("main");

  beforeEach(() => {
    jest.clearAllMocks();
    mockScriptsLoaded = Promise.resolve();
    desktop.innerHTML = "";
    document.body.append(desktop);
    window.WallpaperDestroy = undefined;
    Object.assign(window, {
      Demo,
      effectInit: () => {
        start();

        return stop;
      },
    });
  });

  test.each([
    ["Hexells", hexells],
    ["Coastal Landscape", CoastalLandscape],
  ])("%s stops drawing once it's destroyed", async (_name, wallpaper) => {
    await wallpaper(desktop);

    expect(start).toHaveBeenCalledTimes(1);

    window.WallpaperDestroy?.();

    expect(stop).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["Hexells", hexells],
    ["Coastal Landscape", CoastalLandscape],
  ])(
    "%s doesn't start when it's replaced while loading",
    async (_name, wallpaper) => {
      let loadScripts: () => void = jest.fn();

      mockScriptsLoaded = new Promise((resolve) => {
        loadScripts = resolve;
      });

      const loading = wallpaper(desktop);

      desktop.querySelector("canvas")?.remove();
      loadScripts();
      await loading;

      expect(start).not.toHaveBeenCalled();
      expect(desktop.querySelector("canvas")).toBeNull();
    }
  );
});
