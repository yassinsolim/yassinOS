import { loadFiles } from "utils/functions";

declare global {
  interface Window {
    Demo: new (
      canvas: HTMLCanvasElement,
      rootPath: string
    ) => { destroy: () => void };
    Hexells: unknown;
  }
}

export const ROOT_PATH = "/System/Hexells";

export const libs = [
  `${ROOT_PATH}/twgl.min.js`,
  `${ROOT_PATH}/UPNG.min.js`,
  `${ROOT_PATH}/ca.js`,
  `${ROOT_PATH}/demo.js`,
];

const hexells = async (el?: HTMLElement | null): Promise<void> => {
  if (!el) return;

  const canvas = document.createElement("canvas");

  canvas.height = window.innerHeight;
  canvas.width = window.innerWidth;

  el.append(canvas);

  await loadFiles(libs);

  if (!canvas.isConnected) return;

  const demo = new window.Demo(canvas, ROOT_PATH);

  window.Hexells = demo;
  window.WallpaperDestroy = () => {
    demo.destroy();
    window.Hexells = undefined;
    window.WallpaperDestroy = undefined;
  };
};

export default hexells;
