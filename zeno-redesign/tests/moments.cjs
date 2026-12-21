const { chromium } = require("playwright");
const assert = require("node:assert/strict");
let b;
(async () => {
  b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const base = process.env.PREVIEW_URL || "http://127.0.0.1:3000";
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message.slice(0, 180));
    errors.push(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  const snap = async (name) => {
    if (process.env.CAPTURE) {
      await page.waitForTimeout(850);
      await page.screenshot({
        path: process.env.CAPTURE + "/mom-" + name + ".png",
      });
    }
  };
  const hit = async (label) => {
    console.log(label);
    await page.getByLabel(label, { exact: true }).last().click();
  };
  const see = async (s) => page.getByText(s, { exact: true }).last().waitFor();
  await page.goto(base + "/?moments=1");
  await see("View spending");
  await snap("popup");
  await hit("View spending");
  await see("₹1,250");
  await snap("detail");
  await hit("Back to moment");
  await hit("Moment language");
  await snap("picker");
  await hit("English");
  await page.reload();
  await see("English");
  await hit("Dismiss");
  await snap("settings");
  await hit("Next moment");
  await hit("Preview popup");
  await see("View budget");
  await snap("budget");
  await page.keyboard.press("Escape");
  await hit("Preview Budget exceeded");
  await hit("View budget");
  await see("₹3,350");
  await hit("Done");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await hit("Preview UPI machine");
  await snap("small");
  await hit("View payments");
  await snap("payments");
  await hit("Done");
  await page.setViewportSize({ width: 393, height: 852 });
  await hit("Preview Savings milestone");
  await snap("dark");
  await hit("View goal");
  await see("₹60,000");
  await hit("Done");
  await hit("Preview Weekly win");
  await hit("View week");
  await hit("Done");
  await hit("Floating alerts");
  await hit("Continue setup");
  await hit("Simulate allow");
  await see("Active · Simulated");
  await hit("Floating alerts");
  await hit("Turn off");
  await see("Off · Previews still available");
  await hit("Back from Moments");
  await see("Let's get started");
  await hit("Open Zeno AI");
  await hit("My spending");
  await see("Spending Insights");
  await hit("Chat menu");
  await hit("Zeno Moments");
  await hit("Preview popup");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await see("Spending Insights");
  await page.setViewportSize({ width: 1200, height: 930 });
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await page.goto(base + "/?moments=1");
  await see("English");
  await hit("Moment language");
  await hit("Hinglish");
  await snap("desktop");
  assert.deepEqual(errors, []);
  console.log("Moments passed");
})()
  .catch((e) => {
    console.error(e.message.slice(0, 400), e.stack.split("\n").slice(-3));
    process.exitCode = 1;
  })
  .finally(() => b?.close());
