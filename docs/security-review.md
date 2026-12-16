# Security Review: Code Vault

Reviewed on 15 December 2026, against the code in this repo and the live deployment:

- **API:** https://code-vault-w7-api.onrender.com (Render)
- **Website:** https://code-vault-rho.vercel.app (Vercel)
- **Database:** MongoDB Atlas, database `code-vault-w7`

This document has four parts: what I checked, what I attacked, what I found and fixed, and the risk that is still there. Where a check rests on reading the code rather than testing the live app, the document says so.

## 1. Audit: what I checked

**Result: all 12 lines pass. Eleven passed as found. One, line 6 (input checking), had a gap that the live attacks found; it was fixed and re-tested, and now passes.**

| # | Audit line | Result | How it was checked |
|---|---|---|---|
| 1 | No hardcoded secrets | Pass | Searched every committed file for connection strings, API keys and secret assignments. Every secret is read from `process.env` (`api/src/config.ts`, `api/src/auth/tokens.ts`, `api/src/lib/weather.ts`). *Limit:* the search through the git history only looked for MongoDB connection strings with a password in them, not every possible secret format. |
| 2 | `.env` is in `.gitignore` and was never committed | Pass | `.gitignore` lists `.env` and `.env.*` (allowing only `.env.example`). The list of every file ever committed shows only `api/.env.example` and `web/.env.example`. |
| 3 | Passwords are hashed | Pass | **Checked in the live database:** all 162 user records at the time held a bcrypt hash (`$2b$10$…`, 60 characters), and none held plain text. In the code, a pre-save hook hashes with bcrypt (`api/src/models/User.ts`), and a test checks it. |
| 4 | JWT secret comes from the environment | Pass | `jwtSecret()` reads `process.env.JWT_SECRET`, with no fallback string. If it's missing, the API answers 500, never a default secret. Production has its own secret, generated for Render. *Limit:* I can't see the value on Render, so "different from local" rests on it having been generated fresh. |
| 5 | Tokens expire | Pass | Tokens are signed with `expiresIn: '1d'`. Logout also revokes the token on the server. *Limit:* checked in the code; I didn't decode a live token to read its expiry time. |
| 6 | Every POST and PUT checks input before the database | **Pass after fix** | Every POST and PUT body goes through a zod schema from `shared/` first. Profile pictures are checked by size (512 KB) and by their first bytes. Reading the code, this passed. **The live bad-input attack (section 2, attack 4) found a gap:** the PUT schemas checked each field sent but didn't require any, so an update with no real field answered 200 while saving nothing. **Fixed in `ffeea85`** (now a 400) and re-tested. See section 3. |
| 7 | Auth middleware on every protected route | Pass | `router.use(requireAuth)` sits at the top of the topics, entries, profile and weather routers, so no single route can be missed. Logout also requires login. The only open routes are signup, login and the read-only guest showcase (`/api/public`). Tested live (attack 1). |
| 8 | Users can only reach their own data | Pass | Every query filters on `userId` from the token, never from the body. Another user's record answers 404. Tested live (attack 3). |
| 9 | CORS is locked to one site | Pass | **Tested live:** a request from `code-vault-rho.vercel.app` gets `Access-Control-Allow-Origin` for that site; a request from any other site gets no allow header, including the browser's pre-check before a logged-in `DELETE`. There's no `*` in the code. |
| 10 | Errors don't leak stack traces | Pass | The error handler (`api/src/middleware/errorHandler.ts`) answers a crash with only `{"error":"Internal server error"}`, and the real error goes to the server log only. Two tests check this. *Limit:* I couldn't make the live API crash to see it there. |
| 11 | Nothing sensitive is logged | Pass | Every log call in the API was read: none prints a password, token or request body. Weather errors log only the kind of error, never the URL, because the URL holds the API key. *Limit:* I read the code, not Render's actual logs. |
| 12 | `npm audit` | Pass | `npm audit --workspaces --include-workspace-root`: **0 vulnerabilities** across the API, the website and the shared package. |

The API test suite was run after the fix in section 3: **299 tests passed, 0 failed.**

## 2. Attack log: what I tried

All attacks were sent to the **live API** with `curl` and small Node.js scripts, **not with Postman**. The Postman collection (`api/postman/code-vault.postman_collection.json`) covers attacks 1, 3 and 4 separately: folders 3, 6 and 7.

Each attack used a throwaway `@example.com` account, which was deleted afterwards through the app's own Delete Account route.

