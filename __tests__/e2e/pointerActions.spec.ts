import { type Locator, type Page } from "@playwright/test";
import { clickTaskbar, dragDesktopEntryToFileExplorer } from "e2e/functions";

jest.mock("@playwright/test", () => ({ expect: jest.fn() }));

const createPage = (action: "click" | "dragTo", error: Error): Page => {
  const locator = {
    [action]: () => Promise.reject(error),
    boundingBox: () => Promise.resolve({ height: 10, width: 10, x: 0, y: 0 }),
    getByLabel: (): Locator => locator,
  } as unknown as Locator;

  return { locator: () => locator } as unknown as Page;
};

describe("e2e pointer actions", () => {
  test("a failed taskbar click fails the step", async () => {
    const error = new Error("click failed");

    await expect(
      clickTaskbar({ page: createPage("click", error) })
    ).rejects.toBe(error);
  });

  test("a failed drag from the desktop fails the step", async () => {
    const error = new Error("drag failed");

    await expect(
      dragDesktopEntryToFileExplorer("File", {
        page: createPage("dragTo", error),
      })
    ).rejects.toBe(error);
  });
});
