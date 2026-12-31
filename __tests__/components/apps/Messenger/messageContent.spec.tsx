import { renderToStaticMarkup } from "react-dom/server";
import SanitizedContent from "components/apps/Messenger/SanitizedContent";
import {
  convertImageLinksToHtml,
  dataToProfile,
  decryptMessage,
} from "components/apps/Messenger/functions";
import { type ProfileData } from "components/apps/Messenger/types";

jest.mock("nostr-tools", () => ({}));

const mockDecrypt = jest.fn();

describe("message decryption", () => {
  beforeEach(() => {
    mockDecrypt.mockReset();
    Object.assign(window, { nostr: { nip04: { decrypt: mockDecrypt } } });
  });

  test("never returns the encrypted text while it's pending", async () => {
    mockDecrypt.mockResolvedValue("hello");

    expect(
      await Promise.all([
        decryptMessage("pending", "encrypted", "key"),
        decryptMessage("pending", "encrypted", "key"),
      ])
    ).toStrictEqual(["hello", "hello"]);
    expect(mockDecrypt).toHaveBeenCalledTimes(1);
  });

  test("tries again after a failure", async () => {
    mockDecrypt.mockRejectedValueOnce(new Error("Locked"));
    mockDecrypt.mockResolvedValue("hello");

    expect(await decryptMessage("retry", "encrypted", "key")).toBe("");
    expect(await decryptMessage("retry", "encrypted", "key")).toBe("hello");
  });
});

const getImageSource = (content: string): string | undefined =>
  /src="([^"]*)"/.exec(convertImageLinksToHtml(content))?.[1];

describe("message content", () => {
  test("shows decrypted markup as text", () => {
    const html = renderToStaticMarkup(
      <SanitizedContent content={"if a<b\n1 < 2 & <i>x</i>"} decrypted />
    );
    const element = document.createElement("div");

    element.innerHTML = html;

    expect(element.textContent).toBe("if a<b1 < 2 & <i>x</i>");
    expect(element.querySelectorAll("br")).toHaveLength(1);
  });

  test("shows links to image files as images", () => {
    expect(getImageSource("https://a.com/b.png")).toBe("https://a.com/b.png");
    expect(getImageSource("https://a.com/b.jpg?w=1&amp;h=2")).toBe(
      "https://a.com/b.jpg?w=1&amp;h=2"
    );
    expect(getImageSource("https://www.pngwing.com/cats")).toBeUndefined();
    expect(getImageSource("https://img.gif.com/")).toBeUndefined();
  });
});

describe("profile", () => {
  test("ignores fields which aren't text", () => {
    const profile = dataToProfile("key", {
      about: { text: "hi" },
      display_name: ["name"],
      name: "Ada",
      picture: 1,
    } as unknown as ProfileData);

    expect(profile.about).toBeUndefined();
    expect(profile.picture).toBeUndefined();
    expect(profile.userName).toBe("Ada");
  });
});
