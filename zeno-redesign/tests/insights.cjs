const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const items = [
  ["spending", "How much did I spend this month?", "Groceries"],
  ["categories", "Where is my money going?", "Next segment"],
  ["transactions", "Show my transactions", "Show all transactions"],
  ["largest", "Show my biggest expenses.", "Top 10"],
  ["comparison", "Compare my spending with last month", "Daily average"],
  ["changes", "Why did my spending increase?", "Shopping"],
  ["merchant", "How much did I spend at Swiggy?", "Uber"],
  ["category", "Show my food spending", "Transport"],
  ["budget", "How healthy is my budget?", "Per day"],
  ["leaks", "Where can I reduce my expenses?", "Video streaming"],
  ["safe", "How much money can I safely spend?", "Increase Savings scenario"],
  ["forecast", "How much money will I have left this month?", "Higher"],
  ["afford", "Can I afford ₹5,000?", "Increase Purchase amount"],
  ["accounts", "How much money do I have?", "SBI"],
  ["goals", "How are my saving goals going?", "Next goal"],
  ["advisor", "How can I save more?", "Delivery orders"],
  ["subscriptions", "Show my subscriptions", "Annual"],
  ["renewals", "What subscriptions renew next week?", "Rest of month"],
  ["commitments", "What payments are coming up?", "Electricity"],
  ["review", "Which subscriptions should I review?", "Spotify"],
  ["behaviour", "What are my spending habits?", "Morning"],
  ["cashflow", "Forecast my cash flow", "Lean"],
  ["health", "Financial health score", "How it works"],
  ["memory", "What do you remember about my spending?", "Groceries"],
  ["daily", "What did I spend today?", "Dec 18"],
  ["weekly", "How was my week?", "Mon"],
  ["monthly", "Give me a monthly summary", "November"],
  ["wrapped", "Show me my Money Wrapped", "Next story"],
];
let b;
(async () => {
  b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const errors = [];
  const base =
    (process.env.PREVIEW_URL || "http://127.0.0.1:3000") + "/?chat=1";
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e.message.slice(0, 230));
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 160));
  });
  const hit = async (label) =>
    page.getByLabel(label, { exact: true }).last().click();
  const snap = async (key) => {
    if (process.env.CAPTURE) {
      await page.waitForTimeout(880);
      await page.screenshot({ path: process.env.CAPTURE + "/" + key + ".png" });
    }
  };
  await page.goto(base);
  await page.getByLabel("Explore cards").waitFor();
  assert.equal(await page.getByText("Scan receipt").count(), 0);
  await hit("Explore cards");
  await snap("library");
  for (const group of ["Budget", "Savings", "More"]) await hit(group);
  await hit("Money Wrapped");
  await page.getByTestId("insight-wrapped").waitFor();
  await hit("Monthly summary");
  await page.getByTestId("insight-monthly").waitFor();
  await hit("Chat menu");
  await hit("New chat");
  for (const [i, [key, q, interact]] of items.entries()) {
    if (i % 4 === 0) await page.goto(base);
    console.log("testing", key);
    await page.getByLabel("Ask Zeno").fill(q);
    await hit("Send message");
    const node = page.getByTestId("insight-" + key);
    await node.waitFor();
    await snap(key);
    await page.waitForTimeout(600);
    const box = await node.boundingBox();
    assert.ok(
      box.y >= 100 && box.y < 390,
      key + " should open inside the viewport at " + box.y,
    );
    const before = await node.innerText();
    const button = node.getByLabel(interact, { exact: true }).first();
    await button.click();
    await page.waitForTimeout(140);
    assert.notEqual(await node.innerText(), before, key);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(base + "&card=spending");
  await page.getByTestId("insight-spending").waitFor();
  await snap("mini");
  await hit("Open category transactions");
  await page.getByTestId("insight-category").waitFor();
  await hit("Open Swiggy · Dec 20");
  await page.getByText(/HDFC Bank.*UPI/).waitFor();
  assert.equal(errors.length, 0);
  console.log("All 28 card interactions passed.");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => b?.close());
