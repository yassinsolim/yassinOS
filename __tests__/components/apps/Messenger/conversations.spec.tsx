/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { type Event } from "nostr-tools";
import { type Root, createRoot } from "react-dom/client";
import Contact from "components/apps/Messenger/Contact";
import {
  MessageProvider,
  useMessages,
} from "components/apps/Messenger/MessageContext";

const mockDecrypt = jest.fn();
const mockHistory = { outgoingEvents: [], setOutgoingEvents: jest.fn() };
const mockEvents: Record<string, Event[]> = {};

jest.mock("components/apps/Messenger/HistoryContext", () => ({
  useHistoryContext: () => mockHistory,
}));
jest.mock("components/apps/Messenger/Profile", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("components/apps/Messenger/functions", () => ({
  decryptMessage: (id: string): unknown => mockDecrypt(id),
  getKeyFromTags: ([[, key]]: string[][]) => key,
  getMessages: (_publicKey: string, recipient: string) => recipient,
  groupChatEvents: (events: unknown[]) =>
    events.length > 0 ? [["Today", events]] : [],
  shortTimeStamp: () => "1m",
}));
jest.mock("components/apps/Messenger/hooks", () => ({
  useNostrEvents: (recipient: string) => mockEvents[recipient],
  useNostrProfile: () => ({}),
}));
jest.mock("contexts/menu", () => ({
  useMenu: () => ({ contextMenu: () => ({}) }),
}));
jest.mock("hooks/useIsVisible", () => ({ useIsVisible: () => true }));
jest.mock("nostr-tools", () => ({}));

const container = document.createElement("div");
let root: Root;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const createEvent = (id: string, pubkey: string): Event =>
  ({ content: id, created_at: 1, id, pubkey, tags: [["p", "me"]] }) as Event;

const Chat: FC<{ recipient: string }> = ({ recipient }) => (
  <>
    {useMessages(recipient)
      .messages.flatMap(([, events]) => events)
      .map(({ content }) => content)
      .join(",")}
  </>
);

const render = (element: React.JSX.Element): Promise<void> =>
  act(async () => root.render(element));

describe("Messenger", () => {
  beforeEach(() => {
    root = createRoot(container);
  });

  afterEach(() => act(() => root.unmount()));

  test("shows the opened conversation when both have as many messages", async () => {
    mockEvents[""] = [];
    mockEvents.ann = [createEvent("from Ann", "ann")];
    mockEvents.bob = [createEvent("from Bob", "bob")];

    await render(
      <MessageProvider publicKey="me">
        <Chat recipient="ann" />
      </MessageProvider>
    );

    expect(container.textContent).toBe("from Ann");

    await render(
      <MessageProvider publicKey="me">
        <Chat recipient="bob" />
      </MessageProvider>
    );

    expect(container.textContent).toBe("from Bob");
  });

  test("shows the latest message of a contact, whatever decrypts last", async () => {
    const finish: Record<string, (message: string) => void> = {};

    mockDecrypt.mockImplementation(
      (id: string) =>
        new Promise((resolve) => {
          finish[id] = resolve;
        })
    );

    const createContact = (id: string): React.JSX.Element => (
      <Contact
        lastEvent={createEvent(id, "ann")}
        onClick={jest.fn()}
        pubkey="ann"
        publicKey="me"
        unreadEvent={false}
      />
    );

    await render(createContact("first"));
    await render(createContact("second"));
    await act(async () => finish.second("Second"));
    await act(async () => finish.first("First"));

    expect(container.textContent).toContain("Second");
    expect(container.textContent).not.toContain("First");
  });
});
