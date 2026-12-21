const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const head = process.env.PREVIEW_URL || "http://127.0.0.1:3000";
let browser;
(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  const errs = [];
  page.on("pageerror", (e) => {
    errs.push(e);
    console.error(e);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.log(msg.text().slice(0, 200));
  });
  page.setDefaultTimeout(8500);
  const click = async (s) => {
    console.log(s);
    await page.getByText(s, { exact: true }).first().click();
  };
  const button = async (s) => {
    console.log(s);
    await page.getByLabel(s, { exact: true }).first().click();
  };
  const snap = async (name) => {
    if (process.env.CAPTURE) {
      await page.waitForTimeout(620);
      await page.screenshot({
        path: process.env.CAPTURE + "/" + name + ".png",
        clip: { x: 430, y: 8, width: 420, height: 884 },
      });
    }
  };
  const next = () => click("Continue");
  await page.goto(head);
  await snap("00");
  const mascot = page.getByLabel("Play with Zeno").first();
  await mascot.click();
  const initial = await mascot.boundingBox();
  await page.mouse.move(initial.x + 95, initial.y + 105);
  await page.mouse.down();
  await page.mouse.move(initial.x + 165, initial.y + 85, { steps: 15 });
  await page.waitForTimeout(100);
  const moved = await mascot.boundingBox();
  assert(moved.x > initial.x + 10, "Mascot should move when dragged");
  await page.mouse.up();
  await button("Flip rupee coin");
  await click("Let's get started");
  await snap("01");
  await button("Know where my money goes");
  await button("Save more money");
  await snap("01a");
  await next();
  await snap("02");
  await click("I lose motivation.");
  await button("Back");
  await next();
  await next();
  await snap("03");
  let rect = await page.getByLabel("Progress timeline").boundingBox();
  console.log(rect);
  await page.mouse.move(rect.x + 25, rect.y + 22);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.68, rect.y + 25, { steps: 20 });
  await page.mouse.up();
  await snap("03a");
  await next();
  await page.getByPlaceholder("Your first name").fill("Rhea");
  await snap("04");
  await next();
  await button("Preferred currency");
  await button("USD");
  await button("Increase budget");
  await page.getByLabel("Monthly budget", { exact: true }).click();
  assert.equal(
    await page.getByLabel("Monthly spending budget (optional)").inputValue(),
    "5000",
  );
  await page.getByLabel("Monthly spending budget (optional)").fill("12,500");
  await snap("05");
  await next();
  await snap("06");
  await click("Saving Goals");
  await next();
  await snap("07");
  await click("Continue to setup");
  await snap("08");
  await button("Setup Smart Auto-Track");
  await snap("08a");
  await button("I understand and agree");
  await button("Continue setup");
  await click("Simulate denial");
  await button("Continue setup Smart Auto-Track");
  await button("I understand and agree");
  await button("Continue setup");
  await click("Simulate allow");
  await button("Setup Quick Add");
  await button("Launcher Shortcut");
  await button("Continue setup");
  await click("Simulate allow");
  await button("Preview Zeno Moments");
  await button("Dismiss");
  await button("Back from Moments");
  await button("Setup Zeno Moments");
  await click("Skip this feature");
  await click("Set up later");
  await snap("09");
  await click("Launch Zeno");
  await snap("10");
  await page.getByText("Add expense").waitFor();
  await snap("11");
  await button("Open subscription tracker");
  await button("Subscription profile");
  await button("Back to Zeno");
  await button("Open Zeno Moments");
  await button("Preview popup");
  await button("Close moment");
  await button("Back from Moments");
  await click("Add expense");
  await page.getByPlaceholder("0.00").fill("42.25");
  await click("Travel");
  await click("Save expense");
  await page.waitForTimeout(250);
  await page.reload();
  await page.getByText("Hi, Rhea!").waitFor();
  await button("Delete expense");
  await click("Delete");
  await button("Switch theme");
  await snap("11a");
  let d = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("zeno-standalone-demo-v1")),
  );
  console.log(d);
  assert.equal(d.complete, true);
  assert.equal(d.time, 2);
  assert.equal(d.budget, "12500");
  assert.equal(d.features[1].state, "Ready");
  assert.equal(d.expenses.length, 0);
  assert.equal(errs.length, 0);
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => browser?.close());
