import {
  parseCommand,
  splitPipes,
  wildcardToRegExp,
} from "components/apps/Terminal/functions";

describe("parses command", () => {
  const commandCases: [string, string[]][] = [
    ["", []],
    ["cd foo", ["cd", "foo"]],
    ["cd  foo", ["cd", "foo"]],
    [" cd foo ", ["cd", "foo"]],
    ['copy "a b" c', ["copy", "a b", "c"]],
    ['copy a "b c"', ["copy", "a", "b c"]],
    ['cd /foo/"a b"/c', ["cd", "/foo/a b/c"]],
    ['echo ""', ["echo", ""]],
  ];

  test.each(commandCases)("given %p returns %p", (command, result) =>
    expect(parseCommand(command)).toEqual(result)
  );

  test("keeps piped input as one argument", () =>
    expect(parseCommand('find "a b"  c', "find")).toEqual([
      "find",
      '"a b"  c',
    ]));
});

describe("splits pipes", () => {
  const pipeCases: [string, string[]][] = [
    ["echo hi", ["echo hi"]],
    ["echo hi | cowsay", ["echo hi ", " cowsay"]],
    ['echo "a|b" | cowsay', ['echo "a|b" ', " cowsay"]],
    ['echo "a|b', ['echo "a|b']],
  ];

  test.each(pipeCases)("given %p returns %p", (command, result) =>
    expect(splitPipes(command)).toEqual(result)
  );
});

describe("matches wildcards", () => {
  const wildcardCases: [string, string, boolean][] = [
    ["*.txt", "a.txt", true],
    ["*.txt", "atxt", false],
    ["*foo*", "a foo b", true],
    ["foo*", "a foo", false],
    ["a*c", "abc", true],
    ["(1)*", "(1).txt", true],
  ];

  test.each(wildcardCases)("%p with %p is %p", (pattern, name, result) =>
    expect(wildcardToRegExp(pattern).test(name)).toBe(result)
  );
});
