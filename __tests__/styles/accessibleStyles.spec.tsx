/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import StyledBrowser from "components/apps/Browser/StyledBrowser";
import StyledAddressBar from "components/apps/FileExplorer/StyledAddressBar";
import StyledNavigation from "components/apps/FileExplorer/StyledNavigation";
import StyledSendMessage from "components/apps/Messenger/StyledSendMessage";
import StyledEditorStatusBar from "components/apps/MonacoEditor/StyledStatusBar";
import StyledControls from "components/apps/PDF/StyledControls";
import StyledPhotos from "components/apps/Photos/StyledPhotos";
import StyledVideoPlayer from "components/apps/VideoPlayer/StyledVideoPlayer";
import StyledProperties from "components/system/Dialogs/Properties/StyledProperties";
import StyledTransfer from "components/system/Dialogs/Transfer/StyledTransfer";
import StyledFolderStatusBar from "components/system/Files/FileManager/StyledStatusBar";
import StyledAIChat from "components/system/Taskbar/AI/StyledAIChat";
import StyledTitlebar from "components/system/Window/Titlebar/StyledTitlebar";
import NotFound from "pages/404";
import GlobalStyle from "styles/GlobalStyle";
import defaultTheme from "styles/defaultTheme";

jest.mock("next/head", () => () => "");

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const button = <button type="button">Action</button>;

const getRules = (): CSSRule[] =>
  [...document.styleSheets].flatMap(({ cssRules }) => [...cssRules]);

const getStyleRules = (rules: CSSRule[]): CSSStyleRule[] =>
  rules.filter((rule): rule is CSSStyleRule => "selectorText" in rule);

// jsdom doesn't compute every property, so read it from the last matching rule
const getDeclared = (element: Element, property: string): string =>
  getStyleRules(getRules())
    .findLast(
      ({ selectorText, style }) =>
        style.getPropertyValue(property) && element.matches(selectorText)
    )
    ?.style.getPropertyValue(property) ?? "";

