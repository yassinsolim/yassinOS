/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import IRC from "components/apps/IRC";

const mockTitle = jest.fn();
const mockProcesses = {
  linkElement: jest.fn(),
  processes: { IRC: { libs: ["about:blank"] } },
  title: mockTitle,
};

jest.mock("components/system/Apps/StyledLoading", () => () => "");
jest.mock("contexts/process", () => ({ useProcesses: () => mockProcesses }));
jest.mock("contexts/process/directory", () => ({ IRC: { title: "IRC" } }));

type Handler = (
  event: Record<string, string>,
  network: { name: string; nick: string }
) => void;

const NETWORK = { name: "Libera.Chat", nick: "Guest1" };

describe("IRC channel title", () => {
  const handlers = new Map<string, Handler>();
  let container: HTMLDivElement;
  let root: Root;

  const emit = (event: string, data: Record<string, string>): void =>
    act(() => handlers.get(event)?.({ channel: "#os", ...data }, NETWORK));

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    handlers.clear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(<IRC id="IRC" />));

    const iframe = container.querySelector("iframe") as HTMLIFrameElement;

    Object.defineProperty(iframe, "contentWindow", {
      value: {
        kiwi: {
          on: (event: string, handler: Handler) => handlers.set(event, handler),
        },
      },
    });
    await act(
      () =>
        new Promise((resolve) => {
          iframe.addEventListener("load", resolve, { once: true });
        })
    );
    emit("irc.join", { nick: "Guest1" });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("ignores other people joining and leaving", () => {
    emit("irc.join", { channel: "#other", nick: "someone" });
    emit("irc.part", { nick: "someone" });
    emit("irc.kick", { kicked: "someone", nick: "Guest1" });

    expect(mockTitle).toHaveBeenLastCalledWith("IRC", "IRC - #os/Libera.Chat");
  });

  it.each([
    ["leaves", "irc.part", { nick: "Guest1" }],
    ["is kicked", "irc.kick", { kicked: "Guest1", nick: "operator" }],
  ])("drops the channel when this user %s", (_, event, data) => {
    emit(event, data);

    expect(mockTitle).toHaveBeenLastCalledWith("IRC", "IRC");
  });
});
