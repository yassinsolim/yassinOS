import { expect, test } from "@playwright/test";
import {
  disableWallpaper,
  loadApp,
  sendToTerminal,
  terminalHasRows,
  windowsAreVisible,
} from "e2e/functions";

const FOLDER = "/System";
const NAME_COLUMN_SELECTOR = "td:nth-child(2)>a";

test.beforeEach(disableWallpaper);

test.describe("lists a folder", () => {
  test.beforeEach(async ({ page }) =>
    loadApp({ app: "Browser", url: `http://localhost${FOLDER}` })({ page })
  );
  test.beforeEach(windowsAreVisible);

  test("again after a reload", async ({ page }) => {
    const heading = page
      .frameLocator("iframe")
      .getByRole("heading", { name: `Index of ${FOLDER}` });
    const reload = page.getByLabel("Reload this page");

    await expect(heading).toBeVisible();
    await reload.click();
    await expect(reload).toBeEnabled();
    await expect(heading).toBeVisible();
  });

  test("in reverse order", async ({ page }) => {
    const listing = page.frameLocator("iframe");
    const folders = listing
      .locator(`${NAME_COLUMN_SELECTOR}[type=folder]`)
      .filter({ hasNotText: "Parent Directory" });

    await expect(folders.first()).toBeVisible();

    const names = await folders.allTextContents();

    names.reverse();

    await listing.getByRole("link", { exact: true, name: "Name" }).click();
    await expect(folders).toHaveText(names);
  });
});

test("opens folders with special characters in their name", async ({
  page,
}) => {
  const parentFolder = "/Users/Public/Documents";
  const folders = ["a#b", "100%", "<b>bold"];
  const listing = page.frameLocator("iframe");

  await loadApp({ app: "Terminal" })({ page });
  await terminalHasRows({ page });
  await sendToTerminal({ page }, `cd ${parentFolder}`);

  /* eslint-disable no-await-in-loop */
  for (const folder of folders) {
    await sendToTerminal({ page }, `mkdir "${folder}"`);
  }

  await loadApp({ app: "Browser", url: `http://localhost${parentFolder}` })({
    page,
  });

  for (const folder of folders) {
    await listing
      .locator(NAME_COLUMN_SELECTOR)
      .filter({ hasText: folder })
      .click();
    await expect(listing.getByRole("heading")).toHaveText(
      `Index of ${parentFolder}/${folder}`
    );
    await listing.getByText("Parent Directory").click();
    await expect(listing.getByRole("heading")).toHaveText(
      `Index of ${parentFolder}`
    );
  }
  /* eslint-enable no-await-in-loop */
});
