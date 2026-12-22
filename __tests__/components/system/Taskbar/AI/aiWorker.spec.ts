import "components/system/Taskbar/AI/ai.worker";

jest.mock("components/system/Desktop/Wallpapers/StableDiffusion", () => ({}));
jest.mock("hooks/useWindowAI", () => ({}));

const createSession = jest.fn();
const postMessage = jest.fn();
const replies = (): unknown[] =>
  postMessage.mock.calls.map(([message]: unknown[]) => message);
const send = async (data: unknown): Promise<void> => {
  globalThis.dispatchEvent(new MessageEvent("message", { data }));
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
};
const ask = (id: number): Promise<void> =>
  send({ hasWindowAI: true, id, style: "balanced", text: "Hi" });
const waitForAbort = (signal: AbortSignal): Promise<never> =>
  new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new Error("Aborted")));
  });

describe("AI worker", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation();
    createSession.mockReset();
    postMessage.mockReset();
    Object.assign(globalThis, {
      ai: { languageModel: { create: createSession } },
      importScripts: jest.fn(),
      marked: jest.requireActual<typeof globalThis.marked>(
        "public/Program Files/Marked/marked.min.js"
      ),
      postMessage,
    });
  });

  test("reports a failed session and makes a new one for the next prompt", async () => {
    createSession.mockRejectedValueOnce(new Error("No model"));
    createSession.mockResolvedValue({
      destroy: jest.fn(),
      prompt: () => Promise.resolve("Hello"),
    });

    await ask(1);

    expect(replies()).toStrictEqual([{ formattedResponse: "", response: "" }]);

    await ask(1);

    expect(replies()[1]).toMatchObject({ response: "Hello" });
  });

  test("doesn't pass on HTML which a page or prompt made the model write", async () => {
    createSession.mockResolvedValue({
      destroy: jest.fn(),
      prompt: () => Promise.resolve("**Hi** <img src=x onerror=alert(1)>"),
    });

    await ask(3);

    const [{ formattedResponse }] = replies() as {
      formattedResponse: string;
    }[];
    const reply = document.createElement("div");

    reply.innerHTML = formattedResponse;

    expect(reply.querySelector("strong")?.textContent).toBe("Hi");
    expect(reply.querySelector("img")).toBeNull();
  });

  test("answers again after a reply was canceled", async () => {
    const prompt = jest.fn(
      (_text: string, { signal }: { signal: AbortSignal }) =>
        signal.aborted
          ? Promise.reject(new Error("Aborted"))
          : Promise.resolve("Hello")
    );

    prompt.mockImplementationOnce((_text, { signal }) => waitForAbort(signal));
    createSession.mockResolvedValue({ destroy: jest.fn(), prompt });

    await ask(2);
    await send("cancel");

    expect(replies()).toStrictEqual(["canceled"]);

    await ask(2);

    expect(replies()[1]).toMatchObject({ response: "Hello" });
  });
});
