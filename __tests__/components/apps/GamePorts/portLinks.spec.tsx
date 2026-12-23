/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { createRoot } from "react-dom/client";
import GamePorts from "components/apps/GamePorts";
import { ports } from "components/apps/GamePorts/data";

jest.mock(
  "components/system/Apps/AppContainer",
  () =>
    ({ children }: React.PropsWithChildren) =>
      children
);
jest.mock("contexts/process", () => ({
  useProcesses: () => ({ open: jest.fn() }),
}));

test("each port's links name the port they open", () => {
  const container = document.createElement("div");
  const root = createRoot(container);

  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  act(() => root.render(<GamePorts id="GamePorts" />));

  const names = [...container.querySelectorAll(".links button")].map(
    (link) => link.getAttribute("aria-label") || link.textContent
  );

  expect(names).toStrictEqual(
    ports.flatMap(({ name }) => [`Releases for ${name}`, `Code for ${name}`])
  );

  act(() => root.unmount());
});
