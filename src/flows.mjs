import assert from "node:assert/strict";
export async function workflows(page) {
  let by = (t) => page.getByRole("button", { name: t, exact: true }).first(),
    click = async (t) => by(t).click();
  const state = () => page.evaluate(() => fetch("/api").then((r) => r.json()));
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.locator("nav button").first().click();
  await page.getByTitle("BharatGen Cloud status").click();
  await page.getByText("API key", { exact: false }).first().waitFor();
  await click("Refresh local status");
  await click("Test live connection");
  await page.getByText("Offline test mode").first().waitFor();
  await page.keyboard.press("Escape");
  await page.getByTitle("Switch theme").click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "audit/night.png" });
  await page.getByTitle("Switch theme").click();
  await page.getByTitle("Toggle sidebar").click();
  await page.getByTitle("Toggle sidebar").click();
  await page.getByTitle("Map layers").click();
  await page.locator(".layerbox input").first().uncheck();
  await page.locator(".layerbox input").first().check();
  await page.getByTitle("Map layers").click();
  await page.locator(".pin.p1").first().click();
  await page.keyboard.press("Escape");
  await click("Expand map");
  await page.getByLabel("Map resource").selectOption("Medical kits");
  await page.locator("nav button").first().click();
  await page.keyboard.press("Control+k");
  await page.locator("dialog input").fill("पानी");
  await click("Search with Param 2");
  await page
    .getByText(/Recorded Param 2/)
    .first()
    .waitFor();
  await page.locator(".result").first().click();
  await page.keyboard.press("Escape");
  await click("Review");
  const comparison = page.getByLabel("Comparison report");
  await click("Compare with Param 2");
  await page
    .getByText(/Recorded Param 2/)
    .first()
    .waitFor();
  await comparison.selectOption({ index: 1 });
  await comparison.selectOption({ index: 0 });
  await page.screenshot({ path: "audit/comparison.png" });
  await click("Link duplicate");
  await click("Confirm");
  await page.waitForSelector("dialog", { state: "hidden" });
  assert.equal((await state()).reports[0].status, "Duplicate");
  await click("Review");
  await click("Reject");
  await click("Confirm");
  await page.waitForSelector("dialog", { state: "hidden" });
  assert.equal((await state()).reports[1].status, "Rejected");
  await click("New report");
  await page.locator("textarea").fill("শিশুদের জন্য কম্বল");
  await click("Suggest resource with Param 2");
  await page.getByText("Offline test mode").first().waitFor();
  await page.locator("[name=place]").selectOption("Bally");
  await page.getByLabel("Resource", { exact: true }).selectOption("Blankets");
  await page.locator("[name=qty]").fill("12");
  await click("Submit for verification");
  await page.waitForSelector("dialog", { state: "hidden" });
  await click("Review");
  await click("Approve separately");
  await click("Confirm");
  await page.waitForSelector("dialog", { state: "hidden" });
  let d = await state();
  assert.equal(d.reports[0].status, "Verified");
  await page.locator("nav button").nth(4).click();
  await click("Discover suppliers with Param 2");
  await page.getByText("Offline test mode").first().waitFor();
  await page
    .locator("button:enabled")
    .filter({ hasText: /^Allocate$/ })
    .first()
    .click();
  await click("Confirm");
  await page.waitForSelector("dialog", { state: "hidden" });
  let next = await state(),
    a = next.allocations[0];
  assert.equal(next.reports[0].sent, 12);
  assert.equal(
    next.centres.find((s) => s.place === a.centre).stock[3],
    a.stock - 12,
  );
  await page.locator("summary").click();
  await page.locator("[name=received]").fill("31");
  await click("Review receipt");
  await click("Confirm");
  await page.waitForSelector("dialog", { state: "hidden" });
  const received = await state();
  assert.equal(received.centres[0].stock[0], next.centres[0].stock[0] + 31);
  await page.getByRole("button", { name: /Review all .* transfers/ }).click();
  await click("Cancel");
  assert.equal((await state()).rev, received.rev);
  await page.getByRole("button", { name: /Review all .* transfers/ }).click();
  await click("Confirm");
  await page.waitForSelector("dialog", { state: "hidden" });
  const applied = await state();
  assert.equal(applied.rev, received.rev + 1);
  assert.ok(applied.allocations.length > received.allocations.length);
  assert.ok(applied.centres.every((s) => s.stock.every((v) => v >= 0)));
  assert.ok(applied.reports.every((r) => r.sent <= r.qty));
  const stale = await page.evaluate(
    (rev) =>
      fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rev, action: "plan", item: 0 }),
      }).then((res) => res.status),
    received.rev,
  );
  assert.equal(stale, 400);
  assert.equal((await state()).rev, applied.rev);
  await page.locator("nav button").nth(5).click();
  await page.getByLabel("Benchmark view").selectOption("Duplicate detection");
  await page.getByLabel("Benchmark view").selectOption("Allocation scale");
  await page.getByLabel("Benchmark view").selectOption("Resource matching");
  await page.getByText("Supplier discovery", { exact: true }).waitFor();
  await page.getByLabel("Benchmark view").selectOption("Retrieval");
  await page
    .getByLabel("Evaluation metric")
    .selectOption("Mean reciprocal rank");
  await page.getByLabel("Language", { exact: true }).selectOption("Bengali");
  await page.locator("input[type=range]").fill("0.8");
  const downloaded = page.waitForEvent("download");
  await click("Export evaluation JSON");
  const file = await downloaded;
  const { readFile } = await import("node:fs/promises");
  const evaluation = JSON.parse(await readFile(await file.path(), "utf8"));
  assert.equal(evaluation.duplicateSimulation.threshold, 0.8);
  assert.equal(evaluation.retrieval.language, "Bengali");
  await page.locator("nav button").nth(2).click();
  await click("Next");
  await click("Previous");
  await page.getByTitle("Language preferences").click();
  await page.getByLabel("Resource language").selectOption("bn");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 800 });
  await click("Review");
  await page.screenshot({ path: "audit/mobile-review.png" });
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
    true,
  );
  console.log("Workflows passed");
}
