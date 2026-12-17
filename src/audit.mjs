import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
fs.mkdirSync("audit", { recursive: true });
import { journey } from "./journey.mjs";
import { workflows } from "./flows.mjs";
import { spawn } from "node:child_process";
const server = spawn(process.execPath, ["src/server.mjs"], {
  env: {
    ...process.env,
    SAHAY_DB: ":memory:",
    SAHAY_CACHE: ":memory:",
    SAHAY_OFFLINE: "1",
    PORT: 4199,
  },
  stdio: ["ignore", "pipe", "inherit"],
});
await new Promise((res, rej) => {
  server.stdout.once("data", res);
  server.once("exit", () => rej(Error("Server failed")));
});
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  let failures = [];
  page.on("pageerror", (e) => {
    console.error(e);
    failures.push(e.message);
  });
  const home = "http://127.0.0.1:4199/";
  assert.equal((await page.request.get(home)).status(), 200);
  await journey(browser, home);
  await page.goto(home + "?preview=1");
  await page.getByText("Explore command centre").click();
  await page.waitForSelector(".metric");
  for (let width of [1440, 360, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: width === 360 ? 800 : 990 });
    for (let i = 0; i < 10; i++) {
      if (width <= 1000) await page.getByTitle("Open menu").click();
      await page.locator("nav button").nth(i).click();
      await page.waitForTimeout(i < 2 ? 1000 : 180);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        failures.push([width, i]);
      await page.screenshot({
        path: "audit/" + width + "-" + i + ".png",
        fullPage: true,
      });
    }
  }
  console.log("50 views checked", failures);
  await workflows(page);
  assert.equal(failures.length, 0);
} finally {
  server.kill();
  await browser.close();
}
