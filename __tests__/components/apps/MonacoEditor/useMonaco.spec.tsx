/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import useMonaco from "components/apps/MonacoEditor/useMonaco";

const mockWriteFile = jest.fn((..._args: unknown[]) => Promise.resolve(true));
const mockKeyDownListeners = new Set<(event: unknown) => void>();

jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    readFile: () => Promise.resolve(Buffer.from("text")),
    updateFolder: jest.fn(),
    writeFile: (...args: unknown[]) => mockWriteFile(...args),
  };

  return { useFileSystem: () => fileSystem };
});
jest.mock("contexts/process", () => {
  const actions = { argument: jest.fn() };

  return { useProcesses: () => actions };
});
jest.mock("components/system/Window/useTitle", () => {
  const title = { prependFileToTitle: jest.fn() };

  return { __esModule: true, default: () => title };
});
jest.mock("utils/globals", () => ({ shareGlobal: jest.fn() }));
jest.mock("@monaco-editor/loader", () => {
  let model: unknown;
  const editor = {
    dispose: jest.fn(),
    getModel: () => model,
    getValue: () => "text",
    onKeyDown: (listener: (event: unknown) => void) => {
      mockKeyDownListeners.add(listener);

      return { dispose: () => mockKeyDownListeners.delete(listener) };
    },
    setModel: (newModel: unknown) => {
      model = newModel;
    },
  };
  const monaco = {
    Uri: {
      file: (path: string) => ({ path, scheme: "file" }),
      parse: (uri: string) => {
        const { pathname } = new URL(uri, "file://");

        return { path: pathname, scheme: "file" };
      },
    },
    editor: {
      create: () => editor,
      createModel: (value: string, _language: string, uri: unknown) => ({
        dispose: jest.fn(),
        getValue: () => value,
        onDidChangeContent: jest.fn(),
        uri,
      }),
      getModels: () => [],
    },
  };

  return {
    __esModule: true,
    default: { config: jest.fn(), init: () => Promise.resolve(monaco) },
  };
});

const containerRef = createRef<HTMLDivElement>();
const setLoading = jest.fn();

const Monaco: FC<{ url: string }> = ({ url }) => {
  useMonaco({
    containerRef,
    id: "MonacoEditor",
    loading: true,
    setLoading,
    url,
  });

  return <div ref={containerRef} />;
};

test("saves once with Ctrl+S after opening another file", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(window, { monaco: { languages: { getLanguages: () => [] } } });

  const root = createRoot(document.createElement("div"));

  await act(async () => root.render(<Monaco url="/a.txt" />));
  await act(async () => root.render(<Monaco url="/c#.txt" />));

  await act(async () =>
    mockKeyDownListeners.forEach((listener) =>
      listener({ code: "KeyS", ctrlKey: true, preventDefault: jest.fn() })
    )
  );

  expect(mockWriteFile.mock.calls).toEqual([["/c#.txt", "text", true]]);

  await act(async () => root.unmount());

  expect(mockKeyDownListeners.size).toBe(0);
});
