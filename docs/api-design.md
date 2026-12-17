# API Design: Code Vault

Every endpoint of the Express API: method, URL, who can call it, what to send, what comes back, and how it fails.

## Basics

**Base URL:** `http://localhost:4000` while developing; the Render address once deployed.

**Format:** requests and responses are JSON (`Content-Type: application/json`), except the profile picture, which is sent and returned as raw image bytes.

**Authentication:** routes marked **Login: Yes** need the token from signup or login:

```
Authorization: Bearer <token>
```

The token is a JWT signed with HS256 that lasts 1 day. It holds the user's id (`sub`), `email`, `role` and a unique token id (`jti`). The owner of any data always comes from the token, never from the request body.

**Errors:** every error has the same shape:

```json
{ "error": "A short message that is safe to show the user" }
```

Server errors never include details. The real error is written to the server log only.

### Errors any route can return

| Status | When | Message |
|---|---|---|
| 400 | The body isn't valid JSON | `Invalid JSON` |
| 401 | No `Authorization` header | `Authorization header missing` |
| 401 | Header isn't `Bearer <token>` | `Authorization header must be in the format: Bearer <token>` |
| 401 | Token has expired | `Token expired` |
| 401 | Token is edited, forged or signed another way | `Invalid token` |
| 401 | Token was logged out | `Logged out. Please log in again.` |
| 401 | The account was deleted | `This account no longer exists` |
| 404 | No such route | `Not found` |
| 413 | JSON body over 200 KB | `Request body too large` |
| 429 | Rate limit reached | Depends on the route (see each one) |
| 500 | Anything unexpected | `Something went wrong` or `Internal server error` |

### Rate limits

| Routes | Limit | Counted per |
|---|---|---|
| `POST /api/auth/signup` | 5 a minute | IP address |
| `POST /api/auth/login` | 5 a minute | IP address |
| `PUT /api/weather/location` | 10 a minute | Account |
| `GET /api/weather` | 30 a minute | Account |
| `PUT /api/profile/password` | 5 a minute | Account |
| `PUT /api/profile/avatar` | 10 a minute | Account |

Limited responses include `RateLimit` and `RateLimit-Policy` headers saying when to try again.

## Data shapes

These are the objects the endpoints send back.

**User** (never includes the password hash)
```json
{ "id": "66f1…", "email": "example@example.com", "name": "Sam", "role": "user" }
```

**Topic**
```json
{
  "_id": "66f1…", "name": "NEXT.JS", "description": "React apps with Next.js…",
  "order": 2, "userId": "66f1…", "entryCount": 12,
  "createdAt": "2026-12-13T18:00:00.000Z", "updatedAt": "2026-12-13T18:00:00.000Z"
}
```

**Entry** (the whole entry)
```json
{
  "_id": "66f2…", "title": "Protect a route with JWT",
  "code": "export function requireAuth(req, res, next) { … }",
  "language": "js", "prompt": "Write Express middleware that…", "notes": "Put it before…",
  "tags": ["jwt", "express"], "date": "2026-12-13T00:00:00.000Z",
  "topicId": { "_id": "66f1…", "name": "EXPRESS" }, "userId": "66f1…",
  "createdAt": "2026-12-13T18:00:00.000Z", "updatedAt": "2026-12-13T18:00:00.000Z"
}
```

**Entry card** (used in lists and search results): the entry without `code`, `prompt` or `notes`, plus a `preview` of the code (its first 4 lines, 300 characters at most).
```json
{
  "_id": "66f2…", "title": "Protect a route with JWT", "language": "js",
  "tags": ["jwt", "express"], "date": "2026-12-13T00:00:00.000Z",
  "topicId": { "_id": "66f1…", "name": "EXPRESS" },
  "preview": "export function requireAuth(req, res, next) {\n  …",
  "createdAt": "…", "updatedAt": "…"
}
```

`topicId` is `null` if the entry's topic no longer exists.

**Location**
```json
{ "name": "Austin", "region": "Texas", "country": "US" }
```

---

## Health

### GET /api/health
Login: No

**Response 200**
```json
{ "ok": true }
```

### GET /
Login: No. The bare address answers with what the API is and where to go, instead of `Not found`.

**Response 200**
```json
{
  "name": "Code Vault API", "status": "ok", "website": "https://…",
  "try": ["/api/health", "/api/public/topics", "/api/public/entries/search?q=jwt"]
}
```

---

## Auth

### POST /api/auth/signup
Login: No. Rate limit: 5 a minute per IP.

Creates the account and its three starter topics (EXPO, ASTRO, NEXT.JS), then logs the user straight in. Only `name`, `email` and `password` are read: anything else in the body, such as `role`, is ignored.

