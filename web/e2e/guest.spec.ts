import { expect, test } from "@playwright/test";
import { searchBox } from "./helpers";

// "Continue as guest": the showcase vault can be read and searched, but nothing can be changed.
test("a guest can browse and search the showcase, but can't change anything", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL("/");

  await test.step("the showcase topics are listed, with no way to add one", async () => {
    const topics = page.getByRole("navigation", { name: "Topics" });
    await expect(topics.getByRole("button", { name: /^EXPO \d+$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "+ New Topic" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Move EXPO" })).toHaveCount(0);
  });

  await test.step("search finds a showcase entry, and it opens read-only", async () => {
    await searchBox(page).fill("island");
    await page.getByRole("link", { name: /React island with client:load/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("React island with client:load");
    await expect(page.getByRole("link", { name: "Edit", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  });

  await test.step("the add-entry page is closed to guests", async () => {
    await page.goto("/entries/new");
    await expect(page.getByLabel("Title")).toHaveCount(0);
  });
});
