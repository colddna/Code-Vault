# Build Plan: Code Vault, Week 7

## 1. SCOPE

Code Vault already works: Week 6 built and deployed it. Week 7 rebuilds it in this repo one piece at a time, keeping the same features and fixing what Week 6 taught me was wrong. Each piece is its own commit, and each fix from Week 6 comes back with the test that proves it.

**Stack:**
- **Frontend:** Next.js (App Router) + React + TypeScript, deployed on Vercel. Data loading with TanStack Query.
- **Backend:** Express API in TypeScript with MongoDB Atlas (Mongoose) and JWT login, deployed on Render.
- **Shared:** one `shared/` folder with the data types and zod validation schemas, used by both the website and the API.
- **Search:** a weighted MongoDB text index (`$text`), as in Week 6.
- **Files:** profile pictures stored in MongoDB, served only to their owner, as in Week 6.
- **Third-party API:** OpenWeatherMap, called only from the server.
- **Testing:** Vitest + Supertest for the API (Vitest runs TypeScript directly, with no extra setup), Postman for documented API checks, Playwright for the website.

## 2. WHAT CHANGED SINCE THE WEEK 6 PLAN

The Week 6 plan (`build-plan.md`) described the app before it was built. Building it added:

| Area | Week 6 plan | What the app needs |
|---|---|---|
| Logout | Not planned | `POST /api/auth/logout` ends the token on the server, so a copied token stops working |
| User | name, email, password | Also `role`, `location` (for weather) and `avatar` |
| Topic | name, description, userId | Also `order`; topic names are unique per user, ignoring case |
| Entry languages | 8 | 10 (adds `tsx` and `text`) |
| Size limits | None | Every text field is capped, and so are request bodies and uploads |
| Rate limits | None | Login, signup, weather and uploads are rate-limited |
| Settings | Not planned | `/settings` page: theme, weather city, profile picture |
| Weather | Not planned | OpenWeatherMap through the server; current weather in Settings and the sidebar |
| Profile picture | Not planned | Upload, view and remove; checked by its real file type |

## 3. IMPROVEMENTS OVER THE WEEK 6 BUILD

Things Week 6 did that work, but that I would do differently now. Login stays the same: a JWT sent in the `Authorization` header, with logout ending the token on the server.

| # | Week 6 | Week 7 | Why |
|---|---|---|---|
| 1 | API in JavaScript; the website repeats its types in `types.ts` | API in TypeScript; types and zod schemas live once in `shared/` | Limits like "title is 120 characters" are written once, so the form and the API can't disagree |
| 2 | Field checks written by hand in each route | The same zod schemas check every request body | One rule set, used on both sides |
| 3 | A custom `useLoad` hook loads data, with a `version` counter to trigger refetches | TanStack Query: caching, retries, cancelling and refetching after a change are built in | Less hand-written code to maintain |
| 4 | A 1,000-line JavaScript file holds the showcase build guide | The guide is Markdown files; the seed script reads them | Easy to read and edit |
| 5 | Several components defined inside page files and `KnowledgePanel.tsx` | One component per file, matching the component tree | The code looks like the diagram |
| 6 | No 404, error or loading pages | `not-found.tsx`, `error.tsx` and `loading.tsx` | A bad link or a down server gets a proper page |
| 7 | Only the API has tests | Playwright tests the main flows in a real browser | Proves the website works, not just the API |
| 8 | Entries have a `week` number (1 to 52), typed into a number box | The week box becomes a date field that opens a drop-down calendar (`<input type="date">`), set to today for a new entry; the date shows on the entry page and on entry cards. Showcase entries get the date the seed script loaded them | A date tells you exactly when you saved something, and it does not depend on a course schedule |
| 9 | `requestTimer` middleware written but never used | Left out | Dead code |

## 4. DATA MODEL (MongoDB with Mongoose)

**User**
- `name`: String, required, 60 characters max
- `email`: String, required, unique, lowercase, 254 characters max
- `password`: String, required, 8 to 72 characters, stored as a bcrypt hash
- `role`: `user` | `admin` | `showcase`, default `user`
- `location`: `{ name, region, country, lat, lon }`, optional: the city chosen in Settings, as the weather service matched it
- `avatar`: `{ data: Buffer, contentType, updatedAt }`, optional, never sent unless asked for
- `createdAt` / `updatedAt`: Date, automatic

