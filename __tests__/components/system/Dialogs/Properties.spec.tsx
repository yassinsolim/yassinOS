/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import type path from "path";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import { type PropertiesMetaData } from "components/system/Dialogs/Properties";
import GeneralTab from "components/system/Dialogs/Properties/GeneralTab";
import useExif from "components/system/Dialogs/Properties/useExif";
import themes from "styles/themes";

const mockCloseWithTransition = jest.fn();
const mockRename = jest.fn(() => Promise.resolve(true));
const mockReadExif = jest.fn();

// The browser version of `path` is always POSIX
jest.mock("path", () => jest.requireActual<typeof path>("path").posix);
jest.mock("exif-js", () => ({
  __esModule: true,
  default: {
    readFromBinaryFile: (buffer: ArrayBuffer): unknown => mockReadExif(buffer),
  },
}));
jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    closeWithTransition: mockCloseWithTransition,
    icon: jest.fn(),
  }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ setIconPositions: jest.fn() }),
}));
jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    exists: (filePath: string) =>
      Promise.resolve(filePath === "/Docs/taken.txt"),
    rename: (...args: []) => mockRename(...args),
    stat: () =>
      Promise.resolve({
        isDirectory: () => false,
        mtimeMs: 0,
        size: 1,
      }),
    updateFolder: jest.fn(),
  };

  return { useFileSystem: () => fileSystem };
});

describe("properties dialog", () => {
  const container = document.createElement("div");
  let root: Root;
  const renameTo = async (name: string): Promise<void> => {
    await act(async () =>
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>
          <GeneralTab
            icon="/icon.webp"
            id="Properties"
            isShortcut={false}
            pid=""
            url="/Docs/note.txt"
          />
        </ThemeProvider>
      )
    );

    const input = container.querySelector("input") as HTMLInputElement;

    input.value = name;
    await act(async () =>
      input.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })
      )
    );
  };
  const loadExif = async (
    fileData: Buffer
  ): Promise<PropertiesMetaData["exif"]> => {
    let exif: PropertiesMetaData["exif"];
    const Exif: FC = () => {
      const [metaData, setMetaData] = useState<PropertiesMetaData>({});

      useExif(fileData, metaData.exif, setMetaData);
      ({ exif } = metaData);

      return <div />;
    };

    await act(async () => root.render(<Exif />));

    return exif;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
  });

  describe("renaming", () => {
    test("doesn't replace another file", async () => {
      await renameTo("taken.txt");

      expect(mockRename).not.toHaveBeenCalled();
      expect(mockCloseWithTransition).toHaveBeenCalledWith("Properties");
    });

    test("renames to an unused name", async () => {
      await renameTo("free.txt");

      expect(mockRename).toHaveBeenCalledWith(
        "/Docs/note.txt",
        "/Docs/free.txt"
      );
    });
  });

  describe("EXIF data", () => {
    test("is read from the file only, not from the buffer it's part of", async () => {
      const fileData = Buffer.from("....photo").subarray(4);

      mockReadExif.mockReturnValue({ Make: "Camera" });
      await loadExif(fileData);

      const [[buffer]] = mockReadExif.mock.calls as [[ArrayBuffer]];

      expect(Buffer.from(buffer).toString()).toBe("photo");
    });

    test("skips the tags which can't be read", async () => {
      mockReadExif.mockReturnValue({
        Flash: undefined,
        Make: "Camera",
        undefined: 1,
      });

      expect(await loadExif(Buffer.from("photo"))).toStrictEqual({
        EXIF: { Make: "Camera" },
      });
    });
  });
});
