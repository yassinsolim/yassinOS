/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { NostrProvider } from "components/apps/Messenger/NostrContext";

const RELAY_URLS = ["wss://localhost"];
let mockOpen = false;
let mockFinishConnecting: () => void;

jest.mock("nostr-tools", () => ({
  relayInit: () => {
    const listeners: Record<string, () => void> = {};

    return {
      // Like the real relay, this only closes an open connection
      close: () => {
        mockOpen = false;
      },
      connect: () =>
        new Promise<void>((resolve) => {
          mockFinishConnecting = () => {
            mockOpen = true;
            listeners.connect();
            resolve();
          };
        }),
      on: (name: string, listener: () => void) => {
        listeners[name] = listener;
      },
    };
  },
}));

describe("closes relays with Messenger", () => {
  const root = { current: createRoot(document.createElement("div")) };

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    mockOpen = false;
    root.current = createRoot(document.createElement("div"));

    await act(async () =>
      root.current.render(<NostrProvider relayUrls={RELAY_URLS} />)
    );
  });

  test("which are connected", async () => {
    await act(async () => mockFinishConnecting());

    expect(mockOpen).toBe(true);

    await act(async () => root.current.unmount());

    expect(mockOpen).toBe(false);
  });

  test("which are still connecting", async () => {
    await act(async () => root.current.unmount());
    await act(async () => mockFinishConnecting());

    expect(mockOpen).toBe(false);
  });
});
