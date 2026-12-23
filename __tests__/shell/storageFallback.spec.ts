/**
 * @jest-environment node
 */
import { openShellStore } from "shell/storage";

const request = (result: unknown): EventTarget => {
  const target = Object.assign(new EventTarget(), { result });

  queueMicrotask(() => target.dispatchEvent(new Event("success")));

  return target;
};

// The part of IndexedDB the shell uses, keeping its data between visits
const createIndexedDb = (): { open: () => EventTarget } => {
  const files = new Map<string, unknown>();
  const objectStore = {
    get: (key: string) => request(files.get(key)),
    put: (value: unknown, key: string) => request(files.set(key, value)),
  };

  return {
    open: () =>
      request({ transaction: () => ({ objectStore: () => objectStore }) }),
  };
};

const stubGlobal = (name: string, value: unknown): void => {
  Object.defineProperty(globalThis, name, { configurable: true, value });
};

const readOnNextVisit = async (): Promise<string> => {
  const firstVisit = await openShellStore();

  await firstVisit.write("note.txt", new TextEncoder().encode("kept"));

  const secondVisit = await openShellStore();

  return new TextDecoder().decode(await secondVisit.read("note.txt"));
};

describe("shell storage without a usable private file system", () => {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "navigator"
  );

  beforeEach(() => stubGlobal("indexedDB", createIndexedDb()));

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "FileSystemFileHandle");
    Reflect.deleteProperty(globalThis, "indexedDB");
    Reflect.deleteProperty(globalThis, "navigator");

    if (navigatorDescriptor) {
      Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    }
  });

  it("keeps files in IndexedDB when the private file system is refused", async () => {
    const getDirectory = jest.fn(() =>
      Promise.reject(new Error("SecurityError"))
    );

    stubGlobal("FileSystemFileHandle", {
      prototype: { createWritable: jest.fn() },
    });
    stubGlobal("navigator", { storage: { getDirectory } });

    await expect(readOnNextVisit()).resolves.toBe("kept");
    expect(getDirectory).toHaveBeenCalledTimes(2);
  });

  it("does not open a private file system that pages can't write to", async () => {
    const getDirectory = jest.fn();

    stubGlobal("FileSystemFileHandle", { prototype: {} });
    stubGlobal("navigator", { storage: { getDirectory } });

    await expect(readOnNextVisit()).resolves.toBe("kept");
    expect(getDirectory).not.toHaveBeenCalled();
  });
});
