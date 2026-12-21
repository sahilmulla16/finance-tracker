const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
let browser;
(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const home = process.env.PREVIEW_URL || "http://localhost:3000";
  const goalLabels = [
    "Know where my money goes",
    "Stop overspending",
    "Save more money",
    "Stay on top of bills",
    "Just explore Zeno",
  ];
  const examples = [
    "Everyday spending, finally in focus.",
    "Stay in control of your spending.",
    "Make room for what matters.",
    "Know what's coming before it's due.",
    "A simpler way to manage your money.",
  ];
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    colorScheme: "dark",
  });
  page.on("pageerror", (e) => {
    errors.push(e);
    console.log(e);
  });
  page.setDefaultTimeout(7000);
  let tap = async (text) =>
    page.getByText(text, { exact: true }).last().click();
  const hit = async (text) =>
    page.getByLabel(text, { exact: true }).first().click();
  const snap = async (n) => {
    if (process.env.CAPTURE) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: process.env.CAPTURE + "/" + n + ".png" });
    }
  };
  for (const i of [0, 1, 2, 3, 4]) {
    const [width, height] = [
      [320, 568],
      [360, 740],
      [390, 844],
      [412, 915],
      [375, 667],
    ][i];
    await page.setViewportSize({ width, height });
    await page.goto(home);
    if (i) {
      await page.evaluate(() => localStorage.clear());
      await page.reload();
    }
    await snap("s" + i + "w");
    await tap("Let's get started");
    await snap("s" + i + "g");
    await hit(goalLabels[i]);
    await tap("Continue");
    const radios = page.getByRole("radio");
    assert.equal(await radios.count(), 5);
    console.log(i, await radios.allTextContents());
    if (i === 4) await tap("Skip for now");
    else {
      await radios.first().click();
      await tap("Continue");
    }
    await hit("This month");
    await tap("Continue");
    await tap("Skip for now");
    if (i === 1) {
      await page.getByLabel("Monthly spending budget (optional)").fill("-2");
      assert.equal(
        await page.getByLabel("Continue", { exact: true }).isDisabled(),
        true,
      );
    }
    await tap("Skip for now");
    await page.getByText(examples[i], { exact: true }).waitFor();
    await snap("s" + i + "p");
    if (i === 0) {
      await tap("Detect transaction");
      await tap("View category");
      await tap("Record expense");
      await page.getByText("Expense recorded.").waitFor();
      await tap("Quick Add");
      await tap("Choose category");
      await tap("Save transaction");
      await page.getByText("Transaction saved.").waitFor();
    }
    await tap("Continue");
    await tap("Continue to setup");
    if (i === 3) {
      for (const feat of ["Zeno Moments", "Notifications"]) {
        await hit("Setup " + feat);
        await hit("Continue setup");
        await tap("Simulate allow");
        await hit("Manage " + feat);
        await tap("Turn off");
        await page.getByLabel("Setup " + feat).waitFor();
      }
    }
    await tap("Set up later");
    await snap("s" + i + "c");
    await tap("Launch Zeno");
    await page.getByText("Add expense").waitFor();
    const d = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("zeno-standalone-demo-v1")),
    );
    assert.deepEqual(
      [d.name, d.budget, d.currency, d.goal, d.time, d.complete],
      ["", "", 0, i, 1, true],
    );
  }
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await hit("Already have an account? Sign in");
  await tap("Try demo account");
  await page.getByText("Hi, Alex!").waitFor();
  assert.equal(errors.length, 0);
  console.log("All branches passed.");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => browser?.close());
