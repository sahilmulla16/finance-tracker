const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
let browser;
(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 1200, height: 914 },
  });
  const errors = [];
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => {
    errors.push(e);
    console.log("ERROR", e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log("browser", m.text().slice(0, 250));
  });
  const url = (process.env.PREVIEW_URL || "http://localhost:3000") + "/?chat=1";
  const hit = async (s) => {
    console.log(s);
    await page.getByLabel(s, { exact: true }).last().click();
  };
  const see = (s) => page.getByText(s, { exact: true }).first().waitFor();
  async function snap(name, wait = 540) {
    if (!process.env.CAPTURE) return;
    await page.waitForTimeout(wait);
    await page.screenshot({
      path: process.env.CAPTURE + "/ai-" + name + ".png",
      clip:
        page.viewportSize().width === 1200
          ? { x: 382, y: 0, width: 436, height: 914 }
          : undefined,
    });
  }
  const fresh = async () => {
    await hit("Chat menu");
    await hit("New chat");
  };
  await page.goto(url);
  await snap("intro", 1200);
  await hit("Try voice demo");
  await snap("listening");
  await hit("Use sample voice message");
  await see("Logged 1 demo entry in 3 s");
  await snap("expense");
  await hit("Change Category");
  await page.getByText("Transport", { exact: true }).click();
  await fresh();
  await hit("My spending");
  await snap("working", 350);
  await see("Spending Insights");
  await snap("spending", 800);
  await hit("Groceries");
  await see("D-Mart");
  await hit("D-Mart");
  await fresh();
  await hit("Add attachment");
  await hit("Log the bills in my email");
  await see("Log 4");
  await snap("bills");
  await hit("Log 4");
  await see("Done in 6 steps");
  await snap("approved");
  await fresh();
  await hit("Owed to me");
  await hit("Toggle payment from Maya");
  await see("$42");
  await fresh();
  await hit("Explore cards");
  await hit("Budget");
  await hit("Account Balance");
  await see("₹26,500");
  await fresh();
  await hit("Log expense");
  await hit("Log sample expense");
  await see("$32");
  await fresh();
  await hit("Mention");
  await hit("Nequi");
  const field = page.getByLabel("Ask Zeno");
  assert.match(await field.inputValue(), /Nequi/);
  await field.fill("Log the bills in my email");
  await hit("Send message");
  await hit("Not now");
  await see("No expenses added.");
  await field.fill("My spending");
  await hit("Send message");
  await hit("Stop response");
  assert.equal(await field.inputValue(), "My spending");
  await fresh();
  await hit("Dark mode");
  await snap("dark");
  await page.setViewportSize({ width: 320, height: 568 });
  await snap("mini");
  await hit("Close Zeno AI");
  await page.getByText("Let's get started").waitFor();
  await hit("Open Zeno AI");
  await see("My spending");
  await hit("My spending");
  await see("Spending Insights");
  assert.equal(errors.length, 0);
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("zeno-standalone-demo-v1")).expenses
          .length,
    ),
    0,
  );
  console.log("Chat examples passed");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => browser?.close());