**Body**
```json
{ "name": "Sam", "email": "example@example.com", "password": "at-least-8-chars" }
```

| Field | Rules |
|---|---|
| `name` | Required, 60 characters max, trimmed |
| `email` | Required, a valid email, 254 characters max, stored lowercase |
| `password` | Required, 8 to 72 characters |

**Response 201**
```json
{ "token": "eyJhbGciOi…", "user": { "id": "…", "email": "example@example.com", "name": "Sam", "role": "user" } }
```

**Errors**
| Status | Message |
|---|---|
| 400 | `Email, password, and name are required` |
| 400 | `Email must be a valid email address` |
| 400 | `Password must be at least 8 characters` |
| 400 | `Password must be 72 characters or fewer` |
| 400 | `Email must be 254 characters or fewer` |
| 400 | `Name must be 60 characters or fewer` |
| 409 | `Email already registered` |
| 429 | `Too many attempts. Please wait a minute and try again.` |

### POST /api/auth/login
Login: No. Rate limit: 5 a minute per IP.

**Body**
```json
{ "email": "example@example.com", "password": "at-least-8-chars" }
```

**Response 200**
```json
{ "token": "eyJhbGciOi…", "user": { "id": "…", "email": "example@example.com", "name": "Sam", "role": "user" } }
```

