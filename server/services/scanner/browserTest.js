
import { chromium } from "playwright";

const testBrowser = async () => {
  let browser;

  try {
    console.log("Launching Chromium...");

    browser = await chromium.launch({
      headless: true,
    });

    const page = await browser.newPage();

    console.log("Opening website...");

    const response = await page.goto(
      "https://example.com",
      {
        waitUntil: "domcontentloaded",
        timeout: 15000,
      }
    );

    const title = await page.title();
    const currentUrl = page.url();

    console.log("--------------------------");
    console.log("Website Browser Test");
    console.log("--------------------------");
    console.log("HTTP Status:", response?.status());
    console.log("Page Title:", title);
    console.log("Current URL:", currentUrl);
    console.log("--------------------------");

  } catch (error) {
    console.error("Browser test failed:", error.message);
  } finally {
    if (browser) {
      await browser.close();
      console.log("Browser closed successfully.");
    }
  }
};

testBrowser();