**Topic**
- `name`: String, required, 60 characters max, unique per user (ignoring case)
- `description`: String, 300 characters max
- `order`: Number, its place in the sidebar
- `userId`: ObjectId, references User
- `createdAt` / `updatedAt`: Date, automatic

**Entry**
- `title`: String, required, 120 characters max
- `code`: String, required, 20,000 characters max
- `language`: one of js / jsx / ts / tsx / astro / html / css / json / bash / text
- `prompt`: String, 5,000 characters max
- `notes`: String, 5,000 characters max
- `tags`: [String], at most 10, each 30 characters max
- `date`: Date, required, defaults to today: the day the entry was saved, picked from a calendar and editable
- `topicId`: ObjectId, references Topic
- `userId`: ObjectId, references User
- `createdAt` / `updatedAt`: Date, automatic
- **Weighted text index:** title 10, tags 6, prompt 3, notes 2, code 1

**RevokedToken**
- `jti`: String, unique: the id of a logged-out token
- `expiresAt`: Date: when the token would have expired; MongoDB deletes the record then

**Relationships**
- A User has many Topics. A Topic has many Entries.
- Each Entry points to its Topic (`topicId`) and its owner (`userId`).
- Users only ever see their own topics and entries. Another user's entry looks exactly like one that doesn't exist (404).
- Deleting a topic also deletes its entries.
- Signing up creates three starter topics: EXPO, ASTRO and NEXT.JS.
- Guests read the showcase vault: a separate account with the `showcase` role that nobody can log in as.

## 5. API ROUTES (Express)

| Method | URL | Login | What it does |
|---|---|---|---|
| GET | `/api/health` | No | `{ ok: true }` |
| POST | `/api/auth/signup` | No | Create an account and its 3 starter topics; returns `{ token, user }` |
| POST | `/api/auth/login` | No | Check email and password; returns `{ token, user }` |
| POST | `/api/auth/logout` | Yes | End this token on the server |
| GET | `/api/topics` | Yes | My topics, in order, with entry counts |
| POST | `/api/topics` | Yes | Add a topic |
| PUT | `/api/topics/order` | Yes | Save the sidebar order after drag-and-drop |
| PUT | `/api/topics/:id` | Yes | Rename or edit a topic |
| DELETE | `/api/topics/:id` | Yes | Delete a topic and its entries |
| GET | `/api/entries?topic=<id>` | Yes | My entries, optionally in one topic |
| GET | `/api/entries/search?q=<text>` | Yes | Ranked search across my entries |
| GET | `/api/entries/:id` | Yes | One entry |
| POST | `/api/entries` | Yes | Create an entry |
| PUT | `/api/entries/:id` | Yes | Update an entry |
| DELETE | `/api/entries/:id` | Yes | Delete an entry |
| GET | `/api/public/topics` | No | Showcase topics |
| GET | `/api/public/entries?topic=<id>` | No | Showcase entries |
| GET | `/api/public/entries/search?q=<text>` | No | Ranked search in the showcase |
| GET | `/api/public/entries/:id` | No | One showcase entry |
| GET | `/api/weather/location` | Yes | My saved city |
| PUT | `/api/weather/location` | Yes | Find and save a city |
| DELETE | `/api/weather/location` | Yes | Remove my city |
| GET | `/api/weather` | Yes | Current weather for my city |
| PUT | `/api/profile/avatar` | Yes | Upload a profile picture (PNG, JPEG or WebP, 512 KB max) |
| GET | `/api/profile/avatar` | Yes | My profile picture |
| DELETE | `/api/profile/avatar` | Yes | Remove my profile picture |
| DELETE | `/api/profile` | Yes | Delete my account and everything in it |

Request bodies, responses and error codes for each route are in `api-design.md`.

## 6. SCREENS (Next.js pages)

| Page | Who | What the user sees |
|---|---|---|
| `/login`, `/signup` | Logged out | Forms, plus **Continue as guest** |
| `/` (Library) | User, guest | Topic cards and the most recently updated entries |
| `/topics/[id]` | User, guest | All entries in one topic; users can rename or delete the topic |
| `/entries/[id]` | User, guest | Code with a Copy button, the prompt, the notes; users get Edit and Delete |
| `/entries/new` | User only | Form for a new entry; the date field opens a drop-down calendar, set to today |
| `/entries/[id]/edit` | User only | The same form, filled in; the date can be changed |
| `/settings` | User, guest | Account, profile picture, weather city, light / dark theme |