**Errors**
| Status | Message |
|---|---|
| 400 | `Email and password are required` (also when either one isn't text) |
| 401 | `Invalid email or password` |
| 429 | `Too many attempts. Please wait a minute and try again.` |

A wrong email and a wrong password get the same message and take the same time, so nobody can find out which emails are registered. The showcase account can never log in.

### POST /api/auth/logout
Login: Yes

Ends this token on the server: its id is saved in `RevokedToken` until it would have expired, and every later request with it gets 401. Logging out twice is harmless.

**Body:** none

**Response 200**
```json
{ "message": "Logged out" }
```

---

## Topics

All topic routes need a login and only ever touch the caller's own topics.

### GET /api/topics
Login: Yes

**Response 200:** an array of Topics, in sidebar order, each with its `entryCount`.

### POST /api/topics
Login: Yes

Adds a topic at the bottom of the sidebar.

**Body**
```json
{ "name": "Express & MongoDB", "description": "Optional, 300 characters max" }
```

**Response 201:** the new Topic, with `entryCount: 0`.

**Errors**
| Status | Message |
|---|---|
| 400 | `Name is required` |
| 400 | `Name must be 60 characters or fewer` / `Description must be 300 characters or fewer` |
| 409 | `You already have a topic with that name` (names are compared ignoring case) |

### PUT /api/topics/order
Login: Yes

Saves the sidebar order after a drag-and-drop. Send every one of my topic ids, once each, in the new order.

**Body**
```json
{ "ids": ["66f1…c3", "66f1…a1", "66f1…b2"] }
```

**Response 200:** my topics in the new order (the same as `GET /api/topics`). A topic added later still goes last.

**Errors**
| Status | Message |
|---|---|
| 400 | `ids must be a list of topic ids`, `ids must list your topics`, `Each topic id must be a valid id`, `Each topic can only be listed once` |
| 409 | `Your topics changed since this list was loaded. Please try again.` (a topic missing, an extra one, or someone else's; nothing is changed) |

### PUT /api/topics/:id
Login: Yes

Renames a topic or changes its description. Send only the fields to change.

**Body**
```json
{ "name": "EXPRESS", "description": "Servers and APIs" }
```

**Response 200:** the updated Topic.

**Errors**
| Status | Message |
|---|---|
| 400 | `Invalid ID format` |
| 400 | `Name cannot be empty` |
| 400 | `Send at least one field to change` (an empty body, or only fields a topic doesn't have) |
| 404 | `Topic not found` (also when it belongs to someone else) |
| 409 | `You already have a topic with that name` |

### DELETE /api/topics/:id
Login: Yes

Deletes the topic **and every entry in it**.

**Response 200**
```json
{ "message": "Topic deleted", "topicId": "66f1…", "entriesDeleted": 4 }
```

**Errors:** 400 `Invalid ID format`, 404 `Topic not found`.

---

## Entries

All entry routes need a login and only ever touch the caller's own entries. Someone else's entry gets exactly the same 404 as one that doesn't exist.

### GET /api/entries
Login: Yes

| Query | Meaning |
|---|---|
| `?topic=<topicId>` | The entries in that topic, newest change first (up to 100) |
| (none) | The 12 most recently updated entries across all topics |

**Response 200:** an array of Entry cards.

**Errors:** 400 `Invalid topic id`.

### GET /api/entries/search?q=\<text\>
Login: Yes

Ranked search across the caller's entries. First a whole-word text search, scored by where the words appear (title 10, tags 6, prompt 3, notes 2, code 1). If that finds nothing, a "contains" search on the title, tags and code, so partial words like `useSta` still match.

**Response 200**
```json
{ "query": "jwt", "mode": "ranked", "results": [ /* up to 20 Entry cards */ ] }
```

`mode` is `"ranked"` for whole-word matches (best first) or `"partial"` for the "contains" fallback (newest change first).

**Errors**
| Status | Message |
|---|---|
| 400 | `Search text is required (?q=...)` |
| 400 | `Search text must be 100 characters or fewer` |

### GET /api/entries/:id
Login: Yes

**Response 200:** the whole Entry.

**Errors:** 400 `Invalid ID format`, 404 `Entry not found`.

### POST /api/entries
Login: Yes

**Body**
```json
{
  "title": "Protect a route with JWT",
  "code": "export function requireAuth(req, res, next) { … }",
  "language": "js",
  "prompt": "Write Express middleware that…",
  "notes": "Put it before any route that needs a login.",
  "tags": "jwt, express",
  "date": "2026-12-13",
  "topicId": "66f1…"
}
```

| Field | Rules |
|---|---|
| `title` | Required, 120 characters max |
| `code` | Required, 20,000 characters max |
| `topicId` | Required, must be one of the caller's own topics |
| `language` | One of `js` `jsx` `ts` `tsx` `astro` `html` `css` `json` `bash` `text`; default `js` |
| `prompt` | 5,000 characters max |
| `notes` | 5,000 characters max |
| `tags` | A list or a comma-separated string; at most 10, each 30 characters max; stored lowercase without repeats |
| `date` | `YYYY-MM-DD`, from the form's calendar; defaults to today. From 1970-01-01 up to tomorrow by UTC (every time zone's today); past dates are allowed for backdating notes |

**Response 201:** the new Entry, with its topic's name filled in.

**Errors**
| Status | Message |
|---|---|
| 400 | `Title is required` / `Code is required` / `Pick a topic` |
| 400 | `That topic does not exist` (also when it belongs to someone else) |
| 400 | `<field> must be text` / `tags must be a list of words` |
| 400 | `Each tag must be 30 characters or fewer` / `An entry can have at most 10 tags` |
| 400 | Length or language messages, such as `Title must be 120 characters or fewer` |
| 400 | `date must be a valid date` |

### PUT /api/entries/:id
Login: Yes

Changes an entry. Send only the fields to change; the rules are the same as for POST. Moving an entry to another topic only works if that topic is the caller's own.

**Response 200:** the updated Entry.

**Errors:** the same as POST, plus 400 `Invalid ID format`, 400 `Title cannot be empty` / `Code cannot be empty`, 400 `Send at least one field to change` (an empty body, or only fields an entry doesn't have: unknown fields are dropped first), 404 `Entry not found`.

### DELETE /api/entries/:id
Login: Yes

**Response 200**
```json
{ "message": "Entry deleted", "entryId": "66f2…" }
```

**Errors:** 400 `Invalid ID format`, 404 `Entry not found`.

---

## Guest browsing (showcase vault)

Read-only copies of the topic and entry reads, for visitors who chose **Continue as guest**. No login. They only ever serve the showcase account (role `showcase`, set by `SHOWCASE_USER_ID`), never a real user's data. There are no guest routes that change anything.

| Method | URL | Same response as |
|---|---|---|
| GET | `/api/public/topics` | `GET /api/topics` |
| GET | `/api/public/entries?topic=<id>` | `GET /api/entries` |
| GET | `/api/public/entries/search?q=<text>` | `GET /api/entries/search` |
| GET | `/api/public/entries/:id` | `GET /api/entries/:id` |

**Extra error:** 503 `Guest browsing is not set up yet` when the showcase account hasn't been seeded, or when `SHOWCASE_USER_ID` doesn't point at a showcase account.

---

## Weather

All weather routes need a login. The server is the only thing that talks to OpenWeatherMap: its API key never reaches the browser, a response or a log.

### GET /api/weather/location
Login: Yes

**Response 200**
```json
{ "location": { "name": "Austin", "region": "Texas", "country": "US" } }
```
`location` is `null` when no city is saved.

### PUT /api/weather/location
Login: Yes. Rate limit: 10 a minute per account.

Looks the city up and saves the place that matched, so a typo is never stored.

**Body**
```json
{ "city": "Austin, TX, US" }
```

**Response 200:** `{ "location": { … } }`, the matched place.

**Errors**
| Status | Message |
|---|---|
| 400 | `Type a city, like "Austin, TX, US"` |
| 400 | `City must be 100 characters or fewer` |
| 400 | `City can only contain letters, spaces, commas, periods, hyphens and apostrophes` |
| 400 | `City not found. Try adding the country, like "Paris, FR".` |
| 429 | `Too many city lookups. Please wait a minute and try again.` |
| 503 | `Weather is unavailable right now. Please try again later.` |

### DELETE /api/weather/location
Login: Yes

**Response 200**
```json
{ "location": null }
```

### GET /api/weather
Login: Yes. Rate limit: 30 a minute per account.

Current weather for the saved city, cached for 10 minutes.

**Response 200**
```json
{
  "location": { "name": "Austin", "region": "Texas", "country": "US" },
  "tempF": 72, "tempC": 22, "feelsLikeF": 70, "feelsLikeC": 21,
  "condition": "Clouds", "description": "scattered clouds", "isDay": true,
  "humidity": 48, "windMph": 9, "observedAt": "2026-12-13T18:00:00.000Z"
}
```
`humidity`, `windMph` and `observedAt` can be `null` if the weather service didn't send them.

**Errors**
| Status | Message |
|---|---|
| 404 | `No city set. Choose one in Settings.` |
| 429 | `Too many weather requests. Please wait a minute and try again.` |
| 503 | `Weather is unavailable right now. Please try again later.` |

---

## Profile

All profile routes need a login and only ever touch the caller's own account and picture.

### PUT /api/profile
Login: Yes

Changes the account's name. The email can't be changed (it's what you log in with); `email`, `role` and any other field in the body are ignored.

**Body**
```json
{ "name": "Samantha" }
```

**Response 200**
```json
{ "user": { "id": "66f0…", "email": "sam@example.com", "name": "Samantha", "role": "user" } }
```

**Errors:** 400 `Name is required`, 400 `Name must be 60 characters or fewer`.

### PUT /api/profile/password
Login: Yes. Rate limit: 5 a minute per account.

Changes the password. Needs the current one, so someone at a computer left logged in can't take over the account. **Every other login token for the account stops working** (each token carries the account's token version, which this raises), so other devices are logged out; this one gets a new token in the answer and should use it from now on.

**Body**
```json
{ "currentPassword": "password123", "newPassword": "a-new-password" }
```

**Response 200**
```json
{ "message": "Password changed", "token": "eyJ…", "user": { "id": "66f0…", "email": "sam@example.com", "name": "Sam", "role": "user" } }
```

**Errors**
| Status | Message |
|---|---|
| 400 | `Current password is incorrect` (a 400, not a 401: the login itself is still good) |
| 400 | `Current password is required`, `New password is required` |
| 400 | `New password must be at least 8 characters`, `New password must be 72 characters or fewer` |
| 400 | `New password must be different from the current one` |
| 429 | `Too many attempts. Please wait a minute and try again.` |

An old token used after the change gets 401 `Your password was changed. Please log in again.`

### PUT /api/profile/avatar
Login: Yes. Rate limit: 10 a minute per account.

**Body:** the image's raw bytes, not JSON or a form.

```
Content-Type: image/png | image/jpeg | image/webp
```

The website crops and shrinks the picture to 256×256 first. The server reads at most 512 KB, and checks the file's first bytes: they must really be a PNG, JPEG or WebP image, and match the `Content-Type` that was sent.

**Response 200**
```json
{ "message": "Picture saved", "updatedAt": "2026-12-13T18:00:00.000Z" }
```

**Errors**
| Status | Message |
|---|---|
| 400 | `The picture is empty` |
| 413 | `Request body too large` (over 512 KB) |
| 415 | `Picture must be a PNG, JPEG or WebP image` (wrong type, or bytes that don't match it) |
| 429 | `Too many uploads. Please wait a minute and try again.` |

### GET /api/profile/avatar
Login: Yes

**Response 200:** the image bytes, with headers that stop a browser treating them as anything but an image:

```
Content-Type: image/webp
X-Content-Type-Options: nosniff
Content-Security-Policy: default-src 'none'; sandbox
Cache-Control: private, no-store
```

**Errors:** 404 `No profile picture`.

### DELETE /api/profile/avatar
Login: Yes

**Response 200**
```json
{ "message": "Picture removed" }
```

### DELETE /api/profile
Login: Yes

Deletes my account for good: every entry, then every topic, then the account itself (name, email, password hash, picture and saved city). If something fails partway, the account is still there and the same request can be sent again. Afterwards every token for the account gets 401 `This account no longer exists` (including one logged in on another device), and the email can be used to sign up again.

**Response 200**
```json
{ "message": "Account deleted", "deleted": { "topics": 3, "entries": 12 } }
```
