import { readFileSync } from "fs";
import path from "path";
import { runInNewContext } from "vm";
import { getConfig } from "components/apps/BoxedWine/config";

jest.mock("contexts/process/directory", () => ({
  __esModule: true,
  default: { BoxedWine: { defaultSize: { height: 480, width: 640 } } },
}));

const shellScript = readFileSync(
  path.join(process.cwd(), "public/Program Files/BoxedWine/boxedwine-shell.js"),
  "utf8"
);
// The emulator's own parser, which is the last function in its script
const getParameterSource = shellScript.slice(
  shellScript.indexOf("function getParameter(")
);

const readParameter = (urlParams: string, key: string): string =>
  runInNewContext(`${getParameterSource};getParameter(key);`, {
    Config: { urlParams },
    key,
  }) as string;

describe("BoxedWine config", () => {
  test.each(["Tom & Jerry.exe", "a=b.exe", "C# 100%.exe", "Setup.exe"])(
    "runs %s by its full name",
    (name) => {
      expect(readParameter(getConfig({ p: name }), "p")).toBe(name);
    }
  );

  test("doesn't take settings from a file name", () => {
    const config = getConfig({ p: "game.exe&work=d:/&sound=false" });

    expect(readParameter(config, "work")).toBe("");
    expect(readParameter(config, "sound")).toBe("");
  });

  test("keeps the file's contents and the default settings", () => {
    const payload = Buffer.from([251, 255, 254, 1]).toString("base64");
    const config = getConfig({ "app-payload": payload });

    expect(readParameter(config, "app-payload")).toBe(payload);
    expect(readParameter(config, "root")).toBe("/fullWine1.7.55-v8");
    expect(readParameter(config, "resolution")).toBe("640x480");
  });
});
