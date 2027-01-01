import {
  acceptBridgeOffer,
  acceptEmbedHello,
  acceptHandoffCommand,
  acceptRoomHello,
  acceptSessionReport,
  isAllowedParentOrigin,
  ROOM_HELLO,
  ROOM_MESSAGE,
  ROOM_PROTOCOL,
  parseRoomParent,
} from "shell/protocol";

const URL_AT_LIMIT = `https://yassin.app/${"a".repeat(2029)}`;

describe("room protocol boundary", () => {
  test("ROOM_MESSAGE names the room's postMessage types", () => {
    expect(Object.values(ROOM_MESSAGE)).toEqual(
      expect.arrayContaining([
        "yassinos:bridge",
        "yassinos:hello",
        "yassinos:open",
        "yassinos:pause",
      ])
    );
    expect(ROOM_HELLO).toBe("yassinos:hello");
  });

  test("the parent origin is the site in production and localhost in development", () => {
    // the development origin is plain http, what the rule complains about
    /* eslint-disable sonarjs/no-clear-text-protocols -- that is the point of the case */
    expect(isAllowedParentOrigin("https://yassin.app", false)).toBe(true);
    expect(isAllowedParentOrigin("https://www.yassin.app", false)).toBe(true);
    expect(isAllowedParentOrigin("https://evil.example", false)).toBe(false);
    expect(isAllowedParentOrigin("http://localhost:3000", true)).toBe(true);
    expect(isAllowedParentOrigin("http://127.0.0.1:3000", true)).toBe(true);
    expect(isAllowedParentOrigin("http://192.168.1.7:3000", true)).toBe(true);
    expect(isAllowedParentOrigin("http://192.168.1.7:3000", false)).toBe(false);
    expect(isAllowedParentOrigin("http://10.0.0.1:3000", true)).toBe(false);
    /* eslint-enable sonarjs/no-clear-text-protocols */
    expect(
      isAllowedParentOrigin("https://yassin.app.evil.example", false)
    ).toBe(false);
  });

  describe("acceptEmbedHello", () => {
    test("keeps the fields it accepts and drops the rest", () => {
      expect(
        acceptEmbedHello({
          display: "main",
          protocol: 1,
          size: [1600, 900],
          tier: "low",
          type: ROOM_HELLO,
        })
      ).toEqual({
        display: "main",
        protocol: 1,
        size: [1600, 900],
        tier: "low",
        type: ROOM_HELLO,
      });
      expect(acceptEmbedHello({ protocol: 1, type: ROOM_HELLO })).toEqual({
        protocol: 1,
        type: ROOM_HELLO,
      });
    });

    test("a wrong type, protocol, display, size or tier is refused", () => {
      expect(acceptEmbedHello({ protocol: 1, type: "other" })).toBeUndefined();
      expect(
        acceptEmbedHello({ protocol: 0, type: ROOM_HELLO })
      ).toBeUndefined();
      expect(
        acceptEmbedHello({ protocol: 1.5, type: ROOM_HELLO })
      ).toBeUndefined();
      expect(
        acceptEmbedHello({ display: "other", protocol: 1, type: ROOM_HELLO })
      ).toBeUndefined();
      expect(
        acceptEmbedHello({ protocol: 1, size: [0, 100], type: ROOM_HELLO })
      ).toBeUndefined();
      expect(
        acceptEmbedHello({ protocol: 1, size: [100, "wide"], type: ROOM_HELLO })
      ).toBeUndefined();
      expect(
        acceptEmbedHello({ protocol: 1, tier: "mid", type: ROOM_HELLO })
      ).toBeUndefined();
      // the room message holds no secrets, so null is the protocol's own nothing
      // eslint-disable-next-line unicorn/no-null -- null is what the protocol answers
      expect(acceptEmbedHello(null)).toBeUndefined();
      expect(acceptEmbedHello("yassinos:hello")).toBeUndefined();
    });

    test("acceptRoomHello takes only protocol 1 and answers with it", () => {
      expect(
        acceptRoomHello({ protocol: ROOM_PROTOCOL, type: ROOM_HELLO })
      ).toEqual({
        protocol: ROOM_PROTOCOL,
        type: ROOM_HELLO,
      });
      expect(
        acceptRoomHello({ protocol: 2, type: ROOM_HELLO })
      ).toBeUndefined();
    });
  });

  test("parseRoomParent reads pause, resume, hello, pointer and open", () => {
    expect(parseRoomParent({ type: ROOM_MESSAGE.PAUSE })).toEqual({
      type: ROOM_MESSAGE.PAUSE,
    });
    expect(parseRoomParent({ type: ROOM_MESSAGE.RESUME })).toEqual({
      type: ROOM_MESSAGE.RESUME,
    });
    expect(
      parseRoomParent({ protocol: 1, tier: "high", type: ROOM_HELLO })
    ).toEqual({
      protocol: ROOM_PROTOCOL,
      tier: "high",
      type: ROOM_HELLO,
    });
    expect(
      parseRoomParent({
        kind: "move",
        type: ROOM_MESSAGE.POINTER,
        x: 10,
        y: 20,
      })
    ).toEqual({ kind: "move", type: ROOM_MESSAGE.POINTER, x: 10, y: 20 });
    expect(
      parseRoomParent({ app: "Browser", type: ROOM_MESSAGE.OPEN })
    ).toEqual({
      app: "Browser",
      type: ROOM_MESSAGE.OPEN,
    });
    expect(parseRoomParent({ type: "other" })).toBeUndefined();
    expect(parseRoomParent()).toBeUndefined();
  });

  test("an open's app is short and its url shorter", () => {
    expect(
      parseRoomParent({ app: "a".repeat(64), type: ROOM_MESSAGE.OPEN })
    ).toEqual({ app: "a".repeat(64), type: ROOM_MESSAGE.OPEN });
    expect(
      parseRoomParent({ app: "a".repeat(65), type: ROOM_MESSAGE.OPEN })
    ).toBeUndefined();
    expect(
      parseRoomParent({ app: "", type: ROOM_MESSAGE.OPEN })
    ).toBeUndefined();
    expect(parseRoomParent({ type: ROOM_MESSAGE.OPEN })).toBeUndefined();
    const url = URL_AT_LIMIT;
    expect(
      parseRoomParent({ app: "Browser", type: ROOM_MESSAGE.OPEN, url })
    ).toEqual({
      app: "Browser",
      type: ROOM_MESSAGE.OPEN,
      url,
    });
    expect(
      parseRoomParent({
        app: "Browser",
        type: ROOM_MESSAGE.OPEN,
        url: `${url}a`,
      })
    ).toBeUndefined();
    expect(
      parseRoomParent({ app: "Browser", type: ROOM_MESSAGE.OPEN, url: 42 })
    ).toBeUndefined();
  });

  test("a pointer's scroll carries its deltas and every coordinate is bounded", () => {
    expect(
      parseRoomParent({
        dx: 3,
        dy: -4,
        kind: "scroll",
        type: ROOM_MESSAGE.POINTER,
        x: 1,
        y: 2,
      })
    ).toEqual({
      dx: 3,
      dy: -4,
      kind: "scroll",
      type: ROOM_MESSAGE.POINTER,
      x: 1,
      y: 2,
    });
    expect(
      parseRoomParent({
        kind: "scroll",
        type: ROOM_MESSAGE.POINTER,
        x: 1,
        y: 2,
      })
    ).toBeUndefined();
    expect(
      parseRoomParent({ kind: "nope", type: ROOM_MESSAGE.POINTER, x: 1, y: 2 })
    ).toBeUndefined();
    expect(
      parseRoomParent({
        kind: "move",
        type: ROOM_MESSAGE.POINTER,
        x: 16385,
        y: 2,
      })
    ).toBeUndefined();
    expect(
      parseRoomParent({
        kind: "move",
        type: ROOM_MESSAGE.POINTER,
        x: 1e6,
        y: 2,
      })
    ).toBeUndefined();
  });

  describe("acceptBridgeOffer", () => {
    test("accepts the lab and stream providers once each", () => {
      expect(
        acceptBridgeOffer({
          protocol: 1,
          providers: ["lab", "stream"],
          type: ROOM_MESSAGE.BRIDGE,
        })
      ).toEqual({ providers: ["lab", "stream"] });
      expect(
        acceptBridgeOffer({
          protocol: 1,
          providers: ["stream", "stream"],
          type: ROOM_MESSAGE.BRIDGE,
        })
      ).toBeUndefined();
      expect(
        acceptBridgeOffer({
          protocol: 1,
          providers: ["mine"],
          type: ROOM_MESSAGE.BRIDGE,
        })
      ).toBeUndefined();
      expect(
        acceptBridgeOffer({
          protocol: 1,
          providers: [],
          type: ROOM_MESSAGE.BRIDGE,
        })
      ).toBeUndefined();
      expect(
        acceptBridgeOffer({ protocol: 1, type: ROOM_MESSAGE.BRIDGE })
      ).toBeUndefined();
    });

    test("a message with a secret-looking key is refused", () => {
      for (const key of [
        "credential",
        "passwd",
        "password",
        "pin",
        "secret",
        "token",
        "Password",
        "TOKEN",
      ]) {
        expect(
          acceptBridgeOffer({
            [key]: "x",
            protocol: 1,
            providers: ["lab"],
            type: ROOM_MESSAGE.BRIDGE,
          })
        ).toBeUndefined();
      }
      expect(
        acceptBridgeOffer({
          passwordField: "x",
          protocol: 1,
          providers: ["lab"],
          type: ROOM_MESSAGE.BRIDGE,
        })
      ).toEqual({ providers: ["lab"] });
    });
  });

  describe("acceptSessionReport", () => {
    test("reads a report's provider, status and bounded detail", () => {
      expect(
        acceptSessionReport({
          detail: "the lab timed out",
          protocol: 1,
          provider: "lab",
          status: "error",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toEqual({
        detail: "the lab timed out",
        provider: "lab",
        status: "error",
      });
      expect(
        acceptSessionReport({
          detail: "came back",
          protocol: 1,
          provider: "stream",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toEqual({ detail: "came back", provider: "stream", status: "resumed" });
      expect(
        acceptSessionReport({
          protocol: 1,
          provider: "lab",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toEqual({ detail: "", provider: "lab", status: "resumed" });
    });

    test("a wrong provider, status or detail is refused", () => {
      expect(
        acceptSessionReport({
          protocol: 1,
          provider: "both",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
      expect(
        acceptSessionReport({
          protocol: 1,
          provider: "lab",
          status: "hung",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
      expect(
        acceptSessionReport({
          detail: 3,
          protocol: 1,
          provider: "lab",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
      const detail = "x".repeat(161);
      expect(
        acceptSessionReport({
          detail,
          protocol: 1,
          provider: "lab",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
      expect(
        acceptSessionReport({
          protocol: 2,
          provider: "lab",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
      expect(
        acceptSessionReport({
          password: "x",
          protocol: 1,
          provider: "lab",
          status: "resumed",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
    });

    test("a detail may hold the punctuation of a sentence", () => {
      expect(
        acceptSessionReport({
          detail: "it says hello, world. isn't it",
          protocol: 1,
          provider: "lab",
          status: "error",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toEqual({
        detail: "it says hello, world. isn't it",
        provider: "lab",
        status: "error",
      });
      // punctuation the pattern does not hold (a colon) is refused
      expect(
        acceptSessionReport({
          detail: "error: it says hello, world",
          protocol: 1,
          provider: "lab",
          status: "error",
          type: ROOM_MESSAGE.SESSION,
        })
      ).toBeUndefined();
    });
  });

  describe("acceptHandoffCommand", () => {
    test("names the provider a handoff runs on and nothing else", () => {
      expect(
        acceptHandoffCommand({
          protocol: 1,
          provider: "stream",
          type: ROOM_MESSAGE.HANDOFF,
        })
      ).toEqual({ provider: "stream" });
      expect(
        acceptHandoffCommand({
          protocol: 1,
          provider: "lab",
          type: ROOM_MESSAGE.HANDOFF,
        })
      ).toEqual({ provider: "lab" });
      expect(
        acceptHandoffCommand({
          detail: "x",
          protocol: 1,
          provider: "stream",
          type: ROOM_MESSAGE.HANDOFF,
        })
      ).toEqual({ provider: "stream" });
      expect(
        acceptHandoffCommand({
          protocol: 1,
          provider: "mine",
          type: ROOM_MESSAGE.HANDOFF,
        })
      ).toBeUndefined();
      expect(
        acceptHandoffCommand({
          protocol: 2,
          provider: "stream",
          type: ROOM_MESSAGE.HANDOFF,
        })
      ).toBeUndefined();
      expect(
        acceptHandoffCommand({
          protocol: 1,
          provider: "stream",
          secret: "x",
          type: ROOM_MESSAGE.HANDOFF,
        })
      ).toBeUndefined();
    });
  });
});
