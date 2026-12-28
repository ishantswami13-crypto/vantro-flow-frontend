// The model inventory, from sign-in to a proposal and a review in progress.
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, USERS } from "./accounts";

const button = (p: Page, name: string | RegExp) => p.getByRole("button", { name, exact: typeof name === "string" });
const tidy = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** Scores the open model with the same point for each question, and approves the tier that follows. */
async function tier(p: Page, point: 1 | 2) {
  await button(p, "Score this model").click();
  for (let i = 0; i < 11; i++) await p.locator(`label:has(#mi-score-${i}-${point})`).click();
  await p.getByLabel("Scored by").fill("Model risk manager");
  await button(p, "Save the score").click();
  await button(p, /^Approve (High|Medium|Low)$/).click();
  await p.getByLabel(/^Why/).fill("Agreed with the score.");
  await p.getByLabel("Who is deciding").fill("Head of risk");
  await p.locator("form").getByRole("button", { name: /^Approve / }).click();
  await expect(p.getByText("Approved by Head of risk")).toBeVisible();
}

/** Collects what the browser itself complains about. `allow` names an answer the test asks for on purpose. */
function watch(p: Page, allow?: RegExp) {
  const seen: string[] = [];
  p.on("console", (m) => { if (m.type() === "error" && !allow?.test(m.text())) seen.push(m.text()); });
  p.on("pageerror", (e) => seen.push(e.message));
  return seen;
}

async function signIn(p: Page, email: string) {
  await p.addInitScript(() => localStorage.setItem("cookie_consent", "essential"));
  await p.goto("/login");
  await p.locator("#email").fill(email);
  await button(p, /^Continue$/).click();
  await p.locator('input[type="password"]').fill(PASSWORD);
  await p.locator('button[type="submit"]').click();
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
}

async function saves(p: Page, name: string | RegExp, file: RegExp) {
  const [d] = await Promise.all([p.waitForEvent("download"), button(p, name).first().click()]);
  expect(d.suggestedFilename()).toMatch(file);
}

test("the made-up lender: every tour stop and every tab opens, on a laptop and on a phone", async ({ page: p }) => {
  await signIn(p, USERS.demo);
  const errors = watch(p);
  await p.goto("/models");
  await button(p, "See it filled in, with a made-up lender").click();
  await expect(p.getByRole("heading", { name: /^1 of 8\. / })).toBeVisible();
  await expect(p.getByText("Application fraud score").first()).toBeVisible();
  for (let stop = 2; ; stop++) {
    await button(p, "Next").click();
    await expect(p.getByRole("heading", { name: new RegExp(`^${stop} of 8\\. `) })).toBeVisible();
    await expect(p.getByRole("status").filter({ hasText: "Loading" })).toHaveCount(0);
    if (!(await button(p, "Next").count())) { expect(stop).toBeGreaterThan(5); break; }
  }
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const path of ["/models", "/models/waiting", "/models/reviews", "/models/vendors", "/models/start", "/models/in-use", "/models/scoring", "/models/points", "/models/switch-off", "/models/drills", "/models/compare", "/models/gaps", "/models/readiness", "/models/full-review", "/models/team", "/models/settings", "/models/licence"]) {
      await p.goto(path);
      await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(p.getByText("Loading…")).toHaveCount(0);
      expect(await tidy(p), `${path} is wider than a ${width} px screen`).toBeLessThanOrEqual(0);
    }
  }
  // The switch-off plan: a gap is said, the steps open, and new steps written on the model show up in it.
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto("/models/switch-off");
  await expect(p.getByRole("article", { name: "Face match at onboarding" }).getByText("Nobody named")).toBeVisible();
  await button(p, "Show the steps for Payment reminder writer").click();
  await expect(p.getByText("Empty the queue of messages that wait to go out.")).toBeVisible();
  await saves(p, "Download the plan (PDF)", /^switch-off-plan.*\.pdf$/);
  await p.getByRole("link", { name: "Customer help chatbot" }).click();
  await button(p, "Write down the steps").click();
  await p.getByLabel(/^The steps/).fill("Turn the chat window off\nCheck that no new chat starts");
  await p.getByLabel(/^Your name/).fill("Example person");
  await button(p, "Save").click();
  await expect(p.getByText("wrote down how to switch it off").or(p.getByText("Check that no new chat starts")).first()).toBeVisible();
  await p.goto("/models/switch-off");
  await button(p, "Show the steps for Customer help chatbot").click();
  await expect(p.getByText("Turn the chat window off")).toBeVisible();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.getByRole("navigation", { name: "Model inventory" }).getByRole("link", { name: "Full review" }).click();
  await p.getByText("Led by Example reviewer").click();
  await expect(p.getByRole("heading", { name: "For the Board", exact: true })).toBeVisible();
  await saves(p, "Download (PDF)", /^readiness-review-.*\.pdf$/);
  await saves(p, "Download (Word)", /\.docx$/);
  await p.getByLabel(/^Your company/).fill("Example seller");
  await p.getByLabel(/^Your name/).fill("Example person");
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  await saves(p, "Download the delivery note (Word)", /^delivery-note\.docx$/);
  expect(errors).toEqual([]);
});

test("a model: add it, score it and approve its risk tier", async ({ page: p }) => {
  await signIn(p, USERS.inventory);
  const errors = watch(p);
  await p.goto("/models/new");
  await p.getByLabel(/Model ID/).fill("OP-02");
  await p.getByLabel(/Model name/).fill("Cash collection forecast");
  await p.getByLabel("Model, rule or unsure?").selectOption("Model");
  await button(p, "Add to the inventory").click();
  await button(p, "Score this model").click();
  for (let i = 0; i < 11; i++) await p.locator(`label:has(#mi-score-${i}-${i % 2 ? 2 : 1})`).click();
  await p.getByLabel("Scored by").fill("Model risk manager");
  await button(p, "Save the score").click();
  await button(p, /^Approve /).click();
  await p.getByLabel("Who is deciding").fill("Head of risk");
  await p.getByLabel(/^Why/).fill("Agreed with the score.");
  await p.locator("form").getByRole("button", { name: /^Approve / }).click();
  await expect(p.getByText("Approved by Head of risk")).toBeVisible();
  const [paper] = await Promise.all([p.waitForEvent("download"), button(p, "Download the approval paper").click()]);
  expect(paper.suggestedFilename()).toMatch(/^approval-paper-OP-02-.*\.pdf$/);
  await saves(p, "Download the model document", /^model-document-.*\.docx$/);
  await p.goto("/models");
  await expect(p.locator(".mi-name", { hasText: "Cash collection forecast" })).toBeVisible();
  // The review it is due for, in the person's own calendar.
  await p.goto("/models/reviews");
  await p.getByRole("button", { name: /^All / }).click();
  const [dates] = await Promise.all([p.waitForEvent("download"), button(p, "Add coming dates to your calendar").click()]);
  const ics = await readFile((await dates.path())!, "utf8");
  expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*SUMMARY:Tier review: Cash collection forecast\r\n[\s\S]*END:VCALENDAR\r\n$/);
  // The same work by person, ready to paste into a message.
  await button(p, "By person").click();
  const boss = p.getByRole("region").filter({ has: button(p, "Copy this list") }).first();
  await expect(boss.getByRole("listitem").first()).toBeVisible();
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await boss.getByRole("button", { name: "Copy this list" }).click();
  await expect(button(p, "Copied")).toBeVisible();
  expect(await p.evaluate(() => navigator.clipboard.readText())).toMatch(/^Open work on our models for .*\n\n(Late|Open)\n1\. /);
  // And what a committee that met three months ago has missed.
  await p.goto("/models");
  await p.getByRole("link", { name: "Since the last meeting" }).click();
  await expect(p.getByText("Added to the inventory. Status:")).toBeVisible();
  await expect(p.getByRole("heading", { name: "What went wrong" })).toBeVisible();
  await saves(p, "Two pages for the Board (PDF)", /^since-.*\.pdf$/);
  await saves(p, "Every change (PDF)", /^what-changed-.*\.pdf$/);
  expect(errors).toEqual([]);
});

