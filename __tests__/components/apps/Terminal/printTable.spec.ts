import { getUptime, printTable } from "components/apps/Terminal/functions";

const withPerformance = (uptimeMs: number, callback: () => void): void => {
  const realNow = Date.now();
  const duration = 5 * 60 * 1000;

  Object.defineProperty(window, "performance", {
    configurable: true,
    value: {
      getEntriesByType: () => [{ duration } as PerformanceEntry],
      // `getUptime` adds `duration` to `timeOrigin`, so boot happened
      // `uptimeMs` before now: timeOrigin + duration = realNow - uptimeMs
      timeOrigin: realNow - uptimeMs - duration,
    },
  });

  try {
    callback();
  } finally {
    Reflect.deleteProperty(window, "performance");
  }
};

describe("printTable", () => {
  test("truncates every column but the last one", () => {
    const lines: string[] = [];

    printTable(
      [
        ["Name", 6],
        ["Description", 10],
      ],
      [["verylongname", "a description which is also long"]],
      (message) => lines.push(message)
    );

    expect(lines[0]).toBe("Name   Description");
    expect(lines[1]).toBe("====== ==========");
    expect(lines[2]).toBe("verylo a description which is also long");
  });

  test("applies a modifier to the truncated text of the last column", () => {
    const lines: string[] = [];

    printTable(
      [["Name", 6, false, (value: string) => value.toUpperCase()]],
      [["verylongname"]],
      (message) => lines.push(message)
    );

    expect(lines[2]).toBe("VERYLONGNAME");
  });

  test("applies a modifier after truncating every other column", () => {
    const lines: string[] = [];

    printTable(
      [
        ["Name", 6, false, (value: string) => value.toUpperCase()],
        ["Extension", 10],
      ],
      [["verylongname", "trailing"]],
      (message) => lines.push(message)
    );

    expect(lines[2]).toBe("VERYLO trailing  ");
  });

  test("right aligns a column which sets alignRight", () => {
    const lines: string[] = [];

    printTable([["Size", 5, true]], [["12"]], (message) => lines.push(message));

    expect(lines[2]).toBe("   12");
  });

  test("divides the header with a padding character row", () => {
    const lines: string[] = [];

    printTable([["Name", 4]], [["ab"]], (message) => lines.push(message));

    expect(lines[0]).toBe("Name");
    expect(lines[1]).toBe("====");
    expect(lines[2]).toBe("ab  ");
  });

  test("prints nothing when data is empty", () => {
    const lines: string[] = [];

    printTable([["Name", 4]], [], (message) => lines.push(message));

    expect(lines).toStrictEqual(["Name", "===="]);
  });
});

describe("getUptime", () => {
  afterEach(() => Reflect.deleteProperty(window, "performance"));

  test("formats an uptime of multiple days", () =>
    withPerformance(
      5 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000 + 10 * 60 * 1000,
      () => expect(getUptime()).toBe("5 days, 3 hours, 10 minutes, 0 seconds")
    ));

  test("uses short units when requested", () =>
    withPerformance(90 * 60 * 1000, () =>
      expect(getUptime(true)).toBe("1 hour, 30 mins, 0 secs")
    ));

  test("formats an uptime shorter than a second", () =>
    withPerformance(400, () => expect(getUptime()).toBe("0 seconds")));

  test("returns Unknown when performance is unavailable", () => {
    Object.defineProperty(window, "performance", {
      configurable: true,
      value: undefined,
    });

    try {
      expect(getUptime()).toBe("Unknown");
    } finally {
      Reflect.deleteProperty(window, "performance");
    }
  });
});
