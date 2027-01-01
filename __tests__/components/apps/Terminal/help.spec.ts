import {
  aliases,
  help,
  unknownCommand,
} from "components/apps/Terminal/functions";

const description = "Changes the current directory.";
const helpLine = (command: string): string =>
  `${command.padEnd(14)} ${description}`;

describe("help command", () => {
  test("aligns command descriptions with each command's name", () => {
    const lines: string[] = [];
    const longCommand = "averyveryverylongcommandname";

    help((message) => lines.push(message), {
      cd: description,
      [longCommand]: "A command with a very long name.",
    });

    expect(lines[0]).toBe(helpLine("cd"));
    expect(lines[1]).toBe(`${longCommand} A command with a very long name.`);
  });

  test("aligns each alias to the description of its base command", () => {
    const lines: string[] = [];

    help(
      (message) => lines.push(message),
      { cd: description },
      { cd: ["chdir", "cd2"] }
    );

    expect(lines[0]).toBe(helpLine("cd"));
    expect(lines[1]).toBe("\r\nAliases:\r\n");
    expect(lines[2]).toBe(helpLine("chdir"));
    expect(lines[3]).toBe(helpLine("cd2"));
  });

  test("only prints aliases of commands which have a description", () => {
    const lines: string[] = [];

    help((message) => lines.push(message), { cd: description }, aliases);

    // `cls` is an alias of `clear`, which isn't in the passed command list
    expect(lines).not.toContain(expect.stringContaining("undefined"));
    expect(lines).toContain(helpLine("chdir"));
  });

  test("prints nothing when there are no commands", () => {
    const lines: string[] = [];

    help((message) => lines.push(message), {});

    expect(lines).toStrictEqual([]);
  });
});

describe("unknown command", () => {
  test("names the unrecognized command", () => {
    expect(unknownCommand("definitelynotacommand")).toBe(
      "'definitelynotacommand' is not recognized as an internal or external command, operable program or batch file."
    );
  });
});