test("a digital lender: pick models from the list, test one for equal treatment, and follow a vendor", async ({ page: p }) => {
  await signIn(p, USERS.inventory);
  const errors = watch(p);
  // A lender without invoices starts at the models, with a short menu.
  await p.waitForURL("**/models");
  const tool = p.getByRole("link", { name: "Bank matching" });
  await expect(p.getByRole("link", { name: "RBI check" }).first()).toBeVisible();
  await expect(tool).toHaveCount(0);
  await button(p, /^Account: /).click();
  await button(p, "Show all tools").click();
  await expect(tool).toBeVisible();
  await button(p, /^Account: /).click();
  await button(p, "Show only model risk").click();
  await expect(tool).toHaveCount(0);

  await p.goto("/models/start");
  await p.getByLabel(/^Loan application score/).check();
  await p.getByLabel(/^Application fraud score/).check();
  await p.getByRole("group", { name: "Application fraud score" }).getByLabel("Company it comes from").fill("Example Scores");
  await button(p, "Add to the inventory").click();
  await expect(p.getByRole("heading", { name: "2 models added" })).toBeVisible();
  await p.getByRole("link", { name: "See the inventory" }).click();
  await saves(p, "Summary for investors and partners (PDF)", /^model-risk-summary-.*\.pdf$/);

  await p.getByRole("link", { name: /^Loan application score/ }).click();
  await button(p, "Fairness").click();
  await button(p, "Compare groups").click();
  const rows = [["Women", 400, 120], ["Men", 400, 260]].flatMap(([g, n, a]) => Array.from({ length: n as number }, (_, i) => `${i < (a as number) ? 1 : 0},${g}`));
  await p.locator('input[type="file"]').setInputFiles({ name: "decisions.csv", mimeType: "text/csv", buffer: Buffer.from(`approved,gender\n${rows.join("\n")}`) });
  await expect(p.getByLabel(/^Column with the group/)).toHaveValue("gender");
  await p.getByLabel(/^What the groups are/).fill("Gender");
  await p.getByLabel(/^Name of this sample/).fill("Last quarter");
  await p.getByLabel(/^Last date in the data/).fill("2026-01-31");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  await button(p, "Compare the groups").click();
  const result = p.getByRole("region", { name: "Gender" });
  await expect(result.getByText("One group is approved much less often")).toBeVisible();
  await expect(result.getByText(/^Women: 30% approved, against 65% for Men/)).toBeVisible();

  // The bought score next to the lender's own, on 1,000 made-up loans.
  await p.goto("/models");
  await p.getByRole("link", { name: /^Application fraud score/ }).click();
  await button(p, "Performance").click();
  await button(p, "Compare two scores").click();
  const loans = Array.from({ length: 1000 }, (_, i) => { const bad = i % 5 === 0; return `${600 + ((i * 37) % 100) - (bad ? 12 : 0)},${600 + ((i * 53) % 100) - (bad ? 55 : 0)},${bad ? 1 : 0}`; });
  await p.locator('input[type="file"]').setInputFiles({ name: "loans.csv", mimeType: "text/csv", buffer: Buffer.from(`vendor_score,own_score,went_bad\n${loans.join("\n")}`) });
  await p.getByLabel(/^Column with this model's score/).selectOption("vendor_score");
  await p.getByLabel(/^Column with the second score/).selectOption("own_score");
  await p.getByLabel(/^In this model, a higher/).selectOption("A safer customer");
  await p.getByLabel(/^In the second score, a higher/).selectOption("A safer customer");
  await expect(p.getByLabel(/^Column with the outcome/)).toHaveValue("went_bad");
  await p.getByLabel(/^Name of the second score/).fill("Our own scorecard");
  await p.getByLabel(/^Name of this sample/).fill("Loans of 2025");
  await p.getByLabel(/^Last date in the data/).fill("2026-01-31");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  await button(p, "Compare the scores").click();
  const second = p.getByRole("region", { name: "Application fraud score against Our own scorecard" });
  await expect(second.getByText("The second score does better")).toBeVisible();
  await expect(second.getByRole("row", { name: /^Bad loans in the riskiest 20%/ })).toBeVisible();

  // How often staff decided against it: 80 of 1,000, with a short list of reasons.
  await button(p, "Count the decisions").click();
  const said = Array.from({ length: 1000 }, (_, i) => (i < 50 ? `0,1,Income proof seen,${i % 5 ? 0 : 1}` : i < 80 ? "1,0,Policy," : i < 700 ? `1,1,,${i % 20 ? 0 : 1}` : "0,0,,"));
  await p.locator('input[type="file"]').setInputFiles({ name: "said.csv", mimeType: "text/csv", buffer: Buffer.from(`model_said,final_decision,reason,went_bad\n${said.join("\n")}`) });
  await expect(p.getByLabel(/^Column with the final decision/)).toHaveValue("final_decision");
  await p.getByLabel(/^Name of this sample/).fill("Last quarter");
  await p.getByLabel(/^Last date in the data/).fill("2026-01-31");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  await button(p, "Count them").click();
  const against = p.getByRole("region", { name: "Decisions against the model, Last quarter" });
  await expect(against.getByText(/^People decided against the model in 80 of 1,000 decisions, 8%/)).toBeVisible();
  await expect(against.getByRole("row", { name: /^Income proof seen 50 0/ })).toBeVisible();
  if (process.env.SHOT) { await p.screenshot({ path: process.env.SHOT, fullPage: true }); }

  // Something goes wrong with it: written down, stopped, closed with a cause and a finding.
  await button(p, "Incidents").click();
  await button(p, "Record an incident").click();
  await p.getByLabel(/^What happened/).fill("Income was read as zero");
  await p.getByLabel(/^What kind it was/).selectOption("Wrong results");
  await p.getByLabel(/^Severity/).selectOption("High");
  await p.getByLabel(/^Reported by/).fill("Example analyst");
  await button(p, "Record it").click();
  const wrong = p.getByRole("article", { name: "Income was read as zero" });
  await expect(wrong.getByText(/customers affected: not known/)).toBeVisible();
  await expect(p.getByRole("button", { name: "Incident not closed" })).toBeVisible();
  // It gets less serious, and somebody higher is told. The first answer stays in view.
  await button(p, "Add an update").click();
  await p.getByLabel(/^What is new/).fill("Only the test branch was hit");
  await p.getByLabel(/^Severity now/).selectOption("Medium");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  await button(p, "Add the update").click();
  await expect(wrong.getByText(/First written down as High/)).toBeVisible();
  await button(p, "Someone higher was told").click();
  await p.getByLabel(/^Who was told/).fill("Chief Risk Officer");
  await p.getByLabel(/^At what time/).fill("14:30");
  await p.getByLabel(/^What they were told/).fill("What we know so far");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  await button(p, "Write it down").click();
  await expect(wrong.getByText(/Chief Risk Officer was told on .* at 14:30/)).toBeVisible();
  await button(p, "It has stopped").click();
  await p.getByLabel(/^How it was stopped/).fill("Staff decided by hand");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  await button(p, "Record that it stopped").click();
  await expect(wrong.getByText(/Staff decided by hand/)).toBeVisible();
  await expect(button(p, "It has stopped")).toHaveCount(0);
  await button(p, "Close it").click();
  await p.getByLabel(/^The cause/).fill("A field was renamed");
  await p.getByLabel(/^What was put right/).fill("All were scored again");
  await p.getByLabel(/^Customers affected/).fill("1200");
  await p.getByLabel(/^Your name/).fill("Example head");
  await p.getByLabel(/^What must still change/).fill("Check field names every night");
  await button(p, "Close the incident").click();
  await expect(p.getByRole("heading", { name: "No open incidents" })).toBeVisible();
  // With nothing else open, the closed one is in sight without a click.
  await expect(wrong.getByText(/1,200 customers affected/)).toBeVisible();
  if (process.env.SHOT) { await p.screenshot({ path: process.env.SHOT.replace(".png", "-incident.png"), fullPage: true }); }
  await p.getByRole("button", { name: /^Validation/ }).first().click();
  await expect(p.getByText("Check field names every night")).toBeVisible();

  await p.goto("/models/vendors");
  await p.getByRole("button", { name: /^Example Scores/ }).click();
  await button(p, "Keep track of what it sends").click();
  const item = p.getByRole("group", { name: "Latest independent validation" });
  await item.getByLabel("Status").selectOption("Refused");
  await button(p, "Save").click();
  await expect(p.getByText(/It will not send: latest independent validation/)).toBeVisible();
  await saves(p, "Questions to send (Word)", /^questions-for-example-scores\.docx$/);
  await p.setViewportSize({ width: 390, height: 844 });
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("the public check: no account, one question at a time, and a result to copy", async ({ page: p, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = watch(p, /font|Content Security Policy/i), calls: string[] = [];
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/rbi-model-risk-check.html");
  p.on("request", (r) => calls.push(r.url()));
  await button(p, "Start").click();
  for (const x of ["11 to 50", "No", "Yes"]) await button(p, x).click();
  // No vendors: the vendor questions are left out, so 13 of the 15 remain.
  await expect(p.getByText("Question 4 of 16")).toBeVisible();
  for (let i = 0; i < 13; i++) { await button(p, i % 2 ? "No" : "Yes").click(); }
  await expect(p.getByRole("heading", { name: "7 of 13 are in place" })).toBeVisible();
  await button(p, "Copy the result").click();
  await expect(p.getByText("Copied. Paste it into an email.")).toBeVisible();
  expect(await p.evaluate(() => navigator.clipboard.readText())).toMatch(/^RBI model risk check, [\s\S]*What to do first:\n1\. Name an owner/);
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  // Answers stay in the page.
  expect(calls.filter((u) => !u.includes("/fonts/"))).toEqual([]);
  expect(errors).toEqual([]);
});

test("a lost connection shows a message and a way to try again, not a crash", async ({ page: p }) => {
  await signIn(p, USERS.inventory);
  await p.goto("/models");
  await p.evaluate(() => navigator.serviceWorker.ready);
  // The first page can load just before the worker starts; the next one always has it.
  await p.reload();
  await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await p.route(/:3001\/api\/model-inventory$/, (r) => r.abort());
  await p.reload();
  await expect(button(p, "Try again")).toBeVisible({ timeout: 30_000 });
  await expect(p.getByText("Something went wrong")).toHaveCount(0);
  await p.unroute(/:3001\/api\/model-inventory$/);
  await button(p, "Try again").click();
  await expect(p.getByRole("heading", { name: "Model inventory", level: 1 })).toBeVisible();
  await expect(button(p, "Try again")).toHaveCount(0);
});

test("a paid review: proposal, plan, documents, interview, tests and judgements", async ({ page: p }) => {
  await signIn(p, USERS.review);
  const errors = watch(p, /status of 400/);
  // The lender's own list, with its own headings.
  await p.goto("/models/import");
  await p.waitForLoadState("networkidle"); // a file chosen before the page is ready is lost
  const list = "Sr,Name of the model,Stage,Built by,Desk\n1,Loan approval score,Active,Inhouse,Credit risk\n2,Old scorecard,Retired,Inhouse,Credit risk\n";
  await p.locator('input[type="file"]').setInputFiles({ name: "our models.csv", mimeType: "text/csv", buffer: Buffer.from(list) });
  await expect(p.getByLabel(/^Name of the model/)).toHaveValue("name");
  await expect(p.getByLabel(/^Desk/)).toHaveValue("");
  await p.getByLabel(/^Desk/).selectOption("owner");
  await button(p, "Check the result").click();
  await expect(p.getByText('"Active" in Status was read as Live (1 row).')).toBeVisible();
  await button(p, "Save these changes").click();
  await expect(p.getByRole("heading", { name: "Import saved" })).toBeVisible();

  await p.goto("/models/full-review");
  await button(p, "Write a proposal").click();
  await p.getByLabel("Lender").fill("Example Finance Limited");
  await p.getByLabel("Your company").fill("Example seller");
  await p.getByLabel("Your name").fill("Example person");
  await p.getByLabel("Fee in rupees").fill("free");
  await button(p, "Download the proposal (Word)").click();
  await expect(p.getByText("Give the fee in whole rupees.")).toBeVisible();
  await p.getByLabel("Fee in rupees").fill("1,50,000");
  await saves(p, "Download the proposal (Word)", /proposal\.docx$/);
  await saves(p, "Download the answers (Word)", /^answers-.*\.docx$/);
  await button(p, "Close").click();

  await p.getByLabel("Who leads the review").fill("Example lead");
  await button(p, "Start").click();
  await expect(p.getByRole("heading", { name: "Started today" })).toBeVisible();
  await expect(p.getByText("On time")).toBeVisible();
  await saves(p, "Download the request (Word)", /\.docx$/);
  await saves(p, "Progress note for the lender (Word)", /^progress-note.*\.docx$/);
  // A day off that falls inside the review moves the report date.
  const before = await p.getByRole("listitem").filter({ hasText: "Checked by a second person" }).innerText();
  await button(p, "Change the dates").click();
  const weekday = new Date(Date.now() + 86400000 * 2);
  while (weekday.getUTCDay() % 6 === 0 || /-(01-26|08-15|10-02)T/.test(weekday.toISOString())) weekday.setUTCDate(weekday.getUTCDate() + 1);
  await p.getByLabel("Days off").fill(weekday.toISOString().slice(0, 10));
  await button(p, "Add the day").click();
  await button(p, "Save the dates").click();
  await expect(p.getByRole("listitem").filter({ hasText: "Checked by a second person" })).not.toHaveText(before);
  await p.getByText("Model risk policy, with the Board minute").click();
  await p.locator('input[type="file"]').setInputFiles({ name: "policy.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\npolicy\nstartxref\n0\n%%EOF") });
  await expect(p.getByText(/fingerprint [0-9a-f]{64}/)).toBeVisible();

  await button(p, /^People ?\d/).click();
  await saves(p, "Questions to ask (Word)", /interview-questions\.docx$/);
  await button(p, "Add a person").click();
  await p.getByLabel("Name (needed)").fill("Person A");
  await p.getByLabel("Role (needed)").fill("Chief risk officer");
  await expect(p.getByText("Which model worries you most, and why?")).toBeVisible();
  await p.getByLabel("What you learned (needed)").fill("There is no single list.");
  await button(p, "Save").click();
  await expect(p.getByRole("heading", { name: "Person A, Chief risk officer" })).toBeVisible();

  await button(p, /^Models to test/).click();
  await button(p, /^Add the/).click();
  const card = p.getByRole("region", { name: "Loan approval score" });
  await expect(card).toBeVisible();
  for (const pass of await card.getByRole("button", { name: "Pass", exact: true }).all()) await pass.click();
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByText("All tests answered", { exact: true })).toBeVisible();

  await button(p, /^Requirements ?\d/).click();
  await p.getByText("Have the Board approve a model risk policy").click();
  await expect(p.getByText("Enough for")).toBeVisible();
  await button(p, "Met").click();
  await p.getByLabel("What you saw (needed)").fill("Minute 14 of the Board.");
  await p.getByLabel("Interview").check();
  await button(p, "Save").click();
  await expect(p.getByText(/What people say is not enough/)).toBeVisible();
  await button(p, "Not met").click();
  await button(p, "Start from suggested wording").click();
  await expect(p.getByLabel("What to do (needed)")).toHaveValue(/Board meeting/);
  await button(p, "Save").click();
  await expect(button(p, /^Requirements ?1\/35/)).toBeVisible();

  await button(p, /^Report/).last().click();
  await p.getByRole("textbox", { name: "Conclusion for the Board" }).fill("A good start with weak checks.");
  await button(p, "Save the conclusion").click();
  await expect(p.getByText("34 requirements have no judgement yet.")).toBeVisible();
  await expect(p.getByText("0 of 1 open point answered")).toBeVisible();
  const [points] = await Promise.all([p.waitForEvent("download"), button(p, "Download the points (Excel)").click()]);
  await p.getByLabel(/Read their replies/).setInputFiles(await points.path());
  await expect(p.getByText("There is nothing new in this file.")).toBeVisible();
  await saves(p, "Download (PowerPoint)", /-draft\.pptx$/);
  await p.setViewportSize({ width: 390, height: 844 });
  for (const part of [/^Documents ?\d/, /^People ?\d/, /^Models to test/, /^Requirements ?\d/]) {
    await button(p, part).click();
    expect(await tidy(p), String(part)).toBeLessThanOrEqual(0);
  }

  // The end of the work: a copy of everything, then its deletion.
  await p.goto("/models/team");
  await expect(button(p, "Delete everything from Halvor")).toHaveCount(0);
  await saves(p, "Download everything", /^model-inventory-copy-.*\.zip$/);
  await button(p, "Delete everything from Halvor").click();
  await p.getByLabel("Your name").fill("Example lead");
  await expect(button(p, "Delete everything")).toBeDisabled();
  await p.getByLabel(/^Type /).fill("Example Finance Limited");
  expect(await tidy(p), "the form to delete everything").toBeLessThanOrEqual(0);
  await saves(p, "Delete everything", /^record-of-deletion\.pdf$/);
  await expect(p.getByText("Everything was deleted.")).toBeVisible();
  await saves(p, "Download the record (PDF)", /^record-of-deletion\.pdf$/);
  await p.goto("/models");
  await expect(button(p, "See it filled in, with a made-up lender")).toBeVisible();
  await expect(p.getByText("Loan approval score")).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** What an authenticator app would show, for a key as it is printed on the page. */
function codeFor(key: string, ahead = 0) {
  const bits = [...key.replace(/\s/g, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + ahead));
  const mac = createHmac("sha1", Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

test("the sign-in code: turn it on, sign in with it, make it a rule, and get in without the phone", async ({ page: p, browser }) => {
  await signIn(p, USERS.code);
  await p.goto("/models/team");
  await expect(p.getByRole("heading", { name: "Sign-in code: off", exact: true })).toBeVisible();
  await p.locator("#sign-in-code").getByRole("button", { name: "Turn it on" }).click();
  await p.getByLabel(/^Your password/).fill(PASSWORD);
  await button(p, "Continue").click();
  await expect(p.getByRole("img", { name: /QR code/ })).toBeVisible();
  const key = await p.locator("#sign-in-code .mi-code").innerText();
  await p.setViewportSize({ width: 390, height: 844 });
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  await p.getByLabel(/^Code that the app shows now/).fill(codeFor(key, -1));
  await p.locator("#sign-in-code").getByRole("button", { name: "Turn it on" }).click();
  const kept = p.getByRole("list", { name: "Recovery codes" }).getByRole("listitem");
  await expect(kept).toHaveCount(10);
  const recovery = await kept.allInnerTexts();
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  await saves(p, "Download them", /^halvor-recovery-codes\.txt$/);
  await button(p, "I have kept them").click();
  await expect(p.getByRole("heading", { name: "Sign-in code: on", exact: true })).toBeVisible();
  await expect(p.getByText("10 recovery codes left.")).toBeVisible();
  await p.locator("section", { hasText: "Everyone needs a sign-in code" }).getByRole("button", { name: "Turn it on" }).click();
  await expect(p.getByRole("heading", { name: "Everyone needs a sign-in code: on" })).toBeVisible();

  const enter = async (code: string, phone = true) => {
    const q = await (await browser.newContext()).newPage();
    await q.addInitScript(() => localStorage.setItem("cookie_consent", "essential"));
    await q.goto("/login");
    await q.locator("#email").fill(USERS.code);
    await button(q, /^Continue$/).click();
    await q.locator("#password").fill(PASSWORD);
    await button(q, "Sign in").click();
    await expect(q.getByLabel("Code", { exact: true })).toBeVisible();
    if (!phone) await button(q, "I do not have my phone").click();
    await q.locator("#code").fill(code);
    await button(q, "Sign in").click();
    return q;
  };
  const wrong = await enter("12345");
  await expect(wrong.getByText("That code is wrong or was already used.", { exact: false })).toBeVisible();
  await wrong.goto("/models");
  await wrong.waitForURL(/\/login/);
  const app = await enter(codeFor(key));
  await app.waitForURL((u) => !u.pathname.startsWith("/login"));
  const lost = await enter(recovery[0], false);
  await lost.waitForURL((u) => !u.pathname.startsWith("/login"));
  await lost.goto("/settings");
  await expect(lost.getByText("9 recovery codes left.")).toBeVisible();

  // Someone who joins a team with that rule first has to turn on their own.
  await p.setViewportSize({ width: 1440, height: 1000 });
  // A report as Halvor made it, and the same report with one bit changed.
  await p.goto("/models/gaps");
  const [made] = await Promise.all([p.waitForEvent("download"), button(p, "Board report (PDF)").click()]), bytes = await readFile(await made.path()), other = Buffer.from(bytes);
  other[200] ^= 1;
  await p.goto("/models/team");
  const file = p.getByRole("region", { name: "Check a file" });
  await file.getByLabel("File to check").setInputFiles({ name: "report.pdf", mimeType: "application/pdf", buffer: bytes });
  await expect(file.getByRole("status")).toContainText("This is the file that Halvor made, byte for byte.");
  await file.getByLabel("File to check").setInputFiles({ name: "report.pdf", mimeType: "application/pdf", buffer: other });
  await expect(file.getByRole("status")).toContainText("this is not the file that was signed");
  await button(p, "Add a person").click();
  await p.getByLabel(/^Email they sign in with/).fill(USERS.mate);
  await p.getByLabel(/^What they may do/).selectOption("Editor");
  await button(p, "Make a code").click();
  const invitation = await p.getByRole("region", { name: "People", exact: true }).locator(".mi-code").innerText();
  const mate = await (await browser.newContext()).newPage();
  await signIn(mate, USERS.mate);
  await mate.goto("/models/team");
  await button(mate, "Join a team").click();
  await mate.getByLabel(/^Code/).fill(invitation);
  await button(mate, "Join").click();
  await expect(mate.getByText("Your team needs a sign-in code from everyone.", { exact: false })).toBeVisible();
  await button(mate, "Turn it on").click();
  await mate.getByLabel(/^Your password/).fill(PASSWORD);
  await button(mate, "Continue").click();
  await mate.getByLabel(/^Code that the app shows now/).fill(codeFor(await mate.locator("#sign-in-code .mi-code").innerText()));
  await button(mate, "Turn it on").click();
  await button(mate, "I have kept them").click();
  await expect(mate.getByRole("heading", { name: /^Sign-in code/ })).toHaveCount(0);
  await expect(mate.getByText("Your team needs", { exact: false })).toHaveCount(0);

  await lost.goto("/settings");
  await button(lost, "Turn it off").click();
  await lost.getByLabel(/^Your password/).last().fill(PASSWORD);
  await lost.getByLabel(/^Code from the app/).fill(recovery[1]);
  await lost.locator("#sign-in-code form").getByRole("button", { name: "Turn it off" }).click();
  await expect(lost.getByRole("heading", { name: "Sign-in code: off", exact: true })).toBeVisible();
});

test("RBI points and a timed drill: add an AI agent, fill in what is missing, stop the clock", async ({ page: p }) => {
  await signIn(p, USERS.inventory);
  const errors = watch(p);
  await p.goto("/models/points");
  await p.getByLabel("Model or AI agent").fill("Reminder agent");
  await p.getByLabel("Type", { exact: true }).selectOption("Agentic AI");
  await button(p, "Add it").click();
  const row = p.getByRole("button", { name: /Reminder agent/ });
  await expect(row).toContainText("17 of 22 missing");
  await p.getByLabel("Who may switch it off").fill("Head of collections");
  await p.getByLabel("What happens when it is switched off").fill("Staff call from the same list");
  await button(p, "Save").click();
  await expect(row).toContainText("16 of 22 missing");
  await p.getByRole("link", { name: "a switch-off drill that passed" }).click();
  await expect(p.getByText("Who may switch it off: Head of collections.", { exact: false })).toBeVisible();
  await p.getByLabel(/^Your name/).fill("Risk manager");
  await button(p, "Start the clock").click();
  await expect(p.getByRole("timer")).toHaveText(/^00:0[1-9]$/);
  await p.getByLabel("What just happened").fill("Setting turned off");
  await button(p, "Write it down").click();
  await expect(p.getByText("Setting turned off", { exact: true })).toBeVisible();
  // The clock belongs to the server, so a reload changes nothing.
  await p.reload();
  await button(p, "It has stopped").click();
  for (const ask of ["Is nothing still calling it?", "Did the fallback work?"]) await p.getByRole("group", { name: ask }).getByRole("button", { name: "Yes" }).click();
  await button(p, "Save the record").click();
  const record = p.getByRole("article", { name: "Drill record for Reminder agent" });
  await expect(record.getByText("Passed", { exact: true })).toBeVisible();
  await expect(record).toContainText("Stopped in under a minute, target 15 min");
  for (const width of [390, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    for (const path of ["/models/drills", "/models/points"]) { await p.goto(path); await expect(p.getByText("Reminder agent").filter({ visible: true }).first()).toBeVisible(); expect(await tidy(p)).toBeLessThanOrEqual(0); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}${path.replaceAll("/", "_")}_${width}.png`, fullPage: true }); }
  }
  await row.click();
  await expect(row).toContainText("15 of 22 missing");
  expect(errors).toEqual([]);
});

test("typing that is not saved is never lost without a question, and search finds a model", async ({ page: p }) => {
  await signIn(p, USERS.demo);
  await p.goto("/models/new");
  await p.getByLabel(/^Model ID/).fill("KEEP-1");
  await p.getByLabel(/^Model name/).fill("Collections call score");
  const ask = p.getByRole("alertdialog");
  await p.getByRole("link", { name: /Model inventory/ }).first().click();
  await expect(ask).toBeVisible();
  await button(p, "Keep editing").click();
  await expect(p.getByLabel(/^Model name/)).toHaveValue("Collections call score");
  await p.goBack();
  await expect(ask).toBeVisible();
  await button(p, "Keep editing").click();
  await expect(p.getByLabel(/^Model name/)).toHaveValue("Collections call score");
  await p.locator('button[type="submit"]').click();
  await p.waitForURL(/\/models\/[0-9a-f-]{36}/);
  await expect(ask).toHaveCount(0);
  await p.keyboard.press("Control+k");
  await p.keyboard.type("keep-1 collections");
  await expect(p.getByRole("option", { name: /Collections call score/ })).toBeVisible();
});

test("proof: the detail behind a yes, its file, and an approval before a model goes live", async ({ page: p }) => {
  // An exception may last 12 months at most, so its date is counted from today.
  const ends = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), says = `${Number(ends.slice(8))} ${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[Number(ends.slice(5, 7)) - 1]} ${ends.slice(0, 4)}`;
  await signIn(p, USERS.proof);
  const errors = watch(p, /400/);
  await p.goto("/models/new");
  await p.getByLabel(/^Model ID/).fill("CR-01");
  await p.getByLabel(/^Model name/).fill("Bought credit score");
  await p.getByLabel("Model, rule or unsure?").selectOption("Model");
  await p.getByLabel("Where it came from").selectOption("Vendor");
  await button(p, "Add to the inventory").click();
  await expect(p.getByRole("heading", { name: "Bought credit score" })).toBeVisible();
  const page = p.url();

  // Editing the record is no way round the approval.
  await button(p, "Edit").click();
  await expect(p.locator("#mi-f-status option", { hasText: "Live" })).toHaveCount(0);
  await expect(p.locator("#mi-f-exception_ends_on")).toHaveCount(0);
  await button(p, "Cancel").click();

  // The clauses, then the contract itself.
  await button(p, "Proof").click();
  const contract = p.getByRole("region", { name: "Vendor contract" });
  await button(p, "Write down the clauses").click();
  await contract.getByLabel(/^The contract/).fill("Master agreement, 4 May 2025");
  await contract.getByLabel("Clause on documents").fill("Clause 7.2");
  await contract.getByLabel("Clause on audit rights").fill("Clause 11");
  await contract.getByLabel("Clause on keeping the service running").fill("Clause 15");
  await contract.getByLabel("Clause on leaving").fill("Clause 19");
  await contract.getByLabel("Contract ends on").fill("2030-05-03");
  await contract.getByLabel(/^Your name/).fill("Asha Rao");
  await button(p, "Save").click();
  await expect(contract).toContainText("Written down by Asha Rao");
  await expect(contract).toContainText("3 May 2030");
  await button(p, "Attach the contract").click();
  // A renamed file is refused, and the form keeps what was typed.
  await contract.getByLabel(/^File/).setInputFiles({ name: "contract.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await contract.getByLabel("What it shows").fill("Signed copy");
  await button(p, "Attach the file").click();
  await expect(contract.getByRole("alert")).toContainText("This is not a real .pdf file");
  await contract.getByLabel(/^File/).setInputFiles({ name: "contract.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nsigned\nstartxref\n0\n%%EOF") });
  await button(p, "Attach the file").click();
  await expect(contract).toContainText("added by Asha Rao");
  const [d] = await Promise.all([p.waitForEvent("download"), contract.getByRole("link", { name: "contract.pdf" }).click()]);
  expect((await readFile(await d.path())).toString()).toContain("signed");

  // An exception needs an end date, and the approval keeps what was still open.
  await button(p, "Overview").click();
  const live = p.getByRole("region", { name: "Going live" });
  await expect(live).toContainText("The risk tier is not scored yet. Nothing goes live before a person has approved its tier.");
  await expect(live.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  await tier(p, 1);
  await live.getByRole("button", { name: "Approve", exact: true }).click();
  // Without a validation, plain Live is not possible.
  await live.getByRole("button", { name: "Live", exact: true }).click();
  await expect(live).toContainText("only an exception can be approved");
  await live.getByRole("button", { name: "Live with exception" }).click();
  await expect(live).toContainText("Still open if it is live today");
  await live.getByLabel(/^Your name/).fill("Ravi Menon");
  await live.getByLabel(/^Decided by/).fill("Model risk committee");
  await live.getByLabel(/^Number of the minute/).fill("14/2026");
  await live.getByLabel(/^Date of their decision/).fill(new Date(Date.now() - 864e5).toISOString().slice(0, 10));
  await live.getByLabel(/^Why/).fill("Pilot with 200 loans");
  await expect(button(p, "Approve the exception")).toBeDisabled();
  await live.getByLabel(/exception ends on/).fill(ends);
  await expect(button(p, "Approve the exception")).toBeDisabled();
  await live.getByLabel(/^Controls until then/).fill("An officer reads each refusal");
  await button(p, "Approve the exception").click();
  await expect(live).toContainText(`Ravi Menon approved it to go live with exception until ${says}`);
  await expect(live).toContainText(/Decided by Model risk committee on .*, minute 14\/2026\./);
  await expect(live).toContainText("Controls until then: An officer reads each refusal.");

  // The approval was for this version. Another one needs a new look, on the page and in the list of work.
  await button(p, "Edit").click();
  await p.locator("#mi-f-version").fill("2.0");
  await button(p, "Save").click();
  await expect(live).toContainText("Changed since it was approved");
  await p.getByRole("link", { name: /Waiting for me/ }).first().click();
  await p.getByRole("link", { name: /It changed after it was approved/ }).click();
  await expect(p.locator("#mi-live-h")).toBeFocused();
  await live.getByRole("button", { name: "Approve again" }).click();
  await live.getByLabel(/^Your name/).fill("Ravi Menon");
  await live.getByLabel(/^Why/).fill("Version 2.0 gives the same answers");
  await live.getByLabel(/^The committee has not decided yet/).check();
  await live.getByLabel(/exception ends on/).fill(ends);
  await live.getByLabel(/^Controls until then/).fill("An officer reads each refusal");
  await button(p, "Approve the exception").click();
  await expect(live).not.toContainText("Changed since it was approved");
  await expect(live).toContainText("Ravi Menon approved it before the committee decided.");
  await live.getByRole("button", { name: "Add the committee's decision" }).click();
  await live.getByLabel(/^Decided by/).fill("Model risk committee");
  await live.getByLabel(/^Date of their decision/).fill(new Date(Date.now() - 864e5).toISOString().slice(0, 10));
  await live.getByLabel(/^Number of the minute/).fill("15/2026");
  await live.getByLabel(/^Your name/).fill("Ravi Menon");
  await live.getByLabel(/^What they decided/).fill("Agreed as it stands");
  await button(p, "Add their decision").click();
  await expect(live).toContainText("The committee decided after the approval. Ravi Menon wrote it down");
  await expect(live).not.toContainText("before the committee decided");
  await live.getByRole("link", { name: "Earlier approvals, 1" }).click();
  await expect(live).toContainText("Pilot with 200 loans");
  await button(p, "History").click();
  await expect(p.getByText(`Ravi Menon approved it to go live with exception, until ${says}.`)).toHaveCount(2);
  await expect(p.getByText("Asha Rao attached a file: contract.pdf.")).toBeVisible();

  // From a point of the guidance to the clause, the file and the name.
  await p.goto("/models/points");
  await p.getByRole("button", { name: /Bought credit score/ }).click();
  await button(p, /audit rights, a service that keeps running and a way out/).click();
  await expect(p.getByRole("region", { name: "Proof" })).toContainText("Audit: Clause 11");
  await expect(p.getByRole("region", { name: "Proof" }).getByRole("link", { name: "contract.pdf" })).toBeVisible();
  await p.getByRole("navigation", { name: "RBI check" }).getByRole("link", { name: "Whole company" }).click();
  await p.getByRole("button", { name: /audit rights for you and the supervisor/ }).click();
  await expect(p.getByRole("region", { name: "Proof" })).toContainText("Audit: Clause 11");
  await button(p, "Attach a file for the whole company").click();
  await p.getByRole("region", { name: "Proof" }).getByLabel(/^File/).setInputFiles({ name: "minutes.txt", mimeType: "text/plain", buffer: Buffer.from("Committee minutes") });
  await button(p, "Attach the file").click();
  await expect(p.getByRole("region", { name: "Proof" }).getByRole("link", { name: "minutes.txt" })).toBeVisible();
  await saves(p, "RBI evidence report (PDF)", /\.pdf$/);

  // Taken back: the bytes go, the line and the reason stay.
  await p.goto(`${page}?tab=proof`);
  await contract.getByRole("button", { name: "Take back" }).click();
  await contract.getByLabel(/^Why/).fill("Wrong version");
  await button(p, "Take the file back").click();
  await expect(contract).toContainText("Taken back by Ravi Menon");
  await expect(contract.getByRole("link", { name: "contract.pdf" })).toHaveCount(0);
  await p.setViewportSize({ width: 390, height: 900 });
  for (const path of [page, `${page}?tab=proof`, "/models/gaps", "/models/points"]) { await p.goto(path); await expect(p.getByText("Loading…")).toHaveCount(0); expect(await tidy(p), path).toBeLessThanOrEqual(0); }
  expect(errors).toEqual([]);
});

test("a lender's own list: match its words, keep the receipt, join one person's names, and record the Board's policy", async ({ page: p }) => {
  await signIn(p, USERS.list);
  const errors = watch(p, /400 \(Bad Request\)/);
  const list = ["Ref,Model,Kind of thing,Stage,Tier,Owner", "S-1,Retail scorecard,Model,Prod,1,Priya Nair", "S-2,Bounce prediction,Model,Hypercare,2,P. Nair", "S-3,Pincode block list,Rules,Prod,3,Arun Das"].join("\n");
  // A file chosen before the page has woken up would not be seen.
  await p.goto("/models/import", { waitUntil: "networkidle" });
  await p.getByLabel("File to import").setInputFiles({ name: "our models.csv", mimeType: "text/csv", buffer: Buffer.from(list) });
  await expect(p.getByRole("heading", { name: "Match your columns" })).toBeVisible();
  await p.getByLabel(/^Kind of thing/).selectOption("kind");
  await expect(p.getByLabel(/^Tier/).first()).toHaveValue("claimed_tier");
  // "Prod" is known. "Hypercare" is their own word.
  const stage = p.getByRole("group", { name: "What the words in Stage mean" });
  await expect(stage.getByLabel(/Prod/)).toHaveValue("Live");
  await stage.getByLabel(/Hypercare/).selectOption("In validation");
  await button(p, "Check the result").click();
  await expect(p.getByText("3 new models", { exact: false })).toBeVisible();
  await expect(p.getByText("High in your own list", { exact: false })).toBeVisible();
  // What the list leaves out is suggested from the words of the row, and counts once a person takes it over.
  const say = p.getByRole("region", { name: /^Say what these 3 rows are/ });
  await expect(say).toContainText('Suggested from "scorecard" in the name');
  await button(p, /^Fill in the suggestions for/).click();
  await expect(say.getByLabel("How it works, Retail scorecard")).toHaveValue("Statistical");
  await expect(button(p, "Save these changes")).toBeDisabled();
  await say.getByLabel("Who built it, Retail scorecard").selectOption("In-house");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/say-what.png`, fullPage: true });
  await button(p, "Use these answers").click();
  await expect(say).toContainText("are part of this import");
  await p.setViewportSize({ width: 390, height: 900 });
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/say-what-phone.png`, fullPage: true });
  await p.setViewportSize({ width: 1280, height: 900 });
  await button(p, "Save these changes").click();
  await expect(p.getByRole("heading", { name: "Import saved" })).toBeVisible();
  const [receipt] = await Promise.all([p.waitForEvent("download"), button(p, "Download the receipt (CSV)").first().click()]);
  const csv = await readFile((await receipt.path())!, "utf8");
  expect(csv).toContain("Added,,2,S-1,Retail scorecard,Tier in your own list,,High");
  expect(csv).toContain("Answered on the screen,,2,S-1,Retail scorecard,Where it came from,,In-house");
  await expect(p.getByRole("region", { name: "Earlier imports" })).toContainText("our models.csv");

  // The list comes back with a name spelled another way and new IDs. A person says which rows are entries that are here.
  await button(p, "Import another file").click();
  await p.getByLabel("File to import").setInputFiles({ name: "our models 2.csv", mimeType: "text/csv", buffer: Buffer.from(["Model ID,Model name,Owner", "R-1,Retail score-card,Priya Nair", "R-2,Bounce predictions,P. Nair", "R-3,Tractor pricing,Arun Das"].join("\n")) });
  await expect(p.getByRole("heading", { name: /Check before saving|Match your columns/ })).toBeVisible();
  if (await button(p, "Check the result").count()) await button(p, "Check the result").click();
  const twin = p.getByRole("region", { name: "Do you have these 2 already?" });
  await expect(twin).toContainText("2 rows still to answer");
  await expect(button(p, "Save these changes")).toBeDisabled();
  await twin.getByLabel("This row is, Retail score-card").selectOption({ label: "The same as S-1, Retail scorecard" });
  await expect(twin).toContainText("1 row still to answer");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/same-as.png`, fullPage: true });
  await p.setViewportSize({ width: 390, height: 900 });
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/same-as-phone.png`, fullPage: true });
  await p.setViewportSize({ width: 1280, height: 900 });
  await twin.getByLabel("This row is, Bounce predictions").selectOption("new");
  await expect(twin).toContainText("All answered");
  await expect(p.getByText("2 new models, 1 model to update", { exact: false })).toBeVisible();

  // One person, typed in two ways.
  await p.goto("/models/reviews");
  await button(p, "By person").click();
  const same = p.getByRole("region", { name: "Is this one person?" });
  await expect(same).toContainText("P. Nair");
  await same.getByRole("button", { name: "Use Priya Nair" }).click();
  await expect(p.getByText("Priya Nair is now the name on 1 more model.")).toBeVisible();

  // What the Board approved, and what changed in Halvor since.
  await p.goto("/models/settings#policy");
  const policy = p.getByRole("region", { name: /model risk policy/ });
  await button(p, "Record the policy").click();
  await policy.getByLabel(/^Version/).fill("1.0");
  await policy.getByLabel(/^Approved on/).fill("2026-11-12");
  await policy.getByLabel(/^Approved by/).fill("Board of directors");
  await policy.getByLabel(/^Number of the minute/).fill("7(b)");
  await policy.getByLabel(/^Your name/).fill("Asha Rao");
  await policy.locator('button[type="submit"]').click();
  await expect(policy).toContainText("Version 1.0, approved on 12 Nov 2026 by Board of directors. Minute: 7(b).");
  await policy.getByRole("button", { name: "Attach the signed policy" }).click();
  await policy.getByLabel(/^File/).setInputFiles({ name: "policy.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nsigned\nstartxref\n0\n%%EOF") });
  await button(p, "Attach the file").click();
  await expect(policy.getByRole("link", { name: "policy.pdf" })).toBeVisible();
  await p.getByLabel("High from").fill("70");
  await button(p, "Save settings").click();
  // Fewer models would count as High, so the reason is asked for before anything changes.
  await p.getByLabel(/^Why it is changed/).fill("The Board sees the new cut-off in December");
  await button(p, "Save settings").click();
  await expect(policy).toContainText("Your policy says High from 60. Halvor is set to 70.");
  await p.goto("/models/waiting");
  await p.getByRole("link", { name: /Your policy and the settings in Halvor are not the same/ }).click();
  await expect(policy).toBeVisible();

  // The paper for the meeting, and one requirement opened by its address.
  await p.goto("/models/waiting");
  await saves(p, "Decisions for the meeting (PDF)", /^decisions-for-the-meeting-.*\.pdf$/);
  await p.goto("/models/gaps#policy");
  await expect(p.locator("#mi-gap-policy")).toContainText("Policy version 1.0, approved on 12 Nov 2026");
  await expect(p.getByRole("region", { name: "What an inspector will ask about" })).toBeVisible();
  for (const width of [390, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    for (const path of ["/models/waiting", "/models/import", "/models/settings", "/models/gaps"]) { await p.goto(path); await expect(p.getByText("Loading…")).toHaveCount(0); expect(await tidy(p), path).toBeLessThanOrEqual(0); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}${path.replaceAll("/", "_")}_${width}.png` }); }
  }
  expect(errors).toEqual([]);
});

