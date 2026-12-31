/** @jest-environment node */
import type path from "path";
import { unarchive } from "utils/zipFunctions";

// The browser version of `path` is always POSIX
jest.mock("path", () => jest.requireActual<typeof path>("path").posix);

const EXISTING_FOLDERS = new Set(["/dev", "/home", "/proc", "/tmp"]);

describe("extracts archives", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "window");
  });

  test.each(["/a.7z", "/tmp.7z", "/home.rar"])("named %p", async (archive) => {
    const files: string[] = [];
    const sevenZip = {
      FS: {
        chdir: jest.fn(),
        chmod: jest.fn(),
        close: jest.fn(),
        isDir: () => false,
        mkdir: (folder: string) => {
          if (EXISTING_FOLDERS.has(folder)) throw new Error("File exists");
        },
        open: (name: string) => files.push(name),
        readFile: () => new Uint8Array([1]),
        readdir: () => [".", "..", ...files],
        stat: () => ({ mode: 0 }),
        write: jest.fn(),
      },
      callMain: () => files.push("file.txt"),
    };

    Object.assign(globalThis, {
      window: { SevenZip: () => Promise.resolve(sevenZip) },
    });

    expect(Object.keys(await unarchive(archive, Buffer.from("a")))).toEqual([
      "/file.txt",
    ]);
  });
});
