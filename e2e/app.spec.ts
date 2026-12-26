import { expect, test, type Browser, type Page } from "@playwright/test";

async function signIn(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.getByRole("button", { name }).click();
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
  return page;
}

async function newDocument(page: Page, title: string) {
  await page.getByRole("button", { name: "New document" }).click();
  await page.getByLabel("Document title").fill(title);
  const renamed = page.waitForResponse((r) => r.request().method() === "PATCH" && r.ok());
  await page.getByLabel("Document title").press("Enter");
  await renamed;
}

const content = (page: Page) => page.getByLabel("Document content");
const saveState = (page: Page) => page.locator(".save-state");

async function type(page: Page, text: string) {
  await content(page).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(text);
}

async function share(page: Page, email: string, role: "editor" | "viewer") {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email address").fill(email);
  await dialog.getByLabel("Access level").selectOption(role);
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  await expect(dialog.getByRole("button", { name: /^Remove/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
}

test("creates, renames, formats and reopens a document", async ({ browser }) => {
  const page = await signIn(browser, "Alice");
  await newDocument(page, "Formatting check");
  await content(page).click();
  await page.getByLabel("Text style").selectOption("2");
  await page.keyboard.type("Heading");
  await page.keyboard.press("Enter");
  for (const [tool, text] of [["Bold", "bold"], ["Italic", "italic"], ["Underline", "under"]]) {
    await page.getByRole("button", { name: tool }).click();
    await page.keyboard.type(text);
    await page.getByRole("button", { name: tool }).click();
  }
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("bullet");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Numbered list" }).click();
  await page.keyboard.type("number");
  await expect(saveState(page)).toHaveText("Saved");

  await page.reload();
  await expect(page.getByLabel("Document title")).toHaveValue("Formatting check");
  await expect(content(page).locator("h2")).toHaveText("Heading");
  await expect(content(page).locator("strong")).toHaveText("bold");
  await expect(content(page).locator("em")).toHaveText("italic");
  await expect(content(page).locator("u")).toHaveText("under");
  await expect(content(page).locator("ul li")).toHaveText("bullet");
  await expect(content(page).locator("ol li")).toHaveText("number");

  await page.getByRole("button", { name: "← Documents" }).click();
  await expect(page.getByRole("link", { name: /Formatting check/ })).toBeVisible();
});

test("keeps an edit made just before leaving the document", async ({ browser }) => {
  const page = await signIn(browser, "Alice");
  await newDocument(page, "Quick exit");
  await type(page, "last words");
  await page.getByRole("button", { name: "← Documents" }).click();
  await page.getByRole("link", { name: /Quick exit/ }).click();
  await expect(content(page)).toHaveText("last words");
});

test("shares by role, separates owned from shared, and revokes access", async ({ browser }) => {
  const [alice, bob, carol] = await Promise.all(["Alice", "Bob", "Carol"].map((n) => signIn(browser, n)));
  await newDocument(alice, "Sharing check");
  await type(alice, "from alice");
  await expect(saveState(alice)).toHaveText("Saved");
  const url = alice.url();

  await bob.goto(url);
  await expect(bob.getByRole("heading", { name: "Document not found" })).toBeVisible();

  await share(alice, "bob@example.com", "editor");
  await bob.goto("/");
  await bob.getByRole("region", { name: "Shared with you" }).getByRole("link", { name: /Sharing check/ }).click();
  await expect(bob.getByRole("button", { name: "Share", exact: true })).toHaveCount(0);
  await type(bob, " and bob");
  await expect(saveState(bob)).toHaveText("Saved");
  await alice.reload();
  await expect(content(alice)).toHaveText("from alice and bob");

  await alice.getByRole("button", { name: "Share", exact: true }).click();
  await alice.getByLabel("Access for Bob Martinez").selectOption("viewer");
  await expect(alice.getByLabel("Access for Bob Martinez")).toBeEnabled();
  await bob.reload();
  await expect(content(bob)).toHaveAttribute("contenteditable", "false");
  await expect(bob.getByRole("toolbar")).toHaveCount(0);
  const forced = await bob.request.patch(url.replace("/documents/", "/api/documents/"), { data: { title: "x" } });
  expect(forced.status()).toBe(403);

  await alice.getByRole("button", { name: "Remove Bob Martinez" }).click();
  await expect(alice.getByLabel("Access for Bob Martinez")).toHaveCount(0);
  await bob.reload();
  await expect(bob.getByRole("heading", { name: "Document not found" })).toBeVisible();
  await carol.goto(url);
  await expect(carol.getByRole("heading", { name: "Document not found" })).toBeVisible();
});

test("asks which version to keep when two people edit at once", async ({ browser }) => {
  const [alice, bob] = await Promise.all(["Alice", "Bob"].map((n) => signIn(browser, n)));
  await newDocument(alice, "Conflict check");
  await share(alice, "bob@example.com", "editor");
  await bob.goto(alice.url());
  await type(alice, "alice text");
  await expect(saveState(alice)).toHaveText("Saved");
  await type(bob, "bob text");
  await expect(bob.getByRole("alert").filter({ hasText: "Someone else changed" })).toBeVisible();
  await bob.getByRole("button", { name: "Load theirs" }).click();
  await expect(content(bob)).toHaveText("alice text");

  await type(alice, "!");
  await expect(saveState(alice)).toHaveText("Saved");
  await type(bob, "?");
  await bob.getByRole("button", { name: "Keep mine" }).click();
  await expect(saveState(bob)).toHaveText("Saved");
  await alice.reload();
  await expect(content(alice)).toHaveText("alice text?");
});

test("keeps edits through a failed save and recovers", async ({ browser }) => {
  const page = await signIn(browser, "Alice");
  await newDocument(page, "Outage check");
  await page.context().setOffline(true);
  await type(page, "offline edit");
  await expect(page.getByRole("alert").filter({ hasText: "not saved" })).toBeVisible();
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(saveState(page)).toHaveText("Saved");
  await page.reload();
  await expect(content(page)).toHaveText("offline edit");
});

test("imports a file and rejects an unsupported one", async ({ browser }) => {
  const page = await signIn(browser, "Carol");
  const input = page.getByLabel("File to import");
  await input.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert").filter({ hasText: "Can't import" })).toBeVisible();
  await input.setInputFiles({
    name: "Roadmap.md", mimeType: "text/markdown", buffer: Buffer.from("# Roadmap\n\n- first\n- **second**"),
  });
  await expect(page.getByLabel("Document title")).toHaveValue("Roadmap");
  await expect(content(page).locator("h1")).toHaveText("Roadmap");
  await expect(content(page).locator("li")).toHaveCount(2);
});

test("requires sign-in and a valid session cookie", async ({ request, page }) => {
  expect((await request.get("/api/documents")).status()).toBe(401);
  const forged = await request.get("/api/documents", { headers: { Cookie: `session=alice.${Date.now() + 1e6}.${"0".repeat(64)}` } });
  expect(forged.status()).toBe(401);
  await page.goto("/");
  await expect(page).toHaveURL(/login/);
});
