import { readFileSync } from "fs";
import { join } from "path";
import { act, createElement } from "react";
import { type Root, createRoot } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import StyledChatLog from "components/apps/Messenger/StyledChatLog";
import StyledContacts from "components/apps/Messenger/StyledContacts";
import SessionPicker from "shell/next/SessionPicker";
import defaultTheme from "styles/defaultTheme";

const AA_TEXT = 4.5;

const getChannels = (color: string): number[] =>
  (color.match(/[\d.]+/g) ?? []).map(Number);

// WCAG 2 relative luminance
const getLuminance = (color: string): number => {
  const [red, green, blue] = getChannels(color)
    .slice(0, 3)
    .map((channel) => {
      const value = channel / 255;

      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const getContrast = (first: string, second: string): number => {
  const [dark, light] = [getLuminance(first), getLuminance(second)].sort(
    (a, b) => a - b
  );

  return (light + 0.05) / (dark + 0.05);
};

// The nearest painted background, or the browser's white page
const getBackground = (element: Element | null): string => {
  if (!element) return "rgb(255, 255, 255)";

  const { backgroundColor } = getComputedStyle(element);

  return !backgroundColor || getChannels(backgroundColor)[3] === 0
    ? getBackground(element.parentElement)
    : backgroundColor;
};

describe("text contrast", () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = (element: React.ReactElement): void =>
    act(() =>
      root.render(
        createElement(ThemeProvider, { theme: defaultTheme }, element)
      )
    );
  const getTextContrast = (selector: string): number => {
    const element = container.querySelector(selector);

    if (!element) throw new Error(`No ${selector}`);

    return getContrast(getComputedStyle(element).color, getBackground(element));
  };

  beforeAll(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  });

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.head.querySelector("#picker-css")?.remove();
  });

  it("is readable on the session picker, which has no global styles", () => {
    const style = document.createElement("style");

    // Jest maps CSS module names to themselves, so the source applies as is
    style.id = "picker-css";
    style.textContent = readFileSync(
      join(process.cwd(), "shell/next/desktop.module.css")
    ).toString();
    document.head.append(style);

    render(
      createElement(SessionPicker, {
        attempt: { name: "idle" },
        labDraft: "",
        onCancel: jest.fn(),
        onConfirm: jest.fn(),
        onLabDraft: jest.fn(),
        onOpen: jest.fn(),
        onRetry: jest.fn(),
        onSaveLab: jest.fn(),
        onSaveStream: jest.fn(),
        onStreamDraft: jest.fn(),
        streamDraft: "",
        views: [
          {
            enabled: false,
            id: "stream",
            phase: "disabled",
            privacy: "Privacy",
            reason: "Reason",
            title: "Stream",
          },
        ],
      })
    );

    expect(getTextContrast("h1")).toBeGreaterThanOrEqual(AA_TEXT);
    expect(getTextContrast(".note")).toBeGreaterThanOrEqual(AA_TEXT);
    expect(getTextContrast("input")).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("is readable in sent messages", () => {
    render(
      createElement(
        StyledChatLog,
        undefined,
        createElement("li", { key: "first" }),
        createElement("li", { className: "sent", key: "sent" }, "Hello")
      )
    );

    expect(getTextContrast(".sent")).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("is readable in the time of a hovered contact", () => {
    render(
      createElement(
        StyledContacts,
        undefined,
        createElement(
          "li",
          undefined,
          createElement(
            "figure",
            undefined,
            createElement(
              "figcaption",
              undefined,
              createElement(
                "div",
                undefined,
                createElement("div", undefined, "Preview"),
                createElement("div", { className: "time" }, "2h")
              )
            )
          )
        )
      )
    );

    const time = container.querySelector(".time") as HTMLElement;

    // jsdom can't hover, so compare with the hover colour itself
    expect(
      getContrast(getComputedStyle(time).color, "rgb(58, 59, 60)")
    ).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
