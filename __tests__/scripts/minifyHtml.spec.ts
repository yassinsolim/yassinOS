/** @jest-environment node */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { minifyHtmlFiles } from "scripts/minifyHtml";

const POLYFILLS =
  '<script defer="" nomodule="" src="/_next/static/chunks/polyfills-42372ed1.js"></script>';
const MAIN = '<script defer="" src="/_next/static/chunks/main.js"></script>';
const STYLE =
  "<style data-styled=\"\">.a{-ms-flex-align:center;align-items:center;content:'$&'}</style>";

const createPage = (page: string, head = ""): string =>
  `<!DOCTYPE html><html lang="en"><head>${head}<noscript data-n-css=""></noscript>${POLYFILLS}${MAIN}</head><body><div id="__next">${page}</div><script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{}},"page":"${page}","query":{},"buildId":"abc","nextExport":true}</script></body></html>`;

describe("minifyHtmlFiles", () => {
  let outPath: string;

  const read = (file: string): string =>
    readFileSync(join(outPath, file)).toString();
  const readNextData = (file: string): { page?: string } =>
    JSON.parse(
      /<script id=__NEXT_DATA__[^>]*>(.*?)<\/script>/.exec(read(file))?.[1] ??
        "{}"
    ) as { page?: string };

  beforeEach(() => {
    outPath = mkdtempSync(join(tmpdir(), "minify-html-"));
  });

  afterEach(() => {
    rmSync(outPath, { force: true, recursive: true });
  });

  it("keeps the route each page boots, with or without inline styles", async () => {
    writeFileSync(join(outPath, "404.html"), createPage("/404", STYLE));
    writeFileSync(join(outPath, "index.html"), createPage("/", STYLE));
    writeFileSync(join(outPath, "next.html"), createPage("/next"));

    await minifyHtmlFiles(outPath);

    expect(readNextData("404.html").page).toBe("/404");
    expect(readNextData("index.html").page).toBe("/");
    expect(readNextData("next.html").page).toBe("/next");
    expect(read("next.html")).not.toContain("polyfills-");
    expect(read("index.html")).not.toContain("-ms-");
    // `$&` in the CSS is text, not a replacement pattern
    expect(read("index.html")).toContain("$&");
  });

  it("fails without writing when a replacement matches no page", async () => {
    const html = createPage("/", STYLE).replace(POLYFILLS, "");

    writeFileSync(join(outPath, "index.html"), html);

    await expect(minifyHtmlFiles(outPath)).rejects.toThrow(
      "Code replacement failed!"
    );
    expect(read("index.html")).toBe(html);
  });
});
