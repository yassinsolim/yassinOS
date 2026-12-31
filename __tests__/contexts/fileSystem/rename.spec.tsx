/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { createRoot } from "react-dom/client";
import useAsyncFs from "contexts/fileSystem/useAsyncFs";

type Callback = (error?: unknown, data?: unknown) => void;

const mockFs = {
  getRootFS: () => ({}),
  lstat: jest.fn((_path: string, callback: Callback) =>
    callback(undefined, { isDirectory: () => false })
  ),
  readFile: jest.fn((_path: string, callback: Callback) =>
    callback(undefined, "data")
  ),
  rename: (_oldPath: string, _newPath: string, callback: Callback) =>
    callback({ code: "ENOTSUP" }),
  writeFile: jest.fn((_path: string, _data: unknown, callback: Callback) =>
    callback()
  ),
};

jest.mock("public/System/BrowserFS/browserfs.min.js", () => ({
  BFSRequire: () => mockFs,
  configure: (_config: unknown, callback: () => void) => callback(),
}));
jest.mock("contexts/fileSystem/FileSystemConfig", () => () => ({}));
jest.mock("contexts/fileSystem/core", () => ({
  supportsIndexedDB: () => Promise.resolve(false),
}));
jest.mock("components/system/Files/FileEntry/functions", () => ({}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("renaming where only copying is supported", () => {
  let asyncFs: ReturnType<typeof useAsyncFs>;
  const App: FC = () => {
    asyncFs = useAsyncFs();

    return <div />;
  };

  beforeAll(() =>
    act(async () => createRoot(document.createElement("div")).render(<App />))
  );

  beforeEach(() => jest.clearAllMocks());

  test("copies the file", async () => {
    await asyncFs.rename("/a", "/b");

    expect(mockFs.writeFile.mock.calls[0].slice(0, 2)).toStrictEqual([
      "/b",
      "data",
    ]);
  });

  test("doesn't write an empty file when the old one can't be read", async () => {
    mockFs.readFile.mockImplementationOnce((_path, callback) =>
      callback(new Error("EIO"))
    );

    await expect(asyncFs.rename("/a", "/b")).rejects.toThrow("EIO");
    expect(mockFs.writeFile).not.toHaveBeenCalled();
  });

  test("fails when the old file is gone", async () => {
    mockFs.lstat.mockImplementationOnce((_path, callback) =>
      callback(new Error("ENOENT"))
    );

    await expect(asyncFs.rename("/a", "/b")).rejects.toThrow("ENOENT");
  });
});