test("what to do first, one page for the CEO, a score file with codes in it, and conditions with an owner", async ({ page: p }) => {
  await signIn(p, USERS.first);
  const errors = watch(p, /status of 400/);
  await p.goto("/models");
  await button(p, "See it filled in, with a made-up lender").click();
  const first = p.getByRole("region", { name: "Do this first" });
  await expect(first.getByRole("listitem")).toHaveCount(3);
  await button(p, /^Show \d more$/).click();
  await expect(first.getByRole("listitem")).toHaveCount(5);
  await saves(p, "One page for your CEO (PDF)", /^where-we-stand-.*\.pdf$/);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-first.png") });

  // On a phone the buttons of the tour stay in sight, also at the end of a long page.
  await p.setViewportSize({ width: 390, height: 800 });
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(button(p, "Next")).toBeInViewport();
  expect(await tidy(p)).toBeLessThanOrEqual(0);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-first-phone.png") });
  await p.setViewportSize({ width: 1280, height: 900 });

  // The first step leads to where it is done.
  await first.getByRole("link").first().click();
  await expect(p).not.toHaveURL(/\/models$/);

  // 40 customers with no score are in the file as -1. Halvor asks, and does not decide alone.
  await p.goto("/models?q=FR-01");
  await p.locator("a.mi-tr").first().click();
  await p.getByRole("navigation", { name: "This model" }).getByRole("button", { name: /^Performance/ }).click();
  const add = p.getByRole("button", { name: /^(Check new scores|Add a reference sample)$/ });
  await add.click();
  const rows = Array.from({ length: 900 }, (_, i) => `${i < 40 ? -1 : 500 + ((i * 37) % 300)},${i % 9 === 0 ? 1 : 0}`);
  await p.locator('input[type="file"]').first().setInputFiles({ name: "scores.csv", mimeType: "text/csv", buffer: Buffer.from(`score,went_bad\n${rows.join("\n")}`) });
  await p.getByLabel(/^Name of this sample/).fill("With codes");
  await p.getByLabel(/^Last date in the data/).fill("2026-06-30");
  await p.getByLabel(/^What counts as a bad loan/).fill("90 days late within 12 months");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  if (await p.getByLabel(/^A higher score means/).count()) await p.getByLabel(/^A higher score means/).selectOption("A safer customer");
  const run = p.getByRole("button", { name: /^(Run the check|Save as the reference)$/ });
  await run.click();
  await expect(p.getByText(/^40 rows have the score -1/)).toBeVisible();
  await expect(p.getByLabel("These numbers are real scores. Count them.")).toBeVisible();
  await p.getByLabel(/^Codes that mean no score/).fill("-1");
  await run.click();
  await expect(p.getByRole("cell", { name: /^With codes/ })).toBeVisible();

  // A condition needs somebody who puts it right and a date.
  await button(p, /^Validation/).first().click();
  await button(p, "Record a validation").click();
  await p.getByLabel(/^Outcome/).selectOption("Fit with conditions");
  await p.getByLabel(/^Why it was validated/).selectOption({ index: 1 });
  await p.getByLabel(/^Validator/).fill("Example validator");
  await p.getByLabel(/^What was checked/).fill("Read the scores of the last half year again");
  await button(p, "Yes").click();
  await button(p, "Add a finding").click();
  const one = p.getByRole("group", { name: "Finding 1" });
  await one.getByLabel(/^Finding 1/).fill("Customers with no score are treated as risky");
  const record = button(p, "Record the validation");
  await expect(record).toBeDisabled();
  await one.getByLabel(/^Owner/).fill("Example owner");
  await one.getByLabel(/^Fix by/).fill("2031-03-31");
  await p.getByLabel(/^Performance check, With codes/).check();
  await record.click();
  await p.getByRole("listitem").filter({ hasText: "Read the scores of the last half year again" }).getByRole("link", { name: "Written report" }).click();
  await expect(p.getByRole("region", { name: "What this report does not hold yet" })).toBeVisible();
  await button(p, "Show the numbers").click();
  await expect(p.getByRole("table", { name: "By score, riskiest first" })).toBeVisible();
  await expect(p.getByText(/^A bad loan here means: 90 days late/)).toBeVisible();
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-word.png"), fullPage: true });
  await saves(p, "Download (Word)", /^validation-report-.*\.docx$/);
  expect(errors).toEqual([]);
});

