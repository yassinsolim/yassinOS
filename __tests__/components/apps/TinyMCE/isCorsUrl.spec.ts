import { isCorsUrl } from "components/apps/TinyMCE/functions";

test.each([
  ["https://archive.org/details/x", true],
  ["https://en.wikipedia.org/wiki/X", true],
  ["https://en.m.wikipedia.org/wiki/X", true],
  ["https://a.wikipedia.org.example.com/", false],
  ["https://notarchive.org/", false],
])("CORS support of %s is %p", (url, result) =>
  expect(isCorsUrl(url)).toBe(result)
);
