import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import NextShell from "shell/next/NextShell";
import { type SessionReport } from "shell/protocol";
import {
  decodePreferences,
  emptyPreferences,
  encodePreferences,
} from "shell/session";

const LAB = "https://lab.example/";

const mockStore = {
  read: jest.fn<Promise<Uint8Array | undefined>, [key: string]>(),
  remove: jest.fn(),
  write: jest.fn<Promise<void>, [key: string, bytes: Uint8Array]>(),
};
let mockReport: SessionReport | undefined;

jest.mock("shell/storage", () => ({
  openShellStore: () => Promise.resolve(mockStore),
}));
jest.mock("shell/next/NextDesktop", () => ({
  __esModule: true,
  default: ({ onSessions }: { onSessions: () => void }) => (
    <button onClick={onSessions} type="button">
      Sessions
    </button>
  ),
}));
jest.mock("shell/next/useParentSession", () => ({
  useParentSession: () => ({
    bridge: undefined,
    pinnedOrigin: "",
    report: mockReport,
  }),
}));

describe("session picker", () => {
  let container: HTMLDivElement;
  let root: Root;

  const field = (name: string): HTMLInputElement =>
    [...container.querySelectorAll("label")]
      .find((item) => item.textContent === name)
      ?.querySelector("input") as HTMLInputElement;
  const type = (name: string, value: string): void =>
    act(() => {
      const input = field(name);

      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const press = (name: string): void =>
    act(() =>
      [...container.querySelectorAll("button")]
        .find((item) => item.textContent === name)
        ?.click()
    );
  const show = (): Promise<void> =>
    act(async () => {
      root.render(<NextShell />);
      await Promise.resolve();
    });

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    window.history.replaceState({}, "", "/next");
    mockReport = undefined;
    mockStore.read
      .mockReset()
      .mockResolvedValue(encodePreferences(emptyPreferences()));
    mockStore.write.mockReset().mockImplementation(() => Promise.resolve());
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.restoreAllMocks();
  });

  it("opens Lab without an opener or a referrer", async () => {
    const page = document.implementation.createHTMLDocument();
    const tab = { document: page, opener: window as unknown };
    const clicked: string[] = [];

    page.addEventListener("click", ({ target }) => {
      const { href, rel } = target as HTMLAnchorElement;

      clicked.push(`${href} ${rel} ${String(tab.opener)}`);
    });
    // browsers return null for noopener even when the tab opened
    jest
      .spyOn(window, "open")
      .mockImplementation((_url, _target, features = "") =>
        // eslint-disable-next-line unicorn/no-null
        features.includes("noopener") ? null : (tab as unknown as Window)
      );

    await show();
    type("HTTPS page", LAB);
    press("Save address");
    press("Open Lab");
    press("Confirm handoff");

    expect(container.textContent).toContain("Handed off");
    expect(clicked).toEqual([`${LAB} noreferrer null`]);
  });

  it("reports a blocked Lab tab", async () => {
    // eslint-disable-next-line unicorn/no-null
    jest.spyOn(window, "open").mockReturnValue(null);

    await show();
    type("HTTPS page", LAB);
    press("Save address");
    press("Open Lab");
    press("Confirm handoff");

    expect(container.textContent).toContain("Handoff failed");
  });

  it("keeps the other draft when one is saved", async () => {
    await show();
    type("Handoff id", "moonlight");
    type("HTTPS page", LAB);
    press("Save address");

    expect(field("Handoff id").value).toBe("moonlight");
  });

  it("merges a choice made while storage opens into the stored ones", async () => {
    let finishRead: (bytes: Uint8Array | undefined) => void = jest.fn();

    mockStore.read.mockReturnValue(
      new Promise((resolve) => {
        finishRead = resolve;
      })
    );
    await show();
    type("HTTPS page", LAB);
    press("Save address");
    await act(async () => {
      finishRead(
        encodePreferences({ ...emptyPreferences(), streamHandler: "moonlight" })
      );
      await Promise.resolve();
    });

    expect(field("HTTPS page").value).toBe(LAB);
    expect(field("Handoff id").value).toBe("moonlight");
    expect(decodePreferences(mockStore.write.mock.lastCall?.[1])).toMatchObject(
      { labEndpoint: LAB, streamHandler: "moonlight" }
    );
  });

  it("does not show a dismissed report again", async () => {
    mockReport = {
      detail: "The host went away.",
      provider: "stream",
      status: "error",
    } as SessionReport;
    await show();
    expect(container.textContent).toContain("The host went away.");

    press("Back");
    press("Open Local");
    press("Sessions");

    expect(container.textContent).toContain("Choose a session");
    expect(container.textContent).not.toContain("The host went away.");
  });
});
