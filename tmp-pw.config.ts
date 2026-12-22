import { devices } from "@playwright/test";
export default {
  fullyParallel: true, workers: 4, retries: 0, testDir: "e2e", reporter: "list", timeout: 60000,
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath: "C:/Users/solim/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe" } } }],
  use: { baseURL: "http://localhost:3377" }, outputDir: "tmp-pw-results",
  webServer: { command: "npx serve out -l 3377", url: "http://localhost:3377", reuseExistingServer: true },
};
