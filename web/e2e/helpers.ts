import { randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import type { AuthResponse, Entry, Topic } from "@code-vault/shared";
import { API_URL } from "../playwright.config";

/** A new, unique account for one test. The password is random and only lives for this run. */
export function newAccount(name = "Pat Tester") {
  const id = `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
  return { name, email: `e2e-${id}@example.com`, password: `pw-${randomBytes(9).toString("base64url")}` };
}

export type Account = ReturnType<typeof newAccount>;

async function api<T>(path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

/**
 * Signs up through the API (quicker than the form, which has its own test) and opens the
 * website already logged in, the same way the login form leaves it.
 */
export async function signUpAndOpen(page: Page, account: Account = newAccount()) {
  return openAs(page, await signUp(account));
}

/** Makes an account through the API. Signup allows 5 a minute, so a file with many tests shares one. */
export function signUp(account: Account = newAccount()) {
  return api<AuthResponse>("/api/auth/signup", { method: "POST", body: account });
}

/** Opens the website logged in as an account that already exists. */
export async function openAs(page: Page, auth: AuthResponse) {
  // Init scripts run on every page load: only log in on the first, so a later logout sticks.
  await page.addInitScript((session) => {
    if (sessionStorage.getItem("e2e-logged-in")) return;
    sessionStorage.setItem("e2e-logged-in", "1");
    localStorage.setItem("codevault.session", JSON.stringify(session));
  }, { mode: "user", token: auth.token, user: auth.user });
  await page.goto("/");
  await expect(page.getByRole("link", { name: auth.user.name, exact: true })).toHaveAttribute("href", "/settings");
  return auth;
}

/** Adds an entry through the API, for tests that are about something else (search). */
export async function addEntry(token: string, fields: Partial<Entry> & { title: string; code: string }) {
  const topics = await api<Topic[]>("/api/topics", { token });
  return api<Entry>("/api/entries", { method: "POST", token, body: { topicId: topics[0]!._id, ...fields } });
}

/** The search box at the top of the sidebar. */
export const searchBox = (page: Page) => page.getByLabel("Search all entries");