The Knowledge Panel (search and topics) stays on the left of every page and never reloads. Every page that loads data shows loading, error (with Retry), empty and loaded states. The component tree is in `component-tree.excalidraw`.

## 7. FIXES THAT MUST COME BACK

Each of these was a real bug or gap in Week 6. Each one returns in the same commit as the feature it belongs to, with its test.

- [ ] A tampered token returns 401, not 500
- [ ] Tokens are only accepted when signed with HS256; a missing `JWT_SECRET` is a server error (500), not the user's fault
- [ ] Logged-out tokens are refused
- [ ] Rate limits trust exactly 3 proxy hops on Render, so they count the real visitor
- [ ] The `X-Powered-By: Express` header is turned off
- [ ] Size limits on every field, on JSON bodies (200 KB) and on uploads (512 KB)
- [ ] The text index sets `language_override`, or saving an entry with `language: "js"` fails
- [ ] Another user's entry returns 404, never 403
- [ ] The owner always comes from the token, never from the request body
- [ ] Uploaded pictures are checked by their first bytes, not their name or claimed type
- [ ] The weather API key is never sent to the browser or written to a log
- [ ] The saved theme is applied before the first paint, so the page never flashes
- [ ] Out-of-date search requests are cancelled, so an old result never replaces a newer one

## 8. BUILD ORDER

One item per commit. The app runs and its tests pass after every commit.

1. Value statement and this build plan
2. System diagram and component tree
3. Data model and API design documents
4. Project skeleton: `api/`, `web/`, `shared/`, TypeScript config, `.gitignore`, `.gitattributes`
5. Shared types and zod schemas for users, topics and entries
6. Express app: `/api/health`, 404, error handler, first test
7. Database connection and config
8. User model, signup and login
9. Auth middleware and logout
10. Topics
11. Entries
12. Search: weighted `$text` index sorted by relevance, with a "contains" fallback for partial words
13. Guest routes; the showcase seed script reads the guide from Markdown and gives every showcase entry the date it was loaded (each run reloads the showcase, so the dates reset to that day)
14. Rate limits and proxy settings
15. Postman collection covering every route, including the failure cases
16. Next.js skeleton, `apiFetch`, TanStack Query
17. Session provider, login and signup pages
18. App shell, sidebar, and every page as an empty, navigable page, one component per file, with `not-found`, `error` and `loading` pages
19. Library, topic, entry, new and edit pages with real data
20. Settings and theme
21. Weather
22. Profile pictures
23. Deploy: Render (API) and Vercel (website)
24. Playwright tests: sign up, log in, add / edit / delete an entry, search, guest is read-only, log out
25. Security check: secrets, password hashing, validation, CORS, `npm audit`
26. Website QA checklist

## 9. LATER IMPROVEMENTS

Not part of this build. Worth doing once everything above is finished.

- **Atlas Search** in place of `$text`: one query that also finds partial words (`useSta` → `useState`) and small typos, instead of a whole-word search plus a slower "contains" fallback. Left out for now because it is new to learn, works only on Atlas, and its index updates a moment after saving, so tests would need to wait for it.
- **Re-enter the password before deleting an account.** Today the confirm window ("Delete your account?") is the only step, which is enough for a signed-in person but not for someone using a computer left logged in. Left out because the confirm window already stops accidental clicks.
- **The fallback date in the caller's time zone.** The website already sends the date from the user's own computer, so entries made there always get the user's own day. Only an entry sent to the API with no date (from Postman, for example) gets "today" from the server's `APP_TIME_ZONE` (America/Chicago), which can be a day off for someone far away around midnight. The caller could send its time zone in a header instead. Left out because the website, the way people actually add entries, isn't affected.
- **A sort button for topics** (A–Z, most entries, newest). Left out: drag-and-drop already lets each user put topics in the order they want, and a second way to order them would be confusing.
- **Blocking duplicate entry titles.** Left out on purpose: two different entries can fairly share a title (two `useEffect` snippets, for example), so the app allows it.
- **Drag-and-drop for entries** within a topic, like topics already have. Left out because entries are listed newest first, which suits a learning log, so a custom order matters less there than for topics.
