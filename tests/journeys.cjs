const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");

async function journey(browser, width) {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width, height: 844 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("dialog", dialog => dialog.accept());
  const button = name => page.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name }).click();
  const fits = async label => {
    const size = await page.evaluate(() => document.documentElement.scrollWidth);
    if (size > width) errors.push(label + " overflow: " + size + " at " + width);
  };

  const prefix = process.env.PORTFOLIO_PATH || "";
  await page.goto(prefix + "/");
  await page.locator("main h1").waitFor();
  await fits("Home");
  const main = page.locator("main");
  const neutral = async () => assert.doesNotMatch(await main.innerText(), /mentorship|academy|evergreen|alumni|enrolment|student|education company/i);
  await neutral();
  await button("Toggle theme").click();
  await page.getByRole("navigation").getByLabel("Brain Dump").click();
  await page.locator("#dump").fill("short");
  await button("Extract actions").click();
  await page.getByRole("alert").first().waitFor();
  await page.getByText("Monday stand-up notes").first().click();
  await button("Extract actions").click();
  await page.getByLabel("Task title").first().fill("Verify launch copy");
  await fits("Review");
  await neutral();
  assert.equal(await page.getByLabel("Task title").count(), 5);
  await button("Discard").click();
  await page.locator("#dump").fill("Sarah will review the client portal welcome emails tomorrow.");
  await button("Extract actions").click();
  await page.getByLabel("Task title").first().fill("Verify launch copy");
  await page.getByRole("button", { name: /^Approve [0-9]/ }).click();
  await page.getByText("Verify launch copy", { exact: true }).waitFor();
  await tab("Approvals");
  await button("Reject").first().click();
  await button("Reopen").first().click();
  await button("Approve").first().click();
  await page.reload();
  await page.getByText("Verify launch copy", { exact: true }).waitFor();
  console.log(width, "capture and approval passed");

  await page.goto(prefix + "/decisions/");
  await page.locator("#title").waitFor();
  await neutral();
  const examples = page.getByLabel("Load demo request");
  await examples.selectOption({ label: "Client refund after a missed deadline" });
  await page.getByText("R1", { exact: true }).first().waitFor();
  await examples.selectOption({ label: "Renew project management software" });
  await page.getByText("R5b", { exact: true }).first().waitFor();
  await examples.selectOption({ label: "Fix broken link in onboarding email" });
  await page.fill("#desc", "");
  await page.fill("#title", "Leadership workshop");
  await page.fill("#fin", "3000");
  await button("Route request").click();
  await page.getByText("R6b", { exact: true }).first().waitFor();
  await button("Override").click();
  await page.selectOption("#ov-route", "defer");
  await page.fill("#ov-reason", "Waiting for a quote");
  await button("Save override").click();
  await page.getByText(/Overridden from/).waitFor();
  await button("Undo").click();
  await button("Edit").click();
  await page.fill("#ceoThreshold", "100");
  assert(await button("Save policy").isDisabled());
  await page.fill("#ceoThreshold", "2500");
  await button("Save policy").click();
  await button("Re-run history with current policy").click();
  await page.getByText("R2", { exact: true }).last().waitFor();
  await fits("Decisions");
  await button("Delete").click();
  await page.getByText("No request routed yet").waitFor();
  console.log(width, "routing and history passed");

  await page.goto(prefix + "/launch/");
  const row = page.getByRole("listitem").filter({ hasText: "Verify launch copy" }).first();
  await row.getByLabel("Status").selectOption("blocked");
  await row.getByLabel("Blocker reason").fill("Waiting for design");
  await row.getByLabel("Blocker reason").blur();
  await fits("Tasks");
  await neutral();
  await button("Add task").click();
  const modal = page.getByRole("dialog");
  await modal.getByRole("button", { name: "Add task" }).click();
  await modal.getByText("Every task needs an owner.").waitFor();
  await page.fill("#nt-title", "Confirm creative");
  await page.selectOption("#nt-owner", "m_sarah");
  await modal.getByRole("button", { name: "Add task" }).click();
  await page.getByText("Confirm creative").first().waitFor();
  await tab("Milestones");
  await page.locator('select[aria-label^="Status for"]').first().selectOption("blocked");
  await fits("Milestones");
  await tab("Overdue & blockers");
  await page.getByText(/Waiting for design/).first().waitFor();
  await fits("Blockers");
  await tab("Weekly report");
  await fits("Report");
  await neutral();
  await button("Copy").click();
  const download = page.waitForEvent("download");
  await button("Download .md").click();
  const report = await fs.readFile(await (await download).path(), "utf8");
  assert(report.includes("Waiting for design"));
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), report);
  await button("Reset demo data").click();
  await page.reload();
  await page.getByText("Launch Operations Dashboard").first().waitFor();
  assert.equal(await page.getByText("Verify launch copy").count(), 0);
  await page.evaluate(() => localStorage.setItem("ai-ops-toolkit-v1", "{broken"));
  await page.reload();
  await page.getByText(/Browser storage is unavailable/).waitFor();
  await button("Reset demo data").click();
  await page.getByText(/Browser storage is unavailable/).waitFor({ state: "hidden" });
  console.log(width, "launch and export passed", errors);
  await page.close();
  return errors;
}

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    for (const width of [1280, 390, 320]) errors.push(...await journey(browser, width));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
