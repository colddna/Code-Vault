import { expect, test, type Page } from "@playwright/test";
import { searchBox, signUpAndOpen } from "./helpers";

// The entry form's fields, by role and the start of their accessible name, the way a screen
// reader finds them. Names can go on past the label: a star on required fields, then any hint
// ("Code * Tab types two spaces here…").
const DROP_DOWNS = ["Topic", "Language"];
const field = (page: Page, label: string) =>
  page
    .getByRole("main")
    .getByRole(DROP_DOWNS.includes(label) ? "combobox" : "textbox", { name: new RegExp(`^${label}\\b`) });

// Add, edit and delete an entry through the real forms.
test("add an entry, edit it, then delete it", async ({ page }) => {
  await signUpAndOpen(page);
  const title = "Protect a route with JWT";
  const newTitle = "Protect every private route with JWT";

  await test.step("add: the new entry opens, with everything that was typed", async () => {
    await page.goto("/entries/new");
    await field(page, "Title").fill(title);
    await field(page, "Topic").selectOption({ label: "EXPO" });
    await field(page, "Language").selectOption("ts");
    await field(page, "Code").fill("export function requireAuth() {}");
    await field(page, "Prompt").fill("Write Express middleware that checks a JWT");
    await field(page, "Notes").fill("Put it before every private route");
    await field(page, "Tags").fill("jwt, express");
    await page.getByRole("button", { name: "Save entry" }).click();

    await expect(page).toHaveURL(/\/entries\/[a-f0-9]{24}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText("export function requireAuth() {}")).toBeVisible();
    await expect(page.getByText("Write Express middleware that checks a JWT")).toBeVisible();
    await expect(page.getByText("Put it before every private route")).toBeVisible();
  });

  await test.step("a required field left empty is shown under that field, and nothing is saved", async () => {
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await field(page, "Title").fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(field(page, "Title")).toHaveAttribute("aria-invalid", "true");
    await expect(field(page, "Title")).toBeFocused();
    await expect(page).toHaveURL(/\/edit$/);
  });

  await test.step("edit: the new title is saved and shown", async () => {
    await field(page, "Title").fill(newTitle);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(/\/entries\/[a-f0-9]{24}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(newTitle);
  });

  await test.step("delete: asks first, then the entry is gone", async () => {
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const confirm = page.getByRole("dialog", { name: "Delete this entry?" });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Yes, delete entry" }).click();

    await expect(page).toHaveURL(/\/topics\/[a-f0-9]{24}$/);
    await searchBox(page).fill("JWT");
    await expect(page.getByText("No results for “JWT”.")).toBeVisible();
  });
});
