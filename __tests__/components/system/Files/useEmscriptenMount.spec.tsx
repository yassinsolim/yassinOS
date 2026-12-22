import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import useEmscriptenMount from "components/system/Files/FileManager/useEmscriptenMount";
import { type EmscriptenFS } from "contexts/fileSystem/useAsyncFs";

const mockFileSystem = {
  mountEmscriptenFs: jest.fn(),
  unMapFs: jest.fn(() => Promise.resolve()),
  updateFolder: jest.fn(),
};

jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => mockFileSystem,
}));

const container = document.createElement("div");
let root: Root;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const FS = {} as EmscriptenFS;
let mount: ReturnType<typeof useEmscriptenMount>;

const App: FC = () => {
  mount = useEmscriptenMount();

  return <div />;
};

describe("file system of an emulator", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    root = createRoot(container);
    act(() => root.render(<App />));
  });

  test("is unmounted when the app closes while it's mounting", async () => {
    let finishMounting: (name: string) => void = jest.fn();

    mockFileSystem.mountEmscriptenFs.mockReturnValue(
      new Promise((resolve) => {
        finishMounting = resolve;
      })
    );

    const mounting = mount(FS);

    act(() => root.unmount());
    finishMounting("/game");
    await mounting;

    expect(mockFileSystem.unMapFs).toHaveBeenCalledWith("/game", true);
    expect(mockFileSystem.updateFolder).not.toHaveBeenCalledWith("/", "/game");
  });

  test("stays mounted until the app closes", async () => {
    mockFileSystem.mountEmscriptenFs.mockResolvedValue("/game");
    await mount(FS);

    expect(mockFileSystem.updateFolder).toHaveBeenCalledWith("/", "/game");
    expect(mockFileSystem.unMapFs).not.toHaveBeenCalled();

    act(() => root.unmount());

    expect(mockFileSystem.unMapFs).toHaveBeenCalledTimes(1);
  });
});
