/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import type path from "path";
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import type Stats from "browserfs/dist/node/core/node_fs_stats";
import ColumnRow from "components/system/Files/FileEntry/ColumnRow";
import RenameBox from "components/system/Files/FileEntry/RenameBox";
import { extractExeIcon } from "components/system/Files/FileEntry/exeIcons";
import Columns from "components/system/Files/FileManager/Columns";
import {
  type Columns as ColumnsObject,
  DEFAULT_COLUMNS,
} from "components/system/Files/FileManager/Columns/constants";
import { sortFiles } from "components/system/Files/FileManager/functions";
import useFocusableEntries from "components/system/Files/FileManager/useFocusableEntries";
import themes from "styles/themes";

jest.mock("contexts/fileSystem", () => {
  const fileSystem = { stat: jest.fn() };

  return { useFileSystem: () => fileSystem };
});
jest.mock("contexts/session", () => {
  const session = { setSortOrder: jest.fn(), sortOrders: {} };

  return { useSession: () => session };
});
// The browser version of `path` is always POSIX
jest.mock("path", () => jest.requireActual<typeof path>("path").posix);
jest.mock("contexts/fileSystem/core", () => ({
  ...jest.requireActual<Record<string, unknown>>("contexts/fileSystem/core"),
  get9pSize: (filePath: string) =>
    new Map([
      ["/Docs/big.txt", 300],
      ["/Docs/medium.txt", 200],
      ["/Docs/small.txt", 100],
    ]).get(filePath) ?? 0,
}));

const createStats = (size: number): Stats =>
  ({ isDirectory: () => false, mtimeMs: 0, size }) as Stats;

describe("file entries", () => {
  const container = document.createElement("div");
  let root: Root;
  const render = (element: React.ReactElement): Promise<void> =>
    act(async () =>
      root.render(
        <ThemeProvider theme={themes.defaultTheme}>{element}</ThemeProvider>
      )
    );
  const pressEnter = (isComposing: boolean): Promise<void> =>
    act(async () => {
      container.querySelector("textarea")?.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          isComposing,
          key: "Enter",
        })
      );
    });

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
      measureText: () => ({ width: 1 }),
    })) as unknown as HTMLCanvasElement["getContext"];
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test("shows the new size of a file which changed", async () => {
    await render(
      <ColumnRow
        columns={DEFAULT_COLUMNS}
        isDirectory={false}
        path="/note.txt"
        stats={createStats(1024)}
      />
    );

    expect(container.textContent).toContain("1 KB");

    await render(
      <ColumnRow
        columns={DEFAULT_COLUMNS}
        isDirectory={false}
        path="/note.txt"
        stats={createStats(5120)}
      />
    );

    expect(container.textContent).toContain("5 KB");
  });

  test("doesn't rename while an input method is composing", async () => {
    const renameFile = jest.fn();

    await render(
      <RenameBox
        name="note.txt"
        path="/note.txt"
        renameFile={renameFile}
        setRenaming={jest.fn()}
        view="icon"
      />
    );

    await pressEnter(true);

    expect(renameFile).not.toHaveBeenCalled();

    await pressEnter(false);

    expect(renameFile).toHaveBeenCalledWith("/note.txt", "note.txt");
  });

  test("sizes a column by the distance the pointer moved", async () => {
    let columns: ColumnsObject | undefined = DEFAULT_COLUMNS;
    const setColumns = jest.fn(
      (update: React.SetStateAction<ColumnsObject | undefined>) => {
        columns = typeof update === "function" ? update(columns) : update;
      }
    );

    await render(
      <Columns
        columns={DEFAULT_COLUMNS}
        directory="/"
        files={{}}
        setColumns={setColumns}
      />
    );

    const [header] = container.querySelectorAll("li");

    header.setPointerCapture = jest.fn();

    const dispatchPointer = (type: string, clientX: number): void => {
      header
        .querySelector(".resize")
        ?.dispatchEvent(
          new MouseEvent(type, { bubbles: true, button: 0, clientX })
        );
    };

    await act(async () => {
      dispatchPointer("pointerdown", 100);
      dispatchPointer("pointermove", 120);
      dispatchPointer("pointermove", 180);
    });

    expect(columns?.name.width).toBe(DEFAULT_COLUMNS.name.width + 80);
    // The defaults are shared by every window
    expect(DEFAULT_COLUMNS.name.width).toBe(133);
  });

  test("selects one entry when a group is clicked", async () => {
    let entries: ReturnType<typeof useFocusableEntries> | undefined;
    const fileManagerRef = createRef<HTMLOListElement>();
    const List: FC = () => {
      entries = useFocusableEntries(fileManagerRef, false);

      return <ol ref={fileManagerRef} />;
    };
    const click = { button: 0, ctrlKey: false, pageX: 5, pageY: 5 };

    await render(<List />);
    await act(async () => {
      entries?.focusEntry("a");
      entries?.focusEntry("b");
      entries?.focusEntry("c");
    });

    expect(entries?.focusedEntries).toStrictEqual(["a", "b", "c"]);

    await act(async () =>
      entries?.focusableEntry("a").onMouseDown(click as React.MouseEvent)
    );
    await act(async () =>
      entries?.focusableEntry("a").onMouseUp(click as React.MouseEvent)
    );

    expect(entries?.focusedEntries).toStrictEqual(["a"]);
  });
});

describe("file functions", () => {
  test("sorts the built-in files of a folder by size", () => {
    // Their size is only in the index
    const files = {
      "big.txt": createStats(-1),
      "medium.txt": createStats(-1),
      "small.txt": createStats(-1),
    };

    expect(Object.keys(sortFiles("/Docs", files, "size", true))).toStrictEqual([
      "small.txt",
      "medium.txt",
      "big.txt",
    ]);
  });

  test("keeps extracting icons after a file without one", async () => {
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => callback(0), 0);

    const invalidExe = Buffer.from("not an executable");
    const results = await Promise.allSettled([
      extractExeIcon(invalidExe),
      extractExeIcon(invalidExe),
    ]);

    expect(results).toHaveLength(2);
  });
});