| # | Attack | What was sent | Status | Database effect |
|---|---|---|---|---|
| 1 | **No token** | `GET /api/entries` and `POST /api/entries` (with a full, valid entry body), with no `Authorization` header | **401** for both: `Authorization header missing` | **None.** I queried the database directly: 0 entries with that title, 0 entries created in the last hour, and the total was unchanged at 33. |
| 2 | **Tampered token** | A real login token with one character changed: once in the header, once in the payload, once in the signature. The unchanged token was sent first as a control. | Control: **200**. All three tampered tokens: **401** `Invalid token`. None got a 500. | **None.** Every request was refused before any query ran. Not checked in the database separately; the 401 happens in the middleware, before the route. |
| 3 | **Another user's data** | User A created an entry. User B, with B's own valid token, sent a `GET`, a `PUT` (`{"title":"hacked by B"}`) and a `DELETE` for A's entry id. | **404** `Entry not found` for all three, the same answer as for an id that doesn't exist. Never 403, which would reveal that the entry exists. | **None.** A read the entry afterwards: same title, same code. Checked through the API, not by querying the database. |
| 4 | **Bad input** | About 70 requests to every POST and PUT: missing fields; numbers, `true`, `null`, arrays and objects where text belongs; values one over every limit; broken JSON; `{"$ne":null}` and `{"$gt":""}` at login; `$set` / `$unset` / `$where`; `userId`, `_id`, `createdAt` and `role:"admin"` in the body; strings full of `<script>`, `${process.env.JWT_SECRET}`, `{{7*7}}`, quotes and backticks. | **400** for bad shapes, with a clear message. **401** for `' OR '1'='1` at login. **413** for bodies over 200 KB. **0** responses were 500. One wrong status was found: see section 3. | **No harmful change.** Operators never reached a query. Hostile text in valid fields was stored as plain text, exactly as sent, and never run. The owner always came from the token: injected `userId`, `_id`, `createdAt` and `role` were ignored. Checked by reading the records back through the API. |
| 5 | **Oversized upload** | `PUT /api/profile/avatar` with PNGs of 600 KB, 5 MB and 512 KB + 1 byte (the limit is 512 KB), plus a script and an SVG both sent as images. A real 20 KB PNG was sent last as a control. | **413** `Request body too large` for all three oversized files. **415** `Picture must be a PNG, JPEG or WebP image` for the script and the SVG. Control: **200**. | **None** from the attacks: the account still had no picture afterwards (`GET` answered 404). Only the 20 KB control was saved. Checked through the API. |

### Also observed

Requests containing `'; DROP TABLE …; --` or `../../etc/passwd` were answered with a **403 HTML page from Cloudflare**, which sits in front of every Render service. They never reached the API. See "Remaining risk".

## 3. Findings and fixes

| Finding | Severity | Fix | Re-tested |
|---|---|---|---|
| **An update with nothing to save answered 200.** A `PUT` to an entry or topic whose body was `{}`, only a misspelled field (`{"titel":"x"}`), or only operators (`{"$set":{"userId":…}}`) had every unknown field dropped, saved nothing, and still answered **200**. The database didn't change, so it wasn't a hole, but a 200 there was untrue: a client with a typo would believe its edit was saved. | Low | Commit `ffeea85`: both update schemas (`shared/src/schemas/entry.ts`, `topic.ts`) now refuse a body with no recognised field, answering **400** `Send at least one field to change`. Added 6 tests and updated `docs/api-design.md`. | **Yes.** All 299 tests pass. After deploying `ffeea85`, the live API answers **400** to all five empty updates, the record's title, code and last-updated time stay unchanged, and normal edits still answer 200. |

**Housekeeping, not a security finding:** the live database held 161 leftover accounts from development and testing. They were deleted along with their topics and entries, in the same order as the Delete Account route (entries, then topics, then the account). Afterwards, no topics or entries were left without an owner.

## 4. Remaining risk

**The login token is kept in the browser's `localStorage`, and the website has no Content Security Policy.**

If an attacker ever got their own JavaScript to run on the Code Vault site, for example through a compromised npm package or a future rendering mistake, that script could read the token and act as the user until the token expires.

What limits it today:

- React escapes everything it displays.
- The site never uses `dangerouslySetInnerHTML`.
- Saved code, including `<script>`, is shown as text and never run.
- Tokens expire after one day, and logout revokes them on the server.

None of that removes the risk. **The fix is to move the token into an `httpOnly` cookie, which scripts can't read, and to add a Content Security Policy.** Both change how login works, so they're left for later.

Smaller limits that are known and accepted:

- **Cloudflare blocks some legitimate code.** On Render, a body containing patterns like `DROP TABLE` or `../../etc/passwd` gets a 403 from Cloudflare before it reaches the API. A user can't save a SQL snippet that contains those exact words: the save fails, and because the answer is an HTML page rather than the API's JSON, the website can't show a specific reason (not checked in the browser). This can't be changed on Render's free tier.
- **Rate limits reset when the API restarts.** The counts for login, signup, uploads and weather are kept in memory, so a restart (including Render's free tier waking from sleep) starts them at zero. A shared store such as Redis would fix it.
- **Deleting an account doesn't ask for the password again.** A confirmation window is the only step, which doesn't protect a computer left logged in. Listed in `FUTURE.md`.