test("many at once: what already runs, the scores, and one owner for every requirement", async ({ page: p }) => {
  await signIn(p, USERS.many);
  const errors = watch(p);
  await p.goto("/models/start");
  for (const name of [/^Loan application score/, /^Application fraud score/, /^Credit policy rules/]) await p.getByLabel(name).check();
  await button(p, "Add to the inventory").click();
  await p.getByRole("link", { name: "Say which already run" }).click();
  await expect(p.getByRole("heading", { name: "3 entries to answer" })).toBeVisible();
  await p.getByRole("group", { name: "Application fraud score: is it in use" }).getByRole("button", { name: "Not yet" }).click();
  await button(p, "The rest all run today").click();
  const loan = p.getByRole("listitem").filter({ hasText: "Loan application score" });
  await loan.getByLabel("In use since").fill("2025-04-01");
  await loan.getByLabel("Owner").fill("Example owner");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-in-use.png"), fullPage: true });
  await button(p, "Save 3 answers").click();
  await expect(p.getByText("2 entries now show as live, 1 entry is not in use.")).toBeVisible();

  await p.getByRole("link", { name: "Score the models" }).click();
  for (let i = 1; i <= 11; i++) {
    await expect(p.getByText(new RegExp(`^Question ${i} of 11`))).toBeVisible();
    await p.getByRole("group", { name: /: Loan application score$/ }).getByRole("button").nth(2).click();
    await p.getByRole("button", { name: /^The rest are 1, / }).click();
    if (i === 3) {
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-scoring.png"), fullPage: true });
      // A reload keeps what was chosen.
      await p.reload();
      await expect(p.getByRole("group", { name: /: Loan application score$/ }).getByRole("button").nth(2)).toHaveAttribute("aria-pressed", "true");
      for (let k = 1; k < 3; k++) await button(p, "Next question").click();
    }
    await button(p, i === 11 ? "See the result" : "Next question").click();
  }
  await expect(p.getByText("100 of 100")).toBeVisible();
  await button(p, "Save 2 scores").click();
  await expect(p.getByText(/^2 models scored\. Nothing is left to score\./)).toBeVisible();

  // Each point to fix opens the place that fixes it.
  await p.goto("/models");
  await p.getByRole("link", { name: /^Loan application score/ }).click();
  const fix = (name: string) => p.getByRole("complementary").getByRole("button", { name, exact: true });
  await fix("No fallback").click();
  await expect(p.getByLabel("What happens when it is switched off")).toBeFocused();
  await button(p, "Cancel").click();
  await fix("Tier not approved by the risk team").click();
  await expect(p.getByLabel("Who is deciding")).toBeVisible();

  // A finding is made softer only with a name and a reason.
  await p.getByRole("navigation", { name: "This model" }).getByRole("button", { name: /^Validation/ }).click();
  await button(p, "Raise a finding").click();
  await p.getByLabel(/^What is wrong/).fill("Income is not checked");
  await p.getByLabel(/^Where it came from/).selectOption("Audit");
  await p.getByLabel(/^Severity/).selectOption("High");
  await p.getByLabel(/^Raised by/).fill("Internal audit");
  await button(p, "Raise it").click();
  await button(p, "Edit").click();
  await expect(p.getByLabel(/^Why it is less serious/)).toHaveCount(0);
  await p.getByLabel(/^Severity/).selectOption("Low");
  await expect(button(p, "Save")).toBeDisabled();
  await p.getByLabel(/^Why it is less serious/).fill("Only forty loans are touched");
  await button(p, "Save").click();
  await expect(button(p, "Save")).toHaveCount(0);

  // Names, tiers and going live for several models at once, each with its own line in the history.
  await p.goto("/models");
  await p.getByRole("link", { name: "Change several at once" }).click();
  await p.getByRole("checkbox", { name: /^Application fraud score/ }).check();
  await p.getByLabel(/^Validator/).fill("Example validator");
  await button(p, "Change 1 entry").click();
  await expect(p.getByText("1 entry changed.")).toBeVisible();
  await button(p, "Approve tiers").click();
  await button(p, "Tick all").click();
  await p.getByLabel(/^Why/).fill("Seen in the risk committee");
  await button(p, "Approve 2 tiers").click();
  await expect(p.getByText("2 tiers approved.")).toBeVisible();
  await button(p, "Going live").click();
  await button(p, "Tick all").click();
  await expect(p.getByText(/^Still open: /)).toBeVisible();
  await expect(button(p, "Approve 1 model")).toBeDisabled();
  await p.getByLabel(/^The exception ends on/).fill(new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10));
  await p.getByLabel(/^Decided by/).fill("Risk committee");
  await p.getByLabel(/^Date of their decision/).fill(new Date(Date.now() - 864e5).toISOString().slice(0, 10));
  await p.getByLabel(/^Number of the minute/).fill("14/3");
  await p.getByLabel(/^Controls until then/).fill("A person checks each refusal");
  await p.getByLabel(/^Why/).fill("It ran before Halvor came");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(".png", "-several.png"), fullPage: true });
  await button(p, "Approve 1 model").click();
  await expect(p.getByText("1 model approved.")).toBeVisible();
  await expect(p.getByText("No model waits for a decision on going live.")).toBeVisible();

  await p.goto("/models/gaps");
  await button(p, "Set one owner and date for all without one").click();
  const all = p.getByRole("region", { name: "One owner and date" });
  await all.getByLabel(/^Owner/).fill("Example owner");
  await all.getByLabel(/^Due date/).fill("2031-03-31");
  await button(p, "Set them").click();
  await expect(p.getByRole("button", { name: /^No owner 0$/ })).toBeVisible();

  // Saving one requirement brings the place on the page back to its line, and says so.
  const line = p.locator("#mi-gap-policy");
  await line.locator("button").first().click();
  await line.getByLabel(/^Owner/).fill("Chief Risk Officer");
  await line.getByRole("button", { name: "Save", exact: true }).click();
  await expect(line.locator("button").first()).toBeFocused();
  await expect(line.getByRole("status")).toHaveText("Saved");
  await expect(p).toHaveTitle("RBI check · Halvor");

  await p.goto("/models/settings");
  await expect(p.getByText("Nobody has confirmed these numbers yet.")).toBeVisible();
  await button(p, "Save settings").click();
  await expect(p.getByText("Nobody has confirmed these numbers yet.")).toHaveCount(0);
  await p.goto("/models/compare");
  await expect(p.getByRole("row", { name: /^In numbers/ })).toHaveCSS("text-decoration-line", "none");
  expect(errors).toEqual([]);
});

