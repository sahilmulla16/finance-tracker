const { chromium } = require("playwright");
const assert = require("node:assert/strict");
let browser;
(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.log(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    window.plays = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener(
        "playing",
        () => window.plays.push(this.currentSrc.substring(0, 30)),
        { once: true },
      );
      return play.call(this);
    };
  });
  const snap = async (n) => {
    if (process.env.CAPTURE)
      await page.screenshot({ path: process.env.CAPTURE + "/" + n + ".png" });
  };
  const click = async (s) => {
    console.log(s);
    await page.getByLabel(s, { exact: true }).first().tap();
  };
  await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:3000");
  await page.getByText("Let's get started").waitFor();
  await page.waitForTimeout(1100);
  await snap("awake");
  await click("Play with Zeno");
  await page.waitForFunction(() => window.plays.length === 1);
  await page.waitForTimeout(255);
  await snap("wink");
  await click("Play with Zeno");
  await page.waitForFunction(() => window.plays.length === 2);
  await page.waitForTimeout(320);
  await snap("hearts");
  console.log(await page.evaluate(() => window.plays));
  await click("Mute Zeno");
  await click("Play with Zeno");
  await page.waitForTimeout(350);
  assert.equal(await page.evaluate(() => window.plays.length), 2);
  await page.reload();
  await click("Unmute Zeno");
  await page.waitForFunction(() => window.plays.length === 1);
  await click("Let's get started");
  await click("Save more money");
  await click("Continue");
  await click("Skip for now");
  await click("This month");
  await click("Continue");
  await click("Skip for now");
  await page.waitForTimeout(1000);
  await snap("budget");
  await click("₹25,000");
  await page.waitForTimeout(750);
  await snap("picked");
  await click("Switch theme");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(500);
  await snap("mini");
  await click("Clear");
  assert.equal(
    await page.getByLabel("Monthly spending budget (optional)").inputValue(),
    "",
  );
  assert.equal(errors.length, 0);
  console.log("Voice playback, mute, presets and clear passed.");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => browser?.close());