// WCAG 2 relative luminance and contrast ratio
const getLuminance = (color: string): number => {
  const channels = (color.match(/[\d.]+/g) ?? []).slice(0, 3);
  const [red, green, blue] = channels.map((channel) => {
    const value = Number(channel) / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const getContrast = (first: string, second: string): number => {
  const [dark, light] = [getLuminance(first), getLuminance(second)].sort(
    (a, b) => a - b
  );

  return (light + 0.05) / (dark + 0.05);
};

describe("accessible styles", () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = (element: React.ReactElement): void =>
    act(() =>
      root.render(
        <ThemeProvider theme={defaultTheme}>
          <GlobalStyle />
          {element}
        </ThemeProvider>
      )
    );
  const find = (selector: string): HTMLElement =>
    container.querySelector(selector) as HTMLElement;
  const renderChat = (children: React.ReactElement): void =>
    render(
      <StyledAIChat
        $primaryColor="#fff"
        $responding={false}
        $scrollbarVisible={false}
        $secondaryColor="#fff"
        $tertiaryColor="#fff"
        $typing={false}
        $width={400}
        $zIndex={1}
      >
        <section>
          <div className="conversation">
            <div className="ai">{children}</div>
          </div>
        </section>
      </StyledAIChat>
    );

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  test.each([
    [
      "browser toolbar",
      <StyledBrowser key="0" $hasSrcDoc={false}>
        <nav>{button}</nav>
      </StyledBrowser>,
    ],
    [
      "address bar action",
      <StyledAddressBar key="0">
        <button className="action" type="button">
          Refresh
        </button>
      </StyledAddressBar>,
    ],
    [
      "folder navigation",
      <StyledNavigation key="0">{button}</StyledNavigation>,
    ],
    [
      "message sending",
      <StyledSendMessage key="0">{button}</StyledSendMessage>,
    ],
    [
      "editor status bar",
      <StyledEditorStatusBar key="0">
        <ol className="status">
          <li>{button}</li>
        </ol>
      </StyledEditorStatusBar>,
    ],
    ["PDF controls", <StyledControls key="0">{button}</StyledControls>],
    [
      "photo controls",
      <StyledPhotos key="0" $showImage>
        <nav>{button}</nav>
      </StyledPhotos>,
    ],
    [
      "properties tabs",
      <StyledProperties key="0">
        <nav className="tabs">{button}</nav>
      </StyledProperties>,
    ],
    [
      "folder view switcher",
      <StyledFolderStatusBar key="0">
        <nav>{button}</nav>
      </StyledFolderStatusBar>,
    ],
    [
      "window title",
      <StyledTitlebar key="0" $foreground>
        {button}
      </StyledTitlebar>,
    ],
    [
      "window controls",
      <StyledTitlebar key="0" $foreground>
        <nav>{button}</nav>
      </StyledTitlebar>,
    ],
    ["404 link", <NotFound key="0" />],
  ])("%s shows keyboard focus", (_name, element) => {
    render(element);

    const target = find("button, a");

    expect(getDeclared(target, "outline")).not.toContain("solid");

    act(() => target.focus());

    expect(getDeclared(target, "outline")).toMatch(/^2px solid /);
  });

  test("AI message actions can be reached and seen with the keyboard", () => {
    renderChat(
      <div className="controls">
        <button className="control" type="button">
          Copy
        </button>
      </div>
    );

    const control = find(".control");

    // browsers skip `visibility: hidden` elements in the tab order
    expect(getComputedStyle(control).visibility).not.toBe("hidden");
    expect(getDeclared(control, "opacity")).toBe("0%");
    expect(getDeclared(control, "pointer-events")).toBe("none");

    act(() => control.focus());

    expect(getDeclared(control, "opacity")).toBe("100%");
    expect(getDeclared(control, "pointer-events")).toBe("inherit");
    expect(getDeclared(control, "outline")).toMatch(/^2px solid /);
  });

  test("AI message actions stay out of reach while an image is generated", () => {
    renderChat(
      <div className="controls invisible last">
        <button className="control" type="button">
          Copy
        </button>
      </div>
    );

    expect(getComputedStyle(find(".control")).visibility).toBe("hidden");
  });

  test("YouTube videos don't get the player's own control bar", () => {
    render(
      <StyledVideoPlayer>
        <div className="video-js vjs-youtube">
          <div className="vjs-control-bar no-interaction" />
        </div>
      </StyledVideoPlayer>
    );

    expect(getComputedStyle(find(".vjs-control-bar")).display).toBe("none");
  });

  test("endless animations stop for reduced motion", () => {
    render(
      <StyledTransfer>
        <div>
          <progress />
        </div>
      </StyledTransfer>
    );
    renderChat(
      <div className="image-container generating">
        <canvas />
      </div>
    );

    const rules = getRules();
    const endless = getStyleRules(rules)
      .filter(({ style }) =>
        style.getPropertyValue("animation").includes("infinite")
      )
      .map(({ selectorText }) => selectorText);
    const reducedMotionRules = rules
      .filter(
        (rule): rule is CSSMediaRule =>
          "media" in rule &&
          (rule as CSSMediaRule).media.mediaText === REDUCED_MOTION
      )
      .flatMap(({ cssRules }) => [...cssRules]);
    const stopped = getStyleRules(reducedMotionRules)
      .filter(({ style }) => style.getPropertyValue("animation") === "none")
      .map(({ selectorText }) => selectorText);

    expect(endless.length).toBeGreaterThanOrEqual(3);
    expect(stopped).toStrictEqual(expect.arrayContaining(endless));
  });

  test("editor status bar text is readable", () => {
    render(
      <StyledEditorStatusBar>
        <ol className="status">
          <li>Ln 1, Col 1</li>
        </ol>
      </StyledEditorStatusBar>
    );

    const { backgroundColor, color } = getComputedStyle(find("footer"));

    expect(getContrast(color, backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });

  test("404 page text is readable on the desktop's background", () => {
    render(<NotFound />);

    ["h1", "p", "a"].forEach((selector) =>
      expect(
        getContrast(getComputedStyle(find(selector)).color, "rgb(0, 0, 0)")
      ).toBeGreaterThanOrEqual(4.5)
    );
  });
});
