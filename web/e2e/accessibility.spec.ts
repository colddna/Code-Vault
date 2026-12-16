import { expect, test, type Page } from "@playwright/test";
import { findContrastProblems } from "./a11y";
import type { AuthResponse, Entry } from "@code-vault/shared";
import { addEntry, openAs, searchBox, signUp } from "./helpers";

// Stretch goal S5: keyboard use and colour contrast (WCAG 2.2 AA).

// One account for the whole file: signup allows 5 a minute.
let auth: AuthResponse;
test.beforeAll(async () => {
  auth = await signUp();
});

// An entry comes back with its topic filled in ({ _id, name }), not just the id.
const topicOf = (entry: Entry) => (entry.topicId as unknown as { _id: string })._id;

// Every page state worth checking, in both themes. The contrast check reads the colours the
// browser actually draws, so it catches problems that reading the CSS would miss.
for (const scheme of ["light", "dark"] as const) {
  test(`all text has enough contrast in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const failures: string[] = [];
    const check = async (state: string) => {
      for (const p of await findContrastProblems(page)) {
        failures.push(`${state}: "${p.text}" (${p.where}) is ${p.ratio}:1, needs ${p.needs}:1 [${p.fg} on ${p.bg}]`);
      }
    };

    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Log in", exact: true })).toBeVisible();
    await check("login");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
    await check("login with errors");
    await page.goto("/signup");
    await expect(page.getByRole("button", { name: "Sign up", exact: true })).toBeVisible();
    await check("signup");

    await openAs(page, auth);
    const entry = await addEntry(auth.token, { title: `Contrast check ${scheme}`, code: "const a = 1;", notes: "Some notes", tags: ["demo"] });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check("library");

    await searchBox(page).fill("contrast");
    await expect(page.getByRole("link", { name: new RegExp(`^Contrast check ${scheme}`) })).toBeVisible();
    await check("search results");
    await searchBox(page).fill("");

    await page.goto(`/topics/${topicOf(entry)}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check("topic");
    await page.goto(`/entries/${entry._id}`);
    await expect(page.getByRole("heading", { level: 1, name: `Contrast check ${scheme}` })).toBeVisible();
    await check("entry");

    await page.goto("/entries/new");
    await page.getByRole("button", { name: "Save entry" }).click();
    await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
    await check("new entry with errors");

    await page.goto("/settings");
    await page.getByRole("button", { name: "Edit account" }).click();
    await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
    await check("settings, editing the account");

    expect(failures, failures.join("\n")).toEqual([]);
  });
}

/** What has the keyboard focus, and whether anything shows it (a ring or a coloured edge). */
const focusState = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
    const edge = style.boxShadow !== "none";
    return {
      name: `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}"`,
      shown: ring || edge,
    };
  });

test("Tab reaches every control, and the focus can always be seen", async ({ page }) => {
  await openAs(page, auth);
  await addEntry(auth.token, { title: "Keyboard check", code: "let x = 2;" });
  await page.goto("/");
  // Wait for the topics, in the sidebar and on the page, so there is something to Tab through.
  await expect(page.getByRole("navigation", { name: "Topics" }).getByRole("button", { name: /^EXPO \d+$/ })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: /EXPO/ }).first()).toBeVisible();

  const unseen: string[] = [];
  const visited = new Set<string>();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const state = await focusState(page);
    if (!state) break;
    if (state.name.startsWith("nextjs-portal")) continue; // Next's own dev-only tools, not the site
    if (!state.shown) unseen.push(state.name);
    visited.add(state.name);
  }
  expect(unseen, `no visible focus on: ${unseen.join(", ")}`).toEqual([]);
  expect(visited.size).toBeGreaterThan(10);
});

test("the skip link jumps past the sidebar to the page", async ({ page }) => {
  await openAs(page, auth);
  await expect(page.getByRole("main").getByRole("link", { name: /EXPO/ }).first()).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  // The next Tab lands inside the page, not in the sidebar.
  await page.keyboard.press("Tab");
  const where = await page.evaluate(() => {
    const el = document.activeElement;
    return { inMain: !!el?.closest("main"), what: el?.outerHTML.slice(0, 120) };
  });
  expect(where.inMain, where.what).toBe(true);
});

test("an entry can be added with the keyboard alone", async ({ page }) => {
  await openAs(page, auth);
  await page.goto("/entries/new");
  const title = page.getByRole("textbox", { name: /^Title/ });
  await title.focus();
  await page.keyboard.type("Typed without a mouse");
  // The next stop is the Topic list: the arrow keys pick one.
  await page.keyboard.press("Tab");
  const topic = page.getByRole("combobox", { name: /^Topic/ });
  await expect(topic).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(topic).not.toHaveValue("");

  // Tab inside the code box types spaces; Esc, then Tab, leaves it.
  const code = page.getByRole("textbox", { name: /^Code/ });
  await code.focus();
  await page.keyboard.type("if (ok) {");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.type("go();");
  await expect(code).toHaveValue("if (ok) {\n  go();");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(code).not.toBeFocused();

  // Keep tabbing to the Save button and press Enter on it.
  for (let i = 0; i < 15; i++) {
    if (await page.getByRole("button", { name: "Save entry" }).evaluate((b) => b === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(page.getByRole("button", { name: "Save entry" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Typed without a mouse" })).toBeVisible();
});

test("the delete window keeps the keyboard inside and closes with Esc", async ({ page }) => {
  await openAs(page, auth);
  const entry = await addEntry(auth.token, { title: "Dialog check", code: "x" });
  await page.goto(`/entries/${entry._id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The safe choice has the focus first, so a stray Enter doesn't delete anything.
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Dialog check" })).toBeVisible();
});

test("on a phone, the sidebar drawer takes the focus, hides the page from Tab, and closes with Esc", async ({ page }) => {
  await openAs(page, auth);
  await page.setViewportSize({ width: 390, height: 800 });
  const open = page.getByRole("button", { name: "Topics & search" });
  await expect(open).toHaveAttribute("aria-expanded", "false");
  await open.click();
  await expect(page.getByRole("button", { name: "Close topics and search" })).toBeFocused();

  // Tabbing round stays in the drawer: the page behind it is inert.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("main"))).toBe(false);
  }

  await page.getByRole("button", { name: "Close topics and search" }).focus();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(open).toHaveAttribute("aria-expanded", "false");
});
