const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
let b;
(async () => {
  b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const p = await b.newPage({
    viewport: { width: 1200, height: 930 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message.slice(0, 200));
    errors.push(e);
  });
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 150));
  });
  p.setDefaultTimeout(5500);
  const base =
    (process.env.PREVIEW_URL || "http://127.0.0.1:3000") + "/?subscriptions=";
  const hit = async (s) => {
    console.log(s);
    await p.getByLabel(s, { exact: true }).last().click();
  };
  const see = async (s) => p.getByText(s, { exact: true }).last().waitFor();
  const snap = async (key) => {
    if (process.env.CAPTURE) {
      await p.waitForTimeout(600);
      await p.screenshot({
        path: process.env.CAPTURE + "/tracker-" + key + ".png",
        clip:
          p.viewportSize().width === 1200
            ? { x: 380, y: 0, width: 440, height: 930 }
            : undefined,
      });
    }
  };
  for (const mode of ["overview", "calendar"]) {
    await p.goto(base + mode);
    await p.getByLabel("Add subscription", { exact: true }).last().waitFor();
    await snap(mode);
  }
  await p.setViewportSize({ width: 375, height: 812 });
  await snap("mobile");
  await hit("Open overview");
  await snap("phone");
  await see("$ 175,91");
  await see("$ 364,40");
  await hit("Open billing calendar");
  await see("June 2026");
  await hit("Select month");
  await hit("December");
  await see("$409,100");
  await hit("16 Dec · 2 renewals");
  await see("Dropbox");
  await hit("Filter calendar");
  await hit("Yearly");
  await see("$315,910");
  await hit("Previous month");
  await see("November 2026");
  await hit("Next month");
  await see("December 2026");
  await hit("Open overview");
  await hit("Upcoming Duolingo");
  await snap("detail");
  await hit("Show renewal in calendar");
  await see("June 2026");
  await hit("Open overview");
  await hit("Toggle monthly and yearly");
  await see("$ 2110,92");
  await hit("Next summary");
  await hit("Sort subscriptions");
  await hit("Name");
  await hit("Active subscriptions");
  await p.getByLabel("Search subscriptions").fill("netflix");
  await hit("Open Netflix");
  await hit("Pause tracking");
  await see("15");
  await hit("Subscriptions");
  await hit("Open Netflix");
  await hit("Resume tracking");
  await see("16");
  await p.setViewportSize({ width: 320, height: 568 });
  await snap("mini");
  await hit("Add subscription");
  await snap("add");
  await hit("Save subscription");
  await see("Enter a service name.");
  await p.getByLabel("Service name").fill("Example");
  await p.getByLabel("Price in USD").fill("10");
  await hit("Save subscription");
  await see("$ 185,91");
  await hit("Open Example");
  await hit("Edit subscription");
  await p.getByLabel("Price in USD").fill("20");
  await hit("Save changes");
  await see("$ 195,91");
  await hit("Open Example");
  await hit("Remove subscription");
  await hit("Remove");
  await see("$ 175,91");
  await hit("Subscription profile");
  await hit("Calendar");
  await snap("minicalendar");
  await hit("Open overview");
  await hit("Subscription profile");
  await hit("Back to Zeno");
  await hit("Open Zeno AI");
  await hit("Chat menu");
  await hit("Subscriptions");
  await see("Overview");
  await p.keyboard.press("Escape");
  await see("My spending");
  assert.equal(errors.length, 0);
  console.log("Tracker checks passed");
})()
  .catch((e) => {
    console.error(e.message.slice(0, 460), e.stack.split("\n").slice(-3));
    process.exitCode = 1;
  })
  .finally(() => b?.close());
