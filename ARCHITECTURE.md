# Architecture: Code Vault

Code Vault saves code you got from AI together with the prompt that produced it, sorted into topics, so you can find a working feature again without re-prompting (see the [value statement](docs/value-statement.md)).

This document covers what the system is made of, how it's deployed, the data it stores, every API endpoint, and **why** it was built this way.

- Live website: https://code-vault-rho.vercel.app
- Live API: https://code-vault-w7-api.onrender.com

---

## 1. System diagram

```mermaid
flowchart LR
  subgraph Browser
    W["Next.js website<br/>React · TypeScript · TanStack Query<br/>apiFetch() is the only fetch"]
  end

  subgraph Vercel
    V["Static pages + JS bundles"]
  end

  subgraph Render["Render (Cloudflare in front)"]
    A["Express API · Node.js · TypeScript"]
    MW["Middleware: CORS (one origin) · JSON 200 KB limit ·<br/>rate limits · requireAuth (JWT + revocation + token version) ·<br/>zod validation · 404 + error handler"]
    A --- MW
  end

  subgraph Atlas["MongoDB Atlas"]
    DB[("users · topics · entries · revokedtokens")]
  end

  subgraph Shared["shared/ (npm workspace)"]
    S["@code-vault/shared<br/>zod schemas · LIMITS · TypeScript types"]
  end

  OWM["OpenWeatherMap"]
  GH["GitHub: colddna/Code-Vault"]

  S -. "same rules: form checks" .-> W
  S -. "same rules: validate()" .-> MW

  V -- "serves the site" --> W
  W -- "HTTPS JSON / image bytes<br/>Authorization: Bearer JWT" --> A
  A -- "status + JSON / image" --> W
  A -- "Mongoose queries, always scoped<br/>by the user id from the token" --> DB
  A -- "city / coordinates + API key<br/>(server only)" --> OWM
  GH -- "push to main → build" --> V
  GH -- "push to main → GitHub Action<br/>→ Render deploy hook" --> A
```

The same picture as an editable drawing is in [`docs/system-diagram.excalidraw`](docs/system-diagram.excalidraw), and the website's components are in [`docs/component-tree.excalidraw`](docs/component-tree.excalidraw).

### The parts

| Part | Folder | Runs on | Job |
|---|---|---|---|
| Website | `web/` | Vercel | Next.js App Router, React 19, TypeScript. Pages, forms, the sidebar (Knowledge Panel). Loads data with TanStack Query through one `apiFetch()` helper |
| API | `api/` | Render | Express 5, TypeScript. Every rule about who can see or change what lives here |
| Shared | `shared/` | Both | The TypeScript types and the zod validation schemas, plus the limits (title 120 characters, and so on). Imported by both the website and the API |
| Database | | MongoDB Atlas | Database `code-vault-w7`; the tests use `code-vault-w7-test` |
| Weather | | OpenWeatherMap | City lookup and current weather, called only by the API |

### How one request flows

Saving a new entry, for example:

1. The form checks the fields with the **shared zod schema** and shows any problem under its field, without a round trip.
2. `apiFetch()` sends `POST /api/entries` with the JSON body and `Authorization: Bearer <token>`.
3. Express runs CORS (only the Vercel site's origin is allowed), then the 200 KB body limit.
4. `requireAuth` verifies the JWT (HS256 only), checks it hasn't been logged out (`RevokedToken`), and that the account still exists and the token's version matches the account (so a password change logs out other devices). It puts the user id on `req.user`.
5. The route validates the body with **the same zod schema** the form used, checks that `topicId` is one of the caller's own topics, and saves with `userId` taken from the token.
6. The API answers `201` with the entry. TanStack Query refreshes the lists that show entries, so the sidebar counts and the Library update on their own.

Any failure comes back as `{ "error": "message" }` with the right status (400, 401, 404, 413, 429). A server error is logged on the server and answered with a plain message, never a stack trace.

### Deployment

| What | Where | How it updates |
|---|---|---|
| Website | Vercel, `https://code-vault-rho.vercel.app` | Vercel builds every push to `main` |
| API | Render, `https://code-vault-w7-api.onrender.com` | A GitHub Action (`.github/workflows/deploy-api.yml`) calls Render's deploy hook with the pushed commit on every push to `main` |
| Database | MongoDB Atlas | Not deployed; indexes are created by Mongoose |

`git push` to `main` is the release: both sides are live about a minute later. Each side shows which commit it is running, so a deploy can be checked: the API's bare address answers `"version": "<commit>"`, and the Library page footer shows `Website <commit>`.

**Configuration** comes only from environment variables, never from the code: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (the one origin CORS allows), `SHOWCASE_USER_ID`, `OPENWEATHER_API_KEY` on Render; `NEXT_PUBLIC_API_URL` on Vercel. `.env` files are git-ignored; only `.env.example` files are committed.

---

## 2. Data model

MongoDB through Mongoose, with four collections. Every field, rule and index is in [`docs/data-model.md`](docs/data-model.md), and the diagram is in [`docs/data-model.excalidraw`](docs/data-model.excalidraw).

```
User ─1──────many─▶ Topic ─1──────many─▶ Entry
  │                                        ▲
  └─1──────────────────many────────────────┘   (Entry.userId)

RevokedToken: no reference; holds the id (jti) of a logged-out JWT
```

### User

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | |
| `name` | String | Required, trimmed, 60 characters max |
| `email` | String | Required, unique, stored lowercase, 254 characters max |
| `password` | String | 8 to 72 characters when chosen; stored only as a bcrypt hash (cost 10) by a pre-save hook |
| `role` | String | `user` (default), `admin` or `showcase` |
| `tokenVersion` | Number | Default 0; goes up when the password changes, which invalidates older tokens |
| `location` | Object | Optional: `{ name, region, country, lat, lon }`, the city the weather service matched |
| `avatar` | Object | Optional: `{ data: Buffer, contentType, updatedAt }`; `select: false`, so it's never loaded unless asked for |
| `createdAt` / `updatedAt` | Date | Automatic |

### Topic

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | |
| `name` | String | Required, 60 characters max, unique per user ignoring case |
| `description` | String | 300 characters max |
| `order` | Number | Place in the sidebar; drag-and-drop saves it |
| `userId` | ObjectId → User | The owner, from the token |
| `createdAt` / `updatedAt` | Date | Automatic |

Index `{ userId, name }`, unique with a case-insensitive collation: one user can't have "EXPO" and "expo", but two users can each have "EXPO".

### Entry

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | |
| `title` | String | Required, 120 characters max |
| `code` | String | Required, 20,000 characters max |
| `language` | String | `js` `jsx` `ts` `tsx` `astro` `html` `css` `json` `bash` `text`; default `js` |
| `prompt` | String | 5,000 characters max |
| `notes` | String | 5,000 characters max |
| `tags` | [String] | At most 10, each 30 characters max, stored lowercase without repeats |
| `date` | Date | Required, defaults to today, editable; 1970 up to today (past dates allowed, future refused) |
| `topicId` | ObjectId → Topic | Must be one of the owner's own topics |
| `userId` | ObjectId → User | The owner, from the token |
| `createdAt` / `updatedAt` | Date | Automatic |

Indexes: `{ userId, topicId, updatedAt: -1 }` for listing, and a weighted text index (title 10, tags 6, prompt 3, notes 2, code 1) for search, with `language_override: "searchLanguage"`.

### RevokedToken

| Field | Type | Rules |
|---|---|---|
| `jti` | String | Unique: the id of a logged-out token |
| `expiresAt` | Date | TTL index: MongoDB deletes the record when the token would have expired anyway |

### Relationships and rules

- A User has many Topics; a Topic has many Entries. Each Entry stores both `topicId` and `userId`, so every query can filter by owner directly.
- Deleting a topic deletes its entries. Deleting an account deletes its entries, then its topics, then the user.
- Signing up creates three starter topics: EXPO, ASTRO and NEXT.JS.
- The showcase account (role `showcase`) is what guests browse. It can never log in.

---

## 3. API reference

Base URL: `https://code-vault-w7-api.onrender.com`. JSON in and out, except profile pictures, which are raw image bytes. **Protected** routes need `Authorization: Bearer <token>`; without a valid token they answer `401`. Full request and response examples, and every error message, are in [`docs/api-design.md`](docs/api-design.md). Every route, including its failure cases, was also checked with a Postman collection. It lives in my Postman workspace, not in this repo: the local `postman/` folder is git-ignored because the Postman app can save tokens in it.

### Health

| Method | URL | Protected | Body | Response |
|---|---|---|---|---|
| GET | `/` | No | | `200 { name, status, website, version, try }` |
| GET | `/api/health` | No | | `200 { ok: true }` |

### Auth

| Method | URL | Protected | Body | Response |
|---|---|---|---|---|
| POST | `/api/auth/signup` | No (5/min per IP) | `{ name, email, password }` | `201 { token, user }`, plus 3 starter topics. `409` if the email is taken |
| POST | `/api/auth/login` | No (5/min per IP) | `{ email, password }` | `200 { token, user }`. `401` "Invalid email or password" |
| POST | `/api/auth/logout` | Yes | | `200 { message }`; this token is refused from now on |

`user` is always `{ id, email, name, role }`: never the password hash.

### Topics

| Method | URL | Protected | Body | Response |
|---|---|---|---|---|
| GET | `/api/topics` | Yes | | `200` my topics in order, each with `entryCount` |
| POST | `/api/topics` | Yes | `{ name, description? }` | `201` the topic. `409` if I already have that name |
| PUT | `/api/topics/order` | Yes | `{ ids: [...] }` | `200` my topics in the new order |
| PUT | `/api/topics/:id` | Yes | `{ name?, description? }` (at least one) | `200` the topic. `404` if it isn't mine |
| DELETE | `/api/topics/:id` | Yes | | `200 { message, topicId, entriesDeleted }` |

### Entries

| Method | URL | Protected | Body | Response |
|---|---|---|---|---|
| GET | `/api/entries?topic=<id>` | Yes | | `200` entry cards (no topic: the 12 most recent) |
| GET | `/api/entries/search?q=<text>` | Yes | | `200 { query, mode, results }`, up to 20 cards |
| GET | `/api/entries/:id` | Yes | | `200` the whole entry. `404` if it isn't mine |
| POST | `/api/entries` | Yes | `{ title, code, topicId, language?, prompt?, notes?, tags?, date? }` | `201` the entry |
| PUT | `/api/entries/:id` | Yes | Any of the POST fields (at least one) | `200` the entry |
| DELETE | `/api/entries/:id` | Yes | | `200 { message, entryId }` |

An entry card is the entry without `code`, `prompt` and `notes`, plus a short `preview` of the code, so lists stay small.

### Guest browsing (read-only showcase)

| Method | URL | Protected | Response |
|---|---|---|---|
| GET | `/api/public/topics` | No | Same as `GET /api/topics`, for the showcase account |
| GET | `/api/public/entries?topic=<id>` | No | Same as `GET /api/entries` |
| GET | `/api/public/entries/search?q=<text>` | No | Same as `GET /api/entries/search` |
| GET | `/api/public/entries/:id` | No | Same as `GET /api/entries/:id` |

There are no guest routes that change anything.

### Weather

| Method | URL | Protected | Body | Response |
|---|---|---|---|---|
| GET | `/api/weather/location` | Yes | | `200 { location }` (or `null`) |
| PUT | `/api/weather/location` | Yes (10/min) | `{ city }` | `200 { location }`, the place that was matched |
| DELETE | `/api/weather/location` | Yes | | `200 { location: null }` |
| GET | `/api/weather` | Yes (30/min) | | `200 { location, tempF, tempC, condition, … }`, cached 10 minutes |

### Profile

| Method | URL | Protected | Body | Response |
|---|---|---|---|---|
| PUT | `/api/profile` | Yes | `{ name }` | `200 { user }` |
| PUT | `/api/profile/password` | Yes (5/min) | `{ currentPassword, newPassword }` | `200 { message, token, user }`; other devices are logged out |
| PUT | `/api/profile/avatar` | Yes (10/min) | Raw PNG / JPEG / WebP bytes, 512 KB max | `200 { message, updatedAt }`. `413` too large, `415` not a real image |
| GET | `/api/profile/avatar` | Yes | | `200` the image bytes, only to its owner |
| DELETE | `/api/profile/avatar` | Yes | | `200 { message }` |
| DELETE | `/api/profile` | Yes | | `200 { message, deleted: { topics, entries } }` |

---

## 4. Key decisions, and why

### A separate Express API, not Next.js API routes

The website and the API are two programs on two hosts. All the rules (who owns what, validation, rate limits, the weather key) live in one place, the API, which can be tested on its own with Vitest and Supertest (330 tests) and called directly from Postman. The website only draws what the API answers, so it can't accidentally skip a check. The cost is CORS and two deploys; CORS is locked to the website's one origin, and the GitHub Action makes both deploys happen on the same push.

### Next.js App Router with TanStack Query

Next.js gives file-based routes, `not-found`, `error` and `loading` pages, and a free Vercel deploy. The pages are client components because everything shown is private to the logged-in user, so there is nothing useful to render on the server. TanStack Query replaced Week 6's hand-written loading hook: caching, retries, refetching after a change, and cancelling out-of-date requests come built in. Cancelling matters for search: typing fast never lets an old result replace a newer one.

### TypeScript everywhere, with one shared folder

Week 6 had the API in JavaScript and repeated its types in the website, so the two could drift apart. Now `shared/` holds the types, the limits and the zod schemas once. The signup form and the signup route check the **same** schema, so "title is 120 characters max" can't mean one thing in the browser and another on the server. The browser check is only for quick feedback; the API always checks again, because a request can come from anywhere, not just the website.

### Auth: a JWT in the Authorization header

Login answers with a JWT signed with HS256 that lasts one day. The website sends it as `Authorization: Bearer <token>`.

- **Why a token, not a session cookie:** the website and the API are on different domains (Vercel and Render). A bearer token works across them without third-party cookie problems or CSRF protection, and it's easy to test with Postman and Supertest.
- **Why HS256 only:** `jwt.verify` is told to accept only HS256, so a token can't pick a weaker algorithm or `none`.
- **The weakness of a JWT, and the fix:** a JWT stays valid until it expires, even after logout. So each token carries an id (`jti`), logout stores it in `RevokedToken`, and `requireAuth` refuses it. A TTL index deletes each record once the token would have expired anyway, so the collection stays small.
- **Changing the password logs out other devices:** each token carries the account's `tokenVersion`; a password change raises it, so every older token (including a copied one) stops working, while the browser that made the change gets a new token.
- **Passwords:** bcrypt with cost 10, in a Mongoose pre-save hook, so no code path can save a plain password. The 72-byte maximum is bcrypt's own limit; longer passwords would be silently cut. Login compares against a dummy hash when the email doesn't exist, so the response time doesn't reveal which emails have accounts.
- **The known trade-off:** the website keeps the token in `localStorage`. That's simple and works across the two domains, but a script injected into the page could read it. React escapes everything it renders and the app never inserts raw HTML, which lowers the risk; it is named honestly in [`SECURITY-REVIEW.md`](SECURITY-REVIEW.md) as the main remaining risk.

### Owner-scoping: the owner always comes from the token

Every private query includes `userId: req.user.id` from the verified token, for example `Entry.findOne({ _id: id, userId })`. The request body is never trusted for ownership: `userId` sent in a body is ignored.

- **Why 404, not 403, for someone else's data:** a 403 would confirm the id exists and belongs to somebody. A 404 looks exactly like an entry that doesn't exist, so ids can't be probed. The pen test checked this live: user B got 404 on GET, PUT and DELETE of user A's entry, and A's entry was unchanged.
- **Why `userId` is stored on entries, not just topics:** every entry query can filter by owner directly, with an index, instead of first looking up the topic.
- **An entry can only go in its owner's own topic:** checked on create and update, so nobody can file an entry under another user's topic id.

### Guests browse a showcase account, not a special mode

"Continue as guest" reads a real account with the role `showcase`, through separate read-only `/api/public/*` routes. The same code that lists a user's topics lists the showcase's, so guests see the real app. The showcase can never log in, and there are no public routes that write, so a guest can't change anything.

### Validation and limits on everything

Every POST and PUT body goes through a zod schema. Strings must be strings, so an object like `{ "$ne": null }` is refused before it can reach a MongoDB query (NoSQL injection). Every text field has a maximum, JSON bodies are capped at 200 KB, and pictures at 512 KB. An update with nothing to change answers 400, not 200, so a client bug isn't reported as a success.

### Search: a weighted text index with a "contains" fallback

Two pieces work together. The **text index** on the `Entry` collection (defined in `api/src/models/Entry.ts`) splits the title, tags, prompt, notes and code into words, and gives each field a weight. The **`$text` query operator** searches that index (`api/src/lib/searchEntries.ts`), and `{ $meta: 'textScore' }` returns each entry's score, so results are sorted best first: a match in the title (weight 10) beats one in the code (weight 1). The weights belong to the index; the score comes from the query. A text index only matches whole words, so if it finds nothing the API tries a "contains" search on the title, tags and code, which finds partial words like `useSta`. Atlas Search would do both in one query, but it's Atlas-only, new to learn, and its index updates a moment after saving, which would make the tests wait; it's parked in [`FUTURE.md`](FUTURE.md). The text index sets `language_override`, because MongoDB otherwise reads the `language` field as the human language of the text and refuses values like `"js"`.

### Profile pictures stored in MongoDB

Render's disk is wiped on every deploy, so files saved there would disappear. Pictures are shrunk to 256×256 in the browser (about 20–60 KB) and stored in the user document with `select: false`, so they're never loaded by ordinary queries. The server checks the file's first bytes, not its name or claimed type, so a script or SVG renamed `.png` is refused. Pictures are served only to their owner, with `nosniff` and a sandboxing Content Security Policy.

### Weather goes through the server

The OpenWeatherMap key stays in Render's environment. The browser asks the API, and the API asks OpenWeatherMap, so the key never reaches the browser, a response or a log. Saving the matched place (with coordinates), not the typed text, means a typo can't be stored. Results are cached for 10 minutes per location, and requests are rate-limited per account, so the free API quota can't be used up.

### Rate limits and proxies

Signup and login are limited to 5 a minute per IP address (slows password guessing); weather, uploads and password changes are limited per account. On Render, requests pass through 3 proxies, so Express trusts exactly 3 hops: fewer and every visitor would look like Render's load balancers; more and a visitor could forge their own address. The limits are kept in memory, which is fine for one server but resets on restart; this is listed as a remaining risk.

### Testing at two levels

- **The API:** 330 Vitest + Supertest tests (`npm test`) against their own database, `code-vault-w7-test`. They cover every route and its failure cases: tampered and forged tokens, another user's data, injection objects, oversized bodies, fake images, rate limits, password changes.
- **The website:** Playwright tests (`npm run test:e2e`) drive a real Chromium through the main flows: sign up, log out, log in (and a wrong password), add / edit / delete an entry (and a required field left empty), search (whole word, partial word, no match), a guest who can read and search but not change anything, and the accessibility checks below. Playwright starts its own API and website on separate ports, against their own database (`code-vault-w7-e2e`), which its start script wipes and fills with the showcase each run. It refuses any other database, so the tests can't touch real accounts.

API tests prove the rules; browser tests prove the website really uses them, which is the part API tests can't see.

### Accessibility: keyboard and contrast (WCAG 2.2 AA)

Every control is a real `<button>`, `<a>` or form field with a label, so the keyboard and screen readers work without extra code. Form errors sit under their field (`aria-invalid`, `aria-describedby`), and the first one gets the focus. On top of that, an accessibility pass checked the two things a reading of the code can't settle:

- **Contrast**, measured in the browser on every main page, in both themes: all text reaches 4.5:1 (3:1 when large). The pass found and fixed white text on the dark theme's light-blue buttons (2.5:1, now dark text), the browser's default placeholder grey (4.0:1), the green "API connected" text (4.0:1), and the entry counts on a highlighted sidebar topic (3.2:1). Text-box edges and focus rings reach 3:1 against what's around them, including on the always-dark sidebar.
- **Keyboard:** a "Skip to main content" link is the first Tab stop, so the sidebar's topics can be passed in one key. Every Tab stop shows where the focus is. The code box takes Tab for indenting, and Esc then Tab leaves it. The delete window opens on Cancel and closes with Esc. On phones, the sidebar drawer takes the focus when it opens, keeps Tab inside it (the page behind is `inert`), closes with Esc, and hands the focus back to the button that opened it. Topics can be reordered with the keyboard (Space, arrow keys, Space).

`web/e2e/accessibility.spec.ts` keeps all of this checked: it measures the contrast of every visible piece of text and Tabs through the pages, so a later colour change or a mouse-only control fails the tests.

### Errors never leak details

One error handler answers `{ "error": "..." }` with a safe message. A real server error is written to the log and answered with "Something went wrong", never a stack trace. `X-Powered-By` is turned off.

### Deploys on every push

Vercel deploys on push by itself. Render's GitHub access only reached the Week 6 repo, so instead of relying on it, a GitHub Action calls Render's deploy hook with the exact commit. The hook URL is a GitHub secret. Both sides report their commit, so "is it live?" is a check, not a guess.

---

## Related documents

- [Value statement](docs/value-statement.md)
- [Week 7 build plan](docs/build-plan-week7.md)
- [API design](docs/api-design.md): every request, response and error message
- [Data model](docs/data-model.md)
- [Security review](SECURITY-REVIEW.md)
- [Future improvements](FUTURE.md)
