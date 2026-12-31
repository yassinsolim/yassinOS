/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import ResultEntry from "components/system/Taskbar/Search/ResultEntry";
import themes from "styles/themes";

jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => ({ stat: jest.fn() }),
}));
jest.mock("contexts/session", () => ({
  useSession: () => ({ updateRecentFiles: jest.fn() }),
}));
jest.mock("components/system/Taskbar/Search/useResultsContextMenu", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("hooks/useIsVisible", () => ({ useIsVisible: () => false }));

const render = async (name: string, searchTerm: string): Promise<Element> => {
  const container = document.createElement("div");

  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await act(async () =>
    createRoot(container).render(
      <ThemeProvider theme={themes.defaultTheme}>
        <ResultEntry
          openApp={jest.fn()}
          searchTerm={searchTerm}
          setActiveItem={jest.fn()}
          url={`/Desktop/${name}`}
        />
      </ThemeProvider>
    )
  );

  return container.querySelector("h1") as Element;
};

describe("search result", () => {
  test("shows a file name as text", async () => {
    const name = "<img src=x onerror=alert(1)>.txt";
    const title = await render(name, "alert");

    expect(title.querySelector("img")).toBeNull();
    expect(title.textContent).toBe(name);
    expect(title.querySelector("span")?.textContent).toBe("alert");
  });

  test("highlights a term with regular expression characters", async () => {
    const title = await render("notes (1).txt", "(1)");

    expect(title.querySelector("span")?.textContent).toBe("(1)");
  });
});
