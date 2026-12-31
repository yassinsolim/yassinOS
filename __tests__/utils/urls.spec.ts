import { bufferToUrl, getUrlOrSearch } from "utils/functions";

describe("gets url or search", () => {
  test("keeps special characters in a search", async () => {
    const { searchParams } = await getUrlOrSearch("c# & c++ 100%");

    expect(searchParams.get("q")).toBe("c# & c++ 100%");
  });

  // eslint-disable-next-line no-script-url, sonarjs/code-eval
  test.each(["javascript:alert(1)", " JavaScript:alert(1)"])(
    "searches for %p instead of running it",
    async (input) => {
      const { protocol, searchParams } = await getUrlOrSearch(input);

      expect(protocol).toBe("https:");
      expect(searchParams.get("q")).toBe(input);
    }
  );

  test("keeps addresses", async () =>
    expect((await getUrlOrSearch("https://example.com/a?b#c")).href).toBe(
      "https://example.com/a?b#c"
    ));
});

test("creates a url for an SVG which is not Latin-1", () => {
  const svg = "<svg><text>日本 ✓</text></svg>";
  const [, base64] = bufferToUrl(Buffer.from(svg), "image/svg+xml").split(",");

  expect(Buffer.from(base64, "base64").toString()).toBe(svg);
});
