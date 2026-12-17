import { chromium } from "playwright-core";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
let page = await browser.newPage({ viewport: { width: 1344, height: 920 } });
await page.setContent(
  '<body style="margin:0;display:grid;grid-template-columns:repeat(3,448px)">' +
    [1, 2, 3, 4, 5, 6]
      .map(
        (i) =>
          '<img style="width:448px;height:460px;object-fit:contain;object-position:top" src="data:image/png;base64,' +
          fs.readFileSync("audit/1440-" + i + ".png", "base64") +
          '"/>',
      )
      .join(""),
);
await page.screenshot({ path: "audit/overview.png" });
await browser.close();
