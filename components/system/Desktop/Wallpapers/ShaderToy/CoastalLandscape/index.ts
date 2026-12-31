import { loadFiles } from "utils/functions";

declare global {
  interface Window {
    effectInit: (canvas: HTMLCanvasElement) => () => void;
  }
}

export const libs = [
  "/System/ShaderToy/CoastalLandscape/piLibs.js",
  "/System/ShaderToy/CoastalLandscape/effect.js",
  "/System/ShaderToy/CoastalLandscape/init.js",
];

const CoastalLandscape = async (el?: HTMLElement | null): Promise<void> => {
  if (!el) return;

  const canvas = document.createElement("canvas");

  canvas.height = window.innerHeight;
  canvas.width = window.innerWidth;

  el.append(canvas);

  await loadFiles(libs);

  if (!canvas.isConnected) return;

  const stopEffect = window.effectInit(canvas);

  window.WallpaperDestroy = () => {
    stopEffect();
    window.WallpaperDestroy = undefined;
  };
};

export default CoastalLandscape;
