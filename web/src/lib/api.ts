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
  /** Sent as JSON, or as raw bytes when it's a Blob (a picture), with the Blob's type. */
  body?: unknown;
  /** The login token, sent as "Authorization: Bearer <token>". */
  token?: string | null;
  signal?: AbortSignal;
};

// Give up after 10 seconds instead of waiting forever.
const TIMEOUT_MS = 10_000;

/** Sends the request; gives back the response if it succeeded, or throws an ApiError with the API's message. */
async function send(path: string, { method = "GET", body, token, signal }: Options): Promise<Response> {
  const headers: Record<string, string> = {};
  const isBytes = body instanceof Blob;
  if (body !== undefined) headers["Content-Type"] = isBytes ? body.type : "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isBytes ? body : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (err) {
    if (signal?.aborted) throw err; // cancelled on purpose: not an error to show
    throw new ApiError("Can't reach the server", 0);
  }

  if (!res.ok) {
    // A token the API no longer accepts (expired, or logged out elsewhere): log out here too.
    if (res.status === 401 && token) expireSession(token);
    const data = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status);
  }
  return res;
}

/** A request whose answer is JSON. */
export async function apiFetch<T>(path: string, options: Options = {}): Promise<T> {
  const res = await send(path, options);
  return (await res.json().catch(() => null)) as T;
}

/** A request whose answer is a file (the profile picture). */
export async function apiFetchBlob(path: string, options: Options = {}): Promise<Blob> {
  const res = await send(path, options);
  return res.blob();
}
