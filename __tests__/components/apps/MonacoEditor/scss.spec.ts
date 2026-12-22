import {
  isPrettyLanguage,
  prettyPrint,
} from "components/apps/MonacoEditor/language";

// The names prettier's parser gets are what matters, prettier itself is ESM
jest.mock("prettier/plugins/postcss", () => ({}));
jest.mock("prettier/standalone", () => ({
  format: (code: string, { parser }: { parser: string }) =>
    `${parser}: ${code}`,
}));

describe("Monaco Editor formatting", () => {
  // Monaco's language of .scss files
  test("formats SCSS", async () => {
    expect(isPrettyLanguage("scss")).toBe(true);
    expect(await prettyPrint("scss", "a{b{c:d}}")).toBe("scss: a{b{c:d}}");
  });
});
