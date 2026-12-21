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
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    window.clips = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.clips.push(this.src.length);
      return orig.call(this);
    };
  });
  const base = process.env.PREVIEW_URL || "http://localhost:3000/";
  const target = page.getByLabel("Play with Zeno").first();
  const snapshot = async (key) => {
    const src = await target.locator("img").first().getAttribute("src");
    console.log(key, src?.split("/").at(-1));
    if (process.env.CAPTURE)
      await page.screenshot({
        path: process.env.CAPTURE + "/pet-" + key + ".png",
      });
    return src;
  };
  const client = await page.context().newCDPSession(page);
  for (const chat of [false, true]) {
    await page.goto(chat ? base + "?chat=1" : base);
    await target.waitFor();
    await page.waitForTimeout(850);
    let b = await target.boundingBox(),
      x = b.x + b.width / 2,
      y = b.y + b.height * 0.43;
    const pointer = async (type, dx = 0, dy = 0) => {
      if (chat)
        await client.send("Input.dispatchTouchEvent", {
          type: "touch" + type,
          touchPoints: type === "End" ? [] : [{ x: x + dx, y: y + dy }],
        });
      else if (type === "Start") {
        await page.mouse.move(x, y);
        await page.mouse.down();
      } else if (type === "End") await page.mouse.up();
      else await page.mouse.move(x + dx, y + dy);
    };
    const move = async (amt) => {
      await pointer("Move", amt);
      await page.waitForTimeout(65);
    };
    const id = chat ? "chat" : "home";
    await pointer("Start");
    await page.waitForTimeout(770);
    assert.match(await snapshot(id + "-hug"), /pose5\./);
    await pointer("End");
    await page.waitForTimeout(1550);
    await pointer("Start");
    await move(10);
    await move(23);
    await move(35);
    await move(16);
    await move(3);
    await move(-21);
    assert.match(await snapshot(id + "-pet"), /pose10\./);
    for (const dx of [-4, 13, 36, 13, -20]) await move(dx);
    assert.match(await snapshot(id + "-tickle"), /pose11\./);
    await pointer("End");
    const lengths = await page.evaluate(() => window.clips);
    console.log("voice reactions", lengths);
    assert(new Set(lengths).size >= 3);
  }
  assert.equal(errors.length, 0);
  console.log("Pet gestures passed");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => browser?.close());
