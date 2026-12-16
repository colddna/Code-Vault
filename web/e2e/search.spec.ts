import { expect, test } from "@playwright/test";
import { addEntry, searchBox, signUpAndOpen } from "./helpers";

// The sidebar search: ranked whole-word matches, the "contains" fallback for partial words,
// and opening a result.
test("search finds whole words and partial words, and opens the entry", async ({ page }) => {
  const { token } = await signUpAndOpen(page);
  await addEntry(token, { title: "Debounce a search box", code: "const [value, setValue] = useState('');", tags: ["react"] });
  await addEntry(token, { title: "Fetch with a timeout", code: "AbortSignal.timeout(10_000)", tags: ["fetch"] });
  const results = page.getByRole("complementary", { name: "Knowledge Panel" });

  await test.step("a whole word finds only the entry that has it", async () => {
    await searchBox(page).fill("debounce");
    await expect(results.getByRole("status")).toHaveText("1 result, best match first");
    await expect(results.getByRole("link", { name: /Debounce a search box/ })).toBeVisible();
  });

  await test.step("part of a word still finds it (the contains fallback)", async () => {
    await searchBox(page).fill("useSta");
    await expect(results.getByRole("status")).toHaveText("1 result (partial matches)");
    await expect(results.getByRole("link", { name: /Debounce a search box/ })).toBeVisible();
  });

  await test.step("nothing matching says so", async () => {
    await searchBox(page).fill("kubernetes");
    await expect(results.getByText("No results for “kubernetes”.")).toBeVisible();
  });

  await test.step("clicking a result opens that entry", async () => {
    await searchBox(page).fill("timeout");
    await results.getByRole("link", { name: /Fetch with a timeout/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fetch with a timeout");
  });
});
