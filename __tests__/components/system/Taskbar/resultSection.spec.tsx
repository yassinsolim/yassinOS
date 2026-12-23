/* eslint-disable unicorn/consistent-function-scoping -- jest.mock factories can't use outer functions */
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { type TabName } from "components/system/Taskbar/Search";
import ResultSection from "components/system/Taskbar/Search/ResultSection";

jest.mock("components/apps/FileExplorer/NavigationIcons", () => ({
  Search: () => "",
}));
jest.mock("components/system/Taskbar/Search", () => ({ NO_RESULTS: "none" }));
jest.mock("components/system/Taskbar/Search/ResultEntry", () => () => "");

describe("search results header", () => {
  const changeTab = jest.fn();
  let container: HTMLDivElement;
  let root: Root;

  const render = (activeTab: TabName, onChangeTab?: typeof changeTab): void =>
    act(() =>
      root.render(
        <ResultSection
          activeItem=""
          activeTab={activeTab}
          changeTab={onChangeTab}
          openApp={jest.fn()}
          results={[{ ref: "/a.txt" } as lunr.Index.Result]}
          searchTerm="a"
          setActiveItem={jest.fn()}
          title="Documents"
        />
      )
    );

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    changeTab.mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("is a focusable button that opens its tab and gives focus back", () => {
    render("All", changeTab);

    const button = container.querySelector(
      "figcaption button"
    ) as HTMLButtonElement;

    button.focus();
    expect(document.activeElement).toBe(button);

    act(() => button.click());

    expect(changeTab).toHaveBeenCalledWith("Documents");
    expect(document.activeElement).not.toBe(button);
  });

  it("is plain text when there is no tab to open", () => {
    render("Documents", changeTab);

    expect(container.querySelector("figcaption")?.textContent).toBe(
      "Documents"
    );
    expect(container.querySelector("button")).toBeNull();

    render("All");

    expect(container.querySelector("button")).toBeNull();
  });
});
