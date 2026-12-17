import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
export async function journey(browser, home) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(7000);
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
    await p.screenshot({ path: "audit/" + name + ".png", fullPage: true });
  };
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const state = () => p.evaluate(() => fetch("/api").then((r) => r.json()));
  await p.goto(home);
  await p.getByText("Start guided demo").waitFor();
  await shot("welcome");
  await p.setViewportSize({ width: 360, height: 800 });
  await shot("mobile-start");
  await click("Start guided demo");
  const actions = [
    "Submit 40 food packets",
    "Verify English report",
    "Compare with Param 2",
    "Confirm duplicate link",
    "Register 40 packets",
    "Discover with Param 2",
    "Approve reservation",
    "Accept reservation",
    "Confirm simulated fulfilment",
    "Inspect coordinator summary",
    "Open evaluation lab",
  ];
  for (const [i, name] of actions.entries()) {
    await p.getByRole("button", { name, exact: true }).waitFor();
    if (i === 3) {
      await p.getByText(/cosine 0.868/).waitFor();
      await shot("mobile-link");
      await p.setViewportSize({ width: 1440, height: 900 });
    }
    if (i === 6) await shot("guide");
    if (i === 9) {
      assert.ok((await state()).allocations[0].fulfilled);
      await shot("delivered");
    }
    await click(name);
  }
  await p.getByText("Cross-language cosine heatmap").waitFor();
  await click("Reset walkthrough");
  await p.getByRole("button", { name: actions[0] }).waitFor();
  assert.equal((await state()).reports.length, 0);
  await click("Explore command centre");
  await p.waitForSelector(".metric");
  await click("Switch demo role");
  await p.getByLabel("Demo role").selectOption("Citizen");
  await p.getByLabel("Resource language").selectOption("hi");
  await p.setViewportSize({ width: 360, height: 800 });
  await p.locator("textarea").fill("शिविर में भोजन");
  await click("Suggest resource with Param 2");
  await p.getByRole("button", { name: /भोजन के पैकेट ·/ }).click();
  await p.locator("[name=qty]").fill("15");
  await shot("mobile-citizen");
  await click("सत्यापन के लिए भेजें");
  await p.getByText(/Request #137/).waitFor();
  await p.getByLabel("Demo role").selectOption("NGO");
  await p.getByText("Available inventory").waitFor();
  await shot("mobile-ngo");
  await p.locator("[name=amount]").fill("10");
  await click("Confirm stock");
  await p.getByText(/Saved · Revision/).waitFor();
  await click("Accept reservation");
  await click("Confirm simulated fulfilment");
  await p
    .getByText(/Fulfilled ·/)
    .first()
    .waitFor();
  await p.getByLabel("Resource language").selectOption("en");
  await p.setViewportSize({ width: 1440, height: 900 });
  await shot("organisation");
  await p.getByLabel("Demo role").selectOption("Coordinator");
  await p.waitForSelector(".metric");
  const before = await state();
  await click("Scenario lab");
  await p.getByLabel("Stock %").fill("0");
  await p.getByText("No eligible supply routes.").waitFor();
  assert.deepEqual(await state(), before);
  await click("Relationship explorer");
  await p.getByLabel("Graph request").selectOption("137");
  await click("Score resource categories");
  await p
    .getByText(/Recorded Param 2/)
    .first()
    .waitFor();
  await shot("graph");
  await p.getByTitle("Account and demo roles").click();
  await click("Sign out");
  await p.getByText("Start guided demo").waitFor();
  assert.equal((await p.request.get(home + "api")).status(), 401);
  const password = randomBytes(18).toString("hex");
  await click("Create a citizen or NGO account");
  await p.locator("[name=name]").fill("testresident");
  await p.locator("[name=password]").fill(password);
  await click("Register");
  await p.getByText("Citizen portal").waitFor();
  assert.equal((await state()).reports.length, 0);
  await p.locator("textarea").fill("Food at camp");
  await p.getByLabel("Resource", { exact: true }).selectOption("Food packets");
  await p.locator("[name=qty]").fill("19");
  await click("Submit for verification");
  await p.getByText(/Request #101/).waitFor();
  await click("Sign out");
  await p.locator("[name=name]").fill("testresident");
  await p.locator("[name=password]").fill(password);
  await click("Sign in");
  await p.getByText("Food at camp").waitFor();
  assert.equal((await state()).reports[0].qty, 19);
  assert.equal(await p.getByLabel("Demo role").count(), 0);
  await click("Sign out");
  await p.getByText("Start guided demo").waitFor();
  await p.close();
  assert.deepEqual(errors, []);
  console.log(
    "Guided journey, replay, reset, Hindi intake, NGO handoff, isolation, graph, logout and private sign-in passed",
  );
}