test("deep tests: put in the approved points, find the scores that differ, and compare two runs of a vendor's model", async ({ page: p }) => {
  await signIn(p, USERS.many);
  // Halvor asks whether a high score is safe before it can read the table, so that one answer is a refusal.
  const errors = watch(p, /400 \(Bad Request\)/);
  await p.goto("/models/new");
  await p.getByLabel(/Model ID/).fill("DT-1");
  await p.getByLabel(/Model name/).fill("Two-wheeler scorecard");
  await p.getByLabel("Model, rule or unsure?").selectOption("Model");
  await button(p, "Add to the inventory").click();
  await expect(p.getByRole("heading", { name: "Two-wheeler scorecard" })).toBeVisible();
  await button(p, "Deep tests").click();
  await button(p, "Run it: Score replay").click();
  await expect(p.getByText(/put that table in first/)).toBeVisible();
  await button(p, "Close").click();

  await button(p, "Put in the points table").click();
  const table = "characteristic,from,to,values,points\nbase points,,,,300\ncut-off,,,,350\nbureau_score,,,blank,30\nbureau_score,,700,,20\nbureau_score,700,,,80\nhome,,,Owned,20\nhome,,,anything else,0";
  await p.getByLabel(/^Points table/).setInputFiles({ name: "points.csv", mimeType: "text/csv", buffer: Buffer.from(table) });
  await p.getByLabel(/^Does a higher score/).selectOption("Yes");
  await expect(p.getByRole("cell", { name: "below 700" })).toBeVisible();
  await p.getByLabel(/^Version/).fill("2.1");
  await p.getByLabel(/^Approved by/).fill("Risk committee");
  await p.getByLabel(/^Approved on/).fill("2025-11-03");
  await button(p, "Save the points table").click();
  await expect(p.getByText(/^Version 2\.1, approved by Risk committee/)).toBeVisible();
  await button(p, "Add up one loan").click();
  await p.getByRole("textbox", { name: "home" }).fill("Owned");
  await button(p, "Add it up").click();
  await expect(p.getByText("Score 350, passes the cut-off of 350.")).toBeVisible();
  await button(p, "Close").click();

  // From 1 April the live system gives nothing for a blank bureau score.
  const live = ["Live scores of the first eight months", "loan_id,scored_on,bureau_score,home,score"];
  for (let i = 0; i < 400; i++) {
    const month = 1 + Math.floor(i / 50), bureau = i % 4 === 0 ? "" : 640 + (i % 120), home = i % 3 ? "Owned" : "Rented";
    live.push([`L${i}`, `2026-0${month}-15`, bureau === "" ? "-1" : bureau, home, 300 + (bureau === "" ? (month < 4 ? 30 : 0) : bureau < 700 ? 20 : 80) + (home === "Owned" ? 20 : 0)].join(","));
  }
  await button(p, "Run it: Score replay").click();
  await p.getByLabel(/^Live scores/).setInputFiles({ name: "live.csv", mimeType: "text/csv", buffer: Buffer.from(live.join("\n")) });
  await expect(p.getByLabel(/^Last date in the data/)).toHaveValue("2026-08-15");
  await expect(p.getByText(/1 line above the headings left out/)).toBeVisible();
  await p.getByLabel(/^Name of this data/).fill("January to August 2026");
  await p.getByLabel(/^Your name/).fill("Example analyst");
  // Whether -1 is a blank changes the result, so a person has to say it.
  await expect(button(p, "Run the test")).toBeDisabled();
  await p.getByLabel(/^-1 in bureau_score, 100 rows/).selectOption("It means blank");
  await p.getByLabel(/^Input/).selectOption("home");
  await p.getByLabel(/^Row of the points table/).selectOption("Owned");
  await button(p, "Run the test").click();
  const replay = p.getByRole("region", { name: "Result: Score replay" });
  await expect(replay.getByText("Something was found")).toBeVisible();
  await expect(replay.locator(".mi-says")).toContainText("When bureau_score is blank, the live score is 30 points too low since 15-04-2026");
  await expect(replay.getByText(/^Answered before the run: -1 in "bureau_score" means blank/)).toBeVisible();
  await expect(replay.getByText(/^The rule you asked about: home is Owned/)).toContainText("The rule does not fit");
  const list = p.waitForEvent("download");
  await button(p, "List the loans that differ").click();
  expect((await readFile(await (await list).path())).toString()).toContain("L152");
  const pdf = p.waitForEvent("download");
  await button(p, "Download the report").click();
  expect((await pdf).suggestedFilename()).toMatch(/^replay-DT-1/);
  await expect(p.getByRole("heading", { name: /suggested finding/ })).toBeVisible();

  const cases = (late: boolean) => ["case_id,age,device,fraud_score", ...Array.from({ length: 300 }, (_, i) => { const web = i % 3 === 0; return `T${i},${20 + (i % 50)},${web ? "Web" : "App"},${500 + (i % 50) * 4 - (late && web ? 60 : 0)}`; })].join("\n");
  await button(p, "Run it: Same cases, sent again").click();
  await p.getByLabel(/^The same cases/).setInputFiles([["june.csv", false], ["september.csv", true]].map(([name, late]) => ({ name: name as string, mimeType: "text/csv", buffer: Buffer.from(cases(late as boolean)) })));
  await p.getByLabel("File 1 was sent on").fill("2026-06-01");
  await p.getByLabel("File 2 was sent on").fill("2026-09-01");
  await p.getByLabel(/^Name of this data/).fill("Fraud score");
  await button(p, "Run the test").click();
  await expect(p.getByRole("region", { name: "Result: Same cases, sent again" }).locator(".mi-says")).toContainText(/100 of 300/);
  expect(await tidy(p)).toBe(0);
  await p.setViewportSize({ width: 390, height: 844 });
  expect(await tidy(p), "fits a phone").toBe(0);
  await button(p, "Run it: Marked answers").click();
  await p.getByLabel(/^Marked answers \(CSV\)/).setInputFiles({ name: "answers.csv", mimeType: "text/csv", buffer: Buffer.from(["no,mark,kind", ...Array.from({ length: 80 }, (_, i) => `${i + 1},${i < 12 ? "made up" : "right"},${i % 2 ? "fees" : "traps"}`)].join("\n")) });
  await p.getByLabel(/^Name of this data/).fill("Chat tool, December");
  await p.getByLabel(/^Last date in the data/).fill("2026-12-01");
  await button(p, "Run the test").click();
  await expect(p.getByRole("region", { name: "Result: Marked answers" }).locator(".mi-says")).toContainText("12 of 80 answers were made up (15%)");
  expect(await tidy(p), "fits a phone").toBe(0);
  await button(p, "History").click();
  await expect(p.getByText(/ran a deep test, "Score replay"/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("early warnings: loans by quarter, a loss in rupees, an answer to a customer, and a model that is retired", async ({ page: p }) => {
  await signIn(p, USERS.early);
  const errors = watch(p, /status of 40[039]/);
  await p.goto("/models");
  await button(p, "See it filled in, with a made-up lender").click();
  await expect(p.getByRole("region", { name: "Do this first" })).toBeVisible();
  await p.goto("/models?q=FR-01");
  await p.locator("a.mi-tr").first().click();
  const tab = (name: RegExp) => p.getByRole("navigation", { name: "This model" }).getByRole("button", { name }).click();

  // A new reference with dates, decisions and one input, then newer loans against it.
  let seed = 7;
  const dice = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const loans = (n: number, year: number, gone: number) => Array.from({ length: n }, (_, i) => { const m = (i % 12) + 1, bad = dice() < 0.12, on = `${year}-${String(m).padStart(2, "0")}-10`; return [`${year}-${i}`, Math.round(300 + dice() * 600), i % 5 ? "Approved" : "Refused", on, i % 5 && bad ? `${m > 8 ? year + 1 : year}-${String(((m + 3) % 12) + 1).padStart(2, "0")}-20` : "", i % 5 && bad ? 1 : 0, dice() < gone ? "" : Math.round(20000 + dice() * 40000)].join(","); });
  const file = (rows: string[]) => ({ name: "loans.csv", mimeType: "text/csv", buffer: Buffer.from(`loan_id,score,decision,given_on,bad_on,went_bad,income\n${rows.join("\n")}`) });
  const fill = async (label: string, upTo: string) => {
    for (const [l, v] of [[/^Column with the score/, "score"], [/^Column with the outcome/, "went_bad"], [/^Column with the loan number/, "loan_id"], [/^Column with the decision/, "decision"], [/^Column with the day the loan was given/, "given_on"], [/^Column with the day it went bad/, "bad_on"]] as const) await p.getByLabel(l).selectOption(v);
    await p.getByLabel(/^Bad within how many months/).fill("6");
    await p.getByLabel(/^Name of this sample/).fill(label);
    await p.getByLabel(/^Last date in the data/).fill(upTo);
    await p.getByLabel(/^Your name/).fill("Example analyst");
  };
  await tab(/^Performance/);
  await p.getByRole("button", { name: /^(New reference|Add a reference sample)$/ }).click();
  await p.locator('input[type="file"]').first().setInputFiles(file(loans(3000, 2023, 0.01)));
  await button(p, "Add dates, decisions and inputs").click();
  await fill("Loans of 2023", "2024-12-31");
  await p.getByLabel(/^A higher score means/).selectOption("A riskier customer");
  await p.getByRole("group", { name: /^What goes into the score/ }).getByLabel("income", { exact: true }).check();
  const why = p.getByLabel(/^Why another reference takes its place/);
  if (await why.count()) await why.fill("The model was built again on the loans of 2023");
  const save = async (name: string) => { await button(p, name).click(); const sure = p.getByLabel("The column and the direction are right. Save it as it is."); await expect(sure.or(p.getByRole("cell", { name: /^Loans of/ }).first())).toBeVisible(); if (await sure.isVisible()) { await sure.check(); await button(p, name).click(); } };
  await save("Save as the reference");
  await expect(p.getByRole("cell", { name: /^Loans of 2023/ })).toBeVisible();
  await button(p, "Check new scores").click();
  await p.locator('input[type="file"]').first().setInputFiles(file(loans(2400, 2025, 0.4)));
  // The columns the reference used are filled in already.
  await expect(p.getByLabel(/^Column with the loan number/)).toHaveValue("loan_id");
  await fill("Loans of 2025", new Date().toISOString().slice(0, 10));
  await button(p, "Run the check").click();
  await expect(p.getByRole("table", { name: "Went bad, by when the loan was given" })).toBeVisible();
  await expect(p.getByRole("table", { name: "What goes into the score" })).toContainText("Look at the feed");
  await expect(p.getByText(/people were refused/)).toBeVisible();
  await p.setViewportSize({ width: 390, height: 800 }); expect(await tidy(p)).toBeLessThanOrEqual(0); await p.setViewportSize({ width: 1280, height: 900 });
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/early-performance.png`, fullPage: true });

  // A complaint with a day for the answer, then what it cost.
  await tab(/^Incidents/);
  await button(p, "Record an incident").click();
  await p.getByLabel(/^What happened/).fill("Refused by mistake");
  await p.getByLabel(/^What kind it was/).selectOption("Customer complaint");
  await p.getByLabel(/^Severity/).selectOption("Low");
  await p.getByLabel(/^Happened on/).fill("2026-06-01"); await p.getByLabel(/^Noticed on/).fill("2026-06-02");
  await p.getByLabel("Complaint number").fill("C-77"); await p.getByLabel(/^An answer is due on/).fill("2026-06-20");
  await p.getByLabel(/^Reported by/).fill("Example analyst");
  await button(p, "Record it").click();
  const one = p.getByRole("article", { name: "Refused by mistake" });
  await expect(one).toContainText("An answer was due on 20 Jun 2026");
  await one.getByRole("button", { name: "The customer was answered" }).click();
  await one.getByLabel(/^What the customer was told/).fill("We looked again and approved it"); await one.getByLabel(/^Your name/).fill("Example analyst");
  await one.getByRole("button", { name: "Record the answer" }).click();
  await expect(one).not.toContainText("An answer was due on");
  await one.getByRole("button", { name: "Add the loss" }).click();
  await one.getByLabel(/^Loss so far, in rupees/).fill("1,25,000"); await one.getByLabel(/^What the loss was/).fill("The refund and the interest");
  await one.getByRole("button", { name: "Record the loss" }).click();
  await expect(one).toContainText("Loss ₹1,25,000");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/early-incident.png`, fullPage: true });

  // Somebody at a branch reports a problem. The answer makes it an incident.
  const users = p.getByRole("region", { name: "For the people who use it" });
  const [page] = await Promise.all([p.waitForEvent("download"), users.getByRole("button", { name: "Download the page" }).click()]);
  expect(page.suggestedFilename()).toMatch(/^for-users-.*\.pdf$/);
  await users.getByRole("button", { name: "Report a problem" }).click();
  await users.getByLabel(/^What looks wrong/).fill("The same score for everybody since the morning"); await users.getByLabel(/^Your name/).fill("Example officer");
  await users.getByRole("button", { name: "Report it" }).click();
  await expect(users.getByRole("status")).toContainText("It waits for");
  const said = p.getByRole("region", { name: "1 reported by users, without an answer" });
  await said.getByRole("button", { name: "It is an incident" }).click();
  await said.getByLabel(/^What you know so far/).fill("The bureau feed stopped"); await said.getByLabel(/^What kind it was/).selectOption("Wrong results"); await said.getByLabel(/^Severity/).selectOption("Medium"); await said.getByLabel(/^Your name/).fill("Example analyst");
  await said.getByRole("button", { name: "Record the incident" }).click();
  await expect(p.getByRole("article", { name: "The same score for everybody since the morning" })).toBeVisible();
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/early-users.png`, fullPage: true });

  // Out of use for good, with a reason.
  await tab(/^Proof/);
  const gone = p.getByRole("region", { name: "Taking it out of use for good" });
  await gone.getByRole("button", { name: "Take it out of use" }).click();
  await gone.getByLabel(/^Out of use since/).fill("2026-07-01"); await gone.getByLabel(/^Approved by/).fill("Risk committee");
  await gone.getByLabel(/^Why/).fill("A new score took over"); await gone.getByLabel(/^How you know that nothing still uses it/).fill("No call in the log for 60 days"); await gone.getByLabel(/^Your name/).fill("Example analyst");
  await gone.getByRole("button", { name: "Take it out of use for good" }).click();
  await expect(gone).toContainText("Risk committee");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/early-proof.png`, fullPage: true });

  // What the points mean here, and the last quarter in one press.
  await p.goto("/models/settings");
  await button(p, "Write it down").first().click();
  await expect(p.getByText(/^Written down for|^Optional\. One person/)).toBeVisible();
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/early-settings.png`, fullPage: true });
  await p.goto("/models/as-of");
  const [book] = await Promise.all([p.waitForEvent("download"), button(p, "Download the history (Excel)").click()]);
  expect(book.suggestedFilename()).toMatch(/^model-history-.*\.xlsx$/);
  await p.goto("/models/gaps");
  const [pack] = await Promise.all([p.waitForEvent("download"), button(p, "Report with its files (zip)").click()]);
  expect(pack.suggestedFilename()).toMatch(/^rbi-evidence-pack-.*\.zip$/);
  await p.goto("/models/compare");
  await button(p, "Last financial year").click();
  await expect(p.getByLabel("Until the end of")).toHaveValue(/-03-31$/);
  expect(errors).toEqual([]);
});
