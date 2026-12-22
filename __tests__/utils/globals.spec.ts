/**
 * jsdom's window doesn't throw like a browser's when a delete fails
 *
 * @jest-environment node
 */
import { cleanUpGlobals } from "utils/globals";

describe("global clean up", () => {
  afterEach(() => Reflect.deleteProperty(globalThis, "window"));

  test("continues past a global that can't be deleted", () => {
    const globals: Record<string, unknown> = { nextGlobal: "next" };

    // Same as a script using `var` at the top level, e.g. js-dos's WDOSBOX
    Object.defineProperty(globals, "stuckGlobal", {
      configurable: false,
      value: "stuck",
      writable: true,
    });
    Object.assign(globalThis, { window: globals });

    cleanUpGlobals(["stuckGlobal", "nextGlobal"]);

    expect(globals.stuckGlobal).toBeUndefined();
    expect(globals.nextGlobal).toBeUndefined();
  });
});
