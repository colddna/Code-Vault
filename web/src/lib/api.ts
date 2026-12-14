// Talks to the Express API. The only place in the website that calls fetch().
import type { ApiErrorBody } from "@code-vault/shared";
import { expireSession } from "./sessionStore";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export class ApiError extends Error {
  /** HTTP status, or 0 when the server couldn't be reached at all. */
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** The login token, sent as "Authorization: Bearer <token>". */
  token?: string | null;
  signal?: AbortSignal;
};

// Give up after 10 seconds instead of waiting forever.
const TIMEOUT_MS = 10_000;

export async function apiFetch<T>(path: string, { method = "GET", body, token, signal }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (err) {
    if (signal?.aborted) throw err; // cancelled on purpose: not an error to show
    throw new ApiError("Can't reach the server", 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // A token the API no longer accepts (expired, or logged out elsewhere): log out here too.
    if (res.status === 401 && token) expireSession(token);
    const message = (data as ApiErrorBody | null)?.error ?? `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}
