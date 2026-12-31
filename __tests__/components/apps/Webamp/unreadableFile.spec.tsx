/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import Webamp from "components/apps/Webamp";
import themes from "styles/themes";

const mockInitWebamp = jest.fn();

jest.mock("components/apps/Webamp/functions", () => ({
  tracksFromPlaylist: () => Promise.reject(new Error("Invalid playlist")),
}));
jest.mock("components/apps/Webamp/useWebamp", () => ({
  __esModule: true,
  default: () => ({ initWebamp: mockInitWebamp }),
}));
jest.mock("components/system/Window/useFocusable", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("components/system/Window/useWindowTransitions", () => ({
  __esModule: true,
  default: () => ({}),
}));
jest.mock("contexts/fileSystem", () => {
  const fileSystem = { readFile: () => Promise.resolve(Buffer.from("")) };

  return { useFileSystem: () => fileSystem };
});
jest.mock("contexts/process", () => {
  const processes = { Webamp: { libs: [], url: "/empty.asx" } };
  const url = (_id: string, newUrl: string): void => {
    processes.Webamp.url = newUrl;
  };

  return { useProcesses: () => ({ processes, url }) };
});

test("Webamp opens with a playlist which can't be read", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(window, { Webamp: jest.fn() });

  await act(async () =>
    createRoot(document.createElement("div")).render(
      <ThemeProvider theme={themes.defaultTheme}>
        <Webamp id="Webamp" />
      </ThemeProvider>
    )
  );

  expect(mockInitWebamp).toHaveBeenCalledWith(expect.any(HTMLElement), {});
});
