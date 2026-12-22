import { renderSafeMarkdown } from "components/system/Taskbar/AI/markdown";

const render = (markdown: string): HTMLDivElement => {
  const element = document.createElement("div");

  element.innerHTML = renderSafeMarkdown(markdown);

  return element;
};

describe("chat markdown", () => {
  beforeAll(() => {
    globalThis.marked = jest.requireActual<typeof globalThis.marked>(
      "public/Program Files/Marked/marked.min.js"
    );
  });

  test.each([
    "<img src=x onerror=alert(1)>",
    "Hi <img src=x onerror=alert(1)> there",
    "<think onclick=alert(1)>x</think>",
    "<iframe srcdoc='<script>alert(1)</script>'></iframe>",
    "<code><svg onload=alert(1)></code>",
    "<b/onmouseover=alert(1)>x",
    "[x](javascript:alert(1))",
    "[x](JaVaScRiPt:alert(1))",
    "[x](data:text/html,<script>alert(1)</script>)",
    "![x](javascript:alert(1))",
    "[x](https://a.com '\" onclick=alert(1) x=\"')",
    "| a |\n| - |\n| <img src=x onerror=alert(1)> |",
  ])("renders %s without anything that can run", (markdown) => {
    const element = render(markdown);

    expect(
      element.querySelector("script, iframe, svg, img:not([src^=http])")
    ).toBeNull();
    [...element.querySelectorAll("*")].forEach(({ attributes }) =>
      [...attributes].forEach(({ name, value }) => {
        expect(name).not.toMatch(/^on/);
        expect(value).not.toMatch(/^\s*(?:javascript|data):/i);
      })
    );
  });

  test("shows unsafe HTML as the text the model wrote", () => {
    expect(render("Use <img src=x> here").textContent?.trim()).toBe(
      "Use <img src=x> here"
    );
  });

  test("keeps formatting, code, links and the reasoning of the model", () => {
    const element = render(
      "<think>\n\nhm\n\n</think>\n\n**bold** `a < b` [link](https://a.com/?b=1&c=2)\n\n```\n<div>\n```"
    );

    expect(element.querySelector("think")?.textContent?.trim()).toBe("hm");
    expect(element.querySelector("strong")?.textContent).toBe("bold");
    expect(element.querySelector("p code")?.textContent).toBe("a < b");
    expect(element.querySelector("a")?.getAttribute("href")).toBe(
      "https://a.com/?b=1&c=2"
    );
    expect(element.querySelector("pre")?.textContent?.trim()).toBe("<div>");
  });
});
