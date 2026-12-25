// The model inventory, from sign-in to a proposal and a review in progress.
import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, USERS } from "./accounts";

const button = (p: Page, name: string | RegExp) => p.getByRole("button", { name, exact: typeof name === "string" });
const tidy = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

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
  await expect(p.getByRole("heading", { name: /^1\. / })).toBeVisible();
  await expect(p.getByText("Application fraud score").first()).toBeVisible();
  for (let stop = 2; ; stop++) {
    await button(p, "Next").click();
    await expect(p.getByRole("heading", { name: new RegExp(`^${stop}\\. `) })).toBeVisible();
    await expect(p.getByRole("status").filter({ hasText: "Loading" })).toHaveCount(0);
    if (!(await button(p, "Next").count())) { expect(stop).toBeGreaterThan(5); break; }
  }
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const path of ["/models", "/models/reviews", "/models/gaps", "/models/readiness", "/models/full-review", "/models/team", "/models/settings"]) {
      await p.goto(path);
      await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(p.getByText("Loading…")).toHaveCount(0);
      expect(await tidy(p), `${path} is wider than a ${width} px screen`).toBeLessThanOrEqual(0);
    }
  }
  await p.getByRole("link", { name: "Full review" }).first().click();
  await p.getByText("Led by Example reviewer").click();
  await expect(p.getByRole("heading", { name: "For the Board", exact: true })).toBeVisible();
  await saves(p, "Download (PDF)", /^readiness-review-.*\.pdf$/);
  await saves(p, "Download (Word)", /\.docx$/);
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
  await p.goto("/models");
  await expect(p.getByText("Cash collection forecast")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a paid review: proposal, plan, documents, interview, tests and judgements", async ({ page: p }) => {
  await signIn(p, USERS.review);
  const errors = watch(p, /status of 400/);
  // The lender's own list, with its own headings.
  await p.goto("/models/import");
  await p.waitForLoadState("networkidle"); // a file chosen before the page is ready is lost
  const list = "Sr,Name of the model,Stage,Built by,Responsible team\n1,Loan approval score,Active,Inhouse,Credit risk\n2,Old scorecard,Retired,Inhouse,Credit risk\n";
  await p.locator('input[type="file"]').setInputFiles({ name: "our models.csv", mimeType: "text/csv", buffer: Buffer.from(list) });
  await expect(p.getByLabel(/^Name of the model/)).toHaveValue("name");
  await expect(p.getByLabel(/^Responsible team/)).toHaveValue("");
  await p.getByLabel(/^Responsible team/).selectOption("owner");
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
  await p.getByText("Model risk policy, with the Board minute").click();
  await p.locator('input[type="file"]').setInputFiles({ name: "policy.pdf", mimeType: "application/pdf", buffer: Buffer.from("policy") });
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
