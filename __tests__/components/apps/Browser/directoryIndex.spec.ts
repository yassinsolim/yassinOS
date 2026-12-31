import {
  createDirectoryIndex,
  decodePath,
  encodePath,
} from "components/apps/Browser/directoryIndex";

const parseIndex = (html: string): Document =>
  new DOMParser().parseFromString(html, "text/html");

describe("directory index", () => {
  test("shows markup in names as text", () => {
    const name = "<img src=x onerror=alert(1)>.txt";
    const index = parseIndex(
      createDirectoryIndex(`/${name}`, "https://localhost", {}, [
        { description: "<script>alert(1)</script>", href: `/${name}` },
      ])
    );

    expect(index.querySelector("[onerror], script")).toBeNull();
    expect(index.querySelector("h1")?.textContent).toBe(`Index of /${name}`);
    expect(index.body.textContent).toContain("<script>alert(1)</script>");
  });

  test.each(["/a#b.txt", "/a?b.txt", "/100%.txt", '/a"b/c d.txt'])(
    "links to %p",
    (href) => {
      const index = parseIndex(
        createDirectoryIndex("/", "https://localhost", {}, [{ href }])
      );
      const link = index.querySelector<HTMLAnchorElement>("a[type=file]");
      const { hash, pathname, search } = new URL(link?.href || "");

      expect(decodePath(pathname)).toBe(href);
      expect(hash + search).toBe("");
    }
  );

  test("keeps a path which is not encoded correctly", () => {
    expect(decodePath("/100%")).toBe("/100%");
    expect(decodePath(encodePath("/100%"))).toBe("/100%");
  });
});
