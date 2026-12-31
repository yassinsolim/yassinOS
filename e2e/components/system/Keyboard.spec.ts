import { expect, test } from "@playwright/test";
import {
  CONTEXT_MENU_SELECTOR,
  START_BUTTON_SELECTOR,
  START_MENU_SIDEBAR_SELECTOR,
} from "e2e/constants";
import {
  calendarIsVisible,
  captureConsoleLogs,
  clickDesktop,
  clickStartButton,
  contextMenuIsHidden,
  contextMenuIsVisible,
  desktopEntriesAreVisible,
  disableWallpaper,
  loadApp,
  startMenuIsHidden,
  startMenuIsVisible,
  windowTitlebarTextIsVisible,
} from "e2e/functions";

test.beforeEach(captureConsoleLogs());
test.beforeEach(disableWallpaper);
test.beforeEach(loadApp());
test.beforeEach(desktopEntriesAreVisible);

test.describe("start menu", () => {
  test("can toggle and get focus back", async ({ page }) => {
    const startButton = page.locator(START_BUTTON_SELECTOR);

    await startButton.focus();
    await page.keyboard.press("Enter");
    await startMenuIsVisible({ page });
    await expect(startButton).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Escape");
    await startMenuIsHidden({ page });
    await expect(startButton).toBeFocused();
    await expect(startButton).toHaveAttribute("aria-expanded", "false");
  });

  test("can open sidebar folder", async ({ page }) => {
    await page.locator(START_BUTTON_SELECTOR).focus();
    await page.keyboard.press("Enter");
    await startMenuIsVisible({ page });

    const documents = page
      .locator(START_MENU_SIDEBAR_SELECTOR)
      .getByRole("button", { name: "Documents" });

    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await page.keyboard.press("Tab");
    }

    await expect(documents).toBeFocused();
    await page.keyboard.press("Space");
    await windowTitlebarTextIsVisible(/^Documents$/, { page });
  });
});

test("can change calendar month", async ({ page }) => {
  const clock = page.getByRole("timer", { name: "Clock" });

  await clock.focus();
  await page.keyboard.press("Space");
  await calendarIsVisible({ page });

  const month = page.getByLabel("Calendar", { exact: true }).locator("header");
  const currentMonth = (await month.textContent()) || "";

  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Previous month" })
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(month).not.toHaveText(currentMonth);

  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Calendar", { exact: true })).toBeHidden();
  await expect(clock).toBeFocused();
});

test.describe("context menu", () => {
  test("can navigate sub menu", async ({ page }) => {
    await clickDesktop({ page }, true);
    await contextMenuIsVisible({ page });

    const sortBy = page.getByRole("menuitem", { name: "Sort by" });

    await page.keyboard.press("ArrowDown");
    await expect(sortBy).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("menuitemradio", { name: "Name" })
    ).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(
      page.getByRole("menuitemradio", { name: "Size" })
    ).toBeFocused();

    await page.keyboard.press("ArrowLeft");
    await expect(sortBy).toBeFocused();
    await expect(sortBy).toHaveAttribute("aria-expanded", "false");

    await page.keyboard.press("End");
    await expect(
      page.locator(`${CONTEXT_MENU_SELECTOR}>ol>li:last-child>div`)
    ).toBeFocused();

    await page.keyboard.press("Escape");
    await contextMenuIsHidden({ page });
  });

  test("can run action", async ({ page }) => {
    await clickStartButton({ page }, true);
    await contextMenuIsVisible({ page });

    await page.keyboard.press("ArrowDown");
    await expect(
      page.getByRole("menuitem", { name: "Terminal" })
    ).toBeFocused();

    await page.keyboard.press("Enter");
    await contextMenuIsHidden({ page });
    await windowTitlebarTextIsVisible(/^Terminal$/, { page });
  });
});
