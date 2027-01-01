import { FILES } from "shell/manifest";
import { emptyShell, openProcess, type ShellSnapshot } from "shell/model";
import { layerOnLayout } from "shell/layout";

const withFiles = (processId: string): ShellSnapshot =>
  openProcess(
    emptyShell(),
    { appId: FILES.appId, height: 300, title: "Files", width: 400 },
    processId
  );

describe("layerOnLayout", () => {
  test("gives a restored window a new id which collides with an open one", () => {
    const restored = withFiles("files-1");
    const current = withFiles("files-1");
    const layered = layerOnLayout(restored, current);

    expect(layered.windows.map((window) => window.processId)).toEqual([
      "files-1",
      "files-2",
    ]);
    expect(layered.windows[0]?.x).not.toBe(layered.windows[1]?.x);
  });

  test("keeps the app of a window whose process is gone", () => {
    const layered = layerOnLayout(emptyShell(), {
      ...emptyShell(),
      processes: [
        { appId: "not-an-app", processId: "not-an-app-1", title: "Ghost" },
      ],
      windows: [
        {
          focused: true,
          height: 300,
          minimized: false,
          processId: "not-an-app-1",
          title: "Ghost",
          width: 400,
          windowId: "window:not-an-app-1",
          x: 24,
          y: 24,
          z: 1,
        },
      ],
    });

    expect(layered.windows.map((window) => window.processId)).toEqual([
      "not-an-app-1",
    ]);
  });
});
