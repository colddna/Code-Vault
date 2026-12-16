import { expect, test } from "@playwright/test";
import { newAccount } from "./helpers";

// Sign up, log out, log in: the whole account journey through the real forms.
test("sign up, log out, then log in again", async ({ page }) => {
  const account = newAccount("Sam Signup");

  await test.step("sign up: lands in the Library with the three starter topics", async () => {
    await page.goto("/signup");
    await page.getByLabel("Name").fill(account.name);
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password").fill(account.password);
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(page).toHaveURL("/");
    const topics = page.getByRole("navigation", { name: "Topics" });
    for (const name of ["EXPO", "ASTRO", "NEXT.JS"]) {
      await expect(topics.getByRole("button", { name: `${name} 0`, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("link", { name: account.name, exact: true })).toHaveAttribute("href", "/settings");
  });

  await test.step("log out: back to the login page, and private pages send you there", async () => {
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL("/login");
    await page.goto("/settings");
    await expect(page).toHaveURL("/login");
  });

  await test.step("a wrong password is refused", async () => {
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Log in" }).click();
    // (Next.js keeps its own hidden alert on the page for route changes, so pick ours by its text.)
    await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
    await expect(page).toHaveURL("/login");
  });

  await test.step("log in with the right password", async () => {
    await page.getByLabel("Password").fill(account.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: account.name, exact: true })).toHaveAttribute("href", "/settings");
  });
});
